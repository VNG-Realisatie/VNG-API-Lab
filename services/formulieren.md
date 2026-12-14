# Service beschrijving - Formulieren

| Repository | Status `next` in dit lab |
| --- | --- |
| (nog geen) | Eerste opzet (lab-voorstel). Nog niet besproken met leveranciers of een werkgroep. |

Dit document beschrijft een eerste opzet voor een **formulierenstandaard**: hoe een organisatie een
formulier beschrijft, hoe een inwoner het invult en hoe de antwoorden bij de organisatie komen.
Het is de tegenhanger van de vereenvoudigde MijnTaken: een taak verwijst alleen nog naar de plek
waar je iets doet, en formulieren krijgen hier hun eigen afspraken.

## Links

- API (interactief): [Formulieren (Scalar)](/?url=/docs/bundled/apis_rest_formulieren_next.yaml)
- OpenAPI bron: [apis/rest/formulieren/next.yaml](/?file=apis/rest/formulieren/next.yaml)
- Schema's: [schemas/formulieren/next.json](/?file=schemas/formulieren/next.json)
- Voorbeeld: [subsidie-geluidsisolatie.json](/?file=services/formulieren/subsidie-geluidsisolatie.json)
  met [antwoorden](/?file=services/formulieren/subsidie-geluidsisolatie.antwoorden.json)

## Status

Verkennend. Alles hieronder is een voorstel; de open keuzes staan onderaan.

## Waarom

- **Er is geen Nederlandse formulierenstandaard.** Elk pakket heeft een eigen formaat. Wat een
  inwoner invult, komt bij de zaak vaak alleen als PDF terecht.
- **Formulieren lekten in andere API's.** MijnTaken had een eigen formulierdefinitie
  (`uitvoering.definitie`), het MIM een gegevensuitvraagtaak. Die zijn eruit gehaald: een taak is
  een verwijzing, geen uitvoering.
- **Gegevens en weergave zitten nu door elkaar.** In Form.io is één component tegelijk het
  gegeven (`key`), de regel (`validate.required`), het label en de tonen/verbergen-logica. Een
  afnemer die alleen de gegevens wil, moet de hele weergave begrijpen.

## Wat er al ligt

De meeste pakketten gebruiken Form.io voor de weergave, en een aantal levert de gegevens al als
JSON met een JSON Schema. Op dat tweede bouwt deze opzet voort.

| Wie | Weergave nu | Gegevens nu | Wat deze opzet van hen vraagt |
| --- | --- | --- | --- |
| **Open Formulieren** (Maykin) | Form.io-dialect, eigen renderer en builder | Generieke JSON-registratie stuurt `values` plus een gegenereerd `values_schema` (JSON Schema); Objecten-registratie mapt op het JSON Schema van een objecttype | Gegevensschema: bestaat al. Inzending: de bestaande JSON-registratie als API aanbieden. Form.io mag als externe weergave blijven. |
| **NL Portal** (Ritense), met Valtimo/GZAC | Rendert Form.io-definities die als object in de Objecten API staan | Portaaltaak verwijst naar het formulier (`formulier.soort` id/url), voorinvulling in `data`, antwoorden in `verzonden_data` op het taakobject | Antwoorden als inzending in plaats van op de taak. Dat sluit aan op de vereenvoudigde MijnTaken. |
| **Open VTB** (Maykin) | Formuliertaak met `formulierDefinitie` (Form.io-achtig), `voorinvullenGegevens`, `ontvangenGegevens` | Verzoektype heeft een `aanvraagGegevensSchema` (JSON Schema) dat `aanvraagGegevens` valideert | Het `aanvraagGegevensSchema` kan zonder wijziging het gegevensschema zijn (via `$ref`). |
| **Objecten API** | n.v.t. | Objecttypen zijn JSON Schema | Een objecttype kan het gegevensschema zijn (via `$ref`). |
| **DSO** (STTR/STAM) | Vragen en regels als DMN | Aanvraag als XML (STAM) | Niets; wel dezelfde knip tussen vragen en indienen. |

