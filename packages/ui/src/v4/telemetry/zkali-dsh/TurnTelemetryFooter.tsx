import type { TurnHeaderRow } from "@zcode/shared/zcode-protocol-v4";
import { Database, Flame, Gauge, Layers, Zap } from "lucide-react";
import { memo, useMemo } from "react";
import { cn } from "@/components/lib/utils.js";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.js";
import {
  computeLatencySegments,
  formatCacheHitFromRate,
  formatCacheHitPercent,
  formatCompactTokens,
  formatDurationMs,
  formatExactTokens,
  formatTps,
  resolveTurnMetricsFromHeader,
} from "./dshFormatters.js";

function cacheToneClass(rate: number | null | undefined): string {
  if (rate === null || rate === undefined) return "text-foreground-subtlest";
  if (rate >= 0.8) return "text-[#10A37F]";
  if (rate >= 0.5) return "text-[#38BDF8]";
  return "text-[#F59E0B]";
}

/**
 * DSH 风格单轮对话遥测条（挂在每条助手回复下方操作栏右侧）：
 * - 直接展示 tok/s、TTFT、诚实缓存命中率（色阶区分）及可点击的「用量 XX.XK tok」胶囊
 * - 点击打开 DSH 同款 2 列详情弹窗 + 四段耗时拆分条（TTFT / Decode / Tool / Other）
 */
