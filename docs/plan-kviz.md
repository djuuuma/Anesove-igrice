# Plan: mini-igra Ko ne zna, ne zna (`kviz`) u Lagalici

Mini-igra ključa `kviz` (ime „Ko ne zna, ne zna“ i ikonica ❓ već postoje u `names.ts`).
Igrači **istovremeno** odgovaraju na **10 pitanja**, svako ima **4 ponuđena odgovora**, tačan je
samo jedan. Za razliku od Parova i Asocijacija igra nije potezna: oba igrača odgovaraju na isto
pitanje u isto vrijeme i bitno je **ko je prvi tačno odgovorio**. Okvir je isti: javno stanje u
`stage_data`, tajna u `duel_secrets`, svaki prelaz jedan UPDATE, rok po pitanju preko `deadline`.

## 1. Pravila (kako ih razumijem)

- Pitanje i sva 4 odgovora pojave se odjednom, kod oba igrača u isto (serversko) vrijeme.
- Svaki igrač može dati **jedan** odgovor po pitanju (nema mijenjanja) ili pritisnuti
  **„Ne znam“**. Ko ne odgovori do isteka roka, kao da je rekao „Ne znam“.
- Pitanje se zatvara čim su **oba igrača odgovorila** ili kad istekne rok. Tada se kratko
  prikaže tačan odgovor, ko je šta odabrao i ko je bio brži, pa slijedi sljedeće pitanje.
- Protivnik vidi **da** sam odgovorio (pritisak), ali ne vidi **šta**, sve dok se pitanje ne
  zatvori.

**Bodovanje po pitanju** (iz pravila igre):

| Ishod | Bodovi |
|---|---|
| Tačno, i brži sam od protivnika (ili protivnik nije tačno odgovorio) | **+6** |
| Tačno, ali je protivnik tačno odgovorio prije mene | **0** |
| Netačno | **−3** |
| „Ne znam“ / istek roka | **0** |

- „Brži“ se poredi **samo među tačnim odgovorima**: ako protivnik brzo odgovori netačno, a ja
  sporije tačno, ja dobijam +6, on −3.
- Najviše u rundi **+60**, najmanje **−30**. (Ostale igre: Slagalica ~20, Moj broj 10, Parovi 16,
  Asocijacije do 28.)
- Bodovi se dodaju u `p1_score`/`p2_score` odmah pri zatvaranju pitanja (kao kod Parova), pa
  se tabla mijenja tokom runde.

### 1.1 Ko je brži — mjeri server

- Vrijeme odgovora = `now()` na serveru u trenutku kad RPC stigne (početak transakcije, dakle
  **prije** čekanja na zaključan red — dva istovremena zahtjeva se ne kažnjavaju redoslijedom
  zaključavanja) minus početak pitanja (`q_from`). Klijentskom satu se ne vjeruje (može se
  varati i satovi se razlikuju).
- Isto vrijeme do mikrosekunde (praktično nemoguće) → prednost ima **domaćin** runde, kao kod
  ostalih igara (`_duel_host`).
- Mreža: razlika u kašnjenju dva telefona je obično 20–100 ms, što je pošteno u odnosu na
  ljudsko vrijeme reakcije (1–5 s). U otkrivanju se prikazuje vrijeme oba igrača („2,4 s“ /
  „3,1 s“) da bude jasno zašto je neko dobio bodove.

## 2. Sadržaj (pravimo ga mi)

### 2.1 Izvorni fajl: `scripts/data/kviz.json`

```json
{
  "id": "geo-001",
  "kategorija": "Geografija",
  "tezina": 1,
  "pitanje": "Koja rijeka protiče kroz Mostar?",
  "tacan": "Neretva",
  "netacni": ["Bosna", "Una", "Drina"],
}
```

- Početna baza: ✅ **315 pitanja** (lako 123, srednje 132, teško 60) (30 partija bez ponavljanja), kategorije: Geografija, Historija,
  Priroda i nauka, Sport, Muzika i film, Jezik i književnost, Hrana, Opšte znanje, Tehnologija,
  Životinje. Težine 1–3; partija bira **4 laka, 4 srednja, 2 teška**, poredano od lakšeg ka
  težem.
