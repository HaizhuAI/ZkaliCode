import { describe, expect, it } from "vitest";
import {
  computeThoughtEffortEnergy,
  computeThoughtEntryEnergy,
  HIGHSPEED_STAR_PARTICLES,
  THOUGHT_STAR_PARTICLES,
} from "@/chat-input-toolbar/thoughtLevelOptions.js";

describe("computeThoughtEffortEnergy", () => {
  const STANDARD_LEVELS = [
    { value: "off", label: "Off" },
    { value: "low", label: "Low" },
    { value: "medium", label: "Medium" },
    { value: "high", label: "High" },
    { value: "xhigh", label: "Extra High" },
  ] as const;

  it("returns zero paused energy for off, disabled, or unselected values", () => {
    for (const candidate of ["", "off", "nothink", "unknown-tier"]) {
      const result = computeThoughtEffortEnergy({
        levels: STANDARD_LEVELS,
        currentValue: candidate,
      });
      expect(result.tier).toBe("off");
      expect(result.energy).toBe(0);
      expect(result.activeBars).toBe(0);
      expect(result.shimmerDurationSec).toBe(0);
      expect(result.starOpacity).toBe(0);
      expect(result.starSpeedFactor).toBe(0);
      expect(result.isActive).toBe(false);
      expect(result.isMax).toBe(false);
    }
  });

  it("escalates energy, bars, star opacity, and sweep velocity monotonically from Low to Extra High", () => {
    const low = computeThoughtEffortEnergy({ levels: STANDARD_LEVELS, currentValue: "low" });
    const medium = computeThoughtEffortEnergy({ levels: STANDARD_LEVELS, currentValue: "medium" });
    const high = computeThoughtEffortEnergy({ levels: STANDARD_LEVELS, currentValue: "high" });
    const xhigh = computeThoughtEffortEnergy({ levels: STANDARD_LEVELS, currentValue: "xhigh" });

    expect(low.tier).toBe("low");
    expect(medium.tier).toBe("medium");
    expect(high.tier).toBe("high");
    expect(xhigh.tier).toBe("max");

    expect(low.isActive).toBe(true);
    expect(low.isMax).toBe(false);
    expect(xhigh.isMax).toBe(true);

    // Monotonic energy & intensity bars
    expect(low.energy).toBeGreaterThan(0);
    expect(medium.energy).toBeGreaterThan(low.energy);
    expect(high.energy).toBeGreaterThan(medium.energy);
    expect(xhigh.energy).toBeGreaterThan(high.energy);
    expect(xhigh.energy).toBe(1);

    expect(low.activeBars).toBe(1);
    expect(medium.activeBars).toBe(2);
    expect(high.activeBars).toBe(3);
    expect(xhigh.activeBars).toBe(4);

    // Faster sweep (shorter duration) as effort escalates
    expect(medium.shimmerDurationSec).toBeLessThan(low.shimmerDurationSec);
    expect(high.shimmerDurationSec).toBeLessThan(medium.shimmerDurationSec);
    expect(xhigh.shimmerDurationSec).toBeLessThan(high.shimmerDurationSec);

    // Stronger starfield visibility & velocity as effort escalates
    expect(medium.starOpacity).toBeGreaterThan(low.starOpacity);
    expect(high.starOpacity).toBeGreaterThan(medium.starOpacity);
    expect(xhigh.starOpacity).toBeGreaterThan(high.starOpacity);

    expect(medium.starSpeedFactor).toBeGreaterThan(low.starSpeedFactor);
    expect(high.starSpeedFactor).toBeGreaterThan(medium.starSpeedFactor);
    expect(xhigh.starSpeedFactor).toBeGreaterThan(high.starSpeedFactor);
  });

  it("handles binary off/on and custom multi-tier provider catalogs cleanly", () => {
    const binaryLevels = [{ value: "off" }, { value: "on" }];
    const offMetrics = computeThoughtEntryEnergy({ levels: binaryLevels, entryValue: "off" });
    const onMetrics = computeThoughtEntryEnergy({ levels: binaryLevels, entryValue: "on" });
    expect(offMetrics.isActive).toBe(false);
    expect(onMetrics.isActive).toBe(true);
    expect(onMetrics.activeBars).toBeGreaterThanOrEqual(3);

    const customLevels = [
      { value: "fast" },
      { value: "balanced" },
      { value: "deep" },
      { value: "ultra" },
    ];
    const fast = computeThoughtEntryEnergy({ levels: customLevels, entryValue: "fast" });
    const ultra = computeThoughtEntryEnergy({ levels: customLevels, entryValue: "ultra" });
    expect(fast.energy).toBeGreaterThan(0);
    expect(ultra.tier).toBe("max");
    expect(ultra.energy).toBe(1);
    expect(ultra.activeBars).toBe(4);
  });

  it("provides deterministic seeded starfield particle tables", () => {
    expect(THOUGHT_STAR_PARTICLES.length).toBeGreaterThanOrEqual(12);
    expect(HIGHSPEED_STAR_PARTICLES.length).toBeGreaterThan(THOUGHT_STAR_PARTICLES.length);
    for (const particle of THOUGHT_STAR_PARTICLES) {
      expect(particle.topPct).toBeGreaterThanOrEqual(10);
      expect(particle.topPct).toBeLessThanOrEqual(90);
      expect(particle.phase).toBeGreaterThanOrEqual(0);
      expect(particle.phase).toBeLessThan(1);
    }
  });
});
