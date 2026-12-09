# Plan: Slagalica za 2–6 igrača („Grupna igra“)

Cilj: u Slagalici (`src/games/sestoboj/`, slug `sestoboj`) do **6 ljudi igra istu partiju
istovremeno**, svako na svom telefonu. Postojeći dvoboj 1 na 1 ostaje kakav jeste.

Status (2026-12-09): faze 0–3 izašle u 0.28.0 (čekaonica, Slagalica, Moj broj, kraj; baza 0029).
Faza 4 (Kviz) spojena u development kao 0.30.0: baza `0030_sestoboj_grupa_kviz.sql`,
uključivanje `0031_sestoboj_grupa_kviz_on.sql` tek poslije izdanja klijenta. Prikaz tačnog
odgovora u grupi traje 4 s (u dvoboju 3 s), jer je na listi do 6 igrača.
Faza 5 (Skocko) spojena kao 0.31.0: baza `0032_sestoboj_grupa_skocko.sql` (+ `grupa_moje`),
uključivanje `0033_sestoboj_grupa_skocko_on.sql` (zamjenjuje 0031: isti spisak + sifra) tek
poslije izdanja klijenta. Pregled runde Skocka traje 10 s i pokazuje sve table kao male table.
Faza 6 (Parovi) spojena kao 0.32.0: baza
`0034_sestoboj_grupa_parovi.sql`, uključivanje `0035_sestoboj_grupa_parovi_on.sql` (zamjenjuje
0033: isti spisak + parovi prije kviza) tek poslije izdanja klijenta. Pregled (10 s): desna
kolona se posloži u tačne parove (linije za moje pogotke), ispod lista svih igrača s 8
kvadratića (pogodak / promašaj / nije stigao).
Faza 7 (Asocijacije) urađena na grani `igra/sestoboj-grupa-asocijacije`: baza
`0036_sestoboj_grupa_asocijacije.sql`, uključivanje `0037_sestoboj_grupa_asocijacije_on.sql`
(zamjenjuje 0035: isti spisak + asocijacije × N → puna partija) tek poslije izdanja klijenta.
Rok poteza ostaje 30 s / 20 s poslije pogotka (kao u dvoboju). Igrač na potezu koji izađe odmah
predaje potez sljedećem. Iznad table traka „Red:“, na semaforu igrač na potezu pulsira, a
domaćin runde ima krunu; bodovi dolete poslije svakog pogotka.
Ostaje faza 8 (dorada) po potrebi.

## 1. Polazno stanje (zašto ovo nije sitna promjena)

- Sve je napravljeno za tačno dva igrača: tabela `duels` ima kolone `p1/p2`, `p1_score/p2_score`,
  `p1_submitted/p2_submitted`, `p1_ready/p2_ready`; `stage_result` ima ključeve `p1`/`p2`;
  `stage_points` je `[p1, p2]`.
- Skocko, Parovi i Asocijacije su u dvoboju na poteze s „domaćinom runde“ i krađom poteza.
- `p1/p2` se javlja u 12 migracija i u ~20 TS fajlova (najviše `view/SestobojApp.ts`, 2600 linija).

## 2. Odluka: poseban način igre, dvoboj se ne dira

Novi način **„Grupna igra“ (2–6 igrača)** s vlastitim tabelama i RPC-ovima (prefiks `grupa_*`).
Partije dvoboja koje se sad igraju i stari klijenti nisu ugroženi, a grupa izlazi igru po igru.

Dupliranje smanjujemo tako što grupne funkcije **pozivaju postojeće čiste pomoćne funkcije**
(`_slagalica_letters`, `_slagalica_word`, `_slagalica_computer`, `_broj_eval`,
`_skocko_feedback`, `_asoc_match`, `_kviz_points` gdje odgovara) i iste tabele sadržaja
(`slagalica_words`, `parovi_sets`, `asocijacije_sets`, `kviz_questions`).

## 3. Pravila mini-igara u grupi (potvrđeno)

