#!/usr/bin/env node
// Valideert elk JSON Schema in schemas/ tegen het metaschema (draft 2020-12) en
// controleert dat `examples` bij een (sub)schema ook echt aan dat schema voldoen.
// `next` is blokkerend; een benoemde versie is onveranderlijk en dus informatief.
//
// Gebruik: node scripts/check-schemas.mjs

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Ajv2020 = require("ajv/dist/2020");
const addFormats = require("ajv-formats");
const fg = require("fast-glob");

const files = fg.sync("schemas/**/*.json").sort();
const blocking = [];
const informational = [];

function* subschemasWithExamples(node, pointer = "") {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) yield* subschemasWithExamples(node[i], `${pointer}/${i}`);
    return;
  }
  if (Array.isArray(node.examples) && (node.type || node.$ref || node.properties || node.allOf || node.oneOf || node.anyOf)) {
    yield { pointer, examples: node.examples };
  }
  for (const [k, v] of Object.entries(node)) {
    if (k === "examples" || k === "example" || k === "default" || k === "const" || k === "enum") continue;
    yield* subschemasWithExamples(v, `${pointer}/${k}`);
  }
}

for (const file of files) {
  const isNext = path.basename(file) === "next.json";
  const report = (msg) => (isNext ? blocking : informational).push(`${file}: ${msg}`);
  let schema;
  try {
    schema = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    report(`geen geldige JSON (${e.message})`);
    continue;
  }
  if (isNext && schema.$schema !== "https://json-schema.org/draft/2020-12/schema") {
    report(`$schema ontbreekt of is niet draft 2020-12`);
  }
  // Verse Ajv per bestand: schema's hebben geen $id en mogen dezelfde $defs-namen gebruiken.
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: true });
  addFormats(ajv);
  const id = "file:///" + file;
  try {
    if (!ajv.validateSchema(schema)) {
      report(`voldoet niet aan het metaschema: ${ajv.errorsText(ajv.errors)}`);
      continue;
    }
    ajv.addSchema(schema, id);
  } catch (e) {
    report(`niet te compileren: ${e.message}`);
    continue;
  }
  for (const { pointer, examples } of subschemasWithExamples(schema)) {
    let validate;
    try {
      validate = ajv.getSchema(`${id}#${pointer}`);
    } catch (e) {
      report(`#${pointer}: niet te compileren: ${e.message}`);
      continue;
    }
    if (!validate) continue;
    examples.forEach((example, i) => {
      if (!validate(example)) report(`#${pointer}/examples/${i} voldoet niet aan het eigen schema: ${ajv.errorsText(validate.errors)}`);
    });
  }
}

if (informational.length) {
  console.log(`Schema's, benoemde versies (informatief, ${informational.length}):`);
  informational.forEach((e) => console.log(`  - ${e}`));
  console.log("");
}
if (blocking.length) {
  console.error(`Schema's: ${blocking.length} probleem(en) in next\n`);
  blocking.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log(`Schema's: ${files.length} bestanden gecontroleerd, next is in orde.`);
