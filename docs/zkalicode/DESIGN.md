---
version: "alpha"
name: "ZkaliCode — Fluent Graphite & Optical Telemetry Design System"
description: "Enterprise autonomous cybersecurity agent desktop IDE and CLI design system unifying calm neutral spatial architecture, real-time turn telemetry, and optical analytics surfaces."
colors:
  canvasDark: "#212121"
  sidebarDark: "#171717"
  elevatedDark: "#2F2F2F"
  popoverDark: "#252528"
  prismVoid: "#0D1117"
  prismGlass: "#141A24"
  borderDark: "#323236"
  textPrimaryDark: "#ECECEC"
  textSecondaryDark: "#B4B4B4"
  textTertiaryDark: "#8E8E93"
  canvasLight: "#FFFFFF"
  sidebarLight: "#F9F9F9"
  elevatedLight: "#F4F4F4"
  borderLight: "#E5E5E5"
  textPrimaryLight: "#0D0D0D"
  textSecondaryLight: "#5D5D5D"
  textTertiaryLight: "#767676"
  accentEmerald: "#10A37F"
  accentEmeraldLight: "#0B7A5E"
  accentCyan: "#38BDF8"
  accentCyanLight: "#0369A1"
  accentIndigo: "#818CF8"
  accentIndigoLight: "#4F46E5"
  accentAmber: "#F59E0B"
  accentAmberLight: "#B45309"
  accentRose: "#F43F5E"
  accentRoseLight: "#BE123C"
typography:
  display:
    fontFamily: "Segoe UI Variable Display, Inter, PingFang SC, Microsoft YaHei UI, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: "34px"
    letterSpacing: "-0.025em"
  heading:
    fontFamily: "Segoe UI Variable Text, Inter, PingFang SC, Microsoft YaHei UI, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: "26px"
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Segoe UI Variable Text, Inter, PingFang SC, Microsoft YaHei UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "22px"
    letterSpacing: "0em"
  telemetry:
    fontFamily: "JetBrains Mono, Cascadia Code, Consolas, monospace"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "18px"
    letterSpacing: "0em"
    fontFeature: "tnum"
rounded:
  sm: "6px"
  md: "12px"
  lg: "16px"
  composer: "26px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  sidebarWidth: "260px"
  readingMaxWidth: "820px"
motion:
  hover:
    duration: "140ms"
    timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"
  drawer:
    duration: "220ms"
    timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"
  popover:
    duration: "160ms"
    timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"
components:
  sidebarRailDark:
    backgroundColor: "{colors.sidebarDark}"
    textColor: "{colors.textPrimaryDark}"
    width: "{spacing.sidebarWidth}"
    padding: "{spacing.md}"
  composerShellDark:
    backgroundColor: "{colors.elevatedDark}"
    textColor: "{colors.textPrimaryDark}"
    rounded: "{rounded.composer}"
    padding: "{spacing.md}"
  userBubbleDark:
    backgroundColor: "{colors.elevatedDark}"
    textColor: "{colors.textPrimaryDark}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  telemetryPillDark:
    backgroundColor: "{colors.popoverDark}"
    textColor: "{colors.textSecondaryDark}"
    typography: "{typography.telemetry}"
    rounded: "{rounded.sm}"
    height: "24px"
  prismCardDark:
    backgroundColor: "{colors.prismGlass}"
    textColor: "{colors.textPrimaryDark}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
---

## Overview

ZkaliCode is an enterprise autonomous cybersecurity agent desktop IDE and CLI integrating multi-agent orchestration, 12 specialist security agents, 10 zero-dependency MCP tools, a live War Room topology panel, multi-provider gateway routing, and local-first telemetry storage.

Its visual architecture rests on six coherent pillars:

