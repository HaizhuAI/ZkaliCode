import { useZCodeStore } from "@/store/StoreProvider.js";
import { CUSTOM_WALLPAPER_ID, findWallpaper } from "./wallpapers.js";

/**
 * 全局壁纸层：挂在 RootShell 第一个子位，absolute 铺满窗口。
 * 浅色主题下采用白色半透明柔光遮罩、深色主题下采用黑色半透明护眼遮罩，
 * 避免在浅色/跟随系统自适应模式下叠加纯黑遮罩导致前景文字不可读。
 */
export function ZkaliWallpaperLayer() {
  const settings = useZCodeStore((state) => state.wallpaperSettings);
  const resolvedTheme = useZCodeStore((state) => state.resolvedTheme);
  if (!settings.enabled) return null;

  const wallpaper = findWallpaper(settings.id);
  const isCustom = settings.id === CUSTOM_WALLPAPER_ID;
  const src = isCustom ? settings.customDataUrl : wallpaper?.url;
  const isLight = resolvedTheme === "light";

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {src ? (
        <img
          src={src}
          alt=""
          draggable={false}
          className="h-full w-full object-cover"
          style={{
            backgroundColor: isLight ? "#f7f8fa" : (wallpaper?.baseColor ?? "#04090e"),
            filter: settings.blurPx > 0 ? `blur(${settings.blurPx}px)` : undefined,
            transform: settings.blurPx > 0 ? "scale(1.05)" : undefined,
          }}
        />
      ) : null}
      <div
        className={isLight ? "absolute inset-0 bg-white" : "absolute inset-0 bg-black"}
        style={{
          opacity: isLight
            ? Math.max(0.72, settings.scrimPercent / 100)
            : settings.scrimPercent / 100,
        }}
      />
    </div>
  );
}
