// Minimale stateful referentie-implementatie van MijnZaken, MijnTaken en MijnBerichten
// (apis/rest/{zaken,taken,berichten}/next.yaml), op één server.
// Bedoeld om te laten zien dat de aansluitprofielen kunnen slagen, en hoe: de burger komt uit
// het token, niet uit de request, en taken verwijzen via de URN naar hun zaak.
// Geen echte auth: tokens zijn vaste teststrings.
//
//   node aansluitprofielen/mijnzaken/referentie-server.js   (poort via PORT, standaard 4020)

const http = require("http");

const PORT = process.env.PORT || 4020;
const BASIS = `http://127.0.0.1:${PORT}`;

const burgers = {
  "token-a": "klant-a",
  "token-b": "klant-b",
};

const zaken = [
  {
    klantId: "klant-a",
    uuid: "550e8400-e29b-41d4-a716-446655440000",
    urn: "urn:nl:gemeenten:zaak:11234899818",
    zaaknummer: "11234899818",
    naam: "Aanvraag subsidie geluidisolatie",
    status: "open",
    huidigeStatus: "In behandeling",
    datumAanvraag: "2024-10-17",
    verwachteEinddatum: "2025-01-17",
    bronUrl: "https://zaken.example.com/api/v1/zaken/550e8400-e29b-41d4-a716-446655440000",
  },
  {
    klantId: "klant-b",
    uuid: "9a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d",
    urn: "urn:nl:gemeenten:zaak:22019283841",
    zaaknummer: "22019283841",
    naam: "Wmo-melding",
    status: "open",
    huidigeStatus: "Ontvangen",
    datumAanvraag: "2024-09-29",
    verwachteEinddatum: null,
    bronUrl: "https://zaken.example.com/api/v1/zaken/9a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d",
  },
];

const taken = [
  {
    klantId: "klant-a",
    uuid: "7d1e2f3a-4b5c-4d6e-8f70-112233445566",
    titel: { nl: "Geef informatie voor uw aanvraag subsidie geluidsisolatie" },
    status: "open",
    deadline: "2026-10-07T23:59:59+02:00",
    context: { urn: "urn:nl:gemeenten:zaak:11234899818" },
    uitvoering: { type: "formulier", canonicalUrl: `${BASIS}/taken/7d1e2f3a/uitvoeren` },
  },
  {
    klantId: "klant-a",
    uuid: "6fa870d4-a212-4f18-912c-3b9542a12999",
    titel: { nl: "Aanslag waterschapsbelasting betalen" },
    status: "open",
    context: { urn: "urn:nl:waterschappen:belasting:2026-waterschap" },
    uitvoering: { type: "betaling", canonicalUrl: `${BASIS}/betalen/6fa870d4` },
  },
  {
    klantId: "klant-b",
    uuid: "1c2d3e4f-5a6b-4c7d-8e9f-a0b1c2d3e4f5",
    titel: { nl: "Indicatiegesprek inplannen" },
    status: "open",
    context: { urn: "urn:nl:gemeenten:zaak:22019283841" },
    uitvoering: { type: "formulier", canonicalUrl: `${BASIS}/taken/1c2d3e4f/uitvoeren` },
  },
];

const zonderKlant = ({ klantId, ...r }) => r;

