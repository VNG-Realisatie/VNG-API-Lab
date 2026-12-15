#!/usr/bin/env node
// Versiebewaker: dwingt de twee huisregels van het lab af.
//
//   1. Een benoemde versie (vX.Y.Z) is onveranderlijk. Wijzigingen gaan naar `next`.
//   2. Een geimporteerd register (zgw-, open*-, haalcentraal-) wordt niet bewerkt.
//      Een nieuwe versie van de bron is een nieuw bestand.
//   3. Wie `next` wijzigt, schrijft in CHANGELOG.md (zelfde map) onder
//      "Nog niet uitgebracht" wat er verandert. Zo ziet een lezer wat er in de
//      werkversie anders is dan in de laatste benoemde versie.
//
// Twee soorten controles:
//   - statisch (altijd): een benoemde versie verwijst nooit naar een `next`-bestand,
//     en `info.version` klopt met de bestandsnaam;
//   - diff (met --base <ref>): een PR mag beschermde bestanden toevoegen, maar niet
//     wijzigen, hernoemen of verwijderen.
//
// Gebruik:
//   node scripts/check-versions.mjs                     alleen statisch
//   node scripts/check-versions.mjs --base origin/main  statisch + diff tegen main
//
// Bewust afwijken (bijvoorbeeld een kapotte import vervangen) kan met
// ALLOW_PROTECTED_CHANGES=1. In CI zet het label `versie-uitzondering` die variabele.
// Een wijziging aan next zonder changelogregel (een typfout, opmaak) kan met
// ALLOW_NO_CHANGELOG=1; in CI zet het label `geen-changelog` die variabele.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const yaml = require("js-yaml");
const fg = require("fast-glob");
const versies = require("./lib/versies.cjs");

const ROOTS = ["apis", "schemas", "patterns"];
const VERSIONED = /^v?(\d+\.\d+\.\d+)\.(ya?ml|json|xmi)$/;
const IMPORT_PREFIXES = ["zgw-", "haalcentraal-", "openvtb-", "openobject-", "openproduct-", "openklant-", "openplan-"];

// Lab-eigen bestanden die (nog) in een importmap staan. Deze mogen wel bewerkt worden.
// Niet uitbreiden: nieuwe lab-eigen bestanden horen niet in een importmap.
const LAB_OWNED_IN_IMPORT_DIR = new Set([
  "apis/rest/openplan-plannen/next.yaml",
  "apis/rest/openklant-klantinteracties/mijnoverheid-demo.yaml",
]);

// Benoemde versies waarvan `info.version` historisch afwijkt van de bestandsnaam.
// Ze zijn onveranderlijk, dus de afwijking blijft staan. Niet uitbreiden.
const LEGACY_VERSION_MISMATCH = new Set([
  "apis/rest/agenda/v0.1.0.yaml", // 0.1.0-concept
  "apis/rest/resources/v0.0.1.yaml", // 1.0.0
  "apis/rest/taken/v0.0.1.yaml", // 0.1.0
]);

export function isImport(file) {
  const parts = file.split("/");
  return parts[0] === "apis" && IMPORT_PREFIXES.some((p) => (parts[2] || "").startsWith(p));
}

export function isNamedVersion(file) {
  return VERSIONED.test(path.basename(file));
}

export function isProtected(file) {
  if (!ROOTS.includes(file.split("/")[0])) return false;
  if (LAB_OWNED_IN_IMPORT_DIR.has(file)) return false;
  return isNamedVersion(file) || isImport(file);
}

function collectRefs(node, out = []) {
  if (Array.isArray(node)) node.forEach((n) => collectRefs(n, out));
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") out.push(v);
      else collectRefs(v, out);
    }
  }
  return out;
}

function load(file) {
  const text = fs.readFileSync(file, "utf8");
  return file.endsWith(".json") ? JSON.parse(text) : yaml.load(text);
}

function staticChecks() {
  const errors = [];
  const files = fg.sync(ROOTS.map((r) => `${r}/**/*.{yaml,yml,json}`)).sort();
  for (const file of files) {
    if (!isNamedVersion(file)) continue;
    let doc;
    try {
      doc = load(file);
    } catch (e) {
      errors.push(`${file}: niet te lezen (${e.message})`);
      continue;
    }
    for (const ref of collectRefs(doc)) {
      const target = ref.split("#")[0];
      if (/(^|\/)next\.(ya?ml|json)$/.test(target)) {
        errors.push(`${file}: benoemde versie verwijst naar een next-bestand (${ref}). Zet de verwijzing vast op een benoemde versie.`);
      }
    }
    const declared = doc?.info?.version;
    if (declared !== undefined && !LEGACY_VERSION_MISMATCH.has(file)) {
      const fromName = path.basename(file).match(VERSIONED)[1];
      if (String(declared).replace(/^v/, "") !== fromName) {
        errors.push(`${file}: info.version is "${declared}", de bestandsnaam zegt ${fromName}.`);
      }
    }
  }
  errors.push(...nextChecks(files));
  return errors;
}

