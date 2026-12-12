import { RollingToolbarLabel } from "@/chat-input-toolbar/RollingToolbarLabel.js";
import { ControlShortcutBadge } from "@/ControlShortcutBadge.js";
import type { ThoughtEffortTier } from "@/chat-input-toolbar/thoughtLevelOptions.js";

export function ComposerEffortHeading({
  label,
  value,
  shortcut,
  tier = "off",
}: {
  label: string;
  value: string;
  shortcut?: string;
  tier?: ThoughtEffortTier;
}) {
  return (
    <div className="mb-1.5 flex items-center gap-2 text-ui-base">
      <span className="text-ui-sm text-foreground-subtle">{label}</span>
      <span
        key={value}
        data-testid="composer-thought-value"
        data-effort-tier={tier}
        className="zk-effort-tier-text zk-effort-value-rise font-medium"
      >
        <RollingToolbarLabel label={value} />
      </span>
      {/* 通用 Kbd 的 muted 颜色在当前主题未定义；与工具栏 Tooltip 复用同一键帽避免裸文字。 */}
      {shortcut ? (
        <ControlShortcutBadge className="ml-auto" data-testid="composer-effort-shortcut">
          {shortcut}
        </ControlShortcutBadge>
      ) : null}
    </div>
  );
}
