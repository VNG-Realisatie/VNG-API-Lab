import yaml from "js-yaml";

// Hulpfuncties om JSON Schema / OpenAPI-schema's leesbaar te maken in het portaal:
// lokale $refs volgen, allOf samenvoegen, voorbeelden genereren en eventtypes
// (CloudEvents) uit een OpenAPI-document halen.

export function refName(ref) {
  if (typeof ref !== "string") return null;
  const last = decodeURIComponent(ref.split("/").pop()).replace(/~1/g, "/").replace(/~0/g, "~");
  // Externe refs zijn als "bestand#/pad/Naam" onder x-extern opgeslagen.
  return last.split("/").pop();
}

function escapePointer(segment) {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}

function joinPath(basePath, relative) {
  const url = new URL(relative, "http://x/" + basePath);
  return url.pathname.slice(1);
}

// Haalt externe $refs (andere bestanden in de repo) op en hangt ze onder
// `x-extern` in het document, zodat alle refs lokaal worden. Werkt ook voor
// refs binnen de opgehaalde bestanden, en loopt niet vast op kringen.
export async function resolveExternalRefs(doc, docPath, fetchText) {
  const root = structuredClone(doc);
  const store = {};
  const files = new Map();
  const queue = [];

  const loadFile = async (path) => {
    if (!files.has(path)) {
      files.set(
        path,
        fetchText("/" + path)
          .then((text) => (path.endsWith(".json") ? JSON.parse(text) : yaml.load(text)))
          .catch(() => null),
      );
    }
    return files.get(path);
  };

  const keyFor = (filePath, pointer) => `${filePath}#${pointer || ""}`;

  // Herschrijft refs in `node` (dat uit `filePath` komt) naar x-extern of lokaal.
  const rewrite = (node, filePath, isRoot) => {
    if (Array.isArray(node)) return node.map((n) => rewrite(n, filePath, isRoot));
    if (!node || typeof node !== "object") return node;
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") {
        const [file, pointer = ""] = v.split("#");
        if (/^https?:/.test(file)) {
          out[k] = v;
          continue;
        }
        if (!file && isRoot) {
          out[k] = v;
          continue;
        }
        const target = file ? joinPath(filePath, file) : filePath;
        const key = keyFor(target, pointer);
        if (!(key in store)) {
          store[key] = null;
          queue.push({ key, target, pointer });
        }
        out[k] = "#/x-extern/" + escapePointer(key);
      } else {
        out[k] = rewrite(v, filePath, isRoot);
      }
    }
    return out;
  };

  const rewritten = rewrite(root, docPath, true);
  while (queue.length) {
    const { key, target, pointer } = queue.shift();
    const file = await loadFile(target);
    const node = file && typeof file === "object" ? resolvePointer(file, "#" + pointer) : undefined;
    store[key] = node === undefined ? { description: `Kon \`${key}\` niet laden.` } : rewrite(node, target, false);
  }
  if (Object.keys(store).length) rewritten["x-extern"] = store;
  return rewritten;
}

export function resolvePointer(root, ref) {
  if (typeof ref !== "string" || !ref.startsWith("#")) return undefined;
  const parts = ref
    .slice(1)
    .split("/")
    .filter(Boolean)
    .map((p) => decodeURIComponent(p).replace(/~1/g, "/").replace(/~0/g, "~"));
  let node = root;
  for (const part of parts) {
    if (node == null || typeof node !== "object") return undefined;
    node = node[part];
  }
  return node;
}

// Volgt een keten van lokale $refs. Geeft { schema, name } terug, waarbij name
// de naam van de laatste $ref is (handig om te tonen).
export function deref(root, schema, seen = new Set()) {
  let current = schema;
  let name = null;
  while (current && typeof current === "object" && typeof current.$ref === "string") {
    if (seen.has(current.$ref)) break;
    seen.add(current.$ref);
    name = refName(current.$ref);
    const target = resolvePointer(root, current.$ref);
    if (target === undefined) break;
    // Siblings naast $ref (2020-12) behouden, zoals description.
    const { $ref, ...rest } = current;
    current = Object.keys(rest).length ? { ...target, ...rest } : target;
  }
  return { schema: current, name };
}

