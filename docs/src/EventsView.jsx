import React, { useMemo, useState } from "react";
import { marked } from "marked";
import SchemaTable from "./SchemaTable";
import { commonEnvelope, exampleFor } from "./schemaUtils";

function Markdown({ text }) {
  if (!text) return null;
  return <div className="ev-md" dangerouslySetInnerHTML={{ __html: marked.parse(text) }} />;
}

function firstSentence(text) {
  if (!text) return "";
  const plain = text.replace(/\s+/g, " ").trim();
  const match = plain.match(/^(.+?[.!?])(\s|$)/);
  return match ? match[1] : plain;
}

function exampleEvent(spec, entry) {
  const value = exampleFor(spec, entry.schema);
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  if (entry.type) value.type = entry.type;
  if (!value.specversion) value.specversion = "1.0";
  // CloudEvents-volgorde: context-attributen eerst, extensies daarna, data als laatste.
  const order = ["specversion", "id", "source", "type", "subject", "time", "sequence", "datacontenttype", "dataschema"];
  const sorted = {};
  for (const key of order) if (key in value) sorted[key] = value[key];
  for (const key of Object.keys(value)) if (!(key in sorted) && key !== "data") sorted[key] = value[key];
  if ("data" in value) sorted.data = value.data;
  return sorted;
}

function sseFrame(event) {
  const lines = [];
  if (event?.sequence) lines.push(`id: ${event.sequence}`);
  if (event?.type) lines.push(`event: ${event.type}`);
  lines.push(`data: ${JSON.stringify(event)}`);
  return lines.join("\n");
}

function OperationChip({ method, path }) {
  return (
    <span className="ev-op">
      <span className={`ev-method ev-method-${method.toLowerCase()}`}>{method}</span>
      <code>{path}</code>
    </span>
  );
}

function Transport({ title, badge, children }) {
  return (
    <section className="ev-transport">
      <div className="ev-transport-head">
        <span className="ev-badge">{badge}</span>
        <h4>{title}</h4>
      </div>
      {children}
    </section>
  );
}

