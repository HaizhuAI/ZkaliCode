import {
  CircleAlert,
  CircleCheck,
  History,
  LoaderCircle,
  RefreshCw,
  UsersRound,
} from "lucide-react";
import { cn } from "@/components/lib/utils.js";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import type { ZCodeSessionEndedSubagent } from "@zcode/shared";
import type { RunningSubagentSummary } from "@zcode/shared/zcode-protocol-v4";
import { WorkflowAgentFace } from "@/components/workflow-timeline/WorkflowAgentFace.js";
import { useToolPresentationCapabilities } from "@/ToolCallBlocks/presentationCapabilities.js";
import { SUBAGENT_WORKFLOW_COLOR } from "@/lib/subagentColors.js";
import { Button } from "@/components/ui/button.js";
import { useSessionSubagents } from "@/hooks/useSessionSubagents.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import type {
  OpenScopedSubagentSideTabRequest,
  SubagentDirectorySidePaneTab,
} from "@/lib/workspaceSidePane.js";
import { formatTaskRelativeTime } from "@/lib/taskListItemPresentation.js";
import type { PaneWorkspaceScope } from "@/v4/paneLayoutStore.js";
import type { SessionLease } from "@/v4/sessionDataLayer.js";
import { V4PaneConversationProvider, useV4Conversation } from "@/v4/V4ConversationContext.js";
import { useConversationProjection } from "@/v4/useConversationProjection.js";

type DirectoryItem = RunningSubagentSummary | ZCodeSessionEndedSubagent;

type DirectoryScope = "all" | "running" | "ended";

const EMPTY_RUNNING: readonly RunningSubagentSummary[] = [];

export function buildSubagentDirectoryOpenRequest(
  tab: SubagentDirectorySidePaneTab,
  item: DirectoryItem,
): OpenScopedSubagentSideTabRequest {
  return {
    workspacePath: tab.workspacePath,
    ...(tab.workspaceIdentity ? { workspaceIdentity: tab.workspaceIdentity } : {}),
    ...(tab.remoteSessionId ? { remoteSessionId: tab.remoteSessionId } : {}),
    rootSessionId: tab.rootSessionId,
    parentSessionId: tab.parentSessionId,
    childSessionId: item.childSessionId,
    subagentType: item.subagentType,
    title: item.title,
  };
}

const DirectoryRow = memo(function DirectoryRow({
  item,
  onOpen,
}: {
  item: DirectoryItem;
  onOpen: (item: DirectoryItem) => void;
}) {
  const { intl } = useZCodeIntl();
  const timestamp = "endedAt" in item ? item.endedAt : item.startedAt;
  const presentation = useToolPresentationCapabilities();
  const configuredColor = presentation.agentColor?.(item.subagentType);
  const faceStatus =
    item.status === "success"
      ? "done"
      : item.status === "running"
        ? "running"
        : item.status === "failed"
          ? "failed"
          : undefined;
  const status = intl.formatMessage({ id: `subagentDirectory.status.${item.status}` });
  const title = item.title.trim() || item.subagentType;
  return (
    <button
      type="button"
      data-child-status={item.status}
      className="flex w-full min-w-0 items-start gap-3 rounded-lg px-3 py-2.5 text-left text-ui-base transition-colors hover:bg-hover"
      onClick={() => onOpen(item)}
    >
      <span aria-hidden="true" className="flex h-[1lh] w-5 shrink-0 items-center justify-center">
        <WorkflowAgentFace
          avatarIndex={undefined}
          name={item.subagentType}
          status={faceStatus}
          idle={item.status === "cancelled" || item.status === "lost"}
          showCompletionMark={item.status === "success"}
          color={configuredColor ? SUBAGENT_WORKFLOW_COLOR[configuredColor] : undefined}
          className="size-5"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate font-medium text-foreground" title={title}>
            {title}
          </span>
          <span
            className={cn(
              "text-ui-sm",
              item.status === "success" && "sr-only",
              item.status === "running" && "text-zk-emerald",
              (item.status === "waiting" || item.status === "blocked") && "text-zk-amber",
              (item.status === "failed" || item.status === "lost") &&
                "text-destructive-surface-foreground",
              item.status === "cancelled" && "text-foreground-subtle",
            )}
          >
            {status}
          </span>
          {timestamp ? (
            <span className="shrink-0 text-ui-sm tabular-nums text-foreground-subtle">
              {formatTaskRelativeTime(timestamp, intl)}
            </span>
          ) : null}
        </span>
        <span className="mt-1 flex items-center gap-2 text-ui-sm text-foreground-subtle">
          {title !== item.subagentType && (
            <span
              className="max-w-[45%] shrink-0 truncate rounded-sm bg-surface px-1.5 font-mono"
              title={item.subagentType}
            >
              {item.subagentType}
            </span>
          )}
          {item.summary && (
            <span className="truncate" title={item.summary}>
              {item.summary}
            </span>
          )}
        </span>
      </span>
    </button>
  );
});

