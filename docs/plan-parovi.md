# Plan: mini-igra Parovi (`parovi`) u Lagalici

Mini-igra ključa `parovi` (ime „Parovi“ u `names.ts`, ikonica 🔗). Uz postavljeno pitanje
(npr. „Spoji državu s glavnim gradom“) igrači spajaju **8 pojmova iz lijeve kolone** s
odgovarajućim pojmom iz **desne kolone**.

## 1. Pravila (kako ih razumijem)

- Svaka runda ima **domaćina** (`_duel_host`, kao do sada): to je igrač „čija je spojnica“.
  Partija ima dvije runde Parova, pa je svaki igrač jednom domaćin.
- Lijevi pojmovi idu **redom odozgo nadolje**. Za svaki pojam:
  1. **Domaćin** bira jedan pojam iz desne kolone.
     - Tačno → **+2** domaćinu, par je spojen, ide se na sljedeći pojam.
     - Netačno (ili istekne vrijeme) → isti pojam dobija **protivnik**.
  2. **Protivnik** ima jedan pokušaj za taj pojam.
     - Tačno → **+2** protivniku. Netačno / isteklo → par ostaje nespojen.
  3. Sljedeći pojam opet prvo pokušava domaćin.
- Kad se prođe svih 8 pojmova, runda je gotova i prikazuju se tačni parovi.
- Najviše **16 bodova** po rundi.

> ✅ Potvrđeno: protivnik pokušava **odmah nakon svakog promašaja** (ne na kraju kao na TV-u),
> lijeva kolona ide **fiksno odozgo nadolje**, tajmer je **12 s po potezu** (i za preuzimanje).

## 2. Zašto je ovo drugačije od Slagalice i Mog broja

Dosadašnje mini-igre su **istovremene**: oba igrača igraju, svako preda jedan odgovor,
server na kraju sudi (`duel_submit` → `_duel_resolve`). Parovi su **potezna** igra s mnogo
malih poteza, a protivnik uživo gleda šta drugi radi. Zato treba:

- **javno stanje runde** u `duels.stage_data` koje se mijenja nakon svakog poteza
  (Realtime ga šalje oboma),
- **tajni ključ** (koji desni pojam ide uz koji lijevi), koji klijent ne smije vidjeti
  do kraja runde,
- **tajmer po potezu** umjesto jednog tajmera za cijelu rundu.

Okvir faza ostaje isti: `generate` (domaćin pritisne „Generiši“) → `play` (potezi) →
`reveal` → sljedeća runda. Svaki potez je i dalje **jedan UPDATE** reda `duels`.

## 3. Baza parova (sadržaj pravimo mi)

### 3.1 Izvorni fajl: `scripts/data/parovi.json`

Pišemo ga ručno, lako se čita i mijenja:

```json
[
  {
    "id": "glavni-gradovi-evropa-1",
    "tema": "Geografija",
    "pitanje": "Spoji državu s njenim glavnim gradom",
    "parovi": [
      ["Portugal", "Lisabon"], ["Norveška", "Oslo"], ["Mađarska", "Budimpešta"],
      ["Irska", "Dablin"], ["Finska", "Helsinki"], ["Grčka", "Atina"],
      ["Češka", "Prag"], ["Rumunija", "Bukurešt"]
    ]
  }
]
```

Prijedlog tema za prvi komplet (cilj **40–50 kompleta**, da se isti ne ponavljaju često):

| Tema | Primjeri kompleta |
|---|---|
| Geografija | države – glavni gradovi, rijeke – gradovi na njima, planine – države, BiH gradovi – kantoni/regije |
| Nauka | hemijski elementi – simboli, izumi – izumitelji, planete – osobine, organi – funkcije |
| Priroda | životinje – mladunčad, životinje – glasanje, biljke – plodovi |
| Književnost | pisci – djela (domaći i svjetski), likovi – knjige |
| Film i muzika | filmovi – režiseri, crtani likovi – crtani filmovi, instrumenti – vrsta (žičani, puhački…) |
| Sport | sportisti – sportovi, klubovi – gradovi, sportovi – pojmovi (ofsajd, as, šah-mat) |
| Historija | događaji – godine, vladari – zemlje, građevine – gradovi |
| Jezik i svakodnevica | riječi – suprotnosti, turcizmi – značenja, poslovice (početak – kraj), zanimanja – alati |
| Hrana | jela – zemlje porijekla, začini – izgled/upotreba |

Pravila za pisanje kompleta (provjerava ih test, vidi 3.3):

- tačno 8 parova; svi pojmovi u kompletu jedinstveni (nema dva „Pariz“);
- **nema dvosmislenosti**: svaki lijevi pojam smije odgovarati samo jednom desnom
  (npr. ne „Dunav – Beč“ i „Dunav – Beograd“ u istom kompletu);
- pojam najviše ~22 znaka, da stane u kolonu na telefonu;
- bosanski, ijekavica, latinica; porodična publika.

