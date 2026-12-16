import { randomUUID } from "node:crypto";
import { defaults } from "./freefall-store.js";
import { activityName, decodeCommand, elementTable } from "./freefall-protocol.js";
import { CUA_APP_ASSOCIATIONS_META_KEY } from "../host-display-contract.js";

const reads = new Set(["list_apps", "list_windows", "request_access", "get_app_state"]);
const actions = new Set(["left_click", "set_value", "perform_action", "scroll", "type", "paste"]);
const point = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 16384;
const validText = (text) => typeof text === "string" && text.length <= 8192 && !text.includes("\0");

function normalize(method, args) {
  if (!args || typeof args !== "object" || Array.isArray(args)) return;
  const request = { method };
  if (method === "list_windows" && args.app && !args.app_ref) args = { ...args, app_ref: args.app };
  if (args.app_ref !== undefined) {
    const ref = args.app_ref;
    if (
      !ref ||
      typeof ref !== "object" ||
      !["name", "pid", "bundle_id", "window_id"].some((k) => Object.hasOwn(ref, k))
    )
      return;
    for (const k of Object.keys(ref)) {
      const value = ref[k];
      if (
        ["pid", "window_id"].includes(k)
          ? !Number.isSafeInteger(value)
          : !["name", "bundle_id"].includes(k) || !validText(value) || !value.trim()
      )
        return;
      request[k] = value;
    }
  }
  if (reads.has(method))
    return {
      ...request,
      screenshot: args.include_screenshot === true,
      visible: args.tree_shown_to_model !== false,
    };
  if (
    !actions.has(method) ||
    !["auto", "a11y"].includes(args.strategy ?? "auto") ||
    args.modifiers?.length
  )
    return;
  if (method === "paste" || method === "type") {
    if (
      args.target !== undefined ||
      !validText(args.text) ||
      (args.format !== undefined && args.format !== "text")
    )
      return;
    return { ...request, text: args.text };
  }
  const t = args.target;
  if (t?.type === "element" && point(t.index)) request.index = t.index;
  else if (
    t?.type === "coordinate" &&
    point(t.x) &&
    point(t.y) &&
    validText(t.frame_id) &&
    t.frame_id.length > 0
  )
    Object.assign(request, { x: t.x, y: t.y, frame: t.frame_id });
  else return;
  if (
    method === "left_click" &&
    ((args.mouse_button ?? "left") !== "left" || (args.click_count ?? 1) !== 1)
  )
    return;
  if (method === "set_value") {
    if (!validText(args.value)) return;
    request.text = args.value;
  }
  if (method === "perform_action") {
    if (!["invoke", "toggle", "select", "expand", "collapse", "focus"].includes(args.action))
      return;
    request.action = args.action;
  }
  if (method === "scroll") {
    if (!["up", "down", "left", "right"].includes(args.scroll_direction)) return;
    const pages = args.scroll_amount ?? 1;
    if (!Number.isInteger(pages) || pages < 1 || pages > 5) return;
    Object.assign(request, { dir: args.scroll_direction, pages });
  }
  return request;
}

function failure(code, message, sent = false) {
  const detail = {
    code,
    message,
    dispatch_status: sent ? "possibly_sent" : "not_sent",
    action_sent: sent,
    retryable: false,
  };
  return { content: [{ type: "text", text: JSON.stringify(detail) }], isError: true };
}

function result(data, app, png) {
  const content = [{ type: "text", text: JSON.stringify(data) }];
  if (png)
    content.push(
      { type: "text", text: JSON.stringify({ image_ref: { frame_id: data.frame_id } }) },
      { type: "image", data: png, mimeType: "image/png" },
    );
  const reply = { content, structuredContent: data };
  if (app)
    reply._meta = {
      [CUA_APP_ASSOCIATIONS_META_KEY]: {
        primary: { appKey: app.bundle_id, displayName: app.name },
      },
    };
  return reply;
}

const ownerOf = (c) =>
  JSON.stringify([c.sessionId, c.workspaceKey, c.workspaceIdentity, c.workspacePath]);
