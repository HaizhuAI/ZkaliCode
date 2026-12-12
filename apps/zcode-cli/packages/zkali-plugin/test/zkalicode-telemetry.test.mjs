import assert from "node:assert/strict";
import test from "node:test";
import {
  computeLatencySegments,
  deriveSessionTelemetry,
  formatCacheHitFromRate,
  formatCacheHitPercent,
  formatCompactTokens,
  formatDurationMs,
  formatExactTokens,
  formatTps,
  resolveTurnMetricsFromHeader,
} from "../../../../../packages/ui/src/v4/telemetry/zkali-dsh/dshFormatters.ts";
import {
  DEFAULT_ZKALI_SANDBOX_SETTINGS,
  ZKALI_GUARDED_COMMAND_RULES,
  ZKALI_PERMISSION_TIERS,
  ZKALI_SANDBOX_PROFILES,
  getPermissionTierMeta,
  normalizeZkaliPermissionMode,
  normalizeZkaliSandboxProfile,
} from "../../../../../packages/ui/src/settings/permissions-sandbox/sandboxPolicy.ts";

test("formatCacheHitPercent preserves honest non-100% precision on near-total hits", () => {
  assert.equal(formatCacheHitPercent(0, 0), null);
  assert.equal(formatCacheHitPercent(0, 10_000), "0");
  assert.equal(formatCacheHitPercent(10_000, 10_000), "100");
  // DSH 诚实规则：只要 cached < total，绝不四舍五入成 100%
  assert.equal(formatCacheHitPercent(9_999, 10_000, 1), "99.99");
  assert.equal(formatCacheHitPercent(99_999, 100_000, 1), "99.999");
  assert.equal(formatCacheHitPercent(1, 10_000, 1), "0.01");
  assert.equal(formatCacheHitPercent(8_450, 10_000, 1), "84.5");
  assert.equal(formatCacheHitPercent(8_000, 10_000, 1), "80");
});

test("formatCacheHitFromRate formats valid rates and rejects invalid values", () => {
  assert.equal(formatCacheHitFromRate(null), null);
  assert.equal(formatCacheHitFromRate(undefined), null);
  assert.equal(formatCacheHitFromRate(0.916, 1), "91.6");
  assert.equal(formatCacheHitFromRate(0.9999, 1), "99.99");
  assert.equal(formatCacheHitFromRate(1, 1), "100");
});

test("formatCompactTokens and formatExactTokens follow DSH precision rules", () => {
  assert.equal(formatCompactTokens(0), "0");
  assert.equal(formatCompactTokens(842), "842");
  assert.equal(formatCompactTokens(1_540), "1.5K");
  assert.equal(formatCompactTokens(125_400), "125K");
  assert.equal(formatCompactTokens(1_450_000), "1.5M");
  assert.equal(formatExactTokens(18_420), "18,420");
});

test("formatTps and formatDurationMs handle sub-second and multi-minute ranges", () => {
  assert.equal(formatTps(null), null);
  assert.equal(formatTps(0), null);
  assert.equal(formatTps(142.4), "142");
  assert.equal(formatTps(64.38), "64.4");
  assert.equal(formatDurationMs(420), "420ms");
  assert.equal(formatDurationMs(1_380), "1.4s");
  assert.equal(formatDurationMs(14_600), "14.6s");
  assert.equal(formatDurationMs(85_000), "1m25s");
});

test("computeLatencySegments distributes TTFT, Decode, Tool, and Other accurately", () => {
  const segs = computeLatencySegments({
    ttftMs: 400,
    decodeMs: 3_600,
    toolMs: 1_600,
    totalMs: 6_400,
  });
  const sum = segs.ttftPct + segs.decodePct + segs.toolPct + segs.otherPct;
  assert.ok(Math.abs(sum - 100) < 0.01);
  assert.equal(segs.totalMs, 6_400);
  assert.ok(segs.decodePct > segs.toolPct && segs.toolPct > segs.ttftPct);
});

