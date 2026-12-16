import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => readFile(root + file, "utf8");
const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ["worksheet/app.ts"],
  write: false,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  charset: "utf8"
});
const js = outputFiles[0].text;
const css = [await read("tokens.css"), await read("worksheet/style.css")].join("\n");
const html = await read("worksheet/index.html");

// Next serves external assets. The offline version embeds exactly that code
// and those styles. It has no CDN or service-worker dependency.
const portable = html
  .replace('<link rel="stylesheet" href="style.css">', () => "<style>\n" + css + "</style>")
  .replace('<script type="module" src="app.js"></script>', () => "<script>\n" + js + "</script>")
  // A portable file may be hosted with any name, including a directory index.
  .replace('href="TriageLens-Retest.html"', 'href=""');
if (
  portable.includes('src="app.js"') ||
  portable.includes('href="style.css"') ||
  !portable.includes("<style>") ||
  !portable.includes("<script>") ||
  !portable.includes('href="" download="TriageLens-Retest.html"')
) {
  throw Error("Missing worksheet bundle markers.");
}
const dest = root + "public/retest/";
await mkdir(dest, { recursive: true });
for (const [name, data] of Object.entries({
  "index.html": html,
  "style.css": css,
  "app.js": js,
  "TriageLens-Retest.html": portable
}))
  await writeFile(dest + name, data);
console.log(createHash("sha256").update(portable).digest("hex") + "  TriageLens-Retest.html");