**Gevolg voor buy-in:** de gegevenslaag kunnen Maykin en Ritense vrijwel meteen leveren, omdat
ze al JSON Schema maken of lezen. De nieuwe weergavelaag is het deel dat tijd kost. Daarom is die
optioneel: een definitie mag alleen een gegevensschema hebben, of een Form.io-weergave meesturen.
Zo kan een pakket aansluiten zonder eerst zijn renderer om te bouwen.

## Opbouw: drie lagen

```
Formulierdefinitie  (canonicalUrl + versie)
├── gegevensschema   JSON Schema 2020-12: welke gegevens, wanneer geldig      ← afnemer kent alleen dit
└── weergaven[]      stappen, labels, tonen/verbergen; wijzen met JSON Pointer naar gegevens
                     (VNG-weergave, of een externe zoals Form.io)

Inzending           formulier + versie, status concept|ingediend, antwoorden (JSON), context, taak
```

1. **Gegevensschema.** Een gewoon JSON Schema. Alle regels over de gegevens staan hier:
   verplicht, formaat, keuzelijst, en voorwaardelijk verplicht met `if`/`then`. `title` en
   `description` zeggen wat een gegeven betekent. Mag ook alleen een `$ref` zijn naar een schema
   dat al bestaat (Open VTB-verzoektype, objecttype, een schema in dit lab).
2. **Weergave.** Stappen met vragen en teksten. Een vraag wijst met een JSON Pointer naar een
   gegeven en kan een label, hulptekst, invoerhint en labels per keuzewaarde hebben. Tonen of
   verbergen gaat met een `tonenAls`: een pointer plus een stukje JSON Schema waartegen de waarde
   wordt getest (zoals de rules van JSON Forms). Er is dus geen eigen expressietaal. Een weergave
   voegt geen regels toe; vormgeving volgt NL Design System en staat er niet in. Zonder weergave
   bouwt een renderer een standaardformulier uit het gegevensschema.
3. **Inzending.** De antwoorden van één persoon tegen één versie. Als concept mag het onvolledig
   zijn; bij indienen moet het geldig zijn tegen het gegevensschema. De inzending blijft
   opvraagbaar, zodat een inwoner kan terugzien wat hij heeft ingevuld.

Bouwstenen voor veelgebruikte gegevens staan in `schemas/formulieren/next.json#/$defs`
(`Bijlage`, `Contactgegevens`). Een bijlage is, net als in MijnGesprekken, de URL van een
informatieobject in de Documenten API; het formulier uploadt zelf niets.

## Eén strategie voor JSON Schema in het lab

Deze opzet gebruikt JSON Schema op dezelfde manier als de rest van het lab:

- **Eén dialect:** JSON Schema 2020-12, zoals `schemas/*/next.json` en OpenAPI 3.1.
- **Gedeelde definities in `schemas/<domein>/next.json` onder `$defs`.** Specs verwijzen er
  relatief naar (`../../../schemas/formulieren/next.json#/$defs/Inzending`). Documenten die buiten
  het lab leven (zoals een gepubliceerde formulierdefinitie) verwijzen met de absolute URL van
  hetzelfde bestand.
- **Gegevens worden gevalideerd door een schema dat je met een URL aanwijst.** Dat is hetzelfde
  idee als `dataschema` bij een CloudEvent (`schemas/events`), een getypeerde transactie in
  `patterns/json-commit` en de profielen van OpenEvents. Een formulierdefinitie is daarmee een
  gegevensschema met een weergave erbij, en het gegevensschema is los te gebruiken.
- **Fouten** zijn `schemas/fout`-objecten; validatiefouten staan per veld in `invalidParams`.
- **Tekst in meerdere talen** heeft dezelfde vorm als `titel` in MijnTaken (`{ "nl": ..., "en": ... }`).

## Hoe een taak naar een formulier wijst

MijnTaken blijft simpel (zie [MijnTaken](/?doc=services/mijntaken.md)):

```json
{
  "titel": { "nl": "Geef informatie voor uw aanvraag subsidie geluidsisolatie" },
  "status": "open",
  "context": { "urn": "urn:nl:gemeenten:zaak:11234899818" },
  "uitvoering": {
    "type": "formulier",
    "canonicalUrl": "https://portaal.gemeente.nl/taken/7d1e2f3a/uitvoeren"
  }
}
```

