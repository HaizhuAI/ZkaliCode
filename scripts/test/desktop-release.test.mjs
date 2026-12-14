import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parse, stringify } from "yaml";
import { desktopTag, prepareReleaseAssets, verifyTagCommit } from "../desktop-release.mjs";

const version = "4.0.4";

test("桌面包版本决定标签，标签和手动输入必须分别匹配", () => {
  assert.equal(desktopTag(version, "refs/heads/main", ""), "v4.0.4");
  assert.equal(desktopTag(version, "refs/tags/v4.0.4", "v4.0.4"), "v4.0.4");
  assert.throws(() => desktopTag(version, "refs/tags/v4.0.3", "v4.0.4"), /tag/);
  assert.throws(() => desktopTag(version, "refs/tags/v4.0.4", "v4.0.0"), /tag/);
  assert.throws(() => desktopTag(version, "refs/heads/main", "v4.0.0"), /tag/);
});

test("拒绝覆盖其他提交的轻量或附注标签，拒绝重新创建已删除的推送标签", () => {
  const tag = "refs/tags/v4.0.4";
  verifyTagCommit("abc", tag, "abc\t" + tag);
  verifyTagCommit("abc", tag, "obj\t" + tag + "\nabc\t" + tag + "^{}");
  verifyTagCommit("abc", "refs/heads/main", "");
  assert.throws(() => verifyTagCommit("abc", tag, ""), /commit/);
  assert.throws(() => verifyTagCommit("abc", "refs/heads/main", "def\t" + tag), /commit/);
});

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "desktop-release-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const targets = {
    latest: ["win-x64.exe"],
    "latest-linux": ["linux-x86_64.AppImage"],
    "latest-mac-x64": ["mac-x64.zip", "mac-x64.dmg"],
    "latest-mac-arm64": ["mac-arm64.zip", "mac-arm64.dmg"],
  };
  for (const [name, suffixes] of Object.entries(targets)) {
    const files = [];
    for (const suffix of suffixes) {
      const url = `ZkaliCode-${version}-${suffix}`;
      await writeFile(join(dir, url), url);
      files.push({
        url,
        size: url.length,
        sha512: createHash("sha512").update(url).digest("base64"),
      });
    }
    await writeFile(
      join(dir, name + ".yml"),
      stringify({
        version,
        files,
        path: files[0].url,
        sha512: files[0].sha512,
        minimumSystemVersion: "22.0.0",
      }),
    );
  }
  return dir;
}

test("合并两份 macOS 清单，保留两种架构的哈希和旧版下载入口", async (t) => {
  const dir = await fixture(t);
  await prepareReleaseAssets(dir, version);
  const mac = parse(await readFile(join(dir, "latest-mac.yml"), "utf8"));
  assert.deepEqual(
    mac.files.map((file) => file.url),
    [
      "ZkaliCode-4.0.4-mac-x64.zip",
      "ZkaliCode-4.0.4-mac-x64.dmg",
      "ZkaliCode-4.0.4-mac-arm64.zip",
      "ZkaliCode-4.0.4-mac-arm64.dmg",
    ],
  );
  assert.equal(mac.path, mac.files[0].url);
  assert.equal(mac.sha512, mac.files[0].sha512);
  assert.equal(mac.minimumSystemVersion, "22.0.0");
  assert.equal((await readdir(dir)).filter((name) => name.endsWith(".yml")).length, 3);
});

test("版本、下载目标、内容或系统要求不符时阻断发布", async (t) => {
  const dir = await fixture(t);
  await assert.rejects(prepareReleaseAssets(dir, "4.0.3"), /version/);
  const manifest = join(dir, "latest-mac-arm64.yml");
  const source = await readFile(manifest, "utf8");
  await writeFile(manifest, source.replace("22.0.0", "23.0.0"));
  await assert.rejects(prepareReleaseAssets(dir, version), /minimumSystemVersion/);
  await writeFile(manifest, source);
  const file = join(dir, "ZkaliCode-4.0.4-mac-arm64.zip");
  await writeFile(file, "invalid");
  await assert.rejects(prepareReleaseAssets(dir, version), /integrity/);
  await rm(file);
  await assert.rejects(prepareReleaseAssets(dir, version), /missing/);
});

test("macOS installer matrix keeps independent native Apple Silicon and Intel jobs", async () => {
  const workflow = parse(
    await readFile(new URL("../../.github/workflows/release-desktop.yml", import.meta.url), "utf8"),
  );
  const mac = workflow.jobs.build.strategy.matrix.include.filter((entry) => entry.os === "mac");
  assert.deepEqual(
    mac.map((entry) => [entry.arch, entry.runner]),
    [
      ["arm64", "macos-26"],
      ["x64", "macos-15-intel"],
    ],
  );
});