N = broj igrača na početku partije (2–6). Izjednačeni igrači uvijek dobiju iste bodove
(nema prednosti domaćina).

| Mini-igra | Runde | Domaćin | Pravila u grupi |
|---|---|---|---|
| **Slagalica** (`rijec`) | 2 | nema | kao sad: svako slaže svoju riječ 60 s. Bodovi = broj slova; **+6** svima s najdužom riječi; **+3/+6** ako je ta riječ = / > računarove; ostali dobiju svoja slova |
| **Moj broj** (`broj`) | 2 | nema | kao sad, 90 s. **10** bodova svima koji su najbliže cilju (tačno ili najmanja razlika), ostali 0 |
| **Skocko** (`sifra`) | 1 | nema | **svako pogađa na svojoj tabli**, svi imaju istu tajnu, 6 pokušaja, 90 s. Bodovi po pokušaju kao sad: 20/20/20/20/15/10; nema 7. pokušaja. Tuđe table se vide tek u rezultatu runde (za vrijeme igre samo „Ana: 3. pokušaj“ / „Ana: pogodila“) |
| **Parovi** (`parovi`) | 1 | nema | **svako spaja na svojoj tabli, ali svi imaju iste parove** (isti skup, isti redoslijed lijevih pojmova, isto promiješani desni). Svojim tempom, **jedan pokušaj po pojmu**, **2 boda** po pogotku (najviše 16), 60 s ukupno. Za vrijeme igre se od drugih vidi samo napredak („Ana: 5/8“), tuđe table tek u rezultatu runde |
| **Ko ne zna, ne zna** (`kviz`) | 1 | nema | **15 pitanja** (umjesto 10; po težini 6/6/3 umjesto 4/4/2). **Brzina je i dalje bitna, kao u dvoboju:** najbrži tačan **+6**, sporiji tačni 0, **netačan −3**, „Ne znam“ / bez odgovora 0; isto vrijeme do ms → svi izjednačeni dobiju +6. Vrijeme svakog odgovora se ispisuje **na dvije decimale** („2,37 s“, mjereno na serveru od `q_from`). Pitanje traje 10 s ili se zatvara čim svi aktivni odgovore |
| **Asocijacije** (`asocijacije`) | **N** | **svako po jednom** | iste kao sad: igrači idu redom (od domaćina runde pa po redu sjedenja), na potezu otvore polje pa pogađaju; pogodak → nastavlja (20 s), promašaj/„Dalje“ → sljedeći igrač (30 s). Bodovanje isto (kolona 2 + još zatvorena polja; konačno 5 + nerješene kolone). Svaka runda je nova asocijacija, pa svako jednom počinje prvi |

Redoslijed partije: `rijec, rijec, broj, broj, sifra, parovi, kviz` + `asocijacije` × N
(`_grupa_stages(n)` u SQL-u). Domaćin Asocijacija u rundi i = igrač na mjestu i.

Sitna pravila koja treba poštovati u kodu:
- **Asocijacije kad su sva polja otvorena:** u dvoboju svaki igrač dobija još 2 poteza, u grupi
  **još po 1 potez svakom** (potvrđeno).
- **Igrač izašao:** preskače se u redu poteza; njegova runda Asocijacija (kao domaćina) se
  preskače, ostali i dalje svako po jednom počinju.

Procjena trajanja: 7 rundi bez Asocijacija ≈ 14 min; jedna runda Asocijacija ≈ 3–6 min (više
igrača = više poteza na redu), pa partija sa 6 igrača traje **≈ 35–50 min**, sa 3 igrača ≈ 25 min.
Ako to bude predugo, najlakše je skratiti rok poteza Asocijacija u grupi (npr. 20 s umjesto 30 s).

## 4. Soba i tok partije

- **Pravljenje:** „Grupna igra (2–6)“ → kod sobe od 4 znaka + dugme Podijeli.
- **Čekaonica:** lista igrača (do 6) s bojom i oznakom „spreman“. Onaj ko je napravio sobu
  vidi dugme **„Počni“** (aktivno od 2 igrača i kad su svi spremni). Nakon početka se niko ne
  može pridružiti; N i redoslijed sjedenja se tad zaključaju. Soba koja 15 min čeka bez
  početka se otkazuje.
