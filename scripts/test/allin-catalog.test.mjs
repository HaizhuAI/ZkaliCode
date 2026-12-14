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
    if (req.url === "/v1/messages" && key === "anthropic") {
      res.setHeader("content-type", "text/event-stream");
      res.end(
        [
          {
            type: "message_start",
            message: {
              usage: {
                input_tokens: 12,
                cache_read_input_tokens: 60,
                cache_creation_input_tokens: 8,
              },
            },
          },
          { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "OK" } },
          {
            type: "message_delta",
            delta: { stop_reason: "end_turn" },
            usage: { output_tokens: 7 },
          },
        ]
          .map((event) => "data: " + JSON.stringify(event) + "\n\n")
          .join(""),
      );
      return;
    }
    if (req.url !== "/v1/chat/completions") {
      res.statusCode = 404;
      return res.end();
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    const { model } = JSON.parse(body);
    fake.calls.push({ key, model });
    if (fake.rateLimited) {
      res.statusCode = 429;
      return respond({ error: { message: "do not echo secret" } });
    }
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
          async send(value){this.prompt=value;this.turn=(this.turn||0)+1;},
          async *stream(){
            if(this.prompt.includes("stream-parts")){
              const parts=this.prompt.includes("redact")?["safe","<｜｜DS","ML｜｜ calls>secret"]:["first","second"];
              for (const text of parts) yield {type:"stream_event",event:{type:"content_block_delta",delta:{type:"text_delta",text}}};
              yield {type:"result",subtype:"success",result:parts.join(""),usage:{input_tokens:24,output_tokens:4,cache_read_input_tokens:8}};return;
            }
            if(this.prompt.includes("capacity-fixture")){await new Promise(r=>setTimeout(r,1200));}
            if(this.prompt.includes("usage-fixture")){
              if(this.prompt.includes("slow"))await new Promise(r=>setTimeout(r,180));
              yield {type:"result",subtype:"success",result:"turn-"+this.turn,usage:{input_tokens:this.turn*100,output_tokens:this.turn*10,cache_read_input_tokens:(this.turn-1)*80,cache_creation_input_tokens:5}};return;
            }
            if (this.prompt.includes("resume-fixture")) {
              const tool=Object.values(options.mcpServers)[0]?.tools[0];
              const reply=await tool.handler({city:"Rome"});
              yield {type:"result",subtype:"success",result:"returned "+reply.content[0].text,usage:{input_tokens:56,output_tokens:6,cache_read_input_tokens:40}};
              return;
            }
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

test("SDK cumulative usage is reported once per turn, never reused across sessions or edited history", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const chat = async (messages, id, stream = false, options = {}) => {
    const res = await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: "Bearer fixture",
        "content-type": "application/json",
        ...(id ? { "x-session-id": id } : {}),
      },
      body: JSON.stringify({ model: "workbuddy-ai/test", messages, stream, ...options }),
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(res.status, 200);
    if (!stream) return res.json();
    return (await res.text())
      .split("\n")
      .filter((l) => l.startsWith("data: {"))
      .map((l) => JSON.parse(l.slice(6)));
  };
  const intro = { role: "user", content: "usage-fixture intro" };
  const answer = await chat([intro], "A");
  assert.equal(answer.usage.prompt_tokens, 100);
  assert.equal(answer.usage.prompt_tokens_details.cached_tokens, 0);
  assert.equal(answer.usage.prompt_tokens_details.cache_write_tokens, 5);
  const messages = [
    intro,
    answer.choices[0].message,
    { role: "user", content: "usage-fixture follow-up" },
  ];
  const events = await chat(messages, "A", true);
  assert.equal(events.at(-1).choices.length, 0);
  assert.equal(events.at(-1).usage.total_tokens, 110);
  assert.equal(events.at(-1).usage.prompt_tokens_details.cached_tokens, 80);
  assert.equal(events.at(-1).usage.prompt_tokens_details.cache_write_tokens, 0);
  assert(events.some((e) => e.choices?.[0]?.delta?.content === "turn-2"));
  const edited = [{ ...intro, content: "usage-fixture edited" }, ...messages.slice(1)];
  for (const [id, history] of [
    ["B", messages],
    ["A", edited],
    [undefined, messages],
    ["B", messages],
  ]) {
    const resp = await chat(history, id);
    assert.equal(resp.choices[0].message.content, "turn-1");
    assert.equal(resp.usage.prompt_tokens_details.cached_tokens, 0);
  }
  const concurrent = [...messages.slice(0, 2), { role: "user", content: "usage-fixture slow" }];
  const both = await Promise.all([chat(concurrent, "C"), chat(concurrent, "C")]);
  assert(both.every((r) => r.choices[0].message.content === "turn-1"));
  const m = await chat([intro], "D");
  const branched = await chat([intro, m.choices[0].message, messages[2]], "D", false, {
    temperature: 0.25,
  });
  assert.equal(branched.choices[0].message.content, "turn-1");
  const a = await call("/v1/messages", { model: "workbuddy-ai/test", messages: [intro] });
  assert.equal(a.usage.cache_creation_input_tokens, 5);
  assert.equal(a.usage.input_tokens, 95);
});

