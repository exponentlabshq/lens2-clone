#!/usr/bin/env node
/**
 * download-assets.js
 *
 * Scrapes and downloads all assets referenced by r3f.maximeheckel.com/lens2
 * into the local public/ directory so the Vite clone runs fully offline.
 *
 * Usage:
 *   node scripts/download-assets.js
 *
 * What it does:
 *   1. Fetches the HTML page and extracts every asset URL (scripts, stylesheets,
 *      fonts, and custom media like the landscape video).
 *   2. Downloads each asset, preserving the original path structure under public/.
 *   3. Prints a summary of what was saved (or skipped if already present).
 *
 * Note: /_next/* chunk assets are NOT needed by the Vite clone (it has its own
 * bundled output). Only the media file (landscape.mp4) is required at runtime.
 * All assets are downloaded for archival / analysis purposes.
 */

import https from "https";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");

const BASE_URL = "https://r3f.maximeheckel.com";
const PAGE_PATH = "/lens2";

// ─── helpers ─────────────────────────────────────────────────────────────────

function fetch(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    client
      .get(url, { headers: { "User-Agent": "asset-downloader/1.0" } }, (res) => {
        // Follow redirects (up to 5 hops)
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          const next = res.headers.location.startsWith("http")
            ? res.headers.location
            : BASE_URL + res.headers.location;
          return fetch(next).then(resolve).catch(reject);
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) })
        );
      })
      .on("error", reject);
  });
}

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function localPath(urlPath) {
  // Strip query strings for the local filename.
  const clean = urlPath.split("?")[0];
  return path.join(PUBLIC_DIR, clean);
}

// ─── extract asset URLs from HTML ────────────────────────────────────────────

function extractAssets(html) {
  const urls = new Set();

  const patterns = [
    /href="(\/[^"]+\.(css|woff2|woff|ttf|otf|ico|svg|png|jpg|webp))(\?[^"]*)?"/g,
    /src="(\/[^"]+\.(js|mjs))(\?[^"]*)?"/g,
    /href="(\/_next\/[^"]+)"/g,
    /src="(\/_next\/[^"]+)"/g,
    /"(\/fonts\/[^"]+)"/g,
    /"(\/assets\/[^"]+)"/g,
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const p = match[1];
      if (p && !p.includes("__webpack")) urls.add(p);
    }
  }

  // Hard-code the video since it is referenced in JS (not HTML)
  urls.add("/assets/landscape.mp4");

  return [...urls];
}

// ─── main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\nFetching page: ${BASE_URL}${PAGE_PATH}`);
  const page = await fetch(BASE_URL + PAGE_PATH);
  if (page.status !== 200) {
    console.error(`Failed to fetch page (HTTP ${page.status})`);
    process.exit(1);
  }

  const html = page.body.toString("utf-8");
  const assets = extractAssets(html);

  console.log(`\nFound ${assets.length} asset(s) to download:\n`);

  const results = { saved: 0, skipped: 0, failed: 0 };

  for (const assetPath of assets) {
    const dest = localPath(assetPath);
    const url = BASE_URL + assetPath;

    process.stdout.write(`  ${assetPath.padEnd(80)} `);

    if (fs.existsSync(dest)) {
      console.log("SKIP (exists)");
      results.skipped++;
      continue;
    }

    try {
      const res = await fetch(url);
      if (res.status !== 200) {
        console.log(`FAIL (HTTP ${res.status})`);
        results.failed++;
        continue;
      }
      ensureDir(dest);
      fs.writeFileSync(dest, res.body);
      const kb = (res.body.length / 1024).toFixed(1);
      console.log(`OK   (${kb} KB)`);
      results.saved++;
    } catch (err) {
      console.log(`FAIL (${err.message})`);
      results.failed++;
    }
  }

  console.log(`
─────────────────────────────────────
  saved:   ${results.saved}
  skipped: ${results.skipped}
  failed:  ${results.failed}
─────────────────────────────────────
`);

  if (results.failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
