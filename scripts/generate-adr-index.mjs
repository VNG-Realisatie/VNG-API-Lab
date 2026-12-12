#!/usr/bin/env node
// Genereert architecture/adr/INDEX.md: het overzicht van ADR's en patronen.
//
// De index stond eerst als handgeschreven tabel in README.md. Elke PR met een
// nieuwe ADR of een nieuw patroon voegde daar een regel aan toe, en dat gaf bij
// bijna elke merge een conflict. Nu staat de informatie bij de bron:
//   - een ADR heeft in zijn kop `- **Status:** …` en `- **Bouwblok:** …`;
//   - een patroon zonder ADR heeft `patterns/<naam>/herkomst.md`.
// INDEX.md staat niet in git en wordt bij `pnpm prep-docs` opnieuw gemaakt.
//
// Het script faalt bij een dubbel ADR-nummer en bij een patroon dat in geen
// enkele ADR voorkomt en ook geen herkomst.md heeft.
//
// Gebruik: node scripts/generate-adr-index.mjs [--check]   (--check schrijft niets)

import fs from "node:fs";
import path from "node:path";

const ADR_DIR = "architecture/adr";
const errors = [];

function headerField(text, name) {
  const m = text.match(new RegExp(`^- \\*\\*${name}:\\*\\*\\s*(.+)$`, "m"));
  return m ? m[1].trim() : null;
}

// Herschrijf relatieve links in `text` van map `from` naar map `to`.
function relink(text, from, to) {
  return text.replace(/\]\(([^)\s]+)\)/g, (whole, url) => {
    if (/^(https?:|mailto:|#|\/)/.test(url)) return whole;
    const [file, hash] = url.split("#");
    const rel = path.relative(to, path.normalize(path.join(from, file))) || ".";
    return `](${rel.startsWith(".") ? rel : "./" + rel}${hash ? "#" + hash : ""})`;
  });
}

const cell = (s) => s.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ").trim();

// 1. ADR's
const adrs = [];
const seen = new Map();
for (const name of fs.readdirSync(ADR_DIR).sort()) {
  const m = name.match(/^(\d{4})-.+\.md$/);
  if (!m) continue;
  const text = fs.readFileSync(path.join(ADR_DIR, name), "utf8");
  const title = (text.match(/^#\s+(?:ADR-\d{4}:\s*)?(.+)$/m) || [])[1];
  const status = headerField(text, "Status");
  const bouwblok = headerField(text, "Bouwblok");
  if (seen.has(m[1])) errors.push(`ADR-nummer ${m[1]} komt twee keer voor: ${seen.get(m[1])} en ${name}. Geef de nieuwste het volgende vrije nummer.`);
  seen.set(m[1], name);
  if (!title) errors.push(`${name}: geen titel (# ADR-NNNN: …)`);
  if (!status) errors.push(`${name}: geen regel '- **Status:** …' in de kop`);
  if (!bouwblok) errors.push(`${name}: geen regel '- **Bouwblok:** …' in de kop (gebruik — als er geen bouwblok uit volgt)`);
  adrs.push({ nr: m[1], name, title, status, bouwblok, text });
}

// 2. Patronen
const patterns = fs
  .readdirSync("patterns", { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const withoutAdr = [];
for (const p of patterns) {
  const herkomstFile = path.join("patterns", p, "herkomst.md");
  const inAdr = adrs.some((a) => (a.bouwblok || "").includes(`patterns/${p}/`) || (a.bouwblok || "").includes(`patterns/${p}\``));
  if (fs.existsSync(herkomstFile)) {
    const body = fs.readFileSync(herkomstFile, "utf8").replace(/^#.*$/m, "").trim();
    const [herkomst, ...rest] = body.split(/\n\s*\n/);
    const letOp = rest.join(" ").replace(/^\*\*Let op:\*\*\s*/, "");
    const files = fs.readdirSync(path.join("patterns", p)).filter((f) => /\.ya?ml$/.test(f));
    const latest = files.includes("next.yaml") ? "next.yaml" : files.sort().pop();
    withoutAdr.push({ p, latest, herkomst: relink(herkomst, path.join("patterns", p), ADR_DIR), letOp: relink(letOp, path.join("patterns", p), ADR_DIR) });
  } else if (!inAdr) {
    errors.push(`patterns/${p}: komt in geen enkele ADR voor (regel '- **Bouwblok:**') en heeft geen herkomst.md. Voeg een van beide toe.`);
  }
}

if (errors.length) {
  console.error(`ADR-index: ${errors.length} probleem(en)\n`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

const out = [
  "# Overzicht van ADR's en patronen",
  "",
  "> Gegenereerd door `scripts/generate-adr-index.mjs`. Niet met de hand bewerken en niet committen:",
  "> pas de kop van de ADR of `patterns/<naam>/herkomst.md` aan.",
  "",
  "## Van besluit naar bouwblok",
  "",
  "| ADR | Beslissing | Status | Bouwblok |",
  "| --- | --- | --- | --- |",
  ...adrs.map((a) => `| [${a.nr}](./${a.name}) | ${cell(a.title)} | ${cell(a.status)} | ${cell(a.bouwblok)} |`),
  "",
  "## Patronen zonder ADR",
  "",
  "Er ligt geen architectuurbesluit aan ten grondslag; de herkomst staat in `herkomst.md` bij het patroon.",
  "",
  "| Patroon | Herkomst | Let op |",
  "| --- | --- | --- |",
  ...withoutAdr.map((w) => `| [\`patterns/${w.p}\`](../../patterns/${w.p}/${w.latest}) | ${cell(w.herkomst)} | ${cell(w.letOp) || "—"} |`),
  "",
].join("\n");

if (process.argv.includes("--check")) {
  console.log(`ADR-index: ${adrs.length} ADR's en ${patterns.length} patronen in orde.`);
} else {
  fs.writeFileSync(path.join(ADR_DIR, "INDEX.md"), out);
  console.log(`ADR-index: ${ADR_DIR}/INDEX.md geschreven (${adrs.length} ADR's, ${withoutAdr.length} patronen zonder ADR).`);
}
