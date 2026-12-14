import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("应用与 Server 的默认数据根独立，路径切换不读取 ZCode 旧数据", async (t) => {
  const home = await mkdtemp(join(tmpdir(), "zkali-layout-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const next = join(home, "custom");
  const legacy = join(home, ".zcode", "v2");
  const root = join(home, ".zkalicode");
  await mkdir(legacy, { recursive: true });
  await writeFile(join(legacy, "legacy-only.txt"), "keep");
  await writeFile(join(legacy, "setting.json"), JSON.stringify({ dataBaseDir: next }));
  const saved = process.env;
  process.env = { ...saved, HOME: home, USERPROFILE: home };
  t.after(() => {
    process.env = saved;
  });
  for (const key of ["ZCODE_DATA_BASE_DIR", "ZCODE_CREDENTIALS_FILE", "ZCODE_HOME"]) {
    delete process.env[key];
  }
  const paths = await import("../../packages/services/src/paths.ts");
  const { resolveStorageRoots } =
    await import("../../packages/services/src/storage/adapters/rootsResolver.ts");
  const { resolveUserSubagentRoot, resolveWorkspaceSubagentRoot } =
    await import("../../packages/services/src/subagents/subagentStorage.ts");
  const { resolveServerLayout, serverDataRootFromBase } =
    await import("../../packages/zcode-server-cli/src/runtime/paths.ts");
  const { ZCODE_AGENT_RUNTIME, ZCODE_DATA_DIR_NAME } = await import("@zcode/shared");
  assert.equal(ZCODE_DATA_DIR_NAME, ".zkalicode");
  assert.equal(ZCODE_AGENT_RUNTIME.nativeConfigDir, ".zkalicode/cli");
  assert.equal(paths.getZCodeDataRootDir(), root);
  assert.equal(paths.getConversationWorkspaceDir(), join(root, "workspace", "default"));
  assert.equal(paths.getAppConfigDir(), join(root, "v2"));
  assert.equal(paths.getCredentialsFilePath(), join(root, "v2", "credentials.json"));
  assert.equal(paths.getAgentUserInstructionsFilePath(), join(root, "AGENTS.md"));
  assert.equal(paths.getProviderWorkspaceConfigDir(), join(root, "cli"));
  assert.equal(await resolveUserSubagentRoot({ homeDir: home }), join(root, "agents"));
  assert.equal(resolveWorkspaceSubagentRoot(next), join(next, ".zcode", "agents"));
  const server = resolveServerLayout(serverDataRootFromBase(home));
  assert.equal(server.serverRoot, join(root, "server"));
  assert.equal(server.dataBaseDir, home);
  assert.equal(server.sharedCredentialsFile, paths.getCredentialsFilePath());
  await mkdir(paths.getAppConfigDir(), { recursive: true });
  await writeFile(join(paths.getAppConfigDir(), "owned.txt"), "copy");
  await writeFile(join(paths.getAppConfigDir(), "setting.json"), "{}");
  await paths.copyDataDirectory(home, next);
  paths.setDataBaseDir(next);
  assert.equal(paths.getAppConfigDir(), join(next, ".zkalicode", "v2"));
  assert.deepEqual(await readdir(paths.getAppConfigDir()), ["owned.txt"]);
  assert.deepEqual(
    resolveStorageRoots({ homeDir: home, dataBaseDir: next }).map((r) => r.path),
    [root, join(next, ".zkalicode")],
  );
  assert.equal(await readFile(join(legacy, "legacy-only.txt"), "utf8"), "keep");
  assert.equal(
    await readFile(join(legacy, "setting.json"), "utf8"),
    JSON.stringify({ dataBaseDir: next }),
  );
});
