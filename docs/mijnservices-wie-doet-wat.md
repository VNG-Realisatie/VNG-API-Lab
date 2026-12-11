## Waarom dit document

Het MijnServices-project is verantwoordelijk voor de **externe interactie**: hoe een MijnOmgeving of KCC-applicatie de registers van de MijnServices raadpleegt en toont. Het inrichten van de registers aan de medewerkerskant (de interne interactie) is geen verantwoordelijkheid van MijnSerivces, maar is wel nodig om het hele patroon te implementeren voor een gemeente.

MijnServices is de interactielaag tussen kanalen en uitvoerende systemen, geredeneerd van buiten naar binnen ([documentatie](https://vng-realisatie.github.io/mijn-services-documentatie/initiatieven/mijn-services/), [VNG](https://vng.nl/mijnservices)). Dit document maakt voor gemeenten, leveranciers en partners duidelijk wat ze van ons kunnen verwachten, en waarvoor ze bij anderen moeten zijn.

## Externe en interne interactie

Onze scope omvat alle MijnServices: **Zaak, Taak, Product, Contactmoment, Plan, Gesprek, Document, Bericht, Agenda, Acties, Gegevens en de Notificatieservice**. We spreken van interactie en niet van raadplegen, omdat de MijnOmgeving bij Taken en Gesprekken ook in de registers schrijft.

|  | Externe interactie | Interne interactie |
| --- | --- | --- |
| Wat | Registers raadplegen en tonen; voor Taak en Gesprek ook schrijven | Zaken, taken enzovoort aanmaken, wijzigen, archiveren en verwijderen |
| Vanuit | Gemeentelijke MijnOmgeving of KCC-applicatie | Zaaksystemen en TSA's (taakspecifieke applicaties) aan de medewerkerskant |
| Afspraken | Gemeentelijk aansluitprofiel | Solution Building Blocks in Platform Dienstverlening |
| Eigenaar | MijnServices-project | Koplopers en leveranciers |

Andere kanalen mogen dezelfde API's ook aanroepen. Dat valt buiten ons project.

## Waar we wel van zijn: onze producten

Alles wat we leveren dient de externe interactie, van gebruikersonderzoek tot een testbare standaard.

| Product | Wat het is | Waar |
| --- | --- | --- |
| Gebruikersonderzoeken | Onderzoek naar de vormgeving van de MijnServices in de MijnOmgeving. We melden aan welke onderzoeken starten of lopen en publiceren de afgeronde. | NLDS GitHub discussions |
| Gedocumenteerde conclusies | Wat volgt uit de onderzoeken en uit de MijnMijnMijn-workshops met de NLDS-community | NLDS GitHub discussions |
| Figma-prototype | Alle actuele designs en designs in de maak, volgens de vormgeving die wij beheren | [Prototype](https://www.figma.com/proto/pB5d6RlVSa1B088Xpm1sSo/MijnServices---Templates?node-id=16239-84901&starting-point-node-id=16239%3A85011&page-id=16213%3A44654) |
| Frontend-code | Componenten en templates | NLDS MijnServices Storybook |
| Patroondocumentatie | Conceptuele informatiemodellen, sequencediagrammen en API-specificaties per service | developer.overheid.nl ([voorbeeld MijnBerichten](https://vng-realisatie.github.io/MijnBerichten-Respec/)) |
| Demostack | Standaarden en afspraken integraal testen en wijzigingsverzoeken integraal beoordelen | [demostack.nl](https://demostack.nl/) |
| Wijzigingsverzoeken | Beheer van wijzigingsverzoeken op de externe interactie, voor gemeenten en leveranciers | Gemeentelijk aansluitprofiel |

## Lopend werk: van gemeentelijk naar overheidsbreed

Samen met Logius tillen we het gemeentelijke aansluitprofiel op naar integratie met MijnOverheid. Het resultaat heet de **Interactie API** en staat op developer.overheid.nl. De gemeentelijke MijnServices vormen de basis. Logius brengt de API-definities naar andere uitvoeringsinstanties, zoals SVB, UWV, Belastingdienst en Toeslagen.

**Twee service designs**

1. **MijnPlan in de MijnOmgeving:** een plan tonen in een multi-domeinsetting (bijvoorbeeld werk, inkomen en schuldhulpverlening) of multi-overheidsetting (levensgebeurtenissen zoals het nabestaandendossier of 'ik word 18').
2. **Dossier voor de overheidsbrede loketmedewerker:** onderzoeken hoe een gemeenteambtenaar in een backendapplicatie een digitaal dossier ziet met gegevens van de gemeente én van andere overheden.

**Vier beproevingen**

We organiseren vier beproevingen met de Interactie API in een multi-overheidsetting. Elke beproeving bestaat uit een gemeente en een van de acht uitvoeringsinstanties.

## Waar we niet van zijn, maar wat wel nodig is

Voor het hele patroon zijn twee kanten nodig. MijnServices levert de externe kant; de interne kant komt van de koplopers en leveranciers.

- **Interne interactie.** Zaaksystemen en TSA's aansluiten op de registers: hoe een zaak, taak enzovoort wordt aangemaakt, gewijzigd, gearchiveerd en verwijderd.
- **Platform Dienstverlening.** De koplopers bouwen dit platform uit open-sourceapplicaties. De Solution Building Blocks (SBB's) daarin zijn gebouwd in GZAC/Valtimo.
- **Van SBB naar ABB.** De SBB's van de gemeenten worden vertaald naar Architectural Building Blocks (ABB's). Dat is generieke documentatie voor alle leveranciers in het gemeentelijk domein: hoe je vanuit een zaak- of processysteem zaken, taken enzovoort in de registers aanmaakt. Zo raken de registers gevuld en is er meer te zien en te doen in de MijnOmgeving. De ABB's komen op developer.overheid.nl, zodat ze samen met onze documentatie van de externe interactie het hele patroon beschrijven. Het opstellen van de ABB's is geen verantwoordelijkheid van MijnServices.
- **Andere kanalen.** Andere projecten mogen dezelfde API's vanuit andere kanalen aanroepen. Dat valt buiten ons project.

Voor gemeenten en leveranciers is de interne kant onmisbaar: zonder aangesloten registers heeft de MijnOmgeving niets te tonen.

## Met wie we samenwerken

| Partner | Rol richting MijnServices |
| --- | --- |
| Gemeenten | Gebruiken de MijnServices in hun MijnOmgeving en KCC; dienen wijzigingsverzoeken in |
| Gemeentelijke leveranciers | Implementeren de standaarden in hun producten; dienen wijzigingsverzoeken in |
| Koplopers | Sluiten zaaksystemen en TSA's aan via Platform Dienstverlening |
| NL Design System MijnServices community | We ontwerpen en bouwen samen aan componenten en patronen |
| Common Ground | Kader waarbinnen de bouwstenen passen |
| Logius | We definieren samen de Interactie API en beproeven deze samen met koploper gemeenten in MijnOverheid |

Een vraag over raadplegen of tonen vanuit de MijnOmgeving of KCC hoort bij ons. Een vraag over het vullen van de registers hoort bij Platform Dienstverlening of de eigen leverancier.

## Bronnen

- [MijnServices-documentatie](https://vng-realisatie.github.io/mijn-services-documentatie/initiatieven/mijn-services/)
- [VNG: MijnServices](https://vng.nl/mijnservices)
- [Demostack](https://demostack.nl/)
