import type {
  ConversationRow,
  ConversationSnapshot,
  TurnHeaderRow,
  TurnMetrics,
} from "@zcode/shared/zcode-protocol-v4";

/**
 * 紧凑 Token 格式化（对齐 DSH token-format.js）：
 * < 1000 原值；< 1e6 -> K（>=100 取整，否则保留 1 位小数）；>= 1e6 -> M。
 */
export function formatCompactTokens(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  if (safe < 1000) return String(safe);
  const scale = (n: number) => (n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10));
  if (safe < 1_000_000) return `${scale(safe / 1000)}K`;
  return `${scale(safe / 1_000_000)}M`;
}

export function formatExactTokens(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return safe.toLocaleString("en-US");
}

/**
 * 诚实缓存命中率格式化（移植自 DSH formatCacheHitPercent）：
 * 当存在未命中 Token（cacheRead < promptTotal）时，绝不向上舍入虚报 "100"，
 * 自动扩展小数位至 99.9 / 99.99 / 99.999 直到诚实反映非 100% 命中。
 */
export function formatCacheHitPercent(
  cacheRead: number,
  promptTotal: number,
  defaultDecimalPlaces = 1,
): string | null {
  const total = Math.max(0, Math.round(promptTotal));
  if (total <= 0) return null;
  const read = Math.min(total, Math.max(0, Math.round(cacheRead)));
  if (read === total) return "100";
  if (read === 0) return "0";
  const pct = (read / total) * 100;
  for (let dp = defaultDecimalPlaces; dp <= 4; dp += 1) {
    const factor = 10 ** dp;
    const rounded = Math.round(pct * factor) / factor;
    if (rounded > 0 && rounded < 100) {
      return dp === 0 ? String(Math.round(rounded)) : rounded.toFixed(dp).replace(/\.0+$/u, "");
    }
  }
  return pct < 50 ? "<0.01" : "99.99";
}

export function formatCacheHitFromRate(rate: number | null | undefined, dp = 1): string | null {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return null;
  const clamped = Math.min(1, Math.max(0, rate));
  if (clamped >= 1) return "100";
  if (clamped <= 0) return "0";
  const pct = clamped * 100;
  for (let places = dp; places <= 4; places += 1) {
    const factor = 10 ** places;
    const rounded = Math.round(pct * factor) / factor;
    if (rounded > 0 && rounded < 100) {
      return places === 0
        ? String(Math.round(rounded))
        : rounded.toFixed(places).replace(/\.0+$/u, "");
    }
  }
  return pct < 50 ? "<0.01" : "99.99";
}

export function formatTps(tps: number | null | undefined): string | null {
  if (tps === null || tps === undefined || !Number.isFinite(tps) || tps <= 0) return null;
  if (tps >= 100) return String(Math.round(tps));
  return (Math.round(tps * 10) / 10).toFixed(1).replace(/\.0$/u, "");
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) return "0s";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) {
    return `${(Math.round(seconds * 10) / 10).toFixed(1).replace(/\.0$/u, "")}s`;
  }
  const roundedSec = Math.round(seconds);
  const mins = Math.floor(roundedSec / 60);
  const remSec = roundedSec % 60;
  if (mins < 60) return `${mins}m${remSec}s`;
  const hours = Math.floor(mins / 60);
  return `${hours}h${mins % 60}m`;
}

export interface LatencySegmentWidths {
  ttftPct: number;
  decodePct: number;
  toolPct: number;
  otherPct: number;
  totalMs: number;
}

export function computeLatencySegments(input: {
  ttftMs?: number;
  decodeMs?: number;
  toolMs?: number;
  totalMs?: number;
}): LatencySegmentWidths {
  const ttft = Math.max(0, input.ttftMs ?? 0);
  const decode = Math.max(0, input.decodeMs ?? 0);
  const tool = Math.max(0, input.toolMs ?? 0);
  const rawSum = ttft + decode + tool;
  const total = Math.max(rawSum, input.totalMs ?? 0);
  const other = Math.max(0, total - rawSum);
  if (total <= 0) {
    return { ttftPct: 0, decodePct: 0, toolPct: 0, otherPct: 0, totalMs: 0 };
  }
  return {
    ttftPct: (ttft / total) * 100,
    decodePct: (decode / total) * 100,
    toolPct: (tool / total) * 100,
    otherPct: (other / total) * 100,
    totalMs: total,
  };
}

