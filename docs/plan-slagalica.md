# Plan: mini-igra Slagalica (`rijec`) u Lagalici

Mini-igra ključa `rijec` (ime „Slagalica“ u `names.ts`). Igrači iz 12 slova slažu
najdužu riječ, a računar na kraju pokaže svoju riječ.

## 1. Šta sam našao u podacima

**`public/rjecnik.json`**: 47 414 odrednica (`rijec`, `odrednica`, `znacenje`). Kad se izbace
fraze („baviti se“, „auto-stop“) i ostave samo čista slova, ostaje **~44 000 riječi**, od toga
**~40 900 dužine 3–12 slova**.

- Ima samo **osnovne oblike** (nominativ jednine, infinitiv). **Odluka:** igrač smije i druge
  oblike („kuće“, „kući“, „pišem“), a računar daje samo osnovni oblik. Oblike daje hunspell
  (vidi stanje nakon čišćenja ispod).
- **OCR greške**: oko 8–10 % dugih riječi je oštećeno: `neutronskl`, `punoljetnlk`,
  `naočiglčd`, `opsjednđtost`, `neznabbžački`, `piinictn`. Tipični obrasci su `i`→`l` na kraju
  (‑skl, ‑nl, ‑lk, ‑čkl), pogrešno `đ`, udvojena slova i riječi bez samoglasnika.
- Rasprostranjenost slova: a 12,4 %, i 11,1 %, o 7,2 %, t 7,0 %, r 6,9 %, e 6,8 %, n 6,8 % …
  najrjeđa su ž, h, ć, f, đ (ispod 0,6 %).
- Dužine riječi: najviše ih ima od 7 do 10 slova, dužine 12 ima 2 695.

**Slova i dvoznaci**: igra koristi bosansku abecedu od **30 slova**, gdje su `dž`, `lj` i `nj`
po jedna pločica i broje se kao jedno slovo. Riječ kao „nadživjeti“ (d+ž, nije dvoznak)
radi bez posebne logike, jer server provjerava *niz pločica* koje je igrač izabrao
(vidi tačku 4).

### Stanje nakon čišćenja (korak 1, gotovo)

- Zadržano **42 012** riječi od 3 do 12 slova: 19 582 potvrđuje hunspell, 95 je popravljeno
  (`neutronskl` → `neutronski`), a 22 335 nema u hunspellu, ali izgledaju ispravno.
- U toj nepotvrđenoj grupi ima nešto smeća i pogrešnih oblika (procjena 3–5 %), npr.
  `abdiririlnje` i `kojnicima`. Zato **igrači smiju koristiti sve riječi**, a **računar i
  provjera kvaliteta slova koriste samo potvrđene** (~19 700). Računar tako nikad ne pokaže
  pokvarenu riječ.
- Simulacija generatora sa samo potvrđenim riječima: najduža riječ računara je 7–11 slova,
  prosjek ~8,2, a novo izvlačenje je rijetko potrebno (prosječno 0,13 puta).
- **Oblici riječi**: iz hunspella je dodano još **239 266** oblika (padeži, glagolski oblici)
  od 3 do 12 slova. Ukupno igrači imaju **281 278** riječi, a računar **19 677**. Oblici
  postoje samo za riječi koje hunspell zna; nepotvrđene riječi iz rječnika (turcizmi i
  slično) prolaze samo u osnovnom obliku.
- Fajlovi: `scripts/data/slagalica-rijeci.txt` (`*` = smije računar), `slagalica-tezine.json`
  (iz osnovnih oblika), `slagalica-izvjestaj.md`, `slagalica-blokirane.txt` i
  `supabase/seed/slagalica_words_1..12.sql` (po 25 000 redova, ~550 KB; kolona `computer`).

### Korak 2 (gotovo): `src/games/sestoboj/logic/slagalica.ts`

- Pločice (`ALPHABET`, `splitTiles`, `tileLabel`), `wordFromIdx` (indeksi → riječ, kao na
  serveru) i `findTiles` (podržava i dvoznak kao dva slova).
- Bodovanje `scoreRijec` i `computerTargetLen` (45/35/20 %, min 5 slova).
- Referentni generator `drawLetters` s konstantama koje SQL mora prepisati.
- Testovi: `slagalica.test.ts`, 18 testova, uključujući provjeru rječnika i kvaliteta generatora.
- `duel.ts`: tipovi i parsiranje `RijecStageData` i `RijecStageResult`. U `SestobojApp.ts`
  postojeći ekrani Moj broj sad provjeravaju `type === 'broj'`.

## 2. Generisanje slova (simulacija, 400 kompleta po metodi)

| Metoda | Prosjek najduže riječi | Najduža ≤ 5 slova | Najduža ≥ 8 slova |
|---|---|---|---|
| Potpuno nasumično (30 slova jednako) | 4,9 | 60 % | 3 % |
| Po učestalosti slova | 7,6 | 3 % | 52 % |
| **Učestalost + kvota samoglasnika + ograničenja** | **8,3** | **0,5 %** | **78 %** |
| „Sjeme“ (ubaci pravu riječ od 7–10 slova) | 9,1 | 0 % | 94 % |

