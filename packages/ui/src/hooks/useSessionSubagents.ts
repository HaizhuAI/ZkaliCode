import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { ZCodeSessionEndedSubagent, ZCodeSessionSubagentsResult } from "@zcode/shared";
import { useServices } from "@/hooks/useServices.js";
import { logger } from "@/logger.js";

const PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export interface SessionSubagentsViewState {
  revision: number;
  ended: ZCodeSessionSubagentsResult["ended"];
  error: string | null;
  loading: boolean;
}

function emptyState(loading: boolean): SessionSubagentsViewState {
  return {
    revision: 0,
    ended: { total: 0, items: [] },
    error: null,
    loading,
  };
}

export function mergeEndedSubagentPages(
  current: readonly ZCodeSessionEndedSubagent[],
  incoming: readonly ZCodeSessionEndedSubagent[],
): ZCodeSessionEndedSubagent[] {
  const items = new Map(current.map((item) => [item.childSessionId, item]));
  for (const item of incoming) {
    if (!items.has(item.childSessionId)) items.set(item.childSessionId, item);
  }
  return [...items.values()];
}

export function resolveEndedSubagentRefreshTargetCount(options: {
  loadedItemCount: number;
  nextTotal: number;
  previousTotal: number;
  requestedCount: number;
}): number {
  if (options.loadedItemCount === 0) return options.requestedCount;
  return options.requestedCount + Math.max(0, options.nextTotal - options.previousTotal);
}

type RequestPage = (limit: number, cursor?: string) => Promise<ZCodeSessionSubagentsResult>;

// 每次刷新从首页重建已加载区间。中途失败时不提交半页，也不丢失上次的滚动锚点。
async function readEndedPages(
  requestPage: RequestPage,
  previous: SessionSubagentsViewState,
  append: boolean,
  isCurrent: () => boolean,
) {
  let items = append ? previous.ended.items : [];
  let cursor = append ? previous.ended.nextCursor : undefined;
  let revision = previous.revision;
  let target = previous.ended.items.length;
  let limit = append ? PAGE_SIZE : Math.min(MAX_PAGE_SIZE, Math.max(PAGE_SIZE, target));
  const visited = new Set<string>();
  while (isCurrent()) {
    if (cursor) visited.add(cursor);
    const page = await requestPage(limit, cursor);
    if (!isCurrent()) return;
    if (page.revision < revision) throw new Error("subagent_directory_revision_regressed");
    revision = page.revision;
    const { total, nextCursor } = page.ended;
    if (!cursor) {
      target = resolveEndedSubagentRefreshTargetCount({
        loadedItemCount: previous.ended.items.length,
        nextTotal: total,
        previousTotal: previous.ended.total,
        requestedCount: target,
      });
    }
    const merged = mergeEndedSubagentPages(items, page.ended.items);
    // 异常 keyset 不能导致无限续页或在“再显示”时反复读取相同内容。
    if (nextCursor && (visited.has(nextCursor) || merged.length === items.length)) {
      throw new Error("subagent_directory_cursor_stalled");
    }
    items = merged;
    if (append || !nextCursor || items.length >= target) {
      return { revision, ended: { total, items, ...(nextCursor ? { nextCursor } : {}) } };
    }
    cursor = nextCursor;
    limit = Math.min(PAGE_SIZE, target - items.length);
  }
}

function createDirectoryReader(
  requestPage: RequestPage | null,
  scope: { sessionId?: string | null; workspaceKey: string },
) {
  let state = emptyState(requestPage !== null);
  const listeners = new Set<() => void>();
  let active: { refreshPending: boolean } | null = null;

  function publish(next: SessionSubagentsViewState) {
    state = next;
    for (const listener of listeners) listener();
  }

  async function read(append: boolean) {
    if (!requestPage || !listeners.size) return;
    if (active) {
      // 投影可能在查询途中连续更新。只合并刷新信号，不能丢掉最后一次更新。
      if (!append) active.refreshPending = true;
      return;
    }
    if (append && !state.ended.nextCursor) return;
    const request = { refreshPending: false };
    active = request;
    const previous = state;
    if (!previous.loading || previous.error) publish({ ...previous, loading: true, error: null });
    try {
      const result = await readEndedPages(requestPage, previous, append, () => active === request);
      if (active === request && result) {
        publish({ ...result, loading: request.refreshPending, error: null });
      }
    } catch (error) {
      if (active !== request) return;
      const message = error instanceof Error ? error.message : String(error);
      logger.warn("[subagent-directory] 读取子智能体目录失败", { ...scope, error: message });
      publish({ ...previous, loading: request.refreshPending, error: message });
    } finally {
      if (active === request) {
        active = null;
        if (request.refreshPending) void read(false);
      }
    }
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        // Strict Mode 会先清理再订阅。旧 Promise 不可占用新一轮的请求槽或覆盖结果。
        if (!listeners.size) active = null;
      };
    },
    refresh: () => read(false),
    loadMore: () => read(true),
  };
}

export function useSessionSubagents(options: {
  enabled?: boolean;
  refreshKey?: string | number | null;
  remoteSessionId?: string;
  sessionId?: string | null;
  workspaceIdentity?: string;
  workspacePath: string;
}) {
  const { zcodeAgentService } = useServices();
  const { sessionId, workspacePath, remoteSessionId, enabled = true } = options;
  const workspaceIdentity = options.workspaceIdentity?.trim();
  // 作用域变化时在渲染阶段即选用新快照，避免等待 effect 清空旧目录造成跨工作区闪现。
  const reader = useMemo(() => {
    const scope = { sessionId, workspaceKey: workspaceIdentity || workspacePath };
    if (!enabled || !sessionId) return createDirectoryReader(null, scope);
    return createDirectoryReader(
      (endedLimit, endedCursor) =>
        zcodeAgentService.listSessionSubagents({
          workspacePath,
          ...(workspaceIdentity ? { workspaceIdentity } : {}),
          ...(remoteSessionId ? { remoteSessionId } : {}),
          sessionId,
          endedLimit,
          ...(endedCursor ? { endedCursor } : {}),
        }),
      scope,
    );
  }, [enabled, sessionId, workspaceIdentity, workspacePath, remoteSessionId, zcodeAgentService]);
  const state = useSyncExternalStore(reader.subscribe, reader.getSnapshot, reader.getSnapshot);

  useEffect(() => {
    void reader.refresh();
  }, [reader, options.refreshKey]);

  return { ...state, loadMore: reader.loadMore, refresh: reader.refresh };
}
