import React, { useEffect, useRef, useState } from "react";
import { marked } from "marked";
import MijnIcoon from "./MijnIcoon";
import mijnServicesLogo from "../../brand/logo.svg";

// De uitgeschreven toelichting bij de praatplaat staat als Markdown naast de andere docs.
const DOC_PATH = "docs/mijnservices-wie-doet-wat.md";

// Praatplaat: waar het MijnServices-project wel en niet van is.
// scope: "ours" = MijnServices, "not" = Common Ground (wel nodig), "lopend" = lopend werk van ons.

const SCOPE_LABEL = {
  ours: "MijnServices",
  not: "Common Ground",
  lopend: "Lopend werk",
  other: "Andere projecten",
};

const CHANNELS = [
  {
    id: "mijnomgeving",
    title: "MijnOmgeving",
    sub: "Inwoner en ondernemer",
    scope: "ours",
    text: "De persoonlijke omgeving van de gemeente. MijnServices levert de vormgeving en de afspraken om de registers te raadplegen en te tonen. Bij Taken en Gesprekken schrijft de MijnOmgeving ook in de registers.",
    flow: "Raadplegen, tonen en schrijven",
  },
  {
    id: "kcc",
    title: "KCC-applicatie",
    sub: "Medewerker klantcontact",
    scope: "ours",
    text: "De applicatie van het klantcontactcentrum raadpleegt dezelfde registers via het gemeentelijke aansluitprofiel. Zo ziet de medewerker hetzelfde beeld als de inwoner.",
    flow: "Raadplegen en tonen",
  },
  {
    id: "mijnoverheid",
    title: "MijnOverheid",
    sub: "Samen met Logius",
    scope: "lopend",
    text: "Samen met Logius tillen we het gemeentelijke aansluitprofiel op naar de Interactie API. Logius brengt die API naar SVB, UWV, Belastingdienst, Toeslagen en andere uitvoeringsinstanties.",
    flow: "Interactie API, in ontwikkeling",
  },
  {
    id: "anderekanalen",
    title: "Andere kanalen",
    sub: "Van andere projecten",
    scope: "other",
    text: "Andere projecten mogen dezelfde API's vanuit andere kanalen aanroepen. Dat valt buiten het MijnServices-project.",
  },
];

const SERVICES = [
  { id: "zaken", title: "Zaken", doc: "mijnzaken", text: "Track & trace voor lopende zaken, en het anker voor andere services en vervolgstappen." },
  { id: "taken", title: "Taken", doc: "mijntaken", writes: true, text: "Acties die de inwoner moet uitvoeren, met een deadline, zoals gegevens aanleveren of betalen." },
  { id: "producten", title: "Producten", doc: "mijnproducten", text: "Overzicht van geleverde producten en diensten, zoals een vergunning of regeling." },
  { id: "contactmomenten", title: "Contactmomenten", text: "Overzicht van de contactmomenten tussen gemeente en inwoner." },
  { id: "plannen", title: "Plannen", text: "Een plan met doelen en taken binnen een begeleidingstraject met de gemeente." },
  { id: "gesprekken", title: "Gesprekken", doc: "mijngesprekken", writes: true, text: "Berichten uitwisselen met de behandelaar over een zaak, product of plan." },
  { id: "documenten", title: "Documenten", text: "Documenten die bij een zaak, product of plan horen." },
  { id: "berichten", title: "Berichten", doc: "mijnberichten", text: "Een inbox voor berichten van de gemeente, vergelijkbaar met de Berichtenbox." },
  { id: "agenda", title: "Agenda", doc: "mijnagenda", text: "Geplande afspraken met de gemeente, met de route om te verzetten of te annuleren." },
  { id: "acties", title: "Acties", text: "Mogelijke acties en proactieve dienstverlening, zoals een parkeervergunning verlengen." },
  { id: "gegevens", title: "Gegevens", text: "Contactvoorkeuren beheren: digitaal of per brief." },
  { id: "notificaties", title: "Notificaties", text: "Meldingen bij nieuwe berichten, taken of statuswijzigingen." },
].map((s) => ({ ...s, scope: "ours", sub: s.writes ? "Lezen en schrijven" : "Raadplegen" }));