1. **Neutral Spatial Restraint (Adaptive Light / Dark / System)**: Calm obsidian graphite dark (`#212121` canvas / `#171717` sidebar / `#2F2F2F` elevated capsule composer and right-aligned user bubbles) and crisp daylight (`#FFFFFF` / `#F9F9F9` / `#F4F4F4`), defaulting to `system` (`prefers-color-scheme`) with reactive `resolvedTheme`, live Windows 11 native titlebar overlay sync, and 1-click sidebar theme cycling.
2. **Immersive Cinema Frame, Smoked Glass & Live Dynamic Wallpapers**: Optional gallery-frame immersive mode pairing a crisp opaque matte sidebar (`sidebarStyle: "matte"`) or full-window frosted glass sidebar (`sidebarStyle: "glass"`) with a centered rounded cinema viewport hosting 6 built-in 60fps dynamic live wallpapers (`Storm Hill`, `Aurora Veil`, `Twilight Rain`, `Alpine Dawn`, `Abyssal Caustics`, `Obsidian Nebula`), 8 static artworks, and IndexedDB-backed local image / looping MP4 / WebM wallpaper import. Real-time CSS variables drive smoked-glass opacity (`20%–95%`), backdrop blur (`0px–32px`), radial scrim, background blur, motion speed (`0x–1.5x`), custom accent color, surface tone, corner radius, and JSON theme export/import, honoring `prefers-reduced-motion` and `prefers-reduced-transparency`.
3. **Minimalist Geometric Line-Art Brand Identity**: Single-stroke continuous hexagonal `< Z >` monoline emblem (`ZkaliCodeLogo` vector component + paired Dark/Light master icons) combining left/right code brackets (`< >`) and a crisp central `Z` diagonal with exact 180-degree rotational symmetry and theme-adaptive `currentColor` rendering across `16px`–`512px`.
4. **Unified Bottom Composer Cockpit (Permissions × Models × Progressive Effort)**: Mirrors Codex & Claude Code bottom-bar ergonomics by placing all three primary controls directly inside the floating capsule composer's bottom row: the 5-tier Sandbox & Execution Permission capsule (`Plan` orthogonal toggle + `Safe / build`, `Auto / edit`, `Turbo / guarded`, `Full Access / yolo`), the **Model & Custom Provider Selector Capsule** (built-in providers, Allin Gateway, OpenCodeZen Pool, Ollama, and custom OpenAI/Anthropic models with instant search and 1-click custom model management), and the always-visible **Standalone Progressive Thinking Effort Capsule** (`Ctrl+T`).
5. **Progressive Escalating Reasoning Motion**: Inspired by Obsidian-Prism optical slider physics, both the bottom-bar effort capsule and inline effort slider ramp continuously across `Off -> Low -> Medium -> High -> Extra High / Max` with escalating 4-bar crystal meters, chromatic gradient shifts, accelerating diagonal specular sweeps, and progressively denser starfield micro-particles — automatically honoring `prefers-reduced-motion`.
6. **Per-Turn Conversation Telemetry & Optical Analytics Data Screen**: Crisp `tabular-nums` turn metrics (`tok/s`, `TTFT`, honest cache-hit percentage, token breakdown popover, 4-segment sqrt-scaled latency bar), a centered 3-pill bottom Status Dock directly below the composer (`ActivityPill`, `UsagePill`, `ContextMeter`), and smoked-obsidian glass analytics cards with animated shallow-water context and cache-efficiency vials.

## Colors

- **Neutral Architecture First**: Chat surfaces stay strictly neutral (`{colors.canvasDark}`, `{colors.sidebarDark}`, `{colors.elevatedDark}` in dark mode; `{colors.canvasLight}`, `{colors.sidebarLight}`, `{colors.elevatedLight}` in light mode) so code diffs, exploit payloads, and Markdown prose remain effortless to read during multi-hour engagements.
- **Purposeful Dual-Theme Optical Accents**:
  - `{colors.accentEmerald}` (`#10A37F` dark / `{colors.accentEmeraldLight}` `#0B7A5E` light): High cache hit rates (`>= 80%`), active local gateways (`:17332` / `:17331`), primary positive telemetry, and optical prism refraction.
  - `{colors.accentCyan}` (`#38BDF8` dark / `{colors.accentCyanLight}` `#0369A1` light): Decode throughput (`tok/s`), `Auto (edit)` permission mode, shallow-water fluid context gauge, TTFT bars, and active focus cues.
  - `{colors.accentIndigo}` (`#818CF8` dark / `{colors.accentIndigoLight}` `#4F46E5` light): Reasoning tokens, `Plan` read-only indicator, tool definitions breakdown segment, and subagent delegation indicators.
  - `{colors.accentAmber}` (`#F59E0B` dark / `{colors.accentAmberLight}` `#B45309` light): `Turbo (guarded)` permission mode, cache miss warnings (`< 50%`), elevated context pressure (`75%–90%`), and tool execution latency.
  - `{colors.accentRose}` (`#F43F5E` dark / `{colors.accentRoseLight}` `#BE123C` light): `Full Access (yolo)` warning tier, critical context saturation (`>= 90%`), failed commands, and destructive actions.
