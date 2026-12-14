import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { useZCodeStore } from "@/store/StoreProvider.js";
import { LiveWallpaperCanvas } from "./LiveWallpaperCanvas.js";
import {
  resolveCustomWallpaperObjectUrl,
  type CustomWallpaperMediaKind,
} from "./customMediaStorage.js";
import type { WallpaperMotionSpeed } from "./customTheme.js";
import { CUSTOM_WALLPAPER_ID, findWallpaper } from "./wallpapers.js";

function CustomWallpaperMedia({
  mediaId,
  motionSpeed,
  style,
}: {
  mediaId: string;
  motionSpeed: WallpaperMotionSpeed;
  style: CSSProperties;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [media, setMedia] = useState<{
    url: string;
    kind: CustomWallpaperMediaKind;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;
    void resolveCustomWallpaperObjectUrl(mediaId).then((result) => {
      if (!result) return;
      // 快速切换时读取可能晚于卸载完成，此时也要释放本次读取产生的 URL。
      if (cancelled) {
        URL.revokeObjectURL(result.url);
        return;
      }
      url = result.url;
      setMedia(result);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [mediaId]);

  // 仅由本效果控制播放。原生 autoplay 可能在加载完成后再次启动已暂停的视频。
  useEffect(() => {
    const video = videoRef.current;
    if (!video || media?.kind !== "video") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPlayback = () => {
      if (document.hidden || reducedMotion.matches || motionSpeed === 0) {
        video.pause();
        return;
      }
      video.playbackRate = motionSpeed;
      void video.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", syncPlayback);
    reducedMotion.addEventListener("change", syncPlayback);
    syncPlayback();
    return () => {
      document.removeEventListener("visibilitychange", syncPlayback);
      reducedMotion.removeEventListener("change", syncPlayback);
      video.pause();
    };
  }, [media, motionSpeed]);

  if (!media) return null;
  const className = "h-full w-full object-cover";
  return media.kind === "video" ? (
    <video
      ref={videoRef}
      src={media.url}
      loop
      muted
      playsInline
      className={className}
      style={style}
    />
  ) : (
    <img src={media.url} alt="" draggable={false} className={className} style={style} />
  );
}

/**
 * 全局 / 视口级沉浸动态壁纸层：
 * - `scope="viewport"`：挂载在主对话圆角视口内（FileOS 同款实体画框居中构图，不因左侧栏发生构图偏移）
 * - `scope="window"`：挂载在 RootShell 全窗底层（毛玻璃侧栏全屏穿透态或设置实时预览态）
 * - 原生支持 6 款内置 60fps 动态沉浸壁纸、8 款静态艺术壁纸，以及 IndexedDB 导入的本地图片/MP4/WebM 动态视频壁纸
 */
export const ZkaliWallpaperLayer = memo(function ZkaliWallpaperLayer({
  scope = "window",
}: {
  scope?: "window" | "viewport";
}) {
  const settings = useZCodeStore((state) => state.wallpaperSettings);
  const resolvedTheme = useZCodeStore((state) => state.resolvedTheme);
  const isCustom = settings.id === CUSTOM_WALLPAPER_ID;
  const shouldRender =
    settings.enabled &&
    (scope === "viewport" ? settings.sidebarStyle === "matte" : settings.sidebarStyle === "glass");

  if (!shouldRender) return null;

  const wallpaper = findWallpaper(settings.id);
  const isLight = resolvedTheme === "light";
  const mediaStyle = {
    backgroundColor: isLight ? "#f4f6f9" : (wallpaper?.baseColor ?? "#0b0e14"),
    filter: settings.blurPx > 0 ? `blur(${settings.blurPx}px)` : undefined,
    transform: settings.blurPx > 0 ? "scale(1.06)" : undefined,
  };
  const imageUrl = isCustom ? settings.customDataUrl : wallpaper?.url;
  const liveEffect = !isCustom ? wallpaper?.liveEffect : undefined;
  const scrimAlpha = Math.max(0, Math.min(0.95, settings.scrimPercent / 100));

  return (
    <div
      data-zkali-wallpaper-layer={scope}
      data-zkali-wallpaper-id={settings.id}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* 1. 底层静态/风景底图或用户导入的本地循环视频 */}
      {isCustom && settings.customMediaId ? (
        <CustomWallpaperMedia
          key={settings.customMediaId}
          mediaId={settings.customMediaId}
          motionSpeed={settings.motionSpeed}
          style={mediaStyle}
        />
      ) : imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          draggable={false}
          className={
            liveEffect && settings.motionSpeed > 0
              ? "zk-wallpaper-ambient-drift h-full w-full object-cover"
              : "h-full w-full object-cover"
          }
          style={mediaStyle}
        />
      ) : null}

      {/* 2. 60fps 实时动态氛围 / 纯程序化 Canvas 层 */}
      {liveEffect ? (
        <LiveWallpaperCanvas
          effect={liveEffect}
          motionSpeed={settings.motionSpeed}
          isLight={isLight}
          className="absolute inset-0 h-full w-full"
        />
      ) : null}

      {/* 3. 自适应电影感柔和遮罩（中心焦点微暗/微亮护眼渐变 + 用户可调遮罩浓度） */}
      <div
        className="absolute inset-0 transition-opacity duration-200"
        style={{
          background: isLight
            ? `radial-gradient(ellipse 75% 65% at 50% 48%, rgba(255, 255, 255, ${Math.min(0.92, scrimAlpha + 0.16)}) 0%, rgba(248, 250, 252, ${scrimAlpha}) 100%)`
            : `radial-gradient(ellipse 75% 65% at 50% 48%, rgba(12, 16, 22, ${Math.min(0.92, scrimAlpha + 0.14)}) 0%, rgba(8, 11, 16, ${Math.max(0.04, scrimAlpha * 0.72)}) 100%)`,
        }}
      />
    </div>
  );
});
