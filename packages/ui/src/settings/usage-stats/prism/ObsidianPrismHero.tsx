import type { AppUsageRange, AppUsageSnapshot } from "@zcode/shared";
import { APP_USAGE_RANGES } from "@zcode/shared";
import {
  Activity,
  Cpu,
  Download,
  Flame,
  Gauge,
  RefreshCcw,
  Shield,
  Timer,
  Zap,
} from "lucide-react";
import { memo, useId } from "react";
import emblemUrl from "@/assets/zkalicode/emblem.jpg?url";
import prismDarkUrl from "@/assets/zkalicode/prism-dark.jpg?url";
import prismLightUrl from "@/assets/zkalicode/prism-light.jpg?url";
import { cn } from "@/components/lib/utils.js";
import {
  formatCacheHitFromRate,
  formatCacheHitPercent,
  formatCompactTokens,
  formatDurationMs,
  formatExactTokens,
  formatTps,
} from "@/v4/telemetry/zkali-dsh/index.js";

const RANGE_LABELS: Record<AppUsageRange, string> = {
  "7d": "近 7 天",
  "30d": "近 30 天",
  all: "全量累计",
};

/**
 * Obsidian-Prism 标志性流体玻璃容器（Shallow-Water Cache Efficiency Vial）：
 * 以实时缓存命中率为液面高度，叠加双层液面波浪、弯月面高光与玻璃折射边。
 */
function ObsidianCacheVial({
  rate,
  pctText,
  savedTokens,
}: {
  rate: number;
  pctText: string;
  savedTokens: number;
}) {
  const uid = useId().replace(/:/gu, "");
  const clampedPct = Math.max(0, Math.min(100, rate * 100));
  // 液面从 y=126 (0%) 升至 y=24 (100%)
  const liquidY = 126 - (clampedPct / 100) * 102;
  const palette =
    clampedPct >= 75
      ? { top: "#38BDF8", bottom: "#10A37F", meniscus: "#6EE7B7", glow: "rgba(16,163,127,0.32)" }
      : clampedPct >= 45
        ? { top: "#38BDF8", bottom: "#0284C7", meniscus: "#7DD3FC", glow: "rgba(56,189,248,0.28)" }
        : { top: "#F59E0B", bottom: "#D97706", meniscus: "#FDE68A", glow: "rgba(245,158,11,0.26)" };

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border/80 bg-background/70 px-5 py-4 backdrop-blur-md">
      <div className="relative flex items-center justify-center">
        <svg
          width="118"
          height="146"
          viewBox="0 0 118 146"
          fill="none"
          role="img"
          aria-label={`Prompt 缓存命中率 ${pctText}%`}
          className="overflow-visible"
        >
          <defs>
            <clipPath id={`zk-hero-vial-${uid}`}>
              <rect x="17" y="18" width="84" height="114" rx="22" />
            </clipPath>
            <linearGradient id={`zk-hero-fill-${uid}`} x1="59" y1="18" x2="59" y2="136" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.top} stopOpacity="0.86" />
              <stop offset="100%" stopColor={palette.bottom} stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id={`zk-hero-rim-${uid}`} x1="14" y1="14" x2="104" y2="136" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
              <stop offset="45%" stopColor={palette.top} stopOpacity="0.22" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.1" />
            </linearGradient>
          </defs>

          {/* 柔和基底环境光 */}
          <ellipse cx="59" cy="135" rx="34" ry="5" fill={palette.glow} />

          {/* 瓶颈密封盖 */}
          <rect
            x="41"
            y="6"
            width="36"
            height="9"
            rx="4.5"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1"
          />

          {/* 流体层 */}
          <g clipPath={`url(#zk-hero-vial-${uid})`}>
            <rect x="17" y="18" width="84" height="114" fill="currentColor" fillOpacity="0.04" />
            <g className="zk-vial-wave">
              <path
                d={`M-24 ${liquidY} Q-6 ${liquidY - 5} 12 ${liquidY} T48 ${liquidY} T84 ${liquidY} T120 ${liquidY} T156 ${liquidY} T192 ${liquidY} V140 H-24 Z`}
                fill={`url(#zk-hero-fill-${uid})`}
              />
            </g>
            {/* 弯月面光泽线 */}
            <path
              d={`M18 ${liquidY} Q59 ${liquidY + 3.5} 100 ${liquidY}`}
              stroke={palette.meniscus}
              strokeWidth="1.5"
              strokeOpacity="0.9"
            />
            {/* 玻璃内侧纵轴反光 */}
            <rect x="24" y="26" width="5" height="94" rx="2.5" fill="#FFFFFF" fillOpacity="0.16" />
          </g>

          {/* 玻璃外壁 */}
          <rect
            x="15.5"
            y="16.5"
            width="87"
            height="117"
            rx="23.5"
            stroke={`url(#zk-hero-rim-${uid})`}
            strokeWidth="1.5"
          />
        </svg>

        {/* 居中高精度命中率读数（叠加柔和深/浅对比底衬，双主题均达 AAA 可读性） */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2">
          <div className="flex flex-col items-center rounded-xl bg-background/72 px-2.5 py-1 backdrop-blur-xs">
            <span className="font-mono text-ui-xl font-semibold leading-none tracking-tight tabular-nums text-foreground">
              {pctText}
              <span className="text-ui-xs font-medium text-foreground-subtle">%</span>
            </span>
            <span className="mt-1 text-ui-2xs font-medium text-foreground-subtle">缓存命中</span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-1 text-ui-xs text-foreground-subtle">
        <Flame className="size-3.5 text-[#10A37F]" />
        <span>
          已复用{" "}
          <strong className="font-mono font-semibold tabular-nums text-foreground">
            {formatCompactTokens(savedTokens)}
          </strong>{" "}
          tok
        </span>
      </div>
    </div>
  );
}

