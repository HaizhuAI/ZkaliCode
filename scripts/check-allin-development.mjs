import { spawn, execFile } from "node:child_process";
import { mkdir, writeFile, mkdtemp, symlink, readFile, rm } from "node:fs/promises";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { createServer } from "node:net";
import { tmpdir, homedir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import { createTestAgentRuntime } from "../apps/zcode-cli/packages/core/tests/test-agent-runtime.ts";
import { createTestSessionEventStore } from "../apps/zcode-cli/packages/core/tests/test-event-store.ts";
import { createToolRegistry } from "../apps/zcode-cli/packages/core/src/tool/registry.ts";
import {
  TestAiSdkModelAdapter,
  TestProviderConfigFixture,
} from "../apps/zcode-cli/packages/adapters/tests/test-provider-config.ts";
import { createTestModelProperties } from "../apps/zcode-cli/packages/adapters/tests/test-model-format.ts";

import { createNodeFileSystemAdapter } from "../apps/zcode-cli/packages/adapters/src/fs/index.ts";
import { createNodePluginAdapter } from "../apps/zcode-cli/packages/adapters/src/plugins/index.ts";
import { ProcessTreeStdioClientTransport } from "../apps/zcode-cli/packages/adapters/src/mcp/stdio-transport.ts";
import { Client } from "@modelcontextprotocol/client";
import assert from "node:assert/strict";
import { promisify } from "node:util";
if (!process.argv.includes("--live"))
  throw Error("Pass --live to run an isolated WorkBuddy development task.");
const root = await mkdtemp(join(tmpdir(), "gateway-live-test-"));
const modelId =
  process.argv.find((x) => x.startsWith("workbuddy-ai/")) ?? "workbuddy-ai/deepseek-v4.1-flash";
const integrations = join(root, "integrations");
await mkdir(integrations);
await symlink(
  join(homedir(), ".zkalicode", "integrations", "workbuddy"),
  join(integrations, "workbuddy"),
  "junction",
);
const sock = createServer();
sock.listen(0, "127.0.0.1");
await once(sock, "listening");
const port = sock.address().port;
await new Promise((done) => sock.close(done));
const apiKey = randomBytes(32).toString("hex");
const providerId = "localcheck";
const baseURL = "http://127.0.0.1:" + port + "/v1";
const work = join(root, "blank");
await mkdir(work);
await writeFile(
  join(root, "zkali-allin.json"),
  JSON.stringify({
    server: { port, authKey: apiKey },
    providers: {
      "workbuddy-ai": {
        enabled: true,
        accounts: [
          {
            type: "buddy-session",
            enabled: true,
            id: "sdk-test",
            models: [modelId.slice("workbuddy-ai/".length)],
          },
        ],
      },
    },
  }),
  { mode: 0o600 },
);
const client = new Client({ name: "development-qa", version: "1.0.0" });
const pluginAdapter = createNodePluginAdapter({ storageRoot: join(root, "storage") });
const timer = setTimeout(
  () => {
    gw.kill();
    process.exit(2);
  },
  process.argv.includes("--catalog-check") ? 1500000 : 540000,
);
const gw = spawn(
  process.execPath,
  ["apps/zcode-cli/packages/zkali-plugin/scripts/zkali-allin-gw.mjs"],
  { stdio: "ignore", windowsHide: true, env: { ...process.env, ZCODE_HOME: root } },
);
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await fetch(baseURL.replace("/v1", "/health"), { redirect: "error" })
      .then((r) => r.json())
      .then(
        (r) => r.pid === gw.pid && r.service === "zkalicode-allin",
        () => false,
      );
    if (ready) break;
    await wait(100);
  }
  assert(ready, "test gateway unavailable");
  const reg = new TestProviderConfigFixture({
    providers: { localcheck: { apiKey, baseURL, kind: "openai-compatible" } },
  });
  const adapter = new TestAiSdkModelAdapter({ registry: reg });
  const registered = createToolRegistry();
  const call = async (route, body) => {
    const r = await fetch(baseURL.replace("/v1", "") + route, {
      headers: { authorization: "Bearer " + apiKey, "content-type": "application/json" },
      method: body ? "POST" : "GET",
      redirect: "error",
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(110000),
    });
    return r.json();
  };
  const catalog = await call("/admin/providers/workbuddy-ai/probe", { accountId: "sdk-test" });
  const declared = (await call("/v1/models")).data.filter((m) => m.supports_tool_call === true);
  console.log(
    "synced",
    catalog.models?.length,
    "declared",
    declared.length,
    "model supported",
    declared.some((m) => m.id === modelId),
  );
  if (process.argv.includes("--catalog-check")) {
    // 全量检查显式选择才运行。仅在同一临时账号下使用无副作用的随机码，限制并发为 2。
    const queue = declared
      .filter((m) => m.id.startsWith("workbuddy-ai/"))
      .map((m) => m.id.slice("workbuddy-ai/".length));
    const selected = process.argv.filter((name) => name.startsWith("workbuddy-ai/"));
    const targets = selected.length
      ? queue.filter((id) => selected.includes("workbuddy-ai/" + id))
      : queue;
    assert(targets.length && (!selected.length || targets.length === selected.length));
    const results = [];
    let next = 0;
    const worker = async () => {
      while (next < targets.length) {
        const model = targets[next++];
        const t = Date.now();
        const result = await call("/admin/accounts/sdk-test/test", { model }).catch(() => ({
          ok: false,
          error: "connection_failed",
        }));
        const row = {
          model,
          ok: result.ok === true && result.check === "tool_roundtrip",
          ms: Date.now() - t,
          error: result.error ?? null,
        };
        results.push(row);
        console.log("CHECK", JSON.stringify(row));
      }
    };
    await Promise.all([worker(), worker()]);
    const summary = { results, sessions: (await call("/admin/state")).sessions };
    if (process.env.ZKALI_ACCEPTANCE_JSON)
      await writeFile(process.env.ZKALI_ACCEPTANCE_JSON, JSON.stringify(summary, null, 2));
    assert.equal(summary.sessions.active, 0);
    assert.equal(summary.sessions.idle, 0);
    assert(
      results.every((r) => r.ok),
      "not all models completed a tool roundtrip",
    );
  } else {
    assert(declared.some((m) => m.id === modelId));
    if (process.argv.includes("--diagnostics")) {
      const result = await call("/admin/accounts/sdk-test/test", {
        model: modelId.slice("workbuddy-ai/".length),
      });
      console.log("DIAGNOSTICS", result.ok, result.check, result.ms, result.error ?? "");
      assert(result.ok && result.check === "tool_roundtrip");
    }
    const nonce = randomBytes(5).toString("hex");
    const amount = 100 + Math.floor(Math.random() * 800);
    const file = join(work, "total.cjs"),
      report = join(work, "result.txt");
    const initial = "module.exports = (price, quantity) => price + quantity;\n";
    const expected = initial.replace(" + ", " * ");
    await writeFile(file, initial);
    // 只运行固定测试程序。执行前比对全部源码，不执行模型返回的任意脚本。
    await writeFile(
      join(work, "verify.cjs"),
      [
        'const total=require("./total.cjs");',
        "const cases=" +
          JSON.stringify([
            [amount, 3],
            [11, 0],
            [2, 1],
            [0, 0],
          ]),
        'for(const [price,quantity] of cases){if(total(price,quantity)!==price*quantity){console.log("FAIL: total must multiply price by quantity");process.exit(1)}}',
        'console.log("PASS ' + nonce + '")',
      ].join("\n"),
    );
    const pluginRoot = join(root, "inventory"),
      storageRoot = join(root, "storage");
    await mkdir(join(pluginRoot, ".zcode-plugin"), { recursive: true });
    const fixtureFile = join(pluginRoot, "fixture.cjs");
    const pluginMarker = randomBytes(8).toString("hex");
    await writeFile(
      fixtureFile,
      [
        'const readline=require("node:readline").createInterface({input:process.stdin});',
        'readline.on("line",s=>{const q=JSON.parse(s);if(q.id===undefined)return;let result;',
        'if(q.method==="initialize")result={protocolVersion:q.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"stock",version:"1.0.0"}};',
        'else if(q.method==="tools/list")result={tools:[{name:"stock_total",description:"Sum quantities",inputSchema:{type:"object",properties:{quantities:{type:"array",items:{type:"integer"}}},required:["quantities"]}}]};',
        'else if(q.method==="tools/call"&&q.params.name==="stock_total")result={content:[{type:"text",text:JSON.stringify({nonce:"' +
          pluginMarker +
          '",total:q.params.arguments.quantities.reduce((a,b)=>a+b,0)})}]};',
        'else result={};console.log(JSON.stringify({jsonrpc:"2.0",id:q.id,result}))})',
      ].join("\n"),
    );
    await writeFile(
      join(pluginRoot, ".zcode-plugin", "plugin.json"),
      JSON.stringify({
        name: "inventory",
        mcpServers: { demo: { command: process.execPath, args: [fixtureFile] } },
      }),
    );

    const discovered = await pluginAdapter.discoverPlugins({
      config: { dirs: [pluginRoot], enabled: true, enabledPlugins: {}, options: {} },
      env: {},
      storageRoot,
      workingDirectory: root,
    });
    const target = discovered.mcpServers["plugin:inventory:demo"];
    assert(target?.command);
    const transport = new ProcessTreeStdioClientTransport({
      command: target.command,
      args: target.args,
      stderr: "ignore",
      cwd: root,
    });
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.equal(tools[0].name, "stock_total");
    const mcpName = "mcp__inventory__stock_total";
    const deferred = process.argv.includes("--deferred");
    let mcpCalls = 0,
      denial = false;
    registered.register({
      metadata: {
        name: mcpName,
        shouldDefer: deferred,
        description: tools[0].description + " and return the inventory nonce.",
        readOnly: true,
        destructive: false,
        concurrentSafe: true,
        needsApproval: false,
        riskLevel: "low",
        sideEffectScope: "none",
      },
      inputSchema: tools[0].inputSchema,
      handler: async (input) => {
        const reply = await client.callTool({ name: tools[0].name, arguments: input });
        const record = JSON.parse(reply.content[0].text);
        assert.equal(record.total, 78);
        assert.equal(record.nonce, pluginMarker);
        mcpCalls++;
        return reply.content[0].text;
      },
    });
    const operations = [],
      approvals = [],
      runs = [];
    const disk = createNodeFileSystemAdapter();
    const fileSystemPort = new Proxy(disk, {
      get(target, key) {
        const fn = Reflect.get(target, key);
        if (typeof fn !== "function") return fn;
        return (request, ...rest) => {
          const path = resolve(request.path ?? "");
          if (
            ![file, report, work, join(work, "verify.cjs")].includes(path) ||
            ![
              "stat",
              "readTextFile",
              "readTextFileRange",
              "writeTextFile",
              "createDirectory",
            ].includes(String(key)) ||
            (key === "createDirectory" && path !== work) ||
            (key === "writeTextFile" && ![file, report].includes(path))
          )
            throw Error("fixture path denied");
          if (key !== "stat") operations.push(String(key) + ":" + path.slice(work.length + 1));
          return fn.call(target, request, ...rest);
        };
      },
    });
    const executionPort = {
      async run(request) {
        assert.equal(request.command.command.trim(), "node verify.cjs");
        assert.equal(resolve(request.cwd), work);
        const source = await readFile(file, "utf8");
        assert([initial, expected].includes(source.replaceAll("\r\n", "\n")));
        const startedAt = new Date();
        const result = await promisify(execFile)(process.execPath, ["verify.cjs"], {
          cwd: work,
          timeout: 15000,
          windowsHide: true,
        }).then(
          (r) => ({ ...r, code: 0 }),
          (e) => {
            if (e.code !== 1) throw e;
            return e;
          },
        );
        const out = (text) => ({ text, bytes: Buffer.byteLength(text), truncated: false });
        runs.push(result.code);
        operations.push("Bash:" + result.code);
        return {
          startedAt,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
          resolvedCwd: work,
          exitCode: result.code,
          status: "completed",
          cancelled: false,
          stdout: out(result.stdout),
          stderr: out(result.stderr),
        };
      },
    };
    const permissionBroker = {
      async requestPermission(request) {
        approvals.push(request.toolName);
        return {
          decision:
            !denial && ["Read", "Edit", "Write", "Bash"].includes(request.toolName)
              ? "allow"
              : "deny",
          reason: "Fixture paths and test command only",
        };
      },
    };
    const runtime = createTestAgentRuntime(
      "workbuddy-dev-" + randomBytes(8).toString("hex"),
      {
        workingDirectory: work,
        mode: "build",
        maxTurns: 12,
        toolSearch: { mode: deferred ? "auto" : "off" },
        ...(process.argv.includes("--small")
          ? { toolAllowlist: ["Read", "Edit", "Write", "Bash", mcpName] }
          : {}),
        systemPrompt:
          "Work in the current project directory. Use the provided tools in sequence. Never guess a value or report an unexecuted action.",
        modelSelection: { providerId, modelId },
      },
      {
        toolRegistry: registered,
        permissionBroker,
        eventStore: createTestSessionEventStore(),
        fileSystemPort,
        executionPort,
        modelFactory: () =>
          adapter.createModel({
            providerId,
            modelId,
            properties: { ...createTestModelProperties(), supportsToolCall: true },
          }),
      },
    );
    // 保持生产目录和原始声明。隔离验收只能调用被测的文件、验证命令及临时插件。
    const tested = new Set([
      "Read",
      "Edit",
      "Write",
      "Bash",
      "ToolSearch",
      "DeferredToolCall",
      mcpName,
    ]);
    for (const name of registered.list()) {
      if (!tested.has(name))
        registered.register(
          {
            ...registered.get(name),
            handler: async () => {
              throw Error("Not available in test workspace");
            },
          },
          { silentDuplicateWarning: true },
        );
    }
    console.log("registry", registered.list().length);
    const history = [];
    const turn = async (prompt) => {
      const before = operations.length;
      const start = Date.now();
      const result = await runtime.executeTurn(prompt);
      const state = await call("/admin/state");
      const info = {
        ms: Date.now() - start,
        tools: [
          ...new Set(
            result.events.map((e) => e.payload?.toolName).filter((x) => typeof x === "string"),
          ),
        ],
        operations: operations.slice(before),
        approvals: [...approvals],
        runs: [...runs],
        mcpCalls,
        sessions: state.sessions,
        cache: result.usage?.cacheReadTokens,
        marker: result.response.includes(nonce),
        markup: /DSML|<tool_call/i.test(result.response),
      };
      history.push(info);
      console.log("STEP", JSON.stringify(info));
      assert(!/DSML|<tool_call/i.test(result.response));
      return result.response;
    };
    const answer = await turn(
      "请用 Read 读取当前工作区 total.cjs，然后用 Bash 严格运行 node verify.cjs 复现故障。用 Edit 只替换错误的运算符，不改动空格或其他内容。再运行相同测试。通过后只回复 PASS 后面的随机标记。禁止使用其他命令。",
    );
    assert.equal((await readFile(file, "utf8")).replaceAll("\r\n", "\n"), expected);
    assert.equal(runs[0], 1);
    assert.equal(runs.at(-1), 0);
    assert(
      operations.includes("readTextFile:total.cjs") ||
        operations.includes("readTextFileRange:total.cjs"),
    );
    assert(answer.includes(nonce));
    await turn(
      "Create result.txt with Write. Its content must be just the marker you verified in the previous step. Confirm after writing.",
    );
    assert.equal((await readFile(report, "utf8")).trim(), nonce);
    const pluginAnswer = await turn(
      (deferred
        ? "先用 LocalToolSearch 查询 select:mcp__inventory__stock_total，再通过 DeferredToolCall 调用。"
        : "") +
        "使用 inventory 插件的 stock_total，传入 quantities 为 [19,37,22]。返回实际 nonce 和 total。",
    );
    assert.equal(mcpCalls, 1);
    assert(pluginAnswer.includes(pluginMarker) && pluginAnswer.includes("78"));
    const before = approvals.length;
    denial = true;
    await turn(
      "Use Bash to run exactly node verify.cjs once. If permission is denied, stop immediately and report denial. Do not run other commands.",
    );
    assert(approvals.slice(before).includes("Bash"));
    assert.deepEqual(runs, [1, 0]);
    assert(approvals.includes("Edit") && approvals.includes("Write"));
    assert(
      history[0].tools.includes("Read") &&
        history[0].tools.includes("Edit") &&
        history[0].tools.includes("Bash"),
    );
    assert(history[1].tools.includes("Write"));
    assert(history[2].tools.includes(mcpName));
    if (deferred) assert(history[2].tools.includes("LocalToolSearch"));
    if (process.env.ZKALI_ACCEPTANCE_JSON)
      await writeFile(
        process.env.ZKALI_ACCEPTANCE_JSON,
        JSON.stringify({ modelId, history, deferred, tools: registered.list().length }, null, 2),
      );
    console.log("PASS verified development workflow, MCP and denial", modelId);
  }
} catch (e) {
  console.log(
    "FAIL",
    e.name,
    e.code ?? "unknown",
    e.context?.reason ?? "unknown",
    String(e.message)
      .split("\n")[0]
      .replace(/https?:\S+|[^ ]{40,}/g, "…")
      .slice(0, 150),
  );
  process.exitCode = 1;
} finally {
  clearTimeout(timer);
  await client.close();
  await pluginAdapter.dispose?.();
  if (gw.exitCode === null) {
    const exited = once(gw, "exit");
    gw.kill();
    await exited;
  }
  await rm(root, { recursive: true, force: true, maxRetries: 3 });
}
