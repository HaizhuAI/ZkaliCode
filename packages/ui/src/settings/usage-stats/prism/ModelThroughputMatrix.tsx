import type { AppUsageModelUsage } from "@zcode/shared";
import { memo } from "react";
import { Layers3 } from "lucide-react";
import { formatDurationMs, formatTps } from "@/v4/telemetry/zkali-dsh/index.js";
import { card, title, useUsageLabels, accents, pct } from "./presentation.js";
export const ModelThroughputMatrix = memo(function ModelThroughputMatrix({
  models,
}: {
  models: readonly AppUsageModelUsage[];
}) {
  const { label, compact, integer } = useUsageLabels();
  const total = models.reduce((n, m) => n + m.totalTokens, 0);
  const items = [...models].sort((a, b) => b.totalTokens - a.totalTokens);
  return (
    <section className={card}>
      <h3 className={title}>
        <Layers3 aria-hidden className="size-4 text-foreground-subtle" />
        {label("models")}
        <span className="ml-auto text-ui-sm font-normal tabular-nums text-foreground-subtle">
          {items.length}
        </span>
      </h3>
      {total > 0 && (
        <div className="mt-4 flex h-2 overflow-hidden rounded-full" aria-hidden>
          {items.map((m, i) => (
            <span
              key={i}
              style={{
                width: (m.totalTokens / total) * 100 + "%",
                backgroundColor: accents[i % accents.length],
              }}
            />
          ))}
        </div>
      )}
      <ol className="mt-2 max-h-80 divide-y divide-border overflow-y-auto">
        {items.map((m, i) => {
          const name = m.modelId ?? label("unknown");
          const speed = formatTps(m.avgTokensPerSecond);
          return (
            <li key={i} className="space-y-1.5 py-3">
              <div className="flex items-center gap-2 text-ui-base">
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: accents[i % accents.length] }}
                />
                <span className="min-w-0 flex-1 truncate font-medium text-foreground" title={name}>
                  {name}
                </span>
                <span
                  title={integer(m.totalTokens) + " tok"}
                  className="text-ui-sm font-medium tabular-nums text-foreground"
                >
                  {compact(m.totalTokens)}
                </span>
                <span className="text-ui-sm tabular-nums text-foreground-subtle">
                  {pct(m.totalTokens, total)}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 pl-4 text-ui-sm tabular-nums text-foreground-subtle">
                <span>{speed ? speed + " tok/s" : "—"}</span>
                <span>
                  TTFT{" "}
                  {m.avgTimeToFirstTokenMs == null
                    ? "—"
                    : formatDurationMs(m.avgTimeToFirstTokenMs)}
                </span>
                <span>
                  {label("cache")}{" "}
                  {m.cacheReadTokens || m.cacheCreationTokens
                    ? pct(m.cacheReadTokens, m.inputTokens)
                    : "—"}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {!items.length && (
        <p className="py-8 text-center text-ui-sm text-foreground-subtle">{label("empty")}</p>
      )}
    </section>
  );
});
