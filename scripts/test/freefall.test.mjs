import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { freefallAdmin, openJournal } from "../../packages/zcode-cua/src/freefall-store.js";
import { createWindowRuntime } from "../../packages/zcode-cua/src/window-runtime.js";

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "zkali-ff-"));
  const admin = freefallAdmin(dir);
  const journal = openJournal(dir);
  let state = 0,
    closed = 0;
  const requests = [];
  const runtime = createWindowRuntime(
    () => ({
      async request(r) {
        requests.push(r);
        const data = {
          app: { name: "Private", pid: 7, bundle_id: "private" },
          window: { window_id: 55, title: "sensitive" },
        };
        if (r.method === "get_app_state")
          return {
            ...data,
            state_id: "table-" + ++state,
            frame: [800, 480],
            elements: [
              {
                index: 0,
                role: "Edit",
                name: "User",
                value: "private field",
                bounds: [2, 3, 100, 20],
                actions: ["set_value", "focus"],
              },
              {
                index: 1,
                role: "Button",
                name: "Next",
                bounds: [4, 30, 90, 20],
                actions: ["invoke"],
              },
            ],
            text: "test",
          };
        if (r.preview) return { ...data, action_sent: false };
        return { ...data, action_sent: true };
      },
      close() {
        closed++;
      },
    }),
    journal,
  );
  const ctx = { sessionId: "private-session", workspaceKey: "private-path", runtimeScope: "main" };
  const run = (toolName, args = {}) => runtime.execute({ toolName, arguments: args, context: ctx });
  const save = async (patch) =>
    admin.updateFreefall({ ...(await admin.getFreefall()).policy, ...patch });
  const observe = async () => (await run("freefall_observe")).structuredContent;
  const command = (ax, line = 'type #1 "中文"', n = 1, id = "c1", mode = "dry-run") =>
    run("freefall_command", {
      cmds: [{ cmd_id: id, line, frame_seq: ax.frame_seq, mode, element: { table: ax.table, n } }],
    });
  t.after(async () => {
    await runtime.dispose();
    await rm(dir, { recursive: true, force: true });
  });
  return { dir, admin, requests, run, save, observe, command, closed: () => closed };
}

test("initial native mode, strict settings, stale updates and privacy", async (t) => {
  const { admin, save, run, requests } = await fixture(t);
  const { policy } = await admin.getFreefall();
  assert.equal(policy.mode, "native");
  assert.ok(!policy.recording);
  await assert.rejects(save({ limit: -1 }));
  await assert.rejects(save({ mode: "drive" }));
  await assert.rejects(save({ paused: "false" }));
  await save({ mode: "guide", screenshots: false, recording: true });
  await assert.rejects(admin.updateFreefall(policy));
  await run("get_app_state", { include_screenshot: true });
  assert.equal(requests.at(-1).screenshot, false);
  const old = await admin.getFreefall();
  await run("left_click", { target: { type: "element", index: 1 } });
  assert.equal(requests.at(-1).preview, true);
  const snap = await admin.clearFreefall(old.events[0].id);
  assert.equal(snap.events.length, 1);
  assert.equal(snap.events[0].outcome, "guide");
  assert.doesNotMatch(JSON.stringify(snap), /private|sensitive|Next/i);
});
test("Freefall v1 table and single-use command, no mode escalation", async (t) => {
  const { save, observe, command, requests, run, admin } = await fixture(t);
  assert.ok((await run("freefall_observe")).isError);
  await save({ mode: "dry-run", recording: true });
  const ax = await observe();
  assert.equal(ax.elements[0].n, 1);
  assert.equal(ax.elements[0].x, 2);
  assert.equal((await command(ax)).structuredContent.action_sent, false);
  assert.equal(requests.at(-1).index, 0);
  assert.equal(requests.at(-1).preview, true);
  assert.ok((await command(ax)).isError);
  const fresh = await observe();
  assert.ok((await command(fresh, 'type #1 "x"', 1, "c1")).isError);
  assert.ok((await command(ax, "press #2", 2, "stale")).isError);
  assert.ok((await command(fresh, "press #2", 2, "c2", "background")).isError);
  assert.ok((await command(fresh, "click #1", 2, "mismatch")).isError);
  assert.ok((await command(fresh, "click #2\npress #1", 2, "multi")).isError);
  assert.ok((await command(fresh, 'open "Cmd"', 1, "open")).isError);
  assert.equal(requests.length, 3);
  const events = (await admin.getFreefall()).events;
  assert.ok(events.some((e) => e.outcome === "preview" && e.source === "freefall"));
  assert.doesNotMatch(JSON.stringify(events), /中文|private|sensitive/i);
});
test("one control budget covers SDK and protocol, pause revokes, resume requires consent", async (t) => {
  const { save, run, requests, observe, command, closed } = await fixture(t);
  await save({ mode: "background", limit: 1 });
  const ax = await observe();
  const click = await command(ax, "press #2", 2, "click", "background");
  assert.ok(click.structuredContent.action_sent);
  await run("get_app_state");
  assert.ok((await run("left_click", { target: { type: "element", index: 1 } })).isError);
  await save({ paused: true });
  assert.ok((await run("list_apps")).isError);
  assert.equal(closed(), 1);
  await save({ paused: false });
  assert.ok((await run("left_click", { target: { type: "element", index: 0 } })).isError);
  assert.equal(requests.length, 3);
});

