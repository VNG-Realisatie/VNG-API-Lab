# ADR-0009: Bevragen met de HTTP-methode QUERY

- **Status:** Voorgesteld
- **Datum:** 2026-12-15
- **Context:** Verfijnt het endpoint uit [ADR-0003](./0003-begrensde-query-grammatica.md) (`POST /zoek`). De begrensde grammatica zelf blijft staan.

## Context

Onze API's bevragen lijsten nu op drie manieren: `GET` met queryparameters (zaken, taken, gesprekken), `POST /producten/zoek` en `POST /afspraken/opvragen`. Beide vormen hebben een nadeel:

- Bij `GET` staan de filters in de URL, en URL's belanden in logs, caches en browsergeschiedenis. Een zaak-URN of partij hoort daar niet.
- Bij `POST` staan ze in de body, maar een client of proxy kan niet zien dat er niets verandert. Veilig herhalen en cachen kan dan niet vanzelf.

Sinds juni 2026 is er een standaardmethode voor: `QUERY` ([RFC 10008](https://datatracker.ietf.org/doc/rfc10008/)). Die heeft een body zoals `POST`, en is veilig, idempotent en cachebaar zoals `GET`. OpenAPI beschrijft hem vanaf versie 3.2.

## Beslissing

- Een lijst met filters bevraag je met `QUERY /{collectie}`, met de filters als JSON in de body.
- Zolang niet elke client, gateway en firewall `QUERY` doorlaat, biedt de API dezelfde vraag ook aan als `POST /{collectie}/zoek`: zelfde body, zelfde antwoord.
- `GET /{collectie}` mag blijven voor een lijst zonder filters, of met filters die niets over een persoon zeggen (zoals `status`).
- De body is zo simpel mogelijk: een veld per filter. De filtertaal met `all`, `any` en `not` is er alleen voor API's die dat aantoonbaar nodig hebben.

Het herbruikbare bouwblok is [`patterns/query`](../../patterns/query/next.yaml).

## Alternatieven overwogen

- **Alleen `POST /zoek` (ADR-0003 ongewijzigd).** Werkt overal, maar zegt niet dat de vraag veilig is, en elke API kiest een eigen padnaam.
- **`GET` met een body.** Een body bij `GET` heeft geen vastgelegde betekenis; tussenliggende software mag hem weggooien.
- **Alleen `QUERY`, zonder terugval.** Het eindbeeld, maar nu te vroeg: een deel van de tools en waarschijnlijk ook van de infrastructuur kent de methode nog niet.

## Gevolgen

**Positief**
- Eén manier van bevragen voor alle API's, zonder filters in de URL.
- Clients mogen een mislukte vraag veilig herhalen.

**Negatief / risico's**
- Tijdelijk twee ingangen voor dezelfde vraag. De terugval vervalt als `QUERY` breed werkt.
- Een API die `QUERY` beschrijft, moet naar OpenAPI 3.2. Niet elke codegenerator en mockserver kan dat al; Prism 5.16 negeert `query`.
- Een browser stuurt bij `QUERY` naar een andere origin altijd eerst een preflight. De server moet `QUERY` toestaan in `Access-Control-Allow-Methods`.
- Of gateways en firewalls bij gemeenten en leveranciers `QUERY` doorlaten, is nog niet onderzocht.