test("SSE exposes assistant deltas once and never forwards a split DSML frame", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const run = async (content) => {
    const r = await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: { authorization: "Bearer fixture", "content-type": "application/json" },
      body: JSON.stringify({
        model: "workbuddy-ai/test",
        messages: [{ role: "user", content }],
        stream: true,
      }),
    });
    const text = await r.text();
    assert.equal(text.split("[DONE]").length, 2);
    assert.doesNotMatch(text, /DSML|secret|｜｜/);
    const frames = text
      .split("\n")
      .filter((l) => l.startsWith("data: {"))
      .map((l) => JSON.parse(l.slice(6)));
    assert.equal(frames.at(-1).usage.prompt_tokens_details.cached_tokens, 8);
    assert.equal(new Set(frames.map((f) => f.id)).size, 1);
    return frames.flatMap((f) => f.choices.map((c) => c.delta.content)).filter(Boolean);
  };
  assert.deepEqual(await run("stream-parts"), ["first", "second"]);
  await run("stream-parts redact");
});

test("Agent reminder and moving cache hints retain a strict history prefix without replaying the answer", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const request = async (messages, max_completion_tokens) => {
    const r = await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: "Bearer fixture",
        "x-session-id": "scope-1",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: "workbuddy-ai/test", messages, max_completion_tokens }),
    });
    return (await r.json()).choices[0].message;
  };
  const intro = { role: "user", content: "usage-fixture" };
  const reminder = { role: "system", content: "immutable rules" };
  const a = await request([{ ...intro, cacheControl: { type: "ephemeral" } }, reminder], 8000);
  const b = await request(
    [intro, reminder, a, { role: "user", content: "usage-fixture next" }],
    7500,
  );
  assert.equal(b.content, "turn-2");
  const c = await request(
    [
      intro,
      { ...reminder, content: "changed" },
      a,
      { role: "user", content: "usage-fixture next" },
      b,
      { role: "user", content: "usage-fixture end" },
    ],
    7500,
  );
  assert.equal(c.content, "turn-1");
  await call("/admin/enabled", { enabled: false });
  assert.equal((await call("/admin/state")).sessions.idle, 0);
});

test("Anthropic prompt input includes creation and reads exactly once", async (t) => {
  const { call } = await fixture(t);
  await call("/admin/keys", { provider: "anthropic", keys: ["anthropic"] });
  await call("/admin/providers/anthropic/probe", {});
  const reply = await call("/v1/chat/completions", {
    model: "anthropic/anthropic/chat",
    messages: [{ role: "user", content: "test" }],
  });
  assert.equal(reply.usage.prompt_tokens, 80);
  assert.equal(reply.usage.completion_tokens, 7);
  assert.equal(reply.usage.total_tokens, 87);
  assert.equal(reply.usage.prompt_tokens_details.cached_tokens, 60);
  assert.equal(reply.usage.prompt_tokens_details.cache_write_tokens, 8);
});

test("rate limits remain visible without leaking upstream responses", async (t) => {
  const { call, fake } = await fixture(t);
  await call("/admin/keys", { provider: "openai", keys: ["one"] });
  await call("/admin/providers/openai/probe", {});
  fake.rateLimited = true;
  const payload = { model: "openai/one/chat", messages: [{ role: "user", content: "hello" }] };
  const r = await call("/v1/chat/completions", payload);
  assert.equal(r.status, 429);
  assert.doesNotMatch(JSON.stringify(r), /do not echo secret/);
  assert.equal(fake.calls.length, 1);
  assert.equal((await call("/v1/chat/completions", payload)).status, 503);
  assert.equal(fake.calls.length, 1);
});

