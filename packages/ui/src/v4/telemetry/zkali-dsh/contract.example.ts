/**
 * zkali-dsh-telemetry 标准调用示例。
 */
import type { ZkaliDshTelemetryContract } from "./contract.js";

export function exampleZkaliDshTelemetry(contract: ZkaliDshTelemetryContract): number {
  const telemetry = contract.deriveSessionTelemetry([], null);
  return telemetry.totalTokens;
}
