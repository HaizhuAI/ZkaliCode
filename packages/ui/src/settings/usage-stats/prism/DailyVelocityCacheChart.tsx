import { memo, useId, useMemo, useState } from "react";
import type { AppUsageSnapshot } from "@zcode/shared";
import { ChartSpline } from "lucide-react";
import { card, control, title, pct, useUsageLabels } from "./presentation.js";

export const DailyVelocityCacheChart = memo(function DailyVelocityCacheChart({
  snapshot,
}: {
  snapshot: AppUsageSnapshot;
}) {
  const { label, compact, integer } = useUsageLabels();
  const [mode, setMode] = useState<"tokens" | "cache">("tokens");
  const [cursor, setCursor] = useState<number | null>(null);
  const id = useId();
  const days = useMemo(() => {
    if (snapshot.dailyTelemetry?.length)
      return snapshot.dailyTelemetry.map((d) => ({
        date: d.date,
        total: d.totalTokens,
        read: d.cacheReadTokens,
        input: d.inputTokens,
      }));
    // 老版本只保留每日模型总量，不能根据固定比例推算输入、输出或缓存。
    return snapshot.dailyModelUsage.map((d) => ({
      date: d.date,
      total: d.models.reduce((sum, m) => sum + m.totalTokens, 0),
      read: undefined,
      input: 0,
    }));
  }, [snapshot.dailyModelUsage, snapshot.dailyTelemetry]);
  const index = Math.max(0, Math.min(cursor ?? days.length - 1, days.length - 1));
  const selected = days[index];
  const isCache = mode === "cache";
  const metric = (d: (typeof days)[number]) => (isCache ? (d.read ?? 0) : d.total);
  const top = days.reduce((max, d) => Math.max(max, metric(d)), 0);
  const x = (i: number) => (days.length === 1 ? 50 : (100 * i) / (days.length - 1));
  const y = (d: (typeof days)[number]) => 97 - (90 * metric(d)) / Math.max(top, 1);
  const points = days.map((d, i) => [x(i), y(d)] as const);
  // 用水平切线连接采样点，曲线始终位于相邻两日的值之间。
  const line = points
    .map(([a, b], i) => {
      const prev = points[i - 1];
      if (!prev) return "M" + a + " " + b;
      const mid = (prev[0] + a) / 2;
      return "C" + mid + " " + prev[1] + " " + mid + " " + b + " " + a + " " + b;
    })
    .join(" ");
  const color = isCache ? "var(--u-lilac)" : "var(--u-sea)";
  const marks = Array.from(new Set([0, Math.round((days.length - 1) / 2), days.length - 1]));
  const recorded = snapshot.summary.cacheReadTokens > 0 || snapshot.summary.cacheCreationTokens > 0;
  return (
    <section className={card + " flex flex-col gap-3"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={title}>
          <ChartSpline className="size-4 text-foreground-subtle" aria-hidden />
          {label("trend")}
        </h3>
        <div
          className="flex flex-wrap rounded-xl bg-surface p-0.5"
          role="group"
          aria-label={label("trend")}
        >
          {(["tokens", "cache"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={control}
              aria-pressed={mode === m}
              data-metric={m}
              onClick={() => setMode(m)}
            >
              {m === "tokens" ? "Token" : label("read")}
            </button>
          ))}
        </div>
      </div>
      {selected && (!isCache || (recorded && selected.read !== undefined)) ? (
        <>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-ui-sm tabular-nums text-foreground-subtle">
            <span>{selected.date}</span>
            <strong className="text-ui-lg font-semibold text-foreground">
              {integer(metric(selected))} tok
            </strong>
            {recorded && selected.input > 0 && (
              <span>
                {label("cache")} {pct(selected.read, selected.input)}
              </span>
            )}
          </div>
          <div className="flex min-h-36 flex-1 gap-2 text-ui-xs tabular-nums text-foreground-subtle">
            <div className="flex shrink-0 flex-col justify-between py-1 text-right">
              {[1, 0.5, 0].map((k) => (
                <span key={k}>{compact(Math.round(k * top))}</span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              <div className="absolute inset-x-0 inset-y-1.5">
                <svg
                  aria-hidden
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="size-full overflow-visible"
                >
                  <defs>
                    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={color} stopOpacity=".3" />
                      <stop offset="100%" stopColor={color} stopOpacity=".015" />
                    </linearGradient>
                  </defs>
                  {[7, 29.5, 52, 74.5, 97].map((v) => (
                    <path
                      key={v}
                      d={"M0 " + v + " H100"}
                      stroke="var(--color-border)"
                      strokeDasharray="3 4"
                      vectorEffect="non-scaling-stroke"
                      fill="none"
                    />
                  ))}
                  <path
                    d={line + " L" + x(days.length - 1) + " 97 L" + x(0) + " 97 Z"}
                    fill={"url(#" + id + ")"}
                  />
                  <path
                    d={line}
                    fill="none"
                    stroke={color}
                    strokeWidth="2.5"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 w-px"
                  style={{ left: x(index) + "%", backgroundColor: color, opacity: 0.45 }}
                />
                <span
                  aria-hidden
                  className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card"
                  style={{ top: y(selected) + "%", left: x(index) + "%", backgroundColor: color }}
                />
              </div>
              <input
                type="range"
                data-testid="usage-day-selector"
                min={0}
                max={days.length - 1}
                value={index}
                className="absolute inset-0 size-full cursor-crosshair opacity-0"
                aria-label={label("day")}
                aria-valuetext={selected.date + " · " + integer(metric(selected)) + " tok"}
                onChange={(e) => setCursor(Number(e.currentTarget.value))}
                onPointerMove={(e) => {
                  if (e.pointerType === "mouse") {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setCursor(
                      Math.round(
                        ((e.clientX - rect.left) / Math.max(rect.width, 1)) * (days.length - 1),
                      ),
                    );
                  }
                }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-1 text-ui-xs tabular-nums text-foreground-subtle">
            {marks.map((i) => (
              <span key={i}>{days[i]?.date.slice(5)}</span>
            ))}
          </div>
        </>
      ) : (
        <p className="my-auto py-8 text-center text-ui-sm text-foreground-subtle">
          {label(isCache ? "noCache" : "empty")}
        </p>
      )}
    </section>
  );
});