**Preporuka: treća metoda, uz provjeru kvaliteta.**

1. Broj samoglasnika (a, e, i, o, u): 4 (25 %), 5 (50 %) ili 6 (25 %).
2. Samoglasnici i suglasnici se biraju po učestalosti iz rječnika (težine su upisane u SQL).
3. Isto slovo smije doći najviše 2 puta, a rijetko slovo (f, h, đ, dž, ć, ž …) najviše jednom.
4. **Provjera kvaliteta**: ako je najduža moguća riječ kraća od 7 slova, slova se izvlače
   ponovo (najviše 20 puta). Tako skoro nikad ne ispadne „loš“ komplet.

Metoda „sjeme“ daje preduge riječi i slova koja odaju riječ, pa je ne preporučujem.

## 3. Pravila bodovanja (tvoja formula)

```
BODOVI = broj slova + 6 (duža riječ od protivnika) + bonus (3 = kao računar, 6 = duža od računara)
```

- Neispravna riječ (nije u rječniku ili koristi slova kojih nema) vrijedi 0 i ne učestvuje.
- Igrač s dužom ispravnom riječi dobija **slova + 6** i **bonus** prema računaru.
- **Neriješeno** (iste dužine): domaćin se računa kao pobjednik i dobija +6 i bonus.
- **Protivnik** dobija samo broj slova svoje ispravne riječi (bez +6 i bez bonusa).
- Ako samo jedan igrač ima ispravnu riječ, on je pobjednik.

> ✅ Potvrđeno: gubitnik dobija bodove za broj slova svoje ispravne riječi.

Primjer: računar „orkestar“ (8). A ima 9 slova, B ima 7 → A: 9 + 6 + 6 = **21**, B: **7**.

### Računar („slabiji“, kako si tražio)

Server nađe najdužu moguću dužinu `N`, pa izvuče ciljnu dužinu:

| Računar daje | Vjerovatnoća |
|---|---|
| `N` (najdužu) | 45 % |
| `N − 1` | 35 % |
| `N − 2` | 20 % |

Zatim izabere nasumičnu riječ te dužine (najmanje 5 slova). Tako dobar igrač u otprilike
polovini rundi može dobiti +6. Postoci su u jednoj SQL funkciji i lako se podešavaju.
Riječ računara se računa tek u `_duel_resolve`, pa je klijent ne vidi prije kraja runde.

## 4. Arhitektura (prati obrazac „Moj broj“)

Server je sudija. Rječnik je u Postgresu, a klijent nikad ne odlučuje o bodovima.

### 4.1 Skripta za rječnik: `scripts/build_slagalica_words.py`

- Ulaz: `rjecnik.json` i hunspell `bs_BA` rječnik (LibreOffice dictionaries; samo za
  provjeru pri izgradnji, ne ide u aplikaciju; licencu provjeravam pri preuzimanju).
- Koraci: normalizacija (mala slova), samo slova abecede, 3–12 pločica, heuristički filteri
  (‑skl/‑nl/‑lk/‑čkl, `ii`, udvojeni suglasnici, nema samoglasnika), pa provjera hunspellom.
  Ako hunspell ne prepozna riječ, skripta pokuša popravku `l→i` na kraju (`neutronskl` →
  `neutronski`) i zadrži je ako je popravljena riječ ispravna.
- Opcionalno filtrira psovke i vulgarne riječi (publika je porodica) iz male liste
  `scripts/data/blokirane.txt`.
- Izlaz:
  - `supabase/seed/slagalica_words_*.sql` (u dijelovima od ~10 000 redova, da ih SQL editor
    može primiti) ili jedan CSV za uvoz kroz Table Editor;
  - `src/games/sestoboj/data/slagalica-tezine.ts` i SQL konstante s težinama slova;
  - izvještaj: koliko je riječi izbačeno ili popravljeno, uz uzorak za ručni pregled.
- **Premjestiti** PDF i `rjecnik.json` iz `public/` u `scripts/data/` (inače Vercel javno
  servira PDF od 38 MB i JSON od 8,7 MB). PDF ide u `.gitignore`, jer je zaštićen
  autorskim pravom i ne commitamo ga.

### 4.2 Baza: `supabase/migrations/0007_slagalica.sql`

- Tabela `slagalica_words(word text primary key, len smallint, mask integer, counts smallint[30])`.
  - `mask` je bit-maska slova koja riječ koristi, za brzi predfilter
    `(mask & ~rack_mask) = 0`. `counts` je broj svake pločice.
  - RLS uključen, bez ijedne policy: klijent ne čita tabelu, koriste je samo security
    definer funkcije.
