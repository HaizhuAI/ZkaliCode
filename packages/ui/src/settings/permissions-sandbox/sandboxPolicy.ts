export type ZkaliPermissionModeId = "build" | "edit" | "guarded" | "yolo";
export type ZkaliSandboxProfileId = "read-only" | "workspace-write" | "full-access";

export interface ZkaliSandboxSettings {
  defaultMode: ZkaliPermissionModeId;
  defaultPlanEnabled: boolean;
  sandboxProfile: ZkaliSandboxProfileId;
}

export const ZKALI_SANDBOX_SETTINGS_KEY = "zkalicode-sandbox-settings";

export const DEFAULT_ZKALI_SANDBOX_SETTINGS: ZkaliSandboxSettings = {
  defaultMode: "build",
  defaultPlanEnabled: false,
  sandboxProfile: "workspace-write",
};

export interface PermissionTierMeta {
  id: ZkaliPermissionModeId | "plan";
  badge: string;
  title: string;
  englishAlias: string;
  sandboxLabel: string;
  summary: string;
  fileAccess: string;
  shellAccess: string;
  highRiskGuard: string;
  accentVar: string;
}

export const ZKALI_PERMISSION_TIERS: readonly PermissionTierMeta[] = [
  {
    id: "plan",
    badge: "Plan",
    title: "Plan 只读规划（独立正交开关）",
    englishAlias: "Read-Only Plan",
    sandboxLabel: "只读规划",
    summary: "只做代码审查、架构探测与安全方案推演，禁止修改文件或执行破坏性命令。",
    fileAccess: "仅只读",
    shellAccess: "仅只读探测",
    highRiskGuard: "强制拦截一切写入",
    accentVar: "var(--zk-prism-indigo)",
  },
  {
    id: "build",
    badge: "Safe",
    title: "Safe 安全审批",
    englishAlias: "Ask Before Changes",
    sandboxLabel: "安全围栏",
    summary: "每次文件修改、终端命令执行或产生副作用前均需人工确认，适合高敏感生产审计。",
    fileAccess: "变更前逐次审批",
    shellAccess: "执行前逐次审批",
    highRiskGuard: "全量人工审批",
    accentVar: "var(--zk-prism-emerald)",
  },
  {
    id: "edit",
    badge: "Auto",
    title: "Auto 工作区自动编辑",
    englishAlias: "Workspace Auto-Edit",
    sandboxLabel: "工作区写入",
    summary: "工作区内的代码/文档编辑自动放行，终端命令、网络探测与外部副作用仍需人工审批。",
    fileAccess: "工作区内自动写入",
    shellAccess: "命令执行需审批",
    highRiskGuard: "命令与高危操作审批",
    accentVar: "var(--zk-prism-cyan)",
  },
  {
    id: "guarded",
    badge: "Turbo",
    title: "Turbo 智能护栏（推荐）",
    englishAlias: "Autonomous Guarded",
    sandboxLabel: "智能护栏",
    summary: "常规工作区修改与命令高速自动执行；命中高危破坏性命令时强制单次人工确认且不可绕过。",
    fileAccess: "自动写入",
    shellAccess: "常规命令自动执行",
    highRiskGuard: "高危删除/破坏强制单次确认",
    accentVar: "var(--zk-prism-amber)",
  },
  {
    id: "yolo",
    badge: "Full",
    title: "完全访问 (Full Access)",
    englishAlias: "Unrestricted / Bypass",
    sandboxLabel: "无限制",
    summary: "免确认全权限执行所有工具与命令，仅建议在隔离靶场、容器或专用安全测试主机启用。",
    fileAccess: "无审批全读写",
    shellAccess: "无审批全放行",
    highRiskGuard: "放行（仅保留显式拒绝规则）",
    accentVar: "var(--zk-prism-rose)",
  },
] as const;

