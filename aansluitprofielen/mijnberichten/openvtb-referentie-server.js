// Minimale Open VTB Berichten API 0.2.0 (alleen de calls uit openvtb.arazzo.yaml), om het
// Open VTB-aansluitprofiel voor MijnBerichten te kunnen draaien zonder Open VTB. Twee standen,
// zoals bij mijntaken/openvtb-referentie-server.js:
//
//   AUTORISATIE=applicatie  zoals Open VTB 0.2 nu werkt: één token ziet alle berichten, de
//                           burger is alleen een queryfilter (ontvanger). De
//                           autorisatieworkflows falen.
//   AUTORISATIE=burger      het token hoort bij één burger en de bron (of een adapter)
//                           dwingt dat af. Alle workflows slagen.
//
//   AUTORISATIE=burger node aansluitprofielen/mijnberichten/openvtb-referentie-server.js
//   (poort via PORT, standaard 4025)

const http = require("http");

const PORT = process.env.PORT || 4025;
const MODUS = process.env.AUTORISATIE || "applicatie";
const BASIS = `http://127.0.0.1:${PORT}`;

const tokens = {
  "token-a": "urn:nld:brp:bsn:111222333",
  "token-b": "urn:nld:brp:bsn:999993653",
};

const berichtType = {
  url: `${BASIS}/berichttypen/5e6f7a8b-0000-4000-8000-00000000bbbb`,
  urn: "urn:nld:gemeentevoorbeeld:berichttype:uuid:5e6f7a8b-0000-4000-8000-00000000bbbb",
  uuid: "5e6f7a8b-0000-4000-8000-00000000bbbb",
  bijlageTypen: [],
  handelingsPerspectief: "informatie_krijgen",
  mijnOverheidBerichtenbox: true,
  mijnOverheidBerichtenboxType: "BESLUIT",
  verantwoordelijkeOrganisatie: "urn:nld:oin:00000001234567890000",
};

function bericht(ontvanger, uuid, onderwerp, publicatiedatum, zaakUrn, bijlagen) {
  return {
    url: `${BASIS}/berichten/${uuid}`,
    urn: `urn:nld:gemeentevoorbeeld:bericht:uuid:${uuid}`,
    uuid,
    onderwerp,
    tekst: "Wij hebben uw aanvraag beoordeeld. In de bijlage leest u het besluit.",
    publicatiedatum,
    referentie: "",
    ontvanger,
    geopendOp: null,
    berichtType: berichtType.url,
    berichtTypeUrn: berichtType.urn,
    isGerelateerdAan: [{ urn: zaakUrn }],
    einddatumHandelingsTermijn: null,
    bijlagen,
  };
}

const berichten = [
  bericht(
    tokens["token-a"],
    "a1b2c3d4-0001-4000-8000-000000000001",
    "Besluit op uw aanvraag subsidie",
    "2026-12-10T09:00:00+01:00",
    "urn:nld:gemeentevoorbeeld:zaak:zaaknummer:ZAAK-2024-0001",
    [
      {
        informatieObject: "urn:nld:gemeentevoorbeeld:informatieobject:uuid:c1a0e2b4-1111-4a1a-8a1a-000000000005",
        omschrijving: "Besluit subsidie",
      },
    ],
  ),
  bericht(
    tokens["token-a"],
    "a1b2c3d4-0004-4000-8000-000000000004",
    "Stuur ons uw offerte",
    "2026-12-01T14:30:00+01:00",
    "urn:nld:gemeentevoorbeeld:zaak:zaaknummer:ZAAK-2024-0001",
    [],
  ),
  bericht(
    tokens["token-a"],
    "a1b2c3d4-0002-4000-8000-000000000002",
    "Nog niet gepubliceerd",
    "2099-01-01T09:00:00+01:00",
    "urn:nld:gemeentevoorbeeld:zaak:zaaknummer:ZAAK-2024-0001",
    [],
  ),
  bericht(
    tokens["token-b"],
    "a1b2c3d4-0003-4000-8000-000000000003",
    "Uitnodiging indicatiegesprek",
    "2026-11-20T10:00:00+01:00",
    "urn:nld:gemeentevoorbeeld:zaak:zaaknummer:ZAAK-2024-0002",
    [],
  ),
];

// Filters op URN-velden matchen op een volledig segment van de URN (zie de Open VTB-spec).
const segmentMatch = (urn, waarde) => {
  const delen = waarde.split(":");
  const urnDelen = urn.split(":");
  for (let i = 0; i + delen.length <= urnDelen.length; i++) {
    if (delen.every((d, j) => urnDelen[i + j] === d)) return true;
  }
  return false;
};

function antwoord(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function leesBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (d) => (data += d));
    req.on("end", () => {
      try {
        resolve(JSON.parse(data || "{}"));
      } catch {
        resolve(null);
      }
    });
  });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, BASIS);
    const token = (req.headers.authorization || "").replace(/^Token /, "");
    const burgerUitToken = tokens[token];
    if (!burgerUitToken) {
      return antwoord(res, 401, { detail: "Authenticatiegegevens zijn niet opgegeven." });
    }
    const magZien = (b) => MODUS === "applicatie" || b.ontvanger === burgerUitToken;

    if (url.pathname === "/berichten" && req.method === "GET") {
      const p = url.searchParams;
      const lte = p.get("publicatiedatum__lte");
      const isnull = p.get("geopendOp__isnull");
      const resultaten = berichten.filter(
        (b) =>
          magZien(b) &&
          (!p.get("ontvanger") || segmentMatch(b.ontvanger, p.get("ontvanger"))) &&
          (!p.get("isGerelateerdAan") || b.isGerelateerdAan.some((g) => segmentMatch(g.urn, p.get("isGerelateerdAan")))) &&
          (!lte || new Date(b.publicatiedatum) <= new Date(lte)) &&
          (!isnull || (isnull === "true") === (b.geopendOp === null)),
      );
      return antwoord(res, 200, { count: resultaten.length, next: null, previous: null, results: resultaten });
    }

    const match = url.pathname.match(/^\/berichten\/([0-9a-f-]{36})$/);
    if (match) {
      const b = berichten.find((b) => b.uuid === match[1] && magZien(b));
      if (!b) return antwoord(res, 404, { detail: "Niet gevonden." });
      if (req.method === "GET") return antwoord(res, 200, b);
      if (req.method === "PATCH") {
        const body = await leesBody(req);
        if (!body) return antwoord(res, 400, { detail: "Ongeldige JSON." });
        if ("geopendOp" in body) b.geopendOp = body.geopendOp;
        return antwoord(res, 200, b);
      }
      return antwoord(res, 405, { detail: "Methode niet toegestaan." });
    }

    if (url.pathname === `/berichttypen/${berichtType.uuid}` && req.method === "GET") {
      return antwoord(res, 200, berichtType);
    }

    antwoord(res, 404, { detail: "Niet gevonden." });
  })
  .listen(PORT);
