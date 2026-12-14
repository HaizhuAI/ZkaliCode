import { AlertTriangle, Clock, Database, Gauge, Layers, Zap } from "lucide-react";
import { memo, useState } from "react";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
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
  const { intl } = useZCodeIntl();
  const label = (name: string) => intl.formatMessage({ id: "stats." + name });
  const hit = formatCacheHitFromRate(telemetry.cacheHitRate);
  const [contextMode, setContextMode] = useState<"turn" | "cumulative">("turn");
  const tokenLabel = label(contextMode === "turn" ? "input" : "cumulative");
  const maxTurnMs = telemetry.turnRows.reduce((max, row) => Math.max(max, row.totalDurationMs), 1);

  let runningCumulativeTokens = 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="zk-inspector zk-prism-surface flex max-h-[82vh] w-[min(96vw,1080px)] max-w-none flex-col gap-3 overflow-y-auto rounded-2xl p-3 sm:p-5">
        <DialogHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pr-8 text-left">
          <div className="space-y-1">
            <DialogTitle className="flex items-center gap-2 text-ui-lg font-semibold text-foreground">
              <Gauge className="size-4 text-zk-cyan" />
              <span>{label("details")}</span>
            </DialogTitle>
            <DialogDescription className="text-ui-sm text-foreground-subtle">
              {label("loaded")} ·{" "}
              {intl.formatMessage(
                { id: "stats.turns" },
                { turns: telemetry.turnsCount, steps: telemetry.stepsCount },
              )}{" "}
              · {label("tools")} {telemetry.totalToolCalls}
            </DialogDescription>
          </div>
          <div
            role="group"
            aria-label={label("usage")}
            className="inline-flex flex-wrap rounded-lg border border-border bg-surface p-0.5 text-ui-sm"
          >
            <button
              type="button"
              aria-pressed={contextMode === "turn"}
              onClick={() => setContextMode("turn")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors",
                contextMode === "turn"
                  ? "bg-card font-medium text-foreground shadow-xs"
                  : "text-foreground-subtle hover:text-foreground",
              )}
            >
              {label("input")}
            </button>
            <button
              type="button"
              aria-pressed={contextMode === "cumulative"}
              onClick={() => setContextMode("cumulative")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors",
                contextMode === "cumulative"
                  ? "bg-card font-medium text-foreground shadow-xs"
                  : "text-foreground-subtle hover:text-foreground",
              )}
            >
              {label("cumulative")}
            </button>
          </div>
        </DialogHeader>

        <div className="min-h-44 min-w-0 overflow-auto rounded-xl border border-border/80 bg-background/60">
          {telemetry.turnRows.length === 0 ? (
            <div className="flex h-44 items-center justify-center text-ui-base text-foreground-subtlest">
              {label("empty")}
            </div>
          ) : (
            <table className="zk-turn-table w-full border-collapse text-left text-ui-sm tabular-nums whitespace-nowrap">
              <thead className="sticky top-0 z-10 border-b border-border bg-popover/95 text-foreground-subtlest backdrop-blur-sm">
                <tr>
                  <th className="px-2.5 py-2.5 font-medium">{label("turn")}</th>
                  <th className="px-2.5 py-2.5 font-medium">{label("model")}</th>
                  <th className="px-2.5 py-2.5 text-right font-medium">{tokenLabel}</th>
                  <th className="px-2.5 py-2.5 text-right font-medium">{label("output")}</th>
                  <th className="px-2.5 py-2.5 text-right font-medium">{label("cache")}</th>
                  <th className="px-2.5 py-2.5 text-right font-medium">TTFT</th>
                  <th className="px-2.5 py-2.5 text-right font-medium">{label("speed")}</th>
                  <th className="px-2.5 py-2.5 font-medium">{label("latency")}</th>
                  <th className="px-2.5 py-2.5 text-right font-medium">{label("duration")}</th>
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
                      <td className="px-2.5 py-2.5 font-mono font-medium text-foreground">
                        #{row.turnIndex}
                        {row.toolCallCount > 0 ? (
                          <span className="ml-1.5 text-ui-xs text-foreground-subtlest">
                            {row.toolCallCount}T
                          </span>
                        ) : null}
                      </td>
                      <td
                        className="max-w-40 truncate px-2.5 py-2.5 font-mono text-foreground-subtle"
                        title={row.modelLabel}
                      >
                        {row.modelLabel}
                      </td>
                      <td
                        data-label={tokenLabel}
                        className="px-2.5 py-2.5 text-right font-mono text-foreground-subtle"
                      >
                        {contextMode === "turn"
                          ? row.hasInputUsage
                            ? formatCompactTokens(row.inputTokens)
                            : "—"
                          : formatCompactTokens(runningCumulativeTokens)}
                      </td>
                      <td
                        data-label={label("output")}
                        className="px-2.5 py-2.5 text-right font-mono text-foreground-subtle"
                      >
                        {row.hasOutputUsage ? formatCompactTokens(row.outputTokens) : "—"}
                        {row.reasoningTokens > 0 ? (
                          <span className="ml-1 text-ui-xs text-zk-indigo">
                            +{formatCompactTokens(row.reasoningTokens)}R
                          </span>
                        ) : null}
                      </td>
                      <td
                        data-label={label("cache")}
                        className="px-2.5 py-2.5 text-right font-mono"
                      >
                        {cachePct !== null ? (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-medium",
                              isCacheMiss
                                ? "text-zk-amber"
                                : (row.cacheHitRate ?? 0) >= 0.8
                                  ? "text-zk-emerald"
                                  : "text-zk-cyan",
                            )}
                          >
                            {isCacheMiss ? <AlertTriangle className="size-3" /> : null}
                            {cachePct}%
                          </span>
                        ) : (
                          <span className="text-foreground-subtlest">—</span>
                        )}
                      </td>
                      <td
                        data-label="TTFT"
                        className="px-2.5 py-2.5 text-right font-mono text-foreground-subtle"
                      >
                        {row.ttftMs !== null ? formatDurationMs(row.ttftMs) : "—"}
                      </td>
                      <td
                        data-label={label("speed")}
                        className="px-2.5 py-2.5 text-right font-mono font-medium text-zk-cyan"
                      >
                        {tps ? `${tps} tok/s` : "—"}
                      </td>
                      <td className="min-w-40 px-2.5 py-2.5" aria-label={label("latency")}>
                        <div className="h-2 w-full rounded-full bg-surface/80">
                          <div
                            className="flex h-full overflow-hidden rounded-full"
                            style={{ width: `${barScalePct}%` }}
                          >
                            {segs.ttftPct > 0 ? (
                              <div
                                className="h-full bg-zk-cyan"
                                style={{ width: `${segs.ttftPct}%` }}
                              />
                            ) : null}
                            {segs.decodePct > 0 ? (
                              <div
                                className="h-full bg-zk-emerald"
                                style={{ width: `${segs.decodePct}%` }}
                              />
                            ) : null}
                            {segs.toolPct > 0 ? (
                              <div
                                className="h-full bg-zk-amber"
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
                      <td
                        data-label={label("duration")}
                        className="px-2.5 py-2.5 text-right font-mono text-foreground"
                      >
                        {formatDurationMs(row.totalDurationMs)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 border-t border-border bg-popover/95 font-medium text-foreground backdrop-blur-sm">
                <tr>
                  <td className="px-2.5 py-2.5" colSpan={2}>
                    <span className="inline-flex items-center gap-1.5">
                      <Database className="size-3.5 text-zk-emerald" />
                      {label("session")}
                    </span>
                  </td>
                  <td data-label={tokenLabel} className="px-2.5 py-2.5 text-right font-mono">
                    {formatExactTokens(
                      contextMode === "turn" ? telemetry.inputTokens : telemetry.totalTokens,
                    )}
                  </td>
                  <td data-label={label("output")} className="px-2.5 py-2.5 text-right font-mono">
                    {formatExactTokens(telemetry.outputTokens)}
                  </td>
                  <td
                    data-label={label("cache")}
                    className="px-2.5 py-2.5 text-right font-mono text-zk-emerald"
                  >
                    {hit === null ? "—" : hit + "%"}
                  </td>
                  <td data-label="TTFT" className="px-2.5 py-2.5 text-right font-mono">
                    {telemetry.avgTtftMs !== null ? formatDurationMs(telemetry.avgTtftMs) : "—"}
                  </td>
                  <td
                    data-label={label("speed")}
                    className="px-2.5 py-2.5 text-right font-mono text-zk-cyan"
                  >
                    {formatTps(telemetry.avgTokensPerSecond)
                      ? `${formatTps(telemetry.avgTokensPerSecond)} tok/s`
                      : "—"}
                  </td>
                  <td className="px-2.5 py-2.5 text-ui-xs text-foreground-subtlest">
                    <span className="inline-flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-zk-cyan" />
                        TTFT
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-zk-emerald" />
                        Decode
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-zk-amber" />
                        Tool
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-foreground-subtlest/35" />
                        {label("other")}
                      </span>
                    </span>
                  </td>
                  <td data-label={label("duration")} className="px-2.5 py-2.5 text-right font-mono">
                    {formatDurationMs(
                      telemetry.turnRows.reduce((sum, row) => sum + row.totalDurationMs, 0),
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-ui-xs text-foreground-subtlest">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <Zap className="size-3.5 text-zk-cyan" />
              {label("read")}
              <strong className="font-mono text-zk-emerald">
                {formatExactTokens(telemetry.cacheReadTokens)}
              </strong>{" "}
              tok
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5 text-zk-amber" />
              {label("modelTime")} {formatDurationMs(telemetry.totalLlmMs)} · {label("tools")}{" "}
              {formatDurationMs(telemetry.totalToolMs)}
            </span>
            {telemetry.totalSubagents > 0 ? (
              <span className="inline-flex items-center gap-1">
                <Layers className="size-3.5 text-zk-indigo" />
                {label("agents")} {telemetry.totalSubagents}
              </span>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
});