- **Izlazak usred partije:** igrač dobija oznaku „izašao“, bodovi mu se zamrzavaju, partija ide
  dalje dok su ostala bar 2 igrača; ako ostane jedan, partija završava bez pobjednika za rang-listu.
- **Prekid veze:** kao dvoboj — povratak u aktivnu partiju (`grupa_my_active`), `grupa_sync`
  svakih 5 s kao rezerva za Realtime, auto-predaja odgovora na roku.
- **Kraj:** poredak po bodovima (isti bodovi = isto mjesto), podij za prva tri + lista.
  `onGameOver({score: moji bodovi})` kao i sad.

## 5. Rang-lista: pobjede iz grupe i dvoboja zajedno (potvrđeno)

Postojeća lista pobjeda (`get_duel_wins_leaderboard`, migracija 0025) dobija novu verziju koja
sabira **pobjede iz `duels` + pobjede iz `grupe`**. Ista pravila kao kod dvoboja:

- pobjeda = završena grupna partija u kojoj je igrač sam na prvom mjestu (`grupe.winner`);
- **ne broje se:** izjednačenje za prvo mjesto (`winner` null), otkazane i nezavršene partije i
  partije koje su završile jer su svi ostali izašli (`ended_early`);
- `achieved_at` = najnovija pobjeda iz bilo koje tabele; poredak i isto mjesto kao sad.

Ta izmjena ide u migraciju faze 2 (od tad grupne partije mogu završiti). Naslov iznad liste u
`index.ts` po potrebi promijeniti u „Pobjede (dvoboji i grupe)“. PGlite test:
`scripts/sql-tests/pobjede.mjs` proširiti grupnim partijama.

## 6. Baza (jedna migracija po fazi, sljedeći slobodan broj u tom trenutku)

```
grupe            id, code, status (waiting/playing/finished/cancelled), owner,
                 clanovi uuid[]  -- za RLS i Realtime: auth.uid() = any(clanovi)
                 igraci jsonb    -- [{id, name, seat 0..5, score, ready, submitted, left}]
                 stages text[], stage, phase, stage_data, stage_result,
                 stage_points jsonb  -- {"<stage>": [bodovi po seat-u]}
                 play_from, deadline, winner uuid, ended_early boolean,
                 created_at, updated_at
grupa_answers    (grupa_id, stage, user_id) → answer jsonb   -- bez pristupa klijentu
grupa_secrets    (grupa_id, stage) → data jsonb              -- tajne (Skocko, Parovi, Asocijacije, Kviz)
```

- **Svi javni podaci su u jednom redu** (`igraci` je jsonb niz), da ostane pravilo „svaka
  promjena stanja = jedan UPDATE“ i da klijent ne slaže poruke iz dvije tabele.
- RLS: select za `auth.uid() = any(clanovi)`; sve izmjene samo kroz RPC (security definer);
  GIN indeks na `clanovi`; tabela u `supabase_realtime` publikaciji.
- RPC: `grupa_create`, `grupa_join(code)`, `grupa_ready`, `grupa_start` (samo osnivač),
  `grupa_leave`, `grupa_sync`, `grupa_my_active`,
  `grupa_submit(id, stage, answer)` (Slagalica, Moj broj),
  `grupa_skocko_guess`, `grupa_parovi_pick`, `grupa_kviz_answer`,
  `grupa_asoc_open/guess/pass`. Svaki vraća `{grupa, now}`.
- **Skocko i Parovi (svako svoju tablu):** vlastiti potezi su tajni do kraja runde, jer bi
  tuđi pokušaji/spojeni parovi odali rješenje. Javno u `stage_data` je samo napredak po igraču
  (Skocko: broj pokušaja + „pogodio“; Parovi: koliko je pojmova prošao i koliko pogodio).
  Sami potezi idu u `grupa_answers`; RPC poteza vraća igraču i njegovu tablu
  (`{grupa, now, moje}`), a `grupa_moje(id)` je vraća poslije ponovnog ulaska. Sve table se
  otkrivaju u `stage_result`. Ključ Parova i tajna Skocka su u `grupa_secrets`.