- `_slagalica_tiles(text) → text[]`: rastavlja riječ na pločice (dž, lj, nj).
- `_slagalica_best_len(rack text[]) → int` i `_slagalica_pick_computer(rack) → text`:
  predfilter preko maske, provjera `counts <= rack_counts`, i `order by len desc`.
- `_slagalica_letters() → text[]`: algoritam iz tačke 2 s provjerom kvaliteta.
- `_duel_new_stage_data('rijec')` → `{type:'rijec', letters:[12 pločica]}`. Slova su javna,
  ništa nije tajno.
- `_duel_play_seconds('rijec')` = **60 s** (kao na TV-u; `broj` ostaje 90 s).
- Odgovor igrača `duel_submit`: `{idx: [indeksi pločica 0..11]}`. Server provjeri da su
  indeksi jedinstveni, sastavi riječ iz `letters` i potraži je u `slagalica_words`. Zbog toga
  dvoznaci i „nadživjeti“ rade sami od sebe, a klijent ne može podmetnuti slova kojih nema.
- Nova grana u `_duel_resolve`: bodovanje iz tačke 3 i `stage_result`
  `{type:'rijec', host, computer:{word,len}, p1:{word,len,valid,points}, p2:{…}}`.
  Kao i do sada, sve ide **jednim UPDATE-om**.
- `_duel_stages()` → `{rijec, rijec, broj, broj}`: svaki igrač je jednom domaćin u svakoj
  mini-igri.

### 4.3 TypeScript

- `logic/slagalica.ts` (čista logika, testovi u `slagalica.test.ts`):
  - `ALPHABET` (30 pločica), `splitTiles(word)`, `wordFromIdx(letters, idx)`;
  - `scoreRound(p1, p2, computerLen, hostIsP1)`, ista pravila kao SQL (testovi pokrivaju
    sve grane: pobjeda, neriješeno, neispravne riječi, bonus 0/3/6).
- `logic/duel.ts`: proširiti `parseDuel` za `rijec` stage data i rezultat.
- `view/SestobojApp.ts`, ekran runde `rijec`:
  - faza `generate`: domaćin vidi dugme **„Generiši“**, a protivnik „Čeka se domaćin…“;
  - `play_from`: 12 pločica se vrte i otkrivaju jedno po jedno (isti tajming kao brojevi);
  - igra: tap na pločicu je dodaje u riječ (pločica se zatamni), tap na slovo u riječi ga
    vraća, plus dugmad ⌫ i „Obriši“, brojač slova i tajmer 60 s; „Potvrdi“ ili automatska
    predaja na isteku;
  - **live indikator** „✓ riječ postoji“: lijeno učita `slagalica-rijeci.txt` (~150 KB
    gzip), keširan za offline. Ne otkriva ništa što server ne bi i inače prihvatio;
  - otkrivanje: riječi oba igrača, riječ računara, raspodjela bodova (+6 i bonus posebno),
    oznaka „domaćin“ kod neriješenog.
- Boje samo iz `colorway.css` (`--sb-tile-*`). Po potrebi dodati tokene za
  „pločica iskorištena“.
- `names.ts`: dodati `'rijec'` u `READY_MINI_GAMES`.

## 5. Redoslijed rada (commitovi na `development`)

1. **Rječnik**: premjestiti izvorne fajlove, napisati skriptu za čišćenje i generisati seed i
   izvještaj. Pregledaš uzorak izbačenih i popravljenih riječi. *(patch)*
2. **Logika i testovi**: `slagalica.ts` + testovi + simulacija generatora (u skripti), da se
   potvrdi raspodjela iz tačke 2. *(patch)*
3. ✅ **Migracija `0007_slagalica.sql`**: testirana lokalno u PGlite (migracije 0001–0007 i
   cijeli seed, generator, računar, sve grane bodovanja) i primijenjena na projekat
   Anesove-igrice. Rječnik se puni CSV uvozom (`supabase/seed/slagalica_words.csv`) kroz
   Table Editor. `_duel_stages()` se još ne mijenja. *(patch)*
4. ✅ **UI** (0.10.0): ekran runde, vrtnja slova, slaganje (tap, tastatura, 🔀 ⌫ C), oznaka
   „✓ riječ postoji / ✗ nema u rječniku“ dok igrač slaže (RPC `slagalica_check`, migracija 0008,
   primijenjena), otkrivanje s raspodjelom bodova i riječi računara. Provjereno u pregledniku u
   gost režimu sa svim fazama. **Objava:** push na `main`, pa pokrenuti `0009_slagalica_on.sql`
   (partija = Slagalica × 2 + Moj broj × 2), pa probati dvoboj na dva telefona.
5. ✅ `CODEBASE.md` ažuriran (sekcija Šestoboj → Slagalica).

## 6. Otvorena pitanja

- Hunspell `bs_BA`: riješeno. Licenca je GPL/LGPL/MPL i koristi se samo pri izgradnji.
- Live indikator: riješeno provjerom na serveru (RPC), bez učitavanja rječnika na telefon.
