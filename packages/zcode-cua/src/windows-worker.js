import { spawn } from "node:child_process";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { source } from "./windows-uia.js";

// 只编译随包静态源码。所有运行时数据走独立 JSON 帧，不拼接命令或落盘记录窗口内容。
const bootstrap = String.raw`
$ErrorActionPreference='Stop'
$wpf=Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'WPF'
$refs=@('System.Windows.Forms','System.Drawing','System.Web.Extensions','System.Core',"$wpf\WindowsBase.dll","$wpf\UIAutomationClient.dll","$wpf\UIAutomationTypes.dll")
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes,WindowsBase,System.Windows.Forms,System.Drawing,System.Web.Extensions
# 某些 .NET Framework 系统首次加载默认代理时抛出空引用，第二次显式注册可恢复 Win32 控件。
$providers=[Reflection.Assembly]::LoadWithPartialName("UIAutomationClientsideProviders").GetName()
try { [Windows.Automation.ClientSettings]::RegisterClientSideProviderAssembly($providers) }
catch [NullReferenceException] { [Windows.Automation.ClientSettings]::RegisterClientSideProviderAssembly($providers) }
$code=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::ReadLine()))
Add-Type -ReferencedAssemblies $refs -TypeDefinition $code
[ZkaliWindow]::Run()
`;
const encode = (s) => Buffer.from(s, "utf8").toString("base64") + "\n";

export function startWindowsWorker(onClose, policy) {
  const root = process.env.SystemRoot;
  const child = spawn(
    join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
    ["-NoLogo", "-NoProfile", "-NonInteractive", "-STA", "-Command", bootstrap],
    {
      cwd: root,
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
      env: {
        ZKALI_WINDOW_MODE: policy.mode,
        ZKALI_WINDOW_CAPTURE: policy.screenshots ? "1" : "0",
        ...Object.fromEntries(
          [
            "SystemRoot",
            "WINDIR",
            "TEMP",
            "TMP",
            "USERPROFILE",
            "LOCALAPPDATA",
            "APPDATA",
            "ProgramData",
            "ProgramFiles",
            "SystemDrive",
          ].map((k) => [k, process.env[k]]),
        ),
      },
    },
  );
  let pending,
    closed = false;
  function close() {
    if (closed) return;
    closed = true;
    child.kill();
    pending?.reject(new Error("UIA helper stopped"));
    pending = undefined;
    onClose();
  }
  child.once("error", close);
  child.once("exit", close);
  child.stdin.once("error", close);
  child.stdout.once("error", close);
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (!pending || line.length > 12000000) return close();
    try {
      pending.resolve(JSON.parse(Buffer.from(line, "base64").toString("utf8")));
      pending = undefined;
    } catch {
      close();
    }
  });
  child.stdin.write(encode(source));
  return {
    close,
    request(data) {
      return new Promise((resolve, reject) => {
        if (pending || closed) return reject(new Error("Invalid window worker state"));
        pending = { resolve, reject };
        child.stdin.write(encode(JSON.stringify(data)));
      });
    },
  };
}
