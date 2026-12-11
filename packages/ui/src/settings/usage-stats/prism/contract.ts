import type { AppUsageRange, AppUsageSnapshot } from "@zcode/shared";

/**
 * obsidian-prism-dashboard 对外契约：
 * 纯本地 SQLite 聚合的 Obsidian-Prism 风格 Token 与网安作战数据大屏展示层。
 */
export type ObsidianPrismDashboardId = string & { readonly __brand: "ObsidianPrismDashboardId" };

export interface ObsidianPrismDashboardContract {
  /** 当前统计窗口范围（7d / 30d / all）。 */
  range: AppUsageRange;
  /** 当前窗口聚合快照（可为 null 表示加载中或空态）。 */
  snapshot: AppUsageSnapshot | null;
  /** 全量累计聚合快照，用于 52 周热力图与连续活跃统计。 */
  lifetimeSnapshot: AppUsageSnapshot | null;
}