export interface DerivedTurnStatRow {
  turnIndex: number;
  hasInputUsage: boolean;
  hasOutputUsage: boolean;
  turnId: string;
  state: TurnHeaderRow["state"];
  startedAt: number;
  endedAt?: number;
  totalDurationMs: number;
  modelLabel: string;
  inputTokens: number;
  uncachedInputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  totalTokens: number;
  cacheHitRate: number | null;
  ttftMs: number | null;
  decodeDurationMs: number;
  modelDurationMs: number;
  toolDurationMs: number;
  tokensPerSecond: number | null;
  toolCallCount: number;
  subagentCount: number;
  modelRequestCount: number;
}

export interface DerivedSessionTelemetry {
  turnsCount: number;
  stepsCount: number;
  totalTokens: number;
  inputTokens: number;
  uncachedInputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  cacheHitRate: number | null;
  latestCacheHitRate: number | null;
  avgTokensPerSecond: number | null;
  latestTokensPerSecond: number | null;
  avgTtftMs: number | null;
  totalLlmMs: number;
  totalToolMs: number;
  totalToolCalls: number;
  totalSubagents: number;
  contextUsed: number;
  contextMax: number | null;
  contextPercent: number | null;
  contextBreakdown: ReadonlyArray<{ key: string; tokens: number }>;
  autoCompactThresholdTokens: number | null;
  isRunning: boolean;
  turnRows: DerivedTurnStatRow[];
}

export function resolveTurnMetricsFromHeader(
  header: TurnHeaderRow | undefined,
  fallbackModel?: string | null,
  fallbackToolCount = 0,
  fallbackSubagentCount = 0,
): TurnMetrics | null {
  if (!header) return null;
  const m = header.turnMetrics;
  const outputTokens = m?.outputTokens ?? header.outputTokens ?? 0;
  const inputTokens = m?.inputTokens ?? 0;
  const cacheReadTokens = m?.cacheReadTokens ?? 0;
  const cacheWriteTokens = m?.cacheWriteTokens ?? 0;
  const reasoningTokens = m?.reasoningTokens ?? 0;
  const uncachedInputTokens =
    m?.uncachedInputTokens ?? Math.max(0, inputTokens - cacheReadTokens - cacheWriteTokens);
  const totalDurationMs =
    header.activeMs ??
    (header.endedAt !== undefined ? Math.max(0, header.endedAt - header.startedAt) : 0);
  const modelDurationMs = m?.modelDurationMs ?? header.modelDurationMs ?? 0;
  const toolDurationMs = m?.toolDurationMs ?? header.toolDurationMs ?? 0;
  const decodeDurationMs =
    m?.decodeDurationMs ??
    (modelDurationMs > 0
      ? Math.max(1, modelDurationMs - (m?.ttftMs ?? 0))
      : totalDurationMs > 0
        ? Math.max(1, totalDurationMs - toolDurationMs)
        : 0);
  const tokensPerSecond =
    m?.tokensPerSecond ??
    (outputTokens > 0 && decodeDurationMs > 0
      ? Math.round((outputTokens / (decodeDurationMs / 1000)) * 10) / 10
      : undefined);
  const cacheHitRate =
    m?.cacheHitRate !== undefined
      ? m.cacheHitRate
      : inputTokens > 0
        ? Math.min(1, Math.max(0, cacheReadTokens / inputTokens))
        : null;

  if (
    outputTokens === 0 &&
    inputTokens === 0 &&
    totalDurationMs === 0 &&
    fallbackToolCount === 0 &&
    !m
  ) {
    return null;
  }

  return {
    providerId: m?.providerId,
    modelId: m?.modelId ?? (fallbackModel || undefined),
    inputTokens,
    uncachedInputTokens,
    outputTokens,
    reasoningTokens,
    cacheReadTokens,
    cacheWriteTokens,
    firstTokenAt: m?.firstTokenAt,
    ttftMs: m?.ttftMs,
    decodeDurationMs: decodeDurationMs > 0 ? decodeDurationMs : undefined,
    modelDurationMs: modelDurationMs > 0 ? modelDurationMs : undefined,
    toolDurationMs: toolDurationMs > 0 ? toolDurationMs : undefined,
    tokensPerSecond,
    cacheHitRate,
    modelRequestCount: m?.modelRequestCount ?? (outputTokens > 0 ? 1 : 0),
    toolCallCount: Math.max(m?.toolCallCount ?? 0, fallbackToolCount),
    subagentCount: Math.max(m?.subagentCount ?? 0, fallbackSubagentCount),
    finishReason: m?.finishReason,
  };
}

