// 内置壁纸目录：
// - 6 款动态沉浸式壁纸（3 款定制风景原画 + 实时 60fps Canvas 氛围层，3 款纯程序化动态光影场景）
// - 8 款静态视觉艺术壁纸（Obsidian Prism 光学壁纸 + 原创 SVG 几何纹理）
// 全部经 ?url 或纯 Canvas 内置打包，零外链依赖，桌面与 Web 离线可用。

import stormHillUrl from "@/assets/wallpapers/storm-hill.jpg?url";
import cyberRainUrl from "@/assets/wallpapers/cyber-rain.jpg?url";
import alpineDawnUrl from "@/assets/wallpapers/alpine-dawn.jpg?url";
import prismDarkUrl from "@/assets/zkalicode/prism-dark.jpg?url";
import prismLightUrl from "@/assets/zkalicode/prism-light.jpg?url";
import neonHorizonUrl from "@/assets/wallpapers/neon-horizon.svg?url";
import signalRainUrl from "@/assets/wallpapers/signal-rain.svg?url";
import circuitBoardUrl from "@/assets/wallpapers/circuit-board.svg?url";
import topoRidgeUrl from "@/assets/wallpapers/topo-ridge.svg?url";
import hexMeshUrl from "@/assets/wallpapers/hex-mesh.svg?url";
import zkaliTerminalUrl from "@/assets/wallpapers/zkali-terminal.svg?url";
import type { LiveWallpaperEffectId } from "./LiveWallpaperCanvas.js";

export type ZkaliWallpaperCategory = "dynamic" | "static";

export interface ZkaliWallpaper {
  id: string;
  category: ZkaliWallpaperCategory;
  nameZh: string;
  nameEn: string;
  taglineZh: string;
  taglineEn: string;
  /** 底图 URL；纯程序化 Canvas 动态壁纸可省略，改用 previewGradient 渲染画廊缩略图。 */
  url?: string;
  /** 动态 Canvas 氛围/场景特效 ID（有值时渲染实时 60fps 动态层）。 */
  liveEffect?: LiveWallpaperEffectId;
  /** 画廊缩略底色或程序化渐变预览。 */
  baseColor: string;
  previewGradient?: string;
  recommendedMode: "dark" | "light";
}