const BACKEND = [
  {
    id: "zaaksystemen",
    title: "Zaaksystemen en TSA's",
    sub: "Medewerkerskant",
    scope: "not",
    text: "Hier worden zaken, taken enzovoort aangemaakt, gewijzigd, gearchiveerd en verwijderd. Dit is de interne interactie: onmisbaar voor het hele patroon, maar geen onderdeel van MijnServices.",
    flow: "Aanmaken, wijzigen, archiveren, verwijderen",
  },
  {
    id: "platform",
    title: "Koplopers",
    sub: "Bouwen met open source",
    scope: "not",
    text: "De koplopers bouwen hun dienstverlening uit open-sourceapplicaties. De Solution Building Blocks (SBB's) daarin zijn gebouwd in GZAC/Valtimo.",
  },
  {
    id: "abb",
    title: "Van SBB naar ABB",
    sub: "Generiek, voor alle leveranciers",
    scope: "not",
    text: "De SBB's van de gemeenten worden vertaald naar Architectural Building Blocks: generieke documentatie voor alle leveranciers in het gemeentelijk domein. Ze komen op developer.overheid.nl, zodat ze samen met de documentatie van de externe interactie het hele patroon beschrijven. Het opstellen ervan is geen verantwoordelijkheid van MijnServices.",
    links: [{ label: "developer.overheid.nl", href: "https://developer.overheid.nl" }],
  },
];

const PRODUCTS = [
  {
    id: "onderzoek",
    title: "Gebruikersonderzoek",
    sub: "Aanmelden, delen, publiceren",
    text: "Onderzoek naar de vormgeving van de MijnServices in de MijnOmgeving. We laten elkaar weten welke onderzoeken starten of lopen en publiceren de afgeronde.",
  },
  {
    id: "conclusies",
    title: "Conclusies",
    sub: "Op NLDS GitHub discussions",
    text: "De gedocumenteerde conclusies uit de gebruikersonderzoeken en de MijnMijnMijn-workshops met de NL Design System-community.",
  },
  {
    id: "figma",
    title: "Figma-prototype",
    sub: "Actuele designs",
    text: "Alle actuele designs en de designs waaraan we werken, volgens de vormgeving die wij beheren.",
    links: [
      {
        label: "Open het prototype",
        href: "https://www.figma.com/proto/pB5d6RlVSa1B088Xpm1sSo/MijnServices---Templates?node-id=16239-84901&starting-point-node-id=16239%3A85011&page-id=16213%3A44654",
      },
    ],
  },
  {
    id: "storybook",
    title: "Frontend-code",
    sub: "NLDS MijnServices Storybook",
    text: "De componenten en templates als frontend-code in het NLDS MijnServices Storybook.",
  },
  {
    id: "documentatie",
    title: "Documentatie",
    sub: "developer.overheid.nl",
    text: "Per patroon: conceptuele informatiemodellen, sequencediagrammen en API-specificaties.",
    links: [
      { label: "developer.overheid.nl", href: "https://developer.overheid.nl" },
      { label: "Voorbeeld: MijnBerichten", href: "https://vng-realisatie.github.io/MijnBerichten-Respec/" },
    ],
  },
  {
    id: "demostack",
    title: "Demostack",
    sub: "Integraal testen",
    text: "Standaarden en afspraken integraal testen, en wijzigingsverzoeken integraal beoordelen.",
    links: [{ label: "demostack.nl", href: "https://demostack.nl/" }],
  },
  {
    id: "wijzigingen",
    title: "Wijzigingsverzoeken",
    sub: "Aansluitprofiel",
    text: "Beheer van wijzigingsverzoeken op de externe interactie, voor gemeenten en leveranciers: de bevraging van de MijnOmgeving of KCC-applicatie richting de registers, het gemeentelijke aansluitprofiel.",
  },
].map((p) => ({ ...p, scope: "ours" }));

