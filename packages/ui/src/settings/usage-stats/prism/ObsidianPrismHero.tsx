import type { AppUsageRange, AppUsageSnapshot } from "@zcode/shared";
import { memo, useId } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Database,
  Download,
  RefreshCw,
  Timer,
  Activity,
} from "lucide-react";
import { formatDurationMs, formatTps } from "@/v4/telemetry/zkali-dsh/index.js";
import { control, card, accents, pct, useUsageLabels } from "./presentation.js";

// 等高线仅为装饰，数据趋势由下方的时间序列单独绘制。
const Terrain = memo(function Terrain() {
  const id = useId();
  return (
    <svg
      className="absolute inset-0 size-full"
      aria-hidden="true"
      preserveAspectRatio="none"
      viewBox="0 0 960 210"
    >
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#8effee" stopOpacity="0" />
          <stop offset=".54" stopColor="#78e9da" />
          <stop offset="1" stopColor="#83b3ff" />
        </linearGradient>
        <pattern id={id + "-grid"} width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".8" fill="white" opacity=".2" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={"url(#" + id + "-grid)"} />
      <g fill="none" stroke={"url(#" + id + ")"} strokeWidth=".85">
        {Array.from({ length: 38 }, (_, i) => (
          <path
            key={i}
            opacity={0.25 + i / 90}
            d={`M 180 ${150 + i * 2} C 380 ${180 - i * 2}, 425 ${26 + i * 6}, 583 ${110 + i * 2} S 798 ${-88 + i * 6}, 992 ${48 + i * 4}`}
          />
        ))}
      </g>
    </svg>
  );
});

