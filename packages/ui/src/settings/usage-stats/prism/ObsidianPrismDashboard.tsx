import type { AppUsageRange, AppUsageSnapshot } from "@zcode/shared";
import { memo, useCallback } from "react";
import { TooltipProvider } from "@/components/ui/tooltip.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { UsageHeatmap } from "@/settings/usage-stats/UsageHeatmap.js";
import { UsageStatsErrorNotice } from "@/settings/usage-stats/UsageStatsErrorNotice.js";
import { DailyVelocityCacheChart } from "./DailyVelocityCacheChart.js";
import { HourlyPulseCard } from "./HourlyPulseCard.js";
import { ModelThroughputMatrix } from "./ModelThroughputMatrix.js";
import { ObsidianPrismHero } from "./ObsidianPrismHero.js";
import { SecurityToolArsenalCard } from "./SecurityToolArsenalCard.js";

/**
 * ZkaliCode Obsidian-Prism Token 与网安作战数据大屏（纯展示组件，支持真实数据与离线快照渲染）：
 * - Hero：NanoBanana 3 棱镜大气画布 + 动态浅水缓存玻璃瓶 + 2×2 核心遥测 KPI
 * - 趋势：每日双轴 Token 吞吐堆叠柱 + 缓存命中率曲线
 * - 节律：52 周活跃热力图 + 24 小时作战脉冲
 * - 矩阵：模型与网关 tok/s / TTFT / 缓存命中对比 + 网安 MCP 工具遥测
 */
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
  onRangeChange: (next: AppUsageRange) => void;
  onRefresh: () => void;
}) {
  const { intl, locale } = useZCodeIntl();
  const active = snapshot ?? lifetimeSnapshot;
  // 首次启动且尚未打开工作区会话时，后端尚未建立活跃 Agent 客户端会返回 `no_active_workspace`；
  // 此时属于正常的空态未初始化，不应向用户展示红色错误告警条。
  const visibleError =
    error && !error.toLowerCase().includes("no_active_workspace") ? error : null;

  const handleExportJson = useCallback(() => {
    if (!active) return;
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        product: "ZkaliCode",
        range,
        snapshot: active,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zkalicode-telemetry-${range}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [active, range]);

  return (
    <TooltipProvider delayDuration={120}>
      <div data-testid="zkalicode-token-dashboard" className="space-y-5">
      <ObsidianPrismHero
        snapshot={snapshot}
        lifetimeSnapshot={lifetimeSnapshot}
        range={range}
        loading={loading}
        onRangeChange={onRangeChange}
        onRefresh={onRefresh}
        onExportJson={handleExportJson}
      />

      {visibleError ? <UsageStatsErrorNotice error={visibleError} /> : null}

      {active ? (
        <>
          <DailyVelocityCacheChart snapshot={active} />

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <div className="zk-prism-surface rounded-2xl p-5">
              {lifetimeSnapshot?.heatmap.weeks.length ? (
                <UsageHeatmap
                  locale={locale}
                  intl={intl}
                  weeks={lifetimeSnapshot.heatmap.weeks}
                />
              ) : active.heatmap.weeks.length ? (
                <UsageHeatmap locale={locale} intl={intl} weeks={active.heatmap.weeks} />
              ) : (
                <div className="flex h-[180px] items-center justify-center text-ui-xs text-foreground-subtlest">
                  暂无年度活跃热力图记录
                </div>
              )}
            </div>

            <HourlyPulseCard hourlyActivity={active.hourlyActivity} />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <ModelThroughputMatrix models={active.models} />
            <SecurityToolArsenalCard tools={active.tools} />
          </div>
        </>
      ) : (
        <section className="zk-prism-surface rounded-2xl p-8 text-center">
          <div className="text-ui-base font-medium text-foreground">
            {loading ? "正在从本地 SQLite 聚合遥测数据..." : "本地遥测数据库尚无对话记录"}
          </div>
          <p className="mx-auto mt-1.5 max-w-lg text-ui-xs text-foreground-subtle">
            在主工作台通过 Allin Gateway、OpenCodeZen 免费池或任意自定义 API 发起安全分析对话后，
            每轮的 tok/s、TTFT、Prompt 缓存命中率与 MCP 工具遥测将实时沉淀至此大屏。
          </p>
        </section>
      )}
      </div>
    </TooltipProvider>
  );
});
