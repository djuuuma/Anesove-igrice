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

## Sitni zadaci

- [ ] **Šestoboj:** primijeniti migraciju 0053 na živu bazu i napuniti komplete slova (`_slagalica_napuni(500)`, 10 puta;
  [`docs/plan-100x.md`](docs/plan-100x.md), korak 1).
- [ ] **Eksplozija Blokova:** crtati samo kad se nešto mijenja i brži generator komada (isti plan, koraci 2 i 3).
- [ ] **Block Escape:** savjet u Web Workeru, da se ekran ne zaledi (isti plan, korak 4).
- [ ] **Čuvari čaršije:** ne crtati u pauzi (isti plan, korak 5).
- [ ] **Ludi spust:** ne crtati iza ploče na kraju (isti plan, korak 5).
- [ ] **Zajedničko:** igre učitavati tek kad se otvore i prva slika odmah (isti plan, koraci 6a i 6b).
- [ ] **Šalter:** ulazak bez zastoja od 1,5 s (isti plan, korak 6c).
- [ ] **Čuvari čaršije:** isprobati novi izgled na pravom telefonu (brzina i grijanje u kasnim talasima); po potrebi
  smanjiti Visoku grafiku ([`docs/plan-cuvari-carsije-izgled.md`](docs/plan-cuvari-carsije-izgled.md) §2).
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
