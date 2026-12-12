import type { AppUsageToolUsage } from "@zcode/shared";
import { ShieldCheck, Terminal } from "lucide-react";
import { memo } from "react";
import { cn } from "@/components/lib/utils.js";
import { formatDurationMs } from "@/v4/telemetry/zkali-dsh/index.js";

function classifyTool(toolName: string): { label: string; isSecurity: boolean } {
  const lower = toolName.toLowerCase();
  if (lower.includes("zkali") || lower.includes("warroom")) {
    return { label: "网安 MCP", isSecurity: true };
  }
  if (lower.includes("agent") || lower.includes("subagent") || lower.includes("task")) {
    return { label: "子代理", isSecurity: true };
  }
  if (lower.includes("bash") || lower.includes("shell") || lower.includes("exec")) {
    return { label: "终端执行", isSecurity: false };
  }
  return { label: "工作区工具", isSecurity: false };
}

/**
 * 网安 MCP 武器库与工具链调用遥测卡片：
 * 自动高亮 `zkali_*` 网安 MCP 工具与多代理调度统计，展示调用频次、平均耗时与成功率。
 */
export const SecurityToolArsenalCard = memo(function SecurityToolArsenalCard({
  tools,
}: {
  tools: readonly AppUsageToolUsage[];
}) {
  const maxCalls = Math.max(1, ...tools.map((t) => t.callCount));
  const securityToolCount = tools.filter((t) => classifyTool(t.toolName).isSecurity).length;

  return (
    <section className="zk-prism-surface rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-ui-base font-semibold text-foreground">
            <ShieldCheck className="size-4 text-zk-emerald" />
            <span>网安 MCP 工具与执行遥测</span>
          </h2>
          <p className="mt-0.5 text-ui-xs text-foreground-subtle">
            高频工具调用频次、平均执行延迟与任务成功率分布
          </p>
        </div>
        <span className="rounded-md border border-zk-emerald/30 bg-zk-emerald/10 px-2 py-0.5 font-mono text-ui-2xs text-zk-emerald">
          网安专精 {securityToolCount} 项
        </span>
      </div>

      {tools.length === 0 ? (
        <div className="mt-4 flex h-32 items-center justify-center rounded-xl border border-dashed border-border text-ui-xs text-foreground-subtlest">
          暂无工具执行记录
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {tools.slice(0, 8).map((tool) => {
            const meta = classifyTool(tool.toolName);
            const widthPct = Math.max(4, Math.round((tool.callCount / maxCalls) * 100));
            const successRate = Math.max(0, Math.min(100, (1 - tool.errorRate) * 100));
            const rateTone =
              successRate >= 95
                ? "text-zk-emerald"
                : successRate >= 80
                  ? "text-zk-amber"
                  : "text-zk-rose";

            return (
              <div key={tool.toolName} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-ui-xs tabular-nums">
                  <div className="flex min-w-0 items-center gap-2">
                    <Terminal
                      className={cn(
                        "size-3.5 shrink-0",
                        meta.isSecurity ? "text-zk-emerald" : "text-foreground-subtlest",
                      )}
                    />
                    <span className="truncate font-mono font-medium text-foreground">
                      {tool.toolName}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-md px-1.5 py-0.5 text-ui-2xs",
                        meta.isSecurity
                          ? "bg-zk-emerald/12 text-zk-emerald"
                          : "bg-surface-hover text-foreground-subtlest",
                      )}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 font-mono text-ui-2xs">
                    <span className="text-foreground">{tool.callCount} 次</span>
                    <span className="text-foreground-subtlest">
                      {tool.avgDurationMs !== null ? formatDurationMs(tool.avgDurationMs) : "—"}
                    </span>
                    <span className={cn("w-11 text-right font-medium", rateTone)}>
                      {successRate.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      meta.isSecurity
                        ? "bg-gradient-to-r from-zk-emerald to-zk-cyan"
                        : "bg-zk-cyan/70",
                    )}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
});