- `node scripts/build_kviz.mjs` → `supabase/seed/kviz_questions.sql` (upsert po `id`) i
  **`docs/kviz-pregled.md`** (sva pitanja po kategorijama, tačan odgovor podebljan — za tvoj
  pregled prije primjene).
- Pravila sadržaja (provjerava ih `logic/kviz-sadrzaj.test.ts`): pitanje ≤ 140 znakova, odgovor
  ≤ 28 znakova (stane u dugme na 360 px u dva reda), 4 **različita** odgovora (i nakon
  normalizacije kukica i velikih slova), jedinstven `id` i jedinstveno pitanje, nijedan odgovor
  nije „sve navedeno“ / „ništa od navedenog“, odgovori istog tipa (svi godine, svi gradovi…),
  netačni odgovori su uvjerljivi, tačan odgovor se ne pojavljuje u tekstu pitanja.
- Bosanski, ijekavica, latinica; porodična publika; bez politike, vjere i činjenica koje brzo
  zastarijevaju („trenutni prvak…“, „najbogatiji čovjek…“).
- **Provjera tačnosti**: samo činjenice koje ne zastarijevaju; pitanja u koja nisam siguran
  izbacujem umjesto da pogađam. Ti pregledaš `docs/kviz-pregled.md` prije seed-a.

### 2.2 Tabela `public.kviz_questions`

`(id text pk, kategorija text, tezina smallint check 1..3, pitanje text, tacan text, netacni
jsonb /* [3] */, active bool default true, last_used_at timestamptz)`. RLS uključen, **bez
policy-ja** (kao `parovi_sets`) — klijent ne može pročitati tačne odgovore.

Izbor 10 pitanja (`_kviz_new`): po težini nasumično među najdavnije korištenim, bez pitanja koja
su već bila u ovom dvoboju; `last_used_at = now()` za odabrana. Redoslijed 4 odgovora miješa
server za svako pitanje; indeks tačnog ide u tajnu.

## 3. Arhitektura

### 3.1 Javno stanje (`stage_data`)

```jsonc
{
  "type": "kviz",
  "n": 10,                       // broj pitanja
  "q": 3,                        // trenutno pitanje (0..9)
  "step": "ask",                 // "ask" = odgovara se, "show" = prikaz tačnog odgovora
  "q_from": "2026-…Z",           // serverski početak pitanja (za tajmer i mjerenje brzine)
  "kategorija": "Geografija",
  "pitanje": "Koja rijeka protiče kroz Mostar?",
  "odgovori": ["Una", "Neretva", "Drina", "Bosna"],
  "answered": {"p1": true, "p2": false},   // samo DA LI je odgovorio, ne šta
  "last": null,                  // u "show": {"correct": 1, "p1": {"c": 1, "ms": 2410, "pts": 6},
                                 //            "p2": {"c": 3, "ms": 1980, "pts": -3}}
  "hist": [{"p1": 6, "p2": 0}, …] // bodovi po zatvorenom pitanju (za tačkice napretka)
}
```

Tajna u `duel_secrets.data`: `{ids[10], correct[10], picks: {p1: {c, ms}|null, p2: …}}` — izbor
igrača je tajan dok traje `ask` (inače bi protivnik iz `stage_data` vidio tuđi odgovor).
Na kraju runde `stage_result = {type, host, pitanja: [{pitanje, odgovori, correct, p1, p2}] × 10,
p1: {points}, p2: {points}}`.

### 3.2 Tok runde (svaki prelaz = jedan UPDATE reda `duels`)

1. `_duel_generate` → `_kviz_new`: `step = intro` **bez teksta pitanja** (da se ne može pročitati
   tokom vrtnje), `deadline = play_from`. Kad vrtnja završi, prvi `duel_sync` otvara pitanje 0
   (`step = ask`, `q_from = now()`, `deadline = q_from + 10 s`).
2. `duel_kviz_answer` drugog igrača **ili** istek roka → zatvaranje pitanja u istom UPDATE-u:
   bodovi, `step = show`, `last`, `hist`, `deadline = now() + 3 s`.
3. Istek `show` → sljedeće pitanje (`q + 1`, `step = ask`, `q_from = now()`, nova pitanja i
   izmiješani odgovori iz tajne) ili nakon 10. pitanja `phase = 'reveal'` + `stage_result`.
