#!/usr/bin/env node
// Renders the brand SVGs in web/public/brand and web/app/icon.svg to the PNG and ICO files browsers and
// submission forms need. Uses the locally installed Google Chrome in headless mode; no npm dependencies.
//
// Usage: node scripts/render-brand.mjs

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(root, "web");
const brand = join(web, "public/brand");

/** Renders an SVG file to a PNG of exactly width x height with a transparent background. */
function render(svgPath, outPath, width, height) {
  const work = mkdtempSync(join(tmpdir(), "tripwire-brand-"));
  try {
    const svg = readFileSync(svgPath, "utf8");
    // Geist Mono is loaded so the wordmark renders in the site's typeface rather than a system fallback.
    const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@500&display=block">
<style>html,body{margin:0;padding:0;background:transparent}svg{display:block;width:${width}px;height:${height}px}</style>
</head><body>${svg}</body></html>`;
    const page = join(work, "page.html");
    writeFileSync(page, html);
    execFileSync(
      CHROME,
      [
        "--headless=new",
        `--user-data-dir=${join(work, "profile")}`,
        "--no-first-run",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        "--default-background-color=00000000",
        "--virtual-time-budget=4000",
        `--window-size=${width},${height}`,
        `--screenshot=${outPath}`,
        `file://${page}`,
      ],
      { stdio: "ignore", timeout: 60_000 },
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`wrote ${outPath.replace(`${root}/`, "")} (${width}x${height})`);
}

/** Packs PNG images into one .ico (ICO entries may hold PNG data directly). */
function packIco(pngs, outPath) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, data } of pngs) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2); // palette colours
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  writeFileSync(outPath, Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]));
  console.log(`wrote ${outPath.replace(`${root}/`, "")} (${pngs.map((p) => p.size).join(", ")})`);
}

const icon = join(web, "app/icon.svg");

// Browser and device icons, picked up by Next.js from the app directory.
render(icon, join(web, "app/apple-icon.png"), 180, 180);
const icoSizes = [16, 32, 48];
const icoPngs = icoSizes.map((size) => {
  const out = join(tmpdir(), `tripwire-icon-${size}.png`);
  render(icon, out, size, size);
  const data = readFileSync(out);
  rmSync(out);
  return { size, data };
});
packIco(icoPngs, join(web, "app/favicon.ico"));

// Brand files for the README, DoraHacks and social posts.
render(icon, join(brand, "tripwire-icon-512.png"), 512, 512);
render(join(brand, "tripwire-logo-dark.svg"), join(brand, "tripwire-logo-dark.png"), 1056, 288);
render(join(brand, "tripwire-logo-light.svg"), join(brand, "tripwire-logo-light.png"), 1056, 288);
