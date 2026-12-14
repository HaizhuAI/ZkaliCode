<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./packages/ui/src/assets/zkalicode/logo-dark.jpg" />
  <source media="(prefers-color-scheme: light)" srcset="./packages/ui/src/assets/zkalicode/logo-light.jpg" />
  <img src="./packages/ui/src/assets/zkalicode/logo-dark.jpg" alt="ZkaliCode" width="92" height="92" style="border-radius: 20px;" />
</picture>

# ZkaliCode

**Enterprise Autonomous Cybersecurity Multi-Agent Desktop Workbench**

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![Releases](https://img.shields.io/badge/Releases-Win%20%7C%20macOS%20%7C%20Linux-10A37F?style=flat-square)](https://github.com/HaizhuAI/ZkaliCode/releases)
[![Permissions](https://img.shields.io/badge/Security-5--Tier%20Permissions%20%26%20Sandbox-F59E0B?style=flat-square)](#execution-permissions--sandbox-governance)
[![Theme](https://img.shields.io/badge/Theme-Light%20%7C%20Dark%20%7C%20System-38BDF8?style=flat-square)](#interface-overview)
[![Agents](https://img.shields.io/badge/Agents-12%20Specialists%20%2B%2010%20MCP%20Tools-818CF8?style=flat-square)](#security-agent-architecture)
[![QQ Group](https://img.shields.io/badge/QQ%20Group-1103140884-12B7F5?style=flat-square)](#community)
[![License](https://img.shields.io/badge/License-Apache%202.0-212121?style=flat-square)](#security--compliance)

</div>

---

## Overview

**ZkaliCode** is a local-first autonomous AI agent IDE and CLI engineered for enterprise cybersecurity teams, penetration testers, application security engineers, and incident responders.

Designed for high-trust, offline-capable environments, ZkaliCode boots directly into a unified multi-agent operations workbench with **zero mandatory cloud account dependencies**, pairing a calm adaptive desktop interface with fine-grained execution governance, real-time turn telemetry, and a native security toolset:

- **Bottom-Bar Model, Custom Provider & Progressive Thinking Effort Capsules**: Codex/Claude-aligned floating composer footer housing the 5-tier permission capsule, searchable built-in & custom model selector (Allin Gateway, Ollama, OpenAI/Anthropic APIs, with 1-click custom model management), and a standalone **Progressive Thinking Effort Capsule** (`Ctrl+T`) whose 4-bar crystal meter, chromatic gradient, specular sweep velocity, and starfield density escalate smoothly from `Off` → `Low` → `Medium` → `High` → `Extra High / Max`.
- **5-Tier Execution Permission & Sandbox Governance**: Orthogonal `Plan` (read-only analysis) combined with four progressive execution tiers (`Safe`, `Auto`, `Turbo`, `Full Access`), three workspace sandbox profiles, non-bypassable dangerous-command confirmation guardrails, and built-in SSRF egress protection.
- **12 Specialist Security Agents & 10 Zero-Dependency MCP Tools**: Coordinated multi-agent workflows covering reconnaissance, Web/API security, binary analysis, reverse engineering, mobile security, cloud/Kubernetes posture, source-code auditing, red/blue operations, traffic analysis, and structured reporting.
- **Per-Turn Performance Telemetry & Local Analytics Dashboard**: Real-time `tok/s` decode throughput, `TTFT`, honest Prompt cache-hit precision, 4-stage latency distribution (`TTFT / Decode / Tool / Other`), context-window fluid gauge, and a SQLite-backed optical analytics dashboard.
- **Full Extensibility & Remote Operations**: Native MCP server ecosystem, Plugin Store, custom Skills, Subagents, Slash Commands, lifecycle Hooks, Automations, persistent Memory, embedded Browser & Computer Use, SSH/WSL/Docker remote workspaces, local-to-remote configuration sync, and multi-provider gateway routing (Allin Gateway, Ollama, OpenAI, and Anthropic-compatible endpoints).
- **Immersive Glass Theme Studio & 60fps Live Wallpaper Engine**: Choose between a crisp **Matte Gallery Frame** sidebar and **Full-Window Frosted Glass** sidebar across 6 curated presets (`Cinema Horizon`, `Aurora Veil`, `Twilight Rain`, `Daylight Frost`, `Obsidian Prism`, `Obsidian Classic`), complete with custom accent color pickers, surface temperature, corner radius controls, and JSON theme import/export. Ships with **6 built-in 60fps live animated wallpapers**, **8 static artworks**, persistent local image (`PNG/JPG/WebP/GIF/AVIF`) and looping video (`MP4/WebM`, up to 50 MB) import via IndexedDB, and live sliders for glass opacity (`20%–95%`), frost blur (`0–32px`), atmospheric scrim, backdrop blur, and motion speed.
- **Adaptive Light / Dark / System Desktop Experience**: Native Windows, macOS, and Linux builds with automatic OS theme synchronization, WCAG AA/AAA dual-theme semantic color palettes, and crisp geometric brand identity across `16px`–`1024px`.

### Local data and WorkBuddy

Starting with 4.0.5, ZkaliCode stores user configuration, sessions and gateway data under `~/.zkalicode`. It leaves ZCode's `~/.zcode` in place without importing accounts or settings. Project-level `.zcode` files keep their existing meaning. See [WorkBuddy setup](./docs/zkali/workbuddy.md) for the optional Tencent SDK and account-specific model sync.

---

## Desktop Downloads (Windows / macOS / Linux)

Prebuilt native installers are built automatically via [GitHub Actions](./.github/workflows/release-desktop.yml) and published to **[GitHub Releases](https://github.com/HaizhuAI/ZkaliCode/releases)** with SHA-256 checksums:

| Platform | Architecture | Installer / Package Formats |
| :--- | :--- | :--- |
| **Windows** | `x64` | NSIS Setup Installer (`.exe`) |
| **macOS** | Apple Silicon (`arm64`) & Intel (`x64`) | Disk Image (`.dmg`) & Archive (`.zip`) |
| **Linux** | `x64` | `AppImage`, Debian/Ubuntu (`.deb`), RHEL/Fedora (`.rpm`), Arch (`.pkg.tar.zst`) |

---

## Interface Overview

### 1. Adaptive Dark & Light Desktop Workbench with Unified Bottom Composer Capsules

> Native Windows / macOS / Linux desktop client featuring a concentric capsule composer (`26px` outer / `22px` inner shell with `21px` optical padding), 4 cybersecurity quick-start chips, a unified bottom row housing the **5-tier permission capsule**, **model & custom provider capsule**, and **standalone progressive thinking effort capsule**, plus one-click Light / Dark / System theme cycling in the sidebar footer.

![ZkaliCode Desktop Workbench Dark](./docs/images/zkalicode-desktop-home-dark.png)

![ZkaliCode Desktop Workbench Light](./docs/images/zkalicode-desktop-home-light.png)

> During active engagements, every assistant turn displays real-time `tok/s`, `TTFT`, honest cache-hit precision, and a clickable token breakdown pill, paired with the centered 3-pill telemetry dock beneath the composer.

![ZkaliCode Dark Session and Telemetry](./docs/images/zkalicode-chat-dark.png)

![ZkaliCode Light Session and Telemetry](./docs/images/zkalicode-chat-light.png)

### 2. Immersive Frosted-Glass Themes, 60fps Live Wallpapers & Custom Import

> Pairs an opaque matte sidebar and inset rounded cinema viewport with a single-layer frosted-glass floating composer (`backdrop-filter` real-time refraction) — or switch to full-window frosted sidebar transparency in one click. Includes **6 built-in 60fps dynamic wallpapers** (Windy Meadow, Northern Lights Aurora, Twilight Rain, Alpine Dawn, Abyssal Caustics, Obsidian Nebula), **8 static artworks**, persistent custom local image & `MP4`/`WebM` video import, and live controls for glass opacity, blur radius, atmospheric scrim, motion speed, and JSON theme sharing.

![ZkaliCode Cinema Horizon Immersive Frame and Smoked Glass](./docs/images/zkalicode-immersive-cinema.png)

![ZkaliCode Aurora Veil Full-Window Frosted Glass Sidebar](./docs/images/zkalicode-immersive-aurora.png)

![ZkaliCode Daylight Frost Light Immersive Theme](./docs/images/zkalicode-immersive-light.png)

![ZkaliCode Custom Theme Studio and Live Wallpaper Gallery](./docs/images/zkalicode-theme-studio.png)

### 3. Bottom-Bar Model / Custom Provider & Progressive Thinking Effort Controls

> Click the bottom-bar model capsule (`Ctrl+M`) to switch built-in or custom providers (Allin Gateway, Anthropic, OpenAI/Codex, Ollama), search models, manage custom model configs in one click, or drag the **progressive optical effort slider**. Use the standalone effort capsule (`Ctrl+T`) beside it to step smoothly from `Off` through `Low`, `Medium`, `High`, and `Extra High / Max` with escalating 4-bar crystal meters, chromatic sweeps, and starfield particles.

![ZkaliCode Model and Progressive Thinking Effort Controls](./docs/images/zkalicode-model-effort-menu.png)

### 4. 5-Tier Execution Permission Picker & Settings Center

> Press `Ctrl+Shift+M` or click the permission selector inside the composer to switch between read-only `Plan` mode and `Safe` / `Auto` / `Turbo` / `Full Access` without interrupting active sessions.

![ZkaliCode Permission Picker](./docs/images/zkalicode-permission-menu.png)

> The **Permissions & Sandbox** settings panel governs default session execution modes, sandbox boundary presets, concurrency steering (`Queue` vs `Steer`), and built-in engine guardrails alongside MCP, Plugins, Skills, Subagents, Commands, Hooks, Remote Devices, Data Sync, and Analytics.

![ZkaliCode Permissions and Sandbox Settings](./docs/images/zkalicode-permissions-settings.png)

### 5. Single-Turn Telemetry Popover & Turn-by-Turn Session Statistics

<details open>
<summary><strong>Turn Telemetry Popover (4-stage latency distribution + exact Input / Cache Read / Reasoning breakdown)</strong></summary>

![ZkaliCode Turn Telemetry Popover](./docs/images/zkalicode-telemetry-popover.png)

</details>

> The session statistics modal compares every turn with sqrt-scaled latency segments, per-turn vs cumulative context toggles, low-cache warnings (`<50%`), and aggregated session totals.

![ZkaliCode Session Statistics](./docs/images/zkalicode-stats-modal.png)

### 6. Local Token & Security Operations Analytics Dashboard

> Pure local SQLite telemetry rendered with zero external charting dependencies: animated shallow-water cache-efficiency vial, 2×2 KPI strip, dual-axis daily token velocity and cache-hit curve, 52-week activity heatmap, 24-hour operational pulse, model/gateway throughput matrix, and MCP tool telemetry in both dark and light themes.

![ZkaliCode Analytics Dashboard Dark](./docs/images/zkalicode-token-dashboard.png)

![ZkaliCode Analytics Matrix](./docs/images/zkalicode-dashboard-matrix.png)

![ZkaliCode Analytics Dashboard Light](./docs/images/zkalicode-dashboard-light.png)

---

## Execution Permissions & Sandbox Governance

Every permission level maps directly to the runtime permission engine rather than client-side display toggles:

| Tier | Runtime Mode | File Modifications | Shell & Tool Execution | Guardrails & Recommended Use |
| :--- | :--- | :--- | :--- | :--- |
| **Plan** | `planEnabled = true` (orthogonal) | Read-only | Read-only inspection | Blocks all state mutations; ideal for architecture review and production audits |
| **Safe** | `build` | Confirm every change | Confirm every command | Full manual sign-off for sensitive repositories and compliance reviews |
| **Auto** | `edit` | Auto-approve in workspace | Confirm shell & external ops | Fast iterative remediation while keeping shell and network execution gated |
| **Turbo** *(Recommended)* | `guarded` | Auto-approve in workspace | Auto-run routine commands | Forces non-bypassable `user-once` approval on destructive commands (`rm -rf`, `dd`, `mkfs`, `git reset --hard`, `rd /s`, etc.) |
| **Full Access** | `yolo` | Unattended read/write | Unattended execution | Intended strictly for isolated lab containers or dedicated assessment hosts |

- **3 Sandbox Boundary Presets**: `Read-Only` (`Plan + build`), `Workspace-Write` (`guarded` + dangerous-command guardrails + SSRF egress protection), and `Full-Access` (`yolo` for isolated security ranges).
- **Non-Bypassable Engine Guardrails**: Enforced directly in the execution engine against destructive recursive deletes, disk/mount commands, destructive Git operations, Windows high-risk purge commands, high-risk root command wildcard persistence (`sudo`, `chmod`, `chown`, `bash -c`, `powershell -c`), and unauthorized `WebFetch` loopback/RFC1918 SSRF access.

---

## Security Agent Architecture

- **12 Specialist Subagents** (`apps/zcode-cli/packages/zkali-plugin/plugin-source/agents/`): `zkali-recon`, `zkali-web`, `zkali-pwn`, `zkali-reverse`, `zkali-mobile`, `zkali-cloud`, `zkali-ctf`, `zkali-audit`, `zkali-red`, `zkali-blue`, `zkali-proxy`, and `zkali-report`.
- **10 Zero-Dependency MCP Security Tools (`zkali-toolbox`)**: `zkali_detect`, `zkali_recon_net`, `zkali_http`, `zkali_crypto`, `zkali_payload`, `zkali_binary_inspect`, `zkali_secret_scan`, `zkali_journal`, `zkali_warroom_open`, and `zkali_warroom_snapshot`, paired with an interactive War Room topology panel (`ui://zkali/warroom.html`).
- **14 Security Skills & 12 Operational Slash Commands** plus **Universal Kernel v31** prompt compaction.
- **Flexible Model Routing**: Built-in **Allin Gateway** (`:17332`), Ollama local endpoints, and custom OpenAI / Anthropic-compatible providers.
- **Design System Specification**: Formal token and layout specification validated by `@google/design.md` ([docs/zkalicode/DESIGN.md](./docs/zkalicode/DESIGN.md)).

---

## Development & Building from Source

### Prerequisites

- Node.js `>= 24.0.0`
- `pnpm 10.x`
- Native desktop packaging toolchains (when building installers locally):
  - **Windows**: Visual Studio 2022 C++ Build Tools + CMake
  - **macOS**: Xcode Command Line Tools (`swiftc`, `hdiutil`)
  - **Linux**: `rpm`, `zstd`, `libarchive-tools` (`bsdtar`), `squashfs-tools`

### Local Development

```bash
git clone https://github.com/HaizhuAI/ZkaliCode.git
cd ZkaliCode
pnpm install

# Build shared contracts and CLI engine
pnpm exec tsc -b packages/shared --force
pnpm --filter "@zcode/bootstrap..." build

# Launch desktop workbench in dev mode
pnpm run dev:desktop

# Or launch web workbench in dev mode
pnpm run dev:web
```

### Building Desktop Installers

```bash
# Windows (x64 NSIS .exe)
ZCODE_ENV=production pnpm run bundle:desktop -- --os win --arch x64

# macOS (Apple Silicon arm64 / Intel x64 .dmg + .zip)
ZCODE_ENV=production pnpm run bundle:desktop -- --os mac --arch arm64
ZCODE_ENV=production pnpm run bundle:desktop -- --os mac --arch x64

# Linux (x64 .AppImage / .deb / .rpm / .pkg.tar.zst)
ZCODE_ENV=production pnpm run bundle:desktop -- --os linux --arch x64
```

### Verification & Testing

```bash
# Lint & boundary checks
pnpm run lint

# TypeScript compilation across shared, UI, and desktop main
pnpm exec tsc -b packages/shared packages/ui packages/desktop/tsconfig.main.json --pretty false

# SQLite schema compatibility & architecture governance
pnpm run db:schema:check
pnpm run architecture:check -- --changed

# Security MCP toolbox, telemetry formatters, and 5-tier sandbox policy tests
node --import tsx --test apps/zcode-cli/packages/zkali-plugin/test/zkali-v2.test.mjs apps/zcode-cli/packages/zkali-plugin/test/zkalicode-telemetry.test.mjs

# Design token specification check
npx -y -p "@google/design.md" designmd lint docs/zkalicode/DESIGN.md
```

---

## Community

Join the community group for ZkaliCode updates, provider setups, custom security plugins, and feedback:

- **QQ交流群:1103140884** (HaizhuAI Discussion Group)

<p align="left">
  <img src="./docs/images/qq-group-qr.jpg" alt="QQ Group 1103140884 QR Code" width="260" style="border-radius: 12px;" />
</p>

---

## Security & Compliance

ZkaliCode is built for authorized penetration testing, application security auditing, incident response, defensive engineering, and CTF research. Use all active scanning and exploitation capabilities strictly within explicitly authorized scopes and in compliance with applicable laws and organizational policies. Licensed under [Apache-2.0](./package.json).
