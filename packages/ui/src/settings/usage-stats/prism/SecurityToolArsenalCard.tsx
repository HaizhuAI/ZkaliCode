import type { AppUsageToolUsage } from "@zcode/shared";
import { memo } from "react";
import { Wrench } from "lucide-react";
import { formatDurationMs } from "@/v4/telemetry/zkali-dsh/index.js";
import { card, title, pct, useUsageLabels } from "./presentation.js";
export const SecurityToolArsenalCard = memo(function SecurityToolArsenalCard({
  tools,
}: {
  tools: readonly AppUsageToolUsage[];
}) {
  const { label, integer } = useUsageLabels();
  const items = [...tools].sort((a, b) => b.callCount - a.callCount);
  const total = items.reduce((n, t) => n + t.callCount, 0),
    errors = items.reduce((n, t) => n + t.errorCount, 0);
  return (
    <section className={card}>
      <h3 className={title}>
        <Wrench aria-hidden className="size-4 text-foreground-subtle" />
        {label("tools")}
      </h3>
      <div className="mt-3 flex flex-wrap items-baseline gap-2">
        <strong className="text-ui-xl font-semibold tabular-nums text-zk-emerald">
          {pct(total - errors, total)}
        </strong>
        <span className="text-ui-sm text-foreground-subtle">{label("success")}</span>
        <span className="ml-auto text-ui-sm tabular-nums text-foreground-subtle">
          {label("errors")} {integer(errors)}
        </span>
      </div>
      <ul className="mt-2 max-h-80 divide-y divide-border overflow-y-auto">
        {items.map((t, i) => (
          <li className="space-y-2 py-3" key={t.toolName + i}>
            <div className="flex items-baseline gap-2">
              <span
                className="min-w-0 flex-1 truncate text-ui-base font-medium text-foreground"
                title={t.toolName}
              >
                {t.toolName}
              </span>
              <span className="text-ui-sm tabular-nums text-foreground-subtle">
                {t.avgDurationMs == null ? "—" : formatDurationMs(t.avgDurationMs)}
              </span>
              <span className="text-ui-sm font-medium tabular-nums text-foreground">
                {integer(t.callCount)}
              </span>
            </div>
            <div
              className="flex h-1.5 overflow-hidden rounded-full bg-surface"
              title={label("errors") + " " + integer(t.errorCount)}
            >
              <div
                className="bg-zk-emerald"
                style={{
                  width:
                    (100 * Math.max(0, t.callCount - t.errorCount)) /
                      Math.max(1, items[0]?.callCount ?? 1) +
                    "%",
                }}
              />
              <div
                className="bg-zk-rose"
                style={{
                  width: (100 * t.errorCount) / Math.max(1, items[0]?.callCount ?? 1) + "%",
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      {!items.length && (
        <p className="py-8 text-center text-ui-sm text-foreground-subtle">{label("empty")}</p>
      )}
    </section>
  );
});
