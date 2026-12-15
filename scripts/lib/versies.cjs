// Gedeelde hulpfuncties voor versiebeheer: benoemde versies, changelogs en een
// leesbaar verschil tussen `next` en de laatste benoemde versie.
//
// Gebruikt door scripts/check-versions.mjs, scripts/release.mjs en
// scripts/generate-portal-data.js. CommonJS, zodat alle drie het kunnen laden.

const fs = require("fs");
const path = require("path");

const VERSIONED = /^v?(\d+)\.(\d+)\.(\d+)\.(ya?ml|json)$/;
const NEXT = /^next\.(ya?ml|json)$/;
const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)$/;

const CHANGELOG = "CHANGELOG.md";
const ONGEPUBLICEERD = "Nog niet uitgebracht";

function parseSemver(v) {
  const m = String(v).match(SEMVER);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function cmp(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/** Benoemde versies in een map, oplopend gesorteerd. */
function namedVersions(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .map((f) => ({ f, m: f.match(VERSIONED) }))
    .filter((x) => x.m)
    .map((x) => ({ file: x.f, version: `${x.m[1]}.${x.m[2]}.${x.m[3]}`, v: [Number(x.m[1]), Number(x.m[2]), Number(x.m[3])] }))
    .sort((a, b) => cmp(a.v, b.v));
}

function nextFile(dir) {
  if (!fs.existsSync(dir)) return null;
  return fs.readdirSync(dir).find((f) => NEXT.test(f)) || null;
}

// ---------------------------------------------------------------------------
// Changelog
//
// Vorm (Keep a Changelog, in het Nederlands):
//
//   # Wijzigingen: <naam>
//   <uitleg>
//   ## Nog niet uitgebracht
//   - wat er in next staat en nog in geen benoemde versie
//   ## 0.4.0 (2026-12-15)
//   - ...
// ---------------------------------------------------------------------------

function sectionBounds(text, heading) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  return { lines, start, end };
}

/** Inhoud van de sectie "Nog niet uitgebracht", zonder kop. null als de kop ontbreekt. */
function unreleased(text) {
  const b = sectionBounds(text, ONGEPUBLICEERD);
  if (!b) return null;
  return b.lines.slice(b.start + 1, b.end).join("\n").trim();
}

/** Heeft de sectie echte inhoud (niet leeg, niet alleen "Nog niets")? */
function hasUnreleasedEntries(text) {
  const body = unreleased(text);
  return !!body && /^\s*[-*]\s+\S/m.test(body);
}

/** Zet "Nog niet uitgebracht" om in een versiekop en begin een nieuwe, lege sectie. */
function releaseChangelog(text, version, date) {
  const b = sectionBounds(text, ONGEPUBLICEERD);
  if (!b) throw new Error(`geen sectie "## ${ONGEPUBLICEERD}"`);
  const body = b.lines.slice(b.start + 1, b.end).join("\n").trim();
  const out = [
    ...b.lines.slice(0, b.start),
    `## ${ONGEPUBLICEERD}`,
    "",
    "Nog niets.",
    "",
    `## ${version} (${date})`,
    "",
    body,
    "",
    ...b.lines.slice(b.end),
  ];
  return out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/\n*$/, "\n");
}

// ---------------------------------------------------------------------------
// Verschil tussen twee versies (op gebundelde documenten, $refs opgelost).
// Geen volledige diff: een samenvatting die een lezer in tien seconden snapt.
// ---------------------------------------------------------------------------

const METHODS = ["get", "put", "post", "delete", "patch", "head", "options", "trace"];

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function compareMaps(label, a = {}, b = {}) {
  a = a && typeof a === "object" ? a : {};
  b = b && typeof b === "object" ? b : {};
  const result = { label, toegevoegd: [], verwijderd: [], gewijzigd: [] };
  for (const k of Object.keys(b)) {
    if (!(k in a)) result.toegevoegd.push(k);
    else if (stable(a[k]) !== stable(b[k])) result.gewijzigd.push(k);
  }
  for (const k of Object.keys(a)) if (!(k in b)) result.verwijderd.push(k);
  return result;
}

function operations(doc) {
  const out = {};
  for (const [p, item] of Object.entries((doc && doc.paths) || {})) {
    for (const m of METHODS) if (item && item[m]) out[`${m.toUpperCase()} ${p}`] = item[m];
  }
  return out;
}

/**
 * Samenvatting van wat er tussen `oud` en `nieuw` veranderde. Werkt voor
 * OpenAPI-documenten, patronen (losse components) en JSON Schema's.
 */
function summarizeDiff(oud, nieuw) {
  const groups = [];
  if ((oud && oud.paths) || (nieuw && nieuw.paths)) groups.push(compareMaps("Endpoints", operations(oud), operations(nieuw)));
  const comp = (d, k) => (d && d.components && d.components[k]) || (d && d[k]);
  groups.push(compareMaps("Schema's", comp(oud, "schemas"), comp(nieuw, "schemas")));
  groups.push(compareMaps("Parameters", comp(oud, "parameters"), comp(nieuw, "parameters")));
  groups.push(compareMaps("Responses", comp(oud, "responses"), comp(nieuw, "responses")));
  groups.push(compareMaps("Webhooks", oud && oud.webhooks, nieuw && nieuw.webhooks));
  groups.push(compareMaps("Definities", (oud && (oud.$defs || oud.definitions)) || {}, (nieuw && (nieuw.$defs || nieuw.definitions)) || {}));
  groups.push(compareMaps("Velden", oud && oud.properties, nieuw && nieuw.properties));
  const nonEmpty = groups.filter((g) => g.toegevoegd.length || g.verwijderd.length || g.gewijzigd.length);
  const tekst = (d) => {
    if (!d) return null;
    if (d.info) {
      const { version, ...rest } = d.info;
      return rest;
    }
    return d.description;
  };
  const descriptionChanged = stable(tekst(oud)) !== stable(tekst(nieuw));
  return { groepen: nonEmpty, beschrijvingGewijzigd: descriptionChanged, identiek: stable(oud) === stable(nieuw) };
}

module.exports = {
  CHANGELOG,
  ONGEPUBLICEERD,
  VERSIONED,
  NEXT,
  parseSemver,
  cmp,
  namedVersions,
  nextFile,
  unreleased,
  hasUnreleasedEntries,
  releaseChangelog,
  summarizeDiff,
};