4. Prelaze pokreće klijent pozivom `duel_sync` čim prođe rok koraka (ask: rok + 0,5 s grace;
   intro/show: rok). Kviz zato ima svoj kraći grace (`_kviz_grace` = 0,5 s, ostale igre 2 s).

Trajanje runde: najviše 10 × (10 + 3) s ≈ **2 min 10 s**, obično oko 1 min 20 s.

### 3.3 RPC

| RPC | Šta radi | Greške |
|---|---|---|
| `duel_kviz_answer(id, stage, q, choice)` | `choice` 0..3 = odgovor, −1 = „Ne znam“; upiše izbor i vrijeme u tajnu, `answered.<ja> = true`; ako je i protivnik odgovorio → zatvori pitanje | `round_closed` (nije `play`/`ask`, prošao rok + 2 s grace), `invalid_answer` (choice van opsega) |

- Zastarjeli `q` (pitanje je već zatvoreno) ili drugi odgovor na isto pitanje → bez greške, samo
  vrati trenutno stanje (dupli tap, ponovljen zahtjev nakon prekida mreže).
- `duel_submit` odbija `kviz` (`invalid_answer`), kao Parove i Asocijacije.
- `_duel_tick` → `_kviz_timeout`: zatvara isteklo `ask`, prelazi iz isteklog `show` u sljedeće
  pitanje, i **sustiže više koraka odjednom** (oba igrača offline → runda ipak završi 0 : 0).
- `_duel_play_seconds('kviz')` = 0 (uvod traje do `play_from`), `_duel_tick`, `_duel_generate` dobijaju granu za `kviz`.
  **Pažnja:** te funkcije su redefinisane u 0013 (Asocijacije); migracija za kviz mora poći od
  verzije iz 0013 i zadržati grane za `parovi` i `asocijacije`, a primjenjuje se tek nakon 0013.

### 3.4 TypeScript

- `logic/kviz.ts` (čista logika, mora pratiti SQL): `kvizPoints(correct, pickP1, pickP2, host)`
  → `{p1, p2}`, `faster(a, b, host)`, `progressDots(hist)`, `formatMs`.
- `logic/duel.ts`: tipovi + parsiranje `KvizStageData` / `KvizStageResult` (stroga validacija,
  `null` za nevažeće).
- `net/api.ts`: `kvizAnswer(id, stage, q, choice)`.
- `names.ts`: `'kviz'` u `READY_MINI_GAMES` (tek u koraku ekrana).
- **Konačni rezultat ispod nule**: `sanitizeResult` odbija negativan rezultat, pa se partija
  završena s npr. −6 ne bi uopšte upisala. U `SestobojApp` (`onGameOver`) šalje se
  `Math.max(0, score)`; u dvoboju se negativan rezultat normalno prikazuje (`−6`), a pobjednika
  i dalje određuje veći broj.

### 3.5 Ekran (`SestobojApp.ts` + `sestoboj.css`, boje samo iz `colorway.css`)

- Gore: tabla s rezultatom (postojeća), ispod **10 tačkica napretka** (boja onoga ko je dobio
  bodove, crvena crtica za −3, siva za 0 : 0) i prsten-tajmer za pitanje.
- Kartica pitanja: kategorija (mala oznaka), tekst pitanja (do 4 reda, font se smanjuje za duga
  pitanja).
- **4 dugmeta odgovora** u koloni (palac lako dohvati), oznake A–D, cijelo dugme je meta
  (min. 56 px visine); dugme „Ne znam“ manje, ispod.
- Nakon odabira: moje dugme „zaključano“ (obrub, kvačica „poslano“), ostala prigušena; dok
  čekam: „Čeka se protivnik…“.
- Kad protivnik odgovori: mala oznaka uz njegovu polovinu table („✓ odgovorio“), bez otkrivanja
  izbora.
- `show`: tačan odgovor zeleno, pogrešan izbor crveno, uz svako odabrano dugme mala „značka“
  igrača (p1/p2 boja) s vremenom; „+6“ odleti na tablu (`flyPoints`), „−3“ padne crveno.
- `reveal` (kraj runde): lista 10 pitanja sa tačnim odgovorom i bodovima oba igrača, zbir runde
  u `[data-tally]` (kao Parovi).
