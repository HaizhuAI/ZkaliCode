import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { test } from "node:test";
import { fixture } from "./allin-fixture.mjs";

const devTools = [
  ["Read", "Read project", { file_path: { type: "string" } }],
  ["Edit", "Edit project", { file_path: { type: "string" }, value: { type: "integer" } }],
  ["Bash", "Verify project", { command: { type: "string" } }],
  [
    "mcp__inventory__stock_total",
    "Check plugin",
    { values: { type: "array", items: { type: "integer" } } },
  ],
].map(([name, description, properties]) => ({
  type: "function",
  function: {
    name,
    description,
    parameters: {
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    },
  },
}));

test("WorkBuddy hands four consecutive declared actions to the host, including an MCP tool", async (t) => {
  const { gwPort, call } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const messages = [{ role: "user", content: "chain-fixture" }];
  const ids = new Set();
  for (const expected of [...devTools.map((t) => t.function.name), null]) {
    const r = await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: {
        "x-session-id": "dev-chain",
        authorization: "Bearer fixture",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: "workbuddy-ai/test", messages, tools: devTools }),
      signal: AbortSignal.timeout(5000),
    });
    const data = await r.json();
    assert.equal(r.status, 200, JSON.stringify(data));
    const { message, finish_reason } = data.choices[0];
    if (!expected) {
      assert.equal(message.content, "done");
      break;
    }
    const tc = message.tool_calls[0];
    assert.equal(finish_reason, "tool_calls");
    assert.equal(tc.function.name, expected);
    assert(!ids.has(tc.id));
    ids.add(tc.id);
    messages.push(message, { role: "tool", tool_call_id: tc.id, content: "ok-" + expected });
  }
  const stats = (await call("/admin/state")).sessions;
  assert.equal(stats.opened, 1);
  assert.equal(stats.handoffs, 4);
});

test("WorkBuddy tools respect explicit selection, invalid input, model capability and dynamic declarations", async (t) => {
  const { call } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const send = (params) =>
    call("/v1/chat/completions", {
      model: "workbuddy-ai/test",
      messages: [{ role: "user", content: "only-selected" }],
      tools: devTools,
      tool_choice: { type: "function", function: { name: "Read" } },
      ...params,
    });
  const selected = await send({});
  assert.equal(selected.choices?.[0].message.tool_calls[0].function.name, "Read");
  assert.equal((await send({ tools: [devTools[0], devTools[0]] })).status, 400);
  assert.equal((await send({ model: "workbuddy-ai/plain", tool_choice: "auto" })).status, 400);
  assert.equal((await send({ messages: [{ role: "user", content: "wrong-args" }] })).status, 422);
  assert.equal((await send({ tools: [devTools[2]] })).status, 400);
});

test("Anthropic tool_result without a user text block resumes the same SDK stream and carries denial", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const messages = [{ role: "user", content: "anthropic-handoff" }];
  const ask = async () =>
    (
      await fetch("http://127.0.0.1:" + gwPort + "/v1/messages", {
        method: "POST",
        headers: {
          "x-session-id": "anthropic",
          authorization: "Bearer fixture",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: "workbuddy-ai/test",
          messages,
          tools: [{ name: "Read", input_schema: devTools[0].function.parameters }],
        }),
        signal: AbortSignal.timeout(5000),
      })
    ).json();
  const first = await ask();
  assert.equal(first.stop_reason, "tool_use");
  messages.push(
    { role: "assistant", content: first.content },
    {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: first.content[0].id,
          is_error: true,
          content: "Permission denied",
        },
      ],
    },
  );
  assert.equal((await ask()).content[0].text, "denied");
  assert.equal((await call("/admin/state")).sessions.handoffs, 1);
});

test("WorkBuddy account diagnostics prove a tool roundtrip and close their private session", async (t) => {
  const { call } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const route = "/admin/accounts/test-buddy/test";
  const verified = await call(route, { model: "test" });
  assert.equal(verified.ok, true);
  assert.equal(verified.check, "tool_roundtrip");
  assert.equal((await call(route, { model: "plain" })).check, "text");
  assert.equal((await call("/admin/state")).sessions.idle, 0);
});

