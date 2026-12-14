import type { ConversationRow, ConversationSnapshot } from "@zcode/shared/zcode-protocol-v4";
import { BarChart3, Database, Flame, Gauge, TableProperties, Zap } from "lucide-react";
import { memo, useCallback, useId, useMemo, useState, type ReactNode } from "react";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { Button } from "@/components/ui/button.js";
import { cn } from "@/components/lib/utils.js";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.js";
import { setPendingSettingsSectionIntent } from "@/lib/settingsNavigation.js";
import { useOptionalTabStore } from "@/store/TabStoreProvider.js";
import {
  deriveSessionTelemetry,
  type DerivedSessionTelemetry,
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
  const fillY = 14.5 - (clamped / 100) * 11.5;
  const tone =
    clamped >= 88
      ? { stroke: "var(--zk-prism-rose)", fill: "var(--zk-prism-rose)" }
      : clamped >= 70
        ? { stroke: "var(--zk-prism-amber)", fill: "var(--zk-prism-amber)" }
        : { stroke: "var(--zk-prism-cyan)", fill: "var(--zk-prism-emerald)" };
  const clipId = `zk-vial-clip-${useId()}`;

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
      <g clipPath={`url(#${clipId})`} opacity={clamped > 0 ? 1 : 0}>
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

function classifyContextBuckets(breakdown: ReadonlyArray<{ key: string; tokens: number }>): {
  system: number;
  tools: number;
  messages: number;
} {
  let system = 0;
  let tools = 0;
  let messages = 0;
  for (const item of breakdown) {
    const k = item.key.toLowerCase();
    const val = Math.max(0, item.tokens);
    if (
      k.includes("system") ||
      k.includes("kernel") ||
      k.includes("agent") ||
      k.includes("memory")
    ) {
      system += val;
    } else if (k.includes("tool") || k.includes("mcp") || k.includes("skill")) {
      tools += val;
    } else {
      messages += val;
    }
  }
  return { system, tools, messages };
}

const pill =
  "zk-dsh-pill inline-flex min-h-7 items-center gap-1.5 rounded-lg px-2 text-ui-sm text-foreground-subtle hover:bg-surface-hover hover:text-foreground data-[state=open]:bg-surface data-[state=open]:text-foreground";
const panel =
  "zk-inspector w-80 max-w-[calc(100vw-1.5rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto gap-3 p-4 text-ui-sm tabular-nums";
const metrics =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-baseline gap-x-3 gap-y-2 border-t border-border pt-3";

function Metric({ label, children, tone }: { label: string; children: ReactNode; tone?: string }) {
  return (
    <>
      <dt className="text-foreground-subtle [overflow-wrap:anywhere]">{label}</dt>
      <dd
        className={cn("max-w-40 truncate text-right font-mono text-foreground", tone)}
        title={typeof children === "string" ? children : undefined}
      >
        {children}
      </dd>
    </>
  );
}

function UsagePill({ telemetry }: { telemetry: DerivedSessionTelemetry }) {
  const { intl } = useZCodeIntl();
  const [scope, setScope] = useState<"session" | "latest">("session");
  const latest = telemetry.turnRows.at(-1);
  // 所有字段从同一个统计范围读取，缺失值不沿用上一轮或会话累计。
  const row = scope === "latest" ? latest : undefined;
  const usage = row ?? telemetry;
  const inputKnown = row?.hasInputUsage ?? true;
  const outputKnown = row?.hasOutputUsage ?? true;
  const totalKnown = inputKnown && outputKnown;
  const rate = usage.cacheHitRate;
  const pct =
    usage.inputTokens > 0
      ? formatCacheHitPercent(usage.cacheReadTokens, usage.inputTokens)
      : formatCacheHitFromRate(rate);
  const tone =
    rate === null
      ? "text-foreground-subtle"
      : rate >= 0.8
        ? "text-zk-emerald"
        : rate >= 0.5
          ? "text-zk-cyan"
          : "text-zk-amber";
  const title = intl.formatMessage({ id: "stats.usage" });
  const cache = intl.formatMessage({ id: "stats.cache" });
  const total = totalKnown ? formatCompactTokens(usage.totalTokens) + " tok" : "—";
  const selected = row ? "latest" : "session";
  const label =
    intl.formatMessage({ id: "stats." + selected }) +
    " · " +
    title +
    " " +
    total +
    (pct !== null ? " · " + cache + " " + pct + "%" : "");
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="zkalicode-dock-usage-pill"
          className={pill}
          aria-label={label}
          title={label}
        >
          <Database className="size-3.5" aria-hidden />
          {row && <span className="font-medium text-zk-indigo">#{row.turnIndex}</span>}
          <span className="font-mono">{total}</span>
          {pct !== null && (
            <span className={cn("hidden items-center gap-1 font-mono @sm:inline-flex", tone)}>
              <Flame className="size-3.5" aria-hidden />
              {pct}%
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        collisionPadding={12}
        sideOffset={8}
        className={panel}
        aria-label={title}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-2 text-ui-base font-medium">
            <Database className="size-4 text-zk-emerald" aria-hidden />
            {title}
          </h3>
          <span className="font-mono font-medium">
            {totalKnown ? formatExactTokens(usage.totalTokens) + " tok" : "—"}
          </span>
        </div>
        <div
          role="group"
          aria-label={title}
          className="flex flex-wrap gap-1 rounded-lg bg-surface p-1"
        >
          {(["session", "latest"] as const).map((value) => (
            <button
              key={value}
              type="button"
              data-usage-scope={value}
              aria-pressed={selected === value}
              disabled={value === "latest" && !latest}
              className="min-h-7 flex-auto rounded-md px-2 text-foreground-subtle hover:text-foreground disabled:opacity-50 aria-pressed:bg-card aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-xs"
              onClick={() => setScope(value)}
            >
              {intl.formatMessage({ id: "stats." + value })}
            </button>
          ))}
        </div>
        <dl className={metrics}>
          <Metric label={cache} tone={tone}>
            {pct !== null ? pct + "%" : "—"}
          </Metric>
          <Metric label={intl.formatMessage({ id: "stats.fresh" })}>
            {inputKnown ? formatExactTokens(usage.uncachedInputTokens) : "—"}
          </Metric>
          <Metric label={intl.formatMessage({ id: "stats.read" })}>
            {inputKnown ? formatExactTokens(usage.cacheReadTokens) : "—"}
          </Metric>
          {usage.cacheWriteTokens > 0 && (
            <Metric label={intl.formatMessage({ id: "stats.write" })}>
              {formatExactTokens(usage.cacheWriteTokens)}
            </Metric>
          )}
          <Metric label={intl.formatMessage({ id: "stats.output" })}>
            {outputKnown ? formatExactTokens(usage.outputTokens) : "—"}
          </Metric>
          {usage.reasoningTokens > 0 && (
            <Metric label={intl.formatMessage({ id: "stats.reasoning" })}>
              {formatExactTokens(usage.reasoningTokens)}
            </Metric>
          )}
        </dl>
      </PopoverContent>
    </Popover>
  );
}

function ContextPill({ telemetry }: { telemetry: DerivedSessionTelemetry }) {
  const { intl } = useZCodeIntl();
  if (!telemetry.contextMax) return null;
  const pct = telemetry.contextPercent ?? 0;
  const buckets = classifyContextBuckets(telemetry.contextBreakdown);
  const segments = [
    ["system", buckets.system, "bg-zk-cyan"],
    ["definitions", buckets.tools, "bg-zk-indigo"],
    ["messages", buckets.messages, "bg-zk-emerald"],
  ] as const;
  const sum = buckets.system + buckets.tools + buckets.messages;
  const title = intl.formatMessage({ id: "stats.context" });
  const used =
    formatCompactTokens(telemetry.contextUsed) + " / " + formatCompactTokens(telemetry.contextMax);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="zkalicode-dock-context-vial"
          className={pill}
          title={title + " · " + used}
          aria-label={title + " " + pct + "%"}
        >
          <ShallowWaterContextVial percent={pct} />
          <span className="font-mono">{pct}%</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        collisionPadding={12}
        sideOffset={8}
        className={panel}
        aria-label={title}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-ui-base font-medium">
            {title} · {pct}%
          </h3>
          <span className="font-mono text-foreground-subtle">{used}</span>
        </div>
        <div
          role="meter"
          aria-label={title}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 overflow-hidden rounded-full bg-surface"
        >
          <div className="flex h-full bg-zk-cyan" style={{ width: pct + "%" }}>
            {sum > 0 &&
              segments.map(([id, n, tone]) => (
                <div key={id} className={tone} style={{ width: (n / sum) * 100 + "%" }} />
              ))}
          </div>
        </div>
        {sum > 0 && (
          <dl className={metrics}>
            {segments.map(([id, n, tone]) => (
              <div className="contents" key={id}>
                <dt className="inline-flex items-center gap-2 text-foreground-subtle">
                  <span className={cn("size-2 rounded-full", tone)} />
                  {intl.formatMessage({ id: "stats." + id })}
                </dt>
                <dd className="text-right font-mono">~{formatCompactTokens(n)}</dd>
              </div>
            ))}
          </dl>
        )}
        {telemetry.autoCompactThresholdTokens ? (
          <p className="text-foreground-subtle">
            {intl.formatMessage({ id: "stats.threshold" })} ·{" "}
            {formatCompactTokens(telemetry.autoCompactThresholdTokens)} tok
          </p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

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
  const { intl } = useZCodeIntl();
  const openSettingsTab = useOptionalTabStore((state) => state.openSettingsTab);
  const [activityOpen, setActivityOpen] = useState(false);
  const [statsDialogOpen, setStatsDialogOpen] = useState(false);
  const telemetry = useMemo(() => deriveSessionTelemetry(rows, snapshot), [rows, snapshot]);
  const openTelemetryDashboard = useCallback(() => {
    setActivityOpen(false);
    if (onOpenDashboard) {
      onOpenDashboard();
      return;
    }
    setPendingSettingsSectionIntent("usage");
    openSettingsTab();
  }, [onOpenDashboard, openSettingsTab]);

  const speed = formatTps(telemetry.latestTokensPerSecond);
  const model = [snapshot?.config.provider, snapshot?.config.model].filter(Boolean).join(" · ");
  const activity = intl.formatMessage({ id: "stats.activity" });
  const dashboard = intl.formatMessage({ id: "stats.dashboard" });
  const turns =
    telemetry.turnsCount > 0
      ? intl.formatMessage(
          { id: "stats.turns" },
          { turns: telemetry.turnsCount, steps: telemetry.stepsCount },
        )
      : intl.formatMessage({ id: "stats.ready" });
  return (
    <>
      <div
        data-zkalicode-composer-dock="true"
        className={cn(
          "@container flex w-full min-w-0 justify-center pt-1.5 tabular-nums select-none",
          className,
        )}
      >
        <div className="zk-inspector flex min-w-0 flex-wrap items-center justify-center gap-0.5 rounded-xl border border-border/70 bg-background/90 px-1 py-0.5">
          <Popover open={activityOpen} onOpenChange={setActivityOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-testid="zkalicode-dock-activity-pill"
                className={pill}
                title={activity + " · " + turns}
              >
                <Gauge
                  className={cn(
                    "size-3.5",
                    telemetry.isRunning && "text-zk-cyan motion-safe:animate-pulse",
                  )}
                  aria-hidden
                />
                <span className={cn(speed && "sr-only @xl:not-sr-only")}>{turns}</span>
                {speed && (
                  <span className="inline-flex items-center gap-1 font-mono font-medium text-zk-cyan">
                    <Zap className="hidden size-3 @sm:inline" aria-hidden />
                    {speed} tok/s
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              collisionPadding={12}
              sideOffset={8}
              className={panel}
              aria-label={activity}
              onCloseAutoFocus={(event) => {
                if (statsDialogOpen) event.preventDefault();
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 text-ui-base font-medium">
                  <Gauge className="size-4 text-zk-cyan" aria-hidden />
                  {activity}
                </h3>
                <span className="text-foreground-subtle">{turns}</span>
              </div>
              <dl className={metrics}>
                {model && (
                  <Metric label={intl.formatMessage({ id: "stats.model" })}>{model}</Metric>
                )}
                <Metric label={intl.formatMessage({ id: "stats.speed" })} tone="text-zk-cyan">
                  {speed ? speed + " tok/s" : "—"}
                </Metric>
                <Metric label={intl.formatMessage({ id: "stats.ttft" })}>
                  {telemetry.avgTtftMs !== null ? formatDurationMs(telemetry.avgTtftMs) : "—"}
                </Metric>
                <Metric label={intl.formatMessage({ id: "stats.modelTime" })}>
                  {formatDurationMs(telemetry.totalLlmMs)}
                </Metric>
                <Metric label={intl.formatMessage({ id: "stats.tools" })}>
                  {telemetry.totalToolCalls + " · " + formatDurationMs(telemetry.totalToolMs)}
                </Metric>
                <Metric label={intl.formatMessage({ id: "stats.agents" })}>
                  {telemetry.totalSubagents}
                </Metric>
              </dl>
              <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2">
                <Button
                  variant="ghost"
                  className="text-ui-sm"
                  onClick={() => {
                    setActivityOpen(false);
                    setStatsDialogOpen(true);
                  }}
                >
                  <TableProperties className="size-3.5" />
                  {intl.formatMessage({ id: "stats.details" })}
                </Button>
                <Button
                  variant="ghost"
                  className="text-ui-sm text-zk-cyan"
                  onClick={openTelemetryDashboard}
                >
                  <BarChart3 className="size-3.5" />
                  {dashboard}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <UsagePill key={snapshot?.sessionId} telemetry={telemetry} />
          <ContextPill telemetry={telemetry} />
          <button
            type="button"
            onClick={openTelemetryDashboard}
            data-testid="zkalicode-dock-open-dashboard"
            className={cn(pill, "hover:text-zk-cyan")}
            title={dashboard}
            aria-label={dashboard}
          >
            <BarChart3 className="size-3.5" aria-hidden />
            <span className="hidden @2xl:inline">{dashboard}</span>
          </button>
        </div>
      </div>
      {statsDialogOpen && (
        <SessionStatsDialog
          open={statsDialogOpen}
          onOpenChange={setStatsDialogOpen}
          telemetry={telemetry}
        />
      )}
    </>
  );
});
