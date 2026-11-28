# Plan: mini-igra Asocijacije (`asocijacije`) u Lagalici

Mini-igra ključa `asocijacije` (ime „Asocijacije“ u `names.ts`, ikonica 🧩). Tabla ima
**4 kolone (A–D) po 4 polja** i **konačno rješenje**. Igrači naizmjenično otvaraju polja i
pogađaju rješenja kolona i konačno rješenje. Igra je potezna, kao Parovi, pa se oslanja na isti
okvir: javno stanje u `stage_data`, tajna u `duel_secrets`, svaki potez jedan UPDATE, rok po potezu.

## 1. Pravila (kako ih razumijem)

- Svaka runda ima **domaćina** (`_duel_host`); on igra prvi. Dvije runde Asocijacija po partiji,
  svaki igrač je jednom domaćin; druga runda dobija drugu asocijaciju.
- **Potez** jednog igrača:
  1. **Otvori jedno polje** (obavezno dok ima zatvorenih polja). Tek tada smije pogađati.
  2. **Pogađa** (nije obavezno): rješenje bilo koje neriješene kolone u kojoj je otvoreno barem
     jedno polje, ili konačno rješenje.
     - Tačno → bodovi, kolona se otkriva, igrač **nastavlja pogađati** (ali ne otvara novo polje).
     - Netačno → potez prelazi na protivnika.
  3. „**Dalje**“ → potez prelazi na protivnika bez pogađanja.
- Kad su **sva polja otvorena**, svaki igrač ima još **2 pokušaja** (potez = samo pogađanje).
  Kad oba potroše pokušaje, runda je gotova bez konačnog rješenja.
- **Konačno rješenje** završava rundu; sve kolone se otkrivaju.
- Odgovor se kuca latinicom; kukice nisu obavezne (č/ć → c, š → s, ž → z, đ → dj, dž → dz).

**Bodovanje** (iz pravila igre):

| Pogođeno | Bodovi |
|---|---|
| Rješenje kolone | **2 + 1 za svako neotvoreno polje** te kolone |
| Konačno rješenje | **5 + bodovi za svaku neriješenu kolonu** (2 + njena neotvorena polja) |

Najviše u rundi: domaćin otvori jedno polje i odmah pogodi konačno = 5 + 5 + 3 × 6 = **28**.
(Ostale igre: Slagalica ~20, Moj broj 10, Parovi 16 — Asocijacije su na TV-u isto najvrednije.)

> ✅ Potvrđeno: „neotvorene kolone“ = *neriješene* kolone, „2 pokušaja“ = 2 poteza po igraču
> (tačni odgovori ih ne troše), protivnik vidi pogrešno ukucan odgovor.

## 2. Sadržaj (pravimo ga mi)

### 2.1 Izvorni fajl: `scripts/data/asocijacije.json` ✅ (nacrt, 40 asocijacija)

```json
{
  "id": "kuca",
  "tema": "Svakodnevica",
  "konacno": "Kuća", "prihvata": ["kuće", "kućni", "kućica"],
  "kolone": [
    { "polja": ["Oluk", "Tavan", "Dimnjak", "Crijep"], "rjesenje": "Krov", "prihvata": ["krovovi"] },
    …
  ]
}
```

- `node scripts/build_asocijacije.mjs` → `supabase/seed/asocijacije_sets.sql` (upsert) i
  **`docs/asocijacije-pregled.md`** (sve asocijacije kao tabele, za tvoj pregled).
- Pravila (provjerava ih `logic/asocijacije.test.ts`): 4 × 4 polja, polje ≤ 17 znakova,
  rješenje ≤ 18, 16 različitih polja, **nijedno polje ne odaje rješenje** (ne sadrži osnovu
  rješenja kolone ni konačnog), rješenja kolona se ne preklapaju, konačna rješenja jedinstvena.
- Bosanski, ijekavica, latinica; porodična publika; bez politike i vjere.

### 2.2 Prihvatanje odgovora (`normalizeAnswer` / `matchesAnswer`) ✅ (TS, s testovima)

1. Normalizacija: mala slova, kukice → c/s/z/dj/dz, izbace se razmaci i znakovi
   („Djed Mraz“ = „djedmraz“).
