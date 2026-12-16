// Run explicitly on an interactive Windows desktop. The fixture can only approve
// its own unique, disposable window in this test process's child picker.
import { resolve, join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { freefallAdmin } from "../packages/zcode-cua/src/freefall-store.js";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { setupComputerUseRuntime } from "../apps/zcode-cli/packages/zcode-cua-plugin/scripts/computer-use-client.mjs";
import { createComputerUseRuntime } from "../packages/zcode-cua/index.js";
import { ZKALI_WINDOWS_UIA } from "../packages/zcode-cua/broker-socket-path.js";

if (process.platform !== "win32" || !process.argv.includes("--live"))
  throw Error("Requires Windows and --live");
const fixture = "Zkali-QA-" + randomUUID();
const ps = (code) =>
  spawn(
    "powershell.exe",
    [
      "-OutputFormat",
      "Text",
      "-NoProfile",
      "-NonInteractive",
      "-STA",
      "-EncodedCommand",
      Buffer.from(code, "utf16le").toString("base64"),
    ],
    { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] },
  );
const target = ps(`
$ProgressPreference='SilentlyContinue'
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Windows.Forms
$f=New-Object Windows.Forms.Form -Property @{Text='${fixture}';Width=480;Height=260}
$edit=New-Object Windows.Forms.TextBox -Property @{Left=20;Top=20;Width=300;AccessibleName='QA editor'}
$button=New-Object Windows.Forms.Button -Property @{Left=20;Top=70;Width=180;Height=40;Text='QA Submit'}
$status=New-Object Windows.Forms.Label -Property @{Left=20;Top=130;Width=360;Text='QA Ready'}
$button.Add_Click({ $status.Text='QA Done '+$edit.Text })
$sensitive=New-Object Windows.Forms.TextBox -Property @{Left=20;Top=170;Width=200;Visible=$false;UseSystemPasswordChar=$true;Text='QA-hidden-123'}
$toggle=New-Object Windows.Forms.Button -Property @{Left=225;Top=70;Width=165;Height=40;Text='QA Toggle'}
$toggle.Add_Click({$sensitive.Visible= -not $sensitive.Visible})
$f.Controls.AddRange(@($edit,$button,$status,$sensitive,$toggle))
Add-Type -Name Show -Namespace QA -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h,int cmd);'
$f.Add_Shown({[void][QA.Show]::ShowWindow($f.Handle,5);[Console]::WriteLine('ready')})
[Windows.Forms.Application]::Run($f)
`);
const context = {
  sessionId: fixture,
  workspaceKey: fixture,
  runtimeScope: "main",
  clientMode: "desktop-continuous",
};
const freefallDirectory = await mkdtemp(join(tmpdir(), "zkali-freefall-"));
const admin = freefallAdmin(freefallDirectory);
const save = async (patch) =>
  admin.updateFreefall({ ...(await admin.getFreefall()).policy, ...patch });
const runtime = createComputerUseRuntime({
  brokerSocketPath: ZKALI_WINDOWS_UIA,
  freefallDirectory,
});
const run = (toolName, args = {}, signal) =>
  runtime.execute({ toolName, arguments: args, context, signal });
