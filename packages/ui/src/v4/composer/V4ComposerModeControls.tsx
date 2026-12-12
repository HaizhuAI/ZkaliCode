import { modeTriggerColor } from "@/chat-input-toolbar/display-help.js";
import { memo, useCallback, useMemo } from "react";
import {
  ChevronDownIcon,
  LightbulbIcon,
  LockIcon,
  Settings2Icon,
  XIcon,
} from "lucide-react";
import {
  ZCODE_AGENT_PROVIDER,
  getZCodeAgentAvailableModes,
  type ZCodeConfigOption,
} from "@zcode/shared";
import {
  TID_CHAT_MODE_SELECT_ITEM,
  TID_CHAT_MODE_SELECT_TRIGGER,
  TID_V4_COMPOSER_INPUT,
  testId,
} from "@zcode/shared/test-ids";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.js";
import { RollingToolbarLabel } from "@/chat-input-toolbar/RollingToolbarLabel.js";
import { Button } from "@/components/ui/button.js";
import { cn } from "@/components/lib/utils.js";
import {
  getModeOptionDescriptionMessageId,
  getModeOptionDisplayLabel,
  resolveModeOptionIcon,
} from "@/chat-input-toolbar/display.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { useYoloModeConfirmation } from "@/hooks/useConfirmDialog.js";
import { useConfirmDialogStore } from "@/store/confirmDialogStore.js";
import { isCoarseTouchDevice } from "@/lib/pickerFocus.js";
import { setPendingSettingsSectionIntent } from "@/lib/settingsNavigation.js";
import { useOptionalTabStore } from "@/store/TabStoreProvider.js";
import { useShortcutCommandLabel } from "@/shortcuts/useShortcutBindings.js";
import { ControlHintTooltip } from "@/ControlHintTooltip.js";
import { getPermissionTierMeta } from "@/settings/permissions-sandbox/index.js";
import {
  getNextConfigSelectValue,
  useToolbarShortcutBindings,
} from "@/v4/composer/toolbarShortcuts.js";
import type { V4ComposerToolbarProps } from "@/v4/composer/V4ComposerToolbar.js";

function noop(): void {}

/**
 * ZkaliCode 5 级沙箱与执行权限选择器：
 * - 顶部独立正交开关：Plan 只读规划模式（只读分析与方案设计，禁止写盘与高危执行）
 * - 4 级递进权限单选：Safe 安全审批 (build) → Auto 自动编辑 (edit) → Turbo 智能护栏 (guarded) → 完全访问 (yolo)
 * - 底部直达「权限与沙箱设置」面板，管理默认预设与高危护栏策略
 */