- **Kviz:** server pamti vrijeme odgovora u ms od `q_from` (kao dvoboj); kad se pitanje zatvori,
  u javni dio ide izbor i vrijeme svakog igrača, a klijent ga ispisuje na dvije decimale.
- Gužva: do 6 istovremenih poziva na isti red se serijalizuje zaključavanjem reda
  (`for update`), za ovaj broj igrača bez problema. Runde u kojima svi igraju istovremeno se
  zatvaraju čim svi aktivni predaju ili na roku.
- Kod sobe: isti oblik kao dvoboj; `grupa_join` i `duel_join` moraju znati za oba prostora
  kodova (jedinstvenost među sobama koje čekaju u obje tabele), da „Pridruži se“ radi s jednim poljem.
- Svaka migracija dobija PGlite test `scripts/sql-tests/grupa-*.mjs` (bodovanje, izjednačenja,
  izlazak igrača, red poteza, auto-zatvaranje), a TS logika iste slučajeve u vitestu —
  **SQL i TS bodovanje moraju biti isti**.

## 7. Klijent

```
logic/grupa.ts        Grupa tip + parseGrupa, poredak, red poteza, _grupa_stages kopija
logic/grupaBodovi.ts  TS kopija grupnog bodovanja (prikaz rezultata i testovi)
net/grupaApi.ts       RPC omotači + watch() (postgres_changes + presence, kao api.ts)
view/GrupaApp.ts      ekrani: čekaonica → runda → rezultat runde → kraj
view/grupa/*.ts       dio po mini-igri (isti obrazac kao KvizPart / SkockoPart)
view/grupaSim.ts      lažni server s botovima: __sestoboj.debugGrupaSim({bots: 5})
grupa.css             samo tokeni iz colorway.css
```

- **Prije toga refaktor bez promjene ponašanja:** iz `SestobojApp.ts` izvući crtanje pločica
  Slagalice, tastature Mog broja, table Skocka, table Parova, table Asocijacija i letećih „+N“
  u zajedničke module u `view/`, da ih koriste i dvoboj i grupa.
- **Semafor = „Kartice“ (varijanta A iz mockupa, izabrana):** gore traka s nazivom igre i
  rundom + krug s vremenom; ispod mreža kartica po mjestu sjedenja (ne po bodovima, da se ne
  traži): 2 igrača = 2 kolone, 3 = 3, 4 = 2×2, 5–6 = 3 kolone u 2 reda. Kartica: inicijal u
  boji igrača + ime u prvom redu, bodovi + stanje u drugom („✓ predao“, „4/8“, „3. pokušaj“,
  „✓ u 3. · 20“, „✗ promašila“, „na potezu“). Moja kartica ima obrub u mojoj boji i ime „Ti“;
  igrač na potezu ima jaču pozadinu i pulsira; domaćin runde Asocijacija ima krunu. Dugo ime
  se skraćuje („…“). Tačkica „na vezi“ kao u dvoboju.
  U `colorway.css` dodati `--sb-p3 … --sb-p6` iz mockupa: `#e8690f` (narandžasta), `#0f9e8e`
  (tirkizna), `#9b45f0` (ljubičasta), `#d63aae` (roze); bijeli inicijal mora ostati čitljiv.
- **Rezultat runde:** lista svih odgovora sortirana po bodovima (riječ / broj / pokušaji…),
  „+N“ leti samo na moj čip.
- **Parovi i Skocko:** moja tabla preko cijelog ekrana (isti izgled kao dvoboj, bez krađe
  poteza), ispod semafora mali napredak drugih („5/8“, „3. pokušaj“). U rezultatu runde se
  mogu pogledati sve table.