### 3.2 Tabela: `public.parovi_sets`

`(id text primary key, tema text, pitanje text, parovi jsonb /* [[lijevo, desno] × 8] */,
active boolean default true, last_used_at timestamptz)`.

- RLS uključen, bez policy-ja — klijent je ne čita (inače bi mogao pročitati rješenja).
- Seed: `supabase/seed/parovi_sets.sql`, generiše ga mala skripta
  `scripts/build_parovi.mjs` iz `parovi.json` (upsert po `id`, pa se izmjene samo ponovo pokrenu).
- Izbor kompleta: nasumično od aktivnih koji nisu već korišteni u ovom dvoboju, uz prednost
  onima s najstarijim `last_used_at` (manje ponavljanja među partijama).

### 3.3 Provjera sadržaja

`src/games/sestoboj/logic/parovi.test.ts` čita `scripts/data/parovi.json` i provjerava
sva pravila iz 3.1 (broj parova, jedinstvenost, dužina, jedinstveni `id`).

## 4. Arhitektura

### 4.1 Javno stanje (`stage_data`) i tajni ključ

`_duel_new_stage_data('parovi')` izabere komplet i **promiješa desnu kolonu**:

```jsonc
stage_data = {
  "type": "parovi",
  "pitanje": "Spoji državu s njenim glavnim gradom",
  "left":  ["Portugal", …],            // 8, redom
  "right": ["Prag", "Oslo", …],        // 8, promiješano
  "cur": 0,                            // koji lijevi pojam je na redu (0..7, 8 = kraj)
  "turn": "p1",                        // ko sada bira ("p1" | "p2")
  "steal": false,                      // true = protivnik pokušava nakon promašaja
  "move": 0,                           // brojač poteza (zaštita od duplog tapa)
  "links": [{ "l": 0, "r": 4, "by": "p1" }, …],  // tačno spojeni
  "misses": [{ "l": 1, "r": 2, "by": "p1" }, …]  // promašaji (za animaciju i prikaz)
}
```

Tačan raspored (`lijevi i → desni j`) ide u novu privatnu tabelu
**`public.duel_secrets(duel_id, stage, data jsonb)`** (RLS bez policy-ja, kao `duel_answers`).
Biće korisna i za Skocka i Asocijacije.

### 4.2 Potez: RPC `duel_parovi_pick(p_id, p_stage, p_move, p_right)`

1. zaključa red (`_duel_lock_mine`), provjeri `phase = 'play'`, `stage`, `now() >= play_from`
   i da je `p_move = stage_data.move` (inače potez je zastario → samo vrati stanje);
2. provjeri da je pozivalac `turn`, da je `p_right` 0..7 i da taj desni pojam još nije spojen;
3. uporedi s ključem iz `duel_secrets`, pa **jednim UPDATE-om**: bodovi (`p1_score`/`p2_score`
   + 2), `links`/`misses`, sljedeći `cur`/`turn`/`steal`, `move + 1`, novi `deadline` za potez;
4. ako je to bio zadnji pojam → `_duel_resolve` (u istom UPDATE-u ide `phase = 'reveal'`).

Bodovi se dodaju odmah po potezu (tabla rezultata uživo raste), a `stage_result` na kraju samo
sažme rundu.

### 4.3 Tajmer po potezu

- Kolona `deadline` u fazi `play` za Parove znači **rok tekućeg poteza**.
- **12 s po potezu**, i za domaćina i za protivnika kod preuzimanja
  (najduža runda ≈ 8 × 24 s ≈ 3,2 min; obično znatno kraće).
- `_duel_tick` (zove ga `duel_sync`, klijent ga zove svakih 5 s i na isteku): za `parovi`
  u fazi `play` nakon `deadline + grace` poziva `_parovi_timeout` = isto kao promašaj bez
  izabranog pojma. Ako su oba igrača offline, runda se ipak završi kad se neko vrati.
- Klijent aktivnog igrača na isteku sam pozove `duel_sync` (kao auto-predaja danas).

### 4.4 Kraj runde: grana `parovi` u `_duel_resolve`

`stage_result = {type:'parovi', host, key:[desni indeks za svaki lijevi],
p1:{points}, p2:{points}}` — tek tada klijent saznaje rješenja nespojenih parova.
Bodovi su već upisani tokom poteza, pa se ovdje ne dodaju ponovo.

### 4.5 TypeScript

- `logic/parovi.ts` (čista logika + testovi): `applyPick(state, key, right)` → novo stanje i
  bodovi, `nextTurn`, `isFinished`, `roundPoints`. **Mora pratiti SQL** (kao `slagalica.ts`);
  testovi pokrivaju: tačno, promašaj → preuzimanje, preuzimanje tačno/netačno, istek vremena,
  zadnji pojam, zastarjeli `move`.
