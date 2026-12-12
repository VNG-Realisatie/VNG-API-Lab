#!/usr/bin/env node
// Controleert interne links in alle Markdown-bestanden: relatieve paden, de
// portaallinks /?doc=... en /?file=..., en links naar gebundelde specs
// (/?url=/docs/bundled/apis_rest_<api>_<versie>.yaml), die stil verouderen
// wanneer een spec een nieuwe versie krijgt.
//
// Gebruik: node scripts/check-links.mjs

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const fg = require("fast-glob");

const files = fg.sync(["**/*.md"], { ignore: ["**/node_modules/**", "dist/**", "docs/respec/**", "docs/bundled/**", ".lint-tmp/**"] }).sort();
const bundled = new Set(fg.sync("apis/**/*.{yaml,yml}").map((f) => f.replace(/\//g, "_")));
const errors = [];
let checked = 0;

for (const file of files) {
  // Codeblokken overslaan: daar staan voorbeelden, geen links.
  const text = fs.readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const match of text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const url = match[1].split("#")[0];
    if (!url || /^(https?:|mailto:|tel:)/.test(url)) continue;
    checked++;
    const bundledMatch = url.match(/^\/?\?url=\/docs\/bundled\/(.+)$/);
    if (bundledMatch) {
      if (!bundled.has(bundledMatch[1])) errors.push(`${file}: link naar gebundelde spec die niet (meer) bestaat: ${match[1]}`);
      continue;
    }
    const portal = url.match(/^\/?\?(?:doc|file)=(.+)$/);
    const target = portal ? portal[1] : url.startsWith("/") ? url.slice(1) : path.normalize(path.join(path.dirname(file), url));
    if (!fs.existsSync(decodeURIComponent(target))) errors.push(`${file}: kapotte link ${match[1]}`);
  }
}

if (errors.length) {
  console.error(`Linkcheck: ${errors.length} kapotte link(s)\n`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log(`Linkcheck: ${checked} interne links in ${files.length} bestanden kloppen.`);