export function deriveSessionTelemetry(
  rows: readonly ConversationRow[],
  snapshot: ConversationSnapshot | null | undefined,
): DerivedSessionTelemetry {
  const toolCountsByTurn = new Map<string, number>();
  const subagentCountsByTurn = new Map<string, number>();
  const modelByTurn = new Map<string, string>();
  const headers: TurnHeaderRow[] = [];

  for (const row of rows) {
    if (row.kind === "turnHeader") {
      headers.push(row);
    } else if (row.kind === "toolCall") {
      toolCountsByTurn.set(row.turnId, (toolCountsByTurn.get(row.turnId) ?? 0) + 1);
    } else if (row.kind === "subagent") {
      subagentCountsByTurn.set(row.turnId, (subagentCountsByTurn.get(row.turnId) ?? 0) + 1);
    } else if (row.kind === "assistantText" && row.model) {
      modelByTurn.set(row.turnId, row.model);
    }
  }

  let stepsCount = 0;
  let totalInput = 0;
  let totalOutput = 0;
  let totalReasoning = 0;
  let totalCacheRead = 0;
  let totalCacheWrite = 0;
  let totalLlmMs = 0;
  let totalToolMs = 0;
  let totalDecodeMs = 0;
  let totalDecodeOutput = 0;
  let ttftSum = 0;
  let ttftCount = 0;
  let totalToolCalls = 0;
  let totalSubagents = 0;
  let latestTps: number | null = null;
  const turnRows: DerivedTurnStatRow[] = [];

  headers.forEach((header, idx) => {
    const tTools = toolCountsByTurn.get(header.turnId) ?? 0;
    const tSubs = subagentCountsByTurn.get(header.turnId) ?? 0;
    const fallbackModel = modelByTurn.get(header.turnId) ?? snapshot?.config?.model ?? null;
    const resolved = resolveTurnMetricsFromHeader(header, fallbackModel, tTools, tSubs);
    const inTok = resolved?.inputTokens ?? 0;
    const outTok = resolved?.outputTokens ?? header.outputTokens ?? 0;
    const reasonTok = resolved?.reasoningTokens ?? 0;
    const cacheRead = resolved?.cacheReadTokens ?? 0;
    const cacheWrite = resolved?.cacheWriteTokens ?? 0;
    const uncached = resolved?.uncachedInputTokens ?? Math.max(0, inTok - cacheRead - cacheWrite);
    const totalDurationMs =
      header.activeMs ??
      (header.endedAt !== undefined ? Math.max(0, header.endedAt - header.startedAt) : 0);
    const modelMs = resolved?.modelDurationMs ?? header.modelDurationMs ?? 0;
    const toolMs = resolved?.toolDurationMs ?? header.toolDurationMs ?? 0;
    const decodeMs = resolved?.decodeDurationMs ?? 0;
    const reqs = resolved?.modelRequestCount ?? (outTok > 0 ? 1 : 0);

    stepsCount += reqs;
    totalInput += inTok;
    totalOutput += outTok;
    totalReasoning += reasonTok;
    totalCacheRead += cacheRead;
    totalCacheWrite += cacheWrite;
    totalLlmMs += modelMs > 0 ? modelMs : decodeMs;
    totalToolMs += toolMs;
    totalToolCalls += resolved?.toolCallCount ?? tTools;
    totalSubagents += resolved?.subagentCount ?? tSubs;

    if (decodeMs > 0 && outTok > 0) {
      totalDecodeMs += decodeMs;
      totalDecodeOutput += outTok;
    }
    if (resolved?.ttftMs !== undefined && resolved.ttftMs >= 0) {
      ttftSum += resolved.ttftMs;
      ttftCount += 1;
    }
    if (resolved?.tokensPerSecond !== undefined && resolved.tokensPerSecond > 0) {
      latestTps = resolved.tokensPerSecond;
    }

    const modelLabel =
      resolved?.providerId && resolved?.modelId
        ? `${resolved.providerId}/${resolved.modelId}`
        : (resolved?.modelId ?? fallbackModel ?? "—");

    turnRows.push({
      turnIndex: idx + 1,
      hasInputUsage: header.turnMetrics?.inputTokens !== undefined,
      hasOutputUsage: (header.turnMetrics?.outputTokens ?? header.outputTokens) !== undefined,
      turnId: header.turnId,
      state: header.state,
      startedAt: header.startedAt,
      endedAt: header.endedAt,
      totalDurationMs,
      modelLabel,
      inputTokens: inTok,
      uncachedInputTokens: uncached,
      outputTokens: outTok,
      reasoningTokens: reasonTok,
      cacheReadTokens: cacheRead,
      cacheWriteTokens: cacheWrite,
      totalTokens: inTok + outTok,
      cacheHitRate: resolved?.cacheHitRate ?? null,
      ttftMs: resolved?.ttftMs ?? null,
      decodeDurationMs: decodeMs,
      modelDurationMs: modelMs,
      toolDurationMs: toolMs,
      tokensPerSecond: resolved?.tokensPerSecond ?? null,
      toolCallCount: resolved?.toolCallCount ?? tTools,
      subagentCount: resolved?.subagentCount ?? tSubs,
      modelRequestCount: reqs,
    });
  });

  // 合并 snapshot.usage.cumulative 作为权威兜底（例如窗口分页截断旧行时）。
  const cum = snapshot?.usage?.cumulative;
  const effInput = Math.max(totalInput, cum?.inputTokens ?? 0);
  const effOutput = Math.max(totalOutput, cum?.outputTokens ?? 0);
  const effCacheRead = Math.max(totalCacheRead, cum?.cacheReadTokens ?? 0);
  const effCacheWrite = Math.max(totalCacheWrite, cum?.cacheWriteTokens ?? 0);
  const effUncached = Math.max(0, effInput - effCacheRead - effCacheWrite);

  const snapshotCache = snapshot?.usage?.contextWindow?.cache;
  const sessionCacheHitRate =
    effInput > 0
      ? Math.min(1, Math.max(0, effCacheRead / effInput))
      : (snapshotCache?.hitRate ?? null);
  // 最近一轮可能尚未返回用量，不能将上一轮或会话累计当作本轮数据。
  const lastTurn = turnRows.at(-1);
  const effLatestCacheHit = lastTurn
    ? lastTurn.cacheHitRate
    : (snapshotCache?.latestHitRate ?? null);

  const avgTps =
    totalDecodeMs > 0 && totalDecodeOutput > 0
      ? Math.round((totalDecodeOutput / (totalDecodeMs / 1000)) * 10) / 10
      : latestTps;

  const ctx = snapshot?.usage?.contextWindow ?? null;
  const contextUsed = ctx?.usedTokens ?? 0;
  const contextMax = ctx?.maxTokens ?? null;
  const contextPercent =
    contextMax && contextMax > 0
      ? Math.min(100, Math.round((contextUsed / contextMax) * 100))
      : null;

  const contextBreakdown = (ctx?.breakdown ?? []).map((item) => ({
    key: item.source,
    tokens: Math.max(0, Math.round(item.chars / 3)),
  }));

  return {
    turnsCount: headers.length,
    stepsCount,
    totalTokens: effInput + effOutput,
    inputTokens: effInput,
    uncachedInputTokens: effUncached,
    outputTokens: effOutput,
    reasoningTokens: totalReasoning,
    cacheReadTokens: effCacheRead,
    cacheWriteTokens: effCacheWrite,
    cacheHitRate: sessionCacheHitRate,
    latestCacheHitRate: effLatestCacheHit,
    avgTokensPerSecond: avgTps,
    latestTokensPerSecond: lastTurn?.tokensPerSecond ?? null,
    avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
    totalLlmMs,
    totalToolMs,
    totalToolCalls,
    totalSubagents,
    contextUsed,
    contextMax,
    contextPercent,
    contextBreakdown,
    autoCompactThresholdTokens: ctx?.autoCompactThresholdTokens ?? null,
    isRunning: snapshot?.control?.phase === "running" || snapshot?.control?.phase === "prewarming",
    turnRows,
  };
}
