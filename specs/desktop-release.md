# Desktop release identity

The root `package.json` owns the desktop product version. The root npm lock records
the same version. An unchanged protocol keeps the prior minimum compatible version
of 4.0.0. The existing desktop build metadata feeds About and electron-builder.

```text
root version → check tag and manual input → build platform artifacts
             → validate update manifests and commit → checksum → publish
```

- A tag ref and a nonempty manual release tag must each equal `v<version>`.
  An omitted manual tag derives from the root version. A manual build with
  publishing disabled must never upload to a Release, even on a tag ref.
- A pre-existing tag must resolve to the commit being published. Rebuilding the
  same commit may replace its assets. A tag push cannot recreate a deleted tag.
- Staging preserves both macOS manifests until the publication job. The merged
  `latest-mac.yml` lists both architectures, preserving each file's hash, size
  and URL, with the Intel archive as the legacy path. Both builds must report
  the same minimum system version.
- Reject stale versions, unavailable files or missing architecture archives
  before generating checksums. Verify the contract with
  `node --test scripts/test/desktop-release.test.mjs`.

- Build Apple Silicon packages on the GitHub-hosted macOS 26 ARM runner. The macOS 15 Intel job remains separate. Both jobs must finish before the release is published.
