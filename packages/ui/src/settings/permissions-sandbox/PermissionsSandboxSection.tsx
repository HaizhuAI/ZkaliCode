import type { ZCodeInteractionBehavior } from "@zcode/shared";
import {
  CheckCircle2,
  Hand,
  Lightbulb,
  Lock,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { memo, useCallback, useState } from "react";
import { cn } from "@/components/lib/utils.js";
import { Switch } from "@/components/ui/switch.js";
import {
  loadZkaliSandboxSettings,
  saveZkaliSandboxSettings,
  ZKALI_GUARDED_COMMAND_RULES,
  ZKALI_PERMISSION_TIERS,
  ZKALI_SANDBOX_PROFILES,
  type ZkaliPermissionModeId,
  type ZkaliSandboxProfileId,
  type ZkaliSandboxSettings,
} from "./sandboxPolicy.js";

function renderTierIcon(id: string) {
  switch (id) {
    case "plan":
      return <Lightbulb className="size-4 shrink-0 text-zk-indigo" />;
    case "build":
      return <Hand className="size-4 shrink-0 text-zk-emerald" />;
    case "edit":
      return <ShieldCheck className="size-4 shrink-0 text-zk-cyan" />;
    case "guarded":
      return <Zap className="size-4 shrink-0 text-zk-amber" />;
    case "yolo":
      return <ShieldAlert className="size-4 shrink-0 text-zk-rose" />;
    default:
      return <Shield className="size-4 shrink-0 text-foreground-subtle" />;
  }
}

/**
 * ZkaliCode 专属「权限与沙箱」设置面板：
 * 统一管理新会话默认执行权限预设（Plan / Safe / Auto / Turbo / Full Access）、
 * 工作区沙箱围栏边界、运行中消息调度策略与 ZCode CLI 内置高危命令不可绕过护栏清单。
 */
export const PermissionsSandboxSection = memo(function PermissionsSandboxSection({
  zcodeInteractionBehavior = "queue",
  onZCodeInteractionBehaviorChange,
  modeShortcutLabel = "Ctrl+Shift+M",
}: {
  zcodeInteractionBehavior?: ZCodeInteractionBehavior;
  onZCodeInteractionBehaviorChange?: (value: ZCodeInteractionBehavior) => void;
  modeShortcutLabel?: string;
}) {
  const [settings, setSettings] = useState<ZkaliSandboxSettings>(() => loadZkaliSandboxSettings());

  const updateSettings = useCallback((patch: Partial<ZkaliSandboxSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveZkaliSandboxSettings(next);
      return next;
    });
  }, []);

  const handleSelectProfile = useCallback(
    (profileId: ZkaliSandboxProfileId) => {
      const profile = ZKALI_SANDBOX_PROFILES.find((item) => item.id === profileId);
      if (!profile) return;
      updateSettings({
        sandboxProfile: profile.id,
        defaultMode: profile.recommendedMode,
        defaultPlanEnabled: profile.recommendedPlan,
      });
    },
    [updateSettings],
  );

  const handleSelectMode = useCallback(
    (modeId: ZkaliPermissionModeId) => {
      const nextProfile: ZkaliSandboxProfileId =
        modeId === "yolo" ? "full-access" : "workspace-write";
      updateSettings({
        defaultMode: modeId,
        sandboxProfile: settings.defaultPlanEnabled && modeId === "build" ? "read-only" : nextProfile,
      });
    },
    [settings.defaultPlanEnabled, updateSettings],
  );

  const baseModes = ZKALI_PERMISSION_TIERS.filter(
    (tier): tier is (typeof ZKALI_PERMISSION_TIERS)[number] & { id: ZkaliPermissionModeId } =>
      tier.id !== "plan",
  );

  return (
    <div data-testid="zkalicode-permissions-sandbox-section" className="space-y-6">
      {/* 1. 沙箱边界预设（参考 Codex / DSH / Claude Code 三层围栏） */}
      <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-ui-base font-semibold text-foreground">
              <Lock className="size-4 text-zk-emerald" />
              <span>沙箱边界预设（Sandbox Profile）</span>
            </h3>
            <p className="mt-0.5 text-ui-xs text-foreground-subtle">
              一键匹配新会话的沙箱隔离级别与默认权限策略，对话期间随时可在输入框左下角即时切换。
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-md border border-border bg-background px-2 py-0.5 font-mono text-ui-2xs text-foreground-subtle">
            快捷键 {modeShortcutLabel || "Ctrl+Shift+M"} 循环切换
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {ZKALI_SANDBOX_PROFILES.map((profile) => {
            const active = settings.sandboxProfile === profile.id;
            return (
              <button
                key={profile.id}
                type="button"
                data-testid={`zkalicode-sandbox-profile-${profile.id}`}
                onClick={() => handleSelectProfile(profile.id)}
                className={cn(
                  "flex flex-col justify-between rounded-xl border p-3.5 text-left transition-colors duration-150",
                  active
                    ? "border-zk-emerald bg-background shadow-xs"
                    : "border-border bg-background/60 hover:bg-surface-hover/60",
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-ui-sm font-semibold text-foreground">
                      {profile.title}
                    </span>
                    {active ? (
                      <CheckCircle2 className="size-4 shrink-0 text-zk-emerald" />
                    ) : (
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-surface-hover px-2 py-0.5 text-ui-2xs font-medium text-foreground-subtle">
                        {profile.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-ui-xs leading-relaxed text-foreground-subtle">
                    {profile.description}
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5 font-mono text-ui-2xs text-foreground-subtlest">
                  <span>预设模式:</span>
                  <span className="text-foreground">
                    {profile.recommendedPlan ? "Plan + " : ""}
                    {profile.recommendedMode}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. 5 级执行权限矩阵（独立 Plan 开关 + 4 级递进权限） */}
      <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-ui-base font-semibold text-foreground">
              <Shield className="size-4 text-zk-cyan" />
              <span>默认执行权限等级（Execution Permission Mode）</span>
            </h3>
            <p className="mt-0.5 text-ui-xs text-foreground-subtle">
              细粒度控制智能体的文件读写、终端命令执行与高危操作审批边界。
            </p>
          </div>
        </div>

        {/* 独立正交 Plan 模式开关 */}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5">{renderTierIcon("plan")}</div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-ui-sm font-medium text-foreground">
                  新会话默认开启 Plan 只读规划模式
                </span>
                <span className="rounded-md bg-zk-indigo/12 px-1.5 py-0.5 font-mono text-ui-2xs font-medium text-zk-indigo">
                  只读规划
                </span>
              </div>
              <p className="mt-0.5 text-ui-xs text-foreground-subtle">
                与下方基础权限正交叠加：开启后 Agent 仅执行只读探测与方案设计，需退出规划态后才允许落盘修改。
              </p>
            </div>
          </div>
          <Switch
            checked={settings.defaultPlanEnabled}
            onCheckedChange={(checked) => updateSettings({ defaultPlanEnabled: checked })}
            aria-label="新会话默认开启 Plan 只读规划模式"
          />
        </div>

        {/* 4 级基础权限卡片 */}
        <div className="grid grid-cols-1 gap-2.5">
          {baseModes.map((tier) => {
            const active = settings.defaultMode === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                data-testid={`zkalicode-permission-mode-${tier.id}`}
                onClick={() => handleSelectMode(tier.id)}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border p-3.5 text-left transition-colors duration-150 sm:flex-row sm:items-center sm:justify-between",
                  active
                    ? "border-foreground/40 bg-background shadow-xs"
                    : "border-border bg-background/55 hover:bg-surface-hover/60",
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5">{renderTierIcon(tier.id)}</div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-ui-sm font-semibold text-foreground">{tier.title}</span>
                      <span
                        className="rounded-md border border-border px-1.5 py-0.5 font-mono text-ui-2xs font-medium"
                        style={{ color: tier.accentVar }}
                      >
                        {tier.badge} · {tier.sandboxLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-ui-xs text-foreground-subtle">{tier.summary}</p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 pl-7 text-ui-2xs sm:flex-col sm:items-end sm:pl-0">
                  <span className="font-mono text-foreground-subtle">{tier.fileAccess}</span>
                  <span className="font-mono text-foreground-subtlest">{tier.shellAccess}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. 运行中交互策略（排队 vs 即时引导） */}
      {onZCodeInteractionBehaviorChange ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5">
          <div className="min-w-0 flex-1">
            <h3 className="text-ui-base font-semibold text-foreground">
              Agent 执行期追问调度策略
            </h3>
            <p className="mt-0.5 text-ui-xs text-foreground-subtle">
              当智能体正在运行工具链时发送新指令：选择「队列等待」保持当前步骤完整，或「即时引导」实时纠偏。
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-border bg-background p-0.5 text-ui-xs">
            <button
              type="button"
              onClick={() => onZCodeInteractionBehaviorChange("queue")}
              className={cn(
                "rounded-lg px-3 py-1.5 font-medium transition-colors",
                zcodeInteractionBehavior === "queue"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-foreground-subtle hover:text-foreground",
              )}
            >
              队列等待 (Queue)
            </button>
            <button
              type="button"
              onClick={() => onZCodeInteractionBehaviorChange("guide")}
              className={cn(
                "rounded-lg px-3 py-1.5 font-medium transition-colors",
                zcodeInteractionBehavior === "guide"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-foreground-subtle hover:text-foreground",
              )}
            >
              即时引导 (Steer)
            </button>
          </div>
        </section>
      ) : null}

      {/* 4. 内核高危命令不可绕过护栏清单 */}
      <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-ui-base font-semibold text-foreground">
              <Terminal className="size-4 text-zk-amber" />
              <span>内核内置安全护栏（Guarded Rules & Egress Protection）</span>
            </h3>
            <p className="mt-0.5 text-ui-xs text-foreground-subtle">
              以下安全护栏由执行引擎底层强制拦截，无法被工作区放行规则或前置 Hook 静默绕过。
            </p>
          </div>
        </div>

        <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-background">
          {ZKALI_GUARDED_COMMAND_RULES.map((rule) => (
            <div
              key={rule.category}
              className="grid grid-cols-1 gap-1.5 px-4 py-2.5 text-ui-xs sm:grid-cols-[140px_1fr_1.1fr] sm:items-center sm:gap-3"
            >
              <span className="font-medium text-foreground">{rule.category}</span>
              <code className="truncate font-mono text-ui-2xs text-zk-cyan">
                {rule.pattern}
              </code>
              <span className="text-foreground-subtle sm:text-right">{rule.enforcement}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
});
