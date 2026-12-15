#!/usr/bin/env node
// Self-host Google Fonts: download the woff2 files into client/public/fonts and
// write @font-face CSS that points at our own origin. Run manually when the
// font list changes — nothing fetches from Google at runtime.
//
//   node script/vendor-fonts.mjs
//
// Why: loading fonts.googleapis.com / fonts.gstatic.com sends every visitor's
// IP address to Google on page load (LG München I, 3 O 17493/20 — GDPR).
// Only latin + latin-ext subsets are kept to bound repo size.
// All families below are SIL Open Font License / Apache 2.0 — redistribution
// is permitted.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const KEEP_SUBSETS = new Set(["latin", "latin-ext"]);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC = path.join(ROOT, "client/public");

const BUNDLES = [
  {
    // Site chrome: landing, dashboard, auth. Linked from client/index.html.
    css: "fonts/site-fonts.css",
    url: "https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&family=Bebas+Neue&family=DM+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=optional",
  },
  {
    // Knowledge-base font library (editor picker + public KB viewer).
    css: "fonts/kb-fonts.css",
    url: "https://fonts.googleapis.com/css2?family=Architects+Daughter&family=Fira+Code:wght@300..700&family=Geist+Mono:wght@100..900&family=Geist:wght@100..900&family=IBM+Plex+Mono:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;1,100;1,200;1,300;1,400;1,500;1,600;1,700&family=IBM+Plex+Sans:ital,wght@0,100..700;1,100..700&family=JetBrains+Mono:ital,wght@0,100..800;1,100..800&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,400..700;1,400..700&family=Merriweather:ital,opsz,wght@0,18..144,300..900;1,18..144,300..900&family=Montserrat:ital,wght@0,100..900;1,100..900&family=Open+Sans:ital,wght@0,300..800;1,300..800&family=Outfit:wght@100..900&family=Oxanium:wght@200..800&family=Playfair+Display:ital,wght@0,400..900;1,400..900&family=Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800&family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Roboto+Mono:ital,wght@0,100..700;1,100..700&family=Roboto:ital,wght@0,100..900;1,100..900&family=Source+Code+Pro:ital,wght@0,200..900;1,200..900&family=Source+Serif+4:ital,opsz,wght@0,8..60,200..900;1,8..60,200..900&family=Space+Grotesk:wght@300..700&family=Nunito:ital,wght@0,200..1000;1,200..1000&family=Raleway:ital,wght@0,100..900;1,100..900&family=Work+Sans:ital,wght@0,100..900;1,100..900&family=Manrope:wght@200..800&family=Sora:wght@100..800&family=Crimson+Text:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&family=Dancing+Script:wght@400..700&display=swap",
  },
];

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function vendor({ css, url }) {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  const text = await res.text();

  // Google emits `/* subset */ @font-face { ... }` pairs.
  const blocks = [...text.matchAll(/\/\*\s*([a-z-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)];
  const out = [`/* Self-hosted by script/vendor-fonts.mjs — do not edit by hand. */`];
  const seen = new Map();
  let files = 0;

  for (const [, subset, block] of blocks) {
    if (!KEEP_SUBSETS.has(subset)) continue;
    const family = /font-family:\s*'([^']+)'/.exec(block)[1];
    const style = /font-style:\s*(\w+)/.exec(block)[1];
    const weight = /font-weight:\s*([\d ]+)/.exec(block)[1].trim().replace(/\s+/g, "-");
    const remote = /url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/.exec(block)[1];

    let local = seen.get(remote);
    if (!local) {
      const rel = `fonts/${slug(family)}/${slug(family)}-${style}-${weight}-${subset}.woff2`;
      const buf = Buffer.from(await (await fetch(remote, { headers: { "user-agent": UA } })).arrayBuffer());
      await mkdir(path.dirname(path.join(PUBLIC, rel)), { recursive: true });
      await writeFile(path.join(PUBLIC, rel), buf);
      local = "/" + rel;
      seen.set(remote, local);
      files++;
    }
    out.push(`/* ${subset} */\n` + block.replace(remote, local));
  }

  await writeFile(path.join(PUBLIC, css), out.join("\n") + "\n");
  console.log(`${css}: ${files} font files`);
}

for (const b of BUNDLES) await vendor(b);