export const ZKALI_WALLPAPERS: readonly ZkaliWallpaper[] = [
  // === 6 款内置动态沉浸壁纸 ===
  {
    id: "storm-hill",
    category: "dynamic",
    nameZh: "云巅清风",
    nameEn: "Storm Hill",
    taglineZh: "风吹草坡与微光花粉 · 电影级全景原野",
    taglineEn: "Windswept sunlit hill with drifting pollen & gliding birds",
    url: stormHillUrl,
    liveEffect: "storm-hill",
    baseColor: "#1d2733",
    recommendedMode: "dark",
  },
  {
    id: "aurora-veil",
    category: "dynamic",
    nameZh: "极夜流光",
    nameEn: "Aurora Veil",
    taglineZh: "实时三层北极光幕与微烁星空",
    taglineEn: "Procedural multi-ribbon northern lights & starfield",
    liveEffect: "aurora-veil",
    baseColor: "#06101c",
    previewGradient:
      "radial-gradient(ellipse at 25% 32%, rgba(16,163,127,0.72), transparent 58%), radial-gradient(ellipse at 72% 40%, rgba(56,189,248,0.62), transparent 60%), radial-gradient(ellipse at 52% 20%, rgba(129,140,248,0.48), transparent 55%), linear-gradient(180deg, #050912 0%, #0b1929 70%, #050a12 100%)",
    recommendedMode: "dark",
  },
  {
    id: "cyber-rain",
    category: "dynamic",
    nameZh: "雨夜霓虹",
    nameEn: "Twilight Rain",
    taglineZh: "暮雨都市露台与实时斜织雨丝",
    taglineEn: "Nocturnal rain-slicked skyline with live rainfall streaks",
    url: cyberRainUrl,
    liveEffect: "cyber-rain",
    baseColor: "#121a26",
    recommendedMode: "dark",
  },
  {
    id: "alpine-dawn",
    category: "dynamic",
    nameZh: "雪境晨曦",
    nameEn: "Alpine Dawn",
    taglineZh: "晴空雪山湖泊与飘散晨雾 · 浅色主题推荐",
    taglineEn: "Sunlit alpine lake & drifting morning mist for light glass",
    url: alpineDawnUrl,
    liveEffect: "alpine-dawn",
    baseColor: "#c5dbe8",
    recommendedMode: "light",
  },
  {
    id: "abyssal-caustics",
    category: "dynamic",
    nameZh: "深海幽光",
    nameEn: "Abyssal Caustics",
    taglineZh: "水下丁达尔光束与生物冷光浮游粒子",
    taglineEn: "Underwater volumetric light shafts & bioluminescent motes",
    liveEffect: "abyssal-caustics",
    baseColor: "#041422",
    previewGradient:
      "linear-gradient(125deg, rgba(56,189,248,0.45) 0%, transparent 45%), linear-gradient(145deg, transparent 30%, rgba(16,163,127,0.45) 55%, transparent 80%), linear-gradient(180deg, #051829 0%, #030c16 100%)",
    recommendedMode: "dark",
  },
  {
    id: "obsidian-nebula",
    category: "dynamic",
    nameZh: "星云棱镜",
    nameEn: "Obsidian Nebula",
    taglineZh: "实时体积星云光晕与轨道折射尘埃",
    taglineEn: "Volumetric prism nebula clouds & orbital refraction dust",
    liveEffect: "obsidian-nebula",
    baseColor: "#101322",
    previewGradient:
      "radial-gradient(circle at 26% 34%, rgba(16,163,127,0.78), transparent 52%), radial-gradient(circle at 74% 38%, rgba(129,140,248,0.74), transparent 54%), radial-gradient(circle at 52% 82%, rgba(56,189,248,0.62), transparent 52%), linear-gradient(155deg, #0d1322 0%, #17162c 55%, #0c1721 100%)",
    recommendedMode: "dark",
  },

  // === 8 款内置静态视觉壁纸 ===
  {
    id: "prism-dark",
    category: "static",
    nameZh: "暗夜棱镜",
    nameEn: "Obsidian Prism",
    taglineZh: "暗黑光学棱镜折射质感",
    taglineEn: "Dark smoked optical prism refraction",
    url: prismDarkUrl,
    baseColor: "#0d1117",
    recommendedMode: "dark",
  },
  {
    id: "prism-light",
    category: "static",
    nameZh: "晨光棱镜",
    nameEn: "Daylight Crystal",
    taglineZh: "明亮极简水晶棱镜",
    taglineEn: "Airy daylight crystal refraction",
    url: prismLightUrl,
    baseColor: "#f7f8fa",
    recommendedMode: "light",
  },
  {
    id: "hex-mesh",
    category: "static",
    nameZh: "蜂窝徽记",
    nameEn: "Hex Mesh",
    taglineZh: "低饱和几何安全网格",
    taglineEn: "Subtle geometric hexagon matrix",
    url: hexMeshUrl,
    baseColor: "#08131d",
    recommendedMode: "dark",
  },
  {
    id: "zkali-terminal",
    category: "static",
    nameZh: "终端磷光",
    nameEn: "Terminal Phosphor",
    taglineZh: "经典终端微光格栅",
    taglineEn: "Classic security terminal phosphor glow",
    url: zkaliTerminalUrl,
    baseColor: "#04090e",
    recommendedMode: "dark",
  },
  {
    id: "signal-rain",
    category: "static",
    nameZh: "信号雨",
    nameEn: "Signal Rain",
    taglineZh: "极简加密信号雨幕",
    taglineEn: "Minimal encrypted signal rain",
    url: signalRainUrl,
    baseColor: "#020806",
    recommendedMode: "dark",
  },
  {
    id: "circuit-board",
    category: "static",
    nameZh: "电路板",
    nameEn: "Circuit Board",
    taglineZh: "暗蓝硬件电路纹理",
    taglineEn: "Dark slate PCB circuit topology",
    url: circuitBoardUrl,
    baseColor: "#070c16",
    recommendedMode: "dark",
  },
  {
    id: "topo-ridge",
    category: "static",
    nameZh: "等高山脊",
    nameEn: "Topo Ridge",
    taglineZh: "精密地形等高线",
    taglineEn: "Precision topographic elevation lines",
    url: topoRidgeUrl,
    baseColor: "#050b12",
    recommendedMode: "dark",
  },
  {
    id: "neon-horizon",
    category: "static",
    nameZh: "霓虹地平线",
    nameEn: "Neon Horizon",
    taglineZh: "复古暗紫电子地平线",
    taglineEn: "Deep violet synth horizon",
    url: neonHorizonUrl,
    baseColor: "#09041c",
    recommendedMode: "dark",
  },
];

export const ZKALI_DYNAMIC_WALLPAPERS = ZKALI_WALLPAPERS.filter((w) => w.category === "dynamic");
export const ZKALI_STATIC_WALLPAPERS = ZKALI_WALLPAPERS.filter((w) => w.category === "static");

export function findWallpaper(id: string): ZkaliWallpaper | undefined {
  return ZKALI_WALLPAPERS.find((wallpaper) => wallpaper.id === id);
}

/** settings.id 取该值时，壁纸层改读自定义 IndexedDB 媒体或遗留 customDataUrl。 */
export const CUSTOM_WALLPAPER_ID = "custom";
