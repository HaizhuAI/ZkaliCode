import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = (path) => readFile(new URL("../../" + path, import.meta.url), "utf8");

test("桌面、CLI 与插件清单不再要求旧号池文件", async () => {
  for (const path of [
    "packages/desktop/scripts/prepare-agent-node-bundle.mjs",
    "apps/zcode-cli/packages/cli/scripts/sea-official-plugin-assets.mjs",
    "apps/zcode-cli/packages/bootstrap/src/app/official-plugin-definitions.ts",
    "apps/zcode-cli/packages/zkali-plugin/scripts/session-init.mjs",
  ]) {
    const text = await source(path);
    assert.doesNotMatch(text, /opencodezen-pool|17331/i, path);
    assert.match(text, /zkali-allin-gw\.mjs/, path);
  }
});

test("旧号池不再注册或通过桌面与远控入口暴露", async () => {
  for (const path of [
    "packages/desktop/src/main/index.ts",
    "packages/desktop/src/main/desktopMainIpcPlatform.ts",
    "packages/desktop/src/preload/index.ts",
    "packages/desktop/src/renderer/src/desktopPlatform.ts",
    "packages/services/src/node.ts",
    "packages/shared/src/channels.ts",
    "packages/shared/src/platform.ts",
    "packages/shared/src/web-remote-control.ts",
    "packages/web/src/platform/index.ts",
    "packages/ui/src/SettingsPage.tsx",
    "packages/ui/src/settings/settingsPageConfig.ts",
    "packages/ui/src/lib/settingsNavigation.ts",
    "apps/zcode-cli/packages/zkali-plugin/scripts/lib/warroom.mjs",
    "apps/zcode-cli/packages/zkali-plugin/ui/warroom.html",
  ]) {
    const text = await source(path);
    assert.doesNotMatch(text, /opencodezen|17331/i, path);
  }
});