- Tastatura (računar): tasteri 1–4 / A–D biraju odgovor, 0 / N = „Ne znam“ (`onDocKey`).
- Ponovno učitavanje usred pitanja: moj izbor nije u `stage_data`, pa ga čuvam u localStorage
  (`kviz.pick.<duel>.<q>`, u try/catch); bez njega prikaz „Odgovor poslan“ bez oznake slova.

## 4. Prijedlozi animacija (po tri za svaki dio)

Sve animacije: CSS/WAAPI, kašnjenja računata od serverskog vremena (`q_from`, `updatedAt`), da
ponovno iscrtavanje ne restartuje animaciju; uz `prefers-reduced-motion` samo kratko
pretapanje. ⭐ = moja preporuka; ti biraš prije koraka ekrana.

### 4.1 Ulaz u igru (uvodnih 5 s vrtnje)

1. ⭐ **Kviz-voditelj na zavjesi**: nakon postojeće zavjese „Igra N od M“ veliki ❓ odskoči na
   sredinu, okrene se kao novčić i rasprsne u 10 tačkica koje odlete na svoja mjesta u traci
   napretka; odbrojavanje 3-2-1 u prstenu.
2. **Ruleta kategorija**: kategorije prvog pitanja se vrte kao bubanj (kao slot-mašina u
   Slagalici) i zaustave se tačno na `q_from` na kategoriji prvog pitanja.
3. **Karte na stolu**: 10 okrenutih karata padne na sto jedna za drugom (lepeza), prva se
   podigne prema gore i postane kartica pitanja.

### 4.2 Pojavljivanje pitanja

1. ⭐ **Kucanje**: tekst pitanja se ispisuje slovo po slovo (kao pitanje kod Parova, `[data-type]`),
   ali brzo (~0,6 s ukupno, da spori čitači ne gube vrijeme), kategorija iskoči kao bombona.
2. **Okretanje kartice**: kartica pitanja se okrene oko vertikalne ose (flip) s poleđine na kojoj
   piše broj pitanja „4/10“.
3. **Klizanje s desna**: stara kartica izleti lijevo, nova uleti s desna uz blagi odskok; traka
   napretka se istovremeno pomjeri na sljedeću tačkicu.

### 4.3 Pojavljivanje odgovora

1. ⭐ **Kaskada odozgo**: dugmad A–D padnu jedno za drugim (`.drop` s `--d` po 80 ms) i blago
   odskoče; oznake slova se zavrte na mjestu.
2. **Razmotavanje**: dugmad se „razviju“ iz sredine (scaleX 0 → 1) jedno za drugim, kao trake.
3. **Bombone iz tegle**: četiri kruga (bombone) izlete iz kartice pitanja i rastegnu se u
   dugmad na svojim mjestima.

> Važno za pravičnost: dugmad su **klikabilna odmah** od `q_from`, animacija je samo vizuelna i
> traje najviše 0,4 s, ista kod oba igrača.

### 4.4 Tajmer pitanja

1. ⭐ **Prsten koji se topi**: postojeći prsten-tajmer (`[data-clock]`), zadnje 3 s pulsira
   crveno (`--sb-hurry`), uz tihi „tik“ zvuk i kratku vibraciju na 3, 2, 1.
2. **Fitilj**: tanka traka iznad pitanja gori od desna ka lijevo s iskricom na kraju; na isteku
   mali „puf“ dima.
3. **Pješčani sat**: mala ikonica pješčanog sata uz pitanje se prazni; zadnje 3 s se trese.

### 4.5 Odabir odgovora (moj i protivnikov)

1. ⭐ **Utiskivanje**: dugme se utisne (scale 0,94 → 1), dobije obrub moje boje i kvačicu koja
   se iscrta; ostala dugmad se prigušuju. Kad protivnik odgovori, njegova polovina table kratko
   zasvijetli i pojavi se „✓“.
2. **Pečat**: preko odabranog dugmeta udari mali pečat s mojim inicijalom (rotiran, s
   odskokom), kao da sam ga „zaključao“.
3. **Talasi**: iz tačke dodira se šire krugovi (ripple) moje boje; kod protivnika njegova
   tačkica u traci napretka zatreperi.

### 4.6 Otkrivanje tačnog odgovora (`show`)

1. ⭐ **Napetost pa prasak**: sva dugmad 0,3 s potamne, zatim tačno dugme zasija zeleno sa
   sjajem koji pređe preko njega; pogrešno odabrano se zatrese crveno (shake). Značke igrača
   „doklize“ na dugmad koja su odabrali, s vremenom („2,4 s“).
