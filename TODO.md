# TODO — spisak zadataka

Zadaci za Anesove igrice, podijeljeni na velike i sitne. Kad se zadatak uradi, briše se
odavde; šta je urađeno piše u [CHANGELOG.md](CHANGELOG.md).

## Kako se upisuje

- Jedna stavka = jedan zadatak: `- [ ] **Igra:** kratak opis`. Igra je Šestoboj, Soliter,
  Block Escape, Eksplozija Blokova ili **Zajedničko** (launcher, baza, postavke…).
- Detalji idu u uvučene redove ispod stavke, a duži plan u `docs/plan-<igra>-<zadatak>.md`
  s linkom na njega.
- Kad neko počne raditi na zadatku, iza opisa se dopiše grana:
  `- [ ] **Soliter:** novi zvuk — \`igra/soliter-zvuk\``.
- Kad se zadatak spoji u `development`, stavka se briše u istom commitu (onom s verzijom).
- Commit koji mijenja samo ovaj fajl ne dobija novu verziju i smije ići direktno na
  `development`.

**Veliki zadatak:** nova igra, nova mogućnost ili velika prerada (verzija minor ili major).
**Sitni zadatak:** popravka, tekst, boja ili mala izmjena (verzija patch).

## Veliki zadaci

- [ ] **Zajedničko:** oznaka „Nastavi“ na kartici igre kad postoji započeta partija.
  - Eksplozija Blokova (`slozi.run.<id>`), Soliter (`<score id>.run.<id>`) i Čuvari čaršije
    (sačuvana partija po mapi) pamte partije, ali se to na početnom ekranu ne vidi.
  - Prvo zajednički dio: npr. `hasSavedRun?(playerId)` u `GameModule` (`src/games/types.ts`) i
    oznaka u `src/launcher/Home.tsx`; zatim svaka igra posebno.

- [ ] **Zajedničko:** dostignuća (bedževi) kroz sve igre, npr. „Prvo perfektno čišćenje“,
  „10 pobjeda u Slagalici“, „Drugi svijet u Block Escapeu“.
  - Plan je gotov: [`docs/plan-dostignuca.md`](docs/plan-dostignuca.md) (28 dostignuća, gdje se
    vide, kako se čuvaju). Čeka odluke D1–D12 u tabeli „Odluke za potvrdu“, pa izrada.

- [ ] **Zajedničko:** dnevni izazov — ista podjela za sve u Soliteru (Klasični i Spider) i
  Eksploziji Blokova, s dnevnom rang-listom.
  - Igre se već prave iz seeda (`src/lib/rng.ts`), pa se seed može izvesti iz datuma.
  - Prvo plan u `docs/` (pravila, koliko pokušaja dnevno, rang-lista po danu, migracija), pa
    odobrenje. U planovima Solitera i Block Escapea stoji kao „nije u prvoj verziji“.

## Sitni zadaci
