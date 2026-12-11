/**
 * zkali-dsh-telemetry 模块清单（architecture-governance managed 模块）。
 * 层：ui。修改 requires 时同步更新 architecture-policy.yaml（检查器会校验两者一致）。
 */
export const zkaliDshTelemetryModule = {
  id: "zkali-dsh-telemetry",
  requires: ["shared", "ui"],
  provides: ["zkali-dsh-telemetry"],
  publicEntrypoints: ["index.ts", "contract.ts"],
} as const;
