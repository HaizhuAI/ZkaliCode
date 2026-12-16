import { useRef, useState } from "react";
import {
  ArrowDownToLine,
  FileChartColumn,
  History,
  Upload,
  Trash2,
  ScanLine,
  CircleCheck,
  ShieldAlert,
  Timer,
  Layers3,
} from "lucide-react";
import { Button } from "@/components/ui/button.js";
import type { Snapshot } from "./contract.js";
import { useLabels } from "./labels.js";
import { clocks, exportRun, parseRun, quantile, timeline, type Row } from "./telemetry.js";

const shades = {
  ok: "text-zk-emerald",
  preview: "text-zk-indigo",
  guide: "text-zk-cyan",
  blocked: "text-zk-amber",
  failed: "text-zk-rose",
  unknown: "text-foreground-subtle",
};
const outcomes = ["ok", "preview", "guide", "blocked", "failed", "unknown"] as const;
const duration = (n: number | null) =>
  n === null ? "—" : n >= 1000 ? (n / 1000).toFixed(2) + " s" : Math.round(n) + " ms";
const select =
  "max-w-full truncate rounded-md border border-border bg-background px-2 py-1 text-ui-sm";
const isAction = (item: Row) =>
  !["access", "observe", "stop", "other", "point"].includes(item.action);