1. Het portaal volgt `uitvoering.canonicalUrl` (met een `returnUrl`).
2. De formulierendienst weet bij welk formulier de taak hoort, haalt de definitie op en maakt een
   inzending met `context` en `taak` van die taak (`POST /inzendingen`).
3. Na indienen verwerkt de dienst de antwoorden (zaak, verzoek, register), zet `resultaat` op de
   inzending en meldt de afronding aan de takenprovider. Het portaal ziet de taak op `afgerond`.

De taak zelf bevat dus geen verwijzing naar de definitie. Een portaal dat het formulier zelf wil
tonen, kan dat later via de formulierendienst doen zonder MijnTaken te wijzigen.

## Van Form.io naar deze opzet

Een Form.io-component valt uiteen in een gegeven en een vraag. Dat is een mechanische omzetting
(Open Formulieren doet het datadeel al voor de JSON-registratie):

| Form.io | Gegevensschema | Weergave |
| --- | --- | --- |
| `key` | naam van de eigenschap | `gegeven` (pointer) |
| `type` (`textfield`, `number`, `date`, `select`, `radio`, `file`) | `type`/`format`/`enum`, `file` wordt `Bijlage` | `invoer` |
| `validate.required`, `minLength`, `pattern` | `required`, `minLength`, `pattern` | |
| `values` (`value` + `label`) | `enum` met de values | `keuzeLabels` |
| `label`, `description` | `title`, `description` (betekenis) | `label`, `hulptekst` |
| `conditional` (`show`, `when`, `eq`) | `if`/`then` als het verplicht is wanneer zichtbaar | `tonenAls` met `const` |
| `panel`, wizard-pagina | | `stappen` |
| `editgrid`, `datagrid` | `array` van `object` | vraag met `elementen` |
| `calculateValue`, `logic` (JavaScript) | niet over te nemen | niet over te nemen |

Wat niet over te zetten is (eigen JavaScript), blijft in een externe Form.io-weergave zitten.

## Open keuzes

1. **Eigen weergave of JSON Forms?** Deze opzet heeft een dunne eigen weergave (Nederlandse
   namen, meertalige teksten, stappen). Alternatief: het `uischema` van JSON Forms letterlijk
   overnemen. Dat geeft direct renderers, maar Engelse namen, vertalingen apart en pointers in
   het schema in plaats van in de gegevens.
2. **Eigen inzendingen of Verzoeken?** Hier is de inzending een eigen resource met een
   `resultaat`-verwijzing naar de zaak of het verzoek. Alternatief: de inzending is het verzoek
   (zoals in Open VTB), met concepten erbij.
3. **Voorinvullen.** Voorstel: de dienst vult een nieuw concept zelf voor uit BRP, KvK of eerdere
   inzendingen (`POST /inzendingen` geeft een gevuld concept terug). Dan hoeft de definitie geen
   bronnen te noemen. Alternatief: bronnen per gegeven in de definitie, zoals FHIR `populate`.
4. **Versies.** `canonicalUrl` + vrije `versie`-string. Moet het semver zijn, en moet een concept
   meeverhuizen naar een nieuwe versie?
5. **Wijzigen na indienen.** Nu kan dat niet: een wijziging is een nieuwe inzending. Per dienst
   kan dat juridisch anders liggen.
6. **Hoe ver gaat logica?** Nu alleen tonen/verbergen en voorwaardelijk verplicht. Berekeningen
   en beslisregels niet; die horen bij de dienst (of DMN, zoals STTR).
7. **Paden in foutmeldingen.** De weergave gebruikt JSON Pointers (`/gevels/0/ligging`),
   `invalidParams` volgt het lab met punten (`gevels.0.ligging`). Kiezen we er één?
8. **Wie beheert dit?** Zonder Maykin (Open Formulieren, Open VTB) en Ritense (NL Portal) aan
   tafel blijft het papier.

## Vervolg

- Bespreken met Maykin en Ritense: is de gegevenslaag te leveren, en wat kost de weergave?
- Een tweede voorbeeld (melding openbare ruimte) en een omzetter Form.io naar deze opzet, getest
  op een export uit Open Formulieren.
- Een aansluitprofiel (Arazzo): definitie ophalen, concept maken, aanvullen, indienen, terugzien.
