// 独立 Chromium 验收。仅注入合成快照与语言环境，渲染生产组件和 Tailwind 样式。
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
const dir = process.env.ZKALI_TEST_SCREENSHOTS;
if (dir) await mkdir(dir, { recursive: true });
const base = resolve("packages/ui/src");
const cssCompiler = await compile(await readFile(join(base, "styles.css"), "utf8"), {
  base,
  onDependency: () => {},
});
const css = cssCompiler.build(
  new Scanner({ sources: [{ base, pattern: "**/*.{tsx,ts}", negated: false }] }).scan(),
);
const js = await build({
  bundle: true,
  write: false,
  jsx: "automatic",
  tsconfig: "packages/ui/tsconfig.json",
  define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  plugins: [
    {
      name: "preview-context",
      setup(b) {
        b.onResolve({ filter: /zkali-dsh\/index\.js$/ }, () => ({
          path: resolve(base, "v4/telemetry/zkali-dsh/dshFormatters.ts"),
        }));
        b.onResolve({ filter: /(IntlProvider|UsageStatsErrorNotice)\.js$/ }, (args) => ({
          path: args.path,
          namespace: "test",
        }));
        b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          contents:
            "export const useZCodeIntl=()=>window.testIntl;export const UsageStatsErrorNotice=()=>null;",
        }));
      },
    },
  ],
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: [
      'import {createRoot} from "react-dom/client";import {LOCALE_MESSAGES} from "@/i18n/localeMessages.js";',
      'import {ObsidianPrismDashboard} from "@/settings/usage-stats/prism/ObsidianPrismDashboard.js";',
      "const lang=document.documentElement.lang;",
      'window.testIntl={locale:lang,intl:{locale:lang,formatMessage:({id},values)=>Object.entries(values||{}).reduce((s,[k,v])=>s.replace("{"+k+"}",String(v)),LOCALE_MESSAGES[lang][id]??id)}};',
      'const root=createRoot(document.querySelector("main"));',
      "window.render=(snapshot,range,loading=false)=>root.render(<ObsidianPrismDashboard range={range} snapshot={snapshot} lifetimeSnapshot={window.all} loading={loading} error={null} onRangeChange={value=>{window.range=value;window.demo?.(value)}} onRefresh={()=>{window.refreshed=true;window.demo?.(window.range)}} />);",
    ].join("\n"),
  },
});
function data(range) {
  const dates = Array.from({ length: range === "7d" ? 7 : range === "30d" ? 30 : 76 }, (_, i) =>
    new Date(Date.UTC(2026, 11, 15 - i)).toISOString().slice(0, 10),
  ).reverse();
  const dailyTelemetry = dates.map((date, i) => {
    const totalTokens = [156400, 389710, 275620, 831500, 526200, 709100, 568210][i % 7];
    const inputTokens = Math.round(totalTokens * 0.8);
    const cacheReadTokens = Math.round(
      inputTokens * [0.54, 0.68, 0.57, 0.81, 0.76, 0.86, 0.82][i % 7],
    );
    return {
      date,
      inputTokens,
      outputTokens: totalTokens - inputTokens,
      totalTokens,
      cacheReadTokens,
      cacheCreationTokens: 0,
      reasoningTokens: 0,
      cacheHitRate: cacheReadTokens / inputTokens,
      turnCount: 11,
      toolCallCount: 31,
      avgTokensPerSecond: 62.3,
      avgTimeToFirstTokenMs: 834,
    };
  });
  const sum = (key) => dailyTelemetry.reduce((n, x) => n + x[key], 0);
  const summary = {
    totalTokens: sum("totalTokens"),
    inputTokens: sum("inputTokens"),
    outputTokens: sum("outputTokens"),
    reasoningTokens: 0,
    cacheReadTokens: sum("cacheReadTokens"),
    cacheCreationTokens: 0,
    cacheHitRate: sum("cacheReadTokens") / sum("inputTokens"),
    totalSessions: 18,
    totalTurns: sum("turnCount"),
    toolCallCount: sum("toolCallCount"),
    toolErrorRate: 2 / sum("toolCallCount"),
    modelErrorRate: 0,
    avgTimeToFirstTokenMs: 834,
    avgTokensPerSecond: 62.3,
    avgTurnDurationMs: 9100,
    activeDays: dates.length,
    currentStreakDays: 7,
    longestStreakDays: 7,
    peakDayTokens: 831500,
    longestSessionMs: 110000,
    favoriteModel: null,
  };
  const models = [
    "workbuddy-ai/deepseek-v4.1-flash",
    "gpt-5.4",
    "glm-5.3",
    "test-provider/very-long-custom-deployment-identifier-013847598432",
  ].map((modelId, i) => {
    const share = [0.51, 0.26, 0.16, 0.07][i],
      totalTokens = Math.round(summary.totalTokens * share),
      inputTokens = Math.round(totalTokens * 0.8),
      cacheReadTokens = Math.round(summary.cacheReadTokens * share);
    return {
      modelId,
      providerId: "demo",
      share,
      totalTokens,
      inputTokens,
      outputTokens: totalTokens - inputTokens,
      cacheReadTokens,
      cacheHitRate: cacheReadTokens / inputTokens,
      avgTimeToFirstTokenMs: 650 + 120 * i,
      avgTokensPerSecond: 69.5 - 6 * i,
      requestCount: 32 - i * 6,
    };
  });
  const tools = ["Read", "TodoRead", "AskUserQuestion", "inventory.stock_total"].map(
    (toolName, i) => ({
      toolName,
      callCount: [96, 52, 43, 26][i],
      errorCount: i === 0 ? 2 : 0,
      errorRate: i === 0 ? 2 / 96 : 0,
      avgDurationMs: 42 + 32 * i,
    }),
  );
  const hourlyActivity = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    totalTokens: Math.round(
      80000 * (0.1 + Math.pow(Math.sin((hour - 4) / 5), 4)) * (hour < 7 ? 0.2 : 1),
    ),
    requestCount: hour,
  }));
  const heatmap = {
    weeks: Array.from({ length: 52 }, (_, weekIndex) => ({
      weekIndex,
      days: Array.from({ length: 7 }, (_, d) => {
        const date = new Date(Date.UTC(2025, 11, 17 + weekIndex * 7 + d))
            .toISOString()
            .slice(0, 10),
          level = ((weekIndex * 3 + d * 7 + weekIndex * d) % 11) % 5;
        return { date, level, totalTokens: level * 1024, turnCount: level, toolCallCount: level };
      }),
    })),
    startDate: "2025-12-17",
    endDate: "2026-12-15",
    maxTokens: 4096,
  };
  return {
    range,
    summary,
    generatedAt: Date.UTC(2026, 11, 15, 6, 32),
    timeZone: "Asia/Shanghai",
    source: "agent-db",
    models,
    tools,
    hourlyActivity,
    heatmap,
    dailyTelemetry,
    dailyModelUsage: [],
  };
}
if (dir) {
  const preview =
    '<!doctype html><html lang="zh-CN" class="theme-zai-dark dark"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \u0027none\u0027; script-src \u0027unsafe-inline\u0027; style-src \u0027unsafe-inline\u0027; img-src data: blob:; font-src data:"><title>ZkaliCode · Token 数据大屏预览</title><style>' +
    css +
    'html,body {height:auto!important;overflow:auto!important;background:#090f17!important;color:#dae8fa} html.theme-zai-light,html.theme-zai-light body {background:#f5f7fb!important;color:#172030} main,nav{margin:auto;max-width:1200px;padding:clamp(8px,2vw,22px)}nav{padding-bottom:0;display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:14px}nav button{padding:5px 12px;border:1px solid currentColor;border-radius:8px;cursor:pointer}</style><body><nav><strong>ZkaliCode</strong><span>Token 数据大屏 · 演示数据</span><button style="margin-left:auto" id="mode">切换深浅色</button></nav><main></main><script>' +
    js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
    "\n;(" +
    function runDemo(make) {
      window.all = make("all");
      window.demo = (range) => window.render(make(range), range);
      window.range = "7d";
      window.demo(window.range);
      document.getElementById("mode").onclick = () => {
        const el = document.documentElement;
        el.className = el.classList.contains("dark")
          ? "theme-zai-light light"
          : "theme-zai-dark dark";
      };
    }.toString() +
    ")(" +
    data.toString() +
    ");</script></body></html>";
  await writeFile(join(dir, "Token-dashboard.html"), preview);
}
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: "chrome" },
);
try {
  if (dir) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 920 } });
    const { pathToFileURL } = await import("node:url");
    await page.goto(pathToFileURL(join(dir, "Token-dashboard.html")).href);
    await page.locator('[data-range="30d"]').click();
    await page.locator('[data-range="30d"][aria-pressed="true"]').waitFor();
    await page.locator("#mode").click();
    await page.locator("html.theme-zai-light").waitFor();
    await page.close();
    console.log("PASS offline preview");
  }
  for (const [lang, width, theme] of [
    ["zh-CN", 1280, "dark"],
    ["en-US", 820, "light"],
    ["zh-CN", 360, "dark"],
    ["ja-JP", 400, "light"],
    ["ko-KR", 1024, "dark"],
    ["ru-RU", 640, "light"],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height: 960 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setContent(
      '<!doctype html><html lang="' +
        lang +
        '" class="theme-zai-' +
        theme +
        " " +
        theme +
        '"><body class="text-foreground bg-background"><main style="padding:clamp(8px,2vw,28px);margin:auto;max-width:1200px"></main></body></html>',
    );
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: js.outputFiles[0].text });
    await page.evaluate(
      ([snapshot, all]) => {
        window.all = all;
        window.render(snapshot, "7d");
      },
      [data("7d"), data("all")],
    );
    const card = page.getByTestId("zkalicode-token-dashboard");
    await card.waitFor();
    const check = async () => {
      assert.deepEqual(errors, []);
      assert.doesNotMatch(await card.innerText(), /NaN|Infinity|undefined|settings\.usage\.cards/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.deepEqual(
        await card.evaluate((e) =>
          [...e.querySelectorAll("section,article,button")]
            .filter(
              (n) =>
                n.scrollWidth - n.clientWidth > 2 && getComputedStyle(n).overflowX === "visible",
            )
            .map((n) => n.tagName + " " + n.innerText.slice(0, 25)),
        ),
        [],
      );
    };
    await check();
    if (dir)
      await card.screenshot({
        path: join(dir, "dashboard-" + lang + "-" + theme + "-" + width + ".png"),
        animations: "disabled",
      });
    await page.locator('[data-metric="cache"]').click();
    const cursor = page.getByTestId("usage-day-selector");
    await cursor.focus();
    const before = await cursor.inputValue();
    await page.keyboard.press("ArrowLeft");
    assert.notEqual(before, await cursor.inputValue());
    await page.getByTestId("usage-refresh").click();
    assert(await page.evaluate(() => window.refreshed));
    await page.locator('[data-range="30d"]').click();
    assert.equal(await page.evaluate(() => window.range), "30d");
    await page.evaluate((snapshot) => window.render(snapshot, "30d", true), data("7d"));
    await page.waitForFunction(() => document.querySelector("[data-testid=usage-export]").disabled);
    await page.evaluate((snapshot) => window.render(snapshot, "30d"), data("30d"));
    const download = page.waitForEvent("download");
    await page.getByTestId("usage-export").click();
    const file = await download;
    assert.equal(JSON.parse(await readFile(await file.path(), "utf8")).snapshot.range, "30d");
    await check();
    await page.evaluate(() => window.render(null, "7d"));
    await page.getByTestId("usage-empty").waitFor();
    await check();
    console.log("PASS", lang, width, theme);
    await page.close();
  }
} finally {
  await browser.close();
}
