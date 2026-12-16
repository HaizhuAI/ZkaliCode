// Optional upstream conformance check. Run with a reviewed Freefall checkout via --source.
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
import { createWindowRuntime } from "../packages/zcode-cua/src/window-runtime.js";
import { openJournal, freefallAdmin } from "../packages/zcode-cua/src/freefall-store.js";
import { exportRun, parseRun } from "../packages/ui/src/settings/freefall/telemetry.ts";

const flag = process.argv.indexOf("--source");
if (flag < 0 || !process.argv[flag + 1]) throw Error("Pass --source <reviewed Freefall checkout>");
const upstream = resolve(process.argv[flag + 1]);
const tmp = await mkdtemp(join(tmpdir(), "freefall-contract-"));
const admin = freefallAdmin(tmp);
const runtime = createWindowRuntime(
  () => ({
    async request(input) {
      if (input.method !== "get_app_state") {
        assert.equal(input.preview, true);
        return { action_sent: false };
      }
      return {
        state_id: crypto.randomUUID(),
        frame: [920, 580],
        elements: [
          {
            index: 0,
            name: "Title",
            value: "",
            role: "Edit",
            bounds: [10, 10, 240, 40],
            enabled: true,
          },
          {
            index: 1,
            name: "Continue",
            value: "",
            role: "Button",
            bounds: [10, 70, 120, 40],
            enabled: true,
          },
        ],
      };
    },
    close() {},
  }),
  openJournal(tmp),
);
const invoke = (toolName, args = {}) =>
  runtime.execute({
    toolName,
    arguments: args,
    context: { sessionId: "qa", workspaceKey: "qa", runtimeScope: "main" },
  });
function python(args) {
  const res = spawnSync(process.env.PYTHON ?? "python", args, {
    cwd: tmp,
    windowsHide: true,
    encoding: "utf8",
    env: { ...process.env, PYTHONUTF8: "1", PYTHONPATH: join(upstream, "src") },
  });
  assert.equal(res.status, 0, res.stderr);
  return res.stdout;
}
try {
  const before = await admin.getFreefall();
  await admin.updateFreefall({ ...before.policy, mode: "dry-run", recording: true });
  const fixtures = [];
  for (const [index, line] of [
    'type #1 "你好 secret-fixture"',
    "focus #1",
    "point #2",
    "click #2",
    "press #2",
  ].entries()) {
    const ax = (await invoke("freefall_observe")).structuredContent;
    const n = index < 2 ? 1 : 2;
    const data = {
      cmds: [
        {
          cmd_id: String(index),
          line,
          frame_seq: ax.frame_seq,
          mode: "dry-run",
          element: { n, table: ax.table },
        },
      ],
    };
    const reply = await invoke("freefall_command", data);
    assert.equal(reply.structuredContent.action_sent, false);
    fixtures.push([ax, data, { results: reply.structuredContent.results }]);
  }
  await writeFile(join(tmp, "fixtures.json"), JSON.stringify(fixtures));
  const { events } = await admin.getFreefall();
  const exported = exportRun(events, events[0].run);
  assert.ok(!exported.includes("secret-fixture"));
  assert.equal(parseRun(exported).length, events.length);
  await writeFile(join(tmp, "export.jsonl"), exported);
  const code = String.raw`
import json,sys
from pathlib import Path
from jsonschema import Draft202012Validator
from freefall.commands import parse_line,Command
from freefall.clock import SessionClock,ActionTiming
from freefall.telemetry import Telemetry
spec=json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
for table,commands,results in json.loads(Path("fixtures.json").read_text(encoding="utf8")):
    for kind,value in [("AXElements",table),("Commands",commands),("CommandResults",results)]:
        Draft202012Validator({"$defs":spec["$defs"],"$ref":"#/$defs/"+kind}).validate(value)
    command=commands["cmds"][0]
    parsed=parse_line(command["line"],elements={e["n"]:e for e in table["elements"]})
    assert isinstance(parsed,Command) and parsed.args["el"]==command["element"]["n"]
t=Telemetry(".",SessionClock(),"external")
t.event("session",provider="fake:demo",live=False)
t.event("timing",**ActionTiming(1,1,'type #1 "secret-fixture"',.01,.1,.2,.49,.5,.6,.75,.81).to_dict())
t.close()
`;
  python(["-c", code, join(upstream, "protocol/freefall-protocol.v1.json")]);
  assert.match(python(["-m", "freefall", "replay", "export.jsonl"]), /1\.1\s+observe/);
  const imported = parseRun(await readFile(join(tmp, "external.jsonl"), "utf8"));
  assert.deepEqual(imported[0].timings, {
    observation: 90,
    transport: 100,
    inference: 290,
    dispatch: 100,
    app_response: 150,
    feedback: 60,
  });
  assert.doesNotMatch(JSON.stringify(imported), /secret-fixture/);
  console.log(
    "PASS Freefall v1 schema, five element commands, upstream replay, six timing stages, redaction",
  );
} finally {
  await runtime.dispose();
  await rm(tmp, { recursive: true, force: true, maxRetries: 3 });
}
