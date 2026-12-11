import type { AppUsageModelUsage } from "@zcode/shared";
import { Layers } from "lucide-react";
import { memo } from "react";
import { cn } from "@/components/lib/utils.js";
import {
  formatCacheHitFromRate,
  formatCompactTokens,
  formatDurationMs,
  formatTps,
} from "@/v4/telemetry/zkali-dsh/index.js";

function cacheBadgeTone(rate: number | undefined): string {
  if (rate === undefined) return "text-foreground-subtlest";
  if (rate >= 0.8) return "text-[#10A37F]";
  if (rate >= 0.5) return "text-[#38BDF8]";
  return "text-[#F59E0B]";
}

/**
 * 模型与网关吞吐矩阵：
 * 精确对比每个模型/路由的总 Token 占比、平均解码速率 (tok/s)、首字延迟 (TTFT) 与缓存命中率。
 */
export const ModelThroughputMatrix = memo(function ModelThroughputMatrix({
  models,
}: {
  models: readonly AppUsageModelUsage[];
}) {
  return (
    <section className="zk-prism-surface rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-ui-base font-semibold text-foreground">
            <Layers className="size-4 text-[#818CF8]" />
            <span>模型与路由吞吐矩阵</span>
          </h2>
          <p className="mt-0.5 text-ui-xs text-foreground-subtle">
            按总 Token 排序对比各模型的解码速度、TTFT 与 Prompt 缓存效率
          </p>
        </div>
        <span className="font-mono text-ui-2xs text-foreground-subtlest">
          共 {models.length} 个模型
        </span>
      </div>

      {models.length === 0 ? (
        <div className="mt-4 flex h-32 items-center justify-center rounded-xl border border-dashed border-border text-ui-xs text-foreground-subtlest">
          暂无模型调用明细
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-ui-xs tabular-nums">
            <thead>
              <tr className="border-b border-border/80 text-ui-2xs font-medium text-foreground-subtlest">
                <th className="py-2 pr-3">模型 / 路由</th>
                <th className="w-[170px] px-2 py-2">Token 占比</th>
                <th className="px-2 py-2 text-right">解码速度</th>
                <th className="px-2 py-2 text-right">TTFT</th>
                <th className="px-2 py-2 text-right">缓存命中</th>
                <th className="py-2 pl-2 text-right">请求</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {models.slice(0, 8).map((item, idx) => {
                const pct = Math.max(0, Math.min(100, item.share * 100));
                const tps = formatTps(item.avgTokensPerSecond ?? null);
                const cachePct = formatCacheHitFromRate(item.cacheHitRate, 1);
                const ttft =
                  item.avgTimeToFirstTokenMs && item.avgTimeToFirstTokenMs > 0
                    ? formatDurationMs(item.avgTimeToFirstTokenMs)
                    : "—";
                return (
                  <tr
                    key={`${item.providerId ?? "local"}:${item.modelId ?? "unknown"}:${idx}`}
                    className="transition-colors duration-150 hover:bg-surface-hover/50"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-mono font-medium text-foreground">
                          {item.modelId ?? "未标注模型"}
                        </span>
                        {item.providerId ? (
                          <span className="shrink-0 rounded-md border border-border/80 bg-background/80 px-1.5 py-0.5 font-mono text-ui-2xs text-foreground-subtlest">
                            {item.providerId}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-hover">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#10A37F] to-[#38BDF8]"
                            style={{ width: `${Math.max(3, pct)}%` }}
                          />
                        </div>
                        <span className="w-12 shrink-0 text-right font-mono text-foreground">
                          {formatCompactTokens(item.totalTokens)}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-[#38BDF8]">
                      {tps ? `${tps} tok/s` : "—"}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-foreground-subtle">
                      {ttft}
                    </td>
                    <td
                      className={cn(
                        "px-2 py-2.5 text-right font-mono font-medium",
                        cacheBadgeTone(item.cacheHitRate),
                      )}
                    >
                      {cachePct !== null ? `${cachePct}%` : "—"}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono text-foreground-subtle">
                      {item.requestCount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
});
