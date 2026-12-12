## Beschrijving
*Wat verandert er en waarom?*

## Gerelateerd issue
*Link naar het issue (bijv. Closes #123), als dat er is.*

## Soort wijziging
*Houd een PR bij één soort. Imports, specwijzigingen en demo-code elk in een eigen PR.*

- [ ] Wijziging in een Mijn-API (`apis/rest/.../next.yaml`)
- [ ] Wijziging in een patroon of schema (`next`)
- [ ] Nieuwe import van een bestaand register (nieuw bestand, ongewijzigd uit de bron)
- [ ] Nieuwe benoemde versie (release van `next`)
- [ ] Aansluitprofiel of test
- [ ] Portaal, mocks of MijnOverheid-demo
- [ ] Documentatie of ADR

## Checklist
- [ ] Ik heb geen benoemde versie (`vX.Y.Z`) gewijzigd, hernoemd of verwijderd.
- [ ] Ik heb geen geimporteerd register (`zgw-`, `open*-`, `haalcentraal-`) bewerkt.
- [ ] Raakt dit een werkgroep-ontwerp (MijnAgenda, MijnZaken)? Dan is het afgestemd met de werkgroep.
- [ ] `pnpm lint` en `pnpm check` slagen lokaal.
- [ ] Bij een breaking change in `next`: benoemd in de beschrijving hierboven.
