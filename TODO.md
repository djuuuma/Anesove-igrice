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

- [ ] **Zajedničko:** dnevni izazov — ista podjela za sve u Soliteru (Klasični i Spider) i
  Eksploziji Blokova, s dnevnom rang-listom.
  - Plan: [`docs/plan-dnevni-izazov.md`](docs/plan-dnevni-izazov.md); odluke iz §13 potvrđene.
  - Korak 1 (launcher i baza 0049) je gotov. Traka i `/dnevni` se ne vide dok nijedna igra nema
    izazov. Slijede Soliter (Klasični i Spider) i Eksplozija Blokova, svaki na svojoj grani.

## Sitni zadaci

- [ ] **Zajedničko:** čišćenje poslije objave znački (plan §12, korak 4): ukloniti prekidač
  `DOSTIGNUCA_UKLJUCENA` i stari izgled Postavki (nalog i statistika su na profilu).
- [ ] **Zajedničko:** sedmicu poslije objave znački (od 2026-12-19) pogledati koliko je igrača
  dobilo koji stepen i po potrebi pomjeriti pragove ([`docs/plan-dostignuca.md`](docs/plan-dostignuca.md) §13).
