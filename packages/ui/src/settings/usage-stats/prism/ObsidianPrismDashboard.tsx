import type { AppUsageRange, AppUsageSnapshot } from "@zcode/shared";
import { memo, useCallback } from "react";
import { ChartNoAxesCombined } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { UsageHeatmap } from "@/settings/usage-stats/UsageHeatmap.js";
import { UsageStatsErrorNotice } from "@/settings/usage-stats/UsageStatsErrorNotice.js";
import { DailyVelocityCacheChart } from "./DailyVelocityCacheChart.js";
import { HourlyPulseCard } from "./HourlyPulseCard.js";
import { ModelThroughputMatrix } from "./ModelThroughputMatrix.js";
import { ObsidianPrismHero } from "./ObsidianPrismHero.js";
import { SecurityToolArsenalCard } from "./SecurityToolArsenalCard.js";
import { card, useUsageLabels } from "./presentation.js";

export const ObsidianPrismDashboard = memo(function ObsidianPrismDashboard({
  snapshot,
  lifetimeSnapshot,
  range,
  loading,
  error,
  onRangeChange,
  onRefresh,
}: {
  snapshot: AppUsageSnapshot | null;
  lifetimeSnapshot: AppUsageSnapshot | null;
  range: AppUsageRange;
  loading: boolean;
  error: string | null;
  onRangeChange: (value: AppUsageRange) => void;
  onRefresh: () => void;
}) {
  const { intl, locale } = useZCodeIntl();
  const { label } = useUsageLabels();
  // 切换时间范围时旧快照仍在 hook 中，不能显示、导出为新周期或用全量数据补齐。
  const active = snapshot?.range === range ? snapshot : null;
  const visibleError = error && !error.toLowerCase().includes("no_active_workspace") ? error : null;
  const handleExportJson = useCallback(() => {
    if (!active || loading) return;
    const payload = JSON.stringify(
      {
        product: "ZkaliCode",
        exportedAt: new Date().toISOString(),
        range: active.range,
        snapshot: active,
      },
      null,
      2,
    );
    const url = URL.createObjectURL(
      new Blob([payload], { type: "application/json;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download =
      "zkalicode-telemetry-" + active.range + "-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [active, loading]);
  const hasActivity =
    active &&
    (active.summary.totalTokens > 0 ||
      active.summary.totalTurns > 0 ||
      active.summary.toolCallCount > 0);
  return (
    <TooltipProvider delayDuration={100}>
      <div
        data-testid="zkalicode-token-dashboard"
        className="zk-usage @container grid min-w-0 grid-cols-1 gap-3"
        aria-busy={loading}
      >
        <ObsidianPrismHero
          snapshot={active}
          range={range}
          loading={loading}
          onRangeChange={onRangeChange}
          onRefresh={onRefresh}
          onExportJson={handleExportJson}
        />
        {visibleError && <UsageStatsErrorNotice error={visibleError} />}
        {hasActivity ? (
          <>
            <div className="grid min-w-0 grid-cols-1 gap-3 @2xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
              <DailyVelocityCacheChart key={range} snapshot={active} />
              <HourlyPulseCard hourlyActivity={active.hourlyActivity} />
            </div>
            <div className="grid min-w-0 grid-cols-1 gap-3 @2xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <ModelThroughputMatrix models={active.models} />
              <SecurityToolArsenalCard tools={active.tools} />
            </div>
          </>
        ) : (
          <section
            data-testid="usage-empty"
            className={
              card +
              " grid min-h-36 place-content-center justify-items-center gap-2 text-center text-ui-base text-foreground-subtle"
            }
          >
            <ChartNoAxesCombined className="size-6" aria-hidden />
            {label(loading ? "loading" : "empty")}
          </section>
        )}
        {!!lifetimeSnapshot?.heatmap.weeks.length && (
          <section className={card}>
            <div className="mb-3 text-ui-sm font-medium text-foreground-subtle">
              {label("year")}
            </div>
            <UsageHeatmap locale={locale} intl={intl} weeks={lifetimeSnapshot.heatmap.weeks} />
          </section>
        )}
        <p className="px-1 text-ui-sm leading-relaxed text-foreground-subtle">{label("note")}</p>
      </div>
    </TooltipProvider>
  );
});
