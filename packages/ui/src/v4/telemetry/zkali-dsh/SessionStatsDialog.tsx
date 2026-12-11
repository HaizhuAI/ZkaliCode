import { AlertTriangle, Clock, Database, Gauge, Layers, Zap } from "lucide-react";
import { memo, useState } from "react";
import { cn } from "@/components/lib/utils.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.js";
import {
  computeLatencySegments,
  formatCacheHitFromRate,
  formatCacheHitPercent,
  formatCompactTokens,
  formatDurationMs,
  formatExactTokens,
  formatTps,
  type DerivedSessionTelemetry,
} from "./dshFormatters.js";

/**
 * DSH 风格「逐轮性能与 Token 统计表」（移植自 dsh-experimental-client-ui-stats）：
 * - 平方根归一化 4 段耗时条（TTFT / Decode / Tool / Other）
 * - 最新上下文 vs 累计 Token 切换
 * - 低缓存命中（< 50%）醒目标识 + 底部固定全会话汇总行
 */
export const SessionStatsDialog = memo(function SessionStatsDialog({
  open,
  onOpenChange,
  telemetry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  telemetry: DerivedSessionTelemetry;
}) {
  const [contextMode, setContextMode] = useState<"turn" | "cumulative">("turn");
  const maxTurnMs = telemetry.turnRows.reduce(
    (max, row) => Math.max(max, row.totalDurationMs),
    1,
  );

  let runningCumulativeTokens = 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="zk-prism-surface flex max-h-[82vh] w-[min(96vw,960px)] max-w-none flex-col gap-4 overflow-hidden rounded-2xl p-5">
        <DialogHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pr-8 text-left">
          <div className="space-y-1">
            <DialogTitle className="flex items-center gap-2 text-ui-lg font-semibold text-foreground">
              <Gauge className="size-4 text-[#38BDF8]" />
              <span>会话逐轮遥测分析（DSH Statistics）</span>
            </DialogTitle>
            <DialogDescription className="text-ui-sm text-foreground-subtle">
              共 {telemetry.turnsCount} 轮 · {telemetry.stepsCount} 次模型请求 ·{" "}
              {telemetry.totalToolCalls} 次工具调用 · {telemetry.totalSubagents} 次子智能体派发
            </DialogDescription>
          </div>
          <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-ui-xs">
            <button
              type="button"
              onClick={() => setContextMode("turn")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors",
                contextMode === "turn"
                  ? "bg-card font-medium text-foreground shadow-xs"
                  : "text-foreground-subtle hover:text-foreground",
              )}
            >
              单轮输入
            </button>
            <button
              type="button"
              onClick={() => setContextMode("cumulative")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors",
                contextMode === "cumulative"
                  ? "bg-card font-medium text-foreground shadow-xs"
                  : "text-foreground-subtle hover:text-foreground",
              )}
            >
              累计总量
            </button>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-border/80 bg-background/60">
          {telemetry.turnRows.length === 0 ? (
            <div className="flex h-44 items-center justify-center text-ui-base text-foreground-subtlest">
              当前会话尚无已完成的遥测轮次
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-ui-xs tabular-nums">
              <thead className="sticky top-0 z-10 border-b border-border bg-popover/95 text-foreground-subtlest backdrop-blur-sm">
                <tr>
                  <th className="px-3 py-2.5 font-medium">轮次</th>
                  <th className="px-3 py-2.5 font-medium">模型</th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    {contextMode === "turn" ? "输入" : "累计 Token"}
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">输出</th>
                  <th className="px-3 py-2.5 text-right font-medium">缓存命中</th>
                  <th className="px-3 py-2.5 text-right font-medium">TTFT</th>
                  <th className="px-3 py-2.5 text-right font-medium">输出速度</th>
                  <th className="px-3 py-2.5 font-medium">阶段耗时分布（√ 缩放）</th>
                  <th className="px-3 py-2.5 text-right font-medium">总用时</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {telemetry.turnRows.map((row) => {
                  runningCumulativeTokens += row.totalTokens;
                  const cachePct =
                    row.inputTokens > 0
                      ? formatCacheHitPercent(row.cacheReadTokens, row.inputTokens, 1)
                      : formatCacheHitFromRate(row.cacheHitRate, 1);
                  const isCacheMiss =
                    row.cacheHitRate !== null && row.cacheHitRate < 0.5 && row.inputTokens > 0;
                  const tps = formatTps(row.tokensPerSecond);
                  const segs = computeLatencySegments({
                    ttftMs: row.ttftMs ?? 0,
                    decodeMs: row.decodeDurationMs,
                    toolMs: row.toolDurationMs,
                    totalMs: row.totalDurationMs,
                  });
                  const barScalePct = Math.max(
                    6,
                    Math.min(100, Math.sqrt(row.totalDurationMs / maxTurnMs) * 100),
                  );

                  return (
                    <tr key={row.turnId} className="hover:bg-surface/70">
                      <td className="px-3 py-2.5 font-mono font-medium text-foreground">
                        #{row.turnIndex}
                        {row.toolCallCount > 0 ? (
                          <span className="ml-1.5 text-ui-2xs text-foreground-subtlest">
                            {row.toolCallCount}T
                          </span>
                        ) : null}
                      </td>
                      <td
                        className="max-w-[160px] truncate px-3 py-2.5 font-mono text-foreground-subtle"
                        title={row.modelLabel}
                      >
                        {row.modelLabel}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-foreground-subtle">
                        {formatCompactTokens(
                          contextMode === "turn" ? row.inputTokens : runningCumulativeTokens,
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-foreground-subtle">
                        {formatCompactTokens(row.outputTokens)}
                        {row.reasoningTokens > 0 ? (
                          <span className="ml-1 text-ui-2xs text-[#818CF8]">
                            +{formatCompactTokens(row.reasoningTokens)}R
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {cachePct !== null ? (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-medium",
                              isCacheMiss
                                ? "text-[#F59E0B]"
                                : (row.cacheHitRate ?? 0) >= 0.8
                                  ? "text-[#10A37F]"
                                  : "text-[#38BDF8]",
                            )}
                          >
                            {isCacheMiss ? <AlertTriangle className="size-3" /> : null}
                            {cachePct}%
                          </span>
                        ) : (
                          <span className="text-foreground-subtlest">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-foreground-subtle">
                        {row.ttftMs ? formatDurationMs(row.ttftMs) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-medium text-[#38BDF8]">
                        {tps ? `${tps} tok/s` : "—"}
                      </td>
                      <td className="min-w-[150px] px-3 py-2.5">
                        <div className="h-2 w-full rounded-full bg-surface/80">
                          <div
                            className="flex h-full overflow-hidden rounded-full"
                            style={{ width: `${barScalePct}%` }}
                          >
                            {segs.ttftPct > 0 ? (
                              <div
                                className="h-full bg-[#38BDF8]/65"
                                style={{ width: `${segs.ttftPct}%` }}
                              />
                            ) : null}
                            {segs.decodePct > 0 ? (
                              <div
                                className="h-full bg-[#10A37F]"
                                style={{ width: `${segs.decodePct}%` }}
                              />
                            ) : null}
                            {segs.toolPct > 0 ? (
                              <div
                                className="h-full bg-[#F59E0B]"
                                style={{ width: `${segs.toolPct}%` }}
                              />
                            ) : null}
                            {segs.otherPct > 0 ? (
                              <div
                                className="h-full bg-foreground-subtlest/35"
                                style={{ width: `${segs.otherPct}%` }}
                              />
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-foreground">
                        {formatDurationMs(row.totalDurationMs)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 border-t border-border bg-popover/95 font-medium text-foreground backdrop-blur-sm">
                <tr>
                  <td className="px-3 py-2.5" colSpan={2}>
                    <span className="inline-flex items-center gap-1.5">
                      <Database className="size-3.5 text-[#10A37F]" />
                      全会话汇总（{telemetry.turnsCount} 轮）
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {formatExactTokens(telemetry.inputTokens)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {formatExactTokens(telemetry.outputTokens)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#10A37F]">
                    {formatCacheHitFromRate(telemetry.cacheHitRate, 1) ?? "0"}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {telemetry.avgTtftMs ? formatDurationMs(telemetry.avgTtftMs) : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#38BDF8]">
                    {formatTps(telemetry.avgTokensPerSecond)
                      ? `${formatTps(telemetry.avgTokensPerSecond)} tok/s`
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-ui-2xs text-foreground-subtlest">
                    <span className="inline-flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-[#38BDF8]/70" />
                        TTFT
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-[#10A37F]" />
                        Decode
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-[#F59E0B]" />
                        Tool
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {formatDurationMs(telemetry.totalLlmMs + telemetry.totalToolMs)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-ui-xs text-foreground-subtlest">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <Zap className="size-3.5 text-[#38BDF8]" />
              缓存读取已节省{" "}
              <strong className="font-mono text-[#10A37F]">
                {formatExactTokens(telemetry.cacheReadTokens)}
              </strong>{" "}
              输入 Token
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5 text-[#F59E0B]" />
              模型 {formatDurationMs(telemetry.totalLlmMs)} · 工具{" "}
              {formatDurationMs(telemetry.totalToolMs)}
            </span>
            {telemetry.totalSubagents > 0 ? (
              <span className="inline-flex items-center gap-1">
                <Layers className="size-3.5 text-[#818CF8]" />
                子智能体协作 {telemetry.totalSubagents} 次
              </span>
            ) : null}
          </div>
          <span className="font-mono">ZkaliCode Telemetry Engine</span>
        </div>
      </DialogContent>
    </Dialog>
  );
});