export const SubagentDirectorySidePane = memo(function SubagentDirectorySidePane({
  tab,
  onOpenSubagentSession,
}: {
  tab: SubagentDirectorySidePaneTab;
  onOpenSubagentSession: (request: OpenScopedSubagentSideTabRequest) => void;
}) {
  const scope = useMemo<PaneWorkspaceScope>(
    () => ({
      workspacePath: tab.workspacePath,
      ...(tab.workspaceIdentity ? { workspaceIdentity: tab.workspaceIdentity } : {}),
      ...(tab.remoteSessionId ? { remoteSessionId: tab.remoteSessionId } : {}),
    }),
    [tab.remoteSessionId, tab.workspaceIdentity, tab.workspacePath],
  );
  return (
    <V4PaneConversationProvider scope={scope}>
      {/* 租约随作用域一起卸载，避免 effect 切换之前用旧父会话的快照渲染新目录。 */}
      <SubagentDirectoryContents
        key={JSON.stringify([
          tab.workspaceIdentity?.trim() || tab.workspacePath,
          tab.remoteSessionId,
          tab.rootSessionId,
          tab.parentSessionId,
        ])}
        tab={tab}
        onOpenSubagentSession={onOpenSubagentSession}
      />
    </V4PaneConversationProvider>
  );
});