const LOPEND = [
  {
    id: "servicedesigns",
    title: "Twee service designs",
    sub: "MijnPlan en overheidsbreed dossier",
    text: "MijnPlan tonen in de MijnOmgeving, in een multi-domeinsetting (werk, inkomen, schuldhulpverlening) of multi-overheidsetting (nabestaandendossier, 'ik word 18'). En een digitaal dossier voor de overheidsbrede loketmedewerker, met gegevens van de gemeente én andere overheden.",
  },
  {
    id: "beproevingen",
    title: "Vier beproevingen",
    sub: "Multi-overheid",
    text: "Beproevingen met de Interactie API in een multi-overheidsetting: telkens een gemeente met een van de acht uitvoeringsinstanties.",
  },
].map((l) => ({ ...l, scope: "lopend" }));

const PARTNERS = [
  "Gemeenten",
  "Gemeentelijke leveranciers",
  "Koplopers",
  "Common Ground",
  "NL Design System-community",
  "Logius",
];

// De hoogste abstractielagen: van klantreis naar proces, van abstract naar concreet.
const LAGEN = [
  {
    id: "klantroute",
    title: "Generieke klantroute",
    owner: "MijnServices",
    scope: "ours",
    text: "Laat zien hoe inwoners en ondernemers zich in het algemeen door de gemeentelijke dienstverlening bewegen, los van domein of dienst. De routes zijn gebouwd uit meer dan 200 klantreisonderzoeken. Ze geven gemeenten een gezamenlijke taal om verbeterpunten te vinden en te bespreken.",
    link: { label: "Generieke klantroutes op vng.nl", href: "https://vng.nl/artikelen/generieke-klantroutes" },
  },
  {
    id: "generieke-sbp",
    title: "Generieke service blueprints",
    owner: "MijnServices",
    scope: "ours",
    text: "Een uitwerking van de generieke klantroute in een generieke service blueprint. Die groeit mee: met elke MijnService die erbij komt, breiden we de generieke blueprint uit.",
  },
  {
    id: "familie-sbp",
    title: "Service blueprints en klantreizen per productfamilie",
    owner: "MijnServices",
    scope: "ours",
    text: "Blueprints en klantreizen voor families van producten, zoals vergunningen en subsidies.",
  },
  {
    id: "procesbibliotheek",
    title: "Procesbibliotheek op basis van BPMN",
    owner: "Koplopers en Common Ground",
    scope: "not",
    text: "De uitgewerkte processen in BPMN, inclusief de Architectural Building Blocks (ABB's).",
  },
];

const ALL = [...CHANNELS, ...SERVICES, ...BACKEND, ...PRODUCTS, ...LOPEND];

const FILTERS = [
  { id: "all", label: "Alles" },
  { id: "ours", label: "MijnServices" },
  { id: "not", label: "Common Ground" },
];

function matches(filter, scope) {
  if (filter === "all") return true;
  if (filter === "ours") return scope === "ours" || scope === "lopend";
  return scope === "not";
}

function Item({ item, selected, filter, onSelect, compact }) {
  const dim = !matches(filter, item.scope);
  return (
    <button
      type="button"
      className={[
        "ms-item",
        `ms-scope-${item.scope}`,
        compact ? "ms-item-compact" : "",
        item.writes ? "ms-item-writes" : "",
        selected ? "is-selected" : "",
        dim ? "is-dim" : "",
      ].join(" ")}
      aria-pressed={selected}
      aria-controls="ms-detail"
      onClick={() => onSelect(item.id)}
    >
      {compact && <MijnIcoon naam={item.title} />}
      <span className="ms-item-title">{item.title}</span>
      {item.sub && <span className="ms-item-sub">{item.sub}</span>}
    </button>
  );
}

