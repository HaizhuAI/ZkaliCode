import assert from "node:assert/strict";
import test from "node:test";
import { createWindowRuntime } from "../../packages/zcode-cua/src/window-runtime.js";

const context = { sessionId: "s", runtimeScope: "main", workspaceKey: "w" };
const app = { pid: 81, name: "Demo", bundle_id: "win32.demo" };
const window = { window_id: 42, title: "Test" };
const target = { type: "element", index: 1 };

function harness(reply = async () => ({ app, window })) {
  let opened = 0,
    closed = 0;
  const runtime = createWindowRuntime(() => {
    opened++;
    return { request: reply, close: () => closed++ };
  });
  const run = (toolName = "list_apps", args = {}, patch = {}, signal) =>
    runtime.execute({
      context: { ...context, ...patch },
      toolName,
      arguments: args,
      signal,
    });
  return { runtime, run, count: () => [opened, closed] };
}

test("remote, unbound, subagent, unsupported input never launch a worker", async () => {
  const { run, count } = harness();
  for (const patch of [
    { runtimeScope: "subagent" },
    { sessionId: "" },
    { workspaceKey: "" },
    { remoteSessionId: "remote" },
    { clientMode: "web-remote-replayable" },
    { deliveryKind: "web-remote-replayable" },
  ])
    assert.equal((await run("list_apps", {}, patch)).isError, true);
  for (const [name, args] of [
    ["key", { text: "a" }],
    ["left_click", { target, mouse_button: "right" }],
    ["set_value", { target, value: 1 }],
    ["scroll", { target, scroll_amount: -1 }],
    ["left_click", { target: { ...target, index: -1 } }],
  ])
    assert.equal((await run(name, args)).isError, true);
  assert.equal((await run("list_apps", {}, {}, AbortSignal.abort())).isError, true);
  assert.deepEqual(count(), [0, 0]);
});

test("owner scoped to workspace + session, close is idempotent and terminal dispose", async () => {
  const { run, count, runtime } = harness();
  assert.deepEqual((await run()).structuredContent.apps, [app]);
  for (const patch of [{ workspaceKey: "x" }, { sessionId: "x" }]) {
    assert.equal((await run("stop_computer_control", {}, patch)).isError, true);
    await runtime.closeSession({ ...context, ...patch });
  }
  assert.deepEqual(count(), [1, 0]);
  await runtime.closeSession(context);
  await run("stop_computer_control");
  await runtime.dispose();
  assert.equal((await run()).isError, true);
  assert.deepEqual(count(), [1, 1]);
});

test("pending access serializes requests and abort revokes the worker", async () => {
  const { run, count } = harness(() => new Promise(() => {}));
  const abort = new AbortController();
  const pending = run("request_access", {}, {}, abort.signal);
  assert.equal((await run()).isError, true);
  abort.abort();
  assert.equal((await pending).isError, true);
  assert.deepEqual(count(), [1, 1]);
});

test("unsupported or ambiguous actions never replay", async () => {
  let calls = 0;
  const { run, count } = harness(async () => {
    if (++calls > 1) throw Error("lost");
    return { app, window };
  });
  await run();
  const res = await run("left_click", { target, app_ref: app });
  assert.equal(res.isError, true);
  assert.equal(JSON.parse(res.content[0].text).dispatch_status, "possibly_sent");
  assert.deepEqual(count(), [1, 1]);
  assert.equal(calls, 2);
});

test("unanswered prompt and five-minute lease both close without reusing state", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const stalled = harness(() => new Promise(() => {}));
  const result = stalled.run();
  t.mock.timers.tick(55001);
  assert.equal(JSON.parse((await result).content[0].text).code, "timeout");
  assert.deepEqual(stalled.count(), [1, 1]);
  const active = harness();
  await active.run();
  t.mock.timers.tick(300001);
  assert.deepEqual(active.count(), [1, 1]);
  assert.equal((await active.run("left_click", { target })).isError, true);
  assert.deepEqual(active.count(), [1, 1]);
});
