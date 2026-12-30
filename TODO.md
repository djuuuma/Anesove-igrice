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

- [ ] **Čuvari čaršije:** slojeviti protivnici, jači kad padne pusti slabijeg — `igra/cuvari-carsije-slojevi`
  ([`docs/plan-cuvari-carsije-slojevi.md`](docs/plan-cuvari-carsije-slojevi.md)). Urađeno na grani 2026-12-30, čeka spajanje.
- [ ] **Čuvari čaršije:** veliko proširenje u sedam izdanja: 18 mapa, 12 tornjeva, novi protivnici i 54 kratka
  zadatka ([`docs/plan-cuvari-carsije-prosirenje.md`](docs/plan-cuvari-carsije-prosirenje.md)). Izdanja 1 i 2 su gotova; poslije slojeva je izdanje 3 („Zadaci“).

## Sitni zadaci

- [ ] **Block Escape:** mapa stalno troši procesor zbog animacija u SVG-u
  ([`docs/plan-100x.md`](docs/plan-100x.md), korak 5).
- [ ] **Čuvari čaršije:** isprobati novi izgled i slojeve na pravom telefonu (brzina i grijanje u kasnim talasima, vidi li se
  skidanje sloja); po potrebi smanjiti Visoku grafiku ([`docs/plan-cuvari-carsije-izgled.md`](docs/plan-cuvari-carsije-izgled.md) §2).
- [ ] **Čuvari čaršije:** tende na vjetru, prigušeno svjetlo kad dođe boss i trzaj pogođenog protivnika (isti plan, §5).
- [ ] **Zajedničko:** čišćenje poslije objave znački (plan §12, korak 4): ukloniti prekidač
  `DOSTIGNUCA_UKLJUCENA` i stari izgled Postavki (nalog i statistika su na profilu).
- [ ] **Zajedničko:** sedmicu poslije objave znački (od 2026-12-19) pogledati koliko je igrača
  dobilo koji stepen i po potrebi pomjeriti pragove ([`docs/plan-dostignuca.md`](docs/plan-dostignuca.md) §13).
- [ ] **Soliter:** izbaciti stari dnevni izazov (ista podjela, jedan pokušaj): launcher ga od
  dnevnog izazova s ciljem više ne pokreće ([`docs/plan-dnevni-cilj.md`](docs/plan-dnevni-cilj.md) §7).
- [ ] **Eksplozija Blokova:** isto izbaciti stari dnevni izazov (`logic/dnevni.ts`, `SloziApp.izazov`).
- [ ] **Zajedničko:** kad ga obje igre izbace, ukloniti polja `dnevni` iz `src/games/types.ts` i
  `dnevniSeed`, a novom migracijom i tabelu `dnevni_rezultati` s njenim funkcijama (0049).
