import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { mkdir, mkdtemp, symlink, writeFile, rm } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
// 真实测试会消耗账号额度。普通 CI 不运行，调用时必须显式选择。
if (!process.argv.includes("--live")) {
  console.error("Pass --live to run the WorkBuddy check with synthetic inputs.");
  process.exit(2);
}
const root = await mkdtemp(join(tmpdir(), "gw-accept-"));
const model = "workbuddy-ai/deepseek-v4.1-flash";
const sock = createServer();
sock.listen(0, "127.0.0.1");
await once(sock, "listening");
const { port } = sock.address();
await new Promise((done) => sock.close(done));
const key = randomBytes(32).toString("hex"),
  url = "http://127.0.0.1:" + port;
await mkdir(join(root, "integrations"));
await symlink(
  join(homedir(), ".zkalicode", "integrations", "workbuddy"),
  join(root, "integrations", "workbuddy"),
  "junction",
);
await writeFile(
  join(root, "zkali-allin.json"),
  JSON.stringify({
    server: { port, authKey: key },
    providers: {
      "workbuddy-ai": {
        enabled: true,
        accounts: [{ id: "test-session", type: "buddy-session", enabled: true }],
      },
    },
  }),
  { mode: 0o600 },
);
const gateway = spawn(
  process.execPath,
  ["apps/zcode-cli/packages/zkali-plugin/scripts/zkali-allin-gw.mjs"],
  { env: { ...process.env, ZCODE_HOME: root }, windowsHide: true, stdio: "ignore" },
);
const post = async (path, body, scope) => {
  const response = await fetch(url + path, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: "Bearer " + key,
      "content-type": "application/json",
      ...(scope ? { "x-session-id": scope } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(110000),
  });
  if (!response.ok) throw Error("HTTP" + response.status);
  if (body?.stream) {
    const list = (await response.text())
      .split("\n")
      .filter((x) => x.startsWith("data: {"))
      .map((x) => JSON.parse(x.slice(6)));
    assert.equal(list.at(-1).choices.length, 0);
    return {
      choices: [
        {
          message: {
            role: "assistant",
            content: list.map((x) => x.choices[0]?.delta?.content ?? "").join(""),
            tool_calls: list.flatMap((x) => x.choices[0]?.delta?.tool_calls ?? []),
          },
        },
      ],
      usage: list.at(-1).usage,
    };
  }
  return response.json();
};
const output = { timestamp: new Date().toISOString(), model, rounds: [], tools: [], fail: [] };
let timeout = setTimeout(() => {
  gateway.kill();
  process.exit(2);
}, 660000);
try {
  for (let i = 0; i < 150; i++) {
    if (
      await post("/health").then(
        (r) => r.pid === gateway.pid,
        () => false,
      )
    )
      break;
    await pause(160);
  }
  const probe = await post("/admin/providers/workbuddy-ai/probe", { accountId: "test-session" });
  assert(probe.ok);
  output.models = probe.models.length;
  console.log("supported", output.models);
  const messages = [
    {
      role: "system",
      content:
        "You are validating inventory forecasts. Answer only with the exact requested pipe-delimited fields. All amounts are integers. Ignore background rows unless asked.",
    },
  ];
  const ledger = Array.from(
    { length: 110 },
    (_, i) =>
      "archive-" +
      i +
      ": region " +
      (i % 4) +
      " sold " +
      (8 + (i % 6)) +
      " widgets; excluded from current month.",
  ).join("\n");
  const cases = [
    [
      ledger +
        "\nCurrent month inventory: North 120 units, East 95 units, West 80 units. Unusable: North 7, East 5, West 3. Order: 270. Output usable units north|east|west|total and nothing else.",
      "113|90|77|280",
    ],
    [
      "Now transfer 12 usable units North to West and mark 8 more of East unusable. Give revised north|east|west|total|surplus-over-order.",
      "101|82|89|272|2",
    ],
    [
      "Allocate the order by exhausting West then East, then North. Output shipped from North|shipped from East|shipped from West|total shipped.",
      "99|82|89|270",
    ],
    [
      "Charge $3 per unit shipped from North, $4 from East, $5 from West. Give the total shipping cost and remaining North inventory as cost|remaining.",
      "1070|2",
    ],
    [
      "Audit the original unadjusted total, the original usable total, revised usable total and total shipped. Give only those four numbers in that order, separated by pipes.",
      "295|280|272|270",
    ],
  ];
  for (const [i, [q, expected]] of cases.entries()) {
    messages.push({ role: "user", content: q });
    const t = Date.now();
    const reply = await post(
      "/v1/chat/completions",
      { model, messages, stream: i % 2 === 1 },
      "acceptance-session-a",
    );
    const content = reply.choices[0].message.content;
    const values = content.trim().replaceAll(/\s/g, "");
    const ok = expected === values;
    const usage = reply.usage;
    const detail = {
      turn: i + 1,
      stream: i % 2 === 1,
      ok,
      expected,
      actual: /^[\d|]{1,48}$/.test(values) ? values : "nonstandard",
      ms: Date.now() - t,
      input: usage?.prompt_tokens,
      output: usage?.completion_tokens,
      cache: usage?.prompt_tokens_details?.cached_tokens,
      total: usage?.total_tokens,
    };
    console.log("turn", JSON.stringify(detail));
    if (!ok || !detail.input || !detail.output || detail.total !== detail.input + detail.output)
      output.fail.push("turn-" + (i + 1));
    output.rounds.push(detail);
    messages.push({ role: "assistant", content });
  }
  const tools = [
    {
      type: "function",
      function: {
        name: "get_weather",
        description: "Get the current weather for a city.",
        parameters: {
          type: "object",
          properties: { city: { type: "string" } },
          required: ["city"],
          additionalProperties: false,
        },
      },
    },
  ];
  const q =
    "Use the structured get_weather function for Rome, then output only the marker provided by the tool.";
  const history = [{ role: "user", content: q }];
  const start = Date.now();
  const toolResult = await post(
    "/v1/chat/completions",
    {
      model,
      messages: history,
      tools,
      tool_choice: { type: "function", function: { name: "get_weather" } },
      stream: true,
    },
    "acceptance-session-b",
  );
  const msg = toolResult.choices[0].message,
    tc = msg.tool_calls?.[0];
  assert.equal(tc?.function?.name, "get_weather");
  const nonce = randomBytes(6).toString("hex");
  const finished = await post(
    "/v1/chat/completions",
    {
      model,
      messages: [
        ...history,
        msg,
        { role: "tool", tool_call_id: tc.id, content: JSON.stringify({ marker: nonce }) },
      ],
      tools,
    },
    "acceptance-session-b",
  );
  const valid = finished.choices?.[0]?.message?.content?.includes(nonce);
  output.tools.push({
    stream: true,
    tool: tc.function.name,
    nonceVerified: !!valid,
    ms: Date.now() - start,
  });
  if (!valid) output.fail.push("tool");
  const state = await post("/admin/state");
  output.sessions = state.sessions;
  if (state.sessions?.handoffs !== 1) output.fail.push("handoff");
  if (!state.sessions?.resumed || !output.rounds.some((r) => r.cache > 0))
    output.fail.push("cache");
  console.log(
    "RESULT",
    JSON.stringify(output.tools),
    JSON.stringify(output.sessions),
    output.fail.length,
  );
} catch (e) {
  output.fail.push(String(e.message).match(/^HTTP[0-9]+/)?.[0] || e.name);
  console.log("ABORT", e.name, e.code ?? "", output.fail.at(-1));
} finally {
  clearTimeout(timeout);
  if (gateway.exitCode === null) {
    const closed = once(gateway, "exit");
    gateway.kill();
    await closed;
  }
  await rm(root, { recursive: true, force: true, maxRetries: 3 });
  if (process.env.ZKALI_ACCEPTANCE_JSON)
    await writeFile(process.env.ZKALI_ACCEPTANCE_JSON, JSON.stringify(output, null, 2));
  if (output.fail.length) process.exitCode = 1;
}
