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

- [ ] **Zajedničko:** rezultat se ne gubi bez interneta — kad slanje ne uspije, rezultat se
  sačuva na telefonu i pošalje kad se veza vrati.
  - Sada `handleGameOver` u `src/launcher/Play.tsx` samo pokaže „Rezultat nije sačuvan“
    (`saveScore` u `src/lib/scores.ts`).
  - Red čekanja po igraču u `localStorage` (uvijek u try/catch), slanje pri pokretanju
    aplikacije i na `online`. Paziti na duplikate i na ograničenje od 10 rezultata u minuti
    (`rate_limited`). Vrijeme partije upisuje baza, pa zakašnjeli rezultat dobija vrijeme slanja.

- [ ] **Zajedničko:** sedmična rang-lista — uz „Sve vrijeme“ tab „Ova sedmica“.
  - Za igre s najboljim rezultatom (`get_leaderboard`) i za pobjede u Slagalici
    (`_sestoboj_pobjede` ima `won_at`). Block Escape i Čuvari čaršije (napredak) ostaju samo
    „Sve vrijeme“.
  - Nova migracija (sljedeći slobodan broj): funkcije s početkom sedmice, koje preskaču skrivene
    naloge (`skriveni_nalozi`). Tabovi u `src/launcher/Leaderboard.tsx`.

- [ ] **Zajedničko:** oznaka „Nastavi“ na kartici igre kad postoji započeta partija.
  - Eksplozija Blokova (`slozi.run.<id>`), Soliter (`<score id>.run.<id>`) i Čuvari čaršije
    (sačuvana partija po mapi) pamte partije, ali se to na početnom ekranu ne vidi.
  - Prvo zajednički dio: npr. `hasSavedRun?(playerId)` u `GameModule` (`src/games/types.ts`) i
    oznaka u `src/launcher/Home.tsx`; zatim svaka igra posebno.

- [ ] **Zajedničko:** admin ekran za Anesa u Postavkama — nova lozinka za igrača i sakrivanje
  naloga s rang-lista.
  - Sada oboje ide ručnim SQL-om (`README.md` → „Zaboravljena lozinka“ i „Skriveni nalozi“).
  - Tuđa lozinka se mijenja samo admin API-jem (service_role), pa treba Supabase Edge Function
    koja provjeri da je pozivalac admin (npr. tabela admina u novoj migraciji). Ključ
    service_role nikad ne ide u aplikaciju.

- [ ] **Zajedničko:** bolja statistika u Postavkama (`StatsPanel` u `src/launcher/Settings.tsx`).
  - Block Escape broji riješene nivoe kao „partije“ — tu pisati „nivoa“.
  - Soliter: postotak pobjeda (rezultat ≥ 1000 je uvijek pobjeda, vidi
    `src/games/soliter/CODEBASE.md`).
  - Slagalica: pobjede, porazi i neriješeno, po istom pravilu kao rang-lista
    (`_sestoboj_pobjede`, migracija 0038).

- [ ] **Zajedničko:** dostignuća (bedževi) kroz sve igre, npr. „Prvo perfektno čišćenje“,
  „10 pobjeda u Slagalici“, „Drugi svijet u Block Escapeu“.
  - Prvo plan u `docs/plan-dostignuca.md` (spisak, izgled, gdje se vide, kako se čuvaju), pa
    odobrenje.

- [ ] **Zajedničko:** dnevni izazov — ista podjela za sve u Soliteru (Klasični i Spider) i
  Eksploziji Blokova, s dnevnom rang-listom.
  - Igre se već prave iz seeda (`src/lib/rng.ts`), pa se seed može izvesti iz datuma.
  - Prvo plan u `docs/` (pravila, koliko pokušaja dnevno, rang-lista po danu, migracija), pa
    odobrenje. U planovima Solitera i Block Escapea stoji kao „nije u prvoj verziji“.

- [ ] **Šestoboj (Slagalica):** dugme „Revanš“ na kraju partije — isti igrači odmah idu u novu
  partiju.
  - Sada „Novi dvoboj“ (`src/games/sestoboj/view/krajView.ts`) vraća u predvorje i treba novi
    kod; isto u grupi (`src/games/sestoboj/view/grupaView.ts`).
  - Treba nova RPC u migraciji (nova soba s istim igračima ili poziv koji oni prihvate).

- [ ] **Šestoboj (Slagalica):** odvojeni rekordi za grupu i dvoboj.
  - Grupna partija ima više rundi (Asocijacije za svakog igrača), pa su bodovi veći, a ulaze u
    isti lični rekord (`sestoboj`) kao dvoboj.
  - Npr. poseban ID rezultata za grupu (red u `games`, nova migracija). Odlučiti kako se to
    slaže s rang-listom po pobjedama (`leaderboard: 'wins'`).

