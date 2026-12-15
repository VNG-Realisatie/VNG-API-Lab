# Wijzigingen: Patroon JSON Commit

Wat er per versie verandert. `next` is de werkversie: wat daar al in staat maar nog in geen benoemde versie, staat onder "Nog niet uitgebracht". Schrijf daar een regel bij in dezelfde PR als je wijziging aan `next`; de versiebewaker controleert dat. `pnpm release` maakt er bij een release de kop van de nieuwe versie van.

## Nog niet uitgebracht

- Eerste versie: generieke transacties op CloudEvents met JSONCommit, Engelse veldnamen (27 oktober 2026).
- Eén schrijfpad via `POST /events`, subject als aggregaat; autorisatie, subject-verificatie en idempotency per client; privacy via verwijzingen; `previousCommit` en 412 voor zaaksystemen (27 oktober 2026).
- Events zijn commits: data is een JSONCommit, type de handeling (24 november 2026).

## Eerder

Nog geen benoemde versie. Alles hierboven is dus nog werk in uitvoering.
