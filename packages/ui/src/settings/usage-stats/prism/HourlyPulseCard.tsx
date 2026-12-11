import type { AppUsageSnapshot } from "@zcode/shared";
import { Clock } from "lucide-react";
import { memo, useMemo } from "react";
import { formatCompactTokens } from "@/v4/telemetry/zkali-dsh/index.js";

/**
 * 24 小时网安作战节律柱状图（Obsidian Prism 风格）：
 * 直观展示团队在一天 24 小时内的 Agent Token 爆发高峰时段。
 */
export const HourlyPulseCard = memo(function HourlyPulseCard({
  hourlyActivity,
}: {
  hourlyActivity?: AppUsageSnapshot["hourlyActivity"];
}) {
  const buckets = useMemo(() => {
    const map = new Map<number, { totalTokens: number; requestCount: number }>();
    for (const item of hourlyActivity ?? []) {
      map.set(item.hour, { totalTokens: item.totalTokens, requestCount: item.requestCount });
    }
    return Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      totalTokens: map.get(hour)?.totalTokens ?? 0,
      requestCount: map.get(hour)?.requestCount ?? 0,
    }));
  }, [hourlyActivity]);

  const maxTokens = Math.max(1, ...buckets.map((b) => b.totalTokens));
  const peak = buckets.reduce(
    (best, cur) => (cur.totalTokens > best.totalTokens ? cur : best),
    buckets[0]!,
  );
  const hasAny = buckets.some((b) => b.totalTokens > 0);

  return (
    <section className="zk-prism-surface flex flex-col justify-between rounded-2xl p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-ui-base font-semibold text-foreground">
            <Clock className="size-4 text-[#38BDF8]" />
            <span>24h 作战节律脉冲</span>
          </h2>
          <p className="mt-0.5 text-ui-xs text-foreground-subtle">按本地时区聚合每小时请求强度</p>
        </div>
        {hasAny ? (
          <div className="rounded-lg border border-border/80 bg-background/70 px-2.5 py-1 text-right font-mono text-ui-2xs tabular-nums">
            <div className="text-foreground-subtlest">峰值时段</div>
            <div className="font-semibold text-[#38BDF8]">
              {peak.label} · {formatCompactTokens(peak.totalTokens)}
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex h-[124px] items-end gap-1 pt-2">
        {buckets.map((bucket) => {
          const ratio = bucket.totalTokens / maxTokens;
          const heightPct = bucket.totalTokens > 0 ? Math.max(8, Math.round(ratio * 100)) : 4;
          const barColor =
            ratio >= 0.75
              ? "bg-[#10A37F]"
              : ratio >= 0.4
                ? "bg-[#38BDF8]/80"
                : bucket.totalTokens > 0
                  ? "bg-[#38BDF8]/40"
                  : "bg-surface-hover";
          return (
            <div
              key={bucket.hour}
              className="group relative flex h-full flex-1 flex-col items-center justify-end"
              title={`${bucket.label} · ${formatCompactTokens(bucket.totalTokens)} tok (${bucket.requestCount} 次请求)`}
            >
              <div
                className={`w-full rounded-t-sm transition-opacity duration-150 group-hover:opacity-100 ${barColor}`}
                style={{ height: `${heightPct}%` }}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between font-mono text-ui-2xs text-foreground-subtlest">
        <span>00h</span>
        <span>06h</span>
        <span>12h</span>
        <span>18h</span>
        <span>23h</span>
      </div>
    </section>
  );
});
