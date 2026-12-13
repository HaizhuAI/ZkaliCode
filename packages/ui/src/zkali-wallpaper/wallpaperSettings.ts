// ZkaliCode 沉浸式主题与动态壁纸模块：偏好的归一化、持久化与 DOM CSS 变量实时应用。
// 与 useTheme 同构——localStorage 持久 + documentElement class & CSS custom properties 驱动。

import {
  normalizeHexColor,
  normalizeMotionSpeed,
  normalizeRadiusScale,
  normalizeSidebarStyle,
  normalizeSurfaceTone,
  normalizeThemePresetId,
  resolveGlassBaseRgb,
  resolveRadiusPx,
  type RadiusScaleId,
  type SidebarStyleId,
  type SurfaceToneId,
  type ThemePresetId,
  type WallpaperMotionSpeed,
} from "./customTheme.js";

export interface WallpaperSettings {
  /** 关闭时壁纸层不渲染，保持原生高对比纯色画布。 */
  enabled: boolean;
  /** ZKALI_WALLPAPERS 中的条目 id，或 CUSTOM_WALLPAPER_ID 表示使用自定义导入媒体。 */
  id: string;
  /**
   * 遗留兼容字段（旧版 localStorage 小图片 data URL）。
   * 新导入的图片与 MP4/WebM 动态视频统一持久化到 IndexedDB（customMediaId）。
   */
  customDataUrl: string | null;
  /** IndexedDB 自定义媒体 ID（支持图片与循环视频）。 */
  customMediaId: string | null;
  /** IndexedDB 自定义媒体类型。 */
  customMediaType: "image" | "video" | null;
  /** 背景壁纸高斯模糊半径 px（0-40）。 */
  blurPx: number;
  /** 背景柔和遮罩强度（0-95），平衡景深清晰度与前景可读性。 */
  scrimPercent: number;
  /** 沉浸式毛玻璃面板不透明度（20-95，默认 60%，越低越通透）。 */
  glassOpacity: number;
  /** 沉浸式毛玻璃 backdrop-filter 模糊强度 px（0-32，默认 22px）。 */
  glassBlurPx: number;
  /** 侧栏样式：matte = FileOS 风格实体画框侧栏（推荐），glass = 全窗毛玻璃穿透。 */
  sidebarStyle: SidebarStyleId;
  /** 动态壁纸运行速率（0 静止 / 0.5 舒缓 / 1 标准 / 1.5 灵动）。 */
  motionSpeed: WallpaperMotionSpeed;
  /** 当前主题预设 ID（含 custom 自定义态）。 */
  themePreset: ThemePresetId;
  /** 自定义主强调色（#RRGGBB）。 */
  accentColor: string;
  /** 自定义表面色调（中性石墨 / 深邃石板 / 曜石黑 / 暖炭灰）。 */
  surfaceTone: SurfaceToneId;
  /** 面板与输入框圆角风格。 */
  radiusScale: RadiusScaleId;
}

export const WALLPAPER_SETTINGS_STORAGE_KEY = "zkali-wallpaper-settings";
export const WALLPAPER_ENABLED_CLASS = "zkali-wallpaper";
export const WALLPAPER_SIDEBAR_GLASS_CLASS = "zkali-sidebar-glass";
export const WALLPAPER_SIDEBAR_MATTE_CLASS = "zkali-sidebar-matte";
export const CUSTOM_ACCENT_CLASS = "zkali-custom-accent";

export const DEFAULT_WALLPAPER_SETTINGS: WallpaperSettings = {
  // 默认保持原生高对比画布开箱即用；用户可在侧栏菜单或「设置 → 外观」一键开启「云巅沉浸」等主题。
  enabled: false,
  id: "storm-hill",
  customDataUrl: null,
  customMediaId: null,
  customMediaType: null,
  blurPx: 0,
  scrimPercent: 18,
  glassOpacity: 60,
  glassBlurPx: 22,
  sidebarStyle: "matte",
  motionSpeed: 1,
  themePreset: "obsidian-default",
  accentColor: "#10A37F",
  surfaceTone: "neutral",
  radiusScale: "default",
};