// Elke map met een next (behalve imports) heeft een changelog, en next noemt
// als versie "next" of de versie die het gaat worden.
function nextChecks(files) {
  const errors = [];
  for (const file of files) {
    if (!versies.NEXT.test(path.basename(file)) || isProtected(file)) continue;
    const dir = path.dirname(file);
    const changelog = path.join(dir, versies.CHANGELOG);
    if (!fs.existsSync(changelog)) {
      errors.push(`${dir}: heeft een next maar geen ${versies.CHANGELOG}. Maak er een met een sectie "## ${versies.ONGEPUBLICEERD}".`);
    } else if (versies.unreleased(fs.readFileSync(changelog, "utf8")) === null) {
      errors.push(`${changelog}: de sectie "## ${versies.ONGEPUBLICEERD}" ontbreekt.`);
    }
    let declared;
    try {
      declared = load(file)?.info?.version;
    } catch {
      continue; // leesfouten meldt check-refs
    }
    if (declared === undefined || String(declared) === "next") continue;
    const planned = versies.parseSemver(declared);
    const latest = versies.namedVersions(dir).pop();
    if (!planned) {
      errors.push(`${file}: info.version is "${declared}". Gebruik "next", of de versie die dit wordt (X.Y.Z).`);
    } else if (latest && versies.cmp(planned, latest.v) <= 0) {
      errors.push(`${file}: info.version "${declared}" is niet hoger dan de laatste benoemde versie (${latest.file}). Gebruik "next" of een hoger nummer.`);
    }
  }
  return errors;
}

function gitShow(base, file) {
  try {
    return execFileSync("git", ["show", `${base}:${file}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
}

// Een gewijzigde next vraagt om een gewijzigde "Nog niet uitgebracht".
function changelogChecks(base) {
  let out;
  try {
    const mergeBase = execFileSync("git", ["merge-base", base, "HEAD"], { encoding: "utf8" }).trim();
    out = execFileSync("git", ["diff", "--name-status", `${mergeBase}`, "HEAD", "--", ...ROOTS], { encoding: "utf8" });
    base = mergeBase;
  } catch (e) {
    return [`git diff tegen ${base} mislukt: ${e.message.split("\n")[0]}`];
  }
  const errors = [];
  for (const line of out.split("\n").filter(Boolean)) {
    const [status, file] = line.split("\t");
    if (!["A", "M"].includes(status[0]) || !versies.NEXT.test(path.basename(file)) || isProtected(file)) continue;
    const changelog = path.join(path.dirname(file), versies.CHANGELOG);
    if (!fs.existsSync(changelog)) continue; // statische check meldt dit al
    const before = gitShow(base, changelog);
    const now = versies.unreleased(fs.readFileSync(changelog, "utf8"));
    if (before !== null && versies.unreleased(before) === now) {
      errors.push(`${file}: gewijzigd, maar ${changelog} zegt er niets over. Schrijf onder "## ${versies.ONGEPUBLICEERD}" in een regel wat er verandert.`);
    }
  }
  return errors;
}

function diffChecks(base) {
  const errors = [];
  let out;
  try {
    out = execFileSync("git", ["diff", "--name-status", "-M", `${base}...HEAD`, "--", ...ROOTS], { encoding: "utf8" });
  } catch (e) {
    return [`git diff tegen ${base} mislukt: ${e.message.split("\n")[0]}`];
  }
  for (const line of out.split("\n").filter(Boolean)) {
    const [status, ...paths] = line.split("\t");
    const kind = status[0];
    if (kind === "A") continue;
    // Bij een rename telt het oude pad: dat bestand verdwijnt.
    const file = paths[0];
    if (!isProtected(file)) continue;
    const what = { M: "gewijzigd", D: "verwijderd", R: "hernoemd", T: "van type veranderd" }[kind] || `status ${status}`;
    const why = isImport(file)
      ? "een geimporteerd register wordt niet bewerkt; voeg de nieuwe bronversie toe als nieuw bestand"
      : "een benoemde versie is onveranderlijk; maak de wijziging in next";
    errors.push(`${file}: ${what}, maar ${why}.`);
  }
  return errors;
}

function main() {
  const args = process.argv.slice(2);
  const baseIdx = args.indexOf("--base");
  const base = baseIdx >= 0 ? args[baseIdx + 1] : null;

  const errors = staticChecks();
  let diffErrors = [];
  if (base) {
    diffErrors = diffChecks(base);
    if (diffErrors.length && process.env.ALLOW_PROTECTED_CHANGES === "1") {
      console.warn("Uitzondering actief (ALLOW_PROTECTED_CHANGES=1). Deze wijzigingen aan beschermde bestanden worden toegestaan:");
      diffErrors.forEach((e) => console.warn(`  - ${e}`));
      diffErrors = [];
    }
    let clErrors = changelogChecks(base);
    if (clErrors.length && process.env.ALLOW_NO_CHANGELOG === "1") {
      console.warn("Uitzondering actief (ALLOW_NO_CHANGELOG=1). Wijzigingen aan next zonder changelogregel:");
      clErrors.forEach((e) => console.warn(`  - ${e}`));
      clErrors = [];
    }
    diffErrors.push(...clErrors);
  }

  const all = [...errors, ...diffErrors];
  if (all.length) {
    console.error(`Versiebewaker: ${all.length} probleem(en)\n`);
    all.forEach((e) => console.error(`  - ${e}`));
    console.error("\nZie AGENTS.md, sectie 'Huisregels'.");
    process.exit(1);
  }
  console.log(`Versiebewaker: in orde${base ? ` (diff tegen ${base})` : ""}.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
