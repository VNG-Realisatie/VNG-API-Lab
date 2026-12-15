# Wijzigingen: MijnGesprekken API

Wat er per versie verandert. `next` is de werkversie: wat daar al in staat maar nog in geen benoemde versie, staat onder "Nog niet uitgebracht". Schrijf daar een regel bij in dezelfde PR als je wijziging aan `next`; de versiebewaker controleert dat. `pnpm release` maakt er bij een release de kop van de nieuwe versie van.

## Nog niet uitgebracht

Let op: `v0.3.0` is het model van 30 september (vastgelegd op 24 november 2026). `next` bouwt voort op het ontwerp uit PR #47 en wijkt daar dus flink van af.

- Eventstroom `GET /events` (snapshot plus SSE, `patterns/event-stream`), met een schema per eventtype.
- Een bijdrage redigeren: `POST /gespreksbijdragen/{uuid}/redigeren`.
- `POST /gesprekken/zoek` vervalt. Filteren gaat met queryparameters op `GET /gesprekken`, nu ook op `aanleidingZaak` en `aanleidingPlan`; de filters op naam, e-mailadres, BSN, RSIN, KvK- en vestigingsnummer van een deelname vervallen.
- Paginering met een cursor (`patterns/pagination`) in plaats van `page`.
- Foutmeldingen volgens `schemas/fout`.
- De lijst geeft `GesprekInLijst`, met `laatsteBijdrage` (`patterns/weergavegegevens`).
- Een gesprek heeft minimaal één aanleiding; een zaak is de aanbevolen aanleiding (24 november 2026).
- Events zijn commits: de data van elk event is een JSONCommit en het type noemt de handeling (24 november 2026).
- Voorbeelden bij de lijst van gesprekken: een open en een gesloten gesprek bij dezelfde zaak (3 december 2026).

## Eerder

Uitgebracht: `v0.2.1`, `v0.3.0`. Wat daarin veranderde, staat in de git-geschiedenis van deze map; deze changelog begint na `v0.3.0`.