// Berichten. Het bericht met publicatiedatum in de toekomst bestaat voor de burger nog niet.
const berichten = [
  {
    klantId: "klant-a",
    uuid: "b1e2c3d4-0001-4a1a-8a1a-000000000001",
    urn: "urn:nl:gemeenten:bericht:b1e2c3d4-0001-4a1a-8a1a-000000000001",
    onderwerp: "Besluit op uw aanvraag subsidie",
    afzender: "Gemeente Voorbeeld",
    publicatiedatum: "2026-12-10T09:00:00+01:00",
    geopendOp: null,
    handelingsperspectief: "informatie_krijgen",
    contexten: [{ urn: "urn:nl:gemeenten:zaak:11234899818" }],
    tekst: "Wij hebben uw aanvraag beoordeeld. In de bijlage leest u het besluit.",
    bijlagen: [
      {
        enkelvoudigInformatieobject: "https://documenten.example.com/api/v1/enkelvoudiginformatieobjecten/c1a0e2b4-1111-4a1a-8a1a-000000000005",
        titel: "Besluit subsidie",
        bestandsnaam: "besluit-subsidie.pdf",
        contentType: "application/pdf",
        bestandsomvang: 235520,
        downloadUrl: `${BASIS}/documenten/c1a0e2b4-1111-4a1a-8a1a-000000000005/download`,
      },
    ],
  },
  {
    klantId: "klant-a",
    uuid: "b1e2c3d4-0002-4a1a-8a1a-000000000002",
    urn: "urn:nl:gemeenten:bericht:b1e2c3d4-0002-4a1a-8a1a-000000000002",
    onderwerp: "Toekomstig bericht",
    afzender: "Gemeente Voorbeeld",
    publicatiedatum: "2099-01-01T09:00:00+01:00",
    geopendOp: null,
    contexten: [],
    tekst: "Nog niet gepubliceerd.",
    bijlagen: [],
  },
  {
    klantId: "klant-a",
    uuid: "b1e2c3d4-0004-4a1a-8a1a-000000000004",
    urn: "urn:nl:gemeenten:bericht:b1e2c3d4-0004-4a1a-8a1a-000000000004",
    onderwerp: "Stuur ons uw offerte",
    afzender: "Gemeente Voorbeeld",
    publicatiedatum: "2026-12-01T14:30:00+01:00",
    geopendOp: null,
    handelingsperspectief: "informatie_geven",
    deadline: "2026-12-15T23:59:59+01:00",
    contexten: [
      { urn: "urn:nl:gemeenten:zaak:11234899818" },
      { urn: "urn:nl:gemeenten:taak:7d1e2f3a-4b5c-4d6e-8f70-112233445566" },
    ],
    tekst: "Wilt u de offerte voor de woningverbetering uploaden? Dat kan via de taak in MijnTaken.",
    referentie: "SUB-2026-0042",
    bijlagen: [],
  },
  {
    klantId: "klant-b",
    uuid: "b1e2c3d4-0003-4a1a-8a1a-000000000003",
    urn: "urn:nl:gemeenten:bericht:b1e2c3d4-0003-4a1a-8a1a-000000000003",
    onderwerp: "Uitnodiging indicatiegesprek",
    afzender: "Gemeente Voorbeeld",
    publicatiedatum: "2026-11-20T10:00:00+01:00",
    geopendOp: null,
    handelingsperspectief: "uitnodiging_voor_afspraak",
    contexten: [{ urn: "urn:nl:gemeenten:zaak:22019283841" }],
    tekst: "Wij nodigen u uit voor een gesprek over uw Wmo-melding.",
    bijlagen: [],
  },
];

const gepubliceerd = (b) => new Date(b.publicatiedatum) <= new Date();
const berichtDetail = zonderKlant;



const zaakDetail = (z) => ({
  ...zonderKlant(z),
  statushistorie: [
    { nummer: 1, titel: z.huidigeStatus, status: "lopend", datum: `${z.datumAanvraag}T09:00:00+01:00` },
  ],
  documenten: [
    {
      uuid: "c1a0e2b4-1111-4a1a-8a1a-000000000002",
      naam: "Ontvangstbevestiging",
      formaat: "application/pdf",
      bestandsgrootte: 118784,
      datum: z.datumAanvraag,
      bron: "organisatie",
      downloadUrl: `${BASIS}/documenten/c1a0e2b4-1111-4a1a-8a1a-000000000002/download`,
      geopendOp: null,
    },
  ],
  contactmomenten: [],
});

function fout(res, status, code, title, detail, instance) {
  res.writeHead(status, { "Content-Type": "application/problem+json", "API-Version": "next" });
  res.end(JSON.stringify({ type: "about:blank", code, title, status, detail, instance }));
}

function json(res, body) {
  res.writeHead(200, { "Content-Type": "application/json", "API-Version": "next" });
  res.end(JSON.stringify(body));
}

function pagina(res, url, alle, weergave = zonderKlant) {
  const page = Number(url.searchParams.get("page") || 1);
  const pageSize = Number(url.searchParams.get("pageSize") || 20);
  if (!(page >= 1) || !(pageSize >= 1 && pageSize <= 100)) {
    return fout(res, 400, "ONGELDIGE_AANVRAAG", "Ongeldige aanvraag", "Ongeldige paginering.", url.pathname);
  }
  const results = alle.slice((page - 1) * pageSize, page * pageSize).map(weergave);
  return json(res, { count: alle.length, next: null, previous: null, results });
}

