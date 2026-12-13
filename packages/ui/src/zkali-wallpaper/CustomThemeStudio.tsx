import { Check, Download, RotateCcw, Sparkles, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button.js";
import { Card, CardContent } from "@/components/ui/card.js";
import { cn } from "@/components/lib/utils.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { logger } from "@/logger.js";
import { SettingsRow } from "@/settings/SettingsPageParts.js";
import { useZCodeStore } from "@/store/StoreProvider.js";
import type { Theme } from "@/useTheme.js";
import {
  parseImportedThemeJson,
  ZKALI_ACCENT_SWATCHES,
  ZKALI_THEME_PRESETS,
  type ExportedZkaliThemePayload,
  type RadiusScaleId,
  type SidebarStyleId,
  type SurfaceToneId,
  type ZkaliThemePreset,
} from "./customTheme.js";
import { DEFAULT_WALLPAPER_SETTINGS } from "./wallpaperSettings.js";

const SURFACE_TONE_OPTIONS: ReadonlyArray<{ id: SurfaceToneId; zh: string; en: string }> = [
  { id: "neutral", zh: "中性", en: "Neutral" },
  { id: "slate", zh: "石板", en: "Slate" },
  { id: "obsidian", zh: "曜石", en: "Obsidian" },
  { id: "warm", zh: "暖灰", en: "Warm" },
];

const SIDEBAR_STYLE_OPTIONS: ReadonlyArray<{ id: SidebarStyleId; zh: string; en: string }> = [
  { id: "matte", zh: "实体画框", en: "Matte Frame" },
  { id: "glass", zh: "毛玻璃穿透", en: "Frosted Glass" },
];

const RADIUS_SCALE_OPTIONS: ReadonlyArray<{ id: RadiusScaleId; zh: string; en: string }> = [
  { id: "compact", zh: "紧凑", en: "Compact" },
  { id: "default", zh: "标准", en: "Default" },
  { id: "soft", zh: "柔和", en: "Soft" },
];

/**
 * ZkaliCode 自定义主题工作室：
 * - 6 套精选沉浸式/专业主题预设（一键联动配色、玻璃透明度、侧栏画框与匹配动态壁纸）
 * - 主强调色自定义（预设色点 + 原生取色器）、表面色调、侧栏画框/穿透、圆角档位
 * - 支持自定义主题 JSON 导出 / 导入与一键还原默认
 */
export function CustomThemeStudio({
  onThemeChange,
}: {
  onThemeChange?: (theme: Theme) => void;
}) {
  const { locale } = useZCodeIntl();
  const isZh = locale.toLowerCase().startsWith("zh");
  const settings = useZCodeStore((state) => state.wallpaperSettings);
  const setSettings = useZCodeStore((state) => state.setWallpaperSettings);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [importMessage, setImportMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(
    null,
  );

  const applyPreset = (preset: ZkaliThemePreset) => {
    setImportMessage(null);
    setSettings(preset.patch);
    if (onThemeChange) {
      onThemeChange(preset.recommendedColorMode === "light" ? "zai-light" : "zai-dark");
    }
  };

  const handleExportTheme = () => {
    const payload: ExportedZkaliThemePayload = {
      schema: "zkalicode-theme/v1",
      exportedAt: new Date().toISOString(),
      themePreset: settings.themePreset,
      accentColor: settings.accentColor,
      surfaceTone: settings.surfaceTone,
      sidebarStyle: settings.sidebarStyle,
      radiusScale: settings.radiusScale,
      enabled: settings.enabled,
      wallpaperId: settings.id,
      glassOpacity: settings.glassOpacity,
      glassBlurPx: settings.glassBlurPx,
      scrimPercent: settings.scrimPercent,
      blurPx: settings.blurPx,
      motionSpeed: settings.motionSpeed,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zkalicode-theme-${settings.themePreset}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportTheme = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedThemeJson(text);
      setSettings({
        themePreset: "custom",
        ...(parsed.accentColor !== undefined ? { accentColor: parsed.accentColor } : {}),
        ...(parsed.surfaceTone !== undefined ? { surfaceTone: parsed.surfaceTone } : {}),
        ...(parsed.sidebarStyle !== undefined ? { sidebarStyle: parsed.sidebarStyle } : {}),
        ...(parsed.radiusScale !== undefined ? { radiusScale: parsed.radiusScale } : {}),
        ...(parsed.enabled !== undefined ? { enabled: parsed.enabled } : {}),
        ...(parsed.wallpaperId !== undefined ? { id: parsed.wallpaperId } : {}),
        ...(parsed.glassOpacity !== undefined ? { glassOpacity: parsed.glassOpacity } : {}),
        ...(parsed.glassBlurPx !== undefined ? { glassBlurPx: parsed.glassBlurPx } : {}),
        ...(parsed.scrimPercent !== undefined ? { scrimPercent: parsed.scrimPercent } : {}),
        ...(parsed.blurPx !== undefined ? { blurPx: parsed.blurPx } : {}),
        ...(parsed.motionSpeed !== undefined ? { motionSpeed: parsed.motionSpeed } : {}),
      });
      setImportMessage({
        kind: "ok",
        text: isZh ? "自定义主题已导入并实时生效。" : "Custom theme imported and applied.",
      });
    } catch (error) {
      logger.warn("[custom-theme] 导入主题 JSON 失败", error);
      setImportMessage({
        kind: "error",
        text: isZh
          ? "主题文件解析失败，请确认为合法的 ZkaliCode JSON 主题配置。"
          : "Could not parse theme JSON. Please select a valid ZkaliCode theme file.",
      });
    }
  };

  const handleResetTheme = () => {
    setImportMessage(null);
    setSettings({
      ...DEFAULT_WALLPAPER_SETTINGS,
      customDataUrl: settings.customDataUrl,
      customMediaId: settings.customMediaId,
      customMediaType: settings.customMediaType,
    });
  };

  return (
    <div data-testid="zkalicode-custom-theme-studio" className="min-w-0 space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-ui-lg font-semibold text-foreground">
          <Sparkles className="size-4 text-zk-emerald" />
          <span>{isZh ? "沉浸式主题与自定义配色" : "Immersive Themes & Custom Palette"}</span>
        </h3>
        <p className="mt-1 text-ui-base leading-6 text-foreground-subtle">
          {isZh
            ? "一键切换精选沉浸式桌面主题（含实体画框毛玻璃风格），或自由定制强调色、表面色调、玻璃透明度与主题 JSON 导入导出。"
            : "Switch curated immersive desktop themes (including matte-frame smoked glass) or customize accent color, surface tone, glass translucency, and JSON theme profiles."}
        </p>
      </div>

      <Card className="border border-border bg-card py-0 shadow-none">
        <CardContent className="space-y-0 px-0">
          {/* 1. 6 套沉浸主题预设卡片 */}
          <div className="px-4 py-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {ZKALI_THEME_PRESETS.map((preset) => {
                const active = settings.themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`zkalicode-theme-preset-${preset.id}`}
                    aria-pressed={active}
                    onClick={() => applyPreset(preset)}
                    className={cn(
                      "group flex flex-col justify-between rounded-xl border p-3 text-left transition-colors duration-150",
                      active
                        ? "border-zk-emerald bg-surface shadow-xs"
                        : "border-border/80 bg-background/45 hover:border-border-hover hover:bg-surface/65",
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {preset.swatches.map((color, idx) => (
                            <span
                              key={`${preset.id}-${idx}`}
                              aria-hidden="true"
                              className="size-3.5 rounded-full border border-white/20 shadow-2xs"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                        {active ? (
                          <span className="inline-flex size-4.5 items-center justify-center rounded-full bg-zk-emerald text-white">
                            <Check className="size-3" />
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2.5 text-ui-sm font-semibold text-foreground">
                        {isZh ? preset.nameZh : preset.nameEn}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-ui-xs leading-relaxed text-foreground-subtle">
                        {isZh ? preset.descriptionZh : preset.descriptionEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. 自定义主强调色 */}
          <SettingsRow
            label={isZh ? "主强调色" : "Accent color"}
            description={
              isZh
                ? "自定义选中态、聚焦边框、遥测高亮与活动指示器色相。"
                : "Customize active indicators, focus borders, and telemetry accent hue."
            }
            control={
              <div className="flex flex-wrap items-center gap-2">
                {ZKALI_ACCENT_SWATCHES.map((swatch) => {
                  const selected = settings.accentColor.toUpperCase() === swatch.hex.toUpperCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={isZh ? swatch.labelZh : swatch.labelEn}
                      aria-label={isZh ? swatch.labelZh : swatch.labelEn}
                      aria-pressed={selected}
                      onClick={() =>
                        setSettings({ accentColor: swatch.hex, themePreset: "custom" })
                      }
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border transition-transform duration-150 hover:scale-105",
                        selected ? "border-foreground ring-2 ring-foreground/20" : "border-white/25",
                      )}
                      style={{ backgroundColor: swatch.hex }}
                    >
                      {selected ? <Check className="size-3 text-white drop-shadow-xs" /> : null}
                    </button>
                  );
                })}
                <label className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background/70 px-2 font-mono text-ui-xs text-foreground-subtle hover:border-border-hover hover:text-foreground">
                  <input
                    type="color"
                    aria-label={isZh ? "自定义强调色" : "Custom accent color"}
                    value={settings.accentColor}
                    onChange={(event) =>
                      setSettings({
                        accentColor: event.currentTarget.value.toUpperCase(),
                        themePreset: "custom",
                      })
                    }
                    className="size-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>{settings.accentColor}</span>
                </label>
              </div>
            }
          />

          {/* 3. 表面色调 */}
          <SettingsRow
            label={isZh ? "玻璃与表面色调" : "Surface & glass tint"}
            description={
              isZh
                ? "调整画框与熏黑/浅色毛玻璃的底层中性色温。"
                : "Adjust the neutral base tint of gallery frames and smoked glass cards."
            }
            control={
              <div
                role="radiogroup"
                aria-label={isZh ? "玻璃与表面色调" : "Surface & glass tint"}
                className="inline-flex rounded-lg border border-border bg-background/60 p-0.5"
              >
                {SURFACE_TONE_OPTIONS.map((opt) => {
                  const active = settings.surfaceTone === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSettings({ surfaceTone: opt.id, themePreset: "custom" })}
                      className={cn(
                        "whitespace-nowrap rounded-md px-2.5 py-1 text-ui-xs font-medium transition-colors duration-150",
                        active
                          ? "bg-surface text-foreground shadow-2xs"
                          : "text-foreground-subtle hover:text-foreground",
                      )}
                    >
                      {isZh ? opt.zh : opt.en}
                    </button>
                  );
                })}
              </div>
            }
          />

          {/* 4. 侧栏风格（实体画框 vs 毛玻璃穿透） */}
          <SettingsRow
            label={isZh ? "侧栏沉浸样式" : "Sidebar immersion style"}
            description={
              isZh
                ? "实体画框保持左侧导航沉稳高对比、主视口居中展示风景；毛玻璃穿透让壁纸流淌至整窗。"
                : "Matte frame keeps sidebar crisp and frames the scenic viewport; frosted glass extends wallpaper edge-to-edge."
            }
            control={
              <div
                role="radiogroup"
                aria-label={isZh ? "侧栏沉浸样式" : "Sidebar immersion style"}
                className="inline-flex rounded-lg border border-border bg-background/60 p-0.5"
              >
                {SIDEBAR_STYLE_OPTIONS.map((opt) => {
                  const active = settings.sidebarStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`zkalicode-sidebar-style-${opt.id}`}
                      onClick={() => setSettings({ sidebarStyle: opt.id, themePreset: "custom" })}
                      className={cn(
                        "whitespace-nowrap rounded-md px-2.5 py-1 text-ui-xs font-medium transition-colors duration-150",
                        active
                          ? "bg-surface text-foreground shadow-2xs"
                          : "text-foreground-subtle hover:text-foreground",
                      )}
                    >
                      {isZh ? opt.zh : opt.en}
                    </button>
                  );
                })}
              </div>
            }
          />

          {/* 5. 圆角风格 */}
          <SettingsRow
            label={isZh ? "界面圆角风格" : "Corner radius"}
            description={
              isZh
                ? "同步调整悬浮输入框与主画布视口圆角曲率。"
                : "Tune curvature across the floating composer and viewport frame."
            }
            control={
              <div
                role="radiogroup"
                aria-label={isZh ? "界面圆角风格" : "Corner radius"}
                className="inline-flex rounded-lg border border-border bg-background/60 p-0.5"
              >
                {RADIUS_SCALE_OPTIONS.map((opt) => {
                  const active = settings.radiusScale === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSettings({ radiusScale: opt.id, themePreset: "custom" })}
                      className={cn(
                        "whitespace-nowrap rounded-md px-2.5 py-1 text-ui-xs font-medium transition-colors duration-150",
                        active
                          ? "bg-surface text-foreground shadow-2xs"
                          : "text-foreground-subtle hover:text-foreground",
                      )}
                    >
                      {isZh ? opt.zh : opt.en}
                    </button>
                  );
                })}
              </div>
            }
          />

          {/* 6. 主题导入 / 导出 / 恢复默认 */}
          <SettingsRow
            label={isZh ? "自定义主题配置" : "Theme profile JSON"}
            description={
              importMessage
                ? importMessage.text
                : isZh
                  ? "导出当前主题与透明度参数供团队共享，或导入他人分享的主题配置。"
                  : "Export your custom theme and glass settings as JSON, or import a shared profile."
            }
            control={
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    void handleImportTheme(file);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="whitespace-nowrap px-2.5"
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload className="size-3.5" />
                  <span>{isZh ? "导入" : "Import"}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="whitespace-nowrap px-2.5"
                  onClick={handleExportTheme}
                >
                  <Download className="size-3.5" />
                  <span>{isZh ? "导出" : "Export"}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="whitespace-nowrap px-2"
                  onClick={handleResetTheme}
                >
                  <RotateCcw className="size-3.5" />
                  <span>{isZh ? "重置" : "Reset"}</span>
                </Button>
              </div>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