const SubagentDirectoryContents = memo(function SubagentDirectoryContents({
  tab,
  onOpenSubagentSession,
}: {
  tab: SubagentDirectorySidePaneTab;
  onOpenSubagentSession: (request: OpenScopedSubagentSideTabRequest) => void;
}) {
  const { intl } = useZCodeIntl();
  const { layer } = useV4Conversation();
  const [lease, setLease] = useState<SessionLease | null>(null);
  const projection = useConversationProjection(lease);
  const subagents = projection.snapshot?.subagents;
  useEffect(() => {
    const nextLease = layer.acquire(tab.parentSessionId);
    setLease(nextLease);
    return () => nextLease.release();
  }, [layer, tab.parentSessionId]);
  const directory = useSessionSubagents({
    enabled: projection.snapshot !== null,
    workspacePath: tab.workspacePath,
    workspaceIdentity: tab.workspaceIdentity,
    remoteSessionId: tab.remoteSessionId,
    sessionId: tab.parentSessionId,
    refreshKey: subagents?.revision ?? 0,
  });
  const running = subagents?.running ?? EMPTY_RUNNING;
  const endedTotal = subagents?.endedTotal ?? 0;
  const [scope, setScope] = useState<DirectoryScope>("all");
  const handleOpen = useCallback(
    (item: DirectoryItem) => {
      onOpenSubagentSession(buildSubagentDirectoryOpenRequest(tab, item));
    },
    [onOpenSubagentSession, tab],
  );
  const ended = useMemo(() => {
    // 旧分页响应可以晚于分支回退或 child 恢复运行。此时只保留当前投影仍认可的历史项。
    if (!subagents) return directory.ended.items;
    const ids = new Set(subagents.childSessionIds);
    for (const item of subagents.running) ids.delete(item.childSessionId);
    return directory.ended.items.filter((item) => ids.has(item.childSessionId));
  }, [directory.ended.items, subagents]);
  const ready = projection.snapshot !== null;
  const failed = ready ? directory.error !== null : projection.status === "error";
  const busy = !failed && (!ready || directory.loading);
  const showRunning = scope !== "ended" && running.length > 0;
  const showHistory = scope !== "running";
  const empty = !showRunning && (!showHistory || ended.length === 0);
  const counts = { all: running.length + endedTotal, running: running.length, ended: endedTotal };

  return (
    <div
      data-testid="subagent-directory"
      className="zk-inspector flex size-full min-h-0 min-w-0 flex-col bg-background"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2.5">
        <div
          role="group"
          aria-label={intl.formatMessage({ id: "subagentDirectory.title" })}
          className="flex min-w-0 flex-1 flex-wrap gap-0.5 rounded-lg bg-surface p-0.5"
        >
          {(["all", "running", "ended"] as const).map((value) => (
            <button
              key={value}
              type="button"
              data-scope={value}
              aria-pressed={scope === value}
              className="inline-flex min-h-7 flex-auto items-center justify-center gap-1.5 rounded-md px-2 text-ui-sm text-foreground-subtle transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-xs"
              onClick={() => setScope(value)}
            >
              {intl.formatMessage({ id: `subagentDirectory.${value}` })}
              <span className="tabular-nums text-foreground-subtle">
                {ready ? counts[value] : "—"}
              </span>
            </button>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-md"
          className="text-foreground-subtle"
          aria-label={intl.formatMessage({ id: "common.refresh" })}
          title={intl.formatMessage({ id: "common.refresh" })}
          disabled={!ready || busy}
          onClick={() => void directory.refresh()}
        >
          <RefreshCw className={cn("size-3.5", busy && "motion-safe:animate-spin")} />
        </Button>
      </div>

      {failed && (
        <div
          role="alert"
          className="mx-3 mt-2 shrink-0 flex flex-wrap items-center gap-2 rounded-xl border border-border p-3 text-ui-sm text-foreground"
        >
          <CircleAlert className="size-4 text-destructive-surface-foreground" aria-hidden />
          {intl.formatMessage({ id: "subagentDirectory.loadFailed" })}
          {ready && (
            <Button
              type="button"
              variant="outline"
              className="ml-auto"
              onClick={() => void directory.refresh()}
            >
              {intl.formatMessage({ id: "common.retry" })}
            </Button>
          )}
        </div>
      )}
      <div key={scope} aria-busy={busy} className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
        {showRunning && (
          <section data-directory-group="running">
            <h3 className="flex items-center gap-2 px-3 pb-1.5 text-ui-sm font-medium text-foreground-subtle">
              <UsersRound className="size-3.5 text-zk-cyan" aria-hidden />
              {intl.formatMessage({ id: "subagentDirectory.running" })}
            </h3>
            {running.map((item) => (
              <DirectoryRow key={item.childSessionId} item={item} onOpen={handleOpen} />
            ))}
          </section>
        )}
        {showHistory && ended.length > 0 && (
          <section
            data-directory-group="ended"
            className={showRunning ? "mt-3 border-t border-border pt-3" : undefined}
          >
            <h3 className="flex items-center gap-2 px-3 pb-1.5 text-ui-sm font-medium text-foreground-subtle">
              <History className="size-3.5" aria-hidden />
              {intl.formatMessage({ id: "subagentDirectory.ended" })}
              {ended.length < endedTotal && (
                <span className="ml-auto tabular-nums">
                  {ended.length} / {endedTotal}
                </span>
              )}
            </h3>
            {ended.map((item) => (
              <DirectoryRow key={item.childSessionId} item={item} onOpen={handleOpen} />
            ))}
          </section>
        )}
        {!failed &&
          empty && (
            <div
              role="status"
              className="flex flex-col items-center gap-3 px-4 py-10 text-center text-ui-sm text-foreground-subtle"
            >
              {busy ? (
                <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden />
              ) : (
                <CircleCheck className="size-5" aria-hidden />
              )}
              {intl.formatMessage({
                id: busy
                  ? "common.loading"
                  : scope === "running"
                    ? "subagentDirectory.runningEmpty"
                    : "subagentDirectory.empty",
              })}
            </div>
          )}
        {showHistory && directory.ended.nextCursor && (
          <div className="px-3 pt-2">
            <Button
              type="button"
              variant="ghost"
              className="w-full text-ui-sm"
              disabled={busy}
              onClick={() => void directory.loadMore()}
            >
              {intl.formatMessage({ id: busy ? "common.loading" : "subagentDirectory.showMore" })}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
});