export default function MijnServicesView({ data, navigate }) {
  const [selectedId, setSelectedId] = useState("mijnomgeving");
  const [filter, setFilter] = useState("all");
  const detailRef = useRef(null);
  const firstRender = useRef(true);

  const [docHtml, setDocHtml] = useState("");

  useEffect(() => {
    fetch("/" + DOC_PATH)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))))
      .then((md) => setDocHtml(marked.parse(md)))
      .catch(() => setDocHtml("<p>De toelichting kon niet worden geladen.</p>"));
  }, []);

  const selected = ALL.find((i) => i.id === selectedId);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // Het detail staat onder de plaat: breng het in beeld als het buiten beeld valt.
    const el = detailRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [selectedId]);

  const select = (id) => setSelectedId(id);

  const labService =
    selected?.doc && data?.services?.find((s) => s.doc && s.doc.includes(selected.doc));

  const go = (e, query) => {
    e.preventDefault();
    navigate(query);
  };

  const common = { filter, onSelect: select };

  return (
    <div className="view-container ms-view">
      <img className="mijnservices-logo" src={mijnServicesLogo} alt="" width="112" height="112" />
      <h1>MijnServices: wie doet wat</h1>
      <p className="ms-lead">
        MijnServices zorgt dat de MijnOmgeving en de KCC-applicatie de registers kunnen raadplegen en
        tonen. Het vullen van de registers ligt bij de koplopers en leveranciers. Klik op een onderdeel
        voor uitleg.
      </p>

      <div className="ms-toolbar">
        <div className="ms-filter" role="group" aria-label="Markeer onderdelen">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={filter === f.id ? "is-active" : ""}
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="ms-legend" aria-hidden="true">
          <span className="ms-legend-item ms-scope-ours">MijnServices</span>
          <span className="ms-legend-item ms-scope-lopend">Lopend werk</span>
          <span className="ms-legend-item ms-scope-not">Common Ground</span>
        </div>
      </div>

      <section className="ms-lagen" aria-labelledby="ms-lagen-title">
        <h2 id="ms-lagen-title" className="ms-section-title">
          Van klantreis naar proces
        </h2>
        <p className="ms-lagen-intro">
          De projectmanager van MijnServices werkt aan de hoogste abstractielagen: de klantreis en
          het proces. Van boven naar beneden worden ze concreter.
        </p>
        <ol className="ms-lagen-list">
          {LAGEN.map((laag, i) => (
            <li
              key={laag.id}
              className={
                "ms-laag ms-scope-" +
                laag.scope +
                (matches(filter, laag.scope) ? "" : " is-dim") +
                (i > 0 && laag.scope !== LAGEN[i - 1].scope ? " ms-laag-split" : "")
              }
            >
              <span className="ms-laag-nr" aria-hidden="true">
                {i + 1}
              </span>
              <div className="ms-laag-body">
                <div className="ms-laag-head">
                  <h3>{laag.title}</h3>
                  <span className="ms-badge">{laag.owner}</span>
                </div>
                <p>{laag.text}</p>
                {laag.link && (
                  <a href={laag.link.href} target="_blank" rel="noopener noreferrer">
                    {laag.link.label} ↗
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="ms-layout">
        <div className="ms-board">
          <section className="ms-zone ms-zone-ours" aria-labelledby="ms-z1">
            <h2 id="ms-z1" className="ms-zone-title">
              Externe interactie <span>MijnServices</span>
            </h2>
            <p className="ms-zone-sub">Kanalen die de registers raadplegen</p>
            <div className="ms-stack">
              {CHANNELS.map((c) => (
                <Item key={c.id} item={c} selected={c.id === selectedId} {...common} />
              ))}
            </div>
          </section>

          <div className="ms-connector ms-connector-ours" aria-hidden="true">
            <span>Raadplegen en tonen</span>
          </div>

          <section className="ms-zone ms-zone-core" aria-labelledby="ms-z2">
            <h2 id="ms-z2" className="ms-zone-title">De MijnServices</h2>
            <p className="ms-zone-sub">
              Omlijnd: de MijnOmgeving schrijft hier ook in
            </p>
            <div className="ms-grid">
              {SERVICES.map((s) => (
                <Item key={s.id} item={s} selected={s.id === selectedId} compact {...common} />
              ))}
            </div>
            <p className="ms-zone-foot">Afspraken in het gemeentelijke aansluitprofiel</p>
          </section>

          <div className="ms-connector ms-connector-not" aria-hidden="true">
            <span>Aanmaken, wijzigen, archiveren</span>
          </div>

          <section className="ms-zone ms-zone-not" aria-labelledby="ms-z3">
            <h2 id="ms-z3" className="ms-zone-title">
              Interne interactie <span>Common Ground</span>
            </h2>
            <p className="ms-zone-sub">Systemen die de registers vullen</p>
            <div className="ms-stack">
              {BACKEND.map((b) => (
                <Item key={b.id} item={b} selected={b.id === selectedId} {...common} />
              ))}
            </div>
          </section>
        </div>

        <aside
          id="ms-detail"
          ref={detailRef}
          className={`ms-detail ms-scope-${selected?.scope || "ours"}`}
          aria-live="polite"
        >
          {selected ? (
            <>
              <span className="ms-badge">{SCOPE_LABEL[selected.scope]}</span>
              <h2>{selected.title}</h2>
              <p>{selected.text}</p>
              {selected.flow && (
                <p className="ms-detail-flow">
                  <strong>Interactie:</strong> {selected.flow}
                </p>
              )}
              {selected.writes && (
                <p className="ms-detail-flow">
                  <strong>Interactie:</strong> de MijnOmgeving raadpleegt én schrijft
                </p>
              )}
              {(selected.links || labService) && (
                <ul className="ms-detail-links">
                  {labService && (
                    <li>
                      <a href={"/?doc=" + labService.doc} onClick={(e) => go(e, "doc=" + labService.doc)}>
                        Bekijk {labService.title} in het API lab
                      </a>
                    </li>
                  )}
                  {(selected.links || []).map((l) => (
                    <li key={l.href}>
                      <a href={l.href} target="_blank" rel="noopener noreferrer">
                        {l.label} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p>Klik op een onderdeel voor uitleg.</p>
          )}
        </aside>
      </div>

      <section className="ms-feature" aria-labelledby="ms-interactieapi">
        <span className="ms-badge">Lopend werk · samen met Logius</span>
        <h2 id="ms-interactieapi">Interactie API</h2>
        <p>
          Het gemeentelijke aansluitprofiel wordt de basis voor integratie met MijnOverheid. Logius
          brengt de API-definities naar SVB, UWV, Belastingdienst, Toeslagen en andere
          uitvoeringsinstanties.
        </p>
      </section>

      <h2 className="ms-section-title">Onze producten</h2>
      <div className="ms-cards">
        {PRODUCTS.map((p) => (
          <Item key={p.id} item={p} selected={p.id === selectedId} {...common} />
        ))}
      </div>

      <h2 className="ms-section-title">Lopend werk</h2>
      <div className="ms-cards ms-cards-3">
        {LOPEND.map((l) => (
          <Item key={l.id} item={l} selected={l.id === selectedId} {...common} />
        ))}
      </div>

      <h2 className="ms-section-title">Samen met</h2>
      <ul className="ms-partners">
        {PARTNERS.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>

      <section className="ms-doc" aria-labelledby="ms-doc-title">
        <h2 id="ms-doc-title" className="ms-doc-title">
          Toelichting: waar we wel en niet van zijn
        </h2>
        <div className="markdown-content" dangerouslySetInnerHTML={{ __html: docHtml }} />
      </section>
    </div>
  );
}
