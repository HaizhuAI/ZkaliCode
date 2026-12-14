import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, writeFile, readFile, rm, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

async function listen(s) {
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  return s.address().port;
}

async function fixture(t, useBuddy = false) {
  const home = await mkdtemp(join(tmpdir(), "allin-test-"));
  const root = join(home, ".zkalicode");
  await mkdir(root);
  const fake = { invalid: false, calls: [], reject: false };
  const api = createServer(async (req, res) => {
    const key = req.headers.authorization?.split(" ")[1] ?? req.headers["x-api-key"];
    res.setHeader("content-type", "application/json");
    const respond = (data) => res.end(JSON.stringify(data));
    if (req.url === "/v1/models") {
      if (fake.reject) {
        res.statusCode = 401;
        return respond({ error: "private diagnostic" });
      }
      if (key === "anthropic") assert.equal(req.headers["anthropic-version"], "2023-06-01");
      return respond({
        data: [
          { id: key + "/chat" },
          { id: key + "/chat" },
          { id: key + "/second" },
          { id: "hidden", disabled: true },
          { id: "" },
        ],
      });
    }
    if (req.url !== "/v1/chat/completions") {
      res.statusCode = 404;
      return res.end();
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    const { model } = JSON.parse(body);
    fake.calls.push({ key, model });
    if (fake.invalid) return respond({ error: { message: "private diagnostic" } });
    return respond({ choices: [{ message: { role: "assistant", content: "OK" } }] });
  });
  const port = await listen(api);
  const sock = createServer();
  const gwPort = await listen(sock);
  await new Promise((resolve) => sock.close(resolve));
  const baseUrl = "http://127.0.0.1:" + port + "/v1";
  const server = { port: gwPort, authKey: "fixture" };
  const providers = { openai: { baseUrl }, anthropic: { baseUrl } };
  if (useBuddy) {
    const modules = join(root, "integrations", "workbuddy", "node_modules");
    const sdkDir = join(modules, "@tencent-ai", "agent-sdk");
    await mkdir(sdkDir, { recursive: true });
    await mkdir(join(modules, "zod"));
    await writeFile(
      join(modules, "zod", "index.js"),
      "module.exports=require(" +
        JSON.stringify(createRequire(import.meta.url).resolve("zod")) +
        ")",
    );
    await writeFile(join(sdkDir, "package.json"), '{"main":"index.js"}');
    await writeFile(
      join(sdkDir, "index.js"),
      `
      module.exports={
        tool:(name,description,inputSchema,handler)=>({name,handler,inputSchema}),
        createSdkMcpServer:args=>args,
        unstable_v2_createSession:options=>({
          async connect(){}, async setModel(){}, close(){},
          async getAvailableModelsRaw(){await new Promise(r=>setTimeout(r,80));return [{id:"test",supportsToolCall:true},{id:"plain",supportsToolCall:false}]},
          async send(value){this.prompt=value},
          async *stream(){
            if (this.prompt.includes("bad-markup")){
              yield {type:"result",subtype:"success",result:"<｜｜DSML｜｜ calls><｜｜DSML｜｜ invoke name=\\"Bash\\">sensitive-command"};return;
            }
            if (this.prompt.includes("tool-result-37")) {
              yield {type:"result",subtype:"success",result:"37"};return;
            }
            const tools=Object.values(options.mcpServers)[0]?.tools || [];
            if(tools.some(t=>/Bash|PowerShell|Execute/i.test(t.name)))throw new Error("untrusted tool forwarded");
            const first=tools[0];
            if(first)await first.handler(first.name==="local_system_info"?{}:{city:"Rome"});
            yield {type:"result",subtype:"success",result:"normal reply"};
          }
        })
      }
    `,
    );
    providers["workbuddy-ai"] = {
      accounts: [{ id: "test-buddy", enabled: true, type: "buddy-session" }],
    };
  }
  await writeFile(join(root, "zkali-allin.json"), JSON.stringify({ server, providers }));
  const child = spawn(
    process.execPath,
    ["apps/zcode-cli/packages/zkali-plugin/scripts/zkali-allin-gw.mjs"],
    {
      env: {
        ...process.env,
        HOME: home,
        USERPROFILE: home,
        ZCODE_DATA_BASE_DIR: home,
        ZCODE_HOME: "",
      },
      stdio: "ignore",
      windowsHide: true,
    },
  );
  t.after(async () => {
    if (child.exitCode === null && !child.signalCode) {
      const done = once(child, "exit");
      child.kill();
      await done;
    }
    api.closeAllConnections();
    api.close();
    await rm(home, { recursive: true, force: true, maxRetries: 3 });
  });
  const call = async (path, body, method = body ? "POST" : "GET", auth = "fixture") => {
    const r = await fetch("http://127.0.0.1:" + gwPort + path, {
      method,
      headers: { "content-type": "application/json", authorization: "Bearer " + auth },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(5000),
    });
    return { status: r.status, ...(await r.json()) };
  };
  for (let n = 0; n < 100; n++) {
    if (
      await call("/health").then(
        (s) => s.ok,
        () => false,
      )
    )
      break;
    await wait(50);
  }
  await readFile(join(root, "zkali-allin.state.json"));
  return { call, fake, baseUrl, gwPort };
}

test("All In exposes only configured providers and keeps an account-specific catalog", async (t) => {
  const { call, fake, gwPort } = await fixture(t);
  const ids = async () => (await call("/v1/models")).data.map((m) => m.id);
  assert.deepEqual(await ids(), []);
  await call("/admin/keys", { provider: "openai", keys: ["one", "two", "one"] });
  const state = (await call("/admin/state")).providers.openai;
  assert.equal(state.accounts.length, 2);
  const [a, b] = state.accounts;
  for (const account of state.accounts)
    assert.equal((await call("/admin/providers/openai/probe", { accountId: account.id })).ok, true);
  assert.deepEqual(
    (await ids()).filter((id) => id.startsWith("openai/")),
    ["openai/one/chat", "openai/one/second", "openai/two/chat", "openai/two/second"],
  );
  const result = await call("/admin/accounts/" + b.id + "/test", { model: "two/second" });
  assert.equal(result.ok, true);
  assert.equal(result.model, "two/second");
  assert.equal(
    (await call("/admin/accounts/" + a.id + "/test", { model: "two/second" })).ok,
    false,
  );
  assert.equal(fake.calls.length, 1);
  const streamed = await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer fixture" },
    body: JSON.stringify({
      model: "openai/two/chat",
      messages: [{ role: "user", content: "OK" }],
      stream: true,
    }),
  });
  assert.match(await streamed.text(), /data: \[DONE\]/);
  const send = (model) =>
    call("/v1/chat/completions", { model, messages: [{ role: "user", content: "OK" }] });
  assert.equal((await send("openai/two/chat")).choices[0].message.content, "OK");
  assert.equal(fake.calls.at(-1).key, "two");
  assert.equal((await send("missing")).status, 400);
  fake.invalid = true;
  const bad = await call("/admin/accounts/" + a.id + "/test", {});
  assert.equal(bad.ok, false);
  assert.doesNotMatch(JSON.stringify(bad), /private diagnostic/);
  fake.reject = true;
  assert.equal((await call("/admin/providers/openai/probe", { accountId: b.id })).ok, false);
  assert((await ids()).includes("openai/two/chat"));
  await call("/admin/providers/openai", { enabled: false }, "PATCH");
  assert.deepEqual(await ids(), []);
  assert.equal((await send("openai/two/chat")).status, 400);
});

