import { createRequire } from "node:module";
import { writeFile, mkdtemp, mkdir, rm } from "node:fs/promises";
import { once } from "node:events";
import { performance } from "node:perf_hooks";
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const root = process.cwd();
const req = createRequire(resolve("package.json"));
const out = {};
const reportPath = process.env.ZKALI_ACCEPTANCE_JSON;
const fixtureRoot = await mkdtemp(join(tmpdir(), "zkali-capability-check-"));
const test = async (name, fn) => {
  const t = performance.now();
  try {
    const detail = await fn();
    out[name] = { state: "pass", ...detail };
  } catch (e) {
    out[name] = {
      state: "failed",
      error: e.name,
      reason: String(e.message).replace(/\s+/g, " ").slice(0, 160),
    };
  }
  out[name].ms = Math.round(performance.now() - t);
  console.log(name, JSON.stringify(out[name]));
  if (reportPath) await writeFile(reportPath, JSON.stringify(out, null, 2));
};
const load = (p) => import(pathToFileURL(resolve(root, p)).href);
const timer = setTimeout(() => {
  console.log("suite timeout");
  process.exit(2);
}, 420000);
await test("computer-use", async () => {
  const { createComputerUseRuntime } = await load("packages/zcode-cua/index.js");
  const runtime = createComputerUseRuntime({});
  try {
    const result = await runtime.execute({ action: "get_state" });
    if (result.isError) return { state: "blocked", reason: result.content?.[0]?.text };
    return { state: "unverified" };
  } finally {
    await runtime.dispose();
  }
});
await test("ssh", async () => {
  const { Server } = req("ssh2");
  const { SSHBackend } = await load("packages/server/src/remote/ssh-backend.ts");
  const key = req("ssh2").utils.generateKeyPairSync("ed25519").private;
  const token = randomBytes(18).toString("hex"),
    nonce = randomBytes(10).toString("hex");
  let connections = 0,
    channels = 0;
  const server = new Server({ hostKeys: [key] }, (client) => {
    client.on("error", () => {});
    client.on("authentication", (c) =>
      c.method === "password" && c.username === "fixture" && c.password === token
        ? c.accept()
        : c.reject(),
    );
    client.on("ready", () => {
      connections++;
      client.on("session", (accept) =>
        accept().on("exec", (ok, deny, info) => {
          if (!info.command.includes("echo fixture")) return deny();
          const channel = ok();
          channels++;
          channel.write(nonce + "\n");
          channel.exit(0);
          channel.end();
        }),
      );
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const options = {
    host: "127.0.0.1",
    username: "fixture",
    port: server.address().port,
    password: token,
  };
  const backend = new SSHBackend(options);
  try {
    for (let i = 0; i < 3; i++) {
      const exec = await backend.exec("echo fixture");
      const code = new Promise((resolve) => exec.onClose(resolve));
      let raw = "";
      for await (const chunk of exec.stdout) raw += chunk.toString();
      assert.equal(await code, 0);
      assert.equal(raw.trim(), nonce);
    }
    assert.equal(connections, 1);
    assert.equal(channels, 3);
    backend.dispose();
    await assert.rejects(backend.exec("echo fixture"));
    return { connections, channels, disposed: true, scope: "loopback" };
  } finally {
    backend.dispose();
    server.close();
  }
});
await test("plugin-mcp", async () => {
  const { createNodePluginAdapter } = await load(
    "apps/zcode-cli/packages/adapters/src/plugins/index.ts",
  );
  const { ProcessTreeStdioClientTransport } = await load(
    "apps/zcode-cli/packages/adapters/src/mcp/stdio-transport.ts",
  );
  const { Client } = await import(pathToFileURL(req.resolve("@modelcontextprotocol/client")).href);
  const dir = fixtureRoot;
  const pluginRoot = join(dir, "inventory"),
    storageRoot = join(dir, "storage");
  await mkdir(join(pluginRoot, ".zcode-plugin"), { recursive: true });
  const file = join(pluginRoot, "fixture.cjs");
  const nonce = randomBytes(8).toString("hex");
  await writeFile(
    file,
    [
      'const readline=require("node:readline").createInterface({input:process.stdin});',
      'readline.on("line",s=>{const q=JSON.parse(s);if(q.id===undefined)return;let result;',
      'if(q.method==="initialize")result={protocolVersion:q.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"stock",version:"1.0.0"}};',
      'else if(q.method==="tools/list")result={tools:[{name:"stock_total",description:"Sum quantities",inputSchema:{type:"object",properties:{quantities:{type:"array",items:{type:"integer"}}},required:["quantities"]}}]};',
      'else if(q.method==="tools/call"&&q.params.name==="stock_total")result={content:[{type:"text",text:JSON.stringify({nonce:"' +
        nonce +
        '",total:q.params.arguments.quantities.reduce((a,b)=>a+b,0)})}]};',
      'else result={};console.log(JSON.stringify({jsonrpc:"2.0",id:q.id,result}))})',
    ].join("\n"),
  );
  await writeFile(
    join(pluginRoot, ".zcode-plugin", "plugin.json"),
    JSON.stringify({
      name: "inventory",
      mcpServers: { demo: { command: process.execPath, args: [file] } },
    }),
  );
  const adapter = createNodePluginAdapter({ storageRoot });
  const discovered = await adapter.discoverPlugins({
    config: { dirs: [pluginRoot], enabled: true, enabledPlugins: {}, options: {} },
    env: {},
    storageRoot,
    workingDirectory: dir,
  });
  const target = discovered.mcpServers["plugin:inventory:demo"];
  assert(target?.command);
  const transport = new ProcessTreeStdioClientTransport({
    command: target.command,
    args: target.args,
    stderr: "ignore",
    cwd: dir,
  });
  const client = new Client({ name: "acceptance", version: "1.0.0" });
  try {
    await client.connect(transport);
    const entries = await client.listTools();
    assert.equal(entries.tools[0].name, "stock_total");
    for (const qty of [
      [19, 37, 22],
      [11, 32, 81],
      [2, 51, 4],
    ]) {
      const res = await client.callTool({ name: "stock_total", arguments: { quantities: qty } });
      assert.deepEqual(JSON.parse(res.content[0].text), {
        nonce,
        total: qty.reduce((a, b) => a + b, 0),
      });
    }
    return { plugin: discovered.plugins[0].id, calls: 3, handshake: true, nonceVerified: true };
  } finally {
    await client.close();
    await adapter.dispose?.();
  }
});
clearTimeout(timer);
await rm(fixtureRoot, { recursive: true, force: true, maxRetries: 3 });
if (Object.values(out).some((r) => r.state !== "pass")) process.exitCode = 1;
