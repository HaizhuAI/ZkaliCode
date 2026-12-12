import { thoughtLevelLabelId } from "@/chat-input-toolbar/thoughtLevelLabels.js";
export { thoughtLevelLabelId } from "@/chat-input-toolbar/thoughtLevelLabels.js";
import type { ZCodeConfigOption, ZCodeProvider } from "@zcode/shared";
import type { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { getConfigOptionEntryLabel } from "@/chat-input-toolbar/display.js";

export type ThoughtLevelEntry = NonNullable<ZCodeConfigOption["options"]>[number];

const NO_THOUGHT_LEVEL_VALUES = new Set([
  "disabled",
  "false",
  "no",
  "none",
  "nothink",
  "no-think",
  "no_think",
  "off",
]);

function normalizeThoughtLevelText(value: string): string {
  return value.trim().toLowerCase();
}

export function isNoThoughtLevel(entry: Pick<ThoughtLevelEntry, "value">): boolean {
  return NO_THOUGHT_LEVEL_VALUES.has(normalizeThoughtLevelText(entry.value));
}

export function getNextThoughtLevelValue(
  option: Pick<ZCodeConfigOption, "type" | "currentValue" | "options">,
): string | null {
  if (option.type !== "select" || !option.options || option.options.length < 2) {
    return null;
  }

  // 配置已声明档位顺序；名称别名只用于展示，不能改变菜单或快捷键顺序。
  const entries = option.options;
  const currentValue = String(option.currentValue);
  const currentIndex = entries.findIndex((candidate) => candidate.value === currentValue);
  const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % entries.length;

  return entries[nextIndex]?.value ?? null;
}

export function getThoughtLevelLabel(
  intl: ReturnType<typeof useZCodeIntl>["intl"],
  provider: ZCodeProvider | undefined,
  option: ZCodeConfigOption,
  entry: ThoughtLevelEntry,
): string {
  const labelId = thoughtLevelLabelId(entry.value);
  if (labelId) {
    return intl.formatMessage({ id: labelId });
  }

  return getConfigOptionEntryLabel(intl, provider, option, entry);
}

/**
 * Progressive thinking / reasoning effort tier classification.
 * Drives escalating optical energy across both the bottom composer capsule
 * and the inline Obsidian-Prism effort slider (Off -> Low -> Medium -> High -> Max).
 */
export type ThoughtEffortTier = "off" | "low" | "medium" | "high" | "max";

export interface ThoughtEffortLevelItem {
  readonly value: string;
  readonly label?: string;
}

export interface ThoughtEffortEnergyMetrics {
  readonly tier: ThoughtEffortTier;
  /** Continuous normalized intensity in [0, 1]. 0 when off or unselected. */
  readonly energy: number;
  /** Slider fill percentage in [0, 100]. */
  readonly progressPercent: number;
  /** Number of lit bars (0..4) in the progressive crystal meter. */
  readonly activeBars: 0 | 1 | 2 | 3 | 4;
  /** Specular sweep cycle duration in seconds (0 when paused/off). */
  readonly shimmerDurationSec: number;
  /** Starfield particle layer opacity in [0, 1]. */
  readonly starOpacity: number;
  /** Velocity multiplier for flowing particles (0 when paused/off). */
  readonly starSpeedFactor: number;
  /** Ambient halo intensity in [0, 1]. */
  readonly glowStrength: number;
  /** True when thinking is active (energy > 0). */
  readonly isActive: boolean;
  /** True when at peak reasoning effort (max / xhigh / ultra or final active stop). */
  readonly isMax: boolean;
}

export interface ThoughtStarParticle {
  readonly id: number;
  /** Vertical position inside track as percentage (12%..88%). */
  readonly topPct: number;
  /** Particle diameter in px. */
  readonly sizePx: number;
  /** Base horizontal travel duration in seconds at speedFactor = 1. */
  readonly durationBaseSec: number;
  /** Deterministic starting phase in [0, 1). */
  readonly phase: number;
  /** Relative brightness in [0.45, 1]. */
  readonly brightness: number;
}

/**
 * Deterministic 16-star field seeded with golden-ratio stratification so particles
 * flow smoothly without clustering or re-randomizing across React renders.
 */
export const THOUGHT_STAR_PARTICLES: readonly ThoughtStarParticle[] = [
  { id: 0, topPct: 22, sizePx: 2, durationBaseSec: 2.5, phase: 0.08, brightness: 0.72 },
  { id: 1, topPct: 68, sizePx: 3, durationBaseSec: 3.1, phase: 0.64, brightness: 0.94 },
  { id: 2, topPct: 40, sizePx: 2.5, durationBaseSec: 2.7, phase: 0.31, brightness: 0.85 },
  { id: 3, topPct: 78, sizePx: 2, durationBaseSec: 3.4, phase: 0.82, brightness: 0.62 },
  { id: 4, topPct: 18, sizePx: 3, durationBaseSec: 2.9, phase: 0.47, brightness: 0.92 },
  { id: 5, topPct: 56, sizePx: 2, durationBaseSec: 3.2, phase: 0.19, brightness: 0.76 },
  { id: 6, topPct: 30, sizePx: 3.5, durationBaseSec: 2.6, phase: 0.73, brightness: 1.0 },
  { id: 7, topPct: 82, sizePx: 2.5, durationBaseSec: 3.0, phase: 0.38, brightness: 0.8 },
  { id: 8, topPct: 48, sizePx: 2, durationBaseSec: 3.3, phase: 0.91, brightness: 0.68 },
  { id: 9, topPct: 15, sizePx: 2, durationBaseSec: 2.8, phase: 0.54, brightness: 0.74 },
  { id: 10, topPct: 64, sizePx: 3, durationBaseSec: 2.95, phase: 0.14, brightness: 0.88 },
  { id: 11, topPct: 34, sizePx: 2, durationBaseSec: 3.5, phase: 0.69, brightness: 0.6 },
  { id: 12, topPct: 74, sizePx: 3.5, durationBaseSec: 2.55, phase: 0.26, brightness: 0.96 },
  { id: 13, topPct: 26, sizePx: 2.5, durationBaseSec: 3.15, phase: 0.86, brightness: 0.82 },
  { id: 14, topPct: 52, sizePx: 3, durationBaseSec: 2.75, phase: 0.43, brightness: 0.9 },
  { id: 15, topPct: 86, sizePx: 2, durationBaseSec: 3.25, phase: 0.61, brightness: 0.66 },
];

export const HIGHSPEED_STAR_PARTICLES: readonly ThoughtStarParticle[] = Array.from(
  { length: 24 },
  (_, index) => {
    const base = THOUGHT_STAR_PARTICLES[index % THOUGHT_STAR_PARTICLES.length]!;
    return {
      ...base,
      id: index,
      durationBaseSec: Number((0.95 + (index % 5) * 0.14).toFixed(2)),
      phase: Number(((index * 0.137) % 1).toFixed(3)),
    };
  },
);

const ZERO_ENERGY_METRICS: ThoughtEffortEnergyMetrics = {
  tier: "off",
  energy: 0,
  progressPercent: 0,
  activeBars: 0,
  shimmerDurationSec: 0,
  starOpacity: 0,
  starSpeedFactor: 0,
  glowStrength: 0,
  isActive: false,
  isMax: false,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function inferSemanticTierHint(rawValue: string): ThoughtEffortTier | null {
  const normalized = rawValue.trim().toLowerCase();
  if (!normalized) return null;
  if (isNoThoughtLevel({ value: normalized })) return "off";
  if (normalized === "minimal" || normalized === "low" || normalized === "min") {
    return "low";
  }
  if (normalized === "medium" || normalized === "med" || normalized === "normal") {
    return "medium";
  }
  if (normalized === "high") {
    return "high";
  }
  if (
    normalized === "xhigh" ||
    normalized === "extra-high" ||
    normalized === "extra_high" ||
    normalized === "extra high" ||
    normalized === "max" ||
    normalized === "ultra"
  ) {
    return "max";
  }
  return null;
}

function tierFromNormalizedEnergy(energy: number, isFinalStop: boolean): ThoughtEffortTier {
  if (energy <= 0) return "off";
  if (isFinalStop && energy >= 0.95) return "max";
  if (energy <= 0.34) return "low";
  if (energy <= 0.64) return "medium";
  if (energy < 0.94) return "high";
  return "max";
}

function activeBarsFromEnergy(energy: number, tier: ThoughtEffortTier): 0 | 1 | 2 | 3 | 4 {
  if (energy <= 0 || tier === "off") return 0;
  if (tier === "max" || energy >= 0.92) return 4;
  if (tier === "high" || energy >= 0.66) return 3;
  if (tier === "medium" || energy >= 0.38) return 2;
  return 1;
}

/**
 * Computes continuous escalating visual energy for the currently selected thinking effort level.
 * Inspired by obsidian-prism's continuous ramp: even Low/Medium carry gentle progressive motion
 * and optical tinting, ramping smoothly up to full chromatic prism energy at High/Max.
 */
export function computeThoughtEffortEnergy(params: {
  levels: readonly ThoughtEffortLevelItem[];
  currentValue: string | null | undefined;
}): ThoughtEffortEnergyMetrics {
  const { levels, currentValue } = params;
  if (levels.length === 0 || !currentValue) {
    return ZERO_ENERGY_METRICS;
  }

  const selectedIndex = levels.findIndex((level) => level.value === currentValue);
  if (selectedIndex < 0) {
    return ZERO_ENERGY_METRICS;
  }

  const currentLevel = levels[selectedIndex]!;
  if (isNoThoughtLevel(currentLevel)) {
    return ZERO_ENERGY_METRICS;
  }

  const activeLevels = levels.filter((level) => !isNoThoughtLevel(level));
  const activeCount = activeLevels.length;
  if (activeCount === 0) {
    return ZERO_ENERGY_METRICS;
  }

  const activeIndex = activeLevels.findIndex((level) => level.value === currentLevel.value);
  const ratio = activeCount === 1 ? 0.72 : (activeIndex + 1) / activeCount;
  const semanticHint = inferSemanticTierHint(currentLevel.value);
  const isFinalStop = activeIndex === activeCount - 1;

  // Map active position smoothly onto [0.24, 1.0] so every active tier has tactile energy,
  // while preserving monotonic escalation across any N-level catalog (2..8 stops).
  const positionalEnergy =
    activeCount === 1 ? 0.72 : clamp01(0.24 + (activeIndex / (activeCount - 1)) * 0.76);

  let energy = positionalEnergy;
  if (activeCount === 1 && semanticHint) {
    if (semanticHint === "low") energy = 0.28;
    else if (semanticHint === "medium") energy = 0.54;
    else if (semanticHint === "high") energy = 0.8;
    else if (semanticHint === "max") energy = 1;
  }

  const tier: ThoughtEffortTier =
    semanticHint === "max"
      ? "max"
      : activeCount >= 2 && isFinalStop
        ? activeCount >= 3 || semanticHint === "high"
          ? "max"
          : "high"
        : semanticHint && activeCount <= 4
          ? semanticHint
          : tierFromNormalizedEnergy(energy, isFinalStop);

  const isMax = tier === "max" || (activeCount >= 2 && isFinalStop);
  const effectiveEnergy = isMax ? 1 : round3(energy);

  // Escalating animation physics (strictly monotonic with effectiveEnergy):
  // - Shimmer sweep speeds up from 4.8s (Low) -> 1.45s (Max)
  // - Starfield fades in smoothly from 0.26 (Low) -> 1.0 (Max)
  // - Star velocity accelerates from 0.44x (Low) -> 1.38x (Max)
  const shimmerDurationSec = round3(4.8 - effectiveEnergy * 3.35);
  const starOpacity = round3(0.2 + effectiveEnergy * 0.8);
  const starSpeedFactor = round3(0.38 + effectiveEnergy * 1.0);
  const glowStrength = round3(Math.pow(effectiveEnergy, 1.35));
  const progressPercent = round3(
    levels.length > 1 ? (selectedIndex / (levels.length - 1)) * 100 : ratio * 100,
  );

  return {
    tier,
    energy: effectiveEnergy,
    progressPercent,
    activeBars: activeBarsFromEnergy(effectiveEnergy, tier),
    shimmerDurationSec,
    starOpacity,
    starSpeedFactor,
    glowStrength,
    isActive: true,
    isMax,
  };
}

/**
 * Convenience helper for rendering per-option preview bars inside the Thought Level dropdown.
 */
export function computeThoughtEntryEnergy(params: {
  levels: readonly ThoughtEffortLevelItem[];
  entryValue: string;
}): ThoughtEffortEnergyMetrics {
  return computeThoughtEffortEnergy({
    levels: params.levels,
    currentValue: params.entryValue,
  });
}
