<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./packages/ui/src/assets/zkalicode/logo-dark.jpg" />
  <source media="(prefers-color-scheme: light)" srcset="./packages/ui/src/assets/zkalicode/logo-light.jpg" />
  <img src="./packages/ui/src/assets/zkalicode/logo-dark.jpg" alt="ZkaliCode" width="92" height="92" style="border-radius: 20px;" />
</picture>

# ZkaliCode

**企业级网络安全多智能体桌面工作台**

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![Releases](https://img.shields.io/badge/Releases-Win%20%7C%20macOS%20%7C%20Linux-10A37F?style=flat-square)](https://github.com/HaizhuAI/ZkaliCode/releases)
[![Permissions](https://img.shields.io/badge/Security-5%20%E7%BA%A7%E6%9D%83%E9%99%90%E4%B8%8E%E6%B2%99%E7%AE%B1-F59E0B?style=flat-square)](#5-级执行权限与沙箱治理体系)
[![Theme](https://img.shields.io/badge/Theme-%E6%B5%85%E8%89%B2%20%7C%20%E6%B7%B1%E8%89%B2%20%7C%20%E8%B7%9F%E9%9A%8F%E7%B3%BB%E7%BB%9F-38BDF8?style=flat-square)](#界面概览)
[![Agents](https://img.shields.io/badge/Agents-12%20%E4%B8%93%E5%AE%B6%E4%BB%A3%E7%90%86%20%2B%2010%20MCP%20%E5%B7%A5%E5%85%B7-818CF8?style=flat-square)](#安全智能体架构)
[![QQ Group](https://img.shields.io/badge/QQ%E4%BA%A4%E6%B5%81%E7%BE%A4-1103140884-12B7F5?style=flat-square)](#社区交流)
[![License](https://img.shields.io/badge/License-Apache%202.0-212121?style=flat-square)](#安全与合规声明)

</div>

---

## 项目简介

**ZkaliCode** 是一款面向企业网络安全团队、渗透测试工程师、安全研发与应急响应人员打造的本地优先多智能体桌面工作台与 CLI 平台。

面向高信任度与离线可控部署场景，ZkaliCode 启动即进入自主多智能体作战环境，无需外部云端账号绑定，将克制沉稳的跨平台桌面交互、细粒度权限与沙箱治理、实时对话性能遥测与原生安全工具链融为一体：

- **输入框底部三胶囊交互与渐进式思考动效**：对齐 Codex / Claude Code 的底部控制栏设计，悬浮胶囊输入框底行一站式集成 **5 级权限胶囊**、**内置与自定义模型/供应商胶囊**（支持 Allin 聚合网关、Ollama 及自定义 OpenAI/Anthropic 端点，内置实时搜索与一键管理自定义模型）以及独立 **渐进思考档位胶囊**（`Ctrl+T`），从 `关闭` → `低` → `中` → `高` → `极高 / Max` 逐级递进点亮 4 段能量柱、色谱渐变、流光扫射速度与星尘粒子密度。
- **5 级执行权限与沙箱治理体系**：独立正交 `Plan` 只读规划开关搭配 4 级递进权限（`Safe` / `Auto` / `Turbo` / `Full Access`）、3 档工作区沙箱预设、不可绕过的高危命令确认护栏与内置 SSRF 出站拦截。
- **12 支安全专家代理与 10 件零依赖 MCP 安全工具**：支持多代理协同编排，覆盖资产测绘、Web/API 攻防、二进制利用、逆向工程、移动安全、云原生与 K8s 审计、源码漏洞挖掘、红蓝对抗、流量分析与结构化报告生成。
- **单轮实时性能遥测与本地分析大屏**：精确展示每轮解码速率（`tok/s`）、首字延迟（`TTFT`）、诚实 Prompt 缓存命中率、四阶段耗时分布条（`TTFT / Decode / Tool / Other`）、流体上下文水位计及纯本地 SQLite 驱动的光学分析大屏。
- **完整插件与远程扩展生态**：原生支持 MCP 服务器、插件市场、自定义技能（Skills）、子代理编排、斜杠命令、生命周期 Hooks、定时任务、长期记忆、内嵌浏览器与电脑操控、SSH/WSL/Docker 远程工作区、本地→远程配置同步迁移以及多源模型聚合路由（Allin Gateway、Ollama 及任意 OpenAI / Anthropic 协议接口）。
- **沉浸式毛玻璃主题工坊与 60fps 动态壁纸引擎**：支持 **实体画框侧栏** 与 **全窗毛玻璃穿透侧栏** 双形态，内置 6 套精选沉浸式主题预设（`云巅沉浸` / `极光暗夜` / `雨夜霓虹` / `晴空微光` / `星云棱镜` / `经典石墨`）、自定义主强调色 / 表面色调 / 圆角曲率与 JSON 配置导入导出；内置 **6 款 60fps 实时动态壁纸** + **8 款静态艺术画布**，并支持本地图片（`PNG/JPG/WebP/GIF/AVIF`）及循环视频（`MP4/WebM`，最大 50MB）持久化导入，提供玻璃不透明度（`20%–95%`）、毛玻璃模糊半径（`0–32px`）、柔和遮罩、背景虚化与动效速率实时调节。
- **浅色 / 深色 / 跟随系统自适应桌面体验**：提供 Windows、macOS、Linux 原生安装包，支持操作系统外观实时同步、双主题 WCAG AA/AAA 语义色阶与全尺寸极简几何品牌标识。

### 独立数据目录与 WorkBuddy

从 4.0.5 开始，ZkaliCode 将个人配置、会话和网关数据保存在 `~/.zkalicode`，不自动导入原版 ZCode 的账号或数据。项目内的 `.zcode` 配置继续兼容。WorkBuddy 使用腾讯官方 SDK，根据授权账号同步可用模型，详见[接入说明](./docs/zkali/workbuddy.md)。

---

## 桌面端安装包下载（Windows / macOS / Linux）

全平台原生桌面产物由 [GitHub Actions](./.github/workflows/release-desktop.yml) 自动构建并附带 SHA-256 校验摘要，统一发布至 **[GitHub Releases](https://github.com/HaizhuAI/ZkaliCode/releases)**：

| 操作系统 | 架构 | 产物格式 |
| :--- | :--- | :--- |
| **Windows** | `x64` | NSIS 安装程序（`.exe`） |
| **macOS** | Apple Silicon (`arm64`) / Intel (`x64`) | 磁盘镜像（`.dmg`）与压缩包（`.zip`） |
| **Linux** | `x64` | `AppImage`、Debian/Ubuntu（`.deb`）、RHEL/Fedora（`.rpm`）、Arch（`.pkg.tar.zst`） |

---

## 界面概览

### 1. 明暗自适应桌面工作台与底部统一三胶囊交互

> 原生 Windows / macOS / Linux 桌面客户端采用同心双层圆角胶囊输入框（外层 `26px` / 内层 `22px`、`21px` 光学留白）、4 项网络安全快捷起始芯片、底部一站式 **5 级执行权限胶囊** / **模型与自定义供应商胶囊** / **独立渐进思考档位胶囊**，侧栏底栏支持浅色 / 深色 / 跟随系统一键切换。

![ZkaliCode 桌面工作台深色模式](./docs/images/zkalicode-desktop-home-dark.png)

![ZkaliCode 桌面工作台浅色模式](./docs/images/zkalicode-desktop-home-light.png)

> 会话进行中，每轮回复下方实时呈现 `tok/s`、`TTFT`、诚实缓存命中率与可点击的 Token 详情胶囊，输入框正下方常驻三段遥测停靠条。

![ZkaliCode 深色会话与遥测](./docs/images/zkalicode-chat-dark.png)

![ZkaliCode 浅色会话与遥测](./docs/images/zkalicode-chat-light.png)

### 2. 沉浸式毛玻璃主题、60fps 动态壁纸与自定义导入

> 采用「实体磨砂侧栏 + 居中圆角动态视口 + 熏黑/透白毛玻璃悬浮输入框（实时 `backdrop-filter` 光学折射）」沉浸式架构，亦支持一键切换全窗毛玻璃穿透模式。内置 **6 款 60fps 实时动态沉浸壁纸**（云巅清风、极夜流光、雨夜霓虹、雪境晨曦、深海幽光、星云棱镜）、**8 款静态艺术壁纸** 与本地图片 / `MP4` / `WebM` 动态壁纸持久化导入，支持玻璃透明度、毛玻璃模糊度、径向柔和遮罩、背景虚化、动效速率与自定义主题 JSON 实时调校。

![ZkaliCode 云巅沉浸实体画框与熏黑毛玻璃](./docs/images/zkalicode-immersive-cinema.png)

![ZkaliCode 极光暗夜全窗毛玻璃穿透侧栏](./docs/images/zkalicode-immersive-aurora.png)

![ZkaliCode 晴空微光浅色动态壁纸](./docs/images/zkalicode-immersive-light.png)

![ZkaliCode 沉浸式主题工坊与动态壁纸库](./docs/images/zkalicode-theme-studio.png)

### 3. 底部模型/自定义供应商切换与渐进式思考档位控制

> 点击底部模型胶囊（`Ctrl+M`）可直接切换 Allin 聚合网关、Anthropic、OpenAI/Codex、Ollama 等内置与自定义供应商，支持模型搜索、一键直达自定义模型配置以及拖动 **渐进式光学思考滑杆**；右侧独立思考胶囊（`Ctrl+T`）支持在 `关闭 → 低 → 中 → 高 → 极高 / Max` 间流畅切档，色阶、4 段晶柱能量计、流光扫射与星尘流速随思考强度自然递进。

![ZkaliCode 底部模型选择与渐进思考档位控制](./docs/images/zkalicode-model-effort-menu.png)

### 4. 5 级执行权限与沙箱选择器及设置中心

> 通过输入框权限胶囊或快捷键 `Ctrl+Shift+M`，可在会话中即时切换 `Plan` 只读规划与 `Safe` / `Auto` / `Turbo` / `Full Access` 执行模式。

![ZkaliCode 权限选择器](./docs/images/zkalicode-permission-menu.png)

> **设置 → 权限与沙箱** 集中管理新会话默认执行权限、3 档沙箱边界预设、并发交互策略（队列等待 / 即时引导）与引擎底层安全护栏；左侧完整提供 MCP、插件与插件市场、技能、子代理、命令、Hooks、远程设备、数据同步与统计大屏等全部配置入口。

![ZkaliCode 权限与沙箱设置](./docs/images/zkalicode-permissions-settings.png)

### 5. 单轮遥测详情与会话逐轮统计分析

<details open>
<summary><strong>单轮遥测展开卡（四阶段耗时分布条 + 精确未缓存输入 / 缓存读取 / 推理 Token 拆分）</strong></summary>

![ZkaliCode 单轮遥测详情](./docs/images/zkalicode-telemetry-popover.png)

</details>

> 逐轮统计弹窗按平方根比例直观对比各轮阶段耗时，支持单轮输入与累计总量视图切换、低缓存命中预警（`<50%`）及全会话汇总统计。

![ZkaliCode 会话逐轮遥测分析](./docs/images/zkalicode-stats-modal.png)

### 6. 本地 Token 与网安作战数据大屏（明暗双主题）

> 基于本地持久化 SQLite 与零第三方图表依赖的内联 SVG 构建：动态浅水缓存玻璃容器、2×2 核心指标卡、每日双轴 Token 吞吐与缓存命中率趋势图、52 周热力图、24 小时作战节律脉冲、模型吞吐矩阵与 MCP 工具执行遥测。

![ZkaliCode 数据大屏深色模式](./docs/images/zkalicode-token-dashboard.png)

![ZkaliCode 数据大屏矩阵分析](./docs/images/zkalicode-dashboard-matrix.png)

![ZkaliCode 数据大屏浅色模式](./docs/images/zkalicode-dashboard-light.png)

---

## 5 级执行权限与沙箱治理体系

每个权限等级均由底层执行引擎真实强制生效：

| 权限等级 | 运行模式 | 文件读写策略 | 终端与工具策略 | 护栏机制与适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **Plan 只读规划** | `planEnabled = true`（正交叠加） | 严格只读 | 仅只读探测 | 拦截一切状态修改，适合架构评审与生产环境只读审计 |
| **Safe 安全审批** | `build` | 每次变更逐次确认 | 每次命令逐次确认 | 全量人工审批，适合高敏感代码库与合规审计 |
| **Auto 自动编辑** | `edit` | 工作区内自动写入 | 终端与外部操作需审批 | 高效代码修复与补丁生成，同时严控 Shell 与网络副作用 |
| **Turbo 智能护栏（推荐）** | `guarded` | 工作区内自动写入 | 常规命令自动执行 | 命中高危破坏性命令（`rm -rf`、`dd`、`mkfs`、`git reset --hard`、`rd /s` 等）强制单次 `user-once` 人工确认且不可持久化绕过 |
| **Full Access 完全访问** | `yolo` | 免确认读写 | 免确认执行 | 仅建议在隔离靶场容器或专用测试主机启用 |

- **3 档沙箱边界预设**：`只读沙箱 (Read-Only)`、`工作区围栏 (Workspace-Write)` 与 `完全访问 (Full-Access / 靶场模式)`，新会话自动继承默认配置。
- **引擎底层安全护栏**：对递归删除、磁盘挂载、Git 破坏性变更、Windows 高危清理、高危根命令通配持久化（`sudo` / `chmod` / `chown` / `bash -c` / `powershell -c`）以及未授权 `WebFetch` 内网回环/RFC1918 SSRF 访问实施底层拦截。

---

## 安全智能体架构

- **12 支安全专家子代理**（`apps/zcode-cli/packages/zkali-plugin/plugin-source/agents/`）：`zkali-recon`、`zkali-web`、`zkali-pwn`、`zkali-reverse`、`zkali-mobile`、`zkali-cloud`、`zkali-ctf`、`zkali-audit`、`zkali-red`、`zkali-blue`、`zkali-proxy`、`zkali-report`。
- **10 件零依赖 MCP 安全工具（`zkali-toolbox`）**：`zkali_detect`、`zkali_recon_net`、`zkali_http`、`zkali_crypto`、`zkali_payload`、`zkali_binary_inspect`、`zkali_secret_scan`、`zkali_journal`、`zkali_warroom_open`、`zkali_warroom_snapshot`，配套可视化战情室拓扑面板（`ui://zkali/warroom.html`）。
- **14 项安全专精技能 & 12 条作战斜杠命令** + **Universal Kernel v31** 上下文压缩引擎。
- **多源自主模型路由**：内置 **Allin 聚合网关**（`:17332`）、Ollama 本地模型及任意 OpenAI / Anthropic 兼容端点。
- **设计系统规范**：通过 `@google/design.md` 静态校验的完整设计令牌文档（[docs/zkalicode/DESIGN.md](./docs/zkalicode/DESIGN.md)）。

---

## 本地开发与源码构建

### 环境要求

- Node.js `>= 24.0.0`
- `pnpm 10.x`
- 本地打包原生桌面安装包所需编译工具链：
  - **Windows**：Visual Studio 2022 C++ Build Tools + CMake
  - **macOS**：Xcode Command Line Tools（`swiftc`、`hdiutil`）
  - **Linux**：`rpm`、`zstd`、`libarchive-tools`（`bsdtar`）、`squashfs-tools`

### 启动开发环境

```bash
git clone https://github.com/HaizhuAI/ZkaliCode.git
cd ZkaliCode
pnpm install

# 编译共享协议与核心 CLI 引擎
pnpm exec tsc -b packages/shared --force
pnpm --filter "@zcode/bootstrap..." build

# 启动桌面端开发模式
pnpm run dev:desktop

# 或启动 Web 端开发模式
pnpm run dev:web
```

### 构建跨平台桌面安装包

```bash
# Windows（x64 NSIS .exe）
ZCODE_ENV=production pnpm run bundle:desktop -- --os win --arch x64

# macOS（Apple Silicon arm64 / Intel x64 .dmg + .zip）
ZCODE_ENV=production pnpm run bundle:desktop -- --os mac --arch arm64
ZCODE_ENV=production pnpm run bundle:desktop -- --os mac --arch x64

# Linux（x64 .AppImage / .deb / .rpm / .pkg.tar.zst）
ZCODE_ENV=production pnpm run bundle:desktop -- --os linux --arch x64
```

### 质量校验与单元测试

```bash
# 代码规范与依赖边界检查
pnpm run lint

# TypeScript 类型检查（shared + ui + desktop main）
pnpm exec tsc -b packages/shared packages/ui packages/desktop/tsconfig.main.json --pretty false

# SQLite Schema 兼容性与架构治理检查
pnpm run db:schema:check
pnpm run architecture:check -- --changed

# 安全 MCP 工具链、遥测格式化与 5 级沙箱权限策略单元测试
node --import tsx --test apps/zcode-cli/packages/zkali-plugin/test/zkali-v2.test.mjs apps/zcode-cli/packages/zkali-plugin/test/zkalicode-telemetry.test.mjs

# DESIGN.md 规范校验
npx -y -p "@google/design.md" designmd lint docs/zkalicode/DESIGN.md
```

---

## 社区交流

欢迎加入技术交流群，共同探讨 ZkaliCode 使用、模型配置、安全工具链扩展与功能建议：

- **QQ交流群:1103140884**（HaizhuAI讨论群）

<p align="left">
  <img src="./docs/images/qq-group-qr.jpg" alt="QQ交流群:1103140884 二维码" width="260" style="border-radius: 12px;" />
</p>

---

## 安全与合规声明

ZkaliCode 面向授权渗透测试、应用安全审计、蓝队应急响应与 CTF 安全研究设计。请严格在获得明确书面授权的目标范围内使用所有主动扫描与验证能力，遵守所在国家与地区的法律法规及企业安全合规制度。本项目基于 [Apache-2.0](./package.json) 协议开源。
