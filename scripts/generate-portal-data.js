const fs = require("fs");
const path = require("path");
const fg = require("fast-glob");
const yaml = require("js-yaml");
const crypto = require("crypto");
const versies = require("./lib/versies.cjs");

// Recursively resolve all $ref in a parsed object, relative to baseDir
function resolveRefs(obj, baseDir, visited = new Set()) {
  if (obj === null || typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => resolveRefs(item, baseDir, visited));
  }

  if (obj["$ref"] && typeof obj["$ref"] === "string" && !obj["$ref"].startsWith("#")) {
    const [refFilePath, fragment] = obj["$ref"].split("#");
    const absoluteFilePath = path.resolve(baseDir, refFilePath);
    const fullRefPath = fragment ? `${absoluteFilePath}#${fragment}` : absoluteFilePath;

    if (visited.has(fullRefPath)) {
      console.warn(`⚠️ Circulaire $ref gedetecteerd: ${fullRefPath}`);
      return { description: `(circulaire ref: ${obj["$ref"]})` };
    }
    const nextVisited = new Set(visited);
    nextVisited.add(fullRefPath);

    try {
      const content = fs.readFileSync(absoluteFilePath, "utf8");
      const refDir = path.dirname(absoluteFilePath);
      let parsed;
      if (absoluteFilePath.endsWith(".json")) {
        parsed = JSON.parse(content);
      } else {
        parsed = yaml.load(content);
      }
      delete parsed["$schema"];

      let target = parsed;
      if (fragment) {
        const parts = fragment.split("/").filter((p) => p && p !== "#");
        for (const part of parts) {
          if (target && typeof target === "object" && part in target) {
            target = target[part];
          } else {
            console.error(`❌ Kon fragment "${fragment}" niet vinden in ${absoluteFilePath}`);
            return obj;
          }
        }
      }

      return resolveRefs(target, refDir, nextVisited);
    } catch (e) {
      console.error(`❌ Kon $ref "${obj["$ref"]}" niet resolven vanuit ${baseDir}: ${e.message}`);
      return obj;
    }
  }

  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    result[key] = resolveRefs(value, baseDir, visited);
  }
  return result;
}

// Compute hash of file content
function computeHash(content) {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex").substring(0, 16);
}

// Load cache from file if it exists
function loadCache(cachePath) {
  if (fs.existsSync(cachePath)) {
    try {
      return JSON.parse(fs.readFileSync(cachePath, "utf8"));
    } catch (e) {
      return {};
    }
  }
  return {};
}

// Save cache to file
function saveCache(cachePath, cache) {
  fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2));
}

// Check if content hash matches cache
function isCacheValid(filePath, content, cache) {
  if (!cache[filePath]) return false;
  const currentHash = computeHash(content);
  return cache[filePath].hash === currentHash;
}

// Update cache with new hash
function updateCache(filePath, content, cache) {
  cache[filePath] = {
    hash: computeHash(content),
    timestamp: new Date().toISOString(),
  };
}

