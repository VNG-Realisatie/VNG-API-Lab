/**
 * Live-mock voor de Gesprekken API (`apis/rest/gesprekken/next.yaml`).
 *
 * Prism kan geen Server-Sent Events serveren en onthoudt niets. Voor de
 * MijnOverheid-demo vangt deze module daarom twee routes af vóór Prism:
 *
 * - `POST /gespreksbijdragen` maakt een bijdrage aan (alleen in geheugen) en
 *   publiceert `nl.vng.gesprekken.gespreksbijdrage.aangemaakt`. Na een paar
 *   seconden volgt de automatische ontvangstbevestiging van de gemeente
 *   (`automatisch: true`), net als in de MijnGesprekken-PoC.
 * - `GET /events` levert die events als SSE-stroom, met `aanleidingZaak` en
 *   `gesprek` als filter en een ping elke 30 seconden.
 *
 * De rest (lijsten, details) blijft Prism met de voorbeelden uit de spec.
 * Alles staat in geheugen en is weg na een herstart: het is een mock.
 */
const crypto = require("crypto");
const express = require("express");

const BASE = "/apis/rest/gesprekken/next";
const SOURCE = "https://gesprekken.example.com/api/v1";

// Zelfde gesprek en deelnames als de voorbeelden in de spec (GET /gesprekken/{uuid}).
const BEKENDE_GESPREKKEN = {
  [`${SOURCE}/gesprekken/6b1f0c2e-3a4d-4e5f-8a9b-0c1d2e3f4a51`]: {
    aanleidingZaak: "https://zaken.example.com/api/v1/zaken/550e8400-e29b-41d4-a716-446655440000",
    gemeenteDeelname: `${SOURCE}/gespreksdeelnames/7c2a1d3f-4b5e-4f6a-9b0c-1d2e3f4a5b62`,
  },
};

const AUTO_ANTWOORD =
  "Hartelijk dank voor uw bericht. Wij hebben het in goede orde ontvangen.\n\n" +
  "Wij streven ernaar om binnen 2 werkdagen te reageren.\n\n" +
  "Met vriendelijke groet,\nGemeente Demodam";

function problem(res, status, code, title, detail) {
  res.status(status).type("application/problem+json").json({
    type: "about:blank",
    code,
    title,
    status,
    detail,
  });
}

function registerGesprekkenLive(app) {
  const subscribers = new Set();
  let sequence = Date.now();

  function publish(type, gesprekUrl, data) {
    sequence += 1;
    const bekend = BEKENDE_GESPREKKEN[gesprekUrl];
    const event = {
      specversion: "1.0",
      id: crypto.randomUUID(),
      source: SOURCE,
      type,
      subject: gesprekUrl,
      time: new Date().toISOString(),
      sequence: String(sequence),
      datacontenttype: "application/json",
      ...(bekend ? { aanleidingzaak: bekend.aanleidingZaak } : {}),
      data,
    };
    const frame = `id: ${sequence}\nevent: ${type}\ndata: ${JSON.stringify(event)}\n\n`;
    for (const sub of subscribers) {
      if (sub.gesprekken.length && !sub.gesprekken.includes(gesprekUrl)) continue;
      if (sub.aanleidingZaak && sub.aanleidingZaak !== event.aanleidingzaak) continue;
      sub.res.write(frame);
    }
  }

  function bijdrage({ gesprek, verzender, tekst, automatisch, isReactieOp, bijlagen }) {
    const uuid = crypto.randomUUID();
    return {
      uuid,
      url: `${SOURCE}/gespreksbijdragen/${uuid}`,
      automatisch,
      leveringsmoment: new Date().toISOString(),
      verzender,
      tekstGespreksBijdrage: tekst,
      gesprek,
      isReactieOp: isReactieOp || null,
      bijlagen: bijlagen || [],
    };
  }

  function publishBijdrage(b) {
    publish("nl.vng.gesprekken.gespreksbijdrage.aangemaakt", b.gesprek, {
      resourceId: b.url,
      schema: "Gespreksbijdrage",
      resourceData: b,
    });
  }

  app.get(`${BASE}/events`, (req, res) => {
    if (!req.headers.authorization) {
      return problem(res, 401, "NIET_GEAUTHENTICEERD", "Authenticatie vereist", "Geen geldige toegangstoken meegestuurd.");
    }
    const gesprek = req.query.gesprek;
    const sub = {
      res,
      gesprekken: Array.isArray(gesprek) ? gesprek : gesprek ? [gesprek] : [],
      aanleidingZaak: req.query.aanleidingZaak || null,
    };
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write(": verbonden\n\n");
    subscribers.add(sub);
    const ping = setInterval(() => res.write(": ping\n\n"), 30000);
    req.on("close", () => {
      clearInterval(ping);
      subscribers.delete(sub);
    });
  });

  app.post(`${BASE}/gespreksbijdragen`, express.json({ limit: "100kb" }), (req, res) => {
    if (!req.headers.authorization) {
      return problem(res, 401, "NIET_GEAUTHENTICEERD", "Authenticatie vereist", "Geen geldige toegangstoken meegestuurd.");
    }
    const body = req.body || {};
    const tekst = typeof body.tekstGespreksBijdrage === "string" ? body.tekstGespreksBijdrage.trim() : "";
    const verzender = body.verzender?.gespreksdeelname;
    if (!body.gesprek || !tekst || tekst.length > 5000 || !verzender) {
      return problem(
        res,
        400,
        "ONGELDIGE_INVOER",
        "Ongeldige invoer",
        "Verplicht: gesprek, tekstGespreksBijdrage (1 tot 5000 tekens) en verzender.gespreksdeelname.",
      );
    }
    const b = bijdrage({
      gesprek: body.gesprek,
      verzender,
      tekst,
      automatisch: false,
      isReactieOp: body.isReactieOp,
      bijlagen: body.bijlagen,
    });
    res.status(201).json(b);
    publishBijdrage(b);

    const bekend = BEKENDE_GESPREKKEN[body.gesprek];
    if (bekend && verzender !== bekend.gemeenteDeelname) {
      setTimeout(() => {
        publishBijdrage(
          bijdrage({
            gesprek: body.gesprek,
            verzender: bekend.gemeenteDeelname,
            tekst: AUTO_ANTWOORD,
            automatisch: true,
            isReactieOp: b.url,
          }),
        );
      }, 2500);
    }
  });
}

module.exports = { registerGesprekkenLive };
