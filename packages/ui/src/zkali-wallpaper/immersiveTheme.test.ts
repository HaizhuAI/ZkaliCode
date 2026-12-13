import { describe, expect, it } from "vitest";
import {
  findThemePreset,
  parseImportedThemeJson,
  ZKALI_THEME_PRESETS,
} from "./customTheme.js";
import {
  DEFAULT_WALLPAPER_SETTINGS,
  normalizeWallpaperSettings,
} from "./wallpaperSettings.js";
import {
  ZKALI_DYNAMIC_WALLPAPERS,
  ZKALI_STATIC_WALLPAPERS,
  findWallpaper,
} from "./wallpapers.js";

describe("ZkaliCode immersive themes & live wallpapers", () => {
  it("provides 6 built-in dynamic wallpapers and 8 static wallpapers with valid metadata", () => {
    expect(ZKALI_DYNAMIC_WALLPAPERS).toHaveLength(6);
    expect(ZKALI_STATIC_WALLPAPERS).toHaveLength(8);
    for (const item of ZKALI_DYNAMIC_WALLPAPERS) {
      expect(item.category).toBe("dynamic");
      expect(item.liveEffect).toBeTruthy();
      expect(findWallpaper(item.id)?.id).toBe(item.id);
    }
    expect(findWallpaper("storm-hill")?.liveEffect).toBe("storm-hill");
    expect(findWallpaper("aurora-veil")?.liveEffect).toBe("aurora-veil");
  });

  it("includes FileOS Cinema Horizon preset paired with storm-hill live wallpaper and matte frame", () => {
    expect(ZKALI_THEME_PRESETS.length).toBeGreaterThanOrEqual(6);
    const cinema = findThemePreset("fileos-cinema");
    expect(cinema).toBeDefined();
    expect(cinema?.patch.enabled).toBe(true);
    expect(cinema?.patch.id).toBe("storm-hill");
    expect(cinema?.patch.sidebarStyle).toBe("matte");
    expect(cinema?.patch.glassOpacity).toBeGreaterThanOrEqual(40);
    expect(cinema?.patch.glassOpacity).toBeLessThanOrEqual(80);
  });

  it("normalizes wallpaper settings safely with clamped glass opacity, blur, and fallback values", () => {
    const normalized = normalizeWallpaperSettings({
      enabled: true,
      id: "aurora-veil",
      glassOpacity: 5,
      glassBlurPx: 99,
      blurPx: -10,
      scrimPercent: 120,
      motionSpeed: 99,
      sidebarStyle: "glass",
      accentColor: "#6e8bff",
      surfaceTone: "slate",
      radiusScale: "soft",
      customMediaId: "custom-abc123",
      customMediaType: "video",
    });

    expect(normalized.enabled).toBe(true);
    expect(normalized.id).toBe("aurora-veil");
    expect(normalized.glassOpacity).toBe(20);
    expect(normalized.glassBlurPx).toBe(32);
    expect(normalized.blurPx).toBe(0);
    expect(normalized.scrimPercent).toBe(95);
    expect(normalized.motionSpeed).toBe(DEFAULT_WALLPAPER_SETTINGS.motionSpeed);
    expect(normalized.sidebarStyle).toBe("glass");
    expect(normalized.accentColor).toBe("#6E8BFF");
    expect(normalized.customMediaId).toBe("custom-abc123");
    expect(normalized.customMediaType).toBe("video");
  });

  it("validates imported custom theme JSON and rejects malformed payloads", () => {
    const valid = parseImportedThemeJson(
      JSON.stringify({
        schema: "zkalicode-theme/v1",
        accentColor: "#38bdf8",
        surfaceTone: "obsidian",
        sidebarStyle: "glass",
        radiusScale: "soft",
        enabled: true,
        wallpaperId: "cyber-rain",
        glassOpacity: 54,
        glassBlurPx: 26,
        scrimPercent: 16,
        blurPx: 4,
        motionSpeed: 1.5,
      }),
    );

    expect(valid.accentColor).toBe("#38BDF8");
    expect(valid.surfaceTone).toBe("obsidian");
    expect(valid.sidebarStyle).toBe("glass");
    expect(valid.wallpaperId).toBe("cyber-rain");
    expect(valid.glassOpacity).toBe(54);
    expect(valid.motionSpeed).toBe(1.5);

    expect(() => parseImportedThemeJson("not-json")).toThrow();
    expect(() => parseImportedThemeJson("[]")).toThrow();
  });
});
