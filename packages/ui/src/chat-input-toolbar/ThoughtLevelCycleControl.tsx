import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { type ZCodeConfigOption, type ZCodeProvider } from "@zcode/shared";
import {
  TID_CHAT_THOUGHT_LEVEL_SELECT_ITEM,
  TID_CHAT_THOUGHT_LEVEL_SELECT_TRIGGER,
  testId,
} from "@zcode/shared/test-ids";
import { BrainIcon, ChevronDownIcon } from "lucide-react";
import { ControlHintTooltip } from "@/ControlHintTooltip.js";
import { cn } from "@/components/lib/utils.js";
import { Button } from "@/components/ui/button.js";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select.js";
import type { useZCodeIntl } from "@/i18n/IntlProvider.js";
import {
  isCoarseTouchDevice,
  shouldRestoreChatInputFocusAfterPickerClose,
} from "@/lib/pickerFocus.js";
import {
  computeThoughtEffortEnergy,
  computeThoughtEntryEnergy,
  getThoughtLevelLabel,
  type ThoughtEffortEnergyMetrics,
} from "@/chat-input-toolbar/thoughtLevelOptions.js";
import { RollingToolbarLabel } from "@/chat-input-toolbar/RollingToolbarLabel.js";
import "@/chat-input-toolbar/composer-thought-slider.css";

type ThoughtLevelInteractionMode = "select" | "cycle";

const BAR_HEIGHTS_PX = [4, 7, 10, 12] as const;

