import { Film, Image as ImageIcon, Sparkles, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button.js";
import { Card, CardContent } from "@/components/ui/card.js";
import { Switch } from "@/components/ui/switch.js";
import { cn } from "@/components/lib/utils.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { logger } from "@/logger.js";
import { SettingsRangeControl, SettingsRow } from "@/settings/SettingsPageParts.js";
import { useZCodeStore } from "@/store/StoreProvider.js";
import type { Theme } from "@/useTheme.js";
import { CustomThemeStudio } from "./CustomThemeStudio.js";
import {
  deleteCustomWallpaperMedia,
  listCustomWallpaperMedia,
  saveCustomWallpaperMedia,
  type CustomWallpaperMediaMeta,
} from "./customMediaStorage.js";
import type { WallpaperMotionSpeed } from "./customTheme.js";
import {
  CUSTOM_WALLPAPER_ID,
  ZKALI_DYNAMIC_WALLPAPERS,
  ZKALI_STATIC_WALLPAPERS,
} from "./wallpapers.js";

const WALLPAPER_MEDIA_ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml,video/mp4,video/webm,.mp4,.webm";

type GalleryTab = "dynamic" | "static" | "custom";

const MOTION_SPEED_OPTIONS: ReadonlyArray<{
  value: WallpaperMotionSpeed;
  zh: string;
  en: string;
}> = [
  { value: 0, zh: "静止", en: "Paused" },
  { value: 0.5, zh: "舒缓", en: "0.5×" },
  { value: 1, zh: "标准", en: "1×" },
  { value: 1.5, zh: "灵动", en: "1.5×" },
];

/**
 * 外观设置中的「沉浸主题 + 动态壁纸与透明度调节」主面板：
 * - 上半区：CustomThemeStudio（6 套精选主题预设、强调色、表面色调、画框/穿透侧栏、圆角与 JSON 导入导出）
 * - 下半区：6 款内置 60fps 动态沉浸壁纸、8 款静态壁纸、本地图片/MP4/WebM 自定义库（IndexedDB 持久化）
 *   以及玻璃面板透明度、毛玻璃模糊、遮罩浓度、壁纸虚化与动态速率实时滑杆。
 */
export function WallpaperSection({
  onThemeChange,
}: {
  onThemeChange?: (theme: Theme) => void;
}) {
  const { locale } = useZCodeIntl();
  const isZh = locale.toLowerCase().startsWith("zh");
  const settings = useZCodeStore((state) => state.wallpaperSettings);
  const setSettings = useZCodeStore((state) => state.setWallpaperSettings);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [galleryTab, setGalleryTab] = useState<GalleryTab>(() => {
    if (settings.id === CUSTOM_WALLPAPER_ID) return "custom";
    if (ZKALI_STATIC_WALLPAPERS.some((item) => item.id === settings.id)) return "static";
    return "dynamic";
  });
  const [customItems, setCustomItems] = useState<CustomWallpaperMediaMeta[]>([]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    void listCustomWallpaperMedia().then((items) => {
      if (!disposed) setCustomItems(items);
    });
    return () => {
      disposed = true;
    };
  }, []);

  const handleFilePicked = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    setImportError(null);
    try {
      const saved = await saveCustomWallpaperMedia(file);
      setCustomItems((prev) => [saved, ...prev.filter((item) => item.id !== saved.id)]);
      setGalleryTab("custom");
      setSettings({
        enabled: true,
        id: CUSTOM_WALLPAPER_ID,
        customMediaId: saved.id,
        customMediaType: saved.kind,
        themePreset: "custom",
      });
    } catch (error) {
      logger.warn("[zkali-wallpaper] 自定义壁纸媒体导入失败", error);
      const rawMsg = error instanceof Error ? error.message : "";
      setImportError(
        rawMsg.includes("50MB")
          ? isZh
            ? "文件超过 50MB 限制，请压缩后再导入。"
            : "File exceeds the 50 MB limit."
          : isZh
            ? "无法解码该媒体文件，请选择 PNG / JPG / WebP / GIF / MP4 / WebM 文件。"
            : "Failed to decode media. Pick a PNG, JPG, WebP, GIF, MP4, or WebM file.",
      );
    } finally {
      setImporting(false);
    }
  };

  const handleDeleteCustomItem = async (itemId: string) => {
    await deleteCustomWallpaperMedia(itemId);
    const remaining = customItems.filter((item) => item.id !== itemId);
    setCustomItems(remaining);
    if (settings.id === CUSTOM_WALLPAPER_ID && settings.customMediaId === itemId) {
      const fallback = remaining[0];
      if (fallback) {
        setSettings({
          customMediaId: fallback.id,
          customMediaType: fallback.kind,
        });
      } else {
        setSettings({
          id: ZKALI_DYNAMIC_WALLPAPERS[0]?.id ?? "storm-hill",
          customMediaId: null,
          customMediaType: null,
        });
      }
    }
  };

  const handleDeleteLegacyCustom = () => {
    setSettings({
      customDataUrl: null,
      ...(settings.id === CUSTOM_WALLPAPER_ID && !settings.customMediaId
        ? { id: ZKALI_DYNAMIC_WALLPAPERS[0]?.id ?? "storm-hill" }
        : {}),
    });
  };

  const customCount = customItems.length + (settings.customDataUrl ? 1 : 0);

  return (
    <div className="min-w-0 space-y-6">
      <CustomThemeStudio onThemeChange={onThemeChange} />

      <div data-testid="zkalicode-wallpaper-section" className="min-w-0 space-y-3">
        <div>
          <h3 className="flex items-center gap-2 text-ui-lg font-semibold text-foreground">
            <ImageIcon className="size-4 text-zk-cyan" />
            <span>{isZh ? "动态沉浸壁纸与玻璃透明度" : "Live Immersive Wallpapers & Translucency"}</span>
          </h3>
          <p className="mt-1 text-ui-base leading-6 text-foreground-subtle">
            {isZh
              ? "内置 6 款 60fps 动态沉浸壁纸与 8 款静态艺术壁纸，支持导入本地高清图片或循环 MP4/WebM 动态视频，并实时调节玻璃透明度与动效速率。"
              : "6 built-in 60fps live animated wallpapers, 8 static art pieces, local image or looping MP4/WebM video import, and live translucency sliders."}
          </p>
        </div>

        <Card className="border border-border bg-card py-0 shadow-none">
          <CardContent className="space-y-0 px-0">
            <SettingsRow
              label={isZh ? "启用沉浸式动态壁纸" : "Enable immersive wallpaper"}
              description={
                isZh
                  ? "开启后主视口呈现动态风景或自定义壁纸，悬浮输入框与卡片自动切换为可调透明度毛玻璃。"
                  : "Reveal live scenic or custom wallpapers inside the workspace with adjustable frosted glass surfaces."
              }
              control={
                <Switch
                  data-testid="zkalicode-wallpaper-enable-switch"
                  checked={settings.enabled}
                  onCheckedChange={(enabled) => setSettings({ enabled })}
                />
              }
            />

            {/* 分类画廊 + 本地图片/视频导入 */}
            <div className="border-t border-border px-4 py-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label={isZh ? "壁纸分类" : "Wallpaper category"}
                  className="inline-flex rounded-lg border border-border bg-background/60 p-0.5"
                >
                  {(
                    [
                      {
                        id: "dynamic" as const,
                        label: isZh
                          ? `动态沉浸 (${ZKALI_DYNAMIC_WALLPAPERS.length})`
                          : `Live (${ZKALI_DYNAMIC_WALLPAPERS.length})`,
                      },
                      {
                        id: "static" as const,
                        label: isZh
                          ? `静态艺术 (${ZKALI_STATIC_WALLPAPERS.length})`
                          : `Static (${ZKALI_STATIC_WALLPAPERS.length})`,
                      },
                      {
                        id: "custom" as const,
                        label: isZh ? `自定义导入 (${customCount})` : `Custom (${customCount})`,
                      },
                    ] as const
                  ).map((tab) => {
                    const active = galleryTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`zkalicode-wallpaper-tab-${tab.id}`}
                        onClick={() => setGalleryTab(tab.id)}
                        className={cn(
                          "rounded-md px-3 py-1 text-ui-xs font-medium transition-colors duration-150",
                          active
                            ? "bg-surface text-foreground shadow-2xs"
                            : "text-foreground-subtle hover:text-foreground",
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={WALLPAPER_MEDIA_ACCEPT}
                    className="hidden"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      void handleFilePicked(file);
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="zkalicode-wallpaper-import-button"
                    disabled={importing}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="size-3.5" />
                    <span>
                      {importing
                        ? isZh
                          ? "正在导入…"
                          : "Importing…"
                        : isZh
                          ? "导入图片 / MP4 动态壁纸"
                          : "Import Image / Video"}
                    </span>
                  </Button>
                </div>
              </div>

              {importError ? (
                <p role="alert" className="mb-3 text-ui-xs text-destructive">
                  {importError}
                </p>
              ) : null}

              {galleryTab === "dynamic" ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {ZKALI_DYNAMIC_WALLPAPERS.map((wallpaper) => {
                    const active = settings.enabled && settings.id === wallpaper.id;
                    return (
                      <button
                        key={wallpaper.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`zkalicode-wallpaper-tile-${wallpaper.id}`}
                        onClick={() =>
                          setSettings({
                            enabled: true,
                            id: wallpaper.id,
                            themePreset: "custom",
                          })
                        }
                        className={cn(
                          "group relative aspect-video overflow-hidden rounded-xl border-2 text-left transition-colors duration-150",
                          active
                            ? "border-zk-emerald ring-2 ring-zk-emerald/25"
                            : "border-border/70 hover:border-foreground/40",
                        )}
                        style={{
                          backgroundColor: wallpaper.baseColor,
                          backgroundImage: wallpaper.previewGradient,
                        }}
                      >
                        {wallpaper.url ? (
                          <img
                            src={wallpaper.url}
                            alt=""
                            draggable={false}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : null}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/82 via-black/48 to-transparent px-3 pb-2.5 pt-7">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-ui-sm font-semibold text-white">
                              {isZh ? wallpaper.nameZh : wallpaper.nameEn}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                              <Sparkles className="size-2.5" />
                              {isZh ? "动态" : "Live"}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-white/78">
                            {isZh ? wallpaper.taglineZh : wallpaper.taglineEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {galleryTab === "static" ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {ZKALI_STATIC_WALLPAPERS.map((wallpaper) => {
                    const active = settings.enabled && settings.id === wallpaper.id;
                    return (
                      <button
                        key={wallpaper.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`zkalicode-wallpaper-tile-${wallpaper.id}`}
                        onClick={() =>
                          setSettings({
                            enabled: true,
                            id: wallpaper.id,
                            themePreset: "custom",
                          })
                        }
                        className={cn(
                          "group relative aspect-video overflow-hidden rounded-xl border-2 text-left transition-colors duration-150",
                          active
                            ? "border-zk-emerald ring-2 ring-zk-emerald/25"
                            : "border-border/70 hover:border-foreground/40",
                        )}
                        style={{ backgroundColor: wallpaper.baseColor }}
                      >
                        {wallpaper.url ? (
                          <img
                            src={wallpaper.url}
                            alt=""
                            draggable={false}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : null}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/78 via-black/35 to-transparent px-2.5 pb-1.5 pt-5">
                          <span className="block truncate text-ui-xs font-medium text-white">
                            {isZh ? wallpaper.nameZh : wallpaper.nameEn}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {galleryTab === "custom" ? (
                customCount === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/40 px-6 py-8 text-center">
                    <Film className="size-6 text-foreground-subtlest" />
                    <div className="mt-2 text-ui-sm font-medium text-foreground">
                      {isZh ? "尚未导入自定义壁纸" : "No custom wallpapers imported yet"}
                    </div>
                    <p className="mt-1 max-w-md text-ui-xs text-foreground-subtle">
                      {isZh
                        ? "支持本地高清图片（PNG / JPG / WebP / GIF / AVIF）与无声循环动态视频（MP4 / WebM，单个最大 50MB），仅保存在本机 IndexedDB 中。"
                        : "Import local images (PNG, JPG, WebP, GIF, AVIF) or looping videos (MP4, WebM up to 50 MB). Stored locally in IndexedDB."}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      disabled={importing}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="size-3.5" />
                      <span>{isZh ? "选择本地文件" : "Choose Local File"}</span>
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {customItems.map((item) => {
                      const active =
                        settings.enabled &&
                        settings.id === CUSTOM_WALLPAPER_ID &&
                        settings.customMediaId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "group relative aspect-video overflow-hidden rounded-xl border-2 transition-colors duration-150",
                            active
                              ? "border-zk-emerald ring-2 ring-zk-emerald/25"
                              : "border-border/70 hover:border-foreground/40",
                          )}
                        >
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setSettings({
                                enabled: true,
                                id: CUSTOM_WALLPAPER_ID,
                                customMediaId: item.id,
                                customMediaType: item.kind,
                                themePreset: "custom",
                              })
                            }
                            className="h-full w-full text-left"
                          >
                            {item.thumbnailDataUrl ? (
                              <img
                                src={item.thumbnailDataUrl}
                                alt=""
                                draggable={false}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-surface text-foreground-subtlest">
                                <Film className="size-6" />
                              </div>
                            )}
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/82 via-black/40 to-transparent px-3 pb-2 pt-6">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-ui-xs font-medium text-white">
                                  {item.name}
                                </span>
                                <span className="shrink-0 rounded-full bg-white/18 px-1.5 py-0.5 text-[10px] font-medium text-white">
                                  {item.kind === "video"
                                    ? isZh
                                      ? "动态视频"
                                      : "Video"
                                    : isZh
                                      ? "图片"
                                      : "Image"}
                                </span>
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label={isZh ? "删除自定义壁纸" : "Delete custom wallpaper"}
                            onClick={() => void handleDeleteCustomItem(item.id)}
                            className="absolute right-2 top-2 inline-flex size-6 items-center justify-center rounded-full bg-black/65 text-white opacity-0 transition-opacity duration-150 hover:bg-destructive group-hover:opacity-100"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      );
                    })}
                    {settings.customDataUrl ? (
                      <div
                        className={cn(
                          "group relative aspect-video overflow-hidden rounded-xl border-2 transition-colors duration-150",
                          settings.enabled &&
                            settings.id === CUSTOM_WALLPAPER_ID &&
                            !settings.customMediaId
                            ? "border-zk-emerald ring-2 ring-zk-emerald/25"
                            : "border-border/70 hover:border-foreground/40",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSettings({
                              enabled: true,
                              id: CUSTOM_WALLPAPER_ID,
                              customMediaId: null,
                              customMediaType: "image",
                            })
                          }
                          className="h-full w-full"
                        >
                          <img
                            src={settings.customDataUrl}
                            alt=""
                            draggable={false}
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          aria-label={isZh ? "移除旧版自定义壁纸" : "Remove legacy custom wallpaper"}
                          onClick={handleDeleteLegacyCustom}
                          className="absolute right-2 top-2 inline-flex size-6 items-center justify-center rounded-full bg-black/65 text-white opacity-0 transition-opacity duration-150 hover:bg-destructive group-hover:opacity-100"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                )
              ) : null}
            </div>

            {/* 5 组实时透明度、毛玻璃模糊、遮罩、虚化与动态速率调节 */}
            <SettingsRow
              label={isZh ? "玻璃面板不透明度" : "Glass panel opacity"}
              description={
                isZh
                  ? "实时调节输入框、消息气泡、快捷芯片与毛玻璃侧栏的透明通透度（数值越低越通透）。"
                  : "Adjust translucency of the floating composer, bubbles, quick pills, and glass sidebar."
              }
              control={
                <SettingsRangeControl
                  value={settings.glassOpacity}
                  min={20}
                  max={95}
                  step={1}
                  onChange={(glassOpacity) =>
                    setSettings({ glassOpacity, themePreset: "custom" })
                  }
                  valueLabel={`${settings.glassOpacity}%`}
                />
              }
            />

            <SettingsRow
              label={isZh ? "毛玻璃模糊强度" : "Glass frost blur"}
              description={
                isZh
                  ? "调节毛玻璃面板背部的实时高斯折射模糊半径（backdrop-filter）。"
                  : "Control backdrop blur diffusion behind translucent cards and composer."
              }
              control={
                <SettingsRangeControl
                  value={settings.glassBlurPx}
                  min={0}
                  max={32}
                  step={1}
                  onChange={(glassBlurPx) =>
                    setSettings({ glassBlurPx, themePreset: "custom" })
                  }
                  valueLabel={`${settings.glassBlurPx}px`}
                />
              }
            />

            <SettingsRow
              label={isZh ? "壁纸柔和遮罩" : "Wallpaper scrim"}
              description={
                isZh
                  ? "调节壁纸上方的电影感径向焦点遮罩，平衡背景景深清晰度与前景文字可读性。"
                  : "Balance wallpaper vividness against center-stage text readability."
              }
              control={
                <SettingsRangeControl
                  value={settings.scrimPercent}
                  min={0}
                  max={85}
                  step={5}
                  onChange={(scrimPercent) =>
                    setSettings({ scrimPercent, themePreset: "custom" })
                  }
                  valueLabel={`${settings.scrimPercent}%`}
                />
              }
            />

            <SettingsRow
              label={isZh ? "壁纸背景虚化" : "Wallpaper background blur"}
              description={
                isZh
                  ? "对壁纸本身施加高斯景深虚化，适合高亮或细节繁复的自定义导入图。"
                  : "Apply gaussian depth-of-field blur directly to the wallpaper layer."
              }
              control={
                <SettingsRangeControl
                  value={settings.blurPx}
                  min={0}
                  max={24}
                  step={1}
                  onChange={(blurPx) => setSettings({ blurPx, themePreset: "custom" })}
                  valueLabel={`${settings.blurPx}px`}
                />
              }
            />

            <SettingsRow
              label={isZh ? "动态壁纸速率" : "Live motion speed"}
              description={
                isZh
                  ? "调节实时动态壁纸粒子流光或导入 MP4/WebM 视频的运行速度，可随时设为静止省电。"
                  : "Control frame velocity for live shaders and imported looping videos, or pause completely."
              }
              control={
                <div
                  role="radiogroup"
                  aria-label={isZh ? "动态壁纸速率" : "Live motion speed"}
                  className="inline-flex rounded-lg border border-border bg-background/60 p-0.5"
                >
                  {MOTION_SPEED_OPTIONS.map((opt) => {
                    const active = settings.motionSpeed === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSettings({ motionSpeed: opt.value })}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-ui-xs font-medium transition-colors duration-150",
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
