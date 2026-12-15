#!/usr/bin/env node
// Controleert dat elke $ref in apis/, patterns/, schemas/ en aansluitprofielen/
// uitkomt: het bestand bestaat en de JSON-pointer wijst iets aan.
// Externe (http) verwijzingen worden niet opgehaald, alleen geteld.
//
// Gebruik: node scripts/check-refs.mjs

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const yaml = require("js-yaml");
const fg = require("fast-glob");

const cache = new Map();
function load(file) {
  if (!cache.has(file)) {
    const text = fs.readFileSync(file, "utf8");
    cache.set(file, file.endsWith(".json") ? JSON.parse(text) : yaml.load(text));
  }
  return cache.get(file);
}

function resolvePointer(doc, pointer) {
  if (!pointer || pointer === "#") return doc;
  let node = doc;
  for (const raw of pointer.replace(/^#\/?/, "").split("/")) {
    const key = decodeURIComponent(raw).replace(/~1/g, "/").replace(/~0/g, "~");
    if (node === null || typeof node !== "object" || !(key in node)) return undefined;
    node = node[key];
  }
  return node;
}

function* refs(node, trail = "") {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) yield* refs(node[i], `${trail}/${i}`);
  } else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") yield { ref: v, at: trail };
      else yield* refs(v, `${trail}/${k}`);
    }
  }
}

const files = fg.sync(["apis/**/*.{yaml,yml}", "patterns/**/*.{yaml,yml}", "schemas/**/*.json", "aansluitprofielen/**/*.arazzo.yaml"]).sort();
const errors = [];
let checked = 0;
let external = 0;

for (const file of files) {
  let doc;
  try {
    doc = load(file);
  } catch (e) {
    errors.push(`${file}: niet te lezen (${e.message.split("\n")[0]})`);
    continue;
  }
  for (const { ref, at } of refs(doc)) {
    if (/^https?:/.test(ref)) {
      external++;
      continue;
    }
    // JSON Schema-anchors en $id-relatieve verwijzingen zonder pad laten we met rust.
    const [target, pointer = ""] = ref.split("#");
    const targetFile = target ? path.normalize(path.join(path.dirname(file), target)) : file;
    checked++;
    if (!fs.existsSync(targetFile)) {
      errors.push(`${file}${at}: $ref "${ref}" wijst naar een bestand dat niet bestaat (${targetFile})`);
      continue;
    }
    let targetDoc;
    try {
      targetDoc = load(targetFile);
    } catch (e) {
      errors.push(`${file}${at}: doelbestand ${targetFile} is niet te lezen`);
      continue;
    }
    if (pointer && !pointer.startsWith("/")) continue; // anchor, geen pointer
    if (resolvePointer(targetDoc, "#" + pointer) === undefined) {
      errors.push(`${file}${at}: $ref "${ref}" wijst naar een pad dat niet bestaat in ${targetFile}`);
    }
  }
}

if (errors.length) {
  console.error(`$ref-check: ${errors.length} kapotte verwijzing(en)\n`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log(`$ref-check: ${checked} verwijzingen in ${files.length} bestanden kloppen (${external} externe niet opgehaald).`);
