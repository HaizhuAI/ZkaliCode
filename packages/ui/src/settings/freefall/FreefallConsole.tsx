import { useState } from "react";
import {
  Check,
  ChevronRight,
  CircleHelp,
  ScanEye,
  MousePointer2,
  SquareDashedMousePointer,
  Pause,
  Play,
  RefreshCw,
  ChartNoAxesCombined,
  SlidersHorizontal,
  ShieldCheck,
  Monitor,
  ScanLine,
  TimerReset,
  Database,
} from "lucide-react";
import { Switch } from "@/components/ui/switch.js";
import { Button } from "@/components/ui/button.js";
import type { FreefallConsoleContract } from "./contract.js";
import { useFreefall } from "./useFreefall.js";
import { useLabels } from "./labels.js";
import { FreefallActivity } from "./FreefallActivity.js";

const modes = [
  ["dry-run", "dryNote", SquareDashedMousePointer],
  ["guide", "guideNote", ScanEye],
  ["background", "backgroundNote", MousePointer2],
] as const;

export function FreefallConsole({ enabled }: FreefallConsoleContract) {
  const { l } = useLabels();
  const { snapshot, patch, error, busy, refresh, clear } = useFreefall();
  const [tab, setTab] = useState<"manage" | "analytics">("manage");
  const policy = snapshot?.policy;
  const ff = policy?.mode !== "native";
  const locked = busy || error;
  return (
    <section
      className="@container min-w-0 overflow-hidden rounded-2xl border border-border bg-card text-ui-base text-foreground"
      data-testid="freefall-console"
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-border bg-background/50 px-4 py-4 @lg:px-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-zk-emerald/20 bg-zk-emerald/10 text-zk-emerald">
          <svg
            aria-hidden="true"
            width="26"
            height="26"
            viewBox="0 0 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 5h19l-3.5 5H8L4 5Zm4 9h9l-3.5 5H11l-3-5Z" />
            <path d="m19 16 6 2.5-3.3 1.7-1.5 3.3L19 16Z" strokeWidth="1.6" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-ui-xl font-semibold tracking-tight">Freefall</h3>
            {policy && (
              <span
                className={
                  "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-ui-xs font-medium " +
                  (policy.paused
                    ? "bg-zk-amber/10 text-zk-amber"
                    : !enabled
                      ? "bg-muted text-foreground-subtle"
                      : "bg-zk-emerald/10 text-zk-emerald")
                }
              >
                <i className="size-1.5 rounded-full bg-current" />
                {policy.paused ? l("paused") : enabled ? l(policy.mode) : l("disabled")}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-ui-xs text-foreground-subtle">{l("scope")}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={refresh}
            disabled={busy}
            title={l("refresh")}
            aria-label={l("refresh")}
          >
            <RefreshCw className="size-3.5" />
          </Button>
          {policy && (
            <Button
              data-testid="ff-pause"
              variant={policy.paused ? "default" : "outline"}
              disabled={locked}
              onClick={() => patch({ paused: !policy.paused })}
            >
              {policy.paused ? <Play /> : <Pause />}
              {l(policy.paused ? "resume" : "pause")}
            </Button>
          )}
        </div>
      </header>
      <div className="space-y-4 p-4 @lg:p-5">
        <nav aria-label={l("title")} className="flex border-b border-border gap-5">
          {(
            [
              ["manage", SlidersHorizontal],
              ["analytics", ChartNoAxesCombined],
            ] as const
          ).map(([key, Icon]) => (
            <button
              key={key}
              data-testid={"ff-" + key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
              className={
                "-mb-px flex cursor-pointer items-center gap-2 border-b-2 pb-2.5 text-ui-base font-medium focus-visible:outline-ring " +
                (tab === key
                  ? "border-zk-emerald text-zk-emerald"
                  : "border-transparent text-foreground-subtle hover:text-foreground")
              }
            >
              <Icon className="size-4" />
              {l(key)}
            </button>
          ))}
        </nav>
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-lg bg-zk-rose/10 p-3 text-ui-sm text-zk-rose"
          >
            {l("retry")}
            <Button onClick={refresh} variant="ghost">
              {l("refresh")}
            </Button>
          </div>
        )}
        {!snapshot && !error && (
          <p role="status" className="py-5 text-center text-foreground-subtle">
            {l("loading")}
          </p>
        )}
        {snapshot && policy && tab === "manage" && (
          <>
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{l("enabledLabel")}</div>
                <p className="mt-1 text-ui-sm leading-relaxed text-foreground-subtle">
                  {l(ff ? "enableNote" : "nativeNote")}
                </p>
              </div>
              <Switch
                data-testid="ff-enable"
                aria-label={l("enabledLabel")}
                checked={ff}
                disabled={locked}
                onCheckedChange={(on) => patch({ mode: on ? "dry-run" : "native" })}
              />
            </div>
            {!enabled && (
              <div className="flex items-start gap-2 rounded-lg bg-zk-amber/10 px-3 py-2 text-ui-sm text-zk-amber">
                <Monitor className="mt-0.5 size-4 shrink-0" />
                {l("offNote")}
              </div>
            )}
            {ff && (
              <fieldset className="min-w-0" disabled={locked}>
                <legend className="mb-2 text-ui-sm font-medium text-foreground-subtle">
                  {l("modes")}
                </legend>
                <div className="grid gap-2 @xl:grid-cols-3">
                  {modes.map(([key, note, Icon]) => {
                    const selected = policy.mode === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-testid={"ff-" + key}
                        aria-pressed={selected}
                        onClick={() => {
                          if (!selected) patch({ mode: key });
                        }}
                        className={
                          "relative flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-colors disabled:cursor-wait @xl:flex-col @xl:gap-2 " +
                          (selected
                            ? "border-zk-emerald/60 bg-zk-emerald/5"
                            : "border-border bg-background/55 hover:bg-hover")
                        }
                      >
                        <Icon
                          className={
                            "size-5 shrink-0 " +
                            (selected ? "text-zk-emerald" : "text-foreground-subtle")
                          }
                        />
                        <span className="flex min-w-0 flex-col gap-1">
                          <span className="pr-5 font-medium">{l(key)}</span>
                          <span className="text-ui-sm leading-relaxed text-foreground-subtle">
                            {l(note)}
                          </span>
                        </span>
                        {selected && (
                          <Check className="absolute right-3 top-3 size-4 text-zk-emerald" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            <div className="space-y-2">
              <h4 className="flex items-center gap-2 text-ui-sm font-medium text-foreground-subtle">
                <ShieldCheck className="size-4" />
                {l("limits")}
              </h4>
              <div className="divide-y divide-border rounded-xl border border-border px-3.5">
                {ff && (
                  <div className="flex items-center gap-3 py-3">
                    <TimerReset className="size-4 shrink-0 text-foreground-subtle" />
                    <div className="flex-1">
                      <div className="font-medium">{l("limit")}</div>
                      <p className="mt-0.5 text-ui-xs leading-relaxed text-foreground-subtle">
                        {l("limitNote")}
                      </p>
                    </div>
                    <select
                      disabled={locked}
                      aria-label={l("limit")}
                      value={policy.limit}
                      onChange={(e) => patch({ limit: Number(e.target.value) })}
                      className="rounded-md border border-border bg-background px-2 py-1 text-ui-sm tabular-nums"
                    >
                      {[...new Set([1, 5, 10, 20, 50, 100, policy.limit])].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                )}
                {(
                  [
                    ["screenshots", "screenshotNote", ScanLine],
                    ["recording", "logNote", Database],
                  ] as const
                ).map(([key, desc, Icon]) => (
                  <div key={key} className="flex items-center gap-3 py-3">
                    <Icon className="size-4 shrink-0 text-foreground-subtle" />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{l(key)}</div>
                      <p className="mt-0.5 text-ui-xs leading-relaxed text-foreground-subtle">
                        {l(desc)}
                      </p>
                    </div>
                    <Switch
                      data-testid={"ff-" + key}
                      checked={policy[key]}
                      aria-label={l(key)}
                      disabled={locked}
                      onCheckedChange={(on) => patch({ [key]: on })}
                    />
                  </div>
                ))}
              </div>
              <p className="text-ui-xs text-foreground-subtle">{l("reset")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-zk-cyan/5 px-3.5 py-3">
              <CircleHelp className="size-4 shrink-0 text-zk-cyan" />
              <div className="min-w-40 flex-1">
                <h4 className="font-medium">{l("tip")}</h4>
                <p className="mt-1 text-ui-xs leading-relaxed text-foreground-subtle">
                  {l("tipNote")}
                </p>
              </div>
              <Button variant="ghost" onClick={() => setTab("analytics")}>
                {l("analytics")}
                <ChevronRight />
              </Button>
            </div>
          </>
        )}
        {snapshot && tab === "analytics" && (
          <FreefallActivity
            snapshot={snapshot}
            clear={clear}
            locked={locked}
            enable={() => patch({ recording: true })}
          />
        )}
      </div>
    </section>
  );
}