2. Tačno ako je jednako rješenju ili nekom obliku iz `prihvata` (padeži, množina, sinonimi).
3. Blago za oblike: za rješenja od **5+ slova** prihvata se *osnova* (bez zadnjeg samoglasnika)
   + do **3 slova** nastavka: Sarajevo → Sarajevu, Sarajevski; Kralj → Kralja, Kraljevi;
   ali ne „Sarajevskog“ (predugo). Kratka rješenja (More, Pas, Led) samo tačno ili iz liste.

Provjera se radi **na serveru** (klijent nikad ne vidi rješenja dok se ne otkriju), SQL
`_asoc_norm` / `_asoc_match` mora raditi isto što i TS (testovi s istim primjerima u oba).

### 2.3 Tabela `public.asocijacije_sets`

`(id text pk, tema text, konacno jsonb /* [rješenje, ...oblici] */, kolone jsonb /*
[{polja:[4], rjesenje:[rješenje, ...oblici]} × 4] */, active bool default true, last_used_at)`.
RLS uključen, bez policy-ja (kao `parovi_sets`). Izbor: nasumično među 10 najdavnije
korištenih, a da nije bila u ovom dvoboju (isto kao `_parovi_new`).

## 3. Arhitektura

### 3.1 Javno stanje (`stage_data`)

```jsonc
{
  "type": "asocijacije",
  "fields": [null, "Tavan", null, …],   // 16 (A1..A4, B1..D4); tekst samo za otvorena polja
  "cols": [null, {"word": "Vrata", "by": "p2", "pts": 4}, null, null], // riješene kolone
  "final": null,                          // ili {"word": "Kuća", "by": "p1", "pts": 17}
  "turn": "p1",                           // ko je na potezu
  "opened": false,                        // da li je igrač na potezu već otvorio polje
  "move": 7,                              // brojač poteza (zastarjeli / dupli zahtjevi)
  "left": {"p1": 2, "p2": 2},             // preostali pokušaji kad su sva polja otvorena
  "last": {"by": "p2", "kind": "guess", "target": 4, "text": "Zgrada", "ok": false}
}
```

Tajna u `duel_secrets.data`: `{set_id, polja[16], kolone[[oblici] × 4], konacno[oblici]}`.
Na kraju runde `stage_result = {type, host, fields[16], cols[4], final, p1:{points}, p2:{points}}`.

### 3.2 RPC-ovi (svaki = jedan UPDATE reda `duels`)

| RPC | Šta radi | Greške |
|---|---|---|
| `duel_asoc_open(id, stage, move, field)` | otvori polje 0..15 (samo igrač na potezu, samo ako `opened = false`) | `not_your_turn`, `invalid_answer`, `round_closed` |
| `duel_asoc_guess(id, stage, move, target, text)` | `target` 0..3 = kolona, 4 = konačno; tekst ≤ 30 znakova; tačno → bodovi + isti igrač, netačno → protivnik | isto + `must_open` |
| `duel_asoc_pass(id, stage, move)` | „Dalje“ → protivnik | isto |

Bodovi se dodaju odmah (`p1_score`/`p2_score`). Konačno rješenje ili zadnji potrošen pokušaj →
u istom UPDATE-u `phase = 'reveal'` i `stage_result`. Zastarjeli `move` → samo vrati stanje.

### 3.3 Rok po potezu

- **30 s po potezu** (otvaranje + kucanje), nakon tačnog odgovora rok se **obnavlja na 20 s**.
- Istek (`_duel_tick` → `_asoc_timeout`): ako igrač nije otvorio polje, server mu **otvori
  nasumično polje** (da igra napreduje i kad neko ode), pa potez prelazi na protivnika; kod
  „sva polja otvorena“ istek troši pokušaj. Tako runda sigurno završi (≤ 16 + 4 poteza).
- Sustiže više isteklih poteza odjednom (kao `_parovi_timeout`), ako su oba bila offline.

### 3.4 TypeScript

- `logic/asocijacije.ts` (čista logika, mora pratiti SQL): `normalizeAnswer`, `matchesAnswer` ✅,
  `columnPoints`, `finalPoints`, `applyOpen`, `applyGuess`, `applyPass`, `applyTimeout`,
  `canGuess(state, target)`, `isFinished`.
- `logic/duel.ts`: tipovi + parsiranje `AsocStageData` / `AsocStageResult`.
- `net/api.ts`: `asocOpen`, `asocGuess`, `asocPass`.
- `names.ts`: `'asocijacije'` u `READY_MINI_GAMES`.

### 3.5 Ekran (`SestobojApp.ts` + `sestoboj.css`, boje samo iz `colorway.css`)