- `logic/duel.ts`: tipovi i parsiranje `ParoviStageData` i `ParoviStageResult`.
- `net/api.ts`: `pickPair(id, stage, move, right)`.
- `view/SestobojApp.ts` — `renderParoviPlay` / `renderParoviReveal`:
  - gore pitanje, ispod dvije kolone po 8 dugmadi (lijevo pojmovi, desno ponuđeni);
  - tekući lijevi pojam istaknut; traka „**Tvoj red**“ / „**Protivnik spaja…**“ /
    „**Prilika za tebe!**“ (preuzimanje) i tajmer poteza;
  - tap na desni pojam = potez (dugmad se zaključaju dok ne stigne odgovor servera);
  - spojeni par dobije boju igrača koji ga je spojio (`--sb-p1` / `--sb-p2`) i tanku SVG
    liniju između kolona; promašaj kratko zatrese dugme crveno;
  - protivnik sve poteze vidi uživo (Realtime), uz istu animaciju;
  - `play_from`: kolone se otkrivaju red po red (3 s, isti tajming kao kod drugih igara);
  - otkrivanje: svi tačni parovi, nespojeni posebno označeni, bodovi oba igrača u rundi.
- Boje samo iz `colorway.css`; po potrebi novi tokeni (npr. `--sb-link-miss`).
- `__sestoboj.debugDuel(...)` za sve faze (domaćin bira, preuzimanje, gledanje, otkrivanje).
- `names.ts`: `'parovi'` u `READY_MINI_GAMES`; `PLAY_MS` ne važi za Parove (tajmer po potezu).

## 5. Redoslijed rada (commitovi na `development`)

1. ✅ **Sadržaj** (nacrt): `scripts/data/parovi.json` s 40 kompleta, `scripts/build_parovi.mjs`
   → `supabase/seed/parovi_sets.sql` + `docs/parovi-pregled.md`, test sadržaja
   (`logic/parovi.test.ts`, 41 test prolazi). Čeka tvoj pregled kompleta. *(patch)*
2. ✅ **Logika i testovi**: `logic/parovi.ts` (`applyPick`, `roundPoints`, `shuffleRound`…),
   tipovi i parsiranje `ParoviStageData` / `ParoviStageResult` u `duel.ts`. *(patch)*
3. ✅ **Migracija `0010_parovi.sql`** (primijenjena na projekat Anesove-igrice 2026-11-28,
   zajedno sa seedom `parovi_sets.sql` — 40 kompleta): tabele `parovi_sets` i `duel_secrets`, `_parovi_new` (izbor kompleta i
   miješanje, poziva ga redefinisani `_duel_generate`), `_parovi_step` (isto kao `applyPick`),
   `_parovi_commit` (jedan UPDATE; na kraju runde odmah `reveal` sa `stage_result.key`),
   `_parovi_timeout` (u `_duel_tick`; sustiže više isteklih poteza odjednom), RPC
   `duel_parovi_pick(id, stage, move, right)` (greške `not_your_turn`, `invalid_answer`,
   `round_closed`), a `duel_submit` odbija Parove. `_duel_resolve` se ne mijenja.
   Testirana u PGlite 0.5.16: migracije 0001–0010, seed (dvaput), cijela runda, preuzimanje,
   istek, zakasnio i dupli potez, sustizanje, druga runda s drugim kompletom, RLS — 39/39.
   `_duel_stages()` se još ne mijenja. *(patch)*
4. ✅ **UI** (0.14.0) u `SestobojApp.ts` + `sestoboj.css`: generisanje (prazne kolone),
   otkrivanje redova tokom vrtnje, baner „Tvoj red / Prilika za tebe! / protivnik spaja“,
   tap na desni pojam (`api.pickPair`), linije i boje igrača za spojene parove, pogodak
   poskoči, promašaj se trese (crveni rub), „+2“ odleti na tablu nakon svakog pogotka,
   „🎯 na redu“ na tabli, tajmer 12 s (žuri na 4 s), otkrivanje svih parova i bodova.
   Provjereno u pregledniku (gost, `debugDuel`): sve faze, oba igrača, svijetla i tamna tema.
   Pravi potezi preko servera nisu probani u pregledniku (gost nema API) — proba na dva telefona.
5. ✅ **Objava**: 0.14.1 pushano na `main`, pa primijenjena `0012_parovi_on.sql` (`{rijec, rijec,
   broj, broj, parovi, parovi}`; broj 0011 je zauzela migracija za vrtnju od 5 s).
   Preostaje: proba na dva telefona (pravi potezi preko servera).
6. ✅ `CODEBASE.md`: sekcija Šestoboj → Parovi.

## 6. Odluke

1. Preuzimanje: protivnik odmah nakon svakog promašaja. ✅
2. Tajmer: 12 s po potezu (domaćin i preuzimanje). ✅
3. Lijeva kolona: fiksno odozgo nadolje. ✅
4. Prvi komplet: 40 kompleta u `scripts/data/parovi.json` (nacrt napisao Claude, čeka tvoj pregled).
