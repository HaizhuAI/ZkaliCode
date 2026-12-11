import type {
  ConversationRow,
  ConversationSnapshot,
  TurnHeaderRow,
  TurnMetrics,
} from "@zcode/shared/zcode-protocol-v4";
import type { DerivedSessionTelemetry } from "./dshFormatters.js";

/**
 * zkali-dsh-telemetry 对外契约：
 * 提供 DSH 风格单轮回复下方遥测条（tok/s、TTFT、诚实缓存命中率）、
 * 输入框下方常驻三段遥测停靠条（含 Obsidian-Prism 流体上下文瓶）与逐轮统计弹窗。
 */
export type ZkaliDshTelemetryId = string & { readonly __brand: "ZkaliDshTelemetryId" };

export interface ZkaliDshTelemetryContract {
  /** 从 TurnHeaderRow 派生只读单轮指标，输入无效时返回 null。 */
  resolveTurnMetrics(header: TurnHeaderRow | undefined): TurnMetrics | null;
  /** 从完整窗口行与会话快照聚合会话级遥测与逐轮表格数据。 */
  deriveSessionTelemetry(
    rows: readonly ConversationRow[],
    snapshot: ConversationSnapshot | null | undefined,
  ): DerivedSessionTelemetry;
}