- [ ] **Soliter (Klasični):** otvaranje po tri karte, kao novi mod sa svojom rang-listom.
  - Novi mod u `src/games/soliter/view/modes.ts` i red u `games` (nova migracija); pravila u
    `src/games/soliter/logic/game.ts`.
  - Pravilo „rezultat ≥ 1000 ⇔ pobjeda“ mora ostati.

- [ ] **Soliter (Spider):** teža varijanta sa 2 boje, kao novi mod.
  - Sada su sve karte pik (`src/games/soliter/logic/spider/cards.ts`); završen niz K→A mora
    biti iste boje.
  - Novi mod i red u `games` (nova migracija); `SPIDER_RUN_VERSION` ako se mijenja format.

- [ ] **Block Escape:** savjet za sljedeći potez, ograničen broj po nivou.
  - Igrači zapnu na ranim nivoima: osim Anesa svi su stali između 1. i 15. nivoa.
  - `src/games/block-escape/logic/solver.ts` sada služi samo alatima i testovima. Za savjet u
    igri provjeriti brzinu na telefonu ili unaprijed izračunati rješenja. U planu (§12) stoji
    kao „nije u prvoj verziji“.

- [ ] **Čuvari čaršije:** provjeriti brzinu na slabijim telefonima i dodati postavku kvaliteta
  grafike.
  - Igra je 3D (three.js, sjenke u `src/games/cuvari-carsije/view/grad.ts` i `view/fx.ts`), a
    odigrane su samo 3 partije. Uzrok nije provjeren, ovo je pretpostavka.
  - Npr. niži kvalitet: bez sjenki, manji `pixelRatio`, manje detalja.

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

- [ ] **Zajedničko:** na ekranu prijave tekst „Zaboravio si lozinku? Javi se Anesu.“
  (`src/launcher/Login.tsx`). Sada nema nikakvog uputstva.

- [ ] **Šestoboj (Slagalica):** opis na kartici je zastario („Dvoboj 1 na 1 u šest igara.“), a
  postoji i grupna igra za 2–6 igrača. Promijeniti `tagline` u `src/games/sestoboj/names.ts`.

- [ ] **Šestoboj (Slagalica):** poziv linkom — link sa kodom sobe otvara igru i odmah ulazi u
  sobu. Sada se kod kuca ručno.
  - Dugme za dijeljenje koda u `src/games/sestoboj/view/SestobojApp.ts` šalje link (npr.
    `/sestoboj?kod=ABCD`); pri pokretanju igra pročita `kod` i uđe kao „Uđi“ (prvo dvoboj, pa
    grupa).
  - `src/launcher/RequireAuth.tsx` pamti samo putanju (`from: location.pathname`), pa se
    `?kod=` izgubi kad se igrač prvo mora prijaviti. To je zajednički kod: posebna mala promjena
    prije igre.

- [ ] **Šestoboj (Slagalica):** ko preda dvoboj, ne dobija sačuvane bodove.
  - `reportResult` u `src/games/sestoboj/view/SestobojApp.ts` šalje bodove i kad je `forfeitBy`
    ovaj igrač, pa predaja može postati lični rekord. Provjeriti isto za igrača koji izađe iz
    grupe (`src/games/sestoboj/view/grupaView.ts`).

- [ ] **Zajedničko (rad na projektu):** provjera verzije pri commitu ne radi na Linuxu i Macu
  (ni u sesijama u oblaku).
  - `.githooks/pre-commit` je u gitu bez dozvole za izvršavanje (mode 100644), pa ga git
    preskače uz poruku „hook was ignored“. Popravka:
    `git update-index --chmod=+x .githooks/pre-commit`.

- [ ] **Zajedničko (rad na projektu):** commit na `development` koji mijenja samo `TODO.md` ne
  treba novu verziju.
  - Izuzetak u `scripts/check-version.mjs`, i isto pravilo upisati u `CLAUDE.md`, `README.md`
    („Verzije i evidencija promjena“) i `CODEBASE.md`.

- [ ] **Zajedničko (rad na projektu):** zastarjela dokumentacija.
  - `CODEBASE.md` kaže „Last synced with code at v0.10.0“: provjeriti mapu prema kodu i
    ažurirati.
  - `src/games/soliter/CODEBASE.md` kaže da `0024_soliter_spider.sql` nije primijenjena, a
    primijenjena je 2026-12-02.
