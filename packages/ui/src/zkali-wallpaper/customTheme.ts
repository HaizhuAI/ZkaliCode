/**
 * ZkaliCode 自定义主题与沉浸式毛玻璃引擎：
 * - 6 套精选企业/沉浸预设（含 FileOS Cinema 云巅沉浸、极光暗夜、雨夜霓虹、晴空微光等）
 * - 支持自定义主强调色、表面色调、玻璃透明度、毛玻璃模糊度、侧栏画框/穿透模式、圆角风格
 * - 支持 JSON 导出与导入自定义主题配置，自动校验并安全回退
 */

export type ThemePresetId =
  | "obsidian-default"
  | "fileos-cinema"
  | "aurora-slate"
  | "tokyo-twilight"
  | "daylight-frost"
  | "cyber-emerald"
  | "custom";

export type SurfaceToneId = "neutral" | "slate" | "obsidian" | "warm";
export type SidebarStyleId = "matte" | "glass";
export type RadiusScaleId = "compact" | "default" | "soft";
export type WallpaperMotionSpeed = 0 | 0.5 | 1 | 1.5;

export interface ZkaliThemePreset {
  id: Exclude<ThemePresetId, "custom">;
  nameZh: string;
  nameEn: string;
  descriptionZh: string;
  descriptionEn: string;
  /** 推荐搭配的基础深浅模式，用户点击预设时可选自动同步。 */
  recommendedColorMode: "dark" | "light";
  /** 预览卡片色带 */
  swatches: readonly [string, string, string];
  /** 一键应用到 WallpaperSettings 的完整主题与壁纸参数 */
  patch: {
    enabled: boolean;
    id: string;
    themePreset: ThemePresetId;
    accentColor: string;
    surfaceTone: SurfaceToneId;
    sidebarStyle: SidebarStyleId;
    radiusScale: RadiusScaleId;
    glassOpacity: number;
    glassBlurPx: number;
    scrimPercent: number;
    blurPx: number;
    motionSpeed: WallpaperMotionSpeed;
  };
}

export const ZKALI_ACCENT_SWATCHES: ReadonlyArray<{
  id: string;
  hex: string;
  labelZh: string;
  labelEn: string;
}> = [
  { id: "emerald", hex: "#10A37F", labelZh: "翡翠绿", labelEn: "Emerald" },
  { id: "indigo", hex: "#6E8BFF", labelZh: "天青靛", labelEn: "Indigo" },
  { id: "cyan", hex: "#38BDF8", labelZh: "冰川蓝", labelEn: "Cyan" },
  { id: "violet", hex: "#8B5CF6", labelZh: "星云紫", labelEn: "Violet" },
  { id: "amber", hex: "#F59E0B", labelZh: "琥珀金", labelEn: "Amber" },
  { id: "rose", hex: "#F43F5E", labelZh: "绯红", labelEn: "Rose" },
  { id: "jade", hex: "#22C55E", labelZh: "磷光绿", labelEn: "Phosphor" },
];

