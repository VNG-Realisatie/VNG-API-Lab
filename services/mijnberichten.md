# MijnBerichten

| Repository | Status `next` in dit lab |
| --- | --- |
| [Interactie-APIs](https://github.com/VNG-Realisatie/Interactie-APIs/tree/main/apis/rest/berichten) | Lab-voorstel, uitgewerkt door het VNG API lab op basis van het informatiemodel en de use cases van de werkgroep. |

Dit document beschrijft de functionele en technische richting van **MijnBerichten**: berichten
van de overheid aan een inwoner of ondernemer tonen in een MijnOmgeving, zoals de Berichtenbox
van MijnOverheid. Het dient als servicebeschrijving in lijn met de VNG MijnServices standaarden.

## Links

**Toekomstig: MijnBerichten (VNG)**

- API (interactief): [Open MijnBerichten (Scalar)](/?url=/docs/bundled/apis_rest_berichten_next.yaml)
- OpenAPI bron: [apis/rest/berichten/next.yaml](/?file=apis/rest/berichten/next.yaml)
- Gedeeld schema van een bericht: [schemas/berichten/next.json](/?file=schemas/berichten/next.json)
- Gedeelde contextverwijzing (zaak, taak, product): [schemas/context/next.json](/?file=schemas/context/next.json)
- Aansluitprofiel: [aansluitprofielen/mijnberichten/mijnberichten-next.arazzo.yaml](/?file=aansluitprofielen/mijnberichten/mijnberichten-next.arazzo.yaml)

**Domein (werkgroep MijnServices):**

- Informatiemodel: [SIM MijnBerichten](https://vng-realisatie.github.io/MijnBerichten-Respec/) (Ronald Jobse)
- Use cases UC-BRH-01 tot en met 03 en sequencediagrammen: MijnBerichten-pagina in
  mijn-services-documentatie (developer.overheid.nl)

**Huidige situatie: Open VTB (Maykin)**

- Berichten API 0.2.0 (interactief): [Scalar](/?url=/docs/bundled/apis_rest_openvtb-berichten_v0.2.0.yaml)
- OpenAPI bron: [apis/rest/openvtb-berichten/v0.2.0.yaml](/?file=apis/rest/openvtb-berichten/v0.2.0.yaml)
- Aansluitprofiel: [aansluitprofielen/mijnberichten/openvtb.arazzo.yaml](/?file=aansluitprofielen/mijnberichten/openvtb.arazzo.yaml)

## Wat MijnBerichten wel en niet doet

Volgens de werkgroep:

- **MijnBerichten** toont ontvangen communicatie, de inhoud daarvan en de bijlagen.
- De context achter een bericht (aanvraag, besluit, dossier) staat in **MijnZaken**.
- Vraagt een bericht om een handeling (informatie aanleveren, betalen), dan loopt die via
  **MijnTaken**.
- Vragen stellen of reageren op een bericht loopt via **MijnGesprekken**.
- Berichten opstellen en versturen, en interne communicatie, vallen erbuiten.

## Use cases

| Use case | Aanroep |
| --- | --- |
| UC-BRH-01 Berichten raadplegen, met teller van nieuwe berichten | `GET /berichten` en `GET /berichten?geopend=false&pageSize=1` (lees `count`) |
| UC-BRH-02 Bericht openen | `GET /berichten/{uuid}` (of het bericht uit de lijst), daarna `POST /berichten/{uuid}/geopend` |
| UC-BRH-02 Berichten bij een zaak | `GET /berichten?context={urn van de zaak}` |
| UC-BRH-03 Bericht bewaren en terugvinden | `GET /berichten`, gepagineerd; bijlagen via `downloadUrl` |

## Hoe het aansluit op MijnZaken en MijnTaken

| | MijnZaken | MijnTaken | MijnBerichten |
| --- | --- | --- | --- |
| Overzicht | `GET /zaken` | `GET /taken` | `GET /berichten` |
| Detail | `GET /zaken/{uuid}` | `GET /taken/{uuid}` | `GET /berichten/{uuid}` |
| Burger | uit het token | uit het token | uit het token |
| Bij een zaak | `urn` | `?context={urn}` | `?context={urn}` |
| Paginering | `count`, `next`, `previous`, `results` | zelfde | zelfde |
| Fouten | `schemas/fout` | `schemas/fout` | `schemas/fout` |
| Termijn | | `deadline` | `deadline`, zelfde betekenis |
| Schrijven | nee | nee | alleen geopend markeren |

Een bericht kan naar meer dan één context verwijzen (`contexten`), een taak naar één
(`context`). Beide gebruiken dezelfde vorm, uit `schemas/context/next.json`.

## Gedeelde schema's

De inhoud van een bericht staat los van de API in `schemas/berichten/next.json`, met de namen uit
het informatiemodel. Een register of eventstroom kan dat schema gebruiken voor de stand van een
bericht; de API voegt alleen `uuid`, `urn` en voor elke bijlage de weergavegegevens en een
downloadlink toe. Een bijlage is een verwijzing naar een enkelvoudig informatieobject, met
weergavegegevens volgens `patterns/weergavegegevens`, net als een bijlage in MijnGesprekken.

## Uitgangspunten

- **De burger komt uit het token** (`patterns/federated-auth`). Geen BSN of `ontvanger` in de
  URL. Een bericht van een ander geeft `403`.
- **Alleen gepubliceerde berichten.** Een bericht met een publicatiedatum in de toekomst geeft
  de bron niet terug.
- **Eén vorm voor overzicht en detail.** Berichten zijn kort (tekst maximaal 4000 tekens) en
  bijlagen dragen hun weergavegegevens zelf. Het portaal hoeft voor een lijst niets na te halen.
- **Geopend is één keer.** `POST /berichten/{uuid}/geopend` zet `geopendOp` op het eerste
  moment en verandert daarna niet meer. Het staat los van de Berichtenbox van MijnOverheid.
- **Forward compatible.** Clients negeren velden en waarden die ze niet kennen, zoals een nieuw
  `handelingsperspectief`.

## MijnBerichten op een Open VTB-bron

Het aansluitprofiel [`aansluitprofielen/mijnberichten/openvtb.arazzo.yaml`](/?file=aansluitprofielen/mijnberichten/openvtb.arazzo.yaml)
legt vast hoe een MijnOmgeving berichten rechtstreeks uit Open VTB Berichten 0.2 haalt, en hoe
de velden op MijnBerichten landen. Wat het blootlegt:

- **Autorisatie per applicatie.** Net als bij Open VTB Taken is de burger een queryfilter
  (`ontvanger`, met BSN in de URL), geen claim uit het token.
- **De client moet zelf op publicatiedatum filteren** (`publicatiedatum__lte`). Zonder filter
  geeft Open VTB ook berichten die nog niet zichtbaar mogen zijn.
- **Geopend markeren met een tijdstip van de client.** `PATCH /berichten/{uuid}` met
  `geopendOp`; de client kiest het moment en kan het terugzetten naar `null`.
- **Gegevens die een adapter erbij moet zoeken:** de naam van de afzender (Open VTB heeft alleen
  een URN van de verantwoordelijke organisatie), het handelingsperspectief (een extra call naar
  het berichttype) en de weergavegegevens en downloadlink van bijlagen (Documenten API).
- **De spec documenteert alleen `200`.** In het profiel staan statuscodechecks daarom in de
  gedragsmodus op waarschuwing; in de strikte modus zijn ze bekende fouten.

## Open punten

- **`deadline` of `eindmomentHandelingstermijn`.** De API gebruikt `deadline`, zoals MijnTaken.
  Het informatiemodel noemt het Eindmoment handelingstermijn.
- **Afzender.** Het informatiemodel kent alleen de actor die verantwoordelijk is voor het
  berichttype. Voor een portaal met berichten van meer organisaties (zoals MijnOverheid) is een
  leesbare afzender nodig; de API heeft daarom `afzender` als naam.
- **Taken als context.** Een bericht kan naar een taak verwijzen, maar een taak in MijnTaken heeft
  nog geen `urn`.
- **MijnZaken en MijnTaken naar de gedeelde schema's.** `schemas/context/next.json` is nu alleen
  in gebruik bij MijnBerichten. MijnTaken (`TaakContext`) en MijnZaken (`ZaakDocument`) hebben
  nog eigen definities.
