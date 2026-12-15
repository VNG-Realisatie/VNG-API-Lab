#!/usr/bin/env node
// Patronen zijn losse OpenAPI-fragmenten (parameters, schemas, responses, ...)
// zonder `openapi:`-kop. Spectral herkent ze daarom niet en slaat ze over.
// Dit script zet elk patroon in een minimale OpenAPI 3.1-wrapper en lint die,
// zodat ook patronen die (nog) door geen API worden gebruikt gecontroleerd zijn.
//
// De wrappers landen in .lint-tmp/<patroon>/<versie>.yaml: even diep als
// patterns/<patroon>/<versie>.yaml, zodat relatieve $refs naar ../../schemas
// blijven kloppen. Verwijzingen tussen patronen wijzen naar elkaars wrapper.
//
// Gebruik: node scripts/check-patterns.mjs [--keep]

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const yaml = require("js-yaml");
const fg = require("fast-glob");

const OUT = ".lint-tmp";
const COMPONENT_KEYS = ["schemas", "parameters", "responses", "headers", "requestBodies", "examples", "securitySchemes", "links", "callbacks", "pathItems"];
const META_KEYS = ["title", "description", "components", "paths", "webhooks"];

function rewriteRefs(node, file) {
  if (Array.isArray(node)) return node.map((n) => rewriteRefs(n, file));
  if (node && typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") {
        const [target, pointer = ""] = v.split("#");
        const targetFile = target ? path.normalize(path.join(path.dirname(file), target)) : file;
        const first = pointer.split("/")[1];
        out[k] = targetFile.startsWith("patterns/") && COMPONENT_KEYS.includes(first) ? `${target}#/components${pointer}` : v;
      } else out[k] = rewriteRefs(v, file);
    }
    return out;
  }
  return node;
}

const files = fg.sync("patterns/**/*.{yaml,yml}").sort();
const problems = [];
fs.rmSync(OUT, { recursive: true, force: true });

for (const file of files) {
  const doc = yaml.load(fs.readFileSync(file, "utf8"));
  if (!doc || typeof doc !== "object") {
    problems.push(`${file}: leeg of geen object`);
    continue;
  }
  if (!doc.title || !doc.description) problems.push(`${file}: een patroon heeft een title en een description nodig`);
  const unknown = Object.keys(doc).filter((k) => !COMPONENT_KEYS.includes(k) && !META_KEYS.includes(k));
  if (unknown.length) problems.push(`${file}: onbekende sleutel(s) op het hoogste niveau: ${unknown.join(", ")}`);

  const components = { ...(doc.components || {}) };
  for (const key of COMPONENT_KEYS) if (doc[key]) components[key] = { ...(components[key] || {}), ...doc[key] };

  const wrapper = rewriteRefs(
    {
      openapi: "3.1.0",
      info: { title: String(doc.title || file), version: path.basename(file, path.extname(file)), description: String(doc.description || "") },
      paths: doc.paths || {},
      components,
    },
    file,
  );
  const target = path.join(OUT, path.relative("patterns", file));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, yaml.dump(wrapper, { lineWidth: -1, noRefs: true }));
}

if (problems.length) {
  console.error(`Patronen: ${problems.length} structuurprobleem(en)\n`);
  problems.forEach((p) => console.error(`  - ${p}`));
}

// `next` is streng: elke waarschuwing faalt. Benoemde versies zijn onveranderlijk,
// dus daar is de uitvoer alleen informatief: een fout los je op in `next`.
function lint(glob, failSeverity) {
  return spawnSync("node_modules/.bin/spectral", ["lint", "--ruleset", "spectral.patterns.yaml", `--fail-severity=${failSeverity}`, glob], { stdio: "inherit" }).status;
}
console.log("Patronen (next, blokkerend):");
const nextStatus = lint(`${OUT}/**/next.{yaml,yml}`, "warn");
console.log("\nPatronen (benoemde versies, informatief):");
lint(`${OUT}/**/!(next).{yaml,yml}`, "error");

if (!process.argv.includes("--keep")) fs.rmSync(OUT, { recursive: true, force: true });
process.exit(problems.length || nextStatus ? 1 : 0);
