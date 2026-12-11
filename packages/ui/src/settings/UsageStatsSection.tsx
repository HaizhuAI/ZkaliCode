import { AppUsagePanel } from "@/settings/usage-stats/AppUsagePanel.js";
import type { CodingPlanUsageSource } from "@/settings/usage-stats/CodingPlanUsagePanel.js";

export type UsageStatsSectionTab = "app" | "codingPlan" | `codingPlan:${string}`;

export function UsageStatsSection(_props: {
  activeTab: UsageStatsSectionTab;
  providerSourcesLoading: boolean;
  workspaceIdentity?: string;
  workspacePath?: string;
  selectedCodingPlanSource?: CodingPlanUsageSource | null;
}) {
  // ZkaliCode 统一呈现基于本地 SQLite 聚合的 Obsidian-Prism Token 与网安作战数据大屏，移除云端 Coding Plan 标签页。
  return <AppUsagePanel />;
}