function ParamList({ parameters }) {
  const params = parameters.filter(Boolean);
  if (!params.length) return null;
  return (
    <ul className="ev-params">
      {params.map((p) => (
        <li key={`${p.in}-${p.name}`}>
          <code>{p.name}</code> <span className="ev-in">{p.in}</span>
          {p.description && (
            <span
              className="ev-param-desc"
              dangerouslySetInnerHTML={{ __html: " " + marked.parseInline(firstSentence(p.description)) }}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

function EventTypeDetail({ spec, entry }) {
  const [tab, setTab] = useState("data");
  const example = useMemo(() => exampleEvent(spec, entry), [spec, entry]);

  return (
    <div className="ev-detail">
      <Markdown text={entry.description} />
      <div className="ev-tabs" role="tablist">
        {[
          ["data", `data${entry.dataName ? `: ${entry.dataName}` : ""}`],
          ["event", "Voorbeeld CloudEvent"],
          ["sse", "Voorbeeld SSE-bericht"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? "ev-tab ev-tab-active" : "ev-tab"}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "data" &&
        (entry.dataSchema ? (
          <SchemaTable root={spec} schema={entry.dataSchema} />
        ) : (
          <p className="ev-muted">Dit eventtype beschrijft geen schema voor `data`.</p>
        ))}
      {tab === "event" && <pre className="ev-code">{JSON.stringify(example, null, 2)}</pre>}
      {tab === "sse" && <pre className="ev-code">{sseFrame(example)}</pre>}
      <p className="ev-muted ev-note">
        Voorbeelden zijn gegenereerd uit het schema en dienen alleen ter illustratie.
      </p>
    </div>
  );
}

// Tab "Events" op een API-pagina: alles wat de spec over events zegt, afgeleid
// uit de OpenAPI zelf (text/event-stream-responses, CloudEvents-requestbodies,
// webhooks/callbacks en de oneOf/discriminator van eventtypes).
export default function EventsView({ spec, info }) {
  const [openType, setOpenType] = useState(null);
  const [filter, setFilter] = useState("");
  const envelope = useMemo(() => commonEnvelope(spec, info.types), [spec, info.types]);
  const shownTypes = info.types.filter(
    (t) => !filter || (t.type || t.schemaName || "").toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <div className="events-view">
      <p className="ev-intro">
        Deze API publiceert events als <a href="https://cloudevents.io/" target="_blank" rel="noreferrer">CloudEvents 1.0</a>.
        Hieronder staat hoe je ze ontvangt of verstuurt, en welke eventtypes er zijn. Alles op deze pagina komt uit
        de OpenAPI-specificatie.
      </p>

      <h3>Ontvangen en versturen</h3>
      <div className="ev-transports">
        {info.streams.map((s) => (
          <Transport key={`sse-${s.path}`} title="Volgen via Server-Sent Events" badge="SSE">
            <OperationChip method={s.method} path={s.path} />
            {s.summary && <p className="ev-summary">{s.summary}</p>}
            <p className="ev-muted">
              Elk bericht heeft <code>id</code> (cursor, bruikbaar als <code>Last-Event-ID</code>),{" "}
              <code>event</code> (het CloudEvent-<code>type</code>) en <code>data</code> (het CloudEvent als JSON).
            </p>
            <ParamList parameters={s.parameters} />
            {info.types.length === 0 && s.schema && (
              <details className="ev-more">
                <summary>Schema van een event</summary>
                <SchemaTable root={spec} schema={s.schema} />
              </details>
            )}
          </Transport>
        ))}
        {info.writes.map((w) => (
          <Transport key={`w-${w.method}-${w.path}-${w.mediaType}`} title="Schrijven met een CloudEvent" badge="POST">
            <OperationChip method={w.method} path={w.path} />
            {w.summary && <p className="ev-summary">{w.summary}</p>}
            <p className="ev-muted">
              Content-Type <code>{w.mediaType}</code>
            </p>
            {w.schema && (
              <details className="ev-more">
                <summary>Schema van het verzoek</summary>
                <SchemaTable root={spec} schema={w.schema} />
              </details>
            )}
          </Transport>
        ))}
        {info.webhooks.map((h) => (
          <Transport key={`wh-${h.name}-${h.path}`} title={`Webhook: ${h.name}`} badge="Webhook">
            <OperationChip method={h.method} path={h.path} />
            {h.via && <p className="ev-muted">Aangemeld via {h.via}</p>}
            {h.summary && <p className="ev-summary">{h.summary}</p>}
            {h.schema && (
              <details className="ev-more">
                <summary>Inhoud van het bericht</summary>
                <SchemaTable root={spec} schema={h.schema} />
              </details>
            )}
          </Transport>
        ))}
      </div>

      {info.types.length > 0 && (
        <>
          <div className="ev-types-head">
            <h3>Eventtypes ({info.types.length})</h3>
            {info.types.length > 6 && (
              <input
                type="search"
                className="ev-filter"
                placeholder="Filter op type"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            )}
          </div>
          <div className="ev-types">
            {shownTypes.map((t) => {
              const key = t.type || t.schemaName;
              const open = openType === key;
              return (
                <div key={key} className={open ? "ev-type ev-type-open" : "ev-type"}>
                  <button
                    type="button"
                    className="ev-type-row"
                    onClick={() => setOpenType(open ? null : key)}
                    aria-expanded={open}
                  >
                    <span className="ev-caret">{open ? "▾" : "▸"}</span>
                    <code className="ev-type-name">{t.type || t.schemaName}</code>
                    <span className="ev-type-desc">{firstSentence(t.description)}</span>
                    {t.dataName && <span className="ev-data-chip">{t.dataName}</span>}
                  </button>
                  {open && <EventTypeDetail spec={spec} entry={t} />}
                </div>
              );
            })}
          </div>
        </>
      )}

      {envelope && Object.keys(envelope.properties).length > 0 && (
        <>
          <h3>Envelop (gelijk voor alle typen)</h3>
          <p className="ev-muted">
            Velden die elk event heeft, naast <code>type</code> en <code>data</code>.
          </p>
          <SchemaTable root={spec} schema={envelope} />
        </>
      )}

      {info.streams.some((s) => s.responseDescription) && (
        <details className="ev-more">
          <summary>Beschrijving van de stroom uit de specificatie</summary>
          {info.streams.map((s) => (
            <Markdown key={s.path} text={s.responseDescription} />
          ))}
        </details>
      )}
    </div>
  );
}

export function countEvents(info) {
  return info.types.length || info.streams.length + info.writes.length + info.webhooks.length;
}

