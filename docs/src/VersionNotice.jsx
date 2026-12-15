import React from "react";
import { marked } from "marked";

// Melding boven een API, schema of patroon:
// - bij `next`: dit is een werkversie, dit is er anders dan de laatste benoemde versie;
// - bij een oudere benoemde versie: er is een nieuwere.
// De gegevens komen uit portal-data.json (scripts/generate-portal-data.js).

function Changes({ groep }) {
  const rows = [
    ["Nieuw", groep.toegevoegd],
    ["Gewijzigd", groep.gewijzigd],
    ["Vervallen", groep.verwijderd],
  ].filter(([, items]) => items.length);
  return (
    <div className="version-diff-group">
      <strong>{groep.label}</strong>
      {rows.map(([label, items]) => (
        <div key={label} className="version-diff-row">
          <span className={`version-diff-tag is-${label.toLowerCase()}`}>{label}</span>
          <span>
            {items.map((item, i) => (
              <React.Fragment key={item}>
                {i > 0 ? ", " : null}
                <code>{item}</code>
              </React.Fragment>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function VersionNotice({ versions = [], current, changelog, onOpen, onOpenDoc }) {
  if (!current) return null;
  const changelogLink = changelog ? (
    <a
      href={`/?doc=${changelog}`}
      onClick={(e) => {
        e.preventDefault();
        onOpenDoc(changelog);
      }}
    >
      Alle wijzigingen
    </a>
  ) : null;

  const info = current.werkversie;
  if (info) {
    const basisLink = info.basis ? (
      <a
        href="#"
        onClick={(e) => {
          e.preventDefault();
          onOpen(info.basisWaarde);
        }}
      >
        {info.basis}
      </a>
    ) : null;
    const groepen = info.verschil?.groepen || [];
    const notes = info.ongepubliceerd && !/^nog niets\.?$/i.test(info.ongepubliceerd.trim()) ? info.ongepubliceerd : null;
    return (
      <section className="version-notice is-next" aria-label="Werkversie">
        <p className="version-notice-lead">
          <strong>Werkversie.</strong> Deze versie verandert nog
          {info.gepland ? (
            <>
              {" "}
              en wordt <strong>{info.gepland}</strong>
            </>
          ) : null}
          . Verwijs in afspraken en implementaties naar een benoemde versie
          {basisLink ? <> (nu {basisLink})</> : " (die is er nog niet)"}.
          {changelogLink ? <> {changelogLink}</> : null}
        </p>
        {notes ? (
          <details open>
            <summary>Wat er anders is{info.basis ? ` dan ${info.basis}` : ""}</summary>
            <div className="version-notice-notes" dangerouslySetInnerHTML={{ __html: marked.parse(notes) }} />
          </details>
        ) : null}
        {groepen.length ? (
          <details>
            <summary>Technisch verschil met {info.basis}</summary>
            {groepen.map((groep) => (
              <Changes key={groep.label} groep={groep} />
            ))}
          </details>
        ) : info.verschil?.identiek ? (
          <p className="version-notice-muted">Inhoudelijk gelijk aan {info.basis}.</p>
        ) : null}
      </section>
    );
  }

  const newest = versions.find((v) => v.nieuwste);
  if (newest && newest !== current) {
    return (
      <section className="version-notice" aria-label="Oudere versie">
        <p className="version-notice-lead">
          Dit is een oudere versie. De nieuwste is{" "}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              onOpen(newest.url || newest.path);
            }}
          >
            {newest.version}
          </a>
          .{changelogLink ? <> {changelogLink}</> : null}
        </p>
      </section>
    );
  }
  return null;
}
