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

**Veliki zadatak:** nova igra, nova mogućnost ili velika prerada (verzija minor ili major).
**Sitni zadatak:** popravka, tekst, boja ili mala izmjena (verzija patch).

## Veliki zadaci

_Nema upisanih zadataka._

## Sitni zadaci

- [ ] **Soliter (Spider):** nove karte se mogu podijeliti i kad ima praznih kolona — karte tada
  padnu i na prazna polja.
  - Sada `canDeal` u `src/games/soliter/logic/spider/game.ts` traži da su sve kolone popunjene
    (osim kad je na stolu manje od 10 karata).
  - Uskladiti i savjet (`hint`: „prazne kolone se moraju popuniti prije dijeljenja“),
    `src/games/soliter/view/spider.ts` i testove u
    `src/games/soliter/logic/spider/spider.test.ts`.