function download(events: Snapshot["events"], run: string) {
  const url = URL.createObjectURL(
    new Blob([exportRun(events, run)], { type: "application/x-ndjson" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "freefall-" + run.slice(0, 8) + ".jsonl";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FreefallActivity({
  snapshot,
  locked,
  clear,
  enable,
}: {
  snapshot: Snapshot;
  locked: boolean;
  clear: (id: number) => void;
  enable: () => void;
}) {
  const { l, locale } = useLabels();
  const input = useRef<HTMLInputElement>(null);
  const [imported, setImported] = useState<Row[]>();
  const [bad, setBad] = useState(false);
  const [range, setRange] = useState(7);
  const [filter, setFilter] = useState("all");
  const [run, setRun] = useState("");
  const [limit, setLimit] = useState(12);
  const [pending, setPending] = useState<number>();
  const [reading, setReading] = useState(false);
  const now = Date.now();
  const min = timeline([], range, now)[0]!.start;
  const local = snapshot.events.filter((e) => e.at >= min);
  const runs = [...new Set(local.map((e) => e.run))];
  const selected = runs.includes(run) ? run : "";
  const data: Row[] = imported ?? local.filter((e) => !selected || e.run === selected);
  const bars = timeline(data, range, now);
  const peak = Math.max(1, ...bars.map((b) => b.count));
  const axis = new Intl.DateTimeFormat(
    locale,
    range === 1
      ? { hour: "2-digit", minute: "2-digit", hour12: false }
      : { month: "2-digit", day: "2-digit" },
  );
  const shown = data.filter((e) => filter === "all" || filter === e.outcome);
  const groups = outcomes
    .map((key) => ({ key, total: data.filter((e) => e.outcome === key).length }))
    .filter((v) => v.total);
  const p95 = quantile(
    data.flatMap((e) => (e.ms === null ? [] : [e.ms])),
    0.95,
  );
  const time = new Intl.DateTimeFormat(locale, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  function reset() {
    setFilter("all");
    setLimit(12);
    setPending(undefined);
    setBad(false);
  }
  async function preview(file: File) {
    setReading(true);
    try {
      if (file.size > 2097152) throw Error("size");
      const rows = parseRun(await file.text());
      reset();
      setImported(rows);
    } catch {
      setBad(true);
    } finally {
      setReading(false);
    }
  }
  return (
    <div className="space-y-4" data-testid="ff-activity">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="mr-auto flex items-center gap-2 font-medium">
          <FileChartColumn className="size-4 text-zk-emerald" />
          {l(imported ? "imported" : "overview")}
        </h4>
        {!imported && (
          <select
            className={select}
            aria-label={l("recent")}
            value={range}
            onChange={(e) => {
              setRange(Number(e.target.value));
              setRun("");
              reset();
            }}
          >
            <option value={1}>{l("recent")}</option>
            <option value={7}>{l("week")}</option>
            <option value={30}>{l("month")}</option>
          </select>
        )}
        <input
          type="file"
          hidden
          ref={input}
          accept=".jsonl,.ndjson"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void preview(file);
          }}
        />
        {imported ? (
          <Button
            variant="outline"
            onClick={() => {
              reset();
              setImported(undefined);
            }}
          >
            {l("exit")}
          </Button>
        ) : (
          <Button
            data-testid="ff-upload"
            disabled={reading}
            variant="outline"
            onClick={() => input.current?.click()}
          >
            <Upload />
            {l("load")}
          </Button>
        )}
      </div>
      {bad && (
        <p role="alert" className="text-ui-sm text-zk-rose">
          {l("bad")}
        </p>
      )}
      {imported && (
        <p className="rounded-lg bg-zk-cyan/10 p-3 text-ui-sm text-zk-cyan">{l("importNote")}</p>
      )}
      {!imported && runs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={l("run")}
            data-testid="ff-run"
            value={selected}
            className={select + " min-w-0 flex-1"}
            onChange={(e) => {
              reset();
              setRun(e.target.value);
            }}
          >
            <option value="">
              {l("allRuns")} · {runs.length}
            </option>
            {runs.map((id) => (
              <option value={id} key={id}>
                {l("run")} {id.slice(0, 8)}
              </option>
            ))}
          </select>
          <Button
            data-testid="ff-export"
            variant="outline"
            disabled={!selected}
            onClick={() => download(snapshot.events, selected)}
          >
            <ArrowDownToLine />
            {l("export")}
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        {(
          [
            ["requests", data.length, Layers3, "text-zk-indigo"],
            [
              "completed",
              data.filter((e) => isAction(e) && e.outcome === "ok").length,
              CircleCheck,
              "text-zk-emerald",
            ],
            [
              "blocked",
              data.filter((e) => e.outcome === "blocked").length,
              ShieldAlert,
              "text-zk-amber",
            ],
            ["p95", duration(p95), Timer, "text-zk-cyan"],
          ] as const
        ).map(([key, value, Icon, color]) => (
          <div key={key} className="min-w-0 rounded-xl border border-border bg-background/60 p-3">
            <div className="flex items-center gap-1.5 text-ui-xs text-foreground-subtle">
              <Icon className={"size-4 shrink-0 " + color} />
              {l(key)}
            </div>
            <div className="mt-2 break-words text-ui-xl font-semibold tabular-nums tracking-tight">
              {value}
            </div>
          </div>
        ))}
      </div>
      {!imported && data.length > 0 && (
        <figure className="rounded-xl border border-border px-3.5 py-3">
          <figcaption className="flex flex-wrap items-center justify-between gap-1 text-ui-sm">
            <span className="font-medium">
              {l("trend")}{" "}
              <span className="font-normal text-foreground-subtle">
                · {l(range === 1 ? "recentBars" : "daily")}
              </span>
            </span>
            <span className="flex items-center gap-1.5 text-ui-xs text-foreground-subtle">
              <i className="size-2 rounded-full bg-zk-amber" />
              {l("issues")}
            </span>
          </figcaption>
          <div className="relative mt-3 flex h-20 items-end justify-between gap-1 border-b border-border">
            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
            {bars.map((b, i) => {
              const label =
                axis.format(b.start) +
                " · " +
                l("requests") +
                " " +
                b.count +
                " · " +
                l("issues") +
                " " +
                b.issues;
              return (
                <div
                  className="relative flex h-full min-w-0 flex-1 items-end justify-center rounded-t hover:bg-hover"
                  key={i}
                  title={label}
                  role="img"
                  aria-label={label}
                >
                  <div
                    className="flex min-h-0.5 w-full max-w-12 flex-col justify-end overflow-hidden rounded-t bg-zk-emerald/15"
                    style={{ height: b.count ? (b.count / peak) * 85 + "%" : "2px" }}
                  >
                    <div className="min-h-0 flex-1 bg-zk-emerald/80" />
                    {b.issues > 0 && (
                      <div
                        className="bg-zk-amber"
                        style={{ height: (100 * b.issues) / b.count + "%" }}
                      />
                    )}
                  </div>
                  {b.count === peak && (
                    <span className="absolute top-0 text-ui-xs font-medium tabular-nums">
                      {peak}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-ui-xs tabular-nums text-foreground-subtle">
            <span>{axis.format(bars[0]!.start)}</span>
            <span>{axis.format(now)}</span>
          </div>
        </figure>
      )}
      {data.length > 0 ? (
        <div className="space-y-3 rounded-xl border border-border p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="font-medium">{l("legend")}</strong>
            <span className="flex items-center gap-1 text-ui-xs text-foreground-subtle">
              <ScanLine className="size-3.5" />
              {l("images")} · {data.filter((e) => e.image).length}
            </span>
          </div>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            {groups.map(({ key, total }) => (
              <div
                key={key}
                className={"bg-current " + shades[key]}
                style={{ width: (total * 100) / data.length + "%" }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {groups.map(({ key, total }) => (
              <button
                type="button"
                key={key}
                aria-pressed={key === filter}
                onClick={() => {
                  setLimit(12);
                  setFilter(key === filter ? "all" : key);
                }}
                className={
                  "flex items-center gap-1.5 rounded-md px-1.5 py-1 text-ui-xs hover:bg-hover " +
                  (filter === key ? "bg-muted" : "")
                }
              >
                <i className={"size-2 rounded-full bg-current " + shades[key]} />
                {l(key)} <b className="font-medium tabular-nums">{total}</b>
              </button>
            ))}
          </div>
          {imported && (
            <div className="space-y-2 border-t border-border pt-3">
              <h5 className="font-medium">{l("latency")}</h5>
              <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3">
                {clocks.map((k) => {
                  const values = imported.flatMap((e) =>
                    e.timings?.[k] === undefined ? [] : [e.timings[k]!],
                  );
                  return (
                    <div key={k} className="rounded-lg bg-muted/50 p-2">
                      <p className="text-ui-xs text-foreground-subtle">{l(k)}</p>
                      <p className="mt-1 text-ui-base font-medium tabular-nums">
                        {values.length ? duration(quantile(values, 0.5)) : l("missing")}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <p className="text-ui-xs text-foreground-subtle">{l(imported ? "timingNote" : "copy")}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-5 py-7 text-center">
          <History className="size-6 text-foreground-subtle" />
          <strong className="font-medium">
            {l(snapshot.policy.recording ? "empty" : "dataOff")}
          </strong>
          <p className="max-w-sm text-ui-sm text-foreground-subtle">{l("emptyNote")}</p>
          {!snapshot.policy.recording && (
            <Button variant="outline" disabled={locked} onClick={enable}>
              {l("startLog")}
            </Button>
          )}
        </div>
      )}
      {data.length > 0 && (
        <div>
          <div className="flex items-center justify-between gap-2 pb-2">
            <h4 className="font-medium">
              {l("timeline")}{" "}
              <span className="ml-1 font-normal text-foreground-subtle">{shown.length}</span>
            </h4>
            <select
              data-testid="ff-filter"
              aria-label={l("legend")}
              className={select}
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setLimit(12);
              }}
            >
              <option value="all">{l("all")}</option>
              {outcomes.map((k) => (
                <option value={k} key={k}>
                  {l(k)}
                </option>
              ))}
            </select>
          </div>
          <ol className="divide-y divide-border">
            {shown.slice(0, limit).map((e) => (
              <li className="flex flex-wrap items-center gap-2 py-2.5" key={e.id}>
                <div className="mr-auto min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    {l(e.action)}
                    <span className="text-ui-xs font-normal text-foreground-subtle">
                      {e.source === "freefall" ? "Freefall" : e.source === "sdk" ? "SDK" : "JSONL"}{" "}
                      · {l(e.mode)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-ui-xs tabular-nums text-foreground-subtle">
                    {imported
                      ? "+" + (e.at / 1000).toFixed(3) + " s"
                      : time.format(e.at) + " · " + e.run.slice(0, 6)}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-ui-sm">
                  <span className="text-foreground-subtle tabular-nums">{duration(e.ms)}</span>
                  <span className={"min-w-14 text-right font-medium " + shades[e.outcome]}>
                    {l(e.outcome)}
                  </span>
                </div>
              </li>
            ))}
          </ol>
          {shown.length === 0 && (
            <p className="py-3 text-center text-foreground-subtle">{l("none")}</p>
          )}
          {shown.length > limit && (
            <Button variant="outline" className="w-full" onClick={() => setLimit(limit + 20)}>
              {l("more")}
            </Button>
          )}
        </div>
      )}
      {!imported && snapshot.events.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
          {pending !== undefined ? (
            <>
              <p className="mr-auto text-ui-sm">{l("confirmNote")}</p>
              <Button variant="ghost" onClick={() => setPending(undefined)}>
                {l("cancel")}
              </Button>
              <Button
                data-testid="ff-confirm-clear"
                variant="destructive"
                disabled={locked}
                onClick={() => {
                  clear(pending);
                  reset();
                  setRun("");
                }}
              >
                {l("confirm")}
              </Button>
            </>
          ) : (
            <Button
              data-testid="ff-clear"
              variant="ghost"
              disabled={locked}
              className="text-foreground-subtle"
              onClick={() => setPending(snapshot.events[0]?.id)}
            >
              <Trash2 />
              {l("clear")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
