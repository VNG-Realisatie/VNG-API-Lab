#!/usr/bin/env node
// Brengt `next` uit als benoemde versie.
//
//   node scripts/release.mjs apis/rest/gesprekken 0.4.0
//   node scripts/release.mjs apis/rest/gesprekken          (versie uit info.version van next)
//   node scripts/release.mjs patterns/webhook 0.1.0 --dry-run
//
// Wat het doet:
//   1. kopieert <map>/next.(yaml|json) naar <map>/v<versie>.(yaml|json);
//   2. zet bij een API `info.version` op het versienummer;
//   3. zet elke $ref naar een next-bestand vast op een benoemde versie. Dat kan
//      alleen als de laatste benoemde versie van dat bestand gelijk is aan zijn
//      next. Zo niet, dan stopt het script en zegt het wat eerst uitgebracht
//      moet worden (een benoemde versie mag nooit naar next verwijzen);
//   4. maakt in CHANGELOG.md van "Nog niet uitgebracht" de kop van de nieuwe
//      versie. Staat daar niets, dan stopt het script: een release zonder
//      beschrijving helpt niemand;
//   5. laat next staan: daar gaat de ontwikkeling verder. Noemde next de
//      geplande versie in info.version, dan wordt dat weer "next".
//
// Een benoemde versie is daarna onveranderlijk (scripts/check-versions.mjs).

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const versies = require("./lib/versies.cjs");

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const dryRun = process.argv.includes("--dry-run");
const [dirArg, versionArg] = args;

function fail(msg) {
  console.error(`release: ${msg}`);
  process.exit(1);
}

if (!dirArg || (versionArg && !/^\d+\.\d+\.\d+$/.test(versionArg))) {
  fail("gebruik: node scripts/release.mjs <map> [X.Y.Z] [--dry-run]   bijv. apis/rest/gesprekken 0.4.0");
}

const dir = path.normalize(dirArg).replace(/\/$/, "");
const VERSIONED = /^v?(\d+)\.(\d+)\.(\d+)\.(ya?ml|json)$/;
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const parse = (v) => v.split(".").map(Number);

function namedVersions(d) {
  return fs
    .readdirSync(d)
    .map((f) => ({ f, m: f.match(VERSIONED) }))
    .filter((x) => x.m)
    .map((x) => ({ file: x.f, v: [Number(x.m[1]), Number(x.m[2]), Number(x.m[3])] }))
    .sort((a, b) => cmp(a.v, b.v));
}

if (!fs.existsSync(dir)) fail(`map ${dir} bestaat niet`);
const nextName = ["next.yaml", "next.yml", "next.json"].find((n) => fs.existsSync(path.join(dir, n)));
if (!nextName) fail(`${dir} heeft geen next-bestand`);
const ext = path.extname(nextName);
const source = path.join(dir, nextName);

