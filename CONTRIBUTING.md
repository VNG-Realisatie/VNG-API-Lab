# Bijdragen aan VNG API Standaarden

Welkom! Dit repository is de centrale plek voor API-harmonisatie binnen de Nederlandse gemeenten. Om de kwaliteit en herbuikbaarheid te waarborgen, hanteren we een gestructureerd proces.

## Wijzigingen voorstellen

Wil je een API, schema of patroon wijzigen? Gebruik dan GitHub als centrale plek voor afstemming en review:

- Repository: https://github.com/VNG-Realisatie/VNG-API-Lab
- Issues: https://github.com/VNG-Realisatie/VNG-API-Lab/issues
- Pull Requests: https://github.com/VNG-Realisatie/VNG-API-Lab/pulls

Wijzigingsverzoeken starten bij voorkeur als issue. Concrete uitwerkingen en specificatiewijzigingen verlopen via een pull request, zodat review, discussie en besluitvorming zichtbaar blijven.

## Governance Rollen

- **Communitymanager**: Eerste aanspreekpunt voor nieuwe initiatieven. Verantwoordelijk voor de intake en het verbinden van gemeenten.
- **Productowner (PO) Procesgerelateerde Functies**: Eigenaar van de inhoud van domein-specifieke API's (in `apis/`).
- **Productowner (PO) Generieke Functies**: Eigenaar van de gedeelde bouwblokken (in `schemas/` en `patterns/`).
- **Tech Lead**: Bewaker van de technische standaarden, beveiliging en architecturale consistentie.

## Het Bijdrage-proces

### 1. Intake (De Businesswens)

Nieuwe ideeën beginnen altijd als een **GitHub Issue**. Gebruik hiervoor het template "Businesswens". De Communitymanager beoordeelt of de wens aansluit bij de roadmap en of er al bestaande oplossingen zijn.

### 2. Ontwerp (ADR)

Voor grote wijzigingen of nieuwe services maken we een Architectural Decision Record (ADR) in [`architecture/adr/`](architecture/adr/README.md). Dit wordt getoetst door de Tech Lead en de relevante PO. Die map bevat ook het stramien voor een nieuwe ADR en een index van de bestaande besluiten.

Een ADR legt vast *waarom* iets zo is besloten, inclusief de alternatieven die zijn afgevallen — juist dat laatste is wat je nodig hebt als de context over een jaar verandert.

### 2a. Van besluit naar bouwblok

Volgt uit een ADR een herbruikbaar stuk API-contract, dan landt dat als patroon in `patterns/`. Houd de verwijzing tweezijdig:

- het patroon opent met `# Implementeert: ADR-XXXX (…)`;
- de ADR krijgt een korte `## Bouwblok`-sectie die naar het patroon wijst;
- de ADR noemt het patroon in de kopregel `- **Bouwblok:** …`; de index `architecture/adr/INDEX.md` wordt daaruit gegenereerd.

Een patroon zonder onderliggende ADR benoemt zijn herkomst in `patterns/<naam>/herkomst.md`, zodat "geen ADR" zichtbaar een keuze is en geen omissie.

### 3. Implementatie (Pull Request)

- **Hergebruik**: Controleer eerst of er bestaande schemas in `schemas/` of patronen in `patterns/` zijn die je kunt gebruiken.
- **Een PR, een soort wijziging**: imports van bestaande registers, specwijzigingen en demo- of portaalcode gaan in aparte PR's. Kleine PR's worden sneller gereviewd en botsen minder.
- **CI**: Elke PR draait de versiebewaker, Spectral, de portaalbuild en de aansluitprofielen. Lokaal: `pnpm check`, `pnpm lint`, `pnpm test:aansluitprofielen`.
- **CODEOWNERS**: [`.github/CODEOWNERS`](.github/CODEOWNERS) bepaalt wie automatisch om review wordt gevraagd.

### 4. Versiebeheer en het "next" patroon

Een benoemde versie (`v0.2.1.yaml`, `v0.0.1.json`) is een gepubliceerd contract en **onveranderlijk**: niet wijzigen, hernoemen of verwijderen. Alle ontwikkeling gebeurt in `next`:

- Als er nog geen `next` versie is, maak een kopie van de laatste versie (bijv. `v0.2.1.yaml` -> `next.yaml`).
- De documentatie portal bepaalt de getoonde versie op basis van de **bestandsnaam**. Daardoor is `next.yaml` als concept/ontwikkelversie beschikbaar in de dropdown, maar **niet** de default voor gebruikers.
- Een release doe je met `pnpm release <map> <X.Y.Z>`, bijvoorbeeld `pnpm release apis/rest/gesprekken 0.4.0`. Het script kopieert `next` naar `v0.4.0.yaml`, zet `info.version` en zet alle verwijzingen naar `next`-bestanden vast op benoemde versies. Verwijst `next` naar een patroon of schema dat zelf nog niet is uitgebracht, dan zegt het script welke je eerst moet uitbrengen. Met `--dry-run` zie je vooraf wat er gebeurt.
- Een benoemde versie verwijst nooit naar een `next`-bestand.

### 5. Geimporteerde registers

Mappen onder `apis/rest/` met een pakketnaam ervoor (`zgw-`, `haalcentraal-`, `openvtb-`, `openobject-`, `openproduct-`, `openklant-`, `openplan-`) zijn ongewijzigde kopieen van bestaande API's. Ze worden niet bewerkt. Een nieuwe versie van de bron is een nieuw bestand; een fout meld je bij de bron.

### 6. De versiebewaker

`scripts/check-versions.mjs` dwingt 4 en 5 af in CI. Moet een beschermd bestand bij hoge uitzondering toch wijzigen (bijvoorbeeld een beschadigde import), geef de PR dan het label `versie-uitzondering` en leg in de beschrijving uit waarom.

## Definition of Done

Een bijdrage is pas 'klaar' als:

- [ ] Alle CI-checks groen zijn (versiebewaker, Spectral, build, aansluitprofielen).
- [ ] Er, waar van toepassing, is verwezen naar een issue.
- [ ] Nieuwe patronen zijn gedocumenteerd: genoemd in een ADR (`- **Bouwblok:**`) of voorzien van `herkomst.md`.
