# Agent Notes

Quick orientation for AI agents working on this repo.

## Huisregels (lees dit eerst)

Regel 1, 2, 3 en 5 worden in CI afgedwongen door `scripts/check-versions.mjs`. Een PR die ze breekt, faalt.

1. **Benoemde versies zijn onveranderlijk.** Bestanden als `apis/rest/*/v0.2.0.yaml`, `schemas/*/v0.0.1.json` en `patterns/*/v0.0.1.yaml` wijzig, hernoem of verwijder je nooit. Elke wijziging gaat naar `next.yaml` of `next.json` in dezelfde map. Bestaat er nog geen `next`, kopieer dan de laatste versie.
2. **Geimporteerde registers bewerk je niet.** Mappen onder `apis/rest/` die beginnen met `zgw-`, `haalcentraal-`, `openvtb-`, `openobject-`, `openproduct-`, `openklant-` of `openplan-` zijn ongewijzigde kopieen van bestaande API's. Een nieuwe bronversie is een nieuw bestand. Een fout in zo'n spec meld je bij de bron.
3. **Een benoemde versie verwijst nooit naar `next`.** Alleen `next`-bestanden mogen naar andere `next`-bestanden verwijzen.
4. **Werkgroep-ontwerpen wijzig je alleen in overleg.** MijnAgenda (`apis/rest/agenda`) en MijnZaken (`apis/rest/zaken`) hebben een werkgroep als eigenaar. Geef feedback via een issue, of stem de wijziging eerst af.
5. **Elke wijziging aan `next` staat in de changelog.** Schrijf in `CHANGELOG.md` in dezelfde map, onder `## Nog niet uitgebracht`, in een regel en in gewone taal wat er verandert (geen commitbericht, maar wat een lezer van de spec moet weten). Bestaat de changelog nog niet, maak hem aan. Alleen een typfout of opmaak mag zonder; dan krijgt de PR het label `geen-changelog`.
6. **Stel een release voor.** Staan er onder `Nog niet uitgebracht` wijzigingen die in een werkgroep of PR zijn afgesproken, noem dan in je antwoord dat een release kan (`pnpm release <map>`) en welke afhankelijkheden eerst moeten (`--dry-run` laat dat zien). Breng niet zelf uit zonder dat iemand erom vraagt.
7. **Verwijs naar benoemde versies.** In issues, PR-teksten en werkgroepstukken link je naar `vX.Y.Z`, niet naar `next`. Alleen `next`-bestanden verwijzen naar andere `next`-bestanden.
8. **Een PR heeft een soort.** Imports, specwijzigingen en demo-code (`mijnoverheid/`, `docs/src/`) gaan in aparte PR's. Grote, gemengde PR's blokkeren alle andere.

Controleer lokaal voor je pusht:

```bash
pnpm check           # versiebewaker (ook changelog bij next), $ref-check, schema's, links
pnpm lint            # Spectral: Mijn-API's in next streng, de rest alleen fouten
pnpm lint:patronen   # Spectral op de patronen (in een OpenAPI-wrapper)
```

## What this repo is

VNG API lab: OpenAPI specs (`apis/`), shared JSON schemas (`schemas/`), reusable patterns (`patterns/`), and a static React portal (`docs/`) that renders them via Scalar + ReSpec.

## Architecture in one diagram

```
+----------------------------+        +-------------------------------+
|  Netlify (static)          |        |  Fly.io (always-on, ams)      |
|  vng-interactie-apis       |        |  vng-interactie-mocks         |
|  - React portal (docs/)    |        |  - Express gateway :4010      |
|  - Bundled specs           |        |  - 8x Prism procs :5000-5007  |
|  - ReSpec HTML/PDF         |        |  (one per OpenAPI spec)       |
+--------------+-------------+        +---------------+---------------+
               |                                      ^
               |  Scalar "Try it" requests            |
               +------------------------------------- +
                  (hostname-switched in ScalarView.jsx)
```

`docs/src/ScalarView.jsx` picks the mock URL based on `window.location.hostname`:
- localhost → `http://127.0.0.1:${VITE_MOCK_GATEWAY_PORT}` (default: 41837; configured via `.env.development`)
- anything else → `https://vng-interactie-mocks.fly.dev`

## Mock server (Fly.io)

- Code: `scripts/mock-all.js` — Express gateway that proxies `/apis/<spec-path>` to a Prism subprocess per spec.
- Container: `Dockerfile` (node:22-alpine). Must `COPY apis schemas patterns` because specs `$ref` into all three.
- Config: `fly.toml`. `min_machines_running = 1` (always-on). Do not flip back to auto-stop — Prism's cold start (~10s) exceeds Fly proxy's reachability timeout (~8s), causing the first request after idle to fail.
- Fly env (`fly.toml`): `MOCK_GATEWAY_PORT=4010`, `MOCK_SPEC_GLOB=apis/**/next.yaml`. Gateway bindt meteen op `0.0.0.0:4010` met `/health`; Prism start daarna op de achtergrond.
- Deploy: `.github/workflows/fly-deploy.yml` deployt nadat de CI op `main` is geslaagd. Manual: `fly deploy`. Logs: `fly logs`.

## Local dev

```bash
pnpm install
pnpm dev   # runs portal (VITE_PORT) + mocks (MOCK_GATEWAY_PORT) + ReSpec generation
```

## When you change things

- **Adding a new OpenAPI spec under `apis/`**: nothing else to do — `mock-all.js` globs `apis/**/*.{yaml,yml}` and assigns Prism ports automatically. Just check `fly logs` after deploy that it started.
- **Spec `$ref`s a new top-level dir**: update `Dockerfile` to `COPY` it, otherwise Prism will `ENOENT` and the readiness gate hangs.
- **Touching `mock-all.js`, `Dockerfile`, or `fly.toml`**: a green CI run on `main` redeploys Fly automatically.
- **Touching the portal**: Netlify auto-deploys from `main`.

## Gotchas hit before

- Prism's `npx`-based spawn fails silently on alpine; we invoke `./node_modules/.bin/prism` directly.
- `stdio: "ignore"` hid Prism resolver errors; stderr is now `inherit`ed so failures show up in `fly logs`.
- Three legacy specs still hardcode `http://127.0.0.1:4010/...` in their `servers:` block (`apis/rest/{taken,resources,zaakchat}/v0.0.1.yaml`). Scalar overrides this at runtime via `VITE_MOCK_GATEWAY_PORT`, but raw consumers see a dead URL.