export const ZKALI_THEME_PRESETS: readonly ZkaliThemePreset[] = [
  {
    id: "obsidian-default",
    nameZh: "经典石墨",
    nameEn: "Obsidian Classic",
    descriptionZh: "原生中性石墨画布，零干扰专注代码与安全审计",
    descriptionEn: "Clean neutral graphite canvas with zero visual distraction",
    recommendedColorMode: "dark",
    swatches: ["#171717", "#212121", "#10A37F"],
    patch: {
      enabled: false,
      id: "storm-hill",
      themePreset: "obsidian-default",
      accentColor: "#10A37F",
      surfaceTone: "neutral",
      sidebarStyle: "matte",
      radiusScale: "default",
      glassOpacity: 64,
      glassBlurPx: 20,
      scrimPercent: 22,
      blurPx: 0,
      motionSpeed: 1,
    },
  },
  {
    id: "fileos-cinema",
    nameZh: "云巅沉浸",
    nameEn: "Cinema Horizon",
    descriptionZh: "实体画框侧栏 + 熏黑毛玻璃输入框 + 云巅清风动态原野",
    descriptionEn: "Matte gallery frame, smoked glass composer & windswept storm hill",
    recommendedColorMode: "dark",
    swatches: ["#1D1F23", "#2A3948", "#6E8BFF"],
    patch: {
      enabled: true,
      id: "storm-hill",
      themePreset: "fileos-cinema",
      accentColor: "#6E8BFF",
      surfaceTone: "slate",
      sidebarStyle: "matte",
      radiusScale: "default",
      glassOpacity: 60,
      glassBlurPx: 22,
      scrimPercent: 18,
      blurPx: 0,
      motionSpeed: 1,
    },
  },
  {
    id: "aurora-slate",
    nameZh: "极光暗夜",
    nameEn: "Aurora Veil",
    descriptionZh: "实时极夜流光动态壁纸配全屏通透毛玻璃",
    descriptionEn: "Real-time flowing Northern Lights with frosted glass surfaces",
    recommendedColorMode: "dark",
    swatches: ["#0B131E", "#10A37F", "#38BDF8"],
    patch: {
      enabled: true,
      id: "aurora-veil",
      themePreset: "aurora-slate",
      accentColor: "#10A37F",
      surfaceTone: "obsidian",
      sidebarStyle: "glass",
      radiusScale: "soft",
      glassOpacity: 58,
      glassBlurPx: 24,
      scrimPercent: 15,
      blurPx: 0,
      motionSpeed: 1,
    },
  },
  {
    id: "tokyo-twilight",
    nameZh: "雨夜霓虹",
    nameEn: "Twilight Rain",
    descriptionZh: "暮雨都市天台动态雨丝配深靛毛玻璃质感",
    descriptionEn: "Rain-streaked nocturnal skyline with deep indigo smoked glass",
    recommendedColorMode: "dark",
    swatches: ["#141724", "#28324A", "#8B5CF6"],
    patch: {
      enabled: true,
      id: "cyber-rain",
      themePreset: "tokyo-twilight",
      accentColor: "#8B5CF6",
      surfaceTone: "obsidian",
      sidebarStyle: "matte",
      radiusScale: "default",
      glassOpacity: 62,
      glassBlurPx: 20,
      scrimPercent: 20,
      blurPx: 0,
      motionSpeed: 1,
    },
  },
  {
    id: "daylight-frost",
    nameZh: "晴空微光",
    nameEn: "Daylight Frost",
    descriptionZh: "浅色雪境晨曦动态风景配高通透白雾毛玻璃",
    descriptionEn: "Sunlit alpine lake in light mode with airy frosted white glass",
    recommendedColorMode: "light",
    swatches: ["#F8FAFC", "#D8E8F4", "#0369A1"],
    patch: {
      enabled: true,
      id: "alpine-dawn",
      themePreset: "daylight-frost",
      accentColor: "#0369A1",
      surfaceTone: "neutral",
      sidebarStyle: "matte",
      radiusScale: "soft",
      glassOpacity: 74,
      glassBlurPx: 22,
      scrimPercent: 24,
      blurPx: 0,
      motionSpeed: 0.5,
    },
  },
  {
    id: "cyber-emerald",
    nameZh: "星云棱镜",
    nameEn: "Obsidian Prism",
    descriptionZh: "网安作战室风格：实时星云折射粒子与深海磷光点缀",
    descriptionEn: "Cyber ops volumetric nebula with emerald-cyan prism accents",
    recommendedColorMode: "dark",
    swatches: ["#0D1218", "#16202C", "#22C55E"],
    patch: {
      enabled: true,
      id: "obsidian-nebula",
      themePreset: "cyber-emerald",
      accentColor: "#22C55E",
      surfaceTone: "obsidian",
      sidebarStyle: "glass",
      radiusScale: "compact",
      glassOpacity: 62,
      glassBlurPx: 18,
      scrimPercent: 18,
      blurPx: 0,
      motionSpeed: 1,
    },
  },
];

export function findThemePreset(id: string): ZkaliThemePreset | undefined {
  return ZKALI_THEME_PRESETS.find((preset) => preset.id === id);
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  }
  return fallback;
}

export function normalizeThemePresetId(value: unknown): ThemePresetId {
  if (
    value === "obsidian-default" ||
    value === "fileos-cinema" ||
    value === "aurora-slate" ||
    value === "tokyo-twilight" ||
    value === "daylight-frost" ||
    value === "cyber-emerald" ||
    value === "custom"
  ) {
    return value;
  }
  return "obsidian-default";
}

export function normalizeSurfaceTone(value: unknown): SurfaceToneId {
  if (value === "neutral" || value === "slate" || value === "obsidian" || value === "warm") {
    return value;
  }
  return "neutral";
}

export function normalizeSidebarStyle(value: unknown): SidebarStyleId {
  return value === "glass" ? "glass" : "matte";
}

export function normalizeRadiusScale(value: unknown): RadiusScaleId {
  if (value === "compact" || value === "default" || value === "soft") {
    return value;
  }
  return "default";
}

