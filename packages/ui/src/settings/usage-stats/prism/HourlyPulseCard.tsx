import { memo, useState } from "react";
import type { AppUsageSnapshot } from "@zcode/shared";
import { Clock3 } from "lucide-react";
import { card, title, useUsageLabels } from "./presentation.js";
export const HourlyPulseCard = memo(function HourlyPulseCard({
  hourlyActivity,
}: {
  hourlyActivity?: AppUsageSnapshot["hourlyActivity"];
}) {
  const { label, integer } = useUsageLabels();
  const [hour, setHour] = useState<number | null>(null);
  const buckets = Array.from(
    { length: 24 },
    (_, h) =>
      hourlyActivity?.find((x) => x.hour === h) ?? { hour: h, totalTokens: 0, requestCount: 0 },
  );
  const peak = buckets.reduce((a, b) => (b.totalTokens > a.totalTokens ? b : a));
  const selected = buckets[hour ?? peak.hour] ?? peak;
  const stamp = (h: number) => String(h).padStart(2, "0") + ":00";
  return (
    <section className={card + " flex flex-col gap-4"}>
      <h3 className={title}>
        <Clock3 className="size-4 text-foreground-subtle" aria-hidden />
        {label("hourly")}
      </h3>
      {peak.totalTokens > 0 ? (
        <>
          <div className="flex flex-wrap items-baseline gap-2">
            <strong className="text-ui-xl font-semibold tabular-nums text-foreground">
              {stamp(selected.hour)}
            </strong>
            <span className="text-ui-sm text-foreground-subtle">
              {selected.hour === peak.hour ? label("peak") : label("hour")}
            </span>
          </div>
          <div className="flex min-h-24 flex-1 items-end gap-0.5">
            {buckets.map((b) => {
              const active = b.hour === selected.hour;
              const name = stamp(b.hour) + " · " + integer(b.totalTokens) + " tok";
              return (
                <button
                  key={b.hour}
                  type="button"
                  className="flex h-full min-w-0 flex-1 items-end"
                  title={name}
                  aria-label={name}
                  aria-pressed={active}
                  onClick={() => setHour(b.hour)}
                  onFocus={() => setHour(b.hour)}
                  onPointerEnter={() => setHour(b.hour)}
                >
                  <span
                    className="w-full rounded-t-sm"
                    style={{
                      height: Math.max(2, (b.totalTokens / peak.totalTokens) * 100) + "%",
                      backgroundColor: active ? "var(--u-sea)" : "var(--u-blue)",
                      opacity: active ? 1 : b.totalTokens ? 0.55 : 0.12,
                    }}
                  />
                </button>
              );
            })}
          </div>
          <div className="flex justify-between text-ui-xs tabular-nums text-foreground-subtle">
            {[0, 6, 12, 18, 23].map((h) => (
              <span key={h}>{stamp(h)}</span>
            ))}
          </div>
          <div className="flex flex-wrap justify-between gap-1 border-t border-border pt-3 text-ui-sm tabular-nums">
            <strong className="font-medium text-foreground">
              {integer(selected.totalTokens)} tok
            </strong>
            <span className="text-foreground-subtle">
              {label("requests")} {integer(selected.requestCount)}
            </span>
          </div>
        </>
      ) : (
        <p className="my-auto py-8 text-center text-ui-sm text-foreground-subtle">
          {label("empty")}
        </p>
      )}
    </section>
  );
});