export const TurnTelemetryFooter = memo(function TurnTelemetryFooter({
  header,
  fallbackModel,
  toolCallCount = 0,
  subagentCount = 0,
  compact = false,
}: {
  header?: TurnHeaderRow;
  fallbackModel?: string | null;
  toolCallCount?: number;
  subagentCount?: number;
  compact?: boolean;
}) {
  const metrics = useMemo(
    () => resolveTurnMetricsFromHeader(header, fallbackModel, toolCallCount, subagentCount),
    [fallbackModel, header, subagentCount, toolCallCount],
  );

  if (!metrics) return null;

  const inputTotal = metrics.inputTokens ?? 0;
  const outputTotal = metrics.outputTokens ?? 0;
  const totalTokens = inputTotal + outputTotal;
  const cacheRead = metrics.cacheReadTokens ?? 0;
  const cacheWrite = metrics.cacheWriteTokens ?? 0;
  const uncachedInput =
    metrics.uncachedInputTokens ?? Math.max(0, inputTotal - cacheRead - cacheWrite);
  const reasoning = metrics.reasoningTokens ?? 0;

  const tpsText = formatTps(metrics.tokensPerSecond);
  const cachePctText =
    inputTotal > 0
      ? formatCacheHitPercent(cacheRead, inputTotal, 1)
      : formatCacheHitFromRate(metrics.cacheHitRate, 1);
  const ttftText = metrics.ttftMs && metrics.ttftMs > 0 ? formatDurationMs(metrics.ttftMs) : null;
  const totalDurationMs =
    header?.activeMs ??
    (header?.endedAt !== undefined && header?.startedAt !== undefined
      ? Math.max(0, header.endedAt - header.startedAt)
      : 0);
  const latencySegments = computeLatencySegments({
    ttftMs: metrics.ttftMs,
    decodeMs: metrics.decodeDurationMs,
    toolMs: metrics.toolDurationMs,
    totalMs: totalDurationMs,
  });

  const providerModelLabel =
    metrics.providerId && metrics.modelId
      ? `${metrics.providerId} / ${metrics.modelId}`
      : (metrics.modelId ?? metrics.providerId ?? null);

  return (
    <div
      data-zkalicode-turn-telemetry="true"
      className="ml-1 inline-flex flex-wrap items-center gap-1.5 text-ui-xs tabular-nums text-foreground-subtlest"
    >
      <span aria-hidden="true" className="text-border">
        ·
      </span>

      {tpsText ? (
        <span
          className="inline-flex items-center gap-1 font-mono text-[#38BDF8]"
          title="输出解码速度（Tokens per Second）"
        >
          <Zap className="size-3 shrink-0" />
          <span>{tpsText} tok/s</span>
        </span>
      ) : null}

      {!compact && ttftText ? (
        <span
          className="inline-flex items-center gap-0.5 font-mono text-foreground-subtle"
          title="首字延迟（Time To First Token）"
        >
          <span className="text-foreground-subtlest">TTFT</span>
          <span>{ttftText}</span>
        </span>
      ) : null}

      {cachePctText !== null ? (
        <span
          className={cn(
            "inline-flex items-center gap-1 font-mono font-medium",
            cacheToneClass(metrics.cacheHitRate),
          )}
          title={`Prompt 缓存命中率：${cachePctText}%（命中 ${formatExactTokens(cacheRead)} / 输入 ${formatExactTokens(inputTotal)} tok）`}
        >
          <Flame className="size-3 shrink-0" />
          <span>缓存 {cachePctText}%</span>
        </span>
      ) : null}

      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-testid="zkalicode-turn-usage-trigger"
            className="zk-dsh-pill inline-flex h-6 items-center gap-1 rounded-md px-1.5 font-mono text-ui-xs text-foreground-subtle hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-border-hover"
            aria-label="查看本轮遥测与 Token 详情"
          >
            <Database className="size-3 shrink-0 opacity-80" />
            <span>{totalTokens > 0 ? `用量 ${formatCompactTokens(totalTokens)} tok` : "遥测"}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          side="top"
          sideOffset={8}
          className="w-[340px] max-w-[calc(100vw-24px)] rounded-2xl border border-border bg-popover p-4 text-ui-xs text-popover-foreground shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 text-ui-sm font-medium text-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Database className="size-3.5 text-[#38BDF8]" />
              <span>本轮用量与性能</span>
            </span>
            <span className="font-mono tabular-nums text-foreground">
              {formatExactTokens(totalTokens)} tok
            </span>
          </div>

          <div className="mb-3 h-px w-full bg-border/80" />

          {latencySegments.totalMs > 0 ? (
            <div className="mb-3 space-y-1.5">
              <div className="flex items-center justify-between text-ui-xs text-foreground-subtlest">
                <span className="inline-flex items-center gap-1">
                  <Gauge className="size-3 text-[#10A37F]" />
                  <span>阶段耗时分布</span>
                </span>
                <span className="font-mono tabular-nums text-foreground-subtle">
                  {formatDurationMs(latencySegments.totalMs)}
                </span>
              </div>
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface">
                {latencySegments.ttftPct > 0 ? (
                  <div
                    className="h-full bg-[#38BDF8]/65"
                    style={{ width: `${latencySegments.ttftPct}%` }}
                    title={`TTFT ${formatDurationMs(metrics.ttftMs)}`}
                  />
                ) : null}
                {latencySegments.decodePct > 0 ? (
                  <div
                    className="h-full bg-[#10A37F]"
                    style={{ width: `${latencySegments.decodePct}%` }}
                    title={`Decode ${formatDurationMs(metrics.decodeDurationMs)}`}
                  />
                ) : null}
                {latencySegments.toolPct > 0 ? (
                  <div
                    className="h-full bg-[#F59E0B]"
                    style={{ width: `${latencySegments.toolPct}%` }}
                    title={`Tool ${formatDurationMs(metrics.toolDurationMs)}`}
                  />
                ) : null}
                {latencySegments.otherPct > 0 ? (
                  <div
                    className="h-full bg-foreground-subtlest/35"
                    style={{ width: `${latencySegments.otherPct}%` }}
                  />
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-ui-2xs text-foreground-subtlest">
                <span className="inline-flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-[#38BDF8]/70" />
                  TTFT {ttftText ?? "—"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-[#10A37F]" />
                  解码 {formatDurationMs(metrics.decodeDurationMs)}
                </span>
                {metrics.toolDurationMs && metrics.toolDurationMs > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-[#F59E0B]" />
                    工具 {formatDurationMs(metrics.toolDurationMs)}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}

          <dl className="grid grid-cols-[minmax(88px,auto)_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-ui-xs">
            {providerModelLabel ? (
              <>
                <dt className="text-foreground-subtlest">提供方 / 模型</dt>
                <dd className="break-all text-right font-mono text-foreground-subtle">
                  {providerModelLabel}
                </dd>
              </>
            ) : null}

            {tpsText ? (
              <>
                <dt className="text-foreground-subtlest">输出速度 (TPS)</dt>
                <dd className="text-right font-mono font-medium tabular-nums text-[#38BDF8]">
                  {tpsText} tok/s
                </dd>
              </>
            ) : null}

            {cachePctText !== null ? (
              <>
                <dt className="text-foreground-subtlest">缓存命中率</dt>
                <dd
                  className={cn(
                    "text-right font-mono font-medium tabular-nums",
                    cacheToneClass(metrics.cacheHitRate),
                  )}
                >
                  {cachePctText}%
                </dd>
              </>
            ) : null}

            <dt className="text-foreground-subtlest">未缓存输入</dt>
            <dd className="text-right font-mono tabular-nums text-foreground-subtle">
              {formatExactTokens(uncachedInput)} tok
            </dd>

            {cacheRead > 0 ? (
              <>
                <dt className="text-foreground-subtlest">缓存读取</dt>
                <dd className="text-right font-mono tabular-nums text-[#10A37F]">
                  {formatExactTokens(cacheRead)} tok
                </dd>
              </>
            ) : null}

            {cacheWrite > 0 ? (
              <>
                <dt className="text-foreground-subtlest">缓存写入</dt>
                <dd className="text-right font-mono tabular-nums text-[#818CF8]">
                  {formatExactTokens(cacheWrite)} tok
                </dd>
              </>
            ) : null}

            <dt className="text-foreground-subtlest">输出</dt>
            <dd className="text-right font-mono tabular-nums text-foreground-subtle">
              {formatExactTokens(outputTotal)} tok
              {reasoning > 0 ? (
                <span className="ml-1 text-foreground-subtlest">
                  （其中推理 {formatExactTokens(reasoning)}）
                </span>
              ) : null}
            </dd>

            {(metrics.toolCallCount ?? 0) > 0 || (metrics.subagentCount ?? 0) > 0 ? (
              <>
                <dt className="inline-flex items-center gap-1 text-foreground-subtlest">
                  <Layers className="size-3" />
                  <span>工具 / 子代理</span>
                </dt>
                <dd className="text-right font-mono tabular-nums text-foreground-subtle">
                  {metrics.toolCallCount ?? 0} 次工具 · {metrics.subagentCount ?? 0} 子智能体
                </dd>
              </>
            ) : null}
          </dl>
        </PopoverContent>
      </Popover>
    </div>
  );
});