- **Kviz:** poslije svakog pitanja lista igrača s odgovorom i vremenom na dvije decimale
  („2,37 s“, decimalni zarez), najbrži tačan istaknut.
- **Lobby Slagalice:** pored „Novi dvoboj“ / „Pridruži se“ dugme „Grupna igra (2–6)“;
  „Pridruži se“ prima i kod grupe.
- Dugme za grupnu igru se pokazuje tek kad je migracija primijenjena (na grešku „function does
  not exist“ se sakrije), pa klijent i baza mogu izaći bilo kojim redom.
- Izgled svih ekrana je u mockupu `mockups/sestoboj-grupa.html` (ulaz, čekaonica, semafor,
  rezultat Slagalice, Skocko, Parovi, Kviz, Asocijacije, kraj); kod ga prati.

## 8. Faze (svaka na svojoj grani `igra/sestoboj-grupa-<faza>`, spaja se kad korisnik kaže)

| # | Faza | Rezultat | Migracija |
|---|---|---|---|
| 0 | Mockup ✓ | potvrđen izgled, semafor A | — |
| 1 | Refaktor dijeljenih prikaza | dvoboj radi isto, kod spreman za grupu | — |
| 2 | Baza: sobe, Slagalica, Moj broj, pobjede u rang-listi | tabele, lobby RPC-ovi, bodovanje, nova `get_duel_wins_leaderboard`, PGlite testovi | da |
| 3 | Klijent: čekaonica, semafor, Slagalica, Moj broj, kraj ✓ | **prva igriva verzija** (4 runde), izdanje | — |
| 4 | Kviz (15 pitanja, brzina na dvije decimale) ✓ | + kviz (0030, uključuje 0031) | da |
| 5 | Skocko (svako svoju tablu) + `grupa_moje` ✓ | + skocko (0032, uključuje 0033) | da |
| 6 | Parovi (svako svoju tablu, isti parovi) ✓ | + parovi (0034, uključuje 0035) | da |
| 7 | Asocijacije (N rundi, redom) ✓ | + asocijacije → puna partija (0036, uključuje 0037) | da |
| 8 | Dorada | trajanje, animacije, statistika | po potrebi |

`_grupa_stages(n)` se proširuje u svakoj fazi tek **poslije** izdanja klijenta koji tu igru zna
prikazati (isti princip kao `0009`/`0012`/`0016`/`0019` kod dvoboja). Igra koju klijent još ne
zna se do tad jednostavno ne nalazi u listi rundi.

## 9. Testiranje

- vitest: `logic/grupa*.ts` (bodovanje, izjednačenja, izlazak igrača, red poteza Asocijacija).
- PGlite: svaka grupna migracija + `pobjede.mjs` s grupnim partijama.
- `grupaSim` s 5 botova za rad na izgledu bez mreže (launch config `dev-guest`).
- Pravi test: 3–6 različitih naloga u isto vrijeme (normalni + inkognito prozori, `dev` i
  `dev-alt` portovi, telefoni na istoj mreži preko `vite --host`); provjeriti istovremenu
  predaju i istovremene odgovore u Kvizu, izlazak usred runde, gubitak veze i povratak
  (moja tabla Skocka/Parova se mora vratiti).

## 10. Rizici

- **Veličina:** najveći zadatak u projektu do sad; zato faza 3 izlazi s dvije igre, ostalo postepeno.
- **Trajanje sa 6 igrača** (≈ 35–50 min, najviše zbog 6 rundi Asocijacija) — pratiti u testu,
  po potrebi kraći rok poteza u grupi.
- **Brzina u Kvizu:** mjeri se na serveru, pa i mreža utiče na vrijeme (kao u dvoboju);
  dvije decimale su prikaz, poredi se u ms.
- **Tajnost tuđih tabli:** Skocko i Parovi ne smiju u javni red staviti tuđe poteze prije
  kraja runde — pokriti PGlite testom.
- **Realtime:** 6 klijenata × 1 kanal je zanemarivo za Supabase limite.
- **Mali ekran:** 6 imena u semaforu — rješava mockup u fazi 0.