// Eén record ophalen: 404 als het niet bestaat, 403 als het van een andere burger is.
function detail(res, url, lijst, klantId, naam, weergave) {
  const id = url.pathname.split("/").pop();
  const record = lijst.find((r) => r.uuid === id);
  const lidwoord = naam === "Bericht" ? "dit" : "deze";
  if (!record) {
    const code = `${naam.toUpperCase()}_NIET_GEVONDEN`;
    return fout(res, 404, code, `${naam} niet gevonden`, `Er bestaat geen ${naam.toLowerCase()} met dit uuid.`, url.pathname);
  }
  if (record.klantId !== klantId) {
    return fout(res, 403, "NIET_GEMACHTIGD", `Niet gemachtigd voor ${lidwoord} ${naam.toLowerCase()}`, "Dit record hoort niet bij u.", url.pathname);
  }
  return json(res, weergave(record));
}

const UUID = "[0-9a-f-]{36}";

http
  .createServer((req, res) => {
    const url = new URL(req.url, BASIS);
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    const klantId = burgers[token];
    if (!klantId) {
      return fout(res, 401, "NIET_GEAUTHENTICEERD", "Authenticatie vereist", "Geen geldige toegangstoken meegestuurd.", url.pathname);
    }
    // De enige schrijfactie: een bericht als geopend markeren. Idempotent.
    const geopend = url.pathname.match(new RegExp(`^/berichten/(${UUID})/geopend$`));
    if (geopend && req.method === "POST") {
      const lijst = berichten.filter(gepubliceerd);
      return detail(res, { pathname: `/berichten/${geopend[1]}` }, lijst, klantId, "Bericht", (b) => {
        if (!b.geopendOp) b.geopendOp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
        return berichtDetail(b);
      });
    }
    if (req.method !== "GET") {
      return fout(res, 405, "METHODE_NIET_TOEGESTAAN", "Methode niet toegestaan", "Alleen GET.", url.pathname);
    }

    // Alleen records van de burger uit het token. Er bestaat geen klantId-parameter.
    if (url.pathname === "/zaken") {
      const status = url.searchParams.get("status");
      if (status && !["open", "gesloten"].includes(status)) {
        return fout(res, 400, "ONGELDIGE_AANVRAAG", "Ongeldige aanvraag", "Ongeldige status.", url.pathname);
      }
      return pagina(res, url, zaken.filter((z) => z.klantId === klantId && (!status || z.status === status)));
    }
    if (new RegExp(`^/zaken/${UUID}$`).test(url.pathname)) {
      return detail(res, url, zaken, klantId, "Zaak", zaakDetail);
    }

    if (url.pathname === "/taken") {
      const context = url.searchParams.get("context");
      const status = url.searchParams.get("status");
      if (context && !context.startsWith("urn:")) {
        return fout(res, 400, "ONGELDIGE_AANVRAAG", "Ongeldige aanvraag", "Parameter 'context' moet een URN zijn.", url.pathname);
      }
      return pagina(
        res,
        url,
        taken.filter(
          (t) =>
            t.klantId === klantId &&
            (!context || t.context.urn === context) &&
            (!status || t.status === status),
        ),
      );
    }
    if (new RegExp(`^/taken/${UUID}$`).test(url.pathname)) {
      return detail(res, url, taken, klantId, "Taak", zonderKlant);
    }

    if (url.pathname === "/berichten") {
      const context = url.searchParams.get("context");
      const geopend = url.searchParams.get("geopend");
      if (context && !context.startsWith("urn:")) {
        return fout(res, 400, "ONGELDIGE_AANVRAAG", "Ongeldige aanvraag", "Parameter 'context' moet een URN zijn.", url.pathname);
      }
      if (geopend && !["true", "false"].includes(geopend)) {
        return fout(res, 400, "ONGELDIGE_AANVRAAG", "Ongeldige aanvraag", "Parameter 'geopend' moet true of false zijn.", url.pathname);
      }
      const lijst = berichten
        .filter(
          (b) =>
            b.klantId === klantId &&
            gepubliceerd(b) &&
            (!context || b.contexten.some((c) => c.urn === context)) &&
            (!geopend || (geopend === "true") === (b.geopendOp !== null)),
        )
        .sort((x, y) => new Date(y.publicatiedatum) - new Date(x.publicatiedatum));
      return pagina(res, url, lijst);
    }
    if (new RegExp(`^/berichten/${UUID}$`).test(url.pathname)) {
      return detail(res, url, berichten.filter(gepubliceerd), klantId, "Bericht", berichtDetail);
    }

    fout(res, 404, "NIET_GEVONDEN", "Niet gevonden", "Onbekend pad.", url.pathname);
  })
  .listen(PORT);