function local(c) {
  return (
    c?.runtimeScope === "main" &&
    validText(c.sessionId) &&
    c.sessionId.trim() &&
    validText(c.workspaceKey) &&
    c.workspaceKey.trim() &&
    !c.remoteSessionId &&
    [c.clientMode, c.deliveryKind].every(
      (mode) => mode === undefined || mode === "desktop-continuous",
    )
  );
}

// 只有宿主账本里的会话可复用选窗授权。子进程持有全部 UIA 引用，结束后不能恢复。
export function createWindowRuntime(startWorker, journal) {
  const readPolicy = () => (journal ? journal.policy() : defaults);
  function currentPolicy(lease) {
    try {
      return readPolicy().revision === lease.revision;
    } catch {
      return false;
    }
  }
  function record(policy, event) {
    if (!journal || !policy.recording) return;
    try {
      journal.record(policy, event);
    } catch {
      /* 记录失败不重发可能已经执行的操作。 */
    }
  }
  let current,
    disposed = false;
  function release(lease, reason = "cancelled") {
    if (!lease || current !== lease) return;
    current = undefined;
    clearTimeout(lease.expiry);
    clearInterval(lease.watch);
    lease.cancel?.(reason);
    lease.worker.close();
  }
  return {
    async closeSession(context) {
      if (local(context) && current?.owner === ownerOf(context)) release(current);
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      release(current);
      journal?.close();
    },
    async execute({ context, toolName, arguments: args = {}, signal }) {
      if (disposed || !local(context))
        return failure("not_authorized", "Local desktop main session required.");
      const owner = ownerOf(context);
      if (current && current.owner !== owner)
        return failure("controller_busy", "Another desktop session is active.");
      if (toolName === "stop_computer_control") {
        if (current)
          record(current.policy, {
            run: current.run,
            action: "stop",
            source: "sdk",
            outcome: "ok",
            ms: 0,
          });
        release(current);
        return result({ stopped: true });
      }
      if (signal?.aborted) return failure("cancelled", "Request cancelled.");
      let policy;
      try {
        policy = readPolicy();
      } catch {
        release(current);
        return failure("broker_unavailable", "Cannot verify local control policy.");
      }
      // 任何策略变化均撤销旧授权，不能让 dry-run 观察跨模式升级为真实执行。
      if (current && policy.revision !== current.revision) release(current);
      const isObserve = toolName === "freefall_observe",
        isCommand = toolName === "freefall_command";
      const protocol = isObserve || isCommand;
      const run = current?.run ?? randomUUID();
      const start = performance.now();
      let mode = policy.mode;
      let action = activityName(toolName, args ?? {});
      const finish = (reply) => {
        const data = reply.structuredContent;
        const code = reply.isError ? JSON.parse(reply.content[0].text).code : undefined;
        const outcome = data?.preview
          ? mode === "guide"
            ? "guide"
            : "preview"
          : code
            ? ["cancelled", "timeout", "broker_unavailable"].includes(code)
              ? "failed"
              : "blocked"
            : "ok";
        record(
          { ...policy, mode },
          {
            run,
            action,
            source: protocol ? "freefall" : "sdk",
            outcome,
            ms: performance.now() - start,
            image: reply.content.some((c) => c.type === "image"),
          },
        );
        return reply;
      };
      if (policy.paused) return failure("not_authorized", "Window control is paused in settings.");
      if (current?.pending) return failure("controller_busy", "Wait for the previous operation.");
      if (protocol && policy.mode === "native")
        return failure("not_authorized", "Choose a Freefall mode in Computer Use settings.");
      const wire = isCommand ? decodeCommand(args, current, policy) : undefined;
      if (isCommand && !wire)
        return finish(
          failure(
            "invalid_request",
            "Invalid or stale Freefall command. Observe again. Do not replay a previous command.",
          ),
        );
      const request =
        wire?.request ??
        (isObserve
          ? { method: "get_app_state", visible: true, screenshot: false }
          : normalize(toolName, args));
      if (!request)
        return finish(failure("action_unavailable", "Unsupported Windows UIA action or input."));
      if (wire) {
        action = activityName(request.method, request);
        mode = wire.mode;
      }
      const mutation = actions.has(request.method) || request.method === "point";
      if (!current && mutation)
        return finish(failure("not_authorized", "Select and observe a window first."));
      if (request.screenshot && !policy.screenshots) request.screenshot = false;
      request.preview = mutation && (mode === "dry-run" || mode === "guide");
      request.guide = mutation && mode === "guide";
      request.guard = policy.mode !== "native";
      request.mode = policy.mode;
      if (mutation && request.guard && !request.preview && current.count >= policy.limit)
        return finish(
          failure(
            "permission_denied",
            "Window action budget exhausted. Stop and request new access.",
          ),
        );
      const cold = !current;
      if (cold) {
        try {
          const lease = {
            owner,
            policy,
            revision: policy.revision,
            run,
            count: 0,
            seq: 0,
            seen: new Set(),
            started: performance.now(),
          };
          lease.worker = startWorker(() => release(lease, "worker_closed"), policy);
          current = lease;
          lease.expiry = setTimeout(() => release(lease, "timeout"), 300000);
          lease.expiry.unref();
          if (journal) {
            lease.watch = setInterval(() => {
              if (!currentPolicy(lease)) release(lease);
            }, 500);
            lease.watch.unref();
          }
        } catch {
          return finish(failure("broker_unavailable", "Windows UI Automation could not start."));
        }
      }
      const lease = current;
      lease.pending = true;
      if (mutation || request.method === "get_app_state") lease.table = undefined;
      if (mutation && !request.preview) lease.count++;
      const abort = () => release(lease);
      signal?.addEventListener("abort", abort, { once: true });
      const deadline = setTimeout(() => release(lease, "timeout"), cold ? 55000 : 12000);
      try {
        const interrupted = new Promise((_, reject) => {
          lease.cancel = reject;
        });
        const data = await Promise.race([lease.worker.request(request), interrupted]);
        if (current !== lease || !currentPolicy(lease)) {
          release(lease);
          return finish(
            failure("cancelled", "Window authorization changed.", mutation && !request.preview),
          );
        }
        if (data.code) {
          if (data.fatal) release(lease);
          return finish(failure(data.code, data.message, data.sent === true));
        }
        const { app, window, png, ...fields } = data;
        if (isObserve) {
          lease.table = elementTable(data, ++lease.seq);
          return finish(result(lease.table, app));
        }
        if (mutation && request.preview) {
          const preview = { mode, action, index: request.index, bounds: fields.bounds };
          if (!wire) {
            const denied = failure(
              "permission_denied",
              "Preview only. No input was sent. Use agent.computerUse.freefall for preview details.",
            );
            denied.structuredContent = { preview, action_sent: false };
            return finish(denied);
          }
          Object.assign(fields, { preview, action_sent: false, dispatch_status: "not_sent" });
        }
        if (wire)
          fields.results = [
            {
              cmd_id: wire.id,
              ok: true,
              at: (performance.now() - lease.started) / 1000,
              observed: { mode, action_sent: fields.action_sent === true },
            },
          ];
        if (toolName === "request_access")
          return finish(
            result({
              ready: true,
              app,
              window,
              mode: policy.mode,
              screenshots: fields.screenshots && policy.screenshots,
              control: fields.control && !["guide", "dry-run"].includes(policy.mode),
            }),
          );
        if (toolName === "list_apps") return finish(result({ apps: [app] }, undefined));
        if (toolName === "list_windows") return finish(result({ windows: [window] }, app));
        return finish(
          result({ ...fields, app, window }, app, policy.screenshots ? png : undefined),
        );
      } catch (err) {
        release(lease);
        const code =
          err === "timeout" ? "timeout" : err === "cancelled" ? "cancelled" : "broker_unavailable";
        return finish(
          failure(
            code,
            "Window control stopped or unavailable. Verify the result before retrying.",
            mutation && !request.preview,
          ),
        );
      } finally {
        clearTimeout(deadline);
        signal?.removeEventListener("abort", abort);
        lease.cancel = undefined;
        lease.pending = false;
      }
    },
  };
}
