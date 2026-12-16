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
export function createWindowRuntime(startWorker) {
  let current,
    disposed = false;
  function release(lease, reason = "cancelled") {
    if (!lease || current !== lease) return;
    current = undefined;
    clearTimeout(lease.expiry);
    lease.cancel?.(reason);
    lease.worker.close();
  }
  return {
    async closeSession(context) {
      if (local(context) && current?.owner === ownerOf(context)) release(current);
    },
    async dispose() {
      disposed = true;
      release(current);
    },
    async execute({ context, toolName, arguments: args = {}, signal }) {
      if (disposed || !local(context))
        return failure("not_authorized", "Local desktop main session required.");
      const owner = ownerOf(context);
      if (current && current.owner !== owner)
        return failure("controller_busy", "Another desktop session is active.");
      if (toolName === "stop_computer_control") {
        release(current);
        return result({ stopped: true });
      }
      if (signal?.aborted) return failure("cancelled", "Request cancelled.");
      const request = normalize(toolName, args);
      if (!request)
        return failure(
          "action_unavailable",
          "Unsupported Windows UIA action or input. Observe controls and use a supported action.",
        );
      if (current?.pending) return failure("controller_busy", "Wait for the previous operation.");
      const mutation = actions.has(toolName);
      if (!current && mutation)
        return failure("not_authorized", "Select and observe a window first.");
      const cold = !current;
      if (cold) {
        try {
          const lease = { owner };
          lease.worker = startWorker(() => release(lease, "worker_closed"));
          current = lease;
          lease.expiry = setTimeout(() => release(lease, "timeout"), 300000);
          lease.expiry.unref();
        } catch {
          return failure("unavailable", "Windows UI Automation could not start.");
        }
      }
      const lease = current;
      lease.pending = true;
      const abort = () => release(lease);
      signal?.addEventListener("abort", abort, { once: true });
      const deadline = setTimeout(() => release(lease, "timeout"), cold ? 55000 : 12000);
      try {
        const interrupted = new Promise((_, reject) => {
          lease.cancel = reject;
        });
        const data = await Promise.race([lease.worker.request(request), interrupted]);
        if (data.code) {
          if (data.fatal) release(lease);
          return failure(data.code, data.message, data.sent === true);
        }
        const { app, window, png, ...fields } = data;
        if (toolName === "request_access")
          return result({
            ready: true,
            app,
            window,
            screenshots: fields.screenshots,
            control: fields.control,
          });
        if (toolName === "list_apps") return result({ apps: [app] });
        if (toolName === "list_windows") return result({ windows: [window] }, app);
        return result({ ...fields, app, window }, app, png);
      } catch (err) {
        release(lease);
        const code =
          err === "timeout" ? "timeout" : err === "cancelled" ? "cancelled" : "broker_unavailable";
        return failure(
          code,
          "Window control stopped or unavailable. Verify the result before retrying.",
          mutation,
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
