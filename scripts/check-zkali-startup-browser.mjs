// Keep application JS paused until the actual pre-React shell has painted.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { build } from "esbuild";
import { zkaliStartupPlugin } from "./zkali-startup.mjs";

const dir = process.env.ZKALI_TEST_SCREENSHOTS;
if (dir) await mkdir(dir, { recursive: true });
const startup = zkaliStartupPlugin(resolve("packages/ui/src/zkali-brand"));
const templates = {};
for (const [kind, path] of Object.entries({
  desktop: "packages/desktop/src/renderer",
  web: "packages/web",
})) {
  const source = await readFile(join(path, "index.html"), "utf8");
  templates[kind] = startup
    .transformIndexHtml(source)
    .replace(/<script type="module" src="[^"]+"><\/script>/, "");
  assert.doesNotMatch(templates[kind], /256 218|M134\.4 0\.130|startup-logo-pop/);
  if (dir) await writeFile(join(dir, kind + ".html"), templates[kind]);
}

const js = await build({
  bundle: true,
  write: false,
  jsx: "automatic",
  tsconfig: "packages/ui/tsconfig.json",
  define: { "process.env.NODE_ENV": '"production"' },
  stdin: {
    resolveDir: resolve("packages/ui/src"),
    loader: "tsx",
    contents: `
      import { createRoot } from "react-dom/client";
      import { flushSync } from "react-dom";
      import { RootStartupLoading } from "./root/RootStartupLoading";
      const root = createRoot(document.getElementById("root"));
      window.renderPhase = (phase) => flushSync(() => root.render(
        phase === "ready" ? <button>Workspace</button> :
        <RootStartupLoading label="Loading" busy={phase !== "error"} silent={phase === "waiting"}>
          {phase === "waiting" ? null : <button>{phase}</button>}
        </RootStartupLoading>
      ));
    `,
  },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("https://startup.test/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: templates[new URL(route.request().url()).pathname.slice(1)],
    }),
  );
  await page.addInitScript(() =>
    localStorage.setItem(
      "zcode-theme",
      new URL(location.href).searchParams.get("theme") || "zai-dark",
    ),
  );
  const overlay = page.locator("#loading");
  const signal = () =>
    page.evaluate(() => window.dispatchEvent(new Event("zcode-react-startup-ready")));
  const render = (phase) => page.evaluate((value) => window.renderPhase(value), phase);
  const mark = (selector) =>
    page
      .locator(selector + " .zkali-launch svg path")
      .first()
      .getAttribute("d");
  for (const kind of ["desktop", "web"]) {
    for (const theme of ["zai-dark", "zai-light"]) {
      const selector = kind === "desktop" ? "#loading" : ".zcode-boot-loading";
      await page.goto("https://startup.test/" + kind + "?theme=" + theme);
      const shell = page.locator(selector);
      const path = await mark(selector);
      assert.ok(path.startsWith("M16.75"));
      assert.equal(
        await page.evaluate(() => document.documentElement.classList.contains("dark")),
        theme === "zai-dark",
      );
      assert.ok(
        await shell.evaluate((el) =>
          el.getAnimations({ subtree: true }).some((a) => a.animationName === "zkali-ink"),
        ),
      );
      if (dir) {
        await shell.evaluate((el) =>
          el.getAnimations({ subtree: true }).forEach((a) => {
            a.pause();
            a.currentTime = 340;
          }),
        );
        await page.screenshot({ path: join(dir, kind + "-" + theme + ".png") });
      }
      await page.addScriptTag({ content: js.outputFiles[0].text });
      await render("waiting");
      assert.equal(await mark("#root"), path);
      if (kind === "desktop") {
        await signal();
        assert.equal(await overlay.count(), 1);
        await render(theme === "zai-dark" ? "error" : "migration");
        await overlay.waitFor({ state: "detached", timeout: 1500 });
        if (theme === "zai-dark")
          assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
        await page.getByRole("button").click({ timeout: 1500 });
      }
      await render("ready");
      assert.equal(await page.locator(".zkali-launch").count(), 0);
      console.log("PASS", kind, theme, "first paint and React handoff");
    }
  }
  await page.goto("https://startup.test/desktop?windowKind=update-status");
  assert.equal(await overlay.count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.goto("https://startup.test/desktop?theme=system");
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  assert.equal(
    await page.evaluate(() => document.documentElement.classList.contains("dark")),
    false,
  );
  await page.addScriptTag({ content: js.outputFiles[0].text });
  await render("ready");
  await signal();
  assert.equal(await overlay.count(), 0);
  await page.goto("https://startup.test/desktop");
  await page.waitForTimeout(3150);
  assert.equal(await overlay.isVisible(), true);
  await page.addScriptTag({ content: js.outputFiles[0].text });
  await render("ready");
  await overlay.waitFor({ state: "detached", timeout: 1500 });
  assert.deepEqual(errors, []);
  console.log(
    "PASS update window, reduced motion, system theme, slow first commit and missed event",
  );
} finally {
  await browser.close();
}
