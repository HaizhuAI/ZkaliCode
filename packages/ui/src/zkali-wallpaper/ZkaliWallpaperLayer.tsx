import { memo, useEffect, useRef, useState } from "react";
import { useZCodeStore } from "@/store/StoreProvider.js";
import { LiveWallpaperCanvas } from "./LiveWallpaperCanvas.js";
import {
  resolveCustomWallpaperObjectUrl,
  type CustomWallpaperMediaKind,
} from "./customMediaStorage.js";
import { CUSTOM_WALLPAPER_ID, findWallpaper } from "./wallpapers.js";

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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [customResolved, setCustomResolved] = useState<{
    id: string;
    url: string;
    kind: CustomWallpaperMediaKind;
  } | null>(null);

  const isCustom = settings.id === CUSTOM_WALLPAPER_ID;
  const shouldRender =
    settings.enabled &&
    (scope === "viewport"
      ? settings.sidebarStyle === "matte"
      : settings.sidebarStyle === "glass");

  useEffect(() => {
    if (!shouldRender || !isCustom || !settings.customMediaId) {
      setCustomResolved(null);
      return;
    }
    let cancelled = false;
    const mediaId = settings.customMediaId;
    void resolveCustomWallpaperObjectUrl(mediaId).then((result) => {
      if (cancelled) return;
      if (result) {
        setCustomResolved({ id: mediaId, url: result.url, kind: result.kind });
      } else {
        setCustomResolved(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isCustom, settings.customMediaId, shouldRender]);

  // 同步视频播放速率与静止暂停控制（尊重 prefers-reduced-motion）
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || settings.motionSpeed === 0) {
      video.pause();
      return;
    }
    video.playbackRate = settings.motionSpeed;
    void video.play().catch(() => {});
  }, [customResolved?.url, settings.motionSpeed]);

  if (!shouldRender) return null;

  const wallpaper = findWallpaper(settings.id);
  const isLight = resolvedTheme === "light";
  const mediaFilter = settings.blurPx > 0 ? `blur(${settings.blurPx}px)` : undefined;
  const mediaScale = settings.blurPx > 0 ? "scale(1.06)" : undefined;

  const customVideoUrl =
    isCustom && customResolved?.kind === "video" ? customResolved.url : null;
  const customImageUrl =
    isCustom && customResolved?.kind === "image"
      ? customResolved.url
      : isCustom
        ? settings.customDataUrl
        : null;

  const builtInImageUrl = !isCustom ? wallpaper?.url : null;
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
      {customVideoUrl ? (
        <video
          ref={videoRef}
          src={customVideoUrl}
          autoPlay
          loop
          muted
          playsInline
          className="h-full w-full object-cover"
          style={{
            backgroundColor: isLight ? "#f4f6f9" : "#0b0e14",
            filter: mediaFilter,
            transform: mediaScale,
          }}
        />
      ) : customImageUrl || builtInImageUrl ? (
        <img
          src={customImageUrl ?? builtInImageUrl ?? undefined}
          alt=""
          draggable={false}
          className={
            liveEffect && settings.motionSpeed > 0
              ? "zk-wallpaper-ambient-drift h-full w-full object-cover"
              : "h-full w-full object-cover"
          }
          style={{
            backgroundColor: isLight ? "#f4f6f9" : (wallpaper?.baseColor ?? "#0b0e14"),
            filter: mediaFilter,
            transform: mediaScale,
          }}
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
