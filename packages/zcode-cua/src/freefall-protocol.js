// Freefall 0.2.0 / protocol v1. Element grammar and payloads adapted from
// walidboulanouar/freefall (MIT, see docs/zkali/freefall-license.txt).
const record = (v) => v && typeof v === "object" && !Array.isArray(v);
const keys = (obj, list) => record(obj) && Object.keys(obj).every((k) => list.includes(k));
const nonnegative = (n) => Number.isSafeInteger(n) && n >= 0;
const scalar = (s) => typeof s === "string" && s.length > 0 && s.length <= 128;

export function elementTable(state, seq) {
  const elements = [];
  for (const el of state.elements) {
    if (elements.length >= 150) break;
    if (el.role === "Password" || el.isPassword || !Array.isArray(el.bounds)) continue;
    const [x, y, w, h] = el.bounds;
    if (![x, y, w, h].every(Number.isInteger) || w < 1 || h < 1) continue;
    elements.push({
      n: el.index + 1,
      role: el.role,
      title: el.name,
      value: el.value,
      enabled: el.enabled !== false,
      x,
      y,
      w,
      h,
    });
  }
  return {
    table: state.state_id,
    frame_seq: seq,
    frame: state.frame,
    elements,
    truncated: !!state.partial || state.elements.length > 150,
  };
}

function quoted(s) {
  if (typeof s !== "string" || !/^"(?:[^"\\\r\n\u0000]|\\["\\nt])*"$/u.test(s)) return;
  let text;
  try {
    text = JSON.parse(s);
  } catch {
    return;
  }
  return text.length > 0 && Array.from(text).length <= 2000 ? text : undefined;
}

// 元素表是唯一目标来源。禁止从 line 退回绝对坐标。客户端声明的 mode 只能缩小权限。
export function decodeCommand(payload, lease, policy) {
  if (
    !lease?.table ||
    policy.mode === "native" ||
    !keys(payload, ["cmds", "turn", "frame_seq"]) ||
    !Array.isArray(payload.cmds) ||
    payload.cmds.length !== 1 ||
    (payload.turn !== undefined && !scalar(payload.turn))
  )
    return;
  const command = payload.cmds[0];
  if (!keys(command, ["cmd_id", "line", "seq", "frame_seq", "mode", "element", "ax_only"])) return;
  const {
    cmd_id: id,
    line,
    seq,
    frame_seq: frame,
    mode = "dry-run",
    element,
    ax_only: ax,
  } = command;
  if (
    !scalar(id) ||
    lease.seen.has(id) ||
    lease.seen.size >= 256 ||
    typeof line !== "string" ||
    line.length > 4096 ||
    (seq !== undefined && !nonnegative(seq)) ||
    (ax !== undefined && typeof ax !== "boolean") ||
    !keys(element, ["n", "table"]) ||
    !nonnegative(element.n) ||
    element.n < 1 ||
    element.table !== lease.table.table ||
    !lease.table.elements.some((e) => e.n === element.n && e.enabled) ||
    (frame ?? payload.frame_seq) !== lease.table.frame_seq ||
    (payload.frame_seq !== undefined && payload.frame_seq !== lease.table.frame_seq) ||
    !["dry-run", "background", "guide"].includes(mode) ||
    (mode === "background" && policy.mode !== "background")
  )
    return;
  const match = /^(press|click|focus|type|point) #([1-9]\d{0,5})(?: (.+))?$/u.exec(line);
  if (!match || /[\r\n]/u.test(line) || Number(match[2]) !== element.n) return;
  const [, verb, , tail] = match;
  const request = { index: element.n - 1 };
  if (verb === "type") {
    const text = quoted(tail);
    if (!text) return;
    Object.assign(request, { method: "set_value", text });
  } else if (verb === "point") {
    if (tail !== undefined && quoted(tail) === undefined) return;
    request.method = "point";
  } else if (tail !== undefined) return;
  else if (verb === "focus") Object.assign(request, { method: "perform_action", action: "focus" });
  else request.method = "left_click";
  lease.seen.add(id);
  return { request, id, mode: policy.mode === "guide" || verb === "point" ? "guide" : mode };
}

export function activityName(method, args) {
  switch (method) {
    case "freefall_observe":
    case "get_app_state":
      return "observe";
    case "request_access":
    case "list_apps":
    case "list_windows":
      return "access";
    case "perform_action":
      return args.action === "focus" ? "focus" : "click";
    case "left_click":
      return "click";
    case "type":
    case "paste":
    case "set_value":
      return "type";
    case "scroll":
      return "scroll";
    case "point":
      return "point";
    case "stop_computer_control":
      return "stop";
    default:
      return "other";
  }
}