test("All In validates model response, manual overrides, versioned paths and enable state", async (t) => {
  const { call } = await fixture(t);
  await call("/admin/keys", { provider: "anthropic", keys: ["anthropic"] });
  const result = await call("/admin/providers/anthropic/probe", {});
  assert.equal(result.ok, true);
  assert.deepEqual(result.models, ["anthropic/chat", "anthropic/second"]);
  const account = (await call("/admin/state")).providers.anthropic.accounts[0];
  await call("/admin/accounts/" + account.id, { models: ["custom-model"] }, "PATCH");
  assert.equal((await call("/admin/state")).providers.anthropic.models[0], "custom-model");
  assert.equal((await call("/admin/providers/unknown/probe", {})).ok, false);
  await call("/admin/enabled", { enabled: false });
  assert.deepEqual((await call("/v1/models")).data, []);
  await call("/admin/enabled", { enabled: true });
  assert((await call("/v1/models")).data.some((item) => item.id === "anthropic/custom-model"));
  assert.equal((await call("/v1/chat/completions", {}, "POST", "incorrect")).status, 401);
});

test("presets require a configured endpoint and imported keys stay bound to that endpoint", async (t) => {
  const { call, baseUrl } = await fixture(t);
  for (const pid of ["agentmore", "wenxin_web", "meoo", "runable", "dangbei"]) {
    const path = "/admin/providers/" + pid;
    assert.equal((await call("/admin/keys", { provider: pid, keys: ["demo"] })).status, 400);
    assert.equal((await call(path, { baseUrl: "http://example.invalid/v1" }, "PATCH")).status, 400);
    assert.equal((await call(path, { baseUrl }, "PATCH")).ok, true);
    assert.equal((await call("/admin/keys", { provider: pid, keys: ["demo"] })).ok, true);
    assert.equal((await call(path + "/probe", {})).ok, true);
    assert.equal(
      (await call(path, { baseUrl: "https://example.invalid/v1" }, "PATCH")).status,
      400,
    );
    const model = pid + "/demo/chat";
    assert.equal(
      (await call("/v1/chat/completions", { model, messages: [{ role: "user", content: "OK" }] }))
        .choices[0].message.content,
      "OK",
    );
  }
});