test("deriveSessionTelemetry aggregates multi-turn metrics and latest turn velocity", () => {
  const rows = [
    {
      rowId: 1,
      kind: "turnHeader",
      turnId: "turn-1",
      state: "complete",
      createdAt: 1000,
      startedAt: 1000,
      endedAt: 5000,
      activeMs: 4000,
      turnMetrics: {
        providerId: "allin-gateway",
        modelId: "claude-sonnet-4-5",
        modelRequestCount: 2,
        inputTokens: 10_000,
        uncachedInputTokens: 2_000,
        cacheReadTokens: 8_000,
        cacheWriteTokens: 0,
        outputTokens: 1_000,
        reasoningTokens: 200,
        cacheHitRate: 0.8,
        ttftMs: 520,
        modelDurationMs: 2_800,
        decodeDurationMs: 2_000,
        toolDurationMs: 1_000,
        tokensPerSecond: 60,
        toolCallCount: 2,
        subagentCount: 1,
      },
    },
    {
      rowId: 2,
      kind: "turnHeader",
      turnId: "turn-2",
      state: "complete",
      createdAt: 6000,
      startedAt: 6000,
      endedAt: 10000,
      activeMs: 4000,
      turnMetrics: {
        providerId: "allin-gateway",
        modelId: "claude-sonnet-4-5",
        modelRequestCount: 1,
        inputTokens: 20_000,
        uncachedInputTokens: 1_000,
        cacheReadTokens: 19_000,
        cacheWriteTokens: 0,
        outputTokens: 800,
        reasoningTokens: 0,
        cacheHitRate: 0.95,
        ttftMs: 400,
        modelDurationMs: 1_400,
        decodeDurationMs: 1_000,
        toolDurationMs: 0,
        tokensPerSecond: 80,
        toolCallCount: 0,
        subagentCount: 0,
      },
    },
  ];

  const resolved = resolveTurnMetricsFromHeader(rows[0]);
  assert.equal(resolved?.tokensPerSecond, 60);

  const summary = deriveSessionTelemetry(rows, {
    config: { provider: "allin-gateway", model: "claude-sonnet-4-5" },
    control: { phase: "completedSuccess" },
    usage: {
      contextWindow: {
        usedTokens: 20_800,
        maxTokens: 200_000,
        breakdown: [{ source: "system_prompt", chars: 9_600 }],
      },
    },
  });
  assert.equal(summary.turnsCount, 2);
  assert.equal(summary.stepsCount, 3);
  assert.equal(summary.inputTokens, 30_000);
  assert.equal(summary.cacheReadTokens, 27_000);
  assert.equal(summary.outputTokens, 1_800);
  assert.equal(summary.reasoningTokens, 200);
  assert.equal(summary.cacheHitRate, 0.9);
  assert.equal(summary.latestTokensPerSecond, 80);
  assert.equal(summary.latestCacheHitRate, 0.95);
  assert.equal(summary.totalToolCalls, 2);
  assert.equal(summary.totalSubagents, 1);
  assert.equal(summary.contextPercent, 10);
});

test("sandboxPolicy exposes 5 real permission tiers, 3 sandbox profiles, and safe fallbacks", () => {
  assert.deepEqual(
    ZKALI_PERMISSION_TIERS.map((tier) => tier.id),
    ["plan", "build", "edit", "guarded", "yolo"],
  );
  assert.deepEqual(
    ZKALI_SANDBOX_PROFILES.map((profile) => profile.id),
    ["read-only", "workspace-write", "full-access"],
  );
  assert.ok(ZKALI_GUARDED_COMMAND_RULES.length >= 6);

  assert.equal(normalizeZkaliPermissionMode("build"), "build");
  assert.equal(normalizeZkaliPermissionMode("edit"), "edit");
  assert.equal(normalizeZkaliPermissionMode("guarded"), "guarded");
  assert.equal(normalizeZkaliPermissionMode("yolo"), "yolo");
  assert.equal(normalizeZkaliPermissionMode("unknown-mode"), DEFAULT_ZKALI_SANDBOX_SETTINGS.defaultMode);
  assert.equal(normalizeZkaliPermissionMode(null), "build");

  assert.equal(normalizeZkaliSandboxProfile("read-only"), "read-only");
  assert.equal(normalizeZkaliSandboxProfile("workspace-write"), "workspace-write");
  assert.equal(normalizeZkaliSandboxProfile("full-access"), "full-access");
  assert.equal(
    normalizeZkaliSandboxProfile("invalid"),
    DEFAULT_ZKALI_SANDBOX_SETTINGS.sandboxProfile,
  );

  assert.equal(getPermissionTierMeta("edit").badge, "Auto");
  assert.equal(getPermissionTierMeta("guarded").badge, "Turbo");
  assert.equal(getPermissionTierMeta("yolo").badge, "Full");
  assert.equal(getPermissionTierMeta("plan").badge, "Plan");
  assert.equal(getPermissionTierMeta("nonexistent").id, "build");
});