test("mixed capability pools and grouped aliases select tool-capable accounts, never text fallbacks", async (t) => {
  const { call, fake, baseUrl } = await fixture(t);
  await call("/admin/providers/zcode", { baseUrl }, "PATCH");
  await call("/admin/keys", { provider: "zcode", keys: ["textonly", "agent"] });
  fake.catalog = (key) => [
    { id: "plain", supports_tool_call: false },
    { id: "shared", supports_tool_call: key === "agent" },
  ];
  for (const a of (await call("/admin/state")).providers.zcode.accounts)
    await call("/admin/providers/zcode/probe", { accountId: a.id });
  const list = (await call("/v1/models")).data;
  for (const [id, tools] of [
    ["zcode/plain", false],
    ["zcode/shared", true],
    ["smart-coding", true],
  ])
    assert.equal(list.find((m) => m.id === id).supports_tool_call, tools);
  const ask = (model, tool_choice = "auto") =>
    call("/v1/chat/completions", {
      model,
      messages: [{ role: "user", content: "test" }],
      tools: devTools,
      tool_choice,
    });
  for (const id of ["zcode/shared", "smart-coding", "zcode/shared"]) {
    assert.equal((await ask(id)).status, 200);
    assert.deepEqual(fake.calls.at(-1), { key: "agent", model: "shared" });
    assert.deepEqual(fake.bodies.at(-1).tools, devTools);
  }
  assert.equal((await ask("zcode/plain")).status, 400);
  assert.equal((await ask("zcode/plain", "none")).status, 200);
  assert.equal(fake.bodies.at(-1).tools, undefined);
});

test("Anthropic projection preserves selected tool, parallel preference and error result", async (t) => {
  const { call, fake } = await fixture(t);
  await call("/admin/keys", { provider: "anthropic", keys: ["anthropic"] });
  await call("/admin/providers/anthropic/probe", {});
  const result = await call("/v1/chat/completions", {
    model: "anthropic/anthropic/chat",
    tools: devTools,
    tool_choice: { type: "function", function: { name: "Read" } },
    parallel_tool_calls: false,
    messages: [
      { role: "user", content: "Read the sample" },
      {
        role: "assistant",
        tool_calls: [
          {
            id: "first",
            type: "function",
            function: { name: "Read", arguments: JSON.stringify({ file_path: "x" }) },
          },
        ],
      },
      { role: "tool", tool_call_id: "first", content: "denied", is_error: true },
    ],
  });
  assert.equal(result.status, 200);
  assert.deepEqual(fake.bodies[0].tool_choice, {
    type: "tool",
    name: "Read",
    disable_parallel_tool_use: true,
  });
  assert.equal(fake.bodies[0].messages.at(-1).content[0].is_error, true);
});

test("same pending ID cannot resume with changed arguments and does not trigger a second action", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const messages = [{ role: "user", content: "only-selected" }];
  const send = async () =>
    fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: {
        "x-session-id": "pending",
        authorization: "Bearer fixture",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: "workbuddy-ai/test", tools: [devTools[0]], messages }),
      signal: AbortSignal.timeout(5000),
    });
  const assistant = (await (await send()).json()).choices[0].message;
  const tc = assistant.tool_calls[0];
  tc.function.arguments = JSON.stringify({ file_path: "changed.txt" });
  messages.push(assistant, { role: "tool", tool_call_id: tc.id, content: "wrong" });
  assert.equal((await send()).status, 400);
  const stats = (await call("/admin/state")).sessions;
  assert.equal(stats.opened, 1);
  assert.equal(stats.handoffs, 0);
});

