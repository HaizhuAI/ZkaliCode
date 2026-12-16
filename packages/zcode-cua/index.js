import { openJournal } from "./src/freefall-store.js";
import { ZKALI_WINDOWS_UIA } from "./broker-socket-path.js";
import { createWindowRuntime } from "./src/window-runtime.js";
import { startWindowsWorker } from "./src/windows-worker.js";

const UNAVAILABLE_TEXT = "Computer Use is not available in this build.";

export function createComputerUseRuntime(options) {
  if (process.platform === "win32" && options?.brokerSocketPath === ZKALI_WINDOWS_UIA) {
    const dir = options.freefallDirectory;
    if (!dir) return createWindowRuntime(startWindowsWorker);
    let active;
    const open = () => (active ??= openJournal(dir));
    return createWindowRuntime(startWindowsWorker, {
      policy: () => open().policy(),
      record: (policy, event) => open().record(policy, event),
      close: () => active?.close(),
    });
  }
  return {
    async execute() {
      return {
        content: [{ type: "text", text: UNAVAILABLE_TEXT }],
        isError: true,
      };
    },
    async closeSession() {},
    async dispose() {},
  };
}