const globals = { [Symbol.for("zcode.node-repl.computer-use-bridge")]: { call: run } };
let pilot;
async function pick(mode, owner = process.pid) {
  assert.ok(["deny", "readonly", "edit", "stop"].includes(mode));
  pilot = ps(`
$ProgressPreference='SilentlyContinue'
$ErrorActionPreference="Stop"
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
# 某些 .NET Framework 系统首次加载默认代理时抛出空引用，第二次显式注册可恢复 Win32 控件。
$providers=[Reflection.Assembly]::LoadWithPartialName("UIAutomationClientsideProviders").GetName()
try { [Windows.Automation.ClientSettings]::RegisterClientSideProviderAssembly($providers) }
catch [NullReferenceException] { [Windows.Automation.ClientSettings]::RegisterClientSideProviderAssembly($providers) }
function Find-Exact($root,$name){
 $cond=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::NameProperty,$name)
 $root.FindFirst([Windows.Automation.TreeScope]::Descendants,$cond)
}
$until=[DateTime]::UtcNow.AddSeconds(18)
do {
 Start-Sleep -Milliseconds 220
 $owners=Get-CimInstance Win32_Process -Filter "ParentProcessId=${owner} AND Name='powershell.exe'"
 foreach($owner in $owners){
  $p=Get-Process -Id $owner.ProcessId -ErrorAction SilentlyContinue
  if ('${mode}' -eq 'stop'){
   if ($p.MainWindowTitle -ceq 'ZkaliCode · 窗口控制'){
     $root=[Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle)
     try { (Find-Exact $root '停止').GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke() }
     catch { if(!$p.WaitForExit(2500)){throw} }
     if (!$p.WaitForExit(2500)){throw "Control bar did not close"}
     exit 0
   }
   continue
  }
  if ($p.MainWindowTitle -ceq 'ZkaliCode · 窗口授权') {
   $root=[Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle)
   $items=$root.FindAll([Windows.Automation.TreeScope]::Descendants,[Windows.Automation.Condition]::TrueCondition)
   $item=$items | Where-Object { $_.Current.Name.EndsWith('${fixture}') -and $_.Current.ControlType -eq [Windows.Automation.ControlType]::ListItem } | Select-Object -First 1
   if(!$item){continue}
   $button='拒绝'
   if('${mode}' -ne 'deny'){
    $item.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select()
    if('${mode}' -eq 'edit'){
     foreach($key in @('允许操作选定窗口','允许共享窗口截图')){
       (Find-Exact $root $key).GetCurrentPattern([Windows.Automation.TogglePattern]::Pattern).Toggle()
     }
    }
    Start-Sleep -Milliseconds 450
    $button='授权所选窗口'
   }
   (Find-Exact $root $button).GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
   exit 0
  }
 }
} while([DateTime]::UtcNow -lt $until)
throw "QA picker not found"
`);
  const [status] = await once(pilot, "exit");
  assert.equal(status, 0, "Test fixture was unable to locate its picker");
}
try {
  const lines = createInterface({ input: target.stdout });
  assert.equal((await once(lines, "line"))[0], "ready");
  await setupComputerUseRuntime({ globals });
  if (process.argv.includes("--freefall")) {
    const cua = globals.agent.computerUse;
    const ff = cua.freefall;
    const send = async (ax, el, line, mode) =>
      ff.command({
        cmds: [
          {
            cmd_id: randomUUID(),
            line,
            mode,
            frame_seq: ax.frame_seq,
            element: { table: ax.table, n: el.n },
          },
        ],
      });
    const edit = (ax) => ax.elements.find((e) => e.role === "Edit");
    for (const mode of ["dry-run", "guide", "background"]) {
      await save({ mode, recording: true, screenshots: mode === "background" });
      await delay(550);
      const [ax] = await Promise.all([
        ff.observe(),
        pick(mode === "background" ? "edit" : "readonly"),
      ]);
      const el = edit(ax);
      assert.ok(el);
      const receipt = await send(ax, el, "type #" + el.n + ' "验收 Freefall"', mode);
      assert.equal(receipt.action_sent, mode === "background");
      const next = await ff.observe();
      assert.equal(edit(next).value, mode === "background" ? "验收 Freefall" : "");
      await assert.rejects(send(ax, el, "focus #" + el.n, mode));
      if (mode === "background") {
        const submit = next.elements.find((e) => e.title === "QA Submit");
        await assert.rejects(send(next, submit, "press #" + submit.n, mode));
        const btn = (await ff.observe()).elements.find((e) => e.title === "QA Toggle");
        const latest = await ff.observe();
        assert.ok((await send(latest, btn, "click #" + btn.n, mode)).action_sent);
        await delay(300);
        const protectedTable = await ff.observe();
        assert.ok(!protectedTable.elements.some((e) => e.value === "QA-hidden-123"));
        // 还原临时密码框，否则后续独立宿主用例应当因保护控件禁止截屏。
        const restore = protectedTable.elements.find((e) => e.title === "QA Toggle");
        assert.ok((await send(protectedTable, restore, "click #" + restore.n, mode)).action_sent);
        await delay(300);
      }
      await save({ paused: true });
      await delay(800);
      await assert.rejects(ff.observe());
      await save({ paused: false });
      console.log("PASS Freefall", mode, "readback, stale table and pause");
    }
    const snap = await admin.getFreefall();
    assert.ok(snap.events.some((e) => e.outcome === "blocked"));
    assert.doesNotMatch(JSON.stringify(snap), /验收|QA Submit|powershell|QA-hidden/);
    await admin.clearFreefall(snap.events[0].id);
    assert.equal((await admin.getFreefall()).events.length, 0);
    await save({ mode: "native", recording: false });
  }
  if (!process.argv.includes("--mcp-only")) {
    const cua = globals.agent.computerUse;
    const [denied] = await Promise.all([run("list_apps"), pick("deny")]);
    assert.equal(JSON.parse(denied.content[0].text).code, "permission_denied");
    console.log("PASS denied window picker");
    await delay(400);
    const [readonly] = await Promise.all([
      run("get_app_state", { include_screenshot: true }),
      pick("readonly"),
    ]);
    assert.ok(!readonly.isError, readonly.content[0].text.slice(0, 160));
    assert.ok(!readonly.content.some((c) => c.type === "image"));
    const blocked = await run("left_click", { target: { type: "element", index: 1 } });
    assert.equal(JSON.parse(blocked.content[0].text).code, "permission_denied");
    await cua.stop();
    console.log("PASS read-only scope, screenshot opt-out, SDK stop");
    await delay(400);
    const [apps] = await Promise.all([cua.listApps(), pick("edit")]);
    assert.equal(apps.length, 1);
    assert.equal(apps[0].pid, target.pid);
    assert.equal((await run("get_app_state", { app_ref: { pid: process.pid } })).isError, true);
    const app = await cua.getApp({ pid: target.pid });
    const before = await app.getAXState();
    const editor = Number(before.match(/\[(\d+)\] Edit /)?.[1]);
    assert.ok(Number.isInteger(editor), before);
    const value = "你好 Zkali 408";
    await app.setValue(editor, value);
    const stale = await run("set_value", {
      target: { type: "element", index: editor },
      value: "stale",
    });
    assert.equal(stale.isError, true);
    const { state, screenshot } = await app.getAXStateAndScreenshot();
    assert.match(state, /你好 Zkali 408/);
    assert.equal(Buffer.from(screenshot).toString("hex", 0, 8), "89504e470d0a1a0a");
    console.log(
      "PASS SDK application binding, PID isolation, Unicode input, stale state, PNG",
      screenshot.length,
    );
    const button = Number(state.match(/\[(\d+)\] Button "QA Submit"/)?.[1]);
    assert.ok(Number.isInteger(button), state);
    await app.click(button);
    await delay(300);
    assert.match(await app.getAXState(), /QA Done 你好 Zkali 408/);
    console.log("PASS UIA invoke and independent result readback");
    const snapshot = await run("get_app_state", { include_screenshot: true });
    const { elements, frame_id } = snapshot.structuredContent;
    const [x, y, w, h] = elements.find((e) => e.name === "QA Submit").bounds;
    const click = {
      type: "coordinate",
      frame_id,
      x: x + Math.floor(w / 2),
      y: y + Math.floor(h / 2),
    };
    assert.equal(
      (await run("left_click", { target: { ...click, frame_id: "stale" } })).isError,
      true,
    );
    assert.ok((await run("left_click", { target: click })).structuredContent.action_sent);
    await delay(300);
    const toggle = async () => {
      const view = await app.getAXState();
      const idx = Number(view.match(/\[(\d+)\] Button "QA Toggle"/)?.[1]);
      assert.ok(Number.isInteger(idx), view);
      await app.performSecondaryAction(idx, "invoke");
      await delay(350);
    };
    await toggle();
    const protectedState = await run("get_app_state", { include_screenshot: true });
    assert.ok(!protectedState.isError);
    assert.match(protectedState.structuredContent.text, /protected field omitted/);
    assert.ok(!JSON.stringify(protectedState).includes("QA-hidden-123"));
    assert.ok(!protectedState.content.some((c) => c.type === "image"));
    await toggle();
    console.log("PASS protected field redaction, screenshot suppression and secondary action");
    await pick("stop");
    await delay(300);
    assert.equal((await run("left_click", { target: click })).isError, true);
    console.log("PASS frame mapping, stale frame, user stop and revoked action");
    await delay(400);
    const abort = new AbortController();
    const pending = run("request_access", {}, abort.signal);
    await delay(1600);
    abort.abort();
    assert.equal(JSON.parse((await pending).content[0].text).code, "cancelled");
    console.log("PASS interrupted access");
  }
  const root = resolve(process.env.ZKALI_TEST_PACKAGES ?? "apps/zcode-cli/packages");
  const client = new Client(
    { name: "zkali-cua-qa", version: "1.0.0" },
    { versionNegotiation: { mode: { pin: "2026-07-28" } } },
  );
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      ...(process.env.ZKALI_TEST_CLI
        ? [resolve(process.env.ZKALI_TEST_CLI), "__zcode-plugin-host"]
        : []),
      resolve(root, "node-repl-host/dist/mcp/server.js"),
    ],
    env: {
      ...process.env,
      ZKALI_FREEFALL_DIRECTORY: freefallDirectory,
      ZCODE_HOME: join(freefallDirectory, "test-profile"),
      ZCODE_CUA_PLUGIN_AUTHORITY: randomUUID().replaceAll("-", ""),
      ZCODE_PLUGIN_ID: "computer-use@zcode-plugins-official",
      ZCODE_CUA_PLUGIN_ROOT: resolve(root, "zcode-cua-plugin"),
      ZCODE_CUA_NODE_REPL_HOST: "1",
      ZCODE_CUA_PERMISSION_BROKER_SOCKET: ZKALI_WINDOWS_UIA,
    },
  });
  try {
    await client.connect(transport);
    const call = async (code, scope = "main") =>
      client.callTool(
        {
          name: "js",
          arguments: {
            code: [
              "const {join}=await import('node:path');const {pathToFileURL}=await import('node:url');",
              "const sdk=await import(pathToFileURL(join(process.env.ZCODE_CUA_PLUGIN_ROOT,'scripts','computer-use-client.mjs')).href);",
              "await sdk.setupComputerUseRuntime({globals:globalThis});const cua=agent.computerUse;",
              code,
            ].join("\n"),
            title: "验证测试窗口",
            timeout_ms: 90000,
          },
          _meta: {
            "com.zcode/request-context": {
              runtime_scope: scope,
              session_id: fixture,
              workspace_key: fixture,
              workspace_path: process.cwd(),
              turn_id: randomUUID(),
            },
          },
        },
        { timeout: 95000 },
      );
    const denied = await call("await cua.listApps()", "subagent");
    assert.ok(denied.isError);
    if (process.argv.includes("--freefall")) {
      await save({ mode: "dry-run", recording: true });
      const [trial] = await Promise.all([
        call(
          [
            "const ff=cua.freefall; const ax=await ff.observe({emit:false});",
            "const el=ax.elements.find(e=>e.role==='Edit');",
            "const preview=await ff.command({cmds:[{cmd_id:'trial',line:'focus #'+el.n,frame_seq:ax.frame_seq,element:{n:el.n,table:ax.table}}]});",
            "if(preview.action_sent!==false||process.env.ZKALI_FREEFALL_DIRECTORY)throw Error('expected preview and private path');",
            "await cua.stop()",
          ].join("\n"),
        ),
        pick("readonly", transport.pid),
      ]);
      assert.ok(!trial.isError, trial.content?.[0]?.text?.slice(0, 240));
      const persisted = await admin.getFreefall();
      assert.ok(persisted.events.some((e) => e.action === "focus" && e.outcome === "preview"));
      console.log(
        "PASS official host reads shared policy, preview reaches SQLite, no path in worker",
      );
      await save({ mode: "native", recording: false });
      await delay(500);
    }
    const [first] = await Promise.all([
      call("const [app]=await cua.listApps();nodeRepl.write('bound '+app.pid)"),
      pick("edit", transport.pid),
    ]);
    const text = (r) =>
      r.content
        .filter((c) => c.type === "text")
        .map((c) => c.text)
        .join("\n");
    assert.ok(!first.isError, text(first).slice(0, 600));
    assert.ok(text(first).includes("bound " + target.pid), text(first).slice(0, 400));
    const next = await call(
      "const app=await cua.getApp({pid:" +
        target.pid +
        "});const state=await app.getAXState(); const editor=Number(state.match(/\\[(\\d+)\\] Edit /)?.[1]);await app.setValue(editor,'MCP 中文回读');await app.getAXStateAndScreenshot();await cua.stop()",
    );
    assert.ok(!next.isError, text(next).slice(0, 600));
    assert.match(text(next), /MCP 中文回读/);
    assert.ok(next.content.some((c) => c.type === "image"));
    console.log(
      "PASS bundled stdio MCP, worker, subagent denial, session across two calls, image and Chinese state",
    );
  } finally {
    await client.close();
  }
} finally {
  await runtime.dispose();
  target.kill();
  pilot?.kill();
  await rm(freefallDirectory, { recursive: true, force: true, maxRetries: 3 });
}