function stripMarkdown(text) {
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`>#-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractIntroDescription(content) {
  const withoutTitle = content.replace(/^#\s+.+$/m, "").trim();
  const beforeNextHeading = withoutTitle.split(/\n##\s+/)[0] || "";
  const paragraphs = beforeNextHeading
    .split(/\n\s*\n/)
    .map(stripMarkdown)
    .filter(Boolean);
  return paragraphs[0] || "";
}

// Versie-informatie voor de portal: changelog, en bij `next` wat er anders is
// dan de laatste benoemde versie. Zo hoeft een lezer niet te raden of `next`
// sinds vorige week veranderd is.
function loadDoc(file) {
  const text = fs.readFileSync(file, "utf8");
  return file.endsWith(".json") ? JSON.parse(text) : yaml.load(text);
}

function addVersieInfo(group, dir, fileOf, cache) {
  let changed = false;
  const changelogPath = path.join(dir, versies.CHANGELOG);
  let changelogText = null;
  if (fs.existsSync(changelogPath)) {
    changelogText = fs.readFileSync(changelogPath, "utf8");
    group.changelog = changelogPath.replace(/\\/g, "/");
    if (!isCacheValid(changelogPath, changelogText, cache)) {
      changed = true;
      updateCache(changelogPath, changelogText, cache);
    }
  }

  const named = versies.namedVersions(dir);
  const latest = named[named.length - 1];
  const latestEntry = latest && group.versions.find((v) => path.basename(fileOf(v)) === latest.file);

  for (const entry of group.versions) {
    const file = fileOf(entry);
    const base = path.basename(file);
    if (latest && base === latest.file) entry.nieuwste = true;
    if (!versies.NEXT.test(base)) continue;

    let gepland = null;
    let verschil = null;
    try {
      const nextDoc = loadDoc(file);
      const declared = nextDoc?.info?.version;
      if (declared && versies.parseSemver(declared)) gepland = String(declared).replace(/^v/, "");
      if (latest) {
        const oud = resolveRefs(loadDoc(path.join(dir, latest.file)), path.resolve(dir));
        const nieuw = resolveRefs(nextDoc, path.resolve(dir));
        verschil = versies.summarizeDiff(oud, nieuw);
      }
    } catch (e) {
      console.warn(`⚠️ Kon verschil voor ${file} niet bepalen: ${e.message}`);
    }

    entry.label = gepland ? `next (wordt ${gepland})` : "next (werkversie)";
    entry.werkversie = {
      basis: latest ? `v${latest.version}` : null,
      basisWaarde: latestEntry ? latestEntry.url || latestEntry.path : null,
      gepland,
      ongepubliceerd: changelogText ? versies.unreleased(changelogText) : null,
      verschil,
    };
  }
  return changed;
}

async function generatePortalData() {
  console.log("🔍 Bezig met het scannen van de repository voor API data...");

  const cachePath = path.join(__dirname, "../docs/.portal-cache.json");
  const cache = loadCache(cachePath);
  const bundledDir = path.join(__dirname, "../docs/bundled");

  // Optional: per-API documentation links (e.g. Service beschrijving)
  // Format: { "apis/rest/taken": [{ "title": "Service beschrijving", "doc": "services/mijntaken.md" }] }
  const apiDocsConfigPath = path.join(__dirname, "../docs/api-docs.json");
  let apiDocsConfig = {};
  if (fs.existsSync(apiDocsConfigPath)) {
    try {
      apiDocsConfig = JSON.parse(fs.readFileSync(apiDocsConfigPath, "utf8")) || {};
    } catch (e) {
      console.warn(`⚠️ Kon docs/api-docs.json niet parsen: ${e.message}`);
      apiDocsConfig = {};
    }
  }

  if (!fs.existsSync(bundledDir)) {
    fs.mkdirSync(bundledDir, { recursive: true });
  }

  const data = {
    apis: [],
    schemas: [],
    patterns: [],
    services: [],
  };

  let hasChanges = false;

  // 1. Scan APIs (flat file structure: apis/rest/demo/v1.0.0.yaml)
  const apiFiles = await fg("apis/**/*.{yaml,yml}");
  const apiGroups = {};

  for (const file of apiFiles) {
    try {
      const content = fs.readFileSync(file, "utf8");

      if (!isCacheValid(file, content, cache)) {
        console.log(`📝 Gewijzigd: ${file}`);
        hasChanges = true;

        const spec = yaml.load(content);
        const apiDir = path.dirname(file);
        const version = path.basename(file, path.extname(file));
        const title = spec.info?.title || path.basename(apiDir);

        const baseDir = path.resolve(path.dirname(file));
        const bundled = resolveRefs(spec, baseDir);
        const bundledName = file.replace(/\//g, "_");
        const bundledPath = path.join(bundledDir, bundledName);
        fs.writeFileSync(bundledPath, yaml.dump(bundled, { lineWidth: -1 }));
        console.log(`📦 Gebundeld: ${file} → docs/bundled/${bundledName}`);

        if (!apiGroups[apiDir]) {
          apiGroups[apiDir] = { title, versions: [] };
        }
        apiGroups[apiDir].versions.push({
          version,
          url: "/docs/bundled/" + bundledName,
          sourceUrl: "/" + file,
        });

        updateCache(file, content, cache);
      } else {
        console.log(`✅ Ongewijzigd: ${file}`);
        // Still add to groups from existing bundled file
        const spec = yaml.load(content);
        const apiDir = path.dirname(file);
        const version = path.basename(file, path.extname(file));
        const title = spec.info?.title || path.basename(apiDir);

        if (!apiGroups[apiDir]) {
          apiGroups[apiDir] = { title, versions: [] };
        }
        const bundledName = file.replace(/\//g, "_");
        apiGroups[apiDir].versions.push({
          version,
          url: "/docs/bundled/" + bundledName,
          sourceUrl: "/" + file,
        });
      }
    } catch (e) {
      console.error(`❌ Fout bij verwerken API ${file}: ${e.message}`);
    }
  }

  // Sort and finalize API groups
  for (const [apiDir, group] of Object.entries(apiGroups)) {
    group.versions.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));

    // Attach per-API docs links (optional)
    // Key uses repo-relative paths without leading slash for simplicity.
    const apiDirKey = apiDir.replace(/\\/g, "/");
    const docsLinks = apiDocsConfig[apiDirKey];
    if (Array.isArray(docsLinks) && docsLinks.length > 0) {
      group.docs = docsLinks
        .filter((d) => d && typeof d === "object" && typeof d.title === "string" && typeof d.doc === "string")
        .map((d) => ({ title: d.title, doc: d.doc }));
    }

    if (addVersieInfo(group, apiDir, (v) => v.sourceUrl.replace(/^\//, ""), cache)) hasChanges = true;
    data.apis.push(group);
  }

  // 2. Scan Schemas (versioned: schemas/adres/v0.0.1.json)
  const schemaFiles = await fg("schemas/**/*.json");
  const schemaGroups = {};

  for (const file of schemaFiles) {
    try {
      const content = fs.readFileSync(file, "utf8");

      if (!isCacheValid(file, content, cache)) {
        console.log(`📝 Gewijzigd: ${file}`);
        hasChanges = true;
        updateCache(file, content, cache);
      } else {
        console.log(`✅ Ongewijzigd: ${file}`);
      }

      const schema = JSON.parse(content);
      const schemaDir = path.dirname(file);
      const schemaName = schema.title || path.basename(schemaDir);
      const schemaDescription = schema.description || "";
      const version = path.basename(file, ".json");

      if (!schemaGroups[schemaDir]) {
        schemaGroups[schemaDir] = {
          name: schemaName,
          description: schemaDescription,
          versions: [],
        };
      }
      schemaGroups[schemaDir].versions.push({ version, path: file });
    } catch (e) {
      console.error(`❌ Fout bij verwerken Schema ${file}: ${e.message}`);
    }
  }

  for (const [schemaDir, group] of Object.entries(schemaGroups)) {
    group.versions.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));
    if (addVersieInfo(group, schemaDir, (v) => v.path, cache)) hasChanges = true;
    data.schemas.push(group);
  }

  // 3. Scan Patterns (versioned: patterns/pagination/0.0.1.yaml)
  const patternFiles = await fg("patterns/**/*.yaml");
  const patternGroups = {};

  for (const file of patternFiles) {
    try {
      const content = fs.readFileSync(file, "utf8");

      if (!isCacheValid(file, content, cache)) {
        console.log(`📝 Gewijzigd: ${file}`);
        hasChanges = true;
        updateCache(file, content, cache);
      } else {
        console.log(`✅ Ongewijzigd: ${file}`);
      }

      const pattern = yaml.load(content) || {};
      const patternDir = path.dirname(file);
      const patternName = pattern.title || path.basename(patternDir);
      const patternDescription = pattern.description || "";
      const version = path.basename(file, path.extname(file));

      if (!patternGroups[patternDir]) {
        patternGroups[patternDir] = {
          name: patternName,
          description: patternDescription,
          versions: [],
        };
      }
      patternGroups[patternDir].versions.push({ version, path: file });
    } catch (e) {
      console.error(`❌ Fout bij verwerken Pattern ${file}: ${e.message}`);
    }
  }

  for (const [patternDir, group] of Object.entries(patternGroups)) {
    group.versions.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));
    if (addVersieInfo(group, patternDir, (v) => v.path, cache)) hasChanges = true;
    data.patterns.push(group);
  }

  // 4. Scan servicebeschrijvingen (Service beschrijving docs in services/)
  // Elke service is doorklikbaar in de MijnOverheid-demo (vervangt de oude Figma-prototypes).
  const DEMO_ROUTES = {
    mijntaken: "/mijnoverheid/#/taken",
    mijnzaken: "/mijnoverheid/#/zaken",
    mijnproducten: "/mijnoverheid/#/producten",
    mijnagenda: "/mijnoverheid/#/agenda",
    mijngesprekken: "/mijnoverheid/#/berichten",
  };
  const serviceFiles = await fg("services/*.md");
  for (const file of serviceFiles) {
    try {
      const content = fs.readFileSync(file, "utf8");
      if (!isCacheValid(file, content, cache)) {
        console.log(`📝 Gewijzigd: ${file}`);
        hasChanges = true;
        updateCache(file, content, cache);
      } else {
        console.log(`✅ Ongewijzigd: ${file}`);
      }
      const headingMatch = content.match(/^#\s+(.+)$/m);
      let title = headingMatch ? headingMatch[1].trim() : path.basename(file, ".md");
      title = title.replace(/^(Service\s?beschrijving|Definition of Done)\s*[—–-]\s*/i, "").trim();
      const entry = { title, doc: file };
      const description = extractIntroDescription(content);
      if (description) entry.description = description;
      const demoPath = DEMO_ROUTES[path.basename(file, ".md")];
      if (demoPath) entry.demoPath = demoPath;
      data.services.push(entry);
    } catch (e) {
      console.error(`❌ Fout bij verwerken servicebeschrijving ${file}: ${e.message}`);
    }
  }

  // Sorteer data voor stabiele output
  data.apis.sort((a, b) => a.title.localeCompare(b.title));
  data.schemas.sort((a, b) => a.name.localeCompare(b.name));
  data.patterns.sort((a, b) => a.name.localeCompare(b.name));
  data.services.sort((a, b) => a.title.localeCompare(b.title));

  // Only write portal-data.json if something changed
  if (hasChanges || !fs.existsSync(path.join(__dirname, "../docs/portal-data.json"))) {
    fs.writeFileSync(
      path.join(__dirname, "../docs/portal-data.json"),
      JSON.stringify(data, null, 2),
    );
    console.log("✅ Portaal data succesvol gegenereerd in docs/portal-data.json");
  } else {
    console.log("ℹ️ Geen wijzigingen, portal-data.json niet bijgewerkt");
  }

  // Always save cache at the end
  saveCache(cachePath, cache);
  console.log("💾 Cache bijgewerkt");
}

generatePortalData().catch((err) => {
  console.error("❌ Kritieke fout bij genereren portaal data:", err);
  process.exit(1);
});