function V4ComposerModeSwitchImpl({
  provider,
  draftConfig,
  disabled,
  activeConfigPicker,
  onConfigPickerOpenChange,
  onSwitchMode,
}: Pick<
  V4ComposerToolbarProps,
  | "workspacePath"
  | "workspaceIdentity"
  | "provider"
  | "draftConfig"
  | "disabled"
  | "activeConfigPicker"
  | "onConfigPickerOpenChange"
  | "onSwitchMode"
>) {
  const { intl } = useZCodeIntl();
  const openSettingsTab = useOptionalTabStore((state) => state.openSettingsTab);
  // 原草稿回调随 scope 换代，旧确认不能把权限写入后来选中的任务。
  const confirmMode = useYoloModeConfirmation(disabled ? null : onSwitchMode, draftConfig?.mode);
  const requestSwitchMode = useCallback(
    (mode: string) => {
      confirmMode(mode, () => onSwitchMode(mode));
    },
    [confirmMode, onSwitchMode],
  );
  const openSandboxSettings = useCallback(() => {
    setPendingSettingsSectionIntent("permissions");
    openSettingsTab();
  }, [openSettingsTab]);

  const displayProvider = provider ?? ZCODE_AGENT_PROVIDER;
  const modeShortcutLabel = useShortcutCommandLabel("cycleSessionMode");
  const modes = getZCodeAgentAvailableModes();
  const permissions = modes.filter((mode) => mode.id !== "plan");
  const selected =
    permissions.find((mode) => mode.id === draftConfig?.mode) ??
    (draftConfig?.mode === "edit"
      ? { id: "edit", name: "Edit automatically" }
      : permissions[0]);
  const label = (mode: { id: string; name: string }) =>
    getModeOptionDisplayLabel(intl, displayProvider, { value: mode.id, name: mode.name });
  const plan = modes.find((mode) => mode.id === "plan")!;
  const planLabel = label(plan);
  const planDescriptionId = getModeOptionDescriptionMessageId(displayProvider, { value: plan.id });
  const modeOption = useMemo<ZCodeConfigOption>(
    () => ({
      id: "mode",
      name: "Mode",
      category: "mode",
      type: "select",
      currentValue: draftConfig?.mode ?? "build",
      options: getZCodeAgentAvailableModes()
        .filter((mode) => mode.id !== "plan")
        .map((mode) => ({ value: mode.id, name: mode.name })),
    }),
    [draftConfig?.mode],
  );
  const cycle = useCallback(() => {
    const next = getNextConfigSelectValue(modeOption);
    if (next) requestSwitchMode(next);
  }, [modeOption, requestSwitchMode]);
  useToolbarShortcutBindings({
    hasAnyOption: Boolean(selected),
    toolbarDisabled: disabled,
    modelMenuDisabled: true,
    modeOption,
    onCycleSessionMode: cycle,
    onOpenModelMenu: noop,
    onCycleThoughtLevel: noop,
  });
  if (!selected) return null;

  const Icon = resolveModeOptionIcon(selected.id);
  const selectedMeta = getPermissionTierMeta(draftConfig?.planEnabled ? "plan" : selected.id);

  return (
    <div className="flex min-w-0 items-center gap-1">
      <DropdownMenu
        open={activeConfigPicker === "mode"}
        onOpenChange={(open) => onConfigPickerOpenChange("mode", open)}
      >
        <ControlHintTooltip
          title={`${intl.formatMessage({ id: "chat.toolbar.mode.label" })} · ${selectedMeta.sandboxLabel}`}
          shortcut={modeShortcutLabel}
          open={activeConfigPicker === "mode" ? false : undefined}
        >
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled}
              data-testid={TID_CHAT_MODE_SELECT_TRIGGER}
              data-composer-collapse-priority="1"
              aria-label={intl.formatMessage({ id: "chat.toolbar.mode.label" })}
              className={cn(
                "group/mode h-7 gap-1.5 rounded-full border border-border/70 bg-surface/80 px-2.5 text-ui-sm hover:bg-surface-hover data-[composer-compact=true]:w-7 data-[composer-compact=true]:px-0",
                modeTriggerColor(selected.id),
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="inline font-medium group-data-[composer-compact=true]/mode:hidden">
                <RollingToolbarLabel label={label(selected)} />
              </span>
              <span
                className="hidden rounded-full bg-background/75 px-1.5 py-px font-mono text-ui-2xs font-medium @md/composer:inline group-data-[composer-compact=true]/mode:hidden"
                style={{ color: selectedMeta.accentVar }}
              >
                {selectedMeta.badge}
              </span>
              <ChevronDownIcon className="size-3.5 opacity-75 group-data-[composer-compact=true]/mode:hidden" />
            </Button>
          </DropdownMenuTrigger>
        </ControlHintTooltip>
        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={8}
          className="w-[344px] max-w-[calc(100vw-24px)] rounded-2xl border border-border/80 p-1.5 shadow-xl"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!useConfirmDialogStore.getState().pendingRequest && !isCoarseTouchDevice())
              document
                .querySelector<HTMLElement>(`[data-testid="${TID_V4_COMPOSER_INPUT}"]`)
                ?.focus();
          }}
        >
          {/* 顶栏：沙箱与执行权限说明 + 快捷键徽标 */}
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-ui-xs font-semibold text-foreground">
              <LockIcon className="size-3.5 text-zk-emerald" />
              <span>沙箱与执行权限</span>
            </span>
            {modeShortcutLabel ? (
              <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-ui-2xs text-foreground-subtlest">
                {modeShortcutLabel}
              </span>
            ) : null}
          </div>

          <DropdownMenuCheckboxItem
            checked={draftConfig?.planEnabled ?? false}
            onCheckedChange={(checked) => onSwitchMode(checked ? "plan" : "plan-off")}
            data-testid={testId(TID_CHAT_MODE_SELECT_ITEM, "plan")}
            className="min-h-13 items-start gap-3 rounded-xl py-2"
          >
            <LightbulbIcon className="mt-0.5 size-4 shrink-0 text-zk-indigo" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">{planLabel}</span>
                <span className="rounded-full border border-border/60 bg-surface px-2 py-0.5 font-mono text-ui-2xs font-medium text-zk-indigo">
                  只读规划
                </span>
              </span>
              {planDescriptionId && (
                <span className="text-ui-xs text-foreground-subtle">
                  {intl.formatMessage({ id: planDescriptionId })}
                </span>
              )}
            </span>
          </DropdownMenuCheckboxItem>

          <DropdownMenuSeparator className="my-1" />

          <DropdownMenuRadioGroup value={selected.id} onValueChange={requestSwitchMode}>
            {permissions.map((mode) => {
              const ModeIcon = resolveModeOptionIcon(mode.id);
              const meta = getPermissionTierMeta(mode.id);
              const descriptionId = getModeOptionDescriptionMessageId(displayProvider, {
                value: mode.id,
              });
              return (
                <DropdownMenuRadioItem
                  key={mode.id}
                  value={mode.id}
                  data-testid={testId(TID_CHAT_MODE_SELECT_ITEM, mode.id)}
                  className="min-h-13 items-start gap-3 rounded-xl py-2"
                >
                  <ModeIcon className="mt-0.5 size-4 shrink-0" style={{ color: meta.accentVar }} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground">{label(mode)}</span>
                      <span
                        className="rounded-full border border-border/60 bg-surface px-2 py-0.5 font-mono text-ui-2xs font-medium"
                        style={{ color: meta.accentVar }}
                      >
                        {meta.badge} · {meta.sandboxLabel}
                      </span>
                    </span>
                    <span className="text-ui-xs text-foreground-subtle">
                      {descriptionId ? intl.formatMessage({ id: descriptionId }) : meta.summary}
                    </span>
                  </span>
                </DropdownMenuRadioItem>
              );
            })}
          </DropdownMenuRadioGroup>

          <DropdownMenuSeparator className="my-1" />

          <DropdownMenuItem
            data-testid="zkalicode-open-sandbox-settings"
            onSelect={openSandboxSettings}
            className="flex items-center justify-between rounded-xl px-2.5 py-2 text-ui-xs text-foreground-subtle hover:text-foreground"
          >
            <span className="inline-flex items-center gap-2">
              <Settings2Icon className="size-3.5" />
              <span>权限预设与沙箱围栏设置</span>
            </span>
            <span className="font-mono text-ui-2xs text-foreground-subtlest">设置 →</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {draftConfig?.planEnabled && (
        <span data-testid="v4-composer-plan-marker" className="flex items-center gap-1">
          <span
            role="separator"
            aria-orientation="vertical"
            className="h-3 w-px shrink-0 bg-border"
          />
          <ControlHintTooltip title={intl.formatMessage({ id: "chat.plan.removeMarker" })}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              data-composer-collapse-priority="2"
              onClick={() => onSwitchMode("plan-off")}
              aria-label={intl.formatMessage({ id: "chat.plan.removeMarker" })}
              className="group/plan h-7 gap-1 rounded-full border border-zk-indigo/30 bg-zk-indigo/10 px-2.5 text-ui-xs font-medium text-zk-indigo data-[composer-compact=true]:w-7 data-[composer-compact=true]:px-0"
            >
              <LightbulbIcon className="size-3.5 group-hover/plan:hidden group-focus-visible/plan:hidden" />
              <XIcon className="hidden size-3.5 group-hover/plan:block group-focus-visible/plan:block" />
              <span className="inline group-data-[composer-compact=true]/plan:hidden">
                {intl.formatMessage({ id: "mode.plan" })}
              </span>
            </Button>
          </ControlHintTooltip>
        </span>
      )}
    </div>
  );
}
export const V4ComposerModeSwitch = memo(V4ComposerModeSwitchImpl);
