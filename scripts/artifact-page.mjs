/**
 * Turns the relative-base build in `dist-artifact/` into one self-contained
 * page for a claude.ai artifact (`npm run build:artifact`). The artifact frame
 * only loads scripts from a few CDNs, so the app's CSS, JS and fonts are
 * inlined: fonts as data URIs (latin subsets, woff2 only – the names and cards
 * need nothing beyond Latin-1). The page skeleton (doctype, head, body) is
 * added by the artifact host, so the output has none.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = new URL("../dist-artifact/", import.meta.url).pathname;
const html = readFileSync(join(dir, "index.html"), "utf8");
const jsFile = html.match(/src="\.\/(assets\/index-[^"]+\.js)"/)?.[1];
const cssFile = html.match(/href="\.\/(assets\/index-[^"]+\.css)"/)?.[1];
if (!jsFile || !cssFile) throw new Error("index.html: app script or stylesheet not found");

let css = readFileSync(join(dir, cssFile), "utf8");
// Keep latin @font-face blocks only, and only their woff2 source, inlined.
css = css.replace(/@font-face\{[^}]*\}/g, (block) => {
  if (/(latin-ext|vietnamese|cyrillic|greek)/.test(block)) return "";
  return block
    .replace(/,\s*url\([^)]*\.woff\)\s*format\("woff"\)/g, "")
    .replace(/url\(([^)]*\.woff2)\)/g, (_, path) => {
      const file = path.replace(/^\.?\/?(assets\/)?/, "assets/");
      return `url(data:font/woff2;base64,${readFileSync(join(dir, file)).toString("base64")})`;
    });
});
if (/url\((?!data:)[^)]*\.woff2?\)/.test(css)) throw new Error("a font URL was left un-inlined");

const js = readFileSync(join(dir, jsFile), "utf8").replace(/<\/script/gi, "<\\/script");
const page = `<title>Padel Clash</title>
<meta name="description" content="Padel Clash – a padel deckbuilding roguelite. Playtest build.">
<style>${css}</style>
<div id="root"></div>
<script type="module">${js}</script>
`;
const out = join(dir, "padel-clash.html");
writeFileSync(out, page);
console.log(`${out} · ${(page.length / 1024).toFixed(0)} KiB`);