- **Raspored kao na TV-u, za uspravni telefon:** četiri kvadranta (A gore lijevo, B gore desno,
  C dolje lijevo, D dolje desno), u svakom 4 polja i polje rješenja kolone okrenuto ka sredini;
  u sredini široko polje **konačnog rješenja**. Na 360 px širine polje je ~165 px — dovoljno za
  17 znakova u 14 px fontu.
- Zatvoreno polje: oznaka (A1…); tap na svom potezu → okrene se (flip) i pokaže pojam.
- Tap na polje rješenja kolone ili konačnog → donji „sheet“ s poljem za unos (sistemska
  tastatura, `autocapitalize=off`, `autocorrect=off`), dugmad **Pogodi** i **Odustani**;
  pazi na `visualViewport` da tastatura ne prekrije unos.
- Traka: „Tvoj red — otvori polje“ / „Pogađaj ili Dalje ▶“ / „Protivnik igra…“ /
  „Još 2 pokušaja“ + prsten-tajmer (žuri na 5 s).
- Riješena kolona dobije boju igrača (`--sb-p1` / `--sb-p2`), sva njena polja se otvore
  (kaskada), „+N“ odleti na tablu (`flyPoints`). Pogrešan odgovor: polje se trese crveno i
  kratko pokaže ukucani tekst (vidi ga i protivnik).
- Konačno: sredina zasvijetli, preostale kolone se otvore jedna za drugom, „+N“.
- Otkrivanje (`reveal`): cijela tabla otvorena, neriješene kolone sivo, bodovi runde
  (kao `[data-tally]` kod Parova).
- Ulaz tokom vrtnje (5 s): polja padaju kvadrant po kvadrant (`--d` kašnjenja od `updatedAt`).

## 4. Redoslijed rada (commitovi na `development`)

1. ✅ **Sadržaj (nacrt)**: `scripts/data/asocijacije.json` (40), `scripts/build_asocijacije.mjs`
   → seed + `docs/asocijacije-pregled.md`, `normalizeAnswer`/`matchesAnswer`, test sadržaja
   (44 testa prolaze). Odluke iz §7 potvrđene 2026-11-28. *(patch, 0.15.1)*
2. ✅ **Logika i testovi** (0.15.1): `logic/asocijacije-runda.test.ts`, tipovi u `duel.ts`. ostatak `logic/asocijacije.ts`, tipovi i parsiranje u `duel.ts`.
   Testovi: otvaranje, tačna/netačna kolona, nastavak nakon tačnog, „Dalje“, konačno s
   neriješenim kolonama, sva polja otvorena → pokušaji, istek s/bez otvorenog polja, zastarjeli
   `move`, bodovanje na rubnim slučajevima. *(patch)*
3. ✅ **Migracija `0013_asocijacije.sql`** (0.15.2; PGlite test `scripts/sql-tests/asocijacije.mjs` — sve prolazi, `_asoc_match` = TS na 47 810 slučajeva; **primijenjena na projekat Anesove-igrice 2026-11-28** sa seedom od 40 asocijacija, provjereno kontrolnim zbirovima funkcija i podataka) + seed: tabela, `_asoc_norm`/`_asoc_match`, `_asoc_new`,
   `_asoc_step`, `_asoc_commit`, `_asoc_timeout`, RPC-ovi iz §3.2, grane u `_duel_generate`,
   `_duel_tick`, `_duel_play_seconds`, `duel_submit` odbija Asocijacije. Testirana u **PGlite**
   (kao 0010): cijela runda za oba igrača, svaki RPC i svaka greška, istek i sustizanje, dupli i
   zakasnio potez, RLS (klijent ne može čitati `asocijacije_sets` ni `duel_secrets`), ista
   tabela primjera za `_asoc_match` kao TS test. Primjena na bazu tek uz tvoje odobrenje. *(patch)*
