import type { AppUsageSnapshot } from "@zcode/shared";
import { Flame, TrendingUp, Zap } from "lucide-react";
import { memo, useId, useMemo, useState } from "react";
import {
  formatCacheHitPercent,
  formatCompactTokens,
  formatDurationMs,
  formatTps,
} from "@/v4/telemetry/zkali-dsh/index.js";

interface NormalizedDayPoint {
  date: string;
  shortLabel: string;
  cacheRead: number;
  uncachedInput: number;
  outputAndReasoning: number;
  totalTokens: number;
  cacheHitRate: number;
  avgTps: number | null;
  avgTtftMs: number | null;
  turnCount: number;
  toolCallCount: number;
}

function buildSmoothPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`;
  let d = `M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * 零依赖双轴 SVG 遥测趋势图：
 * - 左轴：每日堆叠柱（缓存命中翡翠 / 未缓存输入青蓝 / 输出与推理靛蓝）
 * - 右轴：平滑光学曲线展示每日缓存命中率 (0%–100%)
 * - 悬停任意日期柱体时，顶栏实时切换至该日高精度指标读数
 */
export const DailyVelocityCacheChart = memo(function DailyVelocityCacheChart({
  snapshot,
}: {
  snapshot: AppUsageSnapshot;
}) {
  const uid = useId().replace(/:/gu, "");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const days = useMemo<NormalizedDayPoint[]>(() => {
    if (snapshot.dailyTelemetry && snapshot.dailyTelemetry.length > 0) {
      return snapshot.dailyTelemetry.slice(-30).map((item) => {
        const uncached = Math.max(0, item.inputTokens + item.cacheCreationTokens);
        const out = Math.max(0, item.outputTokens + item.reasoningTokens);
        const cache = Math.max(0, item.cacheReadTokens);
        return {
          date: item.date,
          shortLabel: item.date.slice(5),
          cacheRead: cache,
          uncachedInput: uncached,
          outputAndReasoning: out,
          totalTokens: Math.max(item.totalTokens, cache + uncached + out),
          cacheHitRate: Math.max(0, Math.min(1, item.cacheHitRate)),
          avgTps: item.avgTokensPerSecond,
          avgTtftMs: item.avgTimeToFirstTokenMs,
          turnCount: item.turnCount,
          toolCallCount: item.toolCallCount,
        };
      });
    }
    return snapshot.dailyModelUsage.slice(-30).map((day) => {
      const total = day.models.reduce((acc, m) => acc + m.totalTokens, 0);
      return {
        date: day.date,
        shortLabel: day.date.slice(5),
        cacheRead: 0,
        uncachedInput: Math.round(total * 0.72),
        outputAndReasoning: Math.round(total * 0.28),
        totalTokens: total,
        cacheHitRate: 0,
        avgTps: null,
        avgTtftMs: null,
        turnCount: 0,
        toolCallCount: 0,
      };
    });
  }, [snapshot.dailyModelUsage, snapshot.dailyTelemetry]);

  const activePoint =
    hoveredIdx !== null && days[hoveredIdx]
      ? days[hoveredIdx]!
      : (days.findLast((d) => d.totalTokens > 0) ?? days.at(-1) ?? null);

  const viewWidth = 860;
  const viewHeight = 236;
  const padLeft = 52;
  const padRight = 46;
  const padTop = 18;
  const padBottom = 30;
  const plotW = viewWidth - padLeft - padRight;
  const plotH = viewHeight - padTop - padBottom;

  const maxTokens = Math.max(1, ...days.map((d) => d.totalTokens));
  const stepX = days.length > 0 ? plotW / days.length : plotW;
  const barW = Math.max(6, Math.min(28, stepX * 0.56));

  const curvePoints = days.map((d, idx) => ({
    x: padLeft + stepX * idx + stepX / 2,
    y: padTop + plotH - d.cacheHitRate * plotH,
  }));
  const curvePath = buildSmoothPath(curvePoints);
  const labelStride = days.length <= 10 ? 1 : days.length <= 18 ? 2 : 4;

  return (
    <section className="zk-prism-surface rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-ui-base font-semibold text-foreground">
            <TrendingUp className="size-4 text-[#10A37F]" />
            <span>每日 Token 吞吐与缓存命中率趋势</span>
          </h2>
          <p className="mt-0.5 text-ui-xs text-foreground-subtle">
            堆叠柱区分 Prompt 缓存复用、新输入与输出推理；发光曲线反映每日缓存命中率
          </p>
        </div>

        {/* 悬停读数胶囊 */}
        {activePoint ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/80 bg-background/75 px-3 py-1.5 text-ui-xs tabular-nums">
            <span className="font-mono font-medium text-foreground">{activePoint.date}</span>
            <span className="text-foreground-subtle">
              总量{" "}
              <strong className="font-mono text-foreground">
                {formatCompactTokens(activePoint.totalTokens)}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[#10A37F]">
              <Flame className="size-3" />
              {formatCacheHitPercent(
                activePoint.cacheRead,
                activePoint.cacheRead + activePoint.uncachedInput,
                1,
              )}
              %
            </span>
            {activePoint.avgTps ? (
              <span className="inline-flex items-center gap-1 font-mono text-[#38BDF8]">
                <Zap className="size-3" />
                {formatTps(activePoint.avgTps)} tok/s
              </span>
            ) : null}
            {activePoint.avgTtftMs ? (
              <span className="font-mono text-foreground-subtlest">
                TTFT {formatDurationMs(activePoint.avgTtftMs)}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* 图例 */}
      <div className="mt-3 flex flex-wrap items-center gap-4 text-ui-2xs text-foreground-subtle">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-xs bg-[#10A37F]" />
          缓存命中 (Cache Read)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-xs bg-[#38BDF8]" />
          未缓存输入 (Input)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-xs bg-[#818CF8]" />
          输出与推理 (Output)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 rounded-full bg-[#34D399]" />
          缓存命中率 % (右轴)
        </span>
      </div>

      {days.length === 0 ? (
        <div className="mt-4 flex h-[200px] items-center justify-center rounded-xl border border-dashed border-border text-ui-xs text-foreground-subtlest">
          当前时间窗口暂无本地调用记录，发起网安分析对话后自动生成趋势图。
        </div>
      ) : (
        <div className="mt-3 w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${viewWidth} ${viewHeight}`}
            className="h-auto w-full select-none"
            role="img"
            aria-label="每日 Token 吞吐量与缓存命中率双轴趋势图"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id={`zk-line-glow-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#10A37F" />
                <stop offset="55%" stopColor="#34D399" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
            </defs>

            {/* 水平网格线与左右 Y 轴刻度 */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padTop + plotH - ratio * plotH;
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    x2={viewWidth - padRight}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={ratio === 0 ? 0.16 : 0.07}
                    strokeDasharray={ratio === 0 ? undefined : "3 4"}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-foreground-subtlest font-mono text-[10px]"
                  >
                    {formatCompactTokens(Math.round(maxTokens * ratio))}
                  </text>
                  <text
                    x={viewWidth - padRight + 8}
                    y={y + 3.5}
                    textAnchor="start"
                    className="fill-[#10A37F] font-mono text-[10px] opacity-80"
                  >
                    {Math.round(ratio * 100)}%
                  </text>
                </g>
              );
            })}

            {/* 每日堆叠柱 */}
            {days.map((day, idx) => {
              const cx = padLeft + stepX * idx + stepX / 2;
              const x = cx - barW / 2;
              const isHovered = hoveredIdx === idx;
              const hCache = (day.cacheRead / maxTokens) * plotH;
              const hInput = (day.uncachedInput / maxTokens) * plotH;
              const hOut = (day.outputAndReasoning / maxTokens) * plotH;
              const yBase = padTop + plotH;

              return (
                <g
                  key={day.date}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  className="cursor-pointer"
                >
                  {/* 透明宽热区 */}
                  <rect
                    x={padLeft + stepX * idx}
                    y={padTop}
                    width={stepX}
                    height={plotH}
                    fill={isHovered ? "currentColor" : "transparent"}
                    fillOpacity={isHovered ? 0.04 : 0}
                  />
                  {/* 缓存读取 */}
                  {hCache > 0.5 ? (
                    <rect
                      x={x}
                      y={yBase - hCache}
                      width={barW}
                      height={hCache}
                      rx={2}
                      fill="#10A37F"
                      fillOpacity={isHovered ? 0.96 : 0.78}
                    />
                  ) : null}
                  {/* 未缓存输入 */}
                  {hInput > 0.5 ? (
                    <rect
                      x={x}
                      y={yBase - hCache - hInput}
                      width={barW}
                      height={hInput}
                      rx={2}
                      fill="#38BDF8"
                      fillOpacity={isHovered ? 0.94 : 0.72}
                    />
                  ) : null}
                  {/* 输出与推理 */}
                  {hOut > 0.5 ? (
                    <rect
                      x={x}
                      y={yBase - hCache - hInput - hOut}
                      width={barW}
                      height={hOut}
                      rx={2}
                      fill="#818CF8"
                      fillOpacity={isHovered ? 0.96 : 0.78}
                    />
                  ) : null}

                  {/* X 轴日期标签 */}
                  {idx % labelStride === 0 || idx === days.length - 1 ? (
                    <text
                      x={cx}
                      y={viewHeight - 8}
                      textAnchor="middle"
                      className="fill-foreground-subtlest font-mono text-[10px]"
                    >
                      {day.shortLabel}
                    </text>
                  ) : null}
                </g>
              );
            })}

            {/* 缓存命中率曲线 */}
            {curvePath ? (
              <path
                d={curvePath}
                fill="none"
                stroke={`url(#zk-line-glow-${uid})`}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            ) : null}

            {/* 数据圆点 */}
            {curvePoints.map((pt, idx) => {
              const day = days[idx]!;
              if (day.totalTokens <= 0) return null;
              const isHovered = hoveredIdx === idx;
              return (
                <circle
                  key={`dot-${day.date}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 4.5 : 2.8}
                  fill="#10A37F"
                  stroke="var(--color-surface)"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
});
