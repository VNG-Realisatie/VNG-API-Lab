# Service beschrijving — MijnTaken

| Repository | Status `next` in dit lab |
| --- | --- |
| [Interactie-APIs](https://github.com/VNG-Realisatie/Interactie-APIs/tree/main/apis/rest/taken) | Lab-voorstel, uitgewerkt door het VNG API lab. |

Dit document beschrijft de functionele en technische specificaties van de **MijnTaken** service.
Het dient als servicebeschrijving en Definition of Done voor implementatie en integratie van
taken binnen een MijnOmgeving, in lijn met de VNG MijnServices standaarden.

## Links

**Toekomstig — MijnTaken (VNG):**

- API (interactief): [Open MijnTaken (Scalar)](/?url=/docs/bundled/apis_rest_taken_next.yaml)
- OpenAPI bron: [apis/rest/taken/next.yaml](/?file=apis/rest/taken/next.yaml)

**Huidige situatie — Open VTB (Maykin):**

Open VTB ontsluit Verzoeken, Taken en Berichten als aparte API's. Binnen MijnTaken is vooral de
Taken-API relevant; Verzoeken en Berichten horen bij aanpalende processen maar staan hier ter referentie
in het lab.

- Taken API (interactief): [Scalar](/?url=/docs/bundled/apis_rest_openvtb-taken_v0.2.0.yaml)
- OpenAPI bron: [apis/rest/openvtb-taken/v0.2.0.yaml](/?file=apis/rest/openvtb-taken/v0.2.0.yaml)
- Verzoeken API (interactief): [Scalar](/?url=/docs/bundled/apis_rest_openvtb-verzoeken_v0.2.0.yaml)
- OpenAPI bron: [apis/rest/openvtb-verzoeken/v0.2.0.yaml](/?file=apis/rest/openvtb-verzoeken/v0.2.0.yaml)
- Berichten API (interactief): [Scalar](/?url=/docs/bundled/apis_rest_openvtb-berichten_v0.2.0.yaml)
- OpenAPI bron: [apis/rest/openvtb-berichten/v0.2.0.yaml](/?file=apis/rest/openvtb-berichten/v0.2.0.yaml)
- Bron: [maykinmedia/open-vtb](https://github.com/maykinmedia/open-vtb)

**Huidige situatie — taken als objecten (Open Object):**

Open Inwoner en de portaaltaak van GZAC/Valtimo slaan taken op als objecten van een objecttype
"taak" in de Objecten API.

- Objecten API (interactief): [Scalar](/?url=/docs/bundled/apis_rest_openobject-objecten_v2.8.0.yaml)
- OpenAPI bron: [apis/rest/openobject-objecten/v2.8.0.yaml](/?file=apis/rest/openobject-objecten/v2.8.0.yaml)

**Overig:**

- Gedeelde foutafhandeling (RFC 7807): [schemas/fout/v0.0.1.json](/?file=schemas/fout/v0.0.1.json)

## Inleiding

Voor veel gemeentelijke diensten ontstaat gedurende de dienstverlening “werk” voor de inwoner of ondernemer:
het aanleveren van bewijsstukken, het invullen van een formulier, het betalen van leges, of het uitvoeren van
een vervolgstap binnen een lopende context (bijv. een zaak).

**MijnTaken** is een service waarmee een MijnOmgeving taken kan tonen en een gebruiker kan begeleiden bij het
uitvoeren ervan — zonder dat de portaal-laag uitvoeringsdata hoeft op te slaan. Taken worden altijd **uitgevoerd
bij de provider**; het portaal toont de taak en verwijst door naar de dienst die hem uitvoert.

In implementaties kan **OpenVTB** van Maykin worden gebruikt als component voor het registreren en
ontsluiten van verzoeken, taken en berichten. OpenVTB is daarmee een relevante referentieimplementatie
en tool in het MijnTaken-landschap, maar het MijnTaken-contract blijft implementatie-onafhankelijk:
andere providers kunnen hetzelfde contract ook aanbieden.

## Uitgangspunten

- **Identiteit buiten scope van dit contract**: authenticatie/identificatie van de eindgebruiker verloopt via een
  externe IdP (bijv. DigiD/eHerkenning); de MijnTaken API beschrijft het **functionele contract** tussen portaal
  en provider.
- **Common Ground**: gegevens blijven bij de bron; het portaal is een weergave- en interactielaag, geen register.
- **Implementatie-onafhankelijk contract**: het contract beschrijft wat een MijnTaken provider levert.
  OpenVTB kan deze providerrol invullen, maar is geen verplichte afhankelijkheid voor het portaal.
- **Data-minimalisatie**: een taak bevat alleen wat het portaal toont en één link; formulier-, upload- en
  betaalgegevens blijven bij de dienst die de taak uitvoert.
- **Registratie bij de bron/provider**: proces- of afhandelcomponenten registreren taken bij de
  provider, bijvoorbeeld in OpenVTB. Het portaal raadpleegt en toont taken, maar beheert de taak niet
  als eigen bron.
- **Extensibility / forward compatibility**: nieuwe velden en statussen mogen worden toegevoegd; clients negeren
  wat ze niet kennen.
- **Context via URN**: taken kunnen gekoppeld zijn aan een context (`context.urn`, optioneel `canonicalUrl`) zodat
  portalen context-navigatie kunnen bieden. De URN is dezelfde als `urn` op de zaak in MijnZaken, dus "taken bij
  deze zaak" is `GET /taken?context={urn}`.
- **Privacy by design**: de burger komt uit het token; in de querystring staan alleen filters (status, context-URN),
  nooit identificerende gegevens zoals BSN of klantId.

## Uitgangspunten voor “pilot / eerste implementaties”

- Portaal toont taken en verwijst voor de uitvoering door naar `canonicalUrl`.
- Taakuitvoering blijft bij provider; portaal houdt hooguit “returnUrl” (navigatiecontext) bij.
- Providers leveren bij elke taak een `canonicalUrl`.
- Eerste implementaties kunnen OpenVTB gebruiken als takenprovider of als broncomponent achter een
  provider-adapter. Daarbij wordt getoetst of status, contextkoppeling, verloopdatum en
  de link naar de uitvoering voldoende zijn voor de MijnOmgeving.

## NL Design System

De presentatie en interactie in de MijnOmgeving volgt bij voorkeur de NL Design System richtlijnen.

## Use-cases

- **Takenoverzicht**: gebruiker opent MijnTaken; portaal haalt context op en toont takenlijst.
- **Taakdetail**: gebruiker kiest een taak of volgt een deeplink; portaal toont titel, toelichting, deadline en de knop „Uitvoeren”.
- **Taak registreren**: een proces- of afhandelcomponent maakt een taak aan bij de provider
  (bijv. OpenVTB), inclusief context, status, verloopdatum en de link naar de uitvoering.
- **Taak lifecycle beheren**: de provider of het aanmakende proces verwerkt, sluit of laat taken
  verlopen wanneer zij niet langer geldig zijn.
- **Taak uitvoeren**:
  - **Redirect** naar `canonicalUrl`, met een `returnUrl` terug naar het portaal.

## Capabilities

| Capability                                  | Toelichting                                                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Bieden van interactieve dienstverlening** | Portaal biedt een gepersonaliseerde ervaring op basis van ingelogde identiteit en context. |
| **Overzicht en inzage bieden van taken**    | Portaal toont open/afgeronde taken met deadline/context en begeleidt uitvoering.           |
| **Registreren en beheren van taken**        | Provider legt taken vast, bewaakt status/verloop en koppelt waar mogelijk aan zaak/product. |
| **Uitvoering bij de provider**              | Provider is bronhouder van uitvoeringslogica en uitvoeringsdata; portaal faciliteert.      |

## Bedrijfsobjectenmodel (conceptueel)

| Bedrijfsobject | Definitie                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| **TAAK**       | Afgebakend stuk werk dat iemand moet/kan doen, vaak gekoppeld aan een context (zaak/product/dossier). |
| **CONTEXT**    | Het onderwerp/anker waarbinnen taken bestaan (bijv. ZAAK, PRODUCT), geïdentificeerd met een URN.      |
| **UITVOERING** | De dienst waar de burger de taak doet. MijnTaken kent alleen de link ernaartoe (`canonicalUrl`).       |
| **VERWERKER TAAK ID** | Optionele identifier waarmee de verwerkende applicatie een taak kan relateren aan de eigen administratie. |

## Informatiearchitectuur (hoog niveau)

- **MijnOmgeving (portaal)**: presenteert taken, verwijst door naar de uitvoering, beheert return-navigatie.
- **MijnTaken provider**: levert taken met titel, status, deadline, context en een link naar de uitvoering.
  De provider beheert taakstatus, verloop en verwijzingen naar bronprocessen.
- **OpenVTB (Maykin)**: open-source component voor Verzoeken, Taken en Berichten. Kan worden ingezet
  als takenregister/provider of als broncomponent achter een MijnTaken-adapter.
- **Proces- of afhandelcomponent**: maakt taken aan bij de provider, bijvoorbeeld wanneer een inwoner
  extra informatie moet leveren, een document moet uploaden of een betaling moet doen.
- **Identity provider (IdP)**: levert geverifieerde identiteit aan portaal (buiten scope van dit contract).

## Standaarden

- Nederlandse API Strategie / REST design rules (repo-linting via Spectral)
- OAuth 2.0 / Bearer tokens (deployment-specifiek; contract beschrijft het functionele model)
- OpenAPI specificatie: zie [apis/rest/taken/next.yaml](/?file=apis/rest/taken/next.yaml)
- Foutafhandeling: RFC 7807 via [schemas/fout/v0.0.1.json](/?file=schemas/fout/v0.0.1.json)
- Open VTB (Maykin): [Taken](/?url=/docs/bundled/apis_rest_openvtb-taken_v0.2.0.yaml),
  [Verzoeken](/?url=/docs/bundled/apis_rest_openvtb-verzoeken_v0.2.0.yaml),
  [Berichten](/?url=/docs/bundled/apis_rest_openvtb-berichten_v0.2.0.yaml) — referentie-implementaties
  in dit lab

## API’s & patronen

### Overzicht ophalen

- Endpoint: **`GET /taken`**
- Filters (allemaal optioneel): `context` (URN van zaak, product of dossier), `status`, `page`, `pageSize`
- Geen `klantId`: de provider leidt de burger af uit het token (`patterns/federated-auth`)
- Output: `{count, next, previous, results}` met `Taak`-objecten, dezelfde envelop als MijnZaken

Eerder gebruikte dit contract `POST /context/zoek` met `klantId` en `include` in de body. Dat is vervangen:
met de burger uit het token staat er niets identificerends meer in de request, en het `include`-mechanisme
had maar één type.

### Relatie tot OpenVTB

OpenVTB is een Maykin-component voor het registreren en ontsluiten van Verzoeken, Taken en
Berichten. Binnen MijnTaken kan OpenVTB de rol van takenprovider vervullen, of als onderliggende
bron worden gebruikt door een provider die het MijnTaken-contract aanbiedt.

De MijnTaken API blijft het portaalcontract. Portalen hoeven dus niet te weten of een provider
OpenVTB, een eigen takenregister of een adapter bovenop een procesapplicatie gebruikt. Wel moet
een OpenVTB-gebaseerde implementatie aantonen dat de vereiste velden en gedragingen beschikbaar
zijn: taakstatus, verloopdatum, contextkoppeling, link naar de uitvoering, detailopvraag en een
stabiele relatie met de verwerkende applicatie.

### MijnTaken op een Open VTB-bron

Het aansluitprofiel [`aansluitprofielen/mijntaken/openvtb.arazzo.yaml`](/?file=aansluitprofielen/mijntaken/openvtb.arazzo.yaml)
legt vast hoe een MijnOmgeving taken rechtstreeks uit Open VTB 0.2 haalt (`GET /externetaken`
met `isToegewezenAan` en `isGerelateerdAan`) en hoe de velden op MijnTaken landen. Wat het
profiel blootlegt:

- Open VTB autoriseert per applicatie. De burger is een queryfilter met BSN in de URL, geen
  claim uit het token. Een adapter (of de bron zelf) moet burger-gebonden tokens afdwingen.
- Alleen een `urltaak` heeft een link om de taak uit te voeren (`uitvraagLink`). Voor een
  `betaaltaak` en een `formuliertaak` moet de adapter `canonicalUrl` zelf maken.
- Statussen verschillen: `uitgevoerd` en `verwerkt` worden `afgerond`, `niet_uitgevoerd` en
  `afgebroken` worden `geannuleerd`.

### MijnTaken op een Objecten API-bron

Het aansluitprofiel [`aansluitprofielen/mijntaken/objecten.arazzo.yaml`](/?file=aansluitprofielen/mijntaken/objecten.arazzo.yaml)
legt vast hoe een MijnOmgeving taakobjecten leest (`GET /objects?type=...&data_attr=...`) en hoe
de velden op MijnTaken landen. Wat het blootlegt:

- Ook hier autoriseert de bron per applicatie en per objecttype. De burger is een filter op de
  inhoud van het object, met het BSN in de URL.
- De koppeling naar de zaak is een uuid, geen URN. Een adapter moet de URN uit MijnZaken maken.
- Open Inwoner (commit `5f4b021`, met `objects-api-client-django` 0.5.0) haalt alle objecten
  van het taak-objecttype op en filtert pas daarna op BSN, in het portaal. Het portaal krijgt
  dus taken van andere burgers binnen, en leest alleen de eerste pagina. Het profiel filtert
  daarom in de bron, met `data_attr`.

### Twee-staps flow (lijst → detail)

1. **Zoek/overzicht**: `GET /taken`
2. **Detail**: `GET /taken/{uuid}` (zelfde vorm als in de lijst; voor deeplinks en actuele status)

### Uitvoering: altijd via een link

Het portaal gebruikt `canonicalUrl` en voegt een `returnUrl` toe. MijnTaken bevat geen
formuliervelden, uploadregels of betaalgegevens: een taak is een verwijzing, geen uitvoering. Er is
ook geen taaktype: de titel zegt wat er moet gebeuren en de knop heet altijd „Uitvoeren”.

| Soort       | Waar de uitvoering hoort                                                        |
| ----------- | ------------------------------------------------------------------------------- |
| Formulier   | Formulierendienst, met een eigen standaard voor definitie, antwoorden, indienen |
| Upload      | Documenten API (informatieobject), net als bijlagen bij MijnGesprekken          |
| Betaling    | Betaaldienst; bedrag en kenmerk liggen daar vast, niet in de URL                |

Afronden gebeurt bij de dienst die de taak uitvoert. Die meldt dat aan de provider (buiten dit contract). Het portaal ziet
de nieuwe status via `GET /taken`.

### Lifecycle en verantwoordelijkheid

Het portaal is verantwoordelijk voor tonen en navigeren. De provider
of het aanmakende proces is verantwoordelijk voor het registreren, actualiseren, sluiten en laten
verlopen van taken. Taken worden waar mogelijk gekoppeld aan een hoofdobject zoals een zaak of
product, zodat beheer, archivering en opschoning uitvoerbaar blijven.

## BPMN user flows

Overzicht laden (context zoeken)

<div class="bpmn-embed" data-bpmn-title="MijnTaken — Overzicht laden (context zoeken)" data-bpmn-src="/bpmn/mijntaken-overzicht.bpmn"></div>

Taak uitvoeren (detail + lokaal vs redirect)

<div class="bpmn-embed" data-bpmn-title="MijnTaken — Taak uitvoeren (detail + lokaal vs redirect)" data-bpmn-src="/bpmn/mijntaken-uitvoeren.bpmn"></div>

Losse bestanden:

- [mijntaken-overzicht.bpmn](/?file=bpmn/mijntaken-overzicht.bpmn)
- [mijntaken-uitvoeren.bpmn](/?file=bpmn/mijntaken-uitvoeren.bpmn)

## Informatiebeveiliging en privacy (richtinggevend)

- **Doelbinding**: taken worden getoond/uitgevoerd voor dienstverlening; geen hergebruik voor andere doelen.
- **Dataminimalisatie**: een taak bevat geen uitvoeringsgegevens, alleen een link.
- **Logging**: voorkom het loggen van request bodies met identificerende gegevens; log minimaal en doelgericht.
- **Vertrouwensrelatie**: portaal en provider moeten afspraken hebben over autorisatie, audit en misbruikpreventie
  (deployment/implementatieprofiel naast dit contract).
- **Archief en audit**: taken kunnen onderdeel zijn van de communicatie tussen overheid en klant.
  Implementaties moeten bepalen welke taakgegevens archiefwaardig zijn en hoe taakstatussen later
  herleidbaar blijven.

## Beheer

- **Eigenaarschap**: provider is bronhouder van taken en uitvoering; portaal beheert presentatie/UX.
  Bij een OpenVTB-implementatie ligt het technisch beheer van het VTB-register bij de partij die
  OpenVTB exploiteert.
- **Lifecycle**: taken kunnen ontstaan/verdwijnen op basis van bronprocessen. De provider bewaakt
  status, verloopdatum en sluiting; het portaal hoort robuust om te gaan met ontbrekende/nieuwe
  velden (forward compatible).
- **Definition of Done voor implementaties**:
  - Taken kunnen via het MijnTaken-contract als lijst en per stuk worden opgehaald.
  - Elke taak heeft een titel, status en `canonicalUrl`, en waar mogelijk een context.
  - De verantwoordelijkheden tussen portaal, provider, OpenVTB of andere broncomponenten zijn
    vastgelegd.
  - Lifecycle, archivering, logging en autorisatie zijn ingericht buiten de portaal-laag.