2. **Okretanje**: sva dugmad se okrenu (flip); na poleđini tačnog je zelena kvačica, na
   pogrešnim siva; odabrana od igrača imaju njihove boje.
3. **Reflektor**: ekran se zatamni osim snopa svjetla koji pređe preko odgovora i zaustavi se
   na tačnom; konfete male, samo ako je neko osvojio +6.

### 4.7 Bodovi (+6 / −3 / 0)

1. ⭐ **Leteći bodovi**: zlatni „+6“ odleti s tačnog dugmeta na tablu (`flyPoints` sa izvorom);
   „−3“ crven padne i „ispari“ s dugmeta pa se oduzme na tabli uz kratko drhtanje broja.
   Kod „brži sam“ uz +6 iskoči mala munja ⚡.
2. **Brojač na tabli**: broj na tabli se brzo prebroji (count-up/down), a tačkica napretka se
   oboji u boju dobitnika uz „pop“.
3. **Medaljica brzine**: pored imena bržeg igrača kratko se zavrti medaljica „⚡ 1,2 s brži“,
   bodovi se samo pretope na tabli.

### 4.8 Prelaz na sljedeće pitanje

1. ⭐ **Traka napretka vodi**: tačkica trenutnog pitanja se „zaključa“ u boju ishoda, svjetlo
   preskoči na sljedeću, kartica pitanja izleti lijevo i nova uleti (spoj s 4.2-3).
2. **Brisanje**: dijagonalni potez bombon-boje pređe preko ekrana (wipe) i ispod se pojavi novo
   pitanje.
3. **Mrvljenje**: stara kartica se raspadne u šarene kockice koje padnu, nova se sastavi odozgo.

### 4.9 Kraj runde (`reveal`)

1. ⭐ **Rekapitulacija**: 10 redova (pitanje + tačan odgovor + bodovi p1/p2) pada jedan za drugim
   (60 ms), zatim se zbir runde prebroji u `[data-tally]`; dobitnik runde dobije male konfete.
2. **Kule bodova**: dvije kule (p1/p2 boja) rastu kockicu po kockicu za svako pitanje
   (negativne kockice padaju ispod linije), na kraju veći dobija krunu.
3. **Mozaik tačkica**: 10 tačkica napretka se uvećaju u mrežu 2 × 5 karata; tap na kartu
   pokazuje pitanje i odgovore (korisno ako neko želi provjeriti šta je pogriješio).

## 5. Redoslijed rada (commitovi na `development`)

1. ✅ **Sadržaj** (0.16.2): `scripts/data/kviz.json` (315 pitanja), `scripts/build_kviz.mjs` →
   seed + `docs/kviz-pregled.md`, `logic/kviz-sadrzaj.test.ts`. Ti pregledaš pitanja. *(patch)*
2. ✅ **Logika i testovi** (0.16.2): `logic/kviz.ts` (bodovanje, tipovi, parsiranje),
   `logic/kviz.test.ts`. Uključivanje u `duel.ts` i `Math.max(0, score)` idu s ekranom. *(patch)*
3. ✅ **Migracija `0015_kviz.sql`** (0.16.2; 0014 je rezervisan za `asocijacije_on`;
   PGlite `scripts/sql-tests/kviz.mjs` — 79 provjera prolazi, `asocijacije.mjs` i dalje prolazi;
   primijenjena na bazu 2026-11-28 s 315 pitanja — md5 sadržaja = `kviz.json`) + seed: tabela, `_kviz_new`, `_kviz_close`, `_kviz_next`, `_kviz_timeout`,
   `duel_kviz_answer`, grane u `_duel_generate` / `_duel_tick` / `_duel_play_seconds`,
   `duel_submit` odbija kviz. Testirana u PGlite (§6.2). Primjena na bazu tek uz tvoje
   odobrenje i nakon 0013. *(patch)*
