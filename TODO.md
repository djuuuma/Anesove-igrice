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

- [ ] **Šestoboj (Slagalica):** test rječnika pada na vremenskom ograničenju kad se puste svi
  testovi.
  - Test „sve riječi su 3–12 pločica i samo slova abecede“ u
    `src/games/sestoboj/logic/slagalica.test.ts` za svaku od ~281 000 riječi iz
    `scripts/data/slagalica-rijeci.txt` zove `expect` dvaput (~560 000 poziva). Sam traje
    ~4,8 s, a uz ostale testove pređe vitestovih 5 s („Test timed out in 5000ms“). Riječi su
    ispravne, problem je samo brzina.
  - Popravka: u petlji samo skupiti pogrešne riječi (`splitTiles(w).length` van 3–12 ili slovo
    van `ALPHABET`) u niz, pa na kraju jedan `expect(pogresne).toEqual([])`. Tako poruka i
    dalje pokaže koje su riječi loše. Izričito duže ograničenje (`it(..., 20_000)`) samo ako
    to nije dovoljno.
  - Ne mijenjati rječnik ni logiku igre. Gotovo je kad cijeli `npx vitest run` prođe
    nekoliko puta zaredom i `npm run build` prođe.

- [ ] **Soliter (Spider):** nove karte se mogu podijeliti i kad ima praznih kolona — karte tada
  padnu i na prazna polja.
  - Sada `canDeal` u `src/games/soliter/logic/spider/game.ts` traži da su sve kolone popunjene
    (osim kad je na stolu manje od 10 karata).
  - Uskladiti i savjet (`hint`: „prazne kolone se moraju popuniti prije dijeljenja“),
    `src/games/soliter/view/spider.ts` i testove u
    `src/games/soliter/logic/spider/spider.test.ts`.
