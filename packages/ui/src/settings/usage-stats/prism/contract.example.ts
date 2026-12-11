/**
 * obsidian-prism-dashboard 标准调用示例。
 */
import type { ObsidianPrismDashboardContract } from "./contract.js";

export function exampleObsidianPrismDashboard(contract: ObsidianPrismDashboardContract): number {
  return contract.snapshot?.summary.totalTokens ?? 0;
}