function typeList(schema) {
  if (!schema) return [];
  if (Array.isArray(schema.type)) return schema.type;
  if (schema.type) return [schema.type];
  return [];
}

// Voegt allOf samen tot één object-schema (properties, required, description).
// Varianten (oneOf/anyOf) blijven staan.
export function mergeSchema(root, input, depth = 0) {
  const { schema, name } = deref(root, input);
  if (!schema || typeof schema !== "object" || depth > 12) return { schema: schema || {}, name };
  if (!Array.isArray(schema.allOf)) return { schema, name };

  const merged = { ...schema };
  delete merged.allOf;
  merged.properties = { ...(schema.properties || {}) };
  merged.required = [...(schema.required || [])];
  const descriptions = [];

  for (const part of schema.allOf) {
    const { schema: sub } = mergeSchema(root, part, depth + 1);
    if (!sub || typeof sub !== "object") continue;
    if (sub.description) descriptions.push(sub.description);
    for (const [key, value] of Object.entries(sub.properties || {})) {
      // Latere delen verfijnen eerdere (bijv. type: enum [...] over type: string).
      // Een $ref vervangt het eerdere veld; inline-verfijningen worden samengevoegd.
      merged.properties[key] =
        merged.properties[key] && !(value && value.$ref)
          ? { ...merged.properties[key], ...value }
          : value;
    }
    merged.required.push(...(sub.required || []));
    if (!merged.type && sub.type) merged.type = sub.type;
    for (const key of ["oneOf", "anyOf", "discriminator", "additionalProperties"]) {
      if (merged[key] === undefined && sub[key] !== undefined) merged[key] = sub[key];
    }
  }
  if (!schema.description && descriptions.length) {
    // De meest specifieke beschrijving staat meestal het laatst.
    merged.description = descriptions[descriptions.length - 1];
  }
  merged.required = [...new Set(merged.required)];
  if (!merged.type && Object.keys(merged.properties).length) merged.type = "object";
  return { schema: merged, name };
}

export function describeType(root, input) {
  const { schema, name } = deref(root, input);
  if (!schema || typeof schema !== "object") return "any";
  if (schema.const !== undefined) return `const ${JSON.stringify(schema.const)}`;
  if (Array.isArray(schema.enum) && schema.enum.length === 1) return JSON.stringify(schema.enum[0]);
  const types = typeList(schema);
  if (types.includes("array")) {
    const item = describeType(root, schema.items || {});
    const rest = types.filter((t) => t !== "array");
    return [`${item}[]`, ...rest].join(" | ");
  }
  if (schema.oneOf || schema.anyOf) {
    const variants = (schema.oneOf || schema.anyOf).map((v) => describeType(root, v));
    return variants.join(" | ");
  }
  if (name && (types.includes("object") || schema.properties || schema.allOf)) return name;
  let label = types.join(" | ") || (schema.properties || schema.allOf ? "object" : name || "any");
  if (schema.format) label += ` (${schema.format})`;
  return label;
}

const NAME_HINTS = [
  [/^(uuid|id)$/i, () => "7f3c2a10-5b8e-4d21-9a6f-0c1e2d3f4a5b"],
  [/^specversion$/i, () => "1.0"],
  [/^datacontenttype$/i, () => "application/json"],
  [/^source$/i, () => "https://api.example.org/v1"],
  [/^sequence$/i, () => "18424"],
  [/^time$/i, () => "2026-03-11T10:00:00Z"],
];

function exampleForFormat(format, key) {
  switch (format) {
    case "uri":
    case "url":
    case "uri-reference":
      return `https://api.example.org/v1/${key || "resource"}/095be615-a8ad-4c33-8e9c-c7612fbf6c9f`;
    case "uuid":
      return "095be615-a8ad-4c33-8e9c-c7612fbf6c9f";
    case "date-time":
      return "2026-03-11T10:00:00Z";
    case "date":
      return "2026-03-11";
    case "email":
      return "naam@example.org";
    default:
      return undefined;
  }
}