export function normalizeWallpaperSettings(raw: unknown): WallpaperSettings {
  const source = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const clamp = (v: unknown, lo: number, hi: number, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

  const customMediaType =
    source.customMediaType === "video" || source.customMediaType === "image"
      ? source.customMediaType
      : null;

  return {
    enabled:
      typeof source.enabled === "boolean" ? source.enabled : DEFAULT_WALLPAPER_SETTINGS.enabled,
    id:
      typeof source.id === "string" && source.id.trim().length > 0
        ? source.id.trim()
        : DEFAULT_WALLPAPER_SETTINGS.id,
    customDataUrl:
      typeof source.customDataUrl === "string" && source.customDataUrl.startsWith("data:image/")
        ? source.customDataUrl
        : null,
    customMediaId:
      typeof source.customMediaId === "string" && source.customMediaId.trim().length > 0
        ? source.customMediaId.trim()
        : null,
    customMediaType,
    blurPx: clamp(source.blurPx, 0, 40, DEFAULT_WALLPAPER_SETTINGS.blurPx),
    scrimPercent: clamp(source.scrimPercent, 0, 95, DEFAULT_WALLPAPER_SETTINGS.scrimPercent),
    glassOpacity: clamp(source.glassOpacity, 20, 95, DEFAULT_WALLPAPER_SETTINGS.glassOpacity),
    glassBlurPx: clamp(source.glassBlurPx, 0, 32, DEFAULT_WALLPAPER_SETTINGS.glassBlurPx),
    sidebarStyle: normalizeSidebarStyle(source.sidebarStyle),
    motionSpeed: normalizeMotionSpeed(source.motionSpeed),
    themePreset: normalizeThemePresetId(source.themePreset),
    accentColor: normalizeHexColor(source.accentColor, DEFAULT_WALLPAPER_SETTINGS.accentColor),
    surfaceTone: normalizeSurfaceTone(source.surfaceTone),
    radiusScale: normalizeRadiusScale(source.radiusScale),
  };
}

export function loadWallpaperSettings(
  read: (key: string) => string | null,
): WallpaperSettings {
  try {
    const raw = read(WALLPAPER_SETTINGS_STORAGE_KEY);
    return normalizeWallpaperSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_WALLPAPER_SETTINGS };
  }
}

/** 将壁纸、毛玻璃透明度、表面色调、强调色与圆角令牌同步到 documentElement。 */
export function applyWallpaperSettings(settings: WallpaperSettings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const tone = resolveGlassBaseRgb(settings.surfaceTone);
  const radii = resolveRadiusPx(settings.radiusScale);

  root.classList.toggle(WALLPAPER_ENABLED_CLASS, settings.enabled);
  root.classList.toggle(
    WALLPAPER_SIDEBAR_GLASS_CLASS,
    settings.enabled && settings.sidebarStyle === "glass",
  );
  root.classList.toggle(
    WALLPAPER_SIDEBAR_MATTE_CLASS,
    settings.enabled && settings.sidebarStyle === "matte",
  );
  const hasCustomAccent =
    settings.themePreset !== "obsidian-default" ||
    settings.accentColor.toUpperCase() !== DEFAULT_WALLPAPER_SETTINGS.accentColor;
  root.classList.toggle(CUSTOM_ACCENT_CLASS, hasCustomAccent);

  root.dataset.zkaliRadius = settings.radiusScale;
  root.dataset.zkaliSurfaceTone = settings.surfaceTone;

  root.style.setProperty("--zkali-wallpaper-scrim", String(settings.scrimPercent / 100));
  root.style.setProperty("--zkali-wallpaper-blur", `${settings.blurPx}px`);
  root.style.setProperty("--zk-glass-opacity", String(settings.glassOpacity / 100));
  root.style.setProperty("--zk-glass-blur", `${settings.glassBlurPx}px`);
  root.style.setProperty("--zk-glass-rgb-dark", tone.darkRgb);
  root.style.setProperty("--zk-glass-rgb-light", tone.lightRgb);
  root.style.setProperty("--zk-sidebar-matte-dark", tone.darkSidebarBg);
  root.style.setProperty("--zk-sidebar-matte-light", tone.lightSidebarBg);
  root.style.setProperty("--zk-custom-accent", settings.accentColor);
  root.style.setProperty("--zk-composer-radius-outer", radii.composerOuter);
  root.style.setProperty("--zk-composer-radius-inner", radii.composerInner);
  root.style.setProperty("--zk-panel-radius", radii.panel);
}