export const ObsidianPrismHero = memo(function ObsidianPrismHero({
  snapshot,
  lifetimeSnapshot,
  range,
  loading,
  onRangeChange,
  onRefresh,
  onExportJson,
}: {
  snapshot: AppUsageSnapshot | null;
  lifetimeSnapshot: AppUsageSnapshot | null;
  range: AppUsageRange;
  loading: boolean;
  onRangeChange: (next: AppUsageRange) => void;
  onRefresh: () => void;
  onExportJson: () => void;
}) {
  const active = snapshot ?? lifetimeSnapshot;
  const summary = active?.summary;
  const lifetime = lifetimeSnapshot?.summary ?? summary;

  const inputTokens = summary?.inputTokens ?? 0;
  const outputTokens = summary?.outputTokens ?? 0;
  const reasoningTokens = summary?.reasoningTokens ?? 0;
  const cacheReadTokens = summary?.cacheReadTokens ?? 0;
  const cacheCreationTokens = summary?.cacheCreationTokens ?? 0;
  const totalTokens = summary?.totalTokens ?? 0;

  const promptDenom = inputTokens + cacheReadTokens + cacheCreationTokens;
  const cachePctText =
    promptDenom > 0
      ? (formatCacheHitPercent(cacheReadTokens, promptDenom, 1) ?? "0")
      : (formatCacheHitFromRate(summary?.cacheHitRate ?? 0, 1) ?? "0");
  const cacheRateNumeric =
    promptDenom > 0 ? cacheReadTokens / promptDenom : (summary?.cacheHitRate ?? 0);

  const avgTps = formatTps(summary?.avgTokensPerSecond ?? null);
  const avgTtft =
    summary?.avgTimeToFirstTokenMs && summary.avgTimeToFirstTokenMs > 0
      ? formatDurationMs(summary.avgTimeToFirstTokenMs)
      : "—";
  const avgTurn =
    summary?.avgTurnDurationMs && summary.avgTurnDurationMs > 0
      ? formatDurationMs(summary.avgTurnDurationMs)
      : "—";

  const barTotal = Math.max(1, cacheReadTokens + inputTokens + outputTokens + reasoningTokens);
  const pctCache = (cacheReadTokens / barTotal) * 100;
  const pctInput = (inputTokens / barTotal) * 100;
  const pctOutput = ((outputTokens + reasoningTokens) / barTotal) * 100;

  return (
    <section
      data-testid="zkalicode-obsidian-prism-hero"
      className="zk-prism-surface relative overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      {/* NanoBanana 3 光学棱镜大气背景层（暗黑/亮色双主题自适应） */}
      <img
        src={prismDarkUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden size-full object-cover object-right opacity-30 select-none dark:block"
      />
      <img
        src={prismLightUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block size-full object-cover object-right opacity-25 select-none dark:hidden"
      />
      {/* 左侧高斯护眼梯度遮罩，保障文字高对比度 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-surface via-surface/88 to-surface/55"
      />

      <div className="relative z-10 flex flex-col gap-5">
        {/* 顶栏：品牌标题 + 时间范围切换 + 导出 / 刷新 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={emblemUrl}
              alt="ZkaliCode"
              className="size-9 rounded-xl border border-border/80 object-cover shadow-sm"
            />
            <div>
              <h1 className="text-ui-lg font-semibold tracking-tight text-foreground">
                ZkaliCode Token 与网安作战数据大屏
              </h1>
              <p className="text-ui-xs text-foreground-subtle">
                本地 SQLite 实时遥测 · 无云端账号上传 · 覆盖全部 12 支网安子代理与 MCP 工具链
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="统计时间窗口"
              className="inline-flex items-center rounded-xl border border-border bg-background/80 p-0.5 backdrop-blur-sm"
            >
              {(["7d", "30d", "all"] as const).map((option) => {
                if (!APP_USAGE_RANGES.includes(option)) return null;
                const activeOption = range === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={activeOption}
                    onClick={() => onRangeChange(option)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-ui-xs font-medium transition-colors duration-150",
                      activeOption
                        ? "bg-surface text-foreground shadow-xs"
                        : "text-foreground-subtle hover:text-foreground",
                    )}
                  >
                    {RANGE_LABELS[option]}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onExportJson}
              disabled={!active}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-background/80 px-2.5 text-ui-xs font-medium text-foreground-subtle backdrop-blur-sm transition-colors duration-150 hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
            >
              <Download className="size-3.5" />
              <span>导出 JSON</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-background/80 px-2.5 text-ui-xs font-medium text-foreground-subtle backdrop-blur-sm transition-colors duration-150 hover:bg-surface-hover hover:text-foreground"
            >
              <RefreshCcw className={cn("size-3.5", loading && "animate-spin")} />
              <span>刷新</span>
            </button>
          </div>
        </div>

        {/* 主体 Bento：左侧流体缓存玻璃瓶 + 右侧 2×2 光学指标卡片 */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[210px_minmax(0,1fr)]">
          <ObsidianCacheVial
            rate={cacheRateNumeric}
            pctText={cachePctText}
            savedTokens={cacheReadTokens}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* KPI 1：总 Token 吞吐量 */}
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-background/72 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-ui-xs text-foreground-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <Cpu className="size-3.5 text-[#10A37F]" />
                  <span>总 Token 吞吐</span>
                </span>
                <span className="font-mono text-ui-2xs text-foreground-subtlest">
                  峰值日 {formatCompactTokens(lifetime?.peakDayTokens ?? 0)}
                </span>
              </div>
              <div
                className="mt-2 font-mono text-ui-xl font-semibold tracking-tight tabular-nums text-foreground"
                title={formatExactTokens(totalTokens)}
              >
                {formatCompactTokens(totalTokens)}
                <span className="ml-1 text-ui-xs font-normal text-foreground-subtle">tok</span>
              </div>
              <div className="mt-3 space-y-1.5">
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
                  <div className="h-full bg-[#10A37F]" style={{ width: `${pctCache}%` }} />
                  <div className="h-full bg-[#38BDF8]" style={{ width: `${pctInput}%` }} />
                  <div className="h-full bg-[#818CF8]" style={{ width: `${pctOutput}%` }} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-ui-2xs tabular-nums text-foreground-subtlest">
                  <span>输入 {formatCompactTokens(inputTokens)}</span>
                  <span>输出 {formatCompactTokens(outputTokens)}</span>
                  {reasoningTokens > 0 ? (
                    <span>推理 {formatCompactTokens(reasoningTokens)}</span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* KPI 2：平均输出速率 tok/s */}
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-background/72 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-ui-xs text-foreground-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="size-3.5 text-[#38BDF8]" />
                  <span>平均输出速度</span>
                </span>
                <span className="font-mono text-ui-2xs text-foreground-subtlest">Decode TPS</span>
              </div>
              <div className="mt-2 font-mono text-ui-xl font-semibold tracking-tight tabular-nums text-[#38BDF8]">
                {avgTps ?? "—"}
                {avgTps ? (
                  <span className="ml-1 text-ui-xs font-normal text-foreground-subtle">tok/s</span>
                ) : null}
              </div>
              <div className="mt-3 flex items-center justify-between text-ui-2xs tabular-nums text-foreground-subtlest">
                <span>
                  主力模型{" "}
                  <strong className="font-mono font-medium text-foreground-subtle">
                    {summary?.favoriteModel?.modelId ?? "待统计"}
                  </strong>
                </span>
                <span>
                  解码{" "}
                  {summary?.totalDecodeDurationMs
                    ? formatDurationMs(summary.totalDecodeDurationMs)
                    : "—"}
                </span>
              </div>
            </div>

            {/* KPI 3：平均首字延迟 TTFT */}
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-background/72 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-ui-xs text-foreground-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="size-3.5 text-[#818CF8]" />
                  <span>平均首字延迟 (TTFT)</span>
                </span>
                <span className="font-mono text-ui-2xs text-foreground-subtlest">
                  单轮均值 {avgTurn}
                </span>
              </div>
              <div className="mt-2 font-mono text-ui-xl font-semibold tracking-tight tabular-nums text-foreground">
                {avgTtft}
              </div>
              <div className="mt-3 flex items-center justify-between text-ui-2xs tabular-nums text-foreground-subtlest">
                <span>
                  模型成功率{" "}
                  <strong className="font-mono font-medium text-[#10A37F]">
                    {((1 - (summary?.modelErrorRate ?? 0)) * 100).toFixed(1)}%
                  </strong>
                </span>
                <span>
                  工具成功率{" "}
                  <strong className="font-mono font-medium text-[#10A37F]">
                    {((1 - (summary?.toolErrorRate ?? 0)) * 100).toFixed(1)}%
                  </strong>
                </span>
              </div>
            </div>

            {/* KPI 4：网安自主作战频次 */}
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-background/72 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-ui-xs text-foreground-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="size-3.5 text-[#10A37F]" />
                  <span>网安自主作战频次</span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-ui-2xs text-[#10A37F]">
                  <Activity className="size-3" />
                  连续 {lifetime?.currentStreakDays ?? 0} 天
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-ui-xl font-semibold tracking-tight text-foreground">
                  {summary?.totalTurns ?? 0}
                </span>
                <span className="text-ui-xs text-foreground-subtle">轮对话</span>
                <span className="text-ui-xs text-foreground-subtlest">
                  · {summary?.totalSessions ?? 0} 会话
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-ui-2xs tabular-nums text-foreground-subtlest">
                <span className="inline-flex items-center gap-1">
                  <Gauge className="size-3 text-foreground-subtlest" />
                  工具调用 {summary?.toolCallCount ?? 0} 次
                </span>
                <span>
                  子代理调度 {summary?.subagentRequestCount ?? 0} 次 · 活跃 {summary?.activeDays ?? 0}{" "}
                  天
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
