# Architectural Decision Records

Een ADR legt één architectuurkeuze vast: wat is besloten, waarom, welke
alternatieven zijn verworpen en wat de gevolgen zijn. Eén bestand per
beslissing, genummerd, en achteraf niet meer inhoudelijk gewijzigd — een nieuw
inzicht wordt een nieuwe ADR die de oude vervangt (status `Vervangen door
ADR-XXXX`).

Het punt is dat de *redenering* bewaard blijft. Zonder ADR weet over twee jaar
niemand meer waarom er geen centrale kluis is, en komt dat voorstel gewoon
opnieuw langs — of erger, iemand breekt de keuze zonder te weten wat eraan hing.
Het blok "Alternatieven overwogen" is daarom het waardevolste deel: daar staat
wat er níet is gekozen en waarom, en dat is precies wat je nodig hebt als de
context verandert.

## Overzicht

Het overzicht van alle ADR's, met per besluit het bouwblok dat eruit volgt en per
patroon zonder besluit de herkomst, staat in [`INDEX.md`](./INDEX.md). Dat bestand
wordt gegenereerd en staat niet in git: in het portaal is het altijd actueel, lokaal
maak je het met `pnpm adr:index`.

De ADR's hangen samen in [`referentie-architectuur.md`](../referentie-architectuur.md),
dat ze per laag aanhaalt.

De index was eerst een handgeschreven tabel in dit bestand. Omdat elke PR met een
ADR of patroon er een regel aan toevoegde, gaf dat bij bijna elke merge een conflict.
De gegevens staan nu bij de bron:

- een ADR heeft in zijn kop de regels `- **Status:** …` en `- **Bouwblok:** …`;
- een patroon zonder ADR heeft een bestand `patterns/<naam>/herkomst.md`: de
  herkomst in één alinea, eventueel gevolgd door een alinea `**Let op:** …`.

## Conventie: ADR ↔ patroon

Een ADR beschrijft het **waarom**, een patroon het herbruikbare **hoe**. Ze
horen naar elkaar te verwijzen, zodat je vanaf een OpenAPI-fragment de
onderbouwing terugvindt en vanaf een besluit het bouwblok.

- Een patroon dat uit een ADR volgt, opent met een commentaarregel
  `# Implementeert: ADR-XXXX (…)`.
- Een patroon zonder ADR benoemt zijn herkomst in één regel, zodat "geen ADR"
  een keuze is en geen omissie.
- De regel `- **Bouwblok:** …` in de kop van de ADR en `herkomst.md` bij het
  patroon zijn de autoritatieve afbeelding tussen beide; `INDEX.md` wordt daaruit
  gegenereerd. Reeds uitgebrachte patroonversies (`vX.Y.Z.yaml`) worden er niet
  meer voor aangepast.

## Een nieuwe ADR schrijven

Nummer oplopend, bestandsnaam `NNNN-korte-titel.md`, en dit stramien:

```markdown
# ADR-NNNN: Titel

- **Status:** Voorgesteld | Geaccepteerd | Vervangen door ADR-XXXX
- **Datum:** JJJJ-MM-DD
- **Context:** één regel — waar komt deze vraag vandaan
- **Bouwblok:** link naar het patroon of schema dat eruit volgt, of — als dat er niet is

## Context
Wat speelt er, welke vraag moet beantwoord worden, welke krachten spelen mee.

## Beslissing
Wat is gekozen. Actief geformuleerd, zonder slagen om de arm.

## Alternatieven overwogen
Per alternatief: wat het was en waarom het is afgevallen.

## Gevolgen
**Positief** — wat dit oplevert.
**Negatief / risico's** — eerlijk, inclusief wat je ervoor inlevert.

## Relatie tot de strategie
Hoe dit zich verhoudt tot de referentiearchitectuur en aangrenzende ADR's.
```

Volgt er een herbruikbaar bouwblok uit? Voeg dat als patroon toe onder
`patterns/` en verwijs heen en weer; de index volgt vanzelf.

Staan er twee PR's open met hetzelfde ADR-nummer, dan hernoemt de PR die als
tweede merget zijn ADR naar het volgende vrije nummer. CI faalt op een dubbel
nummer, dus dat kan niet ongemerkt misgaan.
Zie [`CONTRIBUTING.md`](../../CONTRIBUTING.md) voor het bredere proces.
