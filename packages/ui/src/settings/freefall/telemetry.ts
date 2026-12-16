import type { Activity } from "./contract.js";

export const clocks = [
  "observation",
  "transport",
  "inference",
  "dispatch",
  "app_response",
  "feedback",
] as const;
export type Clock = (typeof clocks)[number];
export type Row = Omit<Activity, "mode" | "source" | "outcome" | "ms"> & {
  mode: Activity["mode"] | "drive" | "unknown";
  source: Activity["source"] | "jsonl";
  outcome: Activity["outcome"] | "unknown";
  ms: number | null;
  timings?: Partial<Record<Clock, number>>;
};
const names: Record<string, Activity["action"]> = {
  click: "click",
  double: "click",
  press: "click",
  el_press: "click",
  type: "type",
  el_type: "type",
  focus: "focus",
  el_focus: "focus",
  scroll: "scroll",
  point: "point",
  el_point: "point",
  inspect: "observe",
  observe: "observe",
  access: "access",
  stop: "stop",
};
const duration = (ms: unknown): ms is number =>
  typeof ms === "number" && Number.isFinite(ms) && ms >= 0 && ms <= 86400000;
function elapsed(start: unknown, end: unknown) {
  if (typeof start !== "number" || typeof end !== "number") return;
  const diff = Math.round((end - start) * 10000) / 10;
  return duration(diff) ? diff : undefined;
}
const modes = ["native", "guide", "dry-run", "background", "drive"];
const outcomes = ["ok", "failed", "preview", "blocked", "guide"];
export function parseRun(text: string): Row[] {
  if (text.length > 2097152) throw Error("size");
  const rows: Row[] = [];
  let mode: Row["mode"] = "unknown";
  for (const line of text.replace(/^\uFEFF/u, "").split(/\r?\n/u)) {
    if (!line.trim()) continue;
    if (line.length > 65536) throw Error("line");
    const e = JSON.parse(line);
    if (!e || typeof e.type !== "string") throw Error("record");
    if (e.type === "session") {
      if (modes.includes(e.mode)) mode = e.mode;
      else if (e.live === false) mode = "dry-run";
    }
    if (e.type !== "timing") continue;
    if (
      rows.length >= 2000 ||
      typeof e.command !== "string" ||
      typeof e.t !== "number" ||
      !duration(e.t * 1000)
    )
      throw Error("timing");
    const timings: Partial<Record<Clock, number>> = {};
    const marks: Record<Clock, [unknown, unknown]> = {
      observation: [e.frame_t, e.request_t],
      transport: [e.request_t, e.headers_t],
      inference: [e.headers_t ?? e.request_t, e.line_start_t],
      dispatch: [e.line_done_t, e.dispatched_t],
      app_response: [e.dispatched_t, e.app_response_t],
      feedback: [e.app_response_t, e.feedback_t],
    };
    for (const k of clocks) {
      const v = duration(e.clocks?.[k]) ? e.clocks[k] : elapsed(...marks[k]);
      if (v !== undefined) timings[k] = v;
    }
    const verb = e.command.trim().split(/\s+/u, 1)[0] ?? "";
    const extra = e.extra ?? {};
    const state = modes.includes(extra.mode) ? extra.mode : mode;
    const outcome =
      extra.verdict === "deny" || extra.skipped
        ? "blocked"
        : extra.error
          ? "failed"
          : outcomes.includes(extra.outcome)
            ? extra.outcome
            : state === "dry-run"
              ? "preview"
              : state === "guide"
                ? "guide"
                : typeof e.dispatched_t === "number"
                  ? "ok"
                  : "unknown";
    // 绝不保留原始 command、文件路径、输入文字或图像。外部行只留可识别的枚举与数值。
    rows.push({
      id: rows.length + 1,
      at: Math.round(e.t * 1000),
      run: "import",
      source: "jsonl",
      mode: state,
      action: Object.hasOwn(names, verb) ? names[verb]! : "other",
      outcome,
      image: extra.image === true,
      timings,
      ms: duration(extra.host_ms)
        ? extra.host_ms
        : duration(e.clocks?.total)
          ? e.clocks.total
          : (elapsed(e.frame_t, e.dispatched_t) ?? null),
    });
  }
  if (!rows.length) throw Error("empty");
  return rows.reverse();
}
export function exportRun(events: Activity[], run: string) {
  const rows = events.filter((e) => e.run === run).reverse();
  const first = rows[0];
  if (!first) throw Error("missing run");
  const start = first.at - first.ms;
  // 只有端到端宿主时间可用。Freefall 的六段时钟缺失时保留 null，避免推造推理耗时。
  return (
    [
      { t: 0, type: "session", provider: "zkalicode", decider: "local", mode: first.mode },
      ...rows.map((e, i) => ({
        t: Math.max(0, (e.at - start) / 1000),
        type: "timing",
        index: i + 1,
        turn: 1,
        command: e.action,
        extra: {
          mode: e.mode,
          outcome: e.outcome,
          source: e.source,
          host_ms: e.ms,
          image: e.image,
        },
        frame_t: null,
        request_t: null,
        headers_t: null,
        line_start_t: null,
        line_done_t: null,
        dispatched_t: null,
        app_response_t: null,
        feedback_t: null,
      })),
    ]
      .map((v) => JSON.stringify(v))
      .join("\n") + "\n"
  );
}
export function quantile(values: number[], q: number) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(q * values.length) - 1)] ?? null;
}

// 按本地时区切分自然日，夏令时跨日不能假定每个日历日都刚好 24 小时。
export function timeline(rows: Row[], days: number, now: number) {
  const hourly = days === 1;
  const n = hourly ? 24 : days;
  const intervals = Array.from({ length: n }, (_, index) => {
    const start = new Date(now);
    if (hourly) start.setTime(now - (n - index) * 3600000);
    else {
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - (n - index - 1));
    }
    return { start: start.getTime(), count: 0, issues: 0 };
  });
  for (const row of rows) {
    const slot = intervals.findLast((b) => b.start <= row.at);
    if (!slot) continue;
    slot.count++;
    if (row.outcome === "blocked" || row.outcome === "failed") slot.issues++;
  }
  return intervals;
}