test("gateway supports account-scoped discovery on compatible providers without leaking account details", async (t) => {
  const { call, baseUrl } = await fixture(t);
  for (const pid of [
    "zcode",
    "deepseek",
    "openrouter",
    "siliconflow",
    "tencent",
    "tabbit",
    "minimax-code",
    "cline",
  ]) {
    const path = "/admin/providers/" + pid;
    assert.equal((await call(path, { baseUrl }, "PATCH")).ok, true);
    const key = "testvalue-" + pid;
    await call("/admin/keys", { provider: pid, keys: [key] });
    const state = await call("/admin/state");
    assert(!JSON.stringify(state).includes(key));
    const id = state.providers[pid].accounts[0].id;
    assert.equal((await call(path + "/probe", { accountId: id })).ok, true);
    assert.equal(
      (await call("/admin/accounts/" + id + "/test", { model: key + "/chat" })).ok,
      true,
    );
    await call("/admin/accounts/" + id, {}, "DELETE");
    assert.deepEqual((await call("/admin/state")).providers[pid].models, []);
  }
});

test("WorkBuddy capability, structured calls, tool results and DSML fail closed", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  assert.equal((await call("/admin/providers/workbuddy-ai/probe", {})).ok, true);
  const pair = await Promise.all([
    call("/admin/providers/workbuddy-ai/probe", {}),
    call("/admin/providers/workbuddy-ai/probe", {}),
  ]);
  assert.ok(
    pair.every((r) => r.ok),
    "concurrent readers share the same model lookup",
  );
  const list = (await call("/v1/models")).data;
  assert.equal(list.find((x) => x.id === "workbuddy-ai/test").supports_tool_call, true);
  assert.equal(list.find((x) => x.id === "workbuddy-ai/plain").supports_tool_call, false);
  const model = "workbuddy-ai/test",
    url = "/v1/chat/completions";
  const messages = [{ role: "user", content: "Weather in Rome?" }];
  const weather = {
    name: "get_weather",
    parameters: { type: "object", properties: { city: { type: "string" } }, required: ["city"] },
  };
  const tools = [
    { type: "function", function: { name: "Bash", parameters: { type: "object" } } },
    { type: "function", function: weather },
  ];
  const result = (await call(url, { messages, model, tools })).choices[0];
  assert.equal(result.finish_reason, "tool_calls");
  const invocation = result.message.tool_calls[0];
  assert.equal(invocation.function.name, "get_weather");
  assert.deepEqual(JSON.parse(invocation.function.arguments), { city: "Rome" });
  const follow = await call(url, {
    model,
    tools,
    messages: [
      ...messages,
      result.message,
      { role: "tool", tool_call_id: invocation.id, content: "tool-result-37" },
    ],
  });
  assert.equal(follow.choices[0].message.content, "37");
  for (const params of [{ tool_choice: "none" }, { model: "workbuddy-ai/plain" }]) {
    const reply = await call(url, { model, messages, tools, ...params });
    assert.equal(reply.choices[0].message.content, "normal reply");
  }
  const markup = await call(url, { model, messages: [{ role: "user", content: "bad-markup" }] });
  assert.doesNotMatch(JSON.stringify(markup), /DSML|sensitive-command/);
  const system = await call(url, {
    model,
    messages: [{ role: "user", content: "请查询本机系统信息" }],
  });
  assert.match(system.choices[0].message.content, /CPU/u);
  const oldConversation = await call(url, {
    model,
    messages: [
      { role: "assistant", content: "<｜｜DSML｜｜ calls> old" },
      { role: "user", content: "查一下电脑配置" },
    ],
  });
  assert.match(oldConversation.choices[0].message.content, /物理内存/u);
  for (const params of [
    { model: "workbuddy-ai/plain" },
    { tool_choice: "none" },
    { messages: [{ role: "user", content: "不要查询系统信息" }] },
    { messages: [{ role: "user", content: "如何查询系统信息" }] },
  ]) {
    const noInfo = await call(url, {
      model,
      messages: [{ role: "user", content: "查询系统信息" }],
      ...params,
    });
    assert.doesNotMatch(noInfo.choices[0].message.content, /物理内存/u);
  }
  const refused = await call(url, {
    model,
    messages,
    tools,
    tool_choice: { type: "function", function: { name: "Bash" } },
  });
  assert.ok(refused.status >= 400);
  assert.equal(refused.choices, undefined);
  const stream = async (path, body) => {
    const r = await fetch("http://127.0.0.1:" + gwPort + path, {
      method: "POST",
      headers: { authorization: "Bearer fixture", "content-type": "application/json" },
      body: JSON.stringify({ ...body, stream: true }),
    });
    return r.text();
  };
  const sse = await stream(url, { model, messages, tools });
  assert.match(sse, /"finish_reason":"tool_calls"/);
  assert.match(sse, /get_weather/);
  const anthropic = await stream("/v1/messages", {
    model,
    messages,
    tools: [{ name: weather.name, input_schema: weather.parameters }],
  });
  assert.match(anthropic, /"type":"input_json_delta"/);
  assert.match(anthropic, /"stop_reason":"tool_use"/);
  assert.match(anthropic, /get_weather/);
});