4. ✅ **Ekran** iz §3.5 (0.16.0). Provjereno u pregledniku (gost, 375 px, tamna i svijetla
   tema) s lažnim serverom `__sestoboj.debugAsocSim` (`view/asocSim.ts`, ista TS logika, poruke
   idu neforsiranim putem): otvaranje, tačna kolona (+5 leti), pogrešno konačno, protivnikovi
   potezi uživo, istek dok je unos otvoren, kucanje preživi ponovno crtanje, sva polja otvorena →
   2 + 2 pokušaja, kraj s konačnim i bez njega, ekran prije generisanja.
   ✅ **Pravi dvoboj preko servera** (2026-11-28, 0.16.3): dva prozora (5173 / 5174), dva naloga,
   sobi je u bazi ručno postavljeno `stages = {asocijacije, asocijacije}`. Provjereno: generisanje,
   otvaranje i pogađanje uživo u oba prozora, „Sol“ → kolona A +5, pogrešno konačno → potez prelazi,
   dupli tap otvara samo jedno polje, „skoljke“ bez kukica prihvaćeno, istek roka (server otvori
   nasumično polje), ponovno učitavanje usred poteza, sustizanje dva isteka, „djed mraz“ (razmak,
   mala slova), igrač ode s ekrana igre pa se vrati i pogodi konačno, kraj 23 : 25 isti u oba
   prozora i u bazi.
   🐞 Nađeno: kod igrača koji je pogodio konačno rezultat na tabli je ostao star. Uzrok: u skrivenoj
   kartici animacije i requestAnimationFrame stoje, pa let „+N“ nikad ne završi, a `scoreShow` ostane.
   Popravka: `played()` (animacija leta traje najduže svoje trajanje), rezervni tajmer za
   odbrojavanje, `flyGuard` (pravi rezultat najkasnije za 4 s), `scoreShow.clear()` na novoj rundi,
   tačkice/konfete se brišu tajmerom.
   🎨 Na tvoj zahtjev: polja pogođene kolone u boji igrača; konačno otvara ostatak table u boji
   onoga ko ga je pogodio (kaskada); zatvorena polja mentol-zelena.
5. ✅ **Objava** (2026-11-28): push na `main` (0.17.3), pa `0016_asocijacije_kviz_on.sql` primijenjena (zamjenjuje 0014; uključuje i
   Ko ne zna, ne zna). Ranije planirano:
   `_duel_stages()` = `{rijec, rijec, broj, broj, parovi, parovi, asocijacije, asocijacije}`.
6. `CODEBASE.md`: sekcija Šestoboj → Asocijacije.

## 5. Testiranje nakon implementacije

- **Automatski**: `npm test` (logika + sadržaj), PGlite skripta za SQL, `npm run build`.
- **Preglednik, bez mreže** (`dev-guest`): `__sestoboj.debugDuel` za svaku fazu oba igrača
  (prije otvaranja, nakon otvaranja, unos, tačno/netačno, konačno, pokušaji, otkrivanje),
  svijetla i tamna tema, uski ekran (360 px) s otvorenom tastaturom.
- **Neforsirani put** (pouka iz Parova): `__sestoboj.debugMessage` s realnim nizom poruka
  (otvaranje → pogađanje → tačno → konačno u istom `updated_at`, duple i zakašnjele poruke,
  reload usred poteza) — da animacije i prelazi rade i bez `force`.
- **Pravi dvoboj preko servera**: dva prozora na različitim adresama (`dev` 5173 i `dev-alt`
  5174 imaju odvojen localStorage), u svakom se **ti prijaviš** svojim nalogom; ja igram oba
  prozora cijelu rundu (uključujući istek poteza i zatvaranje jednog prozora). Ovo je moguće tek
  kad je 0013 primijenjena na bazu; do tada `duel_asoc_*` ne postoje.
- Na kraju proba na dva telefona (ti).

## 6. Šta se ne mijenja

`duel_answers`, ostale mini-igre, `_duel_resolve` (Asocijacije, kao Parovi, upisuju rezultat
same), stare partije (zadržavaju svoj spisak rundi).

## 7. Odluke (✅ potvrđene 2026-11-28)

1. Konačno rješenje: 5 + za svaku **neriješenu** kolonu (2 + njena neotvorena polja).
2. Nakon tačnog odgovora isti igrač nastavlja pogađati, ali ne otvara novo polje.
3. „2 pokušaja“ nakon otvaranja svih polja = 2 poteza po igraču; tačni odgovori ih ne troše.
4. Rok: 30 s po potezu, 20 s nakon svakog tačnog odgovora; istek bez otvaranja → server otvori
   nasumično polje.
5. Protivnik vidi pogrešno ukucan odgovor.
6. Blago prihvatanje oblika (§2.2) uz ručne liste `prihvata`.
7. Asocijacije u partiji 2 puta (svaki igrač jednom domaćin) → partija ima 8 rundi.