test("WorkBuddy timeout stops even an uncooperative SDK and never cools the user's account", async (t) => {
  const { call } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  await call("/admin/config", { guard: { requestTimeoutSeconds: 1 } }, "PATCH");
  for (const [path, expected] of [
    ["/v1/chat/completions", 504],
    ["/v1/messages", 504],
  ]) {
    const body = {
      model: "workbuddy-ai/test",
      messages: [{ role: "user", content: "no-progress-fixture" }],
    };
    const r = await call(path, body);
    assert.equal(r.status, expected);
    assert.match(r.error.message, /timeout/);
    const state = await call("/admin/state");
    assert.equal(state.providers["workbuddy-ai"].accounts[0].health.fail, 0);
    assert.equal(state.sessions.active, 0);
  }
  assert.equal(
    (
      await call("/v1/chat/completions", {
        model: "workbuddy-ai/test",
        messages: [{ role: "user", content: "ok" }],
      })
    ).status,
    200,
  );
});

test("system reminders appended after desktop tool results preserve the waiting callback", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const messages = [{ role: "user", content: "resume-fixture" }];
  const tools = [
    {
      type: "function",
      function: {
        name: "get_weather",
        parameters: { type: "object", properties: { city: { type: "string" } } },
      },
    },
  ];
  const send = async (params = {}) =>
    (
      await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
        method: "POST",
        headers: {
          "x-session-id": "desktop",
          authorization: "Bearer fixture",
          "content-type": "application/json",
        },
        body: JSON.stringify({ model: "workbuddy-ai/test", tools, messages, ...params }),
        signal: AbortSignal.timeout(5000),
      })
    ).json();
  const first = await send({
    tool_choice: { type: "function", function: { name: "get_weather" } },
  });
  const assistant = first.choices[0].message;
  messages.push(
    assistant,
    { role: "tool", tool_call_id: assistant.tool_calls[0].id, content: "marker" },
    { role: "user", content: "<system-reminder>\\nWorkspace updated\\n</system-reminder>" },
  );
  const last = await send();
  assert.match(last.choices[0].message.content, /returned marker/);
  assert.match(last.choices[0].message.content, /Workspace updated/);
  assert.equal((await call("/admin/state")).sessions.handoffs, 1);
});

test("pending approvals cannot be evicted to start a fifth request", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const send = (id) =>
    fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: {
        "x-session-id": id,
        authorization: "Bearer fixture",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "workbuddy-ai/test",
        tools: [devTools[0]],
        messages: [{ role: "user", content: "only-selected" }],
      }),
      signal: AbortSignal.timeout(5000),
    });
  for (const n of [0, 1, 2, 3]) {
    const first = await send("approval-" + n);
    assert.equal((await first.json()).choices[0].finish_reason, "tool_calls");
  }
  assert.equal((await send("overflow")).status, 503);
  const stats = (await call("/admin/state")).sessions;
  assert.equal(stats.idle, 4);
  assert.equal(stats.opened, 4);
});

test("desktop and CLI use the same versioned gateway assets when renewing the official plugin cache", async () => {
  const root = "apps/zcode-cli/packages/";
  const data = await Promise.all(
    [
      "zkali-plugin/package.json",
      "zkali-plugin/.zcode-plugin/plugin.json",
      "bootstrap/src/app/official-plugin-definitions.ts",
      "cli/scripts/sea-official-plugin-assets.mjs",
    ].map((f) => readFile(root + f, "utf8")),
  );
  const version = JSON.parse(data[0]).version;
  assert.equal(version, "2.0.1");
  assert.equal(JSON.parse(data[1]).version, version);
  for (const text of data.slice(2)) {
    const declaration = text.slice(text.indexOf('name: "zkali"'));
    assert.equal(declaration.match(/version: "([^"]+)"/)?.[1], version);
    assert(declaration.includes('"scripts/zkali-allin-gw.mjs"'));
  }
});

test("compound MCP argument schemas are validated and unwrapped under their original host names", async (t) => {
  const { call } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const id = "mcp__inventory__find_record";
  const parameters = {
    type: "object",
    oneOf: [
      {
        type: "object",
        properties: { id: { type: "integer" } },
        required: ["id"],
        additionalProperties: false,
      },
      {
        type: "object",
        properties: { label: { type: "string" } },
        required: ["label"],
        additionalProperties: false,
      },
    ],
  };
  const send = (content) =>
    call("/v1/chat/completions", {
      model: "workbuddy-ai/test",
      messages: [{ role: "user", content }],
      tools: [{ type: "function", function: { name: id, parameters } }],
    });
  const response = await send("complex-shape");
  assert.equal(response.status, 200);
  const tc = response.choices[0].message.tool_calls[0];
  assert.equal(tc.function.name, id);
  assert.deepEqual(JSON.parse(tc.function.arguments), { id: 42 });
  assert.equal((await send("complex-shape invalid")).status, 422);
});

