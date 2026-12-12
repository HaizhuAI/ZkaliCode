import type { ConversationRow, ConversationSnapshot } from "@zcode/shared/zcode-protocol-v4";
import { BarChart3, Database, Flame, Gauge, Layers, TableProperties, Zap } from "lucide-react";
import { memo, useCallback, useMemo, useState } from "react";
import { cn } from "@/components/lib/utils.js";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.js";
import { setPendingSettingsSectionIntent } from "@/lib/settingsNavigation.js";
import { useOptionalTabStore } from "@/store/TabStoreProvider.js";
import {
  deriveSessionTelemetry,
  formatCacheHitFromRate,
  formatCacheHitPercent,
  formatCompactTokens,
  formatDurationMs,
  formatExactTokens,
  formatTps,
} from "./dshFormatters.js";
import { SessionStatsDialog } from "./SessionStatsDialog.js";

/**
 * Obsidian Prism 灵感：微型流体上下文玻璃瓶（Shallow-Water Context Vial）。
 * 按上下文水位动态着色（<70% 翡翠/青，70–88% 琥珀，>=88% 玫红）并带微弱液面波动。
 */
function ShallowWaterContextVial({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const fillY = 17 - (clamped / 100) * 13;
  const tone =
    clamped >= 88
      ? { stroke: "var(--zk-prism-rose)", fill: "var(--zk-prism-rose)" }
      : clamped >= 70
        ? { stroke: "var(--zk-prism-amber)", fill: "var(--zk-prism-amber)" }
        : { stroke: "var(--zk-prism-cyan)", fill: "var(--zk-prism-emerald)" };
  const clipId = `zk-vial-clip-${clamped}`;

  return (
    <svg
      width="13"
      height="16"
      viewBox="0 0 13 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="2" y="3" width="9" height="11.5" rx="3" />
        </clipPath>
      </defs>
      <rect
        x="1.5"
        y="2.5"
        width="10"
        height="12.5"
        rx="3.5"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1.1"
      />
      <rect x="4" y="0.9" width="5" height="1.6" rx="0.8" fill="currentColor" fillOpacity="0.45" />
      <g clipPath={`url(#${clipId})`}>
        <g className="zk-vial-wave">
          <path
            d={`M0 ${fillY} Q3 ${fillY - 1.1} 6.5 ${fillY} T13 ${fillY} T19.5 ${fillY} T26 ${fillY} V17 H0 Z`}
            fill={tone.fill}
            fillOpacity="0.72"
          />
        </g>
        <line
          x1="2"
          x2="11"
          y1={fillY}
          y2={fillY}
          stroke={tone.stroke}
          strokeOpacity="0.9"
          strokeWidth="0.8"
        />
      </g>
    </svg>
  );
}

function classifyContextBuckets(
  breakdown: ReadonlyArray<{ key: string; tokens: number }>,
  totalUsed: number,
): { system: number; tools: number; messages: number } {
  if (breakdown.length === 0) {
    return { system: 0, tools: 0, messages: totalUsed };
  }
  let system = 0;
  let tools = 0;
  let messages = 0;
  for (const item of breakdown) {
    const k = item.key.toLowerCase();
    const val = Math.max(0, item.tokens);
    if (k.includes("system") || k.includes("kernel") || k.includes("agent") || k.includes("memory")) {
      system += val;
    } else if (k.includes("tool") || k.includes("mcp") || k.includes("skill")) {
      tools += val;
    } else {
      messages += val;
    }
  }
  const sum = system + tools + messages;
  if (sum <= 0 && totalUsed > 0) {
    return { system: 0, tools: 0, messages: totalUsed };
  }
  return { system, tools, messages };
}

/**
 * DSH 风格输入框底部常驻遥测停靠条（挂在悬浮胶囊输入框正下方）：
 * 1. ActivityPill：轮次 / 步数 · 输出速度 tok/s（点击展开会话统计 + 逐轮表入口）
 * 2. UsagePill：总 Token · 缓存命中率 %（支持本轮 / 全会话累计切换）
 * 3. ObsidianPrismContextVial：流体玻璃瓶上下文水位 + 3 段结构分布（系统 / 工具 / 消息）
 * 4. Token 数据大屏一键直达按钮
 */
export const ComposerTelemetryDock = memo(function ComposerTelemetryDock({
  rows,
  snapshot,
  onOpenDashboard,
  className,
}: {
  rows: readonly ConversationRow[];
  snapshot: ConversationSnapshot | null | undefined;
  onOpenDashboard?: () => void;
  className?: string;
}) {
  const openSettingsTab = useOptionalTabStore((state) => state.openSettingsTab);
  const [cacheScope, setCacheScope] = useState<"session" | "latest">("session");
  const [statsDialogOpen, setStatsDialogOpen] = useState(false);

  const telemetry = useMemo(() => deriveSessionTelemetry(rows, snapshot), [rows, snapshot]);

  const openTelemetryDashboard = useCallback(() => {
    if (onOpenDashboard) {
      onOpenDashboard();
      return;
    }
    setPendingSettingsSectionIntent("usage");
    openSettingsTab();
  }, [onOpenDashboard, openSettingsTab]);

  const displayTps = formatTps(telemetry.latestTokensPerSecond ?? telemetry.avgTokensPerSecond);
  const activeCacheRate =
    cacheScope === "latest"
      ? (telemetry.latestCacheHitRate ?? telemetry.cacheHitRate)
      : telemetry.cacheHitRate;
  const cachePctDock =
    cacheScope === "session" && telemetry.inputTokens > 0
      ? formatCacheHitPercent(telemetry.cacheReadTokens, telemetry.inputTokens, 1)
      : formatCacheHitFromRate(activeCacheRate, 1);

  const contextBuckets = useMemo(
    () => classifyContextBuckets(telemetry.contextBreakdown, telemetry.contextUsed),
    [telemetry.contextBreakdown, telemetry.contextUsed],
  );
  const bucketTotal = Math.max(
    1,
    contextBuckets.system + contextBuckets.tools + contextBuckets.messages,
  );
  const contextPct = telemetry.contextPercent ?? 0;

  const modelLabel = snapshot?.config.provider && snapshot?.config.model
    ? `${snapshot.config.provider} · ${snapshot.config.model}`
    : (snapshot?.config.model ?? null);

  return (
    <>
      <div
        data-zkalicode-composer-dock="true"
        className={cn(
          "flex min-h-[24px] w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-1.5 text-ui-xs tabular-nums text-foreground-subtlest select-none",
          className,
        )}
      >
        {/* 1. ActivityPill：轮次 / 步数 · tok/s */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="zkalicode-dock-activity-pill"
              className="zk-dsh-pill inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-ui-xs text-foreground-subtlest hover:bg-surface-hover hover:text-foreground"
            >
              <Gauge
                className={cn(
                  "size-3.5 shrink-0",
                  telemetry.isRunning ? "animate-pulse text-zk-cyan" : "text-foreground-subtlest",
                )}
              />
              {telemetry.turnsCount > 0 ? (
                <span>
                  {telemetry.turnsCount} 轮 {telemetry.stepsCount} 步
                </span>
              ) : (
                <span>就绪</span>
              )}
              {displayTps ? (
                <>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-mono font-medium text-zk-cyan">
                    <Zap className="size-3" />
                    {displayTps} tok/s
                  </span>
                </>
              ) : null}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="center"
            side="top"
            sideOffset={8}
            className="w-[310px] rounded-2xl border border-border bg-popover p-4 text-ui-xs text-popover-foreground shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2.5 text-ui-sm font-medium text-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Gauge className="size-3.5 text-zk-cyan" />
                会话性能统计
              </span>
              <span className="font-mono text-ui-xs text-foreground-subtle">
                {telemetry.turnsCount} 轮 {telemetry.stepsCount} 步
              </span>
            </div>
            <div className="mb-3 h-px w-full bg-border/80" />
            <dl className="grid grid-cols-[minmax(110px,auto)_minmax(0,1fr)] gap-x-4 gap-y-1.5">
              {modelLabel ? (
                <>
                  <dt className="text-foreground-subtlest">当前模型</dt>
                  <dd className="truncate text-right font-mono text-foreground-subtle" title={modelLabel}>
                    {modelLabel}
                  </dd>
                </>
              ) : null}
              <dt className="text-foreground-subtlest">输出速度 (TPS)</dt>
              <dd className="text-right font-mono font-medium text-zk-cyan">
                {displayTps ? `${displayTps} tok/s` : "等待输出"}
              </dd>
              <dt className="text-foreground-subtlest">首字平均 (TTFT)</dt>
              <dd className="text-right font-mono text-foreground-subtle">
                {telemetry.avgTtftMs ? formatDurationMs(telemetry.avgTtftMs) : "—"}
              </dd>
              <dt className="text-foreground-subtlest">模型用时</dt>
              <dd className="text-right font-mono text-foreground-subtle">
                {formatDurationMs(telemetry.totalLlmMs)}
              </dd>
              {telemetry.totalToolMs > 0 || telemetry.totalToolCalls > 0 ? (
                <>
                  <dt className="text-foreground-subtlest">工具调用用时</dt>
                  <dd className="text-right font-mono text-foreground-subtle">
                    {formatDurationMs(telemetry.totalToolMs)} ({telemetry.totalToolCalls} 次)
                  </dd>
                </>
              ) : null}
              {telemetry.totalSubagents > 0 ? (
                <>
                  <dt className="inline-flex items-center gap-1 text-foreground-subtlest">
                    <Layers className="size-3" />
                    子智能体协作
                  </dt>
                  <dd className="text-right font-mono text-zk-indigo">
                    {telemetry.totalSubagents} 次派发
                  </dd>
                </>
              ) : null}
            </dl>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
              <button
                type="button"
                onClick={() => setStatsDialogOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-ui-xs font-medium text-foreground-subtle hover:bg-surface-hover hover:text-foreground"
              >
                <TableProperties className="size-3.5 text-zk-emerald" />
                逐轮统计详情
              </button>
              <button
                type="button"
                onClick={openTelemetryDashboard}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-ui-xs font-medium text-zk-cyan hover:bg-surface-hover"
              >
                <BarChart3 className="size-3.5" />
                数据大屏
              </button>
            </div>
          </PopoverContent>
        </Popover>

        {/* 2. UsagePill：Token 用量 · 缓存命中率 */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="zkalicode-dock-usage-pill"
              className="zk-dsh-pill inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-ui-xs text-foreground-subtlest hover:bg-surface-hover hover:text-foreground"
            >
              <Database className="size-3.5 shrink-0 opacity-80" />
              <span className="font-mono">
                {telemetry.totalTokens > 0 ? `${formatCompactTokens(telemetry.totalTokens)} tok` : "0 tok"}
              </span>
              {cachePctDock !== null ? (
                <>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 font-mono font-medium",
                      (activeCacheRate ?? 0) >= 0.8
                        ? "text-zk-emerald"
                        : (activeCacheRate ?? 0) >= 0.5
                          ? "text-zk-cyan"
                          : "text-zk-amber",
                    )}
                  >
                    <Flame className="size-3" />
                    缓存命中 {cachePctDock}%
                  </span>
                </>
              ) : null}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="center"
            side="top"
            sideOffset={8}
            className="w-[310px] rounded-2xl border border-border bg-popover p-4 text-ui-xs text-popover-foreground shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 text-ui-sm font-medium text-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Database className="size-3.5 text-zk-emerald" />
                Token 用量与缓存
              </span>
              <span className="font-mono text-ui-xs text-foreground">
                {formatExactTokens(telemetry.totalTokens)} tok
              </span>
            </div>
            <div className="mb-3 flex items-center justify-between border-b border-border/80 pb-2.5">
              <span className="text-foreground-subtlest">命中率统计口径</span>
              <div className="inline-flex rounded-md border border-border bg-surface p-0.5 text-ui-2xs">
                <button
                  type="button"
                  onClick={() => setCacheScope("session")}
                  className={cn(
                    "rounded px-2 py-0.5 transition-colors",
                    cacheScope === "session"
                      ? "bg-card font-medium text-foreground"
                      : "text-foreground-subtlest hover:text-foreground",
                  )}
                >
                  会话累计
                </button>
                <button
                  type="button"
                  onClick={() => setCacheScope("latest")}
                  className={cn(
                    "rounded px-2 py-0.5 transition-colors",
                    cacheScope === "latest"
                      ? "bg-card font-medium text-foreground"
                      : "text-foreground-subtlest hover:text-foreground",
                  )}
                >
                  最近一轮
                </button>
              </div>
            </div>
            <dl className="grid grid-cols-[minmax(96px,auto)_minmax(0,1fr)] gap-x-4 gap-y-1.5">
              <dt className="text-foreground-subtlest">缓存命中率</dt>
              <dd className="text-right font-mono font-medium text-zk-emerald">
                {cachePctDock !== null ? `${cachePctDock}%` : "—"}
              </dd>
              <dt className="text-foreground-subtlest">未缓存输入</dt>
              <dd className="text-right font-mono text-foreground-subtle">
                {formatExactTokens(telemetry.uncachedInputTokens)} tok
              </dd>
              <dt className="text-foreground-subtlest">缓存读取</dt>
              <dd className="text-right font-mono text-zk-emerald">
                {formatExactTokens(telemetry.cacheReadTokens)} tok
              </dd>
              {telemetry.cacheWriteTokens > 0 ? (
                <>
                  <dt className="text-foreground-subtlest">缓存写入</dt>
                  <dd className="text-right font-mono text-zk-indigo">
                    {formatExactTokens(telemetry.cacheWriteTokens)} tok
                  </dd>
                </>
              ) : null}
              <dt className="text-foreground-subtlest">输出</dt>
              <dd className="text-right font-mono text-foreground-subtle">
                {formatExactTokens(telemetry.outputTokens)} tok
              </dd>
              {telemetry.reasoningTokens > 0 ? (
                <>
                  <dt className="text-foreground-subtlest">其中深度推理</dt>
                  <dd className="text-right font-mono text-zk-indigo">
                    {formatExactTokens(telemetry.reasoningTokens)} tok
                  </dd>
                </>
              ) : null}
            </dl>
          </PopoverContent>
        </Popover>

        {/* 3. ObsidianPrismContextVial：流体玻璃瓶上下文水位 */}
        {telemetry.contextMax ? (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-testid="zkalicode-dock-context-vial"
                className="zk-dsh-pill inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-ui-xs text-foreground-subtlest hover:bg-surface-hover hover:text-foreground"
                title={`上下文水位：${formatCompactTokens(telemetry.contextUsed)} / ${formatCompactTokens(telemetry.contextMax)}`}
              >
                <ShallowWaterContextVial percent={contextPct} />
                <span className="font-mono">{contextPct}%</span>
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              side="top"
              sideOffset={8}
              className="w-[280px] rounded-2xl border border-border bg-popover p-3.5 text-ui-xs text-popover-foreground shadow-2xl"
            >
              <div className="flex items-center justify-between text-foreground">
                <span>
                  上下文已用 <strong className="font-mono font-semibold">{contextPct}%</strong>
                </span>
                <span className="font-mono text-foreground-subtle">
                  ~{formatCompactTokens(telemetry.contextUsed)} /{" "}
                  {formatCompactTokens(telemetry.contextMax)}
                </span>
              </div>
              <div className="my-2.5 flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface">
                {contextBuckets.system > 0 ? (
                  <div
                    className="h-full bg-zk-cyan"
                    style={{
                      width: `${Math.max(2, (contextPct * contextBuckets.system) / bucketTotal)}%`,
                    }}
                  />
                ) : null}
                {contextBuckets.tools > 0 ? (
                  <div
                    className="h-full bg-zk-indigo"
                    style={{
                      width: `${Math.max(2, (contextPct * contextBuckets.tools) / bucketTotal)}%`,
                    }}
                  />
                ) : null}
                {contextBuckets.messages > 0 ? (
                  <div
                    className="h-full bg-zk-emerald"
                    style={{
                      width: `${Math.max(2, (contextPct * contextBuckets.messages) / bucketTotal)}%`,
                    }}
                  />
                ) : null}
              </div>
              <dl className="grid grid-cols-[minmax(100px,auto)_minmax(0,1fr)] gap-y-1.5 text-ui-xs">
                <dt className="inline-flex items-center gap-1.5 text-foreground-subtle">
                  <span className="size-2 rounded-[2px] bg-zk-cyan" />
                  系统与安全内核
                </dt>
                <dd className="text-right font-mono text-foreground-subtle">
                  ~{formatCompactTokens(contextBuckets.system)}
                </dd>
                <dt className="inline-flex items-center gap-1.5 text-foreground-subtle">
                  <span className="size-2 rounded-[2px] bg-zk-indigo" />
                  工具与 MCP 定义
                </dt>
                <dd className="text-right font-mono text-foreground-subtle">
                  ~{formatCompactTokens(contextBuckets.tools)}
                </dd>
                <dt className="inline-flex items-center gap-1.5 text-foreground-subtle">
                  <span className="size-2 rounded-[2px] bg-zk-emerald" />
                  对话上下文消息
                </dt>
                <dd className="text-right font-mono text-foreground-subtle">
                  ~{formatCompactTokens(contextBuckets.messages)}
                </dd>
              </dl>
              {telemetry.autoCompactThresholdTokens ? (
                <div className="mt-2.5 border-t border-border/70 pt-2 text-ui-2xs text-foreground-subtlest">
                  自动压缩阈值：~{formatCompactTokens(telemetry.autoCompactThresholdTokens)} tok
                </div>
              ) : null}
            </PopoverContent>
          </Popover>
        ) : null}

        {/* 4. 一键跳转 Obsidian-Prism Token 数据大屏 */}
        <button
          type="button"
          onClick={openTelemetryDashboard}
          data-testid="zkalicode-dock-open-dashboard"
          className="zk-dsh-pill inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-ui-xs text-foreground-subtlest hover:bg-surface-hover hover:text-zk-cyan"
          title="打开 Token 与网安作战数据大屏"
        >
          <BarChart3 className="size-3.5" />
          <span className="hidden sm:inline">数据大屏</span>
        </button>
      </div>

      <SessionStatsDialog
        open={statsDialogOpen}
        onOpenChange={setStatsDialogOpen}
        telemetry={telemetry}
      />
    </>
  );
});
