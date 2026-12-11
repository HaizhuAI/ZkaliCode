<div align="center">

<img src="./packages/ui/src/assets/zkalicode/emblem.jpg" alt="ZkaliCode Emblem" width="96" height="96" style="border-radius: 20px;" />

# ZkaliCode

**面向网络安全团队的自主多智能体桌面工作台**

*完整保留 ZCode v4 全系 Agent 引擎与 12 支网安专精智能体 · ChatGPT Windows 最新桌面美学重构 · 剔除 ZCode 账号与商业化体系 · DSH 级对话遥测 · Obsidian-Prism 光学 Token 数据大屏*

[![Architecture](https://img.shields.io/badge/Engine-ZCode%20v4%20Agent-10A37F?style=flat-square)](#核心架构与能力保留)
[![UI Theme](https://img.shields.io/badge/UI-ChatGPT%20Win%20Fluent-212121?style=flat-square)](#界面与视觉重构)
[![Telemetry](https://img.shields.io/badge/Telemetry-DSH%20%2B%20Obsidian%20Prism-38BDF8?style=flat-square)](#dsh-风格对话遥测与-obsidian-prism-数据大屏)
[![Autonomous](https://img.shields.io/badge/Auth-100%25%20Local%20Autonomous-818CF8?style=flat-square)](#彻底剔除-zcode-账号与商业化体系)
[![MCP](https://img.shields.io/badge/MCP-zkali--toolbox%20v2%20(10%20Tools)-F59E0B?style=flat-square)](#12-支网安专精智能体与-10-件零依赖-mcp-武器库)

</div>

---

## 项目定位

**ZkaliCode** 是由 [HaizhuAI/Zkali](https://github.com/HaizhuAI/Zkali) 演进而来的全新独立开源仓库。在 **100% 保留 ZCode v4 全系 Agent 调度内核、12 支网安专精智能体、14 项网安技能、12 条作战斜杠命令、`zkali-toolbox` v2（10 件纯 Node 零依赖 MCP 工具）、War Room 战情室 UI 插件、Allin 多源聚合网关与 OpenCodeZen 免费池** 的基础上，完成了四项深度工程重构：

1. **彻底去除 ZCode 云端账号体系与商业化干扰**：移除启动登录墙、OAuth 自动轮询、Coding Plan / Start Plan 额度横幅、云端营销弹窗、云端同步/分享与远端 ARMS 埋点；启动即直达本地自主作战工作台，自由接入 Allin Gateway、OpenCodeZen 免费池、Ollama 本地模型或任意 OpenAI / Anthropic 协议接口。
2. **ChatGPT 最新版 Windows 客户端视觉重构**：全套重构明暗双主题色阶（Obsidian Graphite 暗色 `#212121 / #171717 / #2F2F2F` 与 Daylight Crystal 亮色 `#FFFFFF / #F9F9F9 / #F4F4F4`）、极简单行顶栏、`26px` 悬浮圆角胶囊输入框与本地身份底栏，并沉淀经 `@google/design.md` 校验的 [DESIGN.md](./docs/zkalicode/DESIGN.md) 设计规范与 NanoBanana 3 原创品牌视觉资产。
3. **DSH（DeepSeek Harness）风格实时对话遥测**：从 SQLite 会话存储、CLI Protocol v4 `TurnHeaderRow.turnMetrics` 到渲染层全链路打通，在每条回复下方与悬浮输入框正下方常驻展示 **解码速率（`tok/s`）**、**首字延迟（`TTFT`）**、**诚实 Prompt 缓存命中率（绝不将非 100% 命中虚报为 `100%`）**、四段耗时分布条（`TTFT / Decode / Tool / Other`）、**流体玻璃瓶上下文水位计** 与 **逐轮统计弹窗（DSH Statistics）**。
4. **Obsidian-Prism 风格 Token 与网安作战数据大屏**：借鉴 [RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism) 光学暗玻璃与浅水流体美学，基于纯本地 SQLite 与零第三方图表依赖的内联 SVG，构建含动态浅水缓存玻璃瓶、双轴 Token 吞吐/缓存命中率曲线、52 周热力图、24h 作战节律脉冲、模型 `tok/s` 吞吐矩阵与网安 MCP 工具遥测的数据大屏。

---

## 界面展示（实机渲染截图）

### 1. ChatGPT Windows 极简暗色工作台 + DSH 对话遥测

> 每轮助手回复下方实时呈现 `tok/s`、`TTFT`、诚实 `缓存命中率` 与可点击的 `用量 XX.XK tok` 胶囊；悬浮圆角胶囊输入框正下方常驻 **DSH 三段遥测停靠条**（`轮/步 · tok/s`、`Token 总量 · 缓存命中 %`、动态流体上下文玻璃瓶与 `数据大屏` 一键直达）。

![ZkaliCode ChatGPT Windows Dark Workspace](./docs/images/zkalicode-chat-dark.png)

### 2. DSH 单轮遥测展开卡 & 会话逐轮统计分析（DSH Statistics）

<details open>
<summary><strong>点击查看单轮详情浮层（四段耗时分布条 + 精确 Input / Cache Read / Cache Write / Reasoning 拆分）</strong></summary>

![ZkaliCode DSH Turn Telemetry Popover](./docs/images/zkalicode-telemetry-popover.png)

</details>

> 点击输入框底部停靠条中的「逐轮统计详情」，弹出 DSH 同款逐轮统计表：支持「单轮输入 / 累计总量」切换、平方根缩放的四段阶段耗时条、`<50%` 缓存命中告警色标与全会话汇总行。

![ZkaliCode DSH Session Turn-by-Turn Statistics](./docs/images/zkalicode-stats-modal.png)

### 3. Obsidian-Prism 风格 Token 与网安作战数据大屏

> 顶部融合 NanoBanana 3 棱镜光学视觉资产、动态浅水缓存玻璃瓶（实时反映 Prompt 缓存复用率与已节省 Token）与 2×2 核心遥测 KPI；中段采用零依赖双轴 SVG 堆叠柱与平滑发光曲线同时观测每日吞吐与缓存效率。

![ZkaliCode Obsidian-Prism Token Dashboard Top](./docs/images/zkalicode-token-dashboard.png)

> 下半区整合 52 周活跃热力图、24 小时作战节律脉冲、模型与聚合路由吞吐矩阵（精确对比 `tok/s` / `TTFT` / `缓存命中率`），以及自动识别 `zkali_*` 专精武器的网安 MCP 工具链调用遥测。

![ZkaliCode Obsidian-Prism Dashboard Matrix](./docs/images/zkalicode-dashboard-matrix.png)

### 4. Daylight Crystal 亮色主题双视图一致性

| ChatGPT Windows 亮色主工作台 | Daylight Crystal 亮色数据大屏 |
| :---: | :---: |
| ![ZkaliCode Chat Light](./docs/images/zkalicode-chat-light.png) | ![ZkaliCode Dashboard Light](./docs/images/zkalicode-dashboard-light.png) |

---

## 核心重构一览

### 彻底剔除 ZCode 账号与商业化体系

| 模块 | 改造结果 | 关键代码位置 |
| :--- | :--- | :--- |
| 启动登录守卫与欢迎页 | 启动直接进入本地自主工作台，无 OAuth 登录墙与 Welcome 拦截 | [Root.tsx](./packages/ui/src/Root.tsx) / [useProviderAvailabilityLoginEntryGuard.ts](./packages/ui/src/root/useProviderAvailabilityLoginEntryGuard.ts) |
| OAuth 恢复与云端权益轮询 | 停用 `zcode.z.ai` OAuth 静默恢复与 `useUsageEntitlement` 套餐轮询 | [useRootOAuthEffects.ts](./packages/ui/src/root/useRootOAuthEffects.ts) / [useUsageEntitlement.ts](./packages/ui/src/hooks/useUsageEntitlement.ts) |
| 商业化弹窗与营销横幅 | 移除营销触达、侧栏底部领 Token 横幅与 Coding Plan 额度提醒 | [MarketingTouchProvider.tsx](./packages/ui/src/components/marketing-touch/MarketingTouchProvider.tsx) / [useV4SessionQuotaBanner.ts](./packages/ui/src/v4/useV4SessionQuotaBanner.ts) |
| 侧栏底栏与设置页收敛 | 重构为「ZkaliCode · 自主网安工作台 · Local」身份卡；移除云同步与分享 | [WorkspaceSidebarFooter.tsx](./packages/ui/src/WorkspaceSidebarFooter.tsx) / [settingsPageConfig.ts](./packages/ui/src/settings/settingsPageConfig.ts) |
| 远端监控脱敏 | 禁用阿里云 ARMS 远端 RUM 上报，全部遥测留存本地 SQLite | [appARMSBootstrap.ts](./packages/desktop/src/main/appARMSBootstrap.ts) |

### DSH 风格对话遥测与 Obsidian-Prism 数据大屏

- **全链路真实遥测管道**：
  - 协议契约：在 [rows.ts](./packages/shared/src/zcode-protocol-v4/rows.ts) 新增 `TurnMetrics` Schema 并挂载至 `TurnHeaderRow.turnMetrics`；在 [usage-stats.ts](./packages/shared/src/usage-stats.ts) 扩展 `avgTokensPerSecond`、每模型 `cacheHitRate / avgTimeToFirstTokenMs / avgTokensPerSecond`、`dailyTelemetry` 与 `hourlyActivity`。
  - 实时流式采集与冷加载回填：[product-projection.ts](./apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/product-projection.ts) 在首字流式帧精确记录 `TTFT`、`decodeDurationMs`、`tok/s` 与缓存命中率；[transcript-hydration.ts](./apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/transcript-hydration.ts) 从 SQLite 持久化消息恢复历史轮次指标；[usage.ts](./apps/zcode-cli/packages/adapters/src/storage/session-store/repositories/usage.ts) 直接在现有 SQLite 表上聚合全局统计（**零 Schema 破坏性变更**）。
  - 受管 UI 模块：
    - `zkali-dsh-telemetry`（[packages/ui/src/v4/telemetry/zkali-dsh/](./packages/ui/src/v4/telemetry/zkali-dsh/CONTRACT.md)）：`TurnTelemetryFooter`、`ComposerTelemetryDock`、`SessionStatsDialog` 与诚实格式化库 `dshFormatters.ts`（带 6 项单元测试）。
    - `obsidian-prism-dashboard`（[packages/ui/src/settings/usage-stats/prism/](./packages/ui/src/settings/usage-stats/prism/CONTRACT.md)）：`ObsidianPrismHero`、`DailyVelocityCacheChart`、`HourlyPulseCard`、`ModelThroughputMatrix`、`SecurityToolArsenalCard`。

### 界面与视觉重构

- 完整设计令牌与交互规范已落盘并通过 `@google/design.md` 校验（0 Error）：[docs/zkalicode/DESIGN.md](./docs/zkalicode/DESIGN.md)
- 内置 3 张由 **NanoBanana 3** 生成的专属视觉资产（[emblem.jpg](./packages/ui/src/assets/zkalicode/emblem.jpg)、[prism-dark.jpg](./packages/ui/src/assets/zkalicode/prism-dark.jpg)、[prism-light.jpg](./packages/ui/src/assets/zkalicode/prism-light.jpg)），并同步注册至 ZkaliCode 内置壁纸库（[wallpapers.ts](./packages/ui/src/zkali-wallpaper/wallpapers.ts)）。

---

## 核心架构与能力保留

ZkaliCode 完整保留了原 Zkali / ZCode v4 的全部网络安全自主作战底座：

### 12 支网安专精智能体与 10 件零依赖 MCP 武器库

- **12 支网安子代理**（`apps/zcode-cli/packages/zkali-plugin/plugin-source/agents/`）：`zkali-recon`（侦察测绘）、`zkali-web`（Web 攻防）、`zkali-pwn`（二进制利用）、`zkali-reverse`（逆向分析）、`zkali-mobile`（移动安全）、`zkali-cloud`（云原生与 K8s 安全）、`zkali-ctf`（CTF 自动化解题）、`zkali-audit`（源码审计）、`zkali-red`（红队链路编排）、`zkali-blue`（蓝队响应与规则生成）、`zkali-proxy`（流量与代理分析）、`zkali-report`（渗透报告与复盘）。
- **10 件零外部依赖 MCP 工具（`zkali-toolbox` v2.0.0）**：`zkali_detect`、`zkali_recon_net`、`zkali_http`、`zkali_crypto`、`zkali_payload`、`zkali_binary_inspect`、`zkali_secret_scan`、`zkali_journal`、`zkali_warroom_open`、`zkali_warroom_snapshot`，配合作战室实时图谱插件（`ui://zkali/warroom.html`）。
- **14 项网安专精技能 & 12 条斜杠作战命令** + **Universal Kernel v31**（提示词去重与小上下文窗口自适应）。
- **多源自主模型路由**：内置 **Allin Gateway（`:17332`）**、**OpenCodeZen 免费池（`:17331`）** 与任意自定义 OpenAI / Anthropic / Ollama 供应商支持。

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

# TypeScript 类型检查（含 @zcode/ui）
pnpm exec tsc -b packages/shared packages/ui --pretty false

# SQLite Schema 兼容性契约检查
pnpm run db:schema:check

# 架构受管模块与治理校验
pnpm run test:architecture
pnpm run architecture:check -- --changed

# Zkali 网安 MCP 武器库 + DSH 遥测格式化单元测试
node --import tsx --test apps/zcode-cli/packages/zkali-plugin/test/zkali-v2.test.mjs
node --import tsx --test apps/zcode-cli/packages/zkali-plugin/test/zkalicode-telemetry.test.mjs

# DESIGN.md 规范静态检查
npx -y -p "@google/design.md" designmd lint docs/zkalicode/DESIGN.md
```

---

## 安全与合规声明

ZkaliCode 面向授权渗透测试、安全研发、蓝队应急响应与 CTF 竞赛训练设计。请在明确获得书面授权的目标环境内使用全部安全探测与验证工具，严格遵守所在司法辖区法律法规。
