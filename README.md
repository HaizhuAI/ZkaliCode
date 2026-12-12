<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./packages/ui/src/assets/zkalicode/logo-dark.jpg" />
  <source media="(prefers-color-scheme: light)" srcset="./packages/ui/src/assets/zkalicode/logo-light.jpg" />
  <img src="./packages/ui/src/assets/zkalicode/logo-dark.jpg" alt="ZkaliCode Minimalist Line-Art Logo" width="96" height="96" style="border-radius: 20px;" />
</picture>

# ZkaliCode

**面向网络安全团队的自主多智能体桌面工作台**

*100% 保留 ZCode v4 开源 Agent 全系架构与拓展 · 极简大厂线条视觉识别 · 浅/深/跟随系统自适应主题 · 5 级沙箱与执行权限矩阵 · DSH 级对话遥测 · Obsidian-Prism 光学 Token 数据大屏*

[![Engine](https://img.shields.io/badge/Engine-ZCode%20v4%20Full%20Stack-10A37F?style=flat-square)](#核心架构与开源能力完整保留)
[![Permissions](https://img.shields.io/badge/Sandbox-5--Tier%20Permissions%20%2B%20Guarded-F59E0B?style=flat-square)](#5-级沙箱与执行权限治理体系)
[![Theme](https://img.shields.io/badge/Theme-Light%20%2F%20Dark%20%2F%20System%20Adaptive-38BDF8?style=flat-square)](#界面与视觉重构)
[![Telemetry](https://img.shields.io/badge/Telemetry-DSH%20%2B%20Obsidian%20Prism-818CF8?style=flat-square)](#dsh-风格对话遥测与-obsidian-prism-数据大屏)
[![Autonomous](https://img.shields.io/badge/Auth-100%25%20Local%20Autonomous-212121?style=flat-square)](#彻底剔除-zcode-云端账号与商业化体系)

</div>

---

## 项目定位

**ZkaliCode** 是由 [HaizhuAI/Zkali](https://github.com/HaizhuAI/Zkali) 演进而来的全新独立开源仓库。在 **100% 完整保留 ZCode v4 全系开源 Agent 调度架构、全部扩展能力（MCP、插件市场、技能、12 支网安子代理、自定义命令、Hooks、定时任务、本地→远程设备同步与迁移向导、浏览器与电脑操控、记忆系统、Allin 多源聚合网关与 OpenCodeZen 免费池）** 的前提下，完成了五大核心升级：

1. **5 级沙箱与执行权限治理体系**：对标 Claude Code / Codex CLI / Cursor / Windsurf / DSH 独立 Agent 工程实践，全面打通 ZCode v4 `PermissionService` 真实权限内核，在悬浮输入框左下角（`Shift+Tab` 快捷键）与 **设置 → 权限与沙箱** 中同时提供 **正交 `Plan 只读规划` 开关 + 4 级递进权限（`Safe 安全审批` / `Auto 工作区自动编辑` / `Turbo 智能护栏` / `Full Access 完全访问`）**、**3 档沙箱边界预设** 与 **不可绕过的高危命令/SSRF 出站护栏**。
2. **极简大厂单线几何 Logo 重构（NanoBanana 3 三轮迭代 + 自适应矢量孪生）**：废弃旧版发光立体球徽标，经 NanoBanana 3 子代理三轮精修，沉淀单笔连续六边形 `< Z >` 极简线条标识（左右代码括号 `< >` 与中心 `Z` 构成 180° 旋转对称几何），配套纯 SVG 自适应组件 [`ZkaliCodeLogo`](./packages/ui/src/zkali-brand/ZkaliCodeLogo.tsx) 与深/浅双主题母版图标，在 `16px`–`512px` 全尺寸保持锐利清晰。
3. **浅色 / 深色 / 跟随系统全链路自适应主题**：默认 `system`（实时监听 `prefers-color-scheme`），同步打通 React/Zustand 响应式 `resolvedTheme`、Windows 11 原生标题栏覆盖层实时联动、侧栏底栏一键主题循环切换、默认关闭暗色壁纸并支持明暗双色防遮挡遮罩，以及全套通过 WCAG AA/AAA 对比度校验的 Tailwind v4 双主题光学语义色阶。
4. **彻底去除 ZCode 云端账号锁定，100% 保留开源架构与拓展**：剔除登录墙、云端 OAuth 静默轮询、Coding Plan 额度横幅与远端 ARMS 埋点；同步解除插件市场因缺失 OAuth 地区信息导致的静默隐藏隐患，完整保留 `dataSync` 本地→远程 SSH/WSL/Docker 配置同步与迁移向导。
5. **DSH 风格对话遥测 + Obsidian-Prism 光学 Token 数据大屏**：全链路打通每轮 `tok/s`、`TTFT`、诚实 Prompt 缓存命中率、四段耗时条、流体上下文玻璃瓶、DSH 逐轮统计弹窗与纯本地 SQLite 光学数据大屏（灵感源自 [RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)）。

---

## 界面展示（实机 2× Retina 渲染截图）

### 1. ChatGPT Windows 自适应工作台（极简 `< Z >` 线条 Logo + 明暗双主题）

> 每轮助手回复下方实时呈现 `tok/s`、`TTFT`、诚实 `缓存命中率` 与可点击的 `用量 XX.XK tok` 胶囊；悬浮圆角胶囊输入框内集成 **5 级权限/沙箱快速切换胶囊**，正下方常驻 **DSH 三段遥测停靠条**；左下角本地身份卡集成 **一键浅色/深色/跟随系统主题切换器**。

![ZkaliCode ChatGPT Windows Dark Workspace](./docs/images/zkalicode-chat-dark.png)

![ZkaliCode ChatGPT Windows Light Workspace](./docs/images/zkalicode-chat-light.png)

### 2. 5 级沙箱与执行权限选择器 & 完整开源设置中心

> 点击输入框权限胶囊或按 `Shift+Tab`，即可在会话中零打断切换 **正交 `Plan 只读规划` 开关** 与 **4 级递进权限（`Safe` / `Auto` / `Turbo` / `Full Access`）**，底部直达设置中心。

![ZkaliCode 5-Tier Sandbox and Permission Picker](./docs/images/zkalicode-permission-menu.png)

> **设置 → 权限与沙箱** 集中管理新会话默认权限预设、3 档沙箱边界预设、运行中消息调度与内核高危命令护栏；左侧完整保留 ZCode v4 全部开源能力入口（**通用、外观与自适应主题、模型供应商、OpenCodeZen 号池、Allin 聚合网关、浏览器、电脑控制、远程设备、快捷键、个性化、权限与沙箱、智能体行为、记忆、12 支网安子代理、插件与插件市场、MCP、技能、命令、Hooks、数据同步与迁移、Token 数据大屏、项目管理、归档**）。

![ZkaliCode Permissions Sandbox Settings and Full ZCode Architecture](./docs/images/zkalicode-permissions-settings.png)

### 3. DSH 单轮遥测展开卡 & 会话逐轮统计分析（DSH Statistics）

<details open>
<summary><strong>点击查看单轮详情浮层（四段耗时分布条 + 精确 Input / Cache Read / Cache Write / Reasoning 拆分）</strong></summary>

![ZkaliCode DSH Turn Telemetry Popover](./docs/images/zkalicode-telemetry-popover.png)

</details>

> 点击输入框底部停靠条中的「逐轮统计详情」，弹出 DSH 同款逐轮统计表：支持「单轮输入 / 累计总量」切换、平方根缩放的四段阶段耗时条、`<50%` 缓存命中告警色标与全会话汇总行。

![ZkaliCode DSH Session Turn-by-Turn Statistics](./docs/images/zkalicode-stats-modal.png)

### 4. Obsidian-Prism 光学 Token 与网安作战数据大屏（明暗双主题）

> 顶部融合极简 `< Z >` 矢量标识、NanoBanana 3 棱镜光学背景、双主题玻璃边 **动态浅水缓存玻璃瓶** 与 2×2 核心遥测 KPI；中段零依赖双轴 SVG 堆叠柱与平滑曲线同时观测每日吞吐与缓存命中率。

![ZkaliCode Obsidian-Prism Token Dashboard Dark](./docs/images/zkalicode-token-dashboard.png)

> 下半区整合 52 周活跃热力图、24 小时作战节律脉冲、模型与聚合路由吞吐矩阵（精确对比 `tok/s` / `TTFT` / `缓存命中率`），以及自动识别 `zkali_*` 专精武器的网安 MCP 工具链调用遥测。

![ZkaliCode Obsidian-Prism Dashboard Matrix](./docs/images/zkalicode-dashboard-matrix.png)

> Daylight Crystal 亮色主题下的 Obsidian-Prism 数据大屏：全部文字、指标色阶与浅水玻璃容器边缘均通过双主题 WCAG AA/AAA 对比度校准。

![ZkaliCode Obsidian-Prism Token Dashboard Light](./docs/images/zkalicode-dashboard-light.png)

---

## 5 级沙箱与执行权限治理体系

ZkaliCode 将权限分级直接映射至 `apps/zcode-cli` `PermissionService` 真实执行模式（`build` / `edit` / `guarded` / `yolo` + 正交 `planEnabled`），绝不做空壳 UI：

| 权限级别 | 协议内核模式 | 文件修改策略 | 终端 / 工具执行策略 | 高危破坏拦截与适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **Plan 只读规划** | `planEnabled = true`（正交叠加） | 严格只读 | 仅只读探测 | `checkPlanMode` 强制拦截所有写入，适合方案设计与生产只读审计 |
| **Safe 安全审批** | `build` | 变更前逐次人工确认 | 执行前逐次人工确认 | 全量人工审批，适合高敏感业务与合规代码评审 |
| **Auto 自动编辑** | `edit` | 工作区内自动写入 | 终端与外部副作用需审批 | 高效重构与补丁生成，同时严控 Shell 与网络操作 |
| **Turbo 智能护栏（推荐）** | `guarded` | 工作区内自动写入 | 常规命令高速自动执行 | 命中高危命令（`rm -rf` / `dd` / `mkfs` / `git reset --hard` / `rd /s` 等）强制单次 `user-once` 人工确认且不可持久化绕过 |
| **Full Access 完全访问** | `yolo` | 无审批全读写 | 无审批全放行 | 仅建议在隔离 Docker 靶场或专用攻防主机中开启（保留显式拒绝规则与切换二次确认） |

- **3 档沙箱边界预设**：`只读沙箱 (Read-Only)` / `工作区围栏 (Workspace-Write)` / `完全访问 (Full-Access / 靶场模式)`，支持新会话自动继承默认值（[`useDraftConfigControl.ts`](./packages/ui/src/v4/composer/useDraftConfigControl.ts)）。
- **内核不可绕过护栏**：基于 `apps/zcode-cli` `guarded/command.ts` 危险命令匹配器、`HIGH_RISK_ROOT_COMMANDS` 持久化限制（禁止对 `sudo` / `chmod` / `bash -c` 等保存通配放行）与 `webfetch-egress-guard.ts` 默认内网回环 SSRF 拦截。

---

## 核心重构一览

### 彻底剔除 ZCode 云端账号与商业化体系

| 模块 | 改造结果 | 关键代码位置 |
| :--- | :--- | :--- |
| 启动登录守卫与欢迎页 | 启动直接进入本地自主工作台，无 OAuth 登录墙与 Welcome 拦截 | [Root.tsx](./packages/ui/src/Root.tsx) / [useProviderAvailabilityLoginEntryGuard.ts](./packages/ui/src/root/useProviderAvailabilityLoginEntryGuard.ts) |
| OAuth 恢复与云端权益轮询 | 停用 `zcode.z.ai` OAuth 静默恢复与 `useUsageEntitlement` 套餐轮询 | [useRootOAuthEffects.ts](./packages/ui/src/root/useRootOAuthEffects.ts) / [useUsageEntitlement.ts](./packages/ui/src/hooks/useUsageEntitlement.ts) |
| 商业化弹窗与营销横幅 | 移除营销触达、侧栏底部领 Token 横幅与 Coding Plan 额度提醒 | [MarketingTouchProvider.tsx](./packages/ui/src/components/marketing-touch/MarketingTouchProvider.tsx) / [useV4SessionQuotaBanner.ts](./packages/ui/src/v4/useV4SessionQuotaBanner.ts) |
| 插件市场无区域锁定 | 移除 `PluginStorePage` 对 ZCode OAuth 登录区域的隐式过滤，全部开源插件稳定可见 | [PluginStorePage.tsx](./packages/ui/src/settings/PluginStorePage.tsx) |
| 远端监控脱敏 | 禁用阿里云 ARMS 远端 RUM 上报，全部遥测留存本地 SQLite | [appARMSBootstrap.ts](./packages/desktop/src/main/appARMSBootstrap.ts) |

### DSH 风格对话遥测与 Obsidian-Prism 数据大屏

- **全链路真实遥测管道**：
  - 协议契约：在 [rows.ts](./packages/shared/src/zcode-protocol-v4/rows.ts) 新增 `TurnMetrics` Schema 并挂载至 `TurnHeaderRow.turnMetrics`；在 [usage-stats.ts](./packages/shared/src/usage-stats.ts) 扩展 `avgTokensPerSecond`、每模型 `cacheHitRate / avgTimeToFirstTokenMs / avgTokensPerSecond`、`dailyTelemetry` 与 `hourlyActivity`。
  - 实时流式采集与冷加载回填：[product-projection.ts](./apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/product-projection.ts) 精确记录 `TTFT`、`decodeDurationMs`、`tok/s` 与缓存命中率；[transcript-hydration.ts](./apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/transcript-hydration.ts) 从 SQLite 持久化消息恢复历史轮次指标；[usage.ts](./apps/zcode-cli/packages/adapters/src/storage/session-store/repositories/usage.ts) 直接在现有 SQLite 表上聚合全局统计（**零 Schema 破坏性变更**）。
  - 四个受管 UI 架构模块（`architecture:check` 0 违规）：
    - `zkali-brand`（[packages/ui/src/zkali-brand/CONTRACT.md](./packages/ui/src/zkali-brand/CONTRACT.md)）：自适应极简线条 `< Z >` 品牌标识与双主题母版图标。
    - `permissions-sandbox`（[packages/ui/src/settings/permissions-sandbox/CONTRACT.md](./packages/ui/src/settings/permissions-sandbox/CONTRACT.md)）：5 级权限策略模型与设置中心面板。
    - `zkali-dsh-telemetry`（[packages/ui/src/v4/telemetry/zkali-dsh/CONTRACT.md](./packages/ui/src/v4/telemetry/zkali-dsh/CONTRACT.md)）：`TurnTelemetryFooter`、`ComposerTelemetryDock`、`SessionStatsDialog` 与诚实格式化库。
    - `obsidian-prism-dashboard`（[packages/ui/src/settings/usage-stats/prism/CONTRACT.md](./packages/ui/src/settings/usage-stats/prism/CONTRACT.md)）：`ObsidianPrismHero`、`DailyVelocityCacheChart`、`HourlyPulseCard`、`ModelThroughputMatrix`、`SecurityToolArsenalCard`。

### 界面与视觉重构

- 完整设计令牌、明暗自适应色阶与交互规范已通过 `@google/design.md` 校验（0 Error）：[docs/zkalicode/DESIGN.md](./docs/zkalicode/DESIGN.md)
- 自适应主题架构：[`useTheme.ts`](./packages/ui/src/useTheme.ts)（默认 `system` + 响应式 `resolvedTheme`）× [`desktopMainIpcPlatform.ts`](./packages/desktop/src/main/desktopMainIpcPlatform.ts)（Windows 11 `nativeTheme` 标题栏自动同步）× [`ZkaliWallpaperLayer.tsx`](./packages/ui/src/zkali-wallpaper/ZkaliWallpaperLayer.tsx)（明暗自适应壁纸遮罩）。
- 品牌视觉资产：[`logo-mark.svg`](./packages/ui/src/assets/zkalicode/logo-mark.svg)、[`logo-dark.jpg`](./packages/ui/src/assets/zkalicode/logo-dark.jpg)、[`logo-light.jpg`](./packages/ui/src/assets/zkalicode/logo-light.jpg)、[`prism-dark.jpg`](./packages/ui/src/assets/zkalicode/prism-dark.jpg)、[`prism-light.jpg`](./packages/ui/src/assets/zkalicode/prism-light.jpg)。

---

## 核心架构与开源能力完整保留

ZkaliCode 仅对 UI 视觉与商业化外壳进行自主改造，**100% 完整保留 ZCode v4 开源底座与 Zkali 网安作战体系**：

- **全部 ZCode v4 开源扩展与设置能力**：MCP 服务器管理、插件系统与无地区限制插件市场、技能（Skills）、自定义子代理、斜杠命令、生命周期 Hooks、定时任务（Automations）、本地→远程设备配置同步与迁移向导（`dataSync`）、SSH/WSL/Docker 远程工作区、内嵌浏览器与电脑控制（Computer Use）、长期记忆（Memory）与个性化指令（`AGENTS.md`）。
- **12 支网安专精智能体**（`apps/zcode-cli/packages/zkali-plugin/plugin-source/agents/`）：`zkali-recon`、`zkali-web`、`zkali-pwn`、`zkali-reverse`、`zkali-mobile`、`zkali-cloud`、`zkali-ctf`、`zkali-audit`、`zkali-red`、`zkali-blue`、`zkali-proxy`、`zkali-report`。
- **10 件零外部依赖 MCP 工具（`zkali-toolbox` v2.0.0）**：`zkali_detect`、`zkali_recon_net`、`zkali_http`、`zkali_crypto`、`zkali_payload`、`zkali_binary_inspect`、`zkali_secret_scan`、`zkali_journal`、`zkali_warroom_open`、`zkali_warroom_snapshot`，配套 War Room 实时图谱插件（`ui://zkali/warroom.html`）。
- **14 项网安专精技能 & 12 条作战命令** + **Universal Kernel v31** + **Allin Gateway（`:17332`）** + **OpenCodeZen 免费池（`:17331`）**。

---

## 快速开发与验证

### 环境要求

- Node.js `>= 22`（推荐 `24.x`）
- `pnpm 10.x`

### 安装与启动

```bash
# 1. 克隆仓库并安装依赖
git clone https://github.com/HaizhuAI/ZkaliCode.git
cd ZkaliCode
pnpm install

# 2. 构建共享协议与 CLI 引擎
pnpm exec tsc -b packages/shared --force
pnpm --filter "@zcode/bootstrap..." build

# 3. 启动桌面端开发模式（直达本地自主工作台）
pnpm run dev:desktop

# 或启动 Web 端开发模式
pnpm run dev:web
```

### 质量校验与单元测试

```bash
# 代码规范与边界检查
pnpm run lint

# TypeScript 类型检查（shared + ui + desktop main）
pnpm exec tsc -b packages/shared packages/ui packages/desktop/tsconfig.main.json --pretty false

# SQLite Schema 兼容性契约检查
pnpm run db:schema:check

# 架构受管模块与治理校验
pnpm run architecture:check -- --changed

# Zkali 网安 MCP 武器库 + DSH 遥测 & 5 级沙箱权限单元测试
node --import tsx --test apps/zcode-cli/packages/zkali-plugin/test/zkali-v2.test.mjs apps/zcode-cli/packages/zkali-plugin/test/zkalicode-telemetry.test.mjs

# DESIGN.md 规范静态检查
npx -y -p "@google/design.md" designmd lint docs/zkalicode/DESIGN.md
```

---

## 安全与合规声明

ZkaliCode 面向授权渗透测试、安全研发、蓝队应急响应与 CTF 竞赛训练设计。请在明确获得书面授权的目标环境内使用全部安全探测与验证工具，严格遵守所在司法辖区法律法规。
