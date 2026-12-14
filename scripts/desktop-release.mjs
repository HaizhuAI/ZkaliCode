import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

// 桌面安装器取根 package.json 的版本。曾出现标签升级而安装器和更新清单仍为 4.0.0。
export function desktopTag(version, ref, requestedTag) {
  const tag = "v" + version;
  if (
    (ref.startsWith("refs/tags/") && ref !== "refs/tags/" + tag) ||
    (requestedTag && requestedTag !== tag)
  ) {
    throw new Error(`Expected desktop tag ${tag}, got ref ${ref} and input ${requestedTag ?? ""}`);
  }
  return tag;
}

export function verifyTagCommit(commit, ref, remoteTags) {
  const rows = remoteTags.trim().split("\n");
  const tag = rows.find((line) => line.endsWith("^{}")) ?? rows[0];
  if (!tag && ref.startsWith("refs/heads/")) return;
  if (tag.split("\t")[0] !== commit) {
    throw new Error(`Release tag does not point to commit ${commit}`);
  }
}

export async function prepareReleaseAssets(dir, version) {
  const { parse, stringify } = await import("yaml");
  const names = new Set(await readdir(dir));
  async function readManifest(name, platform) {
    const manifest = parse(await readFile(join(dir, name), "utf8"));
    if (manifest.version !== version) throw new Error(`Unexpected version in ${name}`);
    if (
      !manifest.files.some((file) => file.url === manifest.path && file.sha512 === manifest.sha512)
    ) {
      throw new Error(`Invalid legacy path or hash in ${name}`);
    }
    for (const file of manifest.files) {
      if (!file.url.startsWith(`ZkaliCode-${version}-${platform}`) || !names.has(file.url)) {
        throw new Error(`Unexpected or missing asset in ${name}: ${file.url}`);
      }
      const hash = createHash("sha512");
      const stream = createReadStream(join(dir, file.url));
      for await (const chunk of stream) hash.update(chunk);
      if (stream.bytesRead !== file.size || hash.digest("base64") !== file.sha512) {
        throw new Error(`Asset integrity check failed: ${file.url}`);
      }
    }
    return manifest;
  }
  await readManifest("latest.yml", "win-");
  await readManifest("latest-linux.yml", "linux-");
  // 两个 runner 产生同名清单，直接合并构件会随机覆盖其中一个架构。
  const intel = await readManifest("latest-mac-x64.yml", "mac-x64.");
  const apple = await readManifest("latest-mac-arm64.yml", "mac-arm64.");
  if (intel.minimumSystemVersion !== apple.minimumSystemVersion) {
    throw new Error("Conflicting macOS minimumSystemVersion");
  }
  if (![intel, apple].every((mac) => mac.files.some((file) => file.url.endsWith(".zip")))) {
    throw new Error("Missing macOS update archive");
  }
  const merged = { ...intel, files: [...intel.files, ...apple.files] };
  await writeFile(join(dir, "latest-mac.yml"), stringify(merged, { lineWidth: 0 }));
  await unlink(join(dir, "latest-mac-x64.yml"));
  await unlink(join(dir, "latest-mac-arm64.yml"));
}

if (import.meta.main) {
  const { version } = JSON.parse(await readFile("package.json", "utf8"));
  const { GITHUB_REF: ref, GITHUB_SHA: commit, RELEASE_TAG: input } = process.env;
  const tag = desktopTag(version, ref, input);
  const dir = process.argv[2];
  if (dir) {
    const tagRef = "refs/tags/" + tag;
    const { stdout } = await promisify(execFile)("git", [
      "ls-remote",
      "--tags",
      "origin",
      tagRef,
      tagRef + "^{}",
    ]);
    verifyTagCommit(commit, ref, stdout);
    await prepareReleaseAssets(dir, version);
  }
  process.stdout.write(tag + "\n");
}