4. ✅ **Ekran** (0.17.0) iz §3.5 s ⭐ animacijama iz §4: `view/kvizView.ts` (`KvizPart`), `kviz.css`,
   tanke kuke u `SestobojApp.ts`, tipovi/parsiranje u `duel.ts`, `api.kvizAnswer`, `Math.max(0, score)`.
   Lažni server za razvoj `view/kvizSim.ts` (prati SQL, bot protivnik; `__sestoboj.debugKvizSim()`),
   s testom `kvizSim.test.ts`. Odigrana cijela runda klikovima u pregledniku. *(minor)*
   ✅ **Pravi dvoboj preko servera** (2026-11-28, 0.17.3): dva prozora (5173 / 5174), dva naloga,
   sobi 7H8C u bazi ručno `stages = {kviz}`. Provjereno: intro bez teksta pitanja u bazi, svih 10
   pitanja s prelazima bez klika, oba tačno skoro istovremeno (brži dobija 6), brz netačan + spor
   tačan, „Ne znam“, niko ne odgovori, odgovor samo jednog, ponovno učitavanje usred pitanja
   (vraćen izbor „C“, dugmad zaključana), kraj 12 : 15 isti u oba prozora i u bazi.
   🐞 Nađeno: kopija kartice koja izleti (i „−3“, konfete) ostajala je na ekranu u skrivenoj
   kartici preglednika, jer animacija tamo ne završi. Popravka: `removeAfter` (najkasnije trajanje
   + 400 ms) i bez izlaska kartice kad je stranica skrivena. Razlika brzine ispod 0,1 s u ms.
5. ✅ **Objava** (2026-11-28): push na `main` (0.17.3), pa `0016_asocijacije_kviz_on.sql` primijenjena na bazu (napisana u 0.17.2 — kviz i
   Asocijacije zajedno, 9 rundi; PGlite: cijela partija prolazi do kraja). Ranije planirano: `_duel_stages()` dobija
   `kviz` jednom, na mjestu iz `MINI_GAME_ORDER` (poslije Parova, prije Asocijacija). Starije
   verzije aplikacije ne znaju prikazati `kviz`, zato tek nakon objave.
6. `CODEBASE.md`: sekcija Šestoboj → Ko ne zna, ne zna; `README.md` i `CHANGELOG.md` uz svaki
   commit.

## 6. Testiranje (sve prije slanja na `main`)

### 6.1 Automatski — TS (`npm test`)

- **Bodovanje** (`kvizPoints`), tabela slučajeva koja se doslovno ponavlja u SQL testu:
  oba tačna (p1 brži / p2 brži / isto vrijeme → domaćin), jedan tačan drugi netačan (oba
  redoslijeda brzine), oba netačna (−3 / −3), tačan + „Ne znam“, tačan + bez odgovora, netačan
  + „Ne znam“, oba „Ne znam“, nijedan nije odgovorio.
- **Parsiranje** stage_data/stage_result: ispravno, nedostaju polja, pogrešni tipovi, `q` van
  opsega, `odgovori` nije 4 → `null`, nikad izuzetak.
- **Sadržaj**: sva pravila iz §2.1, dovoljno pitanja svake težine za 30 partija, kategorije
  izbalansirane.
- `npm run build` (tsc bez grešaka).

### 6.2 Automatski — SQL u PGlite (`scripts/sql-tests/kviz.mjs`, kao `asocijacije.mjs`)

Migracije 0001…0013 + nova + seed, dva korisnika, pa:

- Cijela runda 10 pitanja, oba igrača odgovaraju; zbir u `p1_score`/`p2_score` = zbir iz TS
  `kvizPoints` za iste ulaze; `reveal` i `stage_result` tačni; prelaz na sljedeću igru.
- **Brzina**: odgovori s vještački pomjerenim `now()` (kontrolisani timestamp u testu) —
  brži tačan dobija 6, sporiji tačan 0; isto vrijeme → domaćin; netačan brz + tačan spor.
- Istovremeni odgovori u dvije paralelne transakcije (dva PGlite klijenta ili `pg_sleep` +
  redoslijed) → zatvaranje pitanja tačno jednom, bodovi dodani jednom.
- Dupli odgovor na isto pitanje, zastarjeli `q`, `choice` = 4 / −2 / null, `stage` pogrešan,
  odgovor nakon roka + grace → `round_closed`, odgovor u `show` koraku.
- Istek: niko ne odgovori → 0 : 0 i ide dalje; jedan odgovori → zatvori se na isteku; oba
  offline cijelu rundu → jedan `duel_sync` sustigne sve korake do `reveal`.