- All text and semantic accent tokens use CSS variables (`--zk-prism-*`) calibrated to maintain at least WCAG AA `4.5:1` contrast against both dark (`#212121`) and light (`#FFFFFF`) surfaces. Ambient wallpapers default to off (`enabled: false`) and switch their readability scrim automatically between obsidian dark and frosted daylight white (`rgba(255,255,255,0.78)`) via reactive `resolvedTheme`.

## Typography

- Strictly enforce a 2-family typography stack: system Fluent UI / Inter / CJK sans-serif for interface and prose, paired with JetBrains Mono / Cascadia Code for code, terminal output, and `tabular-nums` telemetry figures.
- All application chrome respects the repository `text-ui-*` scale driven by `--ui-font-size` (never scaling root `html` font-size or introducing arbitrary ad-hoc pixel classes).
- Use sentence case for UI controls and headings; avoid tracked-out `ALL CAPS` kickers above section titles.

## Layout

- **Left Collapsible Rail (`260px`)**: Top compact icon header (`ZkaliCode` emblem + New Chat + Collapse), direct navigation items (**新对话**, **Token 数据大屏**, **网安作战台**, **Allin / 模型网关**), workspace project tree and chronological session list, and bottom **Local Autonomous Operator Card** (replacing any upstream login/plan footer).
- **Borderless Single-Line Top Bar (`48px`)**: Left session title & active workspace context, center Git branch status, right War Room toggle, mini shallow-water context vial, Token Data Screen shortcut, theme toggle, and Windows caption buttons (keeping model and effort controls anchored in the bottom composer bar where input focus lives).
- **Centered Conversation Stage (`max-width: 820px`)**: User messages align right in elevated capsules (`rounded-2xl`); assistant responses span cleanly with hairline tool-call disclosures, collapsible thinking summaries, and the persistent DSH-style telemetry action bar below each turn.
- **Floating Capsule Composer + Centered Bottom Telemetry Dock**: Elevated `26px` rounded capsule composer whose bottom control bar houses `[+]` + **5-Tier Permission Capsule** on the left and **Model & Custom Provider Capsule** + **Progressive Thinking Effort Capsule** + **Context Usage Ring** + **Send** on the right, anchored cleanly above the centered 3-pill telemetry dock (`Activity · tok/s`, `Tokens · Cache %`, `Shallow-Water Context Vial`).

## Elevation & Depth

- Use tonal surface stepping (`#171717` -> `#212121` -> `#2F2F2F`) and subtle `1px` hairline separators (`#323236` / `#E5E5E5`) rather than nested card-in-card borders.
- Floating popovers (Turn Usage Dialog, Session Statistics Dialog, Context Breakdown Vial Popover) elevate with backdrop blur (`14px`) and crisp specular top-edge highlights (`rgba(255,255,255,0.08)` in dark mode).

## Shapes

- **Composer Capsule**: Concentric `26px` outer shell (`{rounded.composer}`) with `4px` inset framing a `22px` inner prompt surface (`px-5 pt-4 pb-3`, `21px` optical top/left placeholder breathing room), preventing Chromium squircle curves from intruding on input text.
- **User Message Bubble**: `18px–22px` soft pill radius.
- **Telemetry Popovers & Prism Bento Cards**: `16px` (`{rounded.lg}`).
- **Telemetry Dock Pills & Action Buttons**: `6px` (`{rounded.sm}`) or circular `9999px` (`{rounded.pill}`) for primary Send/Stop buttons.

## Motion & Micro-interaction

- Explicit property transitions only (`opacity`, `transform`, `background-color`, `border-color`, `color`, `width`) — never `transition: all`.
- Brisk ease-out curve `cubic-bezier(0.22, 1, 0.36, 1)` at `140ms–220ms`.
- Shallow-water context vial meniscus uses gentle CSS wave translation disabled automatically under `@media (prefers-reduced-motion: reduce)`.

## Voice & Content Strategy