test("retention is bounded, an old revision cannot record after opt-out", async (t) => {
  const { dir, save, admin } = await fixture(t);
  const policy = (await save({ recording: true })).policy;
  const db = openJournal(dir);
  try {
    const event = {
      run: crypto.randomUUID(),
      action: "observe",
      outcome: "ok",
      ms: 4,
      source: "sdk",
    };
    for (let i = 0; i < 2003; i++) db.record(policy, event);
    const { events } = await admin.getFreefall();
    assert.equal(events.length, 2000);
    assert.equal(events.at(-1).id, 4);
    await save({ recording: false });
    db.record(policy, event);
    assert.equal((await admin.getFreefall()).events[0].id, 2003);
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 31 * 86400000 });
    assert.deepEqual((await admin.getFreefall()).events, []);
  } finally {
    db.close();
  }
});
test("import rejects oversized logs, never returns raw text, and distinguishes missing clocks", async () => {
  const { parseRun, exportRun } =
    await import("../../packages/ui/src/settings/freefall/telemetry.ts");
  const line = JSON.stringify({
    t: 0.05,
    type: "timing",
    command: 'type #1 "private"',
    extra: { verdict: "deny" },
    clocks: { feedback: 2 },
  });
  const [row] = parseRun("\uFEFF" + line);
  assert.equal(row.outcome, "blocked");
  assert.equal(row.ms, null);
  assert.deepEqual(row.timings, { feedback: 2 });
  assert.doesNotMatch(JSON.stringify(row), /private/);
  assert.throws(() => parseRun(line + "\n{"));
  assert.throws(() => parseRun(" ".repeat(2097153)));
  assert.throws(() => parseRun((line + "\n").repeat(2001)));
  assert.throws(() => exportRun([], "missing"));
});

test("local desktop RPC alone exposes Freefall controls and the activity feed", async () => {
  const { ServiceCollection } = await import("../../packages/services/src/collection.ts");
  const { ICuaPermissionService } =
    await import("../../packages/services/src/cua-permission-broker/cuaPermissionService.ts");
  const services = new ServiceCollection().register(ICuaPermissionService, {
    getStatus: () => true,
    restartHelper: () => true,
    getFreefall: () => true,
    updateFreefall: () => true,
    clearFreefall: () => true,
  });
  for (const localWindowControl of [false, undefined, true]) {
    let channel;
    services.exposeOnChannelServer(
      {
        registerChannel(_name, c) {
          channel = c;
        },
      },
      new Map(),
      { localWindowControl },
    );
    assert.equal(await channel.call({}, "getStatus", []), true);
    for (const name of ["getFreefall", "updateFreefall", "clearFreefall"]) {
      if (localWindowControl) assert.equal(await channel.call({}, name, []), true);
      else await assert.rejects(async () => channel.call({}, name, []));
    }
  }
});
test("an official host gets the policy directory without forwarding it to other tools", async () => {
  const env = await import("../../packages/shared/src/runtimeEnv.ts");
  const values = {
    ZCODE_CUA_PLUGIN_AUTHORITY: crypto.randomUUID(),
    ZCODE_CUA_PERMISSION_BROKER_SOCKET: "zkali-windows-uia",
    ZKALI_FREEFALL_DIRECTORY: join(tmpdir(), "fixture"),
  };
  env.resetCapturedZCodeCuaBrokerCredentialsForTest();
  try {
    const clean = env.sanitizeZCodeRuntimeEnv(values);
    assert.equal(clean.ZKALI_FREEFALL_DIRECTORY, undefined);
    assert.equal(
      env.getCapturedZCodeCuaBrokerCredentials().freefallDirectory,
      values.ZKALI_FREEFALL_DIRECTORY,
    );
    assert.ok(
      !JSON.stringify(env.buildZCodeToolEnvPassthroughEnv(values)).includes(
        "ZKALI_FREEFALL_DIRECTORY",
      ),
    );
  } finally {
    env.resetCapturedZCodeCuaBrokerCredentialsForTest();
  }
});

test("per-hour and daily volume exclude expired entries and keep failures separate", async () => {
  const { timeline } = await import("../../packages/ui/src/settings/freefall/telemetry.ts");
  const now = new Date(2026, 11, 16, 12, 30).getTime();
  const rows = [
    { at: now - 86400001, outcome: "ok" },
    { at: now - 3600000, outcome: "blocked" },
    { at: now - 100, outcome: "ok" },
    { at: now, outcome: "failed" },
  ];
  const series = timeline(rows, 1, now);
  assert.equal(series.length, 24);
  assert.equal(series.at(-1).count, 3);
  assert.equal(series.at(-1).issues, 2);
  assert.equal(
    series.reduce((n, b) => n + b.count, 0),
    3,
  );
  assert.equal(timeline(rows, 7, now).at(-2).count, 1);
});