// Genereert een voorbeeldwaarde uit een schema. Gebruikt example/const/enum/default
// waar beschikbaar, anders een plausibele placeholder.
export function exampleFor(root, input, key = null, depth = 0, seen = new Set()) {
  const { schema: merged, name } = mergeSchema(root, input);
  const schema = merged || {};
  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.examples) && schema.examples.length) return schema.examples[0];
  if (schema.const !== undefined) return schema.const;
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];
  if (schema.default !== undefined) return schema.default;

  if (name) {
    if (seen.has(name) || depth > 6) return {};
    seen = new Set(seen).add(name);
  }

  if (schema.oneOf || schema.anyOf) {
    const first = (schema.oneOf || schema.anyOf).find((v) => !typeList(deref(root, v).schema).includes("null"));
    if (first) return exampleFor(root, first, key, depth + 1, seen);
  }

  const types = typeList(schema).filter((t) => t !== "null");
  const type = types[0] || (schema.properties ? "object" : undefined);

  if (type === "object" || schema.properties) {
    const out = {};
    const required = new Set(schema.required || []);
    for (const [prop, propSchema] of Object.entries(schema.properties || {})) {
      const propDeref = deref(root, propSchema).schema || {};
      const nullable = typeList(propDeref).includes("null") || propDeref.nullable;
      // Optionele, nullable velden weglaten houdt voorbeelden kort.
      if (!required.has(prop) && nullable) continue;
      const value = exampleFor(root, propSchema, prop, depth + 1, seen);
      // Optionele velden zonder echt voorbeeld (alleen de naam als placeholder) weglaten.
      if (!required.has(prop) && value === prop) continue;
      out[prop] = value;
    }
    return out;
  }
  if (type === "array") {
    return [exampleFor(root, schema.items || {}, key, depth + 1, seen)];
  }
  if (type === "string") {
    for (const [pattern, make] of NAME_HINTS) if (key && pattern.test(key)) return make();
    return exampleForFormat(schema.format, key) ?? (key ? `${key}` : "string");
  }
  if (type === "integer" || type === "number") return schema.minimum ?? 1;
  if (type === "boolean") return true;
  return null;
}

const SSE_TYPES = ["text/event-stream"];
const CLOUDEVENT_TYPES = [
  "application/cloudevents+json",
  "application/cloudevents-batch+json",
];
const METHODS = ["get", "post", "put", "patch", "delete"];

function typeValueOf(root, schema) {
  const { schema: merged } = mergeSchema(root, schema);
  const typeProp = merged?.properties?.type;
  if (!typeProp) return null;
  const t = deref(root, typeProp).schema || {};
  if (t.const !== undefined) return String(t.const);
  if (Array.isArray(t.enum) && t.enum.length === 1) return String(t.enum[0]);
  return null;
}

// Haalt de eventtypes uit een schema dat een CloudEvent of een keuze daaruit
// beschrijft (oneOf + discriminator.mapping, of een enkel schema met vaste type).
export function eventTypesFromSchema(root, input) {
  const { schema, name } = deref(root, input);
  if (!schema) return [];
  const result = [];
  const seenTypes = new Set();
  const add = (entry) => {
    const key = entry.type || entry.schemaName;
    if (seenTypes.has(key)) return;
    seenTypes.add(key);
    result.push(entry);
  };

  const mapping = schema.discriminator?.mapping;
  if (mapping && schema.discriminator?.propertyName === "type") {
    for (const [type, ref] of Object.entries(mapping)) {
      const target = { $ref: ref };
      add({ type, schemaName: refName(ref), schema: target });
    }
  }
  const variants = schema.oneOf || schema.anyOf;
  if (Array.isArray(variants)) {
    for (const v of variants) {
      const type = typeValueOf(root, v);
      add({ type, schemaName: deref(root, v).name, schema: v });
    }
  }
  if (!result.length) {
    // Eén schema voor alle events: types uit een enum op `type`, of één vaste waarde.
    const { schema: merged } = mergeSchema(root, input);
    const typeProp = deref(root, merged?.properties?.type).schema || {};
    const values = typeProp.const !== undefined ? [typeProp.const] : typeProp.enum || [];
    for (const value of values) add({ type: String(value), schemaName: name, schema: input });
  }

  return result.map((entry) => {
    const { schema: merged } = mergeSchema(root, entry.schema);
    const dataSchema = merged?.properties?.data;
    return {
      ...entry,
      description: merged?.description || deref(root, entry.schema).schema?.description || "",
      dataSchema,
      dataName: dataSchema ? deref(root, dataSchema).name || deref(root, dataSchema).schema?.title || null : null,
    };
  });
}

