// 用真实 React 提交和可控的只读 RPC 检查跨作用域的渲染顺序。无需后端或账号。
import { build } from "esbuild";
import { chromium } from "playwright-core";

const { outputFiles } = await build({
  bundle: true,
  write: false,
  jsx: "automatic",
  tsconfig: "packages/ui/tsconfig.json",
  define: { "process.env.NODE_ENV": '"development"', "import.meta.env": "{}" },
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: `
      import { StrictMode, useLayoutEffect } from "react";
      import { createRoot } from "react-dom/client";
      import { flushSync } from "react-dom";
      import { ServiceProvider } from "@/hooks/useServices.js";
      import { useSessionSubagents } from "@/hooks/useSessionSubagents.js";
      const root = createRoot(document.body);
      const calls = [];
      const commits = [];
      const services = { zcodeAgentService: { listSessionSubagents: (params) =>
        new Promise((resolve, reject) => calls.push({ params, resolve, reject })) } };
      function Directory(props) {
        const directory = useSessionSubagents(props);
        useLayoutEffect(() => {
          window.directory = directory;
          commits.push(document.body.textContent);
        });
        return <output>{directory.ended.items.map(row => row.childSessionId).join(",")}</output>;
      }
      window.scenario = { calls, commits, render: (props) => flushSync(() => root.render(
        <StrictMode><ServiceProvider services={services}><Directory {...props} /></ServiceProvider></StrictMode>
      )) };
    `,
  },
});

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: "chrome" },
);
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: outputFiles[0].text });
  await page.evaluate(async () => {
    const { calls, commits, render } = window.scenario;
    const assert = (condition, message) => {
      if (!condition) throw new Error(message);
    };
    const settle = async (call, revision, ids, nextCursor, total = 50) => {
      call.resolve({
        revision,
        running: [],
        childSessionIds: ids,
        ended: {
          items: ids.map((childSessionId) => ({
            childSessionId,
            status: "success",
            subagentType: "viewer",
            title: childSessionId,
          })),
          total,
          nextCursor,
        },
      });
      await new Promise(requestAnimationFrame);
    };
    const a = {
      sessionId: "p",
      workspacePath: "/same",
      workspaceIdentity: "A",
      remoteSessionId: "r",
    };
    const b = { ...a, workspaceIdentity: "B" };
    render(a);
    await settle(calls.at(-1), 1, ["first"], "c1");
    assert(document.body.textContent === "first", "StrictMode remount lost initial query");
    void window.directory.loadMore();
    const oldPage = calls.at(-1);
    commits.length = 0;
    render(b);
    assert(
      commits.every((text) => !text),
      "prior workspace visible during scope change",
    );
    assert(calls.at(-1).params.workspaceIdentity === "B", "prior request blocked next workspace");
    const oldRemote = calls.at(-1);
    const scope = { ...b, remoteSessionId: "r2" };
    render(scope);
    const current = calls.at(-1);
    assert(current.params.remoteSessionId === "r2", "remote reconnect did not reset scope");
    await settle(oldPage, 2, ["stale"]);
    oldRemote.reject(new Error("stale failure"));
    render({ ...scope, refreshKey: 2 });
    render({ ...scope, refreshKey: 3 });
    assert(
      calls.at(-1) === current && !window.directory.error,
      "stale completion cleared active read",
    );
    const count = calls.length;
    await settle(current, 3, ["ok"], "c1");
    assert(calls.length === count + 1, "refresh signals were lost or duplicated");
    await settle(calls.at(-1), 4, ["ok", "ok"], "c1");
    assert(document.body.textContent === "ok", "first page contains duplicates");
    void window.directory.loadMore();
    void window.directory.loadMore();
    assert(
      calls.length === count + 2 && calls.at(-1).params.endedCursor === "c1",
      "load more raced",
    );
    await settle(calls.at(-1), 5, ["ok", "last", "last"], "c2");
    assert(document.body.textContent === "ok,last", "pagination duplicated children");
    void window.directory.refresh();
    await settle(calls.at(-1), 6, ["new"], "loop");
    const stalled = calls.at(-1);
    await settle(stalled, 6, ["new"], "loop");
    assert(calls.at(-1) === stalled && window.directory.error, "cursor loop did not stop");
    assert(document.body.textContent === "ok,last", "error discarded last good page");
    void window.directory.refresh();
    await settle(calls.at(-1), 7, ["new", "ok", "last"]);
    assert(!window.directory.error && document.body.textContent === "new,ok,last", "retry failed");
    void window.directory.refresh();
    await settle(calls.at(-1), 6, ["outdated"]);
    assert(
      window.directory.error && document.body.textContent === "new,ok,last",
      "revision regressed",
    );
    void window.directory.refresh();
    await settle(calls.at(-1), 8, ["next", "new", "ok"], "c3", 51);
    assert(calls.at(-1).params.endedCursor === "c3", "live insertion lost the loaded tail");
    await settle(calls.at(-1), 8, ["last"], "c4", 51);
    assert(document.body.textContent === "next,new,ok,last", "loaded page depth shrank");
    void window.directory.refresh();
    const pending = calls.at(-1);
    render({ ...scope, enabled: false });
    await settle(pending, 9, ["hidden"], "unused");
    assert(!document.body.textContent && calls.at(-1) === pending, "disabled reader still active");
    render(scope);
    await settle(calls.at(-1), 1, ["back"]);
    assert(document.body.textContent === "back", "re-enabled reader did not restart");
  });
  console.log("Subagent directory browser checks passed.");
} finally {
  await browser.close();
}