test("a retryable upstream 503 switches to the next configured account before starting the stream", async (t) => {
  const { call, fake } = await fixture(t);
  fake.catalog = () => [{ id: "shared", supports_tool_call: true }];
  await call("/admin/keys", { provider: "openai", keys: ["first", "second"] });
  for (const a of (await call("/admin/state")).providers.openai.accounts)
    await call("/admin/providers/openai/probe", { accountId: a.id });
  fake.unavailable = "first";
  const response = await call("/v1/chat/completions", {
    model: "openai/shared",
    messages: [{ role: "user", content: "hi" }],
    tools: devTools,
  });
  assert.equal(response.status, 200);
  assert.deepEqual(
    fake.calls.map((c) => c.key),
    ["first", "second"],
  );
  assert.deepEqual(fake.bodies[0], fake.bodies[1]);
});

test("a repeated tool result cannot launch a new SDK operation", async (t) => {
  const { call, gwPort } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const messages = [{ role: "user", content: "anthropic-handoff" }];
  const send = () =>
    fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: {
        "x-session-id": "idempotency",
        authorization: "Bearer fixture",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: "workbuddy-ai/test", tools: [devTools[0]], messages }),
      signal: AbortSignal.timeout(5000),
    });
  const assistant = (await (await send()).json()).choices[0].message;
  messages.push(assistant, {
    role: "tool",
    tool_call_id: assistant.tool_calls[0].id,
    content: "ok",
  });
  assert.equal((await send()).status, 200);
  assert.equal((await send()).status, 409);
  const state = await call("/admin/state");
  assert.equal(state.sessions.handoffs, 1);
  assert.equal(state.sessions.opened, 1);
});

for (const [prompt, status, code] of [
  ["denied-fixture", 403, "access_denied"],
  ["unavailable-fixture", 404, "model_unavailable"],
]) {
  test(
    "WorkBuddy isolates " + code + " to one model and restores it after a successful test",
    async (t) => {
      const { call } = await fixture(t, true);
      await call("/admin/providers/workbuddy-ai/probe", {});
      const model = "workbuddy-ai/test";
      const ask = (name, content) =>
        call("/v1/chat/completions", { model: name, messages: [{ role: "user", content }] });
      const denied = await ask(model, prompt);
      assert.equal(denied.status, status);
      assert.match(denied.error.message, new RegExp(code));
      assert(!JSON.stringify(denied).includes("private fixture"));
      assert.equal((await ask(model, "hello")).status, status);
      assert.equal(
        (await call("/v1/messages", { model, messages: [{ role: "user", content: "hi" }] })).status,
        status,
      );
      assert.equal((await ask("workbuddy-ai/plain", "hello")).status, 200);
      const account = (await call("/admin/state")).providers["workbuddy-ai"].accounts[0];
      assert.equal(account.health.fail, 0);
      assert(account.models.includes("test"));
      assert.equal(account.modelRestrictions.test, code);
      assert(!(await call("/v1/models")).data.some((m) => m.id === model));
      await call("/admin/providers/workbuddy-ai/probe", {});
      assert(!(await call("/v1/models")).data.some((m) => m.id === model));
      assert((await call("/admin/accounts/test-buddy/test", { model: "test" })).ok);
      assert((await call("/v1/models")).data.some((m) => m.id === model));
    },
  );
}

test("Anthropic clients keep real upstream rate limits and use the same safe failover path", async (t) => {
  const { call, fake } = await fixture(t);
  await call("/admin/keys", { provider: "openai", keys: ["one"] });
  await call("/admin/providers/openai/probe", {});
  fake.rateLimited = true;
  const res = await call("/v1/messages", {
    model: "openai/one/chat",
    messages: [{ role: "user", content: "hello" }],
  });
  assert.equal(res.status, 429);
  assert.equal(fake.calls.length, 1);
  assert.doesNotMatch(JSON.stringify(res), /do not echo secret/);
});