// Zonder versienummer: neem de geplande versie uit info.version van next.
const plannedMatch = fs.readFileSync(source, "utf8").match(/^info:\n(?:[ \t]+.*\n|\n)*?[ \t]+version:[ \t]*["']?(\d+\.\d+\.\d+)["']?[ \t]*$/m);
const version = versionArg || plannedMatch?.[1];
if (!version) fail(`geef een versienummer: ${source} noemt geen geplande versie in info.version`);
if (versionArg && plannedMatch && plannedMatch[1] !== versionArg) {
  fail(`${source} zegt dat dit ${plannedMatch[1]} wordt, je vraagt ${versionArg}. Pas info.version in next aan of laat het nummer weg.`);
}

// Changelog: er moet iets te melden zijn.
const changelogPath = path.join(dir, versies.CHANGELOG);
if (!fs.existsSync(changelogPath)) fail(`${changelogPath} ontbreekt`);
const changelogText = fs.readFileSync(changelogPath, "utf8");
if (!versies.hasUnreleasedEntries(changelogText)) {
  fail(`${changelogPath} heeft onder "## ${versies.ONGEPUBLICEERD}" geen regels. Schrijf eerst op wat deze versie verandert.`);
}
const targetName = `v${version}${ext}`;
const target = path.join(dir, targetName);

const existing = namedVersions(dir);
if (fs.existsSync(target)) fail(`${target} bestaat al. Een benoemde versie is onveranderlijk; kies een hoger nummer.`);
const latest = existing[existing.length - 1];
if (latest && cmp(parse(version), latest.v) <= 0) fail(`${version} is niet hoger dan de laatste versie (${latest.file})`);

let text = fs.readFileSync(source, "utf8");

// $refs naar next-bestanden vastzetten.
const blockers = [];
const pinned = [];
const refTargets = new Set([...text.matchAll(/\$ref["']?\s*:\s*["']?([^"'#\s]+)/g)].map((m) => m[1]));
for (const ref of refTargets) {
  if (!/(^|\/)next\.(ya?ml|json)$/.test(ref)) continue;
  const refFile = path.normalize(path.join(dir, ref));
  let replacement;
  if (refFile === source) {
    replacement = ref.replace(/next\.(ya?ml|json)$/, targetName);
  } else {
    const refDir = path.dirname(refFile);
    const refLatest = namedVersions(refDir).pop();
    const same = refLatest && fs.readFileSync(path.join(refDir, refLatest.file), "utf8") === fs.readFileSync(refFile, "utf8");
    if (!same) {
      blockers.push(`${refDir}${refLatest ? ` (next wijkt af van ${refLatest.file})` : " (nog geen benoemde versie)"}`);
      continue;
    }
    replacement = ref.replace(/next\.(ya?ml|json)$/, refLatest.file);
  }
  text = text.split(ref).join(replacement);
  pinned.push(`${ref} -> ${replacement}`);
}
if (blockers.length) {
  console.error(`release: ${source} verwijst naar next-bestanden die zelf nog niet zijn uitgebracht.\nBreng eerst uit:\n`);
  [...new Set(blockers)].forEach((b) => console.error(`  - ${b}`));
  console.error(`\nBijvoorbeeld: node scripts/release.mjs ${[...new Set(blockers)][0].split(" ")[0]} <X.Y.Z>`);
  process.exit(1);
}

// info.version bij een OpenAPI-document.
let versionSet = false;
if (ext !== ".json" && /^(openapi|asyncapi):/m.test(text)) {
  text = text.replace(/^(info:\n(?:[ \t]+.*\n|\n)*?[ \t]+version:[ \t]*).*$/m, (_, head) => {
    versionSet = true;
    return `${head}"${version}"`;
  });
  if (!versionSet) fail(`kon info.version niet vinden in ${source}`);
}

const today = new Date().toISOString().slice(0, 10);
const newChangelog = versies.releaseChangelog(changelogText, version, today);

console.log(`${dryRun ? "[dry-run] " : ""}${source} -> ${target}`);
if (versionSet) console.log(`  info.version: "${version}"`);
pinned.forEach((p) => console.log(`  vastgezet: ${p}`));
console.log(`  ${changelogPath}: "${versies.ONGEPUBLICEERD}" wordt "## ${version} (${today})"`);
if (plannedMatch) console.log(`  ${source}: info.version terug naar "next"`);
if (!dryRun) {
  fs.writeFileSync(target, text);
  fs.writeFileSync(changelogPath, newChangelog);
  if (plannedMatch) {
    const nextText = fs.readFileSync(source, "utf8").replace(
      /^(info:\n(?:[ \t]+.*\n|\n)*?[ \t]+version:[ \t]*).*$/m,
      (_, head) => `${head}next`,
    );
    fs.writeFileSync(source, nextText);
  }
  console.log(`\nKlaar. Controleer met: pnpm check && pnpm lint`);
  console.log(`Vermeld de release in de PR-beschrijving; ${source} blijft staan voor verdere ontwikkeling.`);
}
