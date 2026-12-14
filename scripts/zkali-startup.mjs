import { readFileSync } from "node:fs";
import { join } from "node:path";

// Emit a complete first frame in both Vite dev and packaged HTML, even offline.
// The browser acceptance check compares this path to the rendered React logo.
const path =
  "M16.75 48.89 L7 32 L19.5 10.35 L44.5 10.35 L19.5 53.65 L44.5 53.65 L57 32 L47.25 15.11";
const mark = `<div class="zkali-launch" aria-hidden="true">
  <svg width="80" height="80" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="4.6" stroke-miterlimit="3">
    <path id="zkali-pen" pathLength="100" d="${path}" />
    <use href="#zkali-pen" />
  </svg>
</div>`;
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#171a1c"/>
  <path d="${path}" fill="none" stroke="white" stroke-width="4.6"/>
</svg>`;

export function zkaliStartupPlugin(brandDirectory) {
  return {
    name: "zkali:startup",
    transformIndexHtml(html) {
      if (!html.includes("<!--zkali-launch-->")) return html;
      const css = readFileSync(join(brandDirectory, "startup.css"), "utf8");
      return html
        .replace("<!--zkali-styles-->", `<style>${css}</style>`)
        .replace("<!--zkali-launch-->", mark)
        .replace(
          "<!--zkali-favicon-->",
          `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(icon)}" />`,
        );
    },
  };
}
