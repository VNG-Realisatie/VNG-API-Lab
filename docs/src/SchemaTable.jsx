import React, { useState } from "react";
import { marked } from "marked";
import { deref, describeType, mergeSchema } from "./schemaUtils";

function Markdown({ text, inline = false }) {
  if (!text) return null;
  const html = inline ? marked.parseInline(text) : marked.parse(text);
  return <div className="st-desc" dangerouslySetInnerHTML={{ __html: html }} />;
}

function childSchemaOf(root, propSchema) {
  const { schema } = deref(root, propSchema);
  if (!schema || typeof schema !== "object") return null;
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (types.includes("array") && schema.items) return childSchemaOf(root, schema.items);
  const { schema: merged } = mergeSchema(root, propSchema);
  if (merged?.properties && Object.keys(merged.properties).length) return propSchema;
  return null;
}

function Constraints({ root, schema }) {
  const s = deref(root, schema).schema || {};
  const chips = [];
  if (Array.isArray(s.enum) && s.enum.length > 1) chips.push(`een van: ${s.enum.map((v) => JSON.stringify(v)).join(", ")}`);
  if (s.pattern) chips.push(`patroon: ${s.pattern}`);
  if (s.minLength !== undefined) chips.push(`min. lengte ${s.minLength}`);
  if (s.maxLength !== undefined) chips.push(`max. lengte ${s.maxLength}`);
  if (s.minimum !== undefined) chips.push(`min. ${s.minimum}`);
  if (s.maximum !== undefined) chips.push(`max. ${s.maximum}`);
  if (s.readOnly) chips.push("alleen lezen");
  if (s.deprecated) chips.push("verouderd");
  if (s["x-queryable"]) chips.push("bevraagbaar");
  if (!chips.length) return null;
  return (
    <div className="st-chips">
      {chips.map((c) => (
        <span key={c} className="st-chip">
          {c}
        </span>
      ))}
    </div>
  );
}

function PropertyRow({ root, name, schema, required, depth, path }) {
  const [open, setOpen] = useState(false);
  const child = depth < 6 ? childSchemaOf(root, schema) : null;
  const resolved = deref(root, schema).schema || {};
  const childName = child ? deref(root, child).name : null;
  const recursive = childName && path.includes(childName);

  return (
    <>
      <tr className={depth ? "st-nested" : undefined}>
        <td className="st-name" style={{ paddingLeft: 10 + depth * 18 }}>
          {child && !recursive ? (
            <button type="button" className="st-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
              {open ? "▾" : "▸"}
            </button>
          ) : (
            <span className="st-toggle-spacer" />
          )}
          <code>{name}</code>
          {required && <span className="st-required" title="Verplicht">*</span>}
        </td>
        <td className="st-type">
          <code>{describeType(root, schema)}</code>
        </td>
        <td>
          <Markdown text={resolved.description} inline />
          <Constraints root={root} schema={schema} />
        </td>
      </tr>
      {open &&
        child &&
        !recursive &&
        <PropertyRows root={root} schema={child} depth={depth + 1} path={[...path, childName]} />}
    </>
  );
}

function PropertyRows({ root, schema, depth, path }) {
  const { schema: merged } = mergeSchema(root, schema);
  const required = new Set(merged?.required || []);
  return Object.entries(merged?.properties || {}).map(([name, propSchema]) => (
    <PropertyRow
      key={`${depth}-${name}`}
      root={root}
      name={name}
      schema={propSchema}
      required={required.has(name)}
      depth={depth}
      path={path}
    />
  ));
}

// Toont een (OpenAPI/JSON) schema als veldentabel. `root` is het document
// waarin lokale $refs (#/...) worden opgezocht.
export default function SchemaTable({ root, schema, showDescription = true, depth = 0 }) {
  const { schema: merged, name } = mergeSchema(root, schema);
  if (!merged) return null;
  const hasProps = merged.properties && Object.keys(merged.properties).length > 0;
  const variants = merged.oneOf || merged.anyOf;

  return (
    <div className="schema-table">
      {showDescription && merged.description && <Markdown text={merged.description} />}
      {hasProps && (
        <table className="st-table">
          <thead>
            <tr>
              <th>Veld</th>
              <th>Type</th>
              <th>Omschrijving</th>
            </tr>
          </thead>
          <tbody>
            <PropertyRows root={root} schema={schema} depth={0} path={name ? [name] : []} />
          </tbody>
        </table>
      )}
      {Array.isArray(variants) && (
        <div className="st-variants">
          <span className="st-label">{merged.oneOf ? "Precies één van" : "Een of meer van"}:</span>{" "}
          {depth >= 3 &&
            variants.map((v, i) => (
              <code key={i} className="st-variant">
                {describeType(root, v)}
              </code>
            ))}
          {depth < 3 &&
            variants.map((v, i) => (
              <details key={i} className="st-variant-detail">
                <summary>
                  <code>{describeType(root, v)}</code>
                </summary>
                <SchemaTable root={root} schema={v} depth={depth + 1} />
              </details>
            ))}
        </div>
      )}
      {!hasProps && !variants && (
        <p className="st-scalar">
          Type: <code>{describeType(root, schema)}</code>
          <Constraints root={root} schema={schema} />
        </p>
      )}
    </div>
  );
}