function ProgressiveEffortBars({
  metrics,
  className,
}: {
  metrics: ThoughtEffortEnergyMetrics;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-effort-tier={metrics.tier}
      data-effort-bars={metrics.activeBars}
      className={cn("zk-thought-bars", className)}
      style={
        {
          "--zk-effort-sweep-duration": `${metrics.shimmerDurationSec || 2.8}s`,
        } as CSSProperties
      }
    >
      {BAR_HEIGHTS_PX.map((heightPx, index) => (
        <span
          key={heightPx}
          className="zk-thought-bar"
          data-lit={index < metrics.activeBars ? "true" : "false"}
          style={
            {
              height: `${heightPx}px`,
              "--zk-bar-index": index,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

export function ThoughtLevelCycleControl({
  disabled,
  disabledReason,
  composerCollapsePriority,
  interactionMode = "select",
  indicatorClassName,
  intl,
  labelVisibilityClassName = "hidden @xl/composer:inline-flex",
  option,
  provider,
  showInvalidCurrentValue = false,
  restoreFocusSelector = '[data-testid="chat-input"]',
  shortcutLabel,
  triggerClassName,
  triggerRef,
  open,
  onOpenChange,
  onCurrentValueCommit,
  onValueChange,
}: {
  disabled?: boolean;
  disabledReason?: string;
  /** 聊天输入框由统一布局 owner 收起文字，其他调用方保留原断点规则。 */
  composerCollapsePriority?: number;
  interactionMode?: ThoughtLevelInteractionMode;
  indicatorClassName?: string;
  intl: ReturnType<typeof useZCodeIntl>["intl"];
  labelVisibilityClassName?: string;
  option: ZCodeConfigOption;
  provider?: ZCodeProvider;
  showInvalidCurrentValue?: boolean;
  restoreFocusSelector?: string | null;
  shortcutLabel?: string;
  triggerClassName?: string;
  triggerRef: RefObject<HTMLSpanElement | null>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCurrentValueCommit?: (value: string) => void;
  onValueChange: (value: string) => void;
}) {
  const composerTriggerClassName =
    composerCollapsePriority !== undefined
      ? "group/thought shrink-0 data-[composer-compact=icon]:size-7 data-[composer-compact=icon]:justify-center data-[composer-compact=icon]:gap-0 data-[composer-compact=icon]:p-0"
      : undefined;
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const pendingCurrentValueCommitRef = useRef<string | null>(null);
  const [inlineLabelVisible, setInlineLabelVisible] = useState(true);

  const updateInlineLabelVisible = useCallback((element: HTMLSpanElement | null) => {
    if (!element) {
      return;
    }
    const style = window.getComputedStyle(element);
    const visible =
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      element.getClientRects().length > 0;
    setInlineLabelVisible(visible);
  }, []);

  // RAF-based debounce to coalesce resize events
  let rafId: number | null = null;
  const debouncedUpdateInlineLabelVisible = () => {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      updateInlineLabelVisible(labelRef.current);
    });
  };

  const entries = option.type === "select" ? (option.options ?? []) : [];

  const selectedEntryIndex = entries.findIndex((entry) => entry.value === option.currentValue);
  const currentValueIsValid = selectedEntryIndex >= 0;
  const shouldShowInvalidCurrentValue =
    showInvalidCurrentValue &&
    !currentValueIsValid &&
    Boolean(String(option.currentValue ?? "").trim());
  const currentIndex = Math.max(0, selectedEntryIndex);
  const currentEntry = entries[currentIndex] ?? entries[0];
  const isFixedThoughtLevel = entries.length === 1 && currentValueIsValid;

  const currentLabel = shouldShowInvalidCurrentValue
    ? String(option.currentValue)
    : currentValueIsValid && currentEntry
      ? getThoughtLevelLabel(intl, provider, option, currentEntry)
      : intl.formatMessage({ id: "chat.toolbar.thoughtLevel.placeholder" });
  const tooltipTitle = intl.formatMessage({
    id: "chat.toolbar.thoughtLevel.tooltip",
  });
  const effectiveTooltipTitle =
    disabledReason ?? (inlineLabelVisible ? tooltipTitle : currentLabel);

  useEffect(() => {
    const labelElement = labelRef.current;
    if (!labelElement) {
      return;
    }

    updateInlineLabelVisible(labelElement);

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            debouncedUpdateInlineLabelVisible();
          });
    observer?.observe(labelElement);
    if (labelElement.parentElement) {
      observer?.observe(labelElement.parentElement);
    }
    window.addEventListener("resize", debouncedUpdateInlineLabelVisible);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", debouncedUpdateInlineLabelVisible);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [currentLabel, labelVisibilityClassName]);

  const effortMetrics = computeThoughtEffortEnergy({
    levels: entries,
    currentValue: currentValueIsValid ? String(option.currentValue) : "",
  });

  const capsuleVars = {
    "--zk-effort-energy": String(effortMetrics.energy),
    "--zk-effort-sweep-duration": `${effortMetrics.shimmerDurationSec || 3.6}s`,
  } as CSSProperties;

  if (option.type !== "select" || entries.length === 0 || !currentEntry) {
    return null;
  }

  const handleClick = () => {
    const nextIndex = !currentValueIsValid ? 0 : (currentIndex + 1) % entries.length;
    const nextEntry = entries[nextIndex];
    if (!nextEntry) {
      return;
    }
    onValueChange(nextEntry.value);
  };

  const armCurrentValueCommit = (value: string) => {
    if (!onCurrentValueCommit || value !== String(option.currentValue)) {
      return;
    }
    pendingCurrentValueCommitRef.current = value;
    // Radix 对 typeahead Space 不执行选择。只在同一轮交互确实关闭
    // Select 时提交当前值，未关闭的键盘意图在微任务中作废。
    queueMicrotask(() => {
      if (pendingCurrentValueCommitRef.current === value) {
        pendingCurrentValueCommitRef.current = null;
      }
    });
  };

  const handleSelectOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      pendingCurrentValueCommitRef.current = null;
    } else {
      const committedValue = pendingCurrentValueCommitRef.current;
      pendingCurrentValueCommitRef.current = null;
      if (committedValue) {
        onCurrentValueCommit?.(committedValue);
      }
    }
    onOpenChange?.(nextOpen);
  };

  const triggerContent = (
    <>
      <BrainIcon className="pointer-events-none size-3.5 shrink-0 text-current" />
      <ProgressiveEffortBars
        metrics={effortMetrics}
        className={cn(
          composerCollapsePriority !== undefined &&
            "group-data-[composer-compact=icon]/thought:hidden",
        )}
      />
      <span
        ref={labelRef}
        className={cn(
          "min-w-0 whitespace-nowrap font-medium",
          labelVisibilityClassName,
          composerCollapsePriority !== undefined && "group-data-[composer-compact]/thought:hidden",
        )}
      >
        <RollingToolbarLabel label={currentLabel} />
      </span>
    </>
  );

  if (isFixedThoughtLevel) {
    return (
      <ControlHintTooltip title={effectiveTooltipTitle} triggerRef={triggerRef}>
        <span
          style={capsuleVars}
          className={cn(
            "zk-thought-capsule inline-flex h-7 items-center gap-1.5 rounded-full border border-border/70 bg-surface/80 px-2.5 text-ui-sm text-foreground",
            composerTriggerClassName,
            triggerClassName,
          )}
          aria-label={currentLabel}
          data-effort-tier={effortMetrics.tier}
          data-effort-active={effortMetrics.isActive ? "true" : "false"}
          data-thought-level-fixed="true"
          data-composer-thought-control={composerCollapsePriority !== undefined || undefined}
          data-composer-collapse-priority={composerCollapsePriority}
          data-testid={TID_CHAT_THOUGHT_LEVEL_SELECT_TRIGGER}
        >
          {/* Bugfix: 单档模型（只有一个思考档位）没有可切换状态，不能继续渲染带箭头的 Select。 */}
          {triggerContent}
        </span>
      </ControlHintTooltip>
    );
  }

  if (interactionMode === "select") {
    return (
      <Select
        open={open}
        onOpenChange={handleSelectOpenChange}
        value={String(option.currentValue)}
        onValueChange={(value) => {
          // Radix Select 在受控值与子项注册竞争时可能发出空值等未渲染值；
          // 直接上抛会被调用方误当成用户切换档位。只接受已渲染 entries 中的值。
          if (!entries.some((entry) => entry.value === value)) {
            return;
          }
          onValueChange(value);
        }}
        disabled={disabled}
      >
        <ControlHintTooltip
          title={effectiveTooltipTitle}
          shortcut={shortcutLabel}
          triggerRef={triggerRef}
        >
          <SelectTrigger
            variant="ghost"
            size="default"
            style={capsuleVars}
            indicator={
              <ChevronDownIcon
                className={cn(
                  "pointer-events-none size-3.5 opacity-75",
                  indicatorClassName,
                  composerCollapsePriority !== undefined &&
                    "group-data-[composer-compact]/thought:hidden",
                )}
              />
            }
            className={cn(
              "zk-thought-capsule h-7 gap-1.5 rounded-full border border-border/70 bg-surface/80 px-2.5 py-0 text-ui-sm hover:bg-surface-hover",
              composerTriggerClassName,
              triggerClassName,
            )}
            aria-label={currentLabel}
            data-effort-tier={effortMetrics.tier}
            data-effort-active={effortMetrics.isActive ? "true" : "false"}
            data-chat-toolbar-popover-trigger="true"
            data-composer-thought-control={composerCollapsePriority !== undefined || undefined}
            data-composer-collapse-priority={composerCollapsePriority}
            data-testid={TID_CHAT_THOUGHT_LEVEL_SELECT_TRIGGER}
          >
            {triggerContent}
          </SelectTrigger>
        </ControlHintTooltip>
        <SelectContent
          position="popper"
          side="top"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="min-w-44 rounded-xl p-1.5"
          onCloseAutoFocus={(event) => {
            if (!restoreFocusSelector) {
              // Automations 没有聊天输入框可恢复；保留 Radix 默认行为，
              // 让键盘焦点回到触发器，而不是 preventDefault 后掉到 body。
              return;
            }
            event.preventDefault();
            if (
              !shouldRestoreChatInputFocusAfterPickerClose({
                isCoarseTouchDevice: isCoarseTouchDevice(),
              })
            ) {
              return;
            }
            const input = document.querySelector<HTMLElement>(restoreFocusSelector);
            input?.focus();
          }}
        >
          {/* 顶部渐进能量条指示当前所选档位（纯装饰层，不影响 role="option" 文本契约） */}
          <div aria-hidden="true" className="mb-1.5 px-2 pt-1 pb-1.5 border-b border-border/50">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-ui-xs">
              <span className="font-medium text-foreground-subtle">{tooltipTitle}</span>
              {shortcutLabel ? (
                <span className="rounded border border-border bg-surface px-1 py-px font-mono text-ui-2xs text-foreground-subtlest">
                  {shortcutLabel}
                </span>
              ) : null}
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
              <div
                data-effort-tier={effortMetrics.tier}
                data-max={effortMetrics.isMax ? "true" : "false"}
                className="composer-thought-slider-fill absolute inset-y-0 left-0 rounded-full"
                style={{ width: `${effortMetrics.isActive ? Math.max(12, effortMetrics.energy * 100) : 0}%` }}
              >
                {effortMetrics.isActive ? (
                  <span
                    className="composer-thought-sweep"
                    style={
                      {
                        "--zk-effort-energy": String(effortMetrics.energy),
                        "--zk-effort-sweep-duration": `${effortMetrics.shimmerDurationSec || 3.4}s`,
                      } as CSSProperties
                    }
                  />
                ) : null}
              </div>
            </div>
          </div>
          {entries.map((entry) => {
            const entryEnergy = computeThoughtEntryEnergy({
              levels: entries,
              entryValue: entry.value,
            });
            return (
              <SelectItem
                key={entry.value}
                value={entry.value}
                className="rounded-lg"
                onClick={onCurrentValueCommit ? () => armCurrentValueCommit(entry.value) : undefined}
                onPointerUp={
                  onCurrentValueCommit
                    ? (event) => {
                        if (event.button === 0 && event.pointerType === "mouse") {
                          armCurrentValueCommit(entry.value);
                        }
                      }
                    : undefined
                }
                onKeyDown={
                  onCurrentValueCommit
                    ? (event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          armCurrentValueCommit(entry.value);
                        }
                      }
                    : undefined
                }
                data-testid={testId(TID_CHAT_THOUGHT_LEVEL_SELECT_ITEM, entry.value)}
              >
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    data-effort-tier={entryEnergy.tier}
                    className="zk-effort-tier-text inline-flex items-center"
                  >
                    <ProgressiveEffortBars metrics={entryEnergy} />
                  </span>
                  <span className="first-letter:uppercase">
                    {getThoughtLevelLabel(intl, provider, option, entry)}
                  </span>
                </span>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    );
  }

  return (
    <ControlHintTooltip
      title={effectiveTooltipTitle}
      shortcut={shortcutLabel}
      triggerRef={triggerRef}
    >
      <Button
        type="button"
        variant="ghost"
        size="default"
        disabled={disabled}
        style={capsuleVars}
        data-effort-tier={effortMetrics.tier}
        data-effort-active={effortMetrics.isActive ? "true" : "false"}
        data-chat-toolbar-popover-trigger="true"
        data-composer-thought-control={composerCollapsePriority !== undefined || undefined}
        data-composer-collapse-priority={composerCollapsePriority}
        data-testid={TID_CHAT_THOUGHT_LEVEL_SELECT_TRIGGER}
        className={cn(
          "zk-thought-capsule h-7 gap-1.5 rounded-full border border-border/70 bg-surface/80 px-2.5 text-ui-sm hover:bg-surface-hover",
          composerTriggerClassName,
          triggerClassName,
        )}
        aria-label={currentLabel}
        onClick={handleClick}
      >
        {triggerContent}
      </Button>
    </ControlHintTooltip>
  );
}