test("capacity, abort and recovery are bounded per SDK worker", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const send = (id, signal) =>
    fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      signal,
      headers: {
        "x-session-id": id,
        "content-type": "application/json",
        authorization: "Bearer fixture",
      },
      body: JSON.stringify({
        model: "workbuddy-ai/test",
        messages: [{ role: "user", content: "capacity-fixture usage-fixture" }],
      }),
    });
  const controller = new AbortController();
  const active = Promise.allSettled(
    [0, 1, 2, 3].map((i) => send("client-" + i, i === 0 ? controller.signal : undefined)),
  );
  for (let i = 0; i < 80; i++) {
    if ((await call("/admin/state")).sessions.active === 4) break;
    await wait(10);
  }
  const rejected = await send("overflow");
  assert.equal(rejected.status, 503);
  controller.abort();
  const complete = await active;
  assert.equal(complete[0].status, "rejected");
  assert.ok(complete.slice(1).every((entry) => entry.value.status === 200));
  await wait(100);
  const after = await call("/admin/state");
  assert.equal(after.sessions.active, 0);
  assert.equal(after.sessions.saturated, 1);
  assert.equal(after.sessions.idle, 3);
  assert.equal(after.providers["workbuddy-ai"].accounts[0].health.fail, 0);
  assert.equal((await send("recovery")).status, 200);
});

test("one authorized tool result resumes the waiting request, with no cross-session delivery", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const messages = [{ role: "user", content: "resume-fixture" }];
  const tools = [
    {
      type: "function",
      function: {
        name: "get_weather",
        parameters: {
          type: "object",
          properties: { city: { type: "string" } },
          required: ["city"],
        },
      },
    },
  ];
  const ask = async (thread, history) => {
    const r = await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: "Bearer fixture",
        "x-session-id": thread,
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: "workbuddy-ai/test", messages: history, tools }),
      signal: AbortSignal.timeout(6000),
    });
    assert.equal(r.status, 200);
    return r.json();
  };
  const first = await ask("testA", messages);
  const assistant = first.choices[0].message;
  assert.equal(assistant.tool_calls[0].function.name, "get_weather");
  const next = [
    ...messages,
    assistant,
    { role: "tool", tool_call_id: assistant.tool_calls[0].id, content: "marker-a" },
  ];
  const other = await ask("testB", next);
  assert.notEqual(other.choices[0].message.content, "returned marker-a");
  const resumed = await ask("testA", next);
  assert.equal(resumed.choices[0].message.content, "returned marker-a");
  assert.equal(resumed.usage.prompt_tokens_details.cached_tokens, 40);
  const state = await call("/admin/state");
  assert.equal(state.sessions.handoffs, 1);
  assert.equal(state.sessions.active, 0);
  await call("/admin/enabled", { enabled: false });
  assert.equal((await call("/admin/state")).sessions.idle, 0);
});

test("four concurrent histories stay isolated over 100 synthetic turns", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const samples = [];
  const started = performance.now();
  await Promise.all(
    Array.from({ length: 4 }, async (_, i) => {
      const messages = [];
      for (let n = 1; n <= 25; n++) {
        messages.push({ role: "user", content: "usage-fixture " + i + "-" + n });
        const t0 = performance.now();
        const response = await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-session-id": "load-" + i,
            authorization: "Bearer fixture",
          },
          body: JSON.stringify({ model: "workbuddy-ai/test", messages }),
          signal: AbortSignal.timeout(12000),
        });
        const result = await response.json();
        assert.equal(response.status, 200);
        assert.equal(result.choices[0].message.content, "turn-" + n);
        assert.equal(result.usage.total_tokens, 110);
        assert.equal(result.usage.prompt_tokens_details.cached_tokens, n === 1 ? 0 : 80);
        messages.push(result.choices[0].message);
        samples.push(performance.now() - t0);
      }
    }),
  );
  const elapsed = performance.now() - started;
  const stats = (await call("/admin/state")).sessions;
  assert.equal(stats.opened, 4);
  assert.equal(stats.resumed, 96);
  assert.equal(stats.idle, 4);
  assert.equal(stats.active, 0);
  samples.sort((a, b) => a - b);
  t.diagnostic(
    JSON.stringify({
      fixture: "synthetic",
      requests: samples.length,
      ms: Math.round(elapsed),
      p50: Math.round(samples[49]),
      p95: Math.round(samples[94]),
      sessions: stats,
    }),
  );
});