export const ObsidianPrismHero = memo(function ObsidianPrismHero({
  snapshot,
  range,
  loading,
  onRangeChange,
  onRefresh,
  onExportJson,
}: {
  snapshot: AppUsageSnapshot | null;
  lifetimeSnapshot?: AppUsageSnapshot | null;
  range: AppUsageRange;
  loading: boolean;
  onRangeChange: (value: AppUsageRange) => void;
  onRefresh: () => void;
  onExportJson: () => void;
}) {
  const { label, locale, integer, compact } = useUsageLabels();
  const s = snapshot?.summary;
  const inTokens = s?.inputTokens ?? 0;
  const outTokens = s?.outputTokens ?? 0;
  const read = s?.cacheReadTokens;
  const cacheAvailable = !!inTokens && (!!read || !!s?.cacheCreationTokens);
  const series = snapshot?.dailyTelemetry?.slice(-14) ?? [];
  const time =
    snapshot && Number.isFinite(snapshot.generatedAt)
      ? new Date(snapshot.generatedAt).toLocaleTimeString(locale, {
          hour: "2-digit",
          minute: "2-digit",
        })
      : null;
  const items = [
    {
      icon: ArrowDownLeft,
      key: "input",
      value: s ? compact(inTokens) : "—",
      detail: s ? integer(inTokens) + " tok" : "—",
    },
    {
      icon: ArrowUpRight,
      key: "output",
      value: s ? compact(outTokens) : "—",
      detail: s ? integer(outTokens) + " tok" : "—",
    },
    {
      icon: Database,
      key: "cache",
      value: cacheAvailable ? pct(read, inTokens) : "—",
      detail: cacheAvailable ? label("read") + " " + compact(read ?? 0) : label("noCache"),
    },
    {
      icon: Timer,
      key: "speed",
      value: formatTps(s?.avgTokensPerSecond) ?? "—",
      detail:
        "TTFT · " +
        (s?.avgTimeToFirstTokenMs == null ? "—" : formatDurationMs(s.avgTimeToFirstTokenMs)),
    },
  ];
  return (
    <div data-testid="zkalicode-obsidian-prism-hero" className="grid gap-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-ui-sm text-foreground-subtle">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Activity className="size-4 text-zk-emerald" aria-hidden />
            {label("overview")}
          </span>
          {time && <span className="tabular-nums">{label("updated", { time })}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <div
            className="flex flex-wrap items-center rounded-xl border border-border bg-surface p-0.5"
            role="group"
            aria-label={label("period")}
          >
            {(["7d", "30d", "all"] as const).map((r) => (
              <button
                className={control}
                data-range={r}
                key={r}
                type="button"
                aria-pressed={r === range}
                onClick={() => onRangeChange(r)}
              >
                {label(r)}
              </button>
            ))}
          </div>
          <button
            className={control}
            type="button"
            title={label("refresh")}
            aria-label={label("refresh")}
            data-testid="usage-refresh"
            disabled={loading}
            onClick={onRefresh}
          >
            <RefreshCw className={loading ? "size-4 motion-safe:animate-spin" : "size-4"} />
          </button>
          <button
            className={control}
            type="button"
            title={label("export")}
            aria-label={label("export")}
            data-testid="usage-export"
            disabled={!snapshot || loading}
            onClick={onExportJson}
          >
            <Download className="size-4" />
          </button>
        </div>
      </header>
      <section className="zk-usage-summit relative isolate flex min-h-44 flex-col justify-between gap-6 overflow-hidden rounded-xl p-5 @2xl:min-h-52 @2xl:p-6">
        <Terrain />
        <div className="relative z-10">
          <h2 className="text-ui-base font-medium text-white/85">{label("total")}</h2>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <strong className="zk-usage-number font-semibold tabular-nums">
              {s ? integer(s.totalTokens) : "—"}
            </strong>
            <span className="text-ui-sm font-medium text-white/75">Tokens</span>
          </div>
        </div>
        <div className="relative z-10 flex flex-wrap items-center gap-x-5 gap-y-2 text-ui-sm text-white/80">
          {[
            [label("sessions"), s?.totalSessions],
            [label("turns"), s?.totalTurns],
            [label("active"), s?.activeDays],
            [label("calls"), s?.toolCallCount],
          ].map(([name, v]) => (
            <span key={name} className="inline-flex items-baseline gap-1.5">
              {name}
              <b className="text-ui-base font-medium tabular-nums text-white">
                {typeof v === "number" ? integer(v) : "—"}
              </b>
            </span>
          ))}
        </div>
      </section>
      <div className="grid min-w-0 grid-cols-2 gap-3 @3xl:grid-cols-4">
        {items.map(({ icon: Icon, key, value, detail }, i) => (
          <article className={card + " relative flex flex-col gap-1.5"} key={key}>
            <div className="flex flex-wrap items-center gap-1.5 text-ui-sm text-foreground-subtle">
              <span
                className="inline-flex size-6 items-center justify-center rounded-lg"
                style={{
                  color: accents[i],
                  backgroundColor: "color-mix(in srgb, " + accents[i] + " 12%, transparent)",
                }}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
              </span>
              {label(key)}
            </div>
            <strong className="zk-usage-value mt-1 font-semibold tabular-nums text-foreground">
              {value}
              {key === "speed" && value !== "—" && (
                <span className="ml-1 text-ui-sm font-normal text-foreground-subtle">tok/s</span>
              )}
            </strong>
            <span className="text-ui-sm tabular-nums text-foreground-subtle">{detail}</span>
            <MiniSeries
              color={accents[i]}
              values={series.map((d) =>
                key === "input"
                  ? d.inputTokens
                  : key === "output"
                    ? d.outputTokens
                    : key === "speed"
                      ? d.avgTokensPerSecond
                      : d.inputTokens > 0
                        ? d.cacheReadTokens / d.inputTokens
                        : null,
              )}
            />
          </article>
        ))}
      </div>
    </div>
  );
});

function MiniSeries({ color, values }: { color: string | undefined; values: (number | null)[] }) {
  const high = Math.max(0, ...values.map((v) => v ?? 0));
  if (!high || values.length < 2) return null;
  return (
    <div aria-hidden className="mt-2 flex h-5 items-end gap-1">
      {values.map((v, i) => (
        <span
          className="flex-1 rounded-sm"
          key={i}
          style={{
            height: Math.max(0, (v ?? 0) / high) * 100 + "%",
            backgroundColor: color,
            opacity: i === values.length - 1 ? 1 : 0.34 + (0.36 * (v ?? 0)) / high,
          }}
        />
      ))}
    </div>
  );
}