function mediaSchemas(content, types) {
  return Object.entries(content || {})
    .filter(([mediaType]) => types.includes(mediaType.split(";")[0].trim()))
    .map(([mediaType, media]) => ({ mediaType, media }));
}

function opLabel(method, path, op) {
  return { method: method.toUpperCase(), path, summary: op.summary || "", description: op.description || "", op };
}

// Zoekt in een OpenAPI-document alles wat met events te maken heeft.
export function findEventInfo(spec) {
  const streams = [];
  const writes = [];
  const webhooks = [];
  const typeMap = new Map();

  const collect = (schema, source) => {
    for (const t of eventTypesFromSchema(spec, schema)) {
      const key = t.type || t.schemaName || "onbekend";
      const existing = typeMap.get(key);
      if (existing) {
        existing.sources.push(source);
      } else {
        typeMap.set(key, { ...t, sources: [source] });
      }
    }
  };

  for (const [path, pathItem] of Object.entries(spec?.paths || {})) {
    if (!pathItem || typeof pathItem !== "object") continue;
    for (const method of METHODS) {
      const op = pathItem[method];
      if (!op || typeof op !== "object") continue;

      for (const [status, responseRaw] of Object.entries(op.responses || {})) {
        const response = deref(spec, responseRaw).schema || {};
        for (const { mediaType, media } of mediaSchemas(response.content, SSE_TYPES)) {
          const entry = {
            ...opLabel(method, path, op),
            status,
            mediaType,
            responseDescription: response.description || "",
            schema: media.schema,
            example: media.example ?? Object.values(media.examples || {})[0]?.value,
            parameters: [...(pathItem.parameters || []), ...(op.parameters || [])].map(
              (p) => deref(spec, p).schema,
            ),
          };
          streams.push(entry);
          if (media.schema) collect(media.schema, { kind: "stream", method: entry.method, path });
        }
      }

      const body = deref(spec, op.requestBody).schema;
      for (const { mediaType, media } of mediaSchemas(body?.content, CLOUDEVENT_TYPES)) {
        writes.push({ ...opLabel(method, path, op), mediaType, schema: media.schema });
      }

      for (const [cbName, cbRaw] of Object.entries(op.callbacks || {})) {
        const cb = deref(spec, cbRaw).schema || {};
        for (const [expr, cbItem] of Object.entries(cb)) {
          for (const cbMethod of METHODS) {
            const cbOp = cbItem?.[cbMethod];
            if (!cbOp) continue;
            const cbBody = deref(spec, cbOp.requestBody).schema;
            const schema = Object.values(cbBody?.content || {})[0]?.schema;
            webhooks.push({ name: cbName, ...opLabel(cbMethod, expr, cbOp), schema, via: `${method.toUpperCase()} ${path}` });
          }
        }
      }
    }
  }

  for (const [name, item] of Object.entries(spec?.webhooks || {})) {
    for (const method of METHODS) {
      const op = deref(spec, item).schema?.[method];
      if (!op) continue;
      const body = deref(spec, op.requestBody).schema;
      const schema = Object.values(body?.content || {})[0]?.schema;
      webhooks.push({ name, ...opLabel(method, name, op), schema });
      if (schema && typeValueOf(spec, schema)) collect(schema, { kind: "webhook", method: method.toUpperCase(), path: name });
    }
  }

  const types = [...typeMap.values()].sort((a, b) => (a.type || "").localeCompare(b.type || ""));
  return { streams, writes, webhooks, types, hasEvents: streams.length + writes.length + webhooks.length > 0 };
}

// Gemeenschappelijke envelop: velden die in alle eventtypes voorkomen.
export function commonEnvelope(root, types) {
  if (!types.length) return null;
  const merged = types.map((t) => mergeSchema(root, t.schema).schema || {});
  const first = merged[0];
  const properties = {};
  for (const [key, value] of Object.entries(first.properties || {})) {
    if (key === "type" || key === "data") continue;
    if (merged.every((m) => m.properties && key in m.properties)) properties[key] = value;
  }
  const required = (first.required || []).filter(
    (r) => r in properties && merged.every((m) => (m.required || []).includes(r)),
  );
  return { type: "object", properties, required };
}