- Direct, operational Chinese/English bilingual copy written for cybersecurity engineers.
- Zero cloud-account prompts, zero marketing banners, zero "Upgrade Plan" nudges, zero synthetic "LIVE" noise badges.
- Numbers are honest: cache hit percentage uses exact half-up rounding that expands decimal places (`99.9%`, `99.99%`) rather than falsely displaying `100%` when uncached tokens exist.

## Components

- **Immersive Theme Studio & Live Wallpaper Engine (`CustomThemeStudio` + `WallpaperSection` + `ZkaliWallpaperLayer` + `LiveWallpaperCanvas`)**: Six curated theme presets (`Obsidian Classic`, `Cinema Horizon`, `Aurora Veil`, `Twilight Rain`, `Daylight Frost`, `Obsidian Prism`), custom accent color picker, neutral surface tone and corner radius selectors, matte gallery frame vs. frosted glass sidebar toggle, JSON theme import/export, 6 live 60fps animated wallpapers, 8 static art wallpapers, IndexedDB-backed local image & MP4/WebM video importer, and real-time sliders for glass panel opacity (`20%–95%`), frost blur (`0px–32px`), radial scrim, background blur, and motion speed (`0x–1.5x`).
- **Minimalist Brand Mark (`ZkaliCodeLogo`)**: Theme-adaptive SVG vector twin of the continuous hexagonal `< Z >` monoline mark (`stroke="currentColor"`), rendered cleanly without raster borders in the titlebar, sidebar footer, startup splash, empty conversation canvas, and Data Screen hero.
- **Model & Custom Provider Capsule + Progressive Thinking Effort Capsule (`ModelConfigSelect` + `ComposerModelMenu` + `ThoughtLevelCycleControl`)**: Tactile bottom-bar capsules anchored side-by-side inside the composer footer. The Model capsule surfaces the active provider logo, model ID, searchable model/custom-model list, custom provider switcher, synchronized progressive effort slider, and 1-click custom model settings footer. The standalone Thinking Effort capsule displays an escalating 4-bar crystal energy meter, tier-tinted ambient sheen, and `Ctrl+T` cycling across `Off -> Minimal / Low -> Medium -> High -> Extra High / Max` with smooth Obsidian-Prism starfield and specular sweep physics.
- **Sandbox & Execution Permission Picker (`V4ComposerModeSwitch` + `PermissionsSandboxSection`)**: Floating `336px` composer popover exposing the orthogonal `Plan 只读规划` switch, four progressive engine-backed permission radio cards (`Safe / build`, `Auto / edit`, `Turbo / guarded`, `Full Access / yolo`), `Ctrl+Shift+M` cycling hint, and a deep link to Settings -> **权限与沙箱** (where default session mode, 3-tier sandbox boundary preset, guarded high-risk command guardrails, and network egress rules are managed).
- **Turn Telemetry Footer**: Action icons (`Copy`, `Fork`, `Hook Details`) paired with live/completed `tok/s`, `TTFT`, honest `缓存命中 %`, clickable `用量 XX.XK tok` trigger, and timestamp. Clicking opens the DSH-exact breakdown dialog with a 4-segment sqrt-scaled latency bar (`TTFT / Decode / Tool / Other`).
- **Composer Bottom Telemetry Dock**: Three compact `tabular-nums` pills below the capsule composer (`ActivityPill`, `UsagePill`, `ObsidianPrismContextVial`) plus local gateway status indicators (`:17332` / `:17331`).
- **Obsidian-Prism Token & Agent Data Screen**: Full-canvas Bento dashboard with hero shallow-water cache/context vial, 4 KPI telemetry cards, dual-axis daily token velocity & cache-hit chart, 12-week activity heatmap, 24-hour operational pulse, per-model speed/cache comparison matrix, and top cybersecurity MCP tool telemetry.

## Do's and Don'ts

- **Do** boot directly into the local workspace with zero external account dependency.
- **Do** compute `tok/s` from true decode duration (`outputTokens / ((completedAt - firstTokenAt) / 1000)`) and hydrate historical turn metrics from local SQLite on cold reload.
- **Do** enforce permission boundaries cleanly across `Plan`, `Safe`, `Auto`, `Turbo`, and `Full Access` tiers with explicit confirmation for destructive actions.
- **Don't** surface promotional banners, external telemetry trackers, or decorative non-interactive chips above section headings.
- **Don't** nest bordered cards inside bordered cards or compromise contrast below WCAG AA in either light or dark theme.