- **Tajnost**: tokom `ask` `stage_data` ne sadrži ni tačan odgovor ni tuđi izbor; klijent
  (uloga `authenticated`) ne može čitati `kviz_questions` ni `duel_secrets`; `duel_answers`
  netaknut.
- Izbor pitanja: 4/4/2 po težini, bez ponavljanja u dvoboju, `last_used_at` se ažurira, tačan
  odgovor je na svakoj od 4 pozicije približno jednako često (1000 generisanja).
- Negativan zbir partije → `winner` tačan, `scores` upis klijenta s 0.
- Regresija: Parovi i Asocijacije u istoj bazi i dalje prolaze svoje PGlite testove (ponovo
  pokrenuti `asocijacije.mjs`).

### 6.3 Preglednik bez mreže (`dev-guest`)

- `__sestoboj.debugDuel` za svako stanje i za oba igrača: prije odgovora, moj odgovor poslan,
  protivnik odgovorio, oba, `show` (svaka kombinacija +6/0/−3), zadnje pitanje, `reveal`.
- Svijetla i tamna tema, 360 px i 412 px širine, najduže pitanje i najduži odgovori iz baze
  (prelamanje, ništa ne izlazi iz dugmeta), `prefers-reduced-motion`.
- **Neforsirani put** (`__sestoboj.debugMessage`, pouka iz Parova — `force` sakriva greške):
  realan niz poruka — moj odgovor → protivnikov odgovor i zatvaranje u istom `updated_at`,
  duple poruke, zakašnjela poruka starijeg pitanja, preskočena poruka (`show` bez prethodnog
  `answered`), reload usred pitanja i usred `show`, skriven tab pa povratak. Provjeriti da se
  animacije ne ponavljaju i ne preskaču, a bodovi ne lete dvaput.
- Konzola bez grešaka, nema curenja intervala (tajmer se gasi pri izlasku).

### 6.4 Pravi dvoboj preko servera (nakon primjene migracije)

- Dva prozora na različitim adresama (`dev` 5173 i `dev-alt` 5174 — odvojen localStorage), u
  svakom se **ti prijaviš** svojim nalogom; ja igram oba prozora kroz cijelu partiju do kviza i
  svih 10 pitanja.
- Scenariji: oba tačno (namjerno jedan pa drugi), oba skoro istovremeno (oba klika u istom
  `browser_batch`), netačan brz + tačan spor, „Ne znam“, niko ne odgovori, jedan prozor
  zatvoren usred runde (drugi mora završiti rundu na istecima), reload usred pitanja, jedan
  prozor s usporenom mrežom (provjera da server pravilno mjeri ko je brži).
- Provjera nakon svakog pitanja: oba prozora pokazuju isto (tačan odgovor, izbore, vremena,
  bodove), tabla = baza (`duels` red preko Supabase alata, samo čitanje).
- Kraj partije: pobjednik, upis rezultata (i kad je ukupno negativno), povratak u lobby.
- Na kraju proba na dva telefona (ti), pa tek onda push na `main` i `kviz_on` migracija.

## 7. Šta se ne mijenja

`duel_answers`, ostale mini-igre i njihova pravila, `_duel_resolve` (kviz, kao Parovi i
Asocijacije, sam upisuje rezultat), stare partije (zadržavaju svoj spisak rundi).

## 8. Odluke koje trebaš potvrditi

1. **Jedna runda od 10 pitanja** u partiji (bez zamjene domaćina; domaćin samo odlučuje
   izjednačenje u milisekundi). Alternativa: dvije runde po 10 → do 120 bodova, previše u
   odnosu na ostale igre.
2. **Rok 10 s po pitanju**, prikaz tačnog odgovora **3 s**.
3. Dugme **„Ne znam“** (0 bodova) i zatvaranje pitanja čim oba odgovore.
4. Netačan brz + tačan spor → tačan dobija **+6** (brzina se poredi samo među tačnima).
5. Odgovor se ne može promijeniti nakon klika.
6. Protivnik vidi **da** sam odgovorio, ali ne i šta.
7. Ukupni rezultat partije može biti negativan u dvoboju; u `scores` se upisuje 0.
8. 300 pitanja na početku, raspodjela težine 4/4/2 po partiji.
9. Izbor animacija iz §4 (⭐ su moje preporuke).