export const ZKALI_SANDBOX_PROFILES: ReadonlyArray<{
  id: ZkaliSandboxProfileId;
  title: string;
  badge: string;
  description: string;
  recommendedMode: ZkaliPermissionModeId;
  recommendedPlan: boolean;
}> = [
  {
    id: "read-only",
    title: "只读沙箱（Read-Only）",
    badge: "严格只读",
    description: "默认开启 Plan 只读规划叠加 Safe 安全审批，仅做信息收集、漏洞代码审计与风险分析。",
    recommendedMode: "build",
    recommendedPlan: true,
  },
  {
    id: "workspace-write",
    title: "工作区围栏（Workspace-Write）",
    badge: "默认推荐",
    description: "限定自动操作在当前项目工作区内，启用高危删除/破坏命令不可绕过确认与 WebFetch 内网 SSRF 拦截。",
    recommendedMode: "guarded",
    recommendedPlan: false,
  },
  {
    id: "full-access",
    title: "完全访问（Full-Access / 靶场模式）",
    badge: "高权限",
    description: "面向隔离 Docker 靶场或专用攻防主机，全自动驱动 12 支网安子代理与 MCP 武器库连续作战。",
    recommendedMode: "yolo",
    recommendedPlan: false,
  },
];

export const ZKALI_GUARDED_COMMAND_RULES: ReadonlyArray<{
  category: string;
  pattern: string;
  enforcement: string;
}> = [
  {
    category: "递归/通配删除",
    pattern: "rm -rf · rm -r · find -delete · rsync --delete",
    enforcement: "Guarded 模式强制 user-once 单次确认（不可持久化绕过）",
  },
  {
    category: "磁盘与挂载操作",
    pattern: "dd · mkfs · mount · umount · fdisk",
    enforcement: "强制单次人工确认，禁止写入自动放行规则",
  },
  {
    category: "Git 破坏性变更",
    pattern: "git reset --hard · git clean -fd · git push --force",
    enforcement: "Guarded 模式拦截确认，防止误毁工作区提交历史",
  },
  {
    category: "Windows 高危清理",
    pattern: "rd /s · rmdir /s · del /f /s · robocopy /purge",
    enforcement: "Windows 平台原生危险命令匹配器强制单次确认",
  },
  {
    category: "高危根命令持久化保护",
    pattern: "sudo · chmod · chown · bash -c · powershell -c",
    enforcement: "禁止自动保存为项目级 wildcard allow 规则",
  },
  {
    category: "网络出站 SSRF 防护",
    pattern: "WebFetch → localhost / 127.0.0.0/8 / 私有 RFC1918 网段",
    enforcement: "内核 Egress Guard 默认阻断未授权内网回环探测",
  },
];

export function normalizeZkaliPermissionMode(value: unknown): ZkaliPermissionModeId {
  if (value === "build" || value === "edit" || value === "guarded" || value === "yolo") {
    return value;
  }
  return DEFAULT_ZKALI_SANDBOX_SETTINGS.defaultMode;
}

export function normalizeZkaliSandboxProfile(value: unknown): ZkaliSandboxProfileId {
  if (value === "read-only" || value === "workspace-write" || value === "full-access") {
    return value;
  }
  return DEFAULT_ZKALI_SANDBOX_SETTINGS.sandboxProfile;
}

export function loadZkaliSandboxSettings(): ZkaliSandboxSettings {
  try {
    const raw =
      typeof window !== "undefined" ? window.localStorage.getItem(ZKALI_SANDBOX_SETTINGS_KEY) : null;
    if (!raw) return { ...DEFAULT_ZKALI_SANDBOX_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ZkaliSandboxSettings>;
    return {
      defaultMode: normalizeZkaliPermissionMode(parsed.defaultMode),
      defaultPlanEnabled: Boolean(parsed.defaultPlanEnabled),
      sandboxProfile: normalizeZkaliSandboxProfile(parsed.sandboxProfile),
    };
  } catch {
    return { ...DEFAULT_ZKALI_SANDBOX_SETTINGS };
  }
}

export function saveZkaliSandboxSettings(next: ZkaliSandboxSettings): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ZKALI_SANDBOX_SETTINGS_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getPermissionTierMeta(id: string): PermissionTierMeta {
  return (
    ZKALI_PERMISSION_TIERS.find((item) => item.id === id) ??
    ZKALI_PERMISSION_TIERS[1]!
  );
}