test("an SDK refusal removes only that account from a shared model route", async (t) => {
  const { call } = await fixture(t, "two");
  for (const id of ["test-buddy", "second-buddy"])
    await call("/admin/providers/workbuddy-ai/probe", { accountId: id });
  const body = {
    model: "workbuddy-ai/test",
    messages: [{ role: "user", content: "mixed-fixture" }],
  };
  assert.equal((await call("/v1/chat/completions", body)).status, 200);
  const accounts = (await call("/admin/state")).providers["workbuddy-ai"].accounts;
  assert.equal(accounts[0].modelRestrictions.test, "access_denied");
  assert.equal(accounts[0].health.fail, 0);
  assert(!accounts[1].modelRestrictions);
  assert((await call("/v1/models")).data.some((m) => m.id === body.model && m.supports_tool_call));
  assert.equal((await call("/v1/messages", body)).status, 200);
});

test("a disabled account cannot complete an in-flight tool request", async (t) => {
  const { call } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const pending = call("/v1/chat/completions", {
    model: "workbuddy-ai/test",
    messages: [{ role: "user", content: "capacity-fixture only-selected" }],
    tools: [devTools[0]],
  });
  for (let n = 0; n < 60; n++) {
    if ((await call("/admin/state")).sessions.active) break;
    await new Promise((r) => setTimeout(r, 10));
  }
  await call("/admin/accounts/test-buddy", { enabled: false }, "PATCH");
  const result = await pending;
  assert.equal(result.status, 409);
  assert.equal(result.choices, undefined);
  assert.equal((await call("/admin/state")).sessions.active, 0);
});

test("local system summary works with an Agent registry but never shadows an explicit development request", async (t) => {
  const { call } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const send = (content, params = {}) =>
    call("/v1/chat/completions", {
      model: "workbuddy-ai/test",
      tools: [devTools[0]],
      messages: [{ role: "user", content }],
      ...params,
    });
  const query = "请查询本机系统信息";
  const local = await send(query);
  assert.equal(local.status, 200);
  assert.match(local.choices[0].message.content, /物理内存/);
  assert.equal(local.choices[0].message.tool_calls, undefined);
  const dev = await send("only-selected 读取系统信息展示组件源码");
  assert.equal(dev.choices[0].message.tool_calls[0].function.name, "Read");
  const none = await send(query, { tool_choice: "none" });
  assert.doesNotMatch(none.choices[0].message.content, /物理内存/);
  const explicit = await send(query, {
    tools: [
      {
        ...devTools[0],
        function: {
          name: "system_info",
          parameters: { type: "object", properties: { city: { type: "string" } } },
        },
      },
    ],
  });
  assert.equal(explicit.choices[0].message.tool_calls[0].function.name, "system_info");
});

test("desktop session titles treat prompts as source material without running the user task", async (t) => {
  const { gwPort, call } = await fixture(t, true);
  await call("/admin/providers/workbuddy-ai/probe", {});
  const send = async (query, source = "session_title") => {
    const r = await fetch("http://127.0.0.1:" + gwPort + "/v1/chat/completions", {
      method: "POST",
      headers: {
        "x-session-id": "title-qa",
        "x-zcode-query-source": source,
        authorization: "Bearer fixture",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "workbuddy-ai/test",
        messages: [
          { role: "system", content: "Generate a concise title for this coding session." },
          { role: "user", content: query },
        ],
        tools: [],
      }),
      signal: AbortSignal.timeout(5000),
    });
    return { status: r.status, json: await r.json() };
  };
  const good = await send("请查询本机系统信息");
  assert.equal(good.status, 200);
  assert.equal(JSON.parse(good.json.choices[0].message.content).title, "本机系统信息");
  const bad = await send("Read input.txt", "goal_summary_title");
  assert.equal(bad.status, 422);
  assert(!JSON.stringify(bad.json).includes("No tools are available"));
  assert.equal((await call("/admin/state")).sessions.idle, 0);
});