export function normalizeMotionSpeed(value: unknown): WallpaperMotionSpeed {
  if (value === 0 || value === 0.5 || value === 1 || value === 1.5) {
    return value;
  }
  return 1;
}

/** 根据表面色调返回深色/浅色模式下的玻璃 RGB 基底，用于 rgba(var(--zk-glass-rgb), alpha)。 */
export function resolveGlassBaseRgb(tone: SurfaceToneId): {
  darkRgb: string;
  darkSidebarBg: string;
  lightRgb: string;
  lightSidebarBg: string;
} {
  switch (tone) {
    case "slate":
      return {
        darkRgb: "22, 26, 33",
        darkSidebarBg: "#1b1d22",
        lightRgb: "248, 250, 253",
        lightSidebarBg: "#f4f6fa",
      };
    case "obsidian":
      return {
        darkRgb: "16, 19, 25",
        darkSidebarBg: "#13161c",
        lightRgb: "250, 251, 253",
        lightSidebarBg: "#f5f7fa",
      };
    case "warm":
      return {
        darkRgb: "28, 26, 24",
        darkSidebarBg: "#1c1a18",
        lightRgb: "253, 251, 248",
        lightSidebarBg: "#f8f6f2",
      };
    case "neutral":
    default:
      return {
        darkRgb: "24, 25, 28",
        darkSidebarBg: "#171717",
        lightRgb: "255, 255, 255",
        lightSidebarBg: "#f9f9f9",
      };
  }
}

export function resolveRadiusPx(scale: RadiusScaleId): {
  composerOuter: string;
  composerInner: string;
  panel: string;
} {
  switch (scale) {
    case "compact":
      return { composerOuter: "18px", composerInner: "14px", panel: "10px" };
    case "soft":
      return { composerOuter: "30px", composerInner: "26px", panel: "18px" };
    case "default":
    default:
      return { composerOuter: "26px", composerInner: "22px", panel: "14px" };
  }
}

export interface ExportedZkaliThemePayload {
  schema: "zkalicode-theme/v1";
  exportedAt: string;
  themePreset: ThemePresetId;
  accentColor: string;
  surfaceTone: SurfaceToneId;
  sidebarStyle: SidebarStyleId;
  radiusScale: RadiusScaleId;
  enabled: boolean;
  wallpaperId: string;
  glassOpacity: number;
  glassBlurPx: number;
  scrimPercent: number;
  blurPx: number;
  motionSpeed: WallpaperMotionSpeed;
}

export function parseImportedThemeJson(rawText: string): Partial<ExportedZkaliThemePayload> {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid theme JSON object");
  }
  return {
    themePreset:
      parsed.themePreset !== undefined ? normalizeThemePresetId(parsed.themePreset) : "custom",
    accentColor:
      typeof parsed.accentColor === "string"
        ? normalizeHexColor(parsed.accentColor, "#10A37F")
        : undefined,
    surfaceTone:
      parsed.surfaceTone !== undefined ? normalizeSurfaceTone(parsed.surfaceTone) : undefined,
    sidebarStyle:
      parsed.sidebarStyle !== undefined ? normalizeSidebarStyle(parsed.sidebarStyle) : undefined,
    radiusScale:
      parsed.radiusScale !== undefined ? normalizeRadiusScale(parsed.radiusScale) : undefined,
    enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : undefined,
    wallpaperId:
      typeof parsed.wallpaperId === "string" && parsed.wallpaperId.trim().length > 0
        ? parsed.wallpaperId.trim()
        : undefined,
    glassOpacity:
      typeof parsed.glassOpacity === "number" && Number.isFinite(parsed.glassOpacity)
        ? Math.min(95, Math.max(20, Math.round(parsed.glassOpacity)))
        : undefined,
    glassBlurPx:
      typeof parsed.glassBlurPx === "number" && Number.isFinite(parsed.glassBlurPx)
        ? Math.min(32, Math.max(0, Math.round(parsed.glassBlurPx)))
        : undefined,
    scrimPercent:
      typeof parsed.scrimPercent === "number" && Number.isFinite(parsed.scrimPercent)
        ? Math.min(95, Math.max(0, Math.round(parsed.scrimPercent)))
        : undefined,
    blurPx:
      typeof parsed.blurPx === "number" && Number.isFinite(parsed.blurPx)
        ? Math.min(40, Math.max(0, Math.round(parsed.blurPx)))
        : undefined,
    motionSpeed:
      parsed.motionSpeed !== undefined ? normalizeMotionSpeed(parsed.motionSpeed) : undefined,
  };
}
