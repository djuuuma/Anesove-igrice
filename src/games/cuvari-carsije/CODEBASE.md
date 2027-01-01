# Game: Čuvari čaršije (`src/games/cuvari-carsije/`)

Tower defense in Sarajevo on real OSM streets (BTD5/BTD6-inspired, 3D view with three.js).
Plan, rules, decisions and build steps: `docs/plan-cuvari-carsije.md` (Bosnian). Done so far:
steps 2–8 (first version: 3 maps, 5 towers). Expansion (18 maps, 12 towers, short challenges; release 1
„Temelj“ done, release 2 „Stari grad“: 3 maps, Kazandžija and Harmonikaš, two add-ons, boss Veliki pauk, own waves; release 3 „Zadaci“: 18 short challenges with seals, Šahisti; §10 lists the rest): `docs/plan-cuvari-carsije-prosirenje.md`;
**layered enemies** (each one that falls lets out a weaker one; done on all maps): `docs/plan-cuvari-carsije-slojevi.md`; `scripts/data/cuvari-carsije/prijedlog-ruta.json` holds its
trial routes and is read by no script. Registered in `registry.ts` for everyone.
DB: migrations `0040_cuvari_carsije.sql` and `0056_cuvari_zadaci.sql` (seals) (table `cuvari_carsije_progress`, RPCs
`cuvari_carsije_sync`, `get_cuvari_carsije_leaderboard`, `get_my_cuvari_carsije_bodovi`); PGlite
test `scripts/sql-tests/cuvari-carsije.mjs`.

- `index.ts` — `GameModule` with `leaderboard: rangLista`; `mount` lazy-loads `view/App`
  (three.js and the maps stay out of the launcher bundle) and waits for the Baloo 2 font
  (canvas textures use it).
- `savedRun.ts` — `hasSavedRun(playerId)` for the launcher's „Nastavi“: any key
  `cuvari-carsije.partija.<mapa>.<id|gost>` whose save passes `procitajPartiju` (the same check the
  game uses; `view/cuvanje.ts` imports it with `kljucPartije` and the `SacuvanaPartija` type). Loaded
  with the launcher, so it imports only `logic/types.ts` (no maps). Never throws; `imaPartiju(keys,
  read, id)` is tested in `savedRun.test.ts`. `uSlojeve(p)`: a save from before layered enemies (no `snimak.slojevi`)
  gets its „povratak“ back and `stara: true`, and `Partija` then explains the new rules once.
- `net/rangLista.ts` — `CustomLeaderboard`: rows from `get_cuvari_carsije_leaderboard` (medals,
  then best wave; hidden accounts skipped), value = (medals + seals) × 1000 + wave, shown by
  `opisBodova` („7 trofeja · talas 42“); Home card from `get_my_cuvari_carsije_bodovi`. Loaded
  with the launcher, so it imports only `logic/bodovi.ts` (no maps).
- `net/nalog.ts` — `uskladiNapredak(sb, n)`: sends `uRedove(n)` to `cuvari_carsije_sync` and
  returns the merged progress (`izRedova`). The DB only adds medals and seals and keeps the bigger wave.
- `cuvari-carsije.css` — all classes prefixed `cc-`; imported by `view/App.ts`, so it is lazy too.

- `maps/` — **generated** by `scripts/build_cuvari_carsije_mape.mjs` from
  `scripts/data/cuvari-carsije/mape.json` + saved OSM data; never edit `popis.ts` or a map file by hand
  (hand-written are only `cetvrti.ts`, `types.ts`, `tlo.ts`, `index.ts`). The script's header explains every
  option: `osm` (several saved areas for one map), `cuvaj` (keep a real building near the path; optional `vrsta`,
  `najvise` scale, `pomak`), `natkriveno` (path under a named building), `prolazi` (walkway missing in OSM),
  `razmak`, `rijeka`, `jezgro`. `--proba rute.json folder` tries routes without touching the game. It refuses a map
  that breaks a check (size, war memorials, hidden path, room for towers, each rule's own limits).
  - `popis.ts`: `POPIS` — one small row per map in unlock order (id, name, district, rules, `ucitaj()`).
    **Menu, progress and guide read only this; each map is its own lazy chunk** (still precached for offline).
  - `cetvrti.ts` (hand-written): `CETVRTI` — districts of three maps. Adding one = entry here, `cetvrt` in
    `mape.json`, its wave list in `data/talasi.ts`, its spot in `CETVRTI_NA_KARTI` (`App.ts`); TypeScript asks for the last two.
  - `types.ts`: `Mapa` (metres; x right, z toward the player), `Put` (`tacke` every 2 m,
    `jezgro` = visible stretch, `mostovi`, `natkriveno`, `racva`), buildings (`vrsta` = drawn specially), streets, river, free-ground grid; `pravila` = list of
    special rules (texts in `PRAVILA_MAPA`, `tekst.ts`). A rule about part of the path stores it on `Put`, like `mostovi`.
  - Rules so far: `dva-ulaza`, `rijeka`, `tijesno` (few tower spots; only a label), `racvanje` (two paths that share
    start and end; the shared stretch is in both, so „same place“ across paths must compare x/z, not `s`),
    `natkriveno` (ground enemies under the roof are hit only from ≤ 18 m).
  - `tlo.ts`: `doPuta`, `naEkranu`, `mozeToranj` (tower radius `TORANJ_R` = 6 m).
  - `index.ts`: `POPIS`, `opisMape(id)`, `ucitajMapu(id)` (cached; a failed load can be retried), `ucitajSveMape()` for tests.
- `data/` (numbers are first guesses, tuned by the balance bot in step 6):
  - `protivnici.ts`: `PROTIVNICI` — hp, speed (m/s), KM, lives, traits (flying, invisible,
    armour, damage multipliers, regen, heal, spawns, tower stun, `odnosi` = takes towers away).
    **Layers:** `hp` and `km` are for one layer; `naPadu` = who comes out when it falls, down to Parking kontrolor or Dron.
    `zivoti` is for the whole enemy (all layers still inside), so whoever is below must cost fewer lives (`slojevi.test.ts`).
    `JACINA_SLOJEVA` (1.15) multiplies every layer: **read health only through `zdravljeSloja`**, the reward through `nagrada`,
    the chain through `ispod` / `lanac` / `ukupno`. Full gear is a layer of its own (below is the same enemy without it) worth
    the KM of the whole enemy.
    Add-ons („dodaci“, `DODACI` in `types.ts`): `oprema`, `civil` (invisible like SIPA), `termosica` (regains
    `OBNOVA_TERMOSICE` of its layer's health per second). Any enemy can carry any mix; they are optional fields of `Grupa` and
    `Protivnik` and pass to everything it spawns or leaves behind.
  - `tornjevi.ts`: `TORNJEVI` (base towers; `VRSTE_TORNJEVA` in `types.ts` sets their order in the bar), `TEZINE_PODACI`, `cijena`, `PRODAJA`.
  - `nadogradnje.ts`: `NADOGRADNJE` (2 branches × 4 steps per tower; each step = name, text,
    price, `izmjene: Partial<Statistika>`), `Udar` (what a hit does: damage, splash, burn,
    slow, stun, freeze, push back, mark, ground, armour melt…), `Statistika`, `Dodatni`
    (extra attacks: papuča, pite, prska, pismo, paket, mangal, tacne), `SPOSOBNOSTI` numbers.
    Kazandžija: pierce, `skokova` (tray bounces to the nearest enemy it has not hit), `suprotno` (second tray the other
    way), `zakuj` (nails down, then `PREDAH` s free). Harmonikaš: `takt` (every beat hits all in range, damage type
    `zvuk`; no target choice), `dert` (every 4th beat they sit and cry), `bezStita` (Specijalci lose the shield).
    Šahisti: `figura` (how many figures per go and at most on the path), `savjetnici` (slow next to a figure), `dama` (a figure
    that walks the path all wave), `probija` / `skokova` = how many a figure hits / how often it jumps on, `zakuj` = Pat.
  - `zadaci.ts`: `ZADACI` — three challenges per map (id unique within the map and **never renamed: progress and DB store it**),
    each one row: money, lives, allowed towers, `pravila`, optional `cilj`, waves (own list or a stretch of the district's list).
  - `talasi.ts`: `talas(cetvrt, n)` — one wave list (1–50) per district in `SPISKOVI`, 51+ = 41–50 with more
    hp; cached, don't mutate. `prviTalasi(cetvrt)` / `prviDodaci(cetvrt)` (first wave of each enemy / add-on, computed), `sastavTalasa` (preview),
    `talasSBossom`. Čaršija: 1–10 hand-written, 11–50 composed; **its waves are frozen** (checksum in `igra.test.ts`).
    Stari grad: 1–9 hand-written, then on-foot / vehicle / air waves in turn, `TEME` = themed waves with a name
    (`Talas.naziv`; text in `OPIS_TEME`), and Veliki pauk in the last wave of every difficulty (30, 40, 50).
    `talasi.stari-grad.test.ts` guards: no wave has more health (all layers) than Čaršija's, KM stay close to it, something
    new every 5 waves up to 30. Many Parking kontrolors keep the KM up without adding health.
- `logic/` (pure, tested, no DOM; deterministic — randomness only via `st.rng` / `lib/rng.ts`):
  - `types.ts`: `Stanje` (mutable game state), `Protivnik`, `Toranj`, `Projektil`, `Dogadjaj`.
  - `put.ts`: `stazeMape(m)` (cached per map; spawn 15 m before the visible stretch, leak 15 m
    after), `polozaj(staza, s)`, `podKrovom(staza, s)`, `doKrova(staze, x, z)`.
  - `statistika.ts`: `statistika(vrsta, [a, b])` (steps applied A1…Aa then B1…Bb, later
    overwrites; `udariGrana` fixes cross-branch `Udar` combos; cached — don't mutate),
    `statTornja`, `dozvoljeno` (4/2 rule), `sljedeciKorak`. **Logic reads stats only from here.**
  - `zadaci.ts`: the `Zadatak` type with its rules (`PravilaZadatka`) and goals (survive / earn / share of damage by type), wave source
    `talasPartije`, `mapaZadatka` (reversed map for „Suprotan smjer“), `ciljIspunjen`. A game is a challenge when `Stanje.zadatak` is set;
    it has no difficulty, no snapshot and no „continue“, and gives a seal (`upisiPecat`), not a medal.
    `rjesenja.zadaci.ts` = a build order that wins each one (`balans.zadaci.test.ts`): a new challenge needs its own.
  - `mete.ts`: `mozeGadjati(D)` (flying needs `zrak` or grounded; camo needs `vidi` or revealed),
    `izaberiMete(st, t, n, dohvat?)` (prvi/zadnji/najjači/najbliži; ties → id).
    **Every attack that starts at a tower must respect „Natkriveno“**: `izaberiMete` does it by itself; area hits
    around the tower and straight projectiles ask `zaklonjen(st, p, x, z)`. Ability buttons and splash work under the roof.
  - `igra.ts`: `novaIgra`, `postaviToranj`, `prodajToranj` (+ kasa), `promijeniMetu`,
    `nadogradi`, `cijenaNadogradnje`, `sposobnosti` (button list), `upotrijebi` (ability →
    events), `zaradaTornja` (what a Suvenirnica will bring, incl. Turistička tura and Sezona; also shown in its panel), `isprazniKasu` / `isprazniSveKase` / `kase` (the gold „sve kase“ button shows from two kase on), `pustiTalas`, `nastaviSlobodno`, `korak` (one
    1/60 s step → events), `doKrajaTalasa`, `dodajProtivnika`, `nanesiStetu`, `brzinaSada`,
    `platiParking` / `zaParking` (Veliki pauk: every 15 s the nearest tower within 45 m gets `Toranj.odnesen`; at most 3 and
    never more than half; a paid-for tower is safe until the wave ends; all return at wave end). **A taken tower must do
    nothing**: new code that walks `st.tornjevi` has to skip `odnesen`; upgrading it is allowed, selling is not.
    `sacuvaj`/`ucitaj` (snapshot only between waves, incl. upgrades, kasa and ability charge;
    `sitnis` exists only in old snapshots and is paid out on load; towers reset reload at wave end so a loaded game plays exactly like an uninterrupted one).
    **When a layer falls** (`padni`): leftover damage goes to the first one out and through its layers, then to the next; burn,
    slow, mark, „already pushed / returned“ and add-ons pass on, ice and stun don't; one attack takes one layer per enemy (new
    code that hits several enemies or bounces must skip those that have just come out); a homing projectile follows the
    first one out. `Protivnik.izSloja` = came out of another, so Mjenjačnica and the tower's „pobijedio“ don't count it.
    Events: `pao` has `sloj` (someone came out) and `oprema`, `pojavio` has `iz` (id of the one above).
    **Šahisti** have no projectiles of their own: `iznesi` puts a `Figura` on the path (`Stanje.figure`, at least 2.5 m apart, never under
    another), `udarciFigura` hits whoever walks into it. Figures wait through `priprema`, are saved in the snapshot, go away when the tower is
    sold and stay when it is taken to the parking. The Dama's place is computed from the tower (`polozajDame`), not stored.
    Events: `figura` (placed), `figura-pala` (used up; if it jumped on, a projectile with `oblik: 'figura'` leaves from there).
  - `napredak.ts`: player progress (plan §8–9), pure: `Napredak` {medalje per map: won
    difficulties, najvisiTalas per map, pecati per map: ids of won challenges}; `brava` (what still locks a map: in the first district the previous map,
    later districts open whole after 2 wins in the previous one), `mapaOtkljucana`, `medaljeCetvrti`,
    `dostupniTornjevi` (`POCETNI_TORNJEVI` + `OTKLJUCAVA[mapa]` for won maps; the map may be missing from `POPIS`, then
    the tower just stays locked), `tornjeviPrviPut`
    (minimal set on first visit; used by the balance test), `upisiPobjedu` → {napredak, novo:
    medalja/mape/tornjevi}, `upisiPecat` (challenges open after the first win on the map), `upisiTalas`, `bodovi` ((medals + seals) × 1000 + best wave),
    `procitajNapredak` (sanitizes stored JSON), `spojiNapredak` (union of medals and seals, bigger wave),
    `uRedove`/`izRedova` (DB rows `{map_id, lako, srednje, tesko, talas, zadaci?}`; unknown maps from a
    newer version are dropped on read but stay in the DB). Never mutates its input.
  - `susreti.ts`: what the guide may reveal, computed from progress (nothing extra is stored): `vidjenTalas(n, cetvrt)`
    (best survived wave + 1), `sreo(n)` / `sreoDodatke(n)` (enemies / add-ons met on any map), `otvoreneCetvrti`.
  - `tempo.ts`: `Tempo` {brzina 1–3, sam}, `zastoStaje` (auto-start stops before a boss wave and after a leak).
  - `bodovi.ts`: `MAX_TALAS` (999, DB limit), `trofejRijec` (medals and seals together: „1 trofej“, „5 trofeja“),
    `opisBodova`. Kept tiny because the launcher bundle imports it.
  - `bot.ts`: balance bot. `odigraj(mapa, tezina, strategija, {doTalasa?, trag?})` plays a whole
    game through the normal commands (build order `Potez[]`: new tower or upgrade the i-th placed
    tower to [a, b]; spot = most path covered; buys between waves and every 3 s in a wave; uses
    abilities on bosses/crowds) → `RezultatBota` (win, wave, lives, lives lost per enemy, bosses
    that leaked with hp left). `STRATEGIJE`: pocetnik, mjesavina (average player), jaka, kazandzija, harmonikas and sahisti
    (Mješavina with the new tower in place of old ones, to see what it is worth), iskusna (knows the layered game: must win
    Srednje everywhere). `RJESENJA_TESKO` = one build order per map that wins Teško; when new numbers break one, find another.
  - Step order in `korak`: spawn (on two-entrance maps alternating; bosses always take the path
    with the longest visible stretch) → statuses (burn, slow, stun, freeze, mark…) and enemy
    abilities → ability zones (kiša, ljuta nana, sofra) → movement/leaks (→ `poraz`) → Golubar
    reveal + speed buff → towers fire (main + extra attacks) and abilities charge → projectiles
    (homing, or straight with pierce; somun bursts into ćevapi) → wave end (bonus 50 + n,
    Suvenirnica income or kasa, Pazarni dan charge, `pobjeda` after the last wave).
  - Tests: `igra.test.ts` (core), `nadogradnje.test.ts` (every upgrade and ability),
    `slojevi.test.ts` (what passes to the layer below, the chain, KM and lives),
    `dodaci.test.ts` and `veliki-pauk.test.ts` (add-ons and the boss, also against the new towers), `kazandzija.test.ts`, `harmonikas.test.ts` and `sahisti.test.ts` (**a new tower gets its own test file**), `zadaci.test.ts` (rules, goals) and
    `data/zadaci.test.ts` (the list itself),
    `pravila.test.ts` (map rules), `natkriveno.majstori.test.ts` (the roof rule for the new towers), `balans.novi.test.ts`
    (a new tower is useful, but not enough alone without upgrades), `balans.test.ts` (Čaršija) and `balans.stari-grad.test.ts` (one file per district,
    so they run in parallel: Mješavina wins Lako on every map with the `tornjeviPrviPut` set and at least 50 lives, Iskusna
    wins Srednje; on Teško Početnik loses and Mješavina can't win with more than half the lives), `balans.tesko.test.ts`
    (`RJESENJA_TESKO` wins Teško on every map). All together ~60 s, one process per file. `balans.izvjestaj.test.ts` is skipped unless
    `BALANS=1`: prints every strategy × difficulty × map (`STRAT=`, `TEZINE=`, `TRAG=1` per wave,
    `PROT="komandir.hp=150"` tries enemy numbers without editing data).
- `view/` (three.js; reads `Stanje`, never changes rules; look, budgets and decisions:
  `docs/plan-cuvari-carsije-izgled.md`). Everything is drawn in code: no image or model files. Budget per
  frame: ≤ 300 draw calls, ≤ 500k triangles; `scripts/cuvari-carsije/slikaj.cjs` takes screenshots and
  prints both; `postroj.cjs` lines up every enemy type on the path (`mapa:grafika:civil+termosica` = with add-ons).
  **`guzva.cjs` finds the heaviest moment**: a bot plays the waves and the scene is drawn where the enemies need most
  triangles (strategy `tesko` = `RJESENJA_TESKO`). Run it after adding a model or changing waves. Worst in waves 30–50 with
  layers (2026-12-30): 494k, Drvenija wave 45 (135 enemies), Bezistan wave 48 493k. **There is almost no room left.**
  With Šahisti (at most 6 figures per tower on the path, a „savjetnik“ beside each): 396k, Drvenija wave 42.
  Each frame `Partija.crtaj` calls `pocni()` on `Gomila`/`Krugovi`/`Trake`, the drawing classes push
  instances with `postavi(...)`, then `zavrsi()` uploads them.
  - `App.ts`: `CuvariApp` — menu: SVG city map (a pin per district with medal and seal count or padlock), the three map cards of the chosen district with 3 medals and 3 seals, the chosen map's challenges, unlock hints and
    „Započeto“ (thumbnails are drawn when the map chunk arrives), difficulty, „Nastavi“ for the map's saved game („Nova partija“ asks first),
    „Priručnik“, „Grafika: Visoka / Niska“ (toggle, saved per device); then a `Partija` with
    callbacks that write progress, the saved game and the graphics choice.
    Account sync (signed-in only, one call at a time, failures only `console.warn`): on open,
    after a win, on return to the menu and on `online`; merges with `spojiNapredak` and redraws
    the menu if nothing is open over it. Personal best = `bodovi` ((medals + seals) × 1000 + best wave):
    `ctx.onGameOver` only when it beats the best reported so far (after a win, back to the menu,
    exit, or a sync that brought more), so waves don't each write a score row. After every
    successful sync: `ctx.onProgressSaved()` (launcher checks badges; the DB counts
    `cuvari-carsije.medalje` / `.talas` / `.tesko` / `.pecati` from `cuvari_carsije_progress`; text in
    `index.ts` `achievements`). It owns the `CcZvuk` (unlocked on first pointerdown).
  - `zvuk.ts`: `CcZvuk` — Web Audio synth, no files; off when `ctx.soundOn` is false. Whistle
    (wave start, Komandir's stun), siren (boss appears), accordion (win, loss), tram bell
    (wave survived), „puf“ (enemy gone; throttled), fildžan clink (leak), wood knock (place),
    coins, upgrade, „no“, ability sounds per `KodSposobnosti`, tray clang, and one quiet accordion note per Harmonikaš
    beat (`takt`: next note of our own phrase `FRAZA`, throttled so many towers don't pile up).
  - `cuvanje.ts`: localStorage per player (`cuvari-carsije.napredak.<id|gost>`,
    `cuvari-carsije.partija.<mapa>.<id|gost>` = `SacuvanaPartija` {snimak, povratak, poraz});
    validates on read (`procitajPartiju` from `savedRun.ts`), falls back to memory if storage fails. Graphics quality is per device:
    `citajGrafiku()` / `pisiGrafiku()` (`cuvari-carsije.grafika` = `visoka` | `niska`, missing = auto), and so are
    speed and auto-start (`citajTempo`, `cuvari-carsije.tempo`); tested in `cuvanje.test.ts`.
    `trenutniNapredak()` = the progress last read or written (the guide reads it).
  - `prirucnik.ts`: `Prirucnik` — guide overlay (tabs: towers with both branches, prices for
    the chosen difficulty and exact ability numbers; enemies with traits from `PROTIVNICI`,
    first wave, a hint and the row „Kad padne, izađe“, plus „Ko dolazi u kojem talasu“ — **only enemies and waves the player has reached** (`susreti.ts`)
    and how many are still hidden; district filter only when more than one is open; rules). Opened from the menu and from pause (Esc closes it).
    Thumbnails are rendered a few per tick with a temporary renderer and cached for the session.
  - `partija.ts`: `Partija` — game screen. rAF loop runs `korak` in fixed 1/60 s steps
    (×1/×2/×3, max 18 per frame), turns `Dogadjaj`s into effects, syncs tower models and the enemy
    crowd, HUD (updated only on change), next-wave preview (`najavaTalasa`; a tap on a picture shows its layers), a one-time tip when
    someone first comes out of an enemy (`savjetSlojevi`, per device), auto-start countdown (`odbrojavaj`), tower
    bar (tap-then-tap or drag; with more than `MJESTA_U_TRACI` towers a sideways swipe scrolls it), ghost + green
    free-ground overlay (map slides when dragging near the edge while zoomed), snap to a free spot within 4 m, tower panel (target, sell, two upgrade
    branches with padlocks, kasa), ability buttons (top right, at most 6: `dugmad.ts` shows 5 and a „+“ that turns to
    the next group and glows when a hidden one is ready; keys 1–9 work for all), zoom buttons (keys + − 0 and arrows), enemy
    status tints, tower model rebuilt when its upgrades change, pause,
    win/lose dialogs (one "continue from last wave" per game via `sacuvaj` before each wave;
    the snapshot also goes to `o.sacuvaj` → device; win dialog shows the medal and unlocks;
    locked towers show a padlock and a tap says where they unlock (`gdjeSeOtkljucava`); first appearance of a new enemy type shows its tip),
    sounds through `o.zvuk`, auto-pause on `visibilitychange`. Pause has „Grafika: Visoka / Niska“
    (`postaviGrafiku`: scene + `fx.nisko` + `o.sacuvajGrafiku`). On the dev server the instance is `window.ccPartija`.
    **Drawing:** in pause the loop stops after `PAUZA_SMIRI` (1 s). Anything that can change the picture then
    (resize, graphics, return to the app, resume) must call `probudi()`. Untouched `priprema` runs at 30 fps
    (`mirna`, full speed for `ZIVO_MS` after any touch/key/wheel); `scena.usporeno` keeps that from counting as a slow device.
  - `scena.ts`: `Scena(el, mapa, { grafika, naNisko })` — renderer (Neutral tone mapping, PCF shadows),
    camera fitted to `mapa.vidljivo`, `naTlu`/`naEkran`, day → dusk → night by wave (`dobaZaTalas`,
    `DOBA`, smooth; pushes the values into the shared uniforms `U`). Only the sun is a real light.
    Zoom = a view offset of the full view (`postaviZum`, `zumirajOko`, `povuci`), so tower picking
    and `naTlu` work unchanged; `zatresi()` = short shake (boss falls; never with reduced motion).
    Quality (`postaviKvalitet`): low = no shadows (blob shadows via `Krugovi`), pixelRatio 1, fewer
    particles; antialias only off when the game starts low. With no saved choice it drops to low by
    itself when 180 frames average < 30 fps (ignores hidden-tab frames) and calls `naNisko` (Partija
    saves it); a saved/manual choice is never changed automatically.
  - `zum.ts`: pure zoom math `Zum {z, x, y}` (1–3×, clamped to the map), tested in `zum.test.ts`.
    `geste.ts`: pinch, drag while zoomed, wheel, tap (< 12 px, never after a pinch). It cancels `touchend`,
    so the click after a tap can't hit a panel button that has just opened under the finger.
  - `materijal.ts`: shared shader patch `zakrpi(mat, vrsta)` and uniforms `U` (light map, night, snow,
    cloud shadows, haze, rim light). All models use the two `zajednicki()` materials (opaque,
    transparent); per-vertex `sjaj` (emissive) and `svojstva` (roughness, metalness, light channel
    `KANAL`); joints `DIO` (legs, arms, cap, wheels, rotors, wings) are animated in the vertex shader
    from 8 floats per instance (`Pokret`). `SMIRI` slightly mutes the city so towers stand out;
    `obris(boja, kroz)` = constant-pixel outline, or the hatched silhouette of the part hidden
    behind houses (drawn after the city, before the models: `renderOrder` in `Gomila`). `atlas.ts`: one texture atlas for all
    model images, kept for the whole session (1024 × 1280, 91 % used by every tower upgrade and enemy): draw each image once per session, never per game.
  - `spoji.ts`: `spoji` (merge a model into one opaque + one transparent geometry), `kaoGrupa` (as plain
    meshes), `Gomila` (one `InstancedMesh` per model, optional simplified shadow mesh on layer
    `SLOJ_SJENKE` and outline). `spoji({ sitno })` = parts smaller than that cast no shadow.
  - `podloga.ts`: painted ground (2048 px) and light map (1024 px) from map data; `slicicaMape` for the
    menu. `grad.ts`: `napraviGrad` — houses, roofs, path, hills around the map; returns
    `Grad` (chimneys, textures to dispose, `krosnje`, `krovovi`). `oblici.ts`: triangle buffers, polygons, hip roof.
    `znamenitosti.ts`: mosques, churches, Vijećnica and sahat-kula (`SVOJ_MODEL` = no ordinary walls/roof), bezistan
    over the covered path, signpost at a fork. `Krov` = the bezistan roof that fades while someone is under it or a
    nearby tower is placed/selected (`Partija.krovovi`; it is drawn after particles while faded). `izaZgrada(m)` = path
    stretches hidden by tall buildings; there `Protivnici` uses the `~iza` copy of the model with a hatched silhouette. `voda.ts` river material, `drvece.ts` leaf-card
    trees; `Krosnje.osvjezi` shrinks crowns that would hide a tower.
  - `likovi.ts`: enemy variants (`napraviProtivnike`, key from `kljucModela(p)`; revealed SIPA has its own opaque
    model), `HODA`, `napraviOpremu` (full-gear armour drawn over the model with the same matrix, picked by
    `Lik.oprema`); in a crowd the same functions with `DETALJ_GUZVE`. **Every enemy type must be recognisable at ~30 px from above**: its own main colour
    (`BOJA_PROTIVNIKA`, distances checked in `likovi.test.ts`), hat + one oversized prop, size and gait (`HOD`);
    check with `scripts/cuvari-carsije/postroj.cjs`. `Osoba.poza` fixes an arm (it is then not animated).
    `protivnici.ts`: `Protivnici` — dark outline (towers have a light one), walk tied to distance, wheels, hit flash, ice/fire/water
    particles, falls, and health bars (`trake.ts`: of the current layer; damaged enemies, always for hp ≥ 16 and bosses;
    gold border = boss, blue = full gear). When full models of all enemies would need more than 110k triangles it draws the
    lighter copies (`~lako`, about 40 %) until they need less than 80k; the look on a phone is the same.
    **A layer coming off:** the body doesn't fall; the cap and prop (`Lik.skida`, or the armour) fly off, and the next one jumps
    out of a small cloud, the second to the side (`bokovi`). Only the last layer, vehicles and bosses fall whole. It runs on
    `dt / √speed`, so it can be seen on ×3 too.
    `znakovi.ts`: signs of the add-ons (sunglasses, thermos) and where each enemy wears them (`ZNAKOVI`; a new enemy needs
    its row); an unrevealed enemy `u civilu` gets a see-through copy (`providan`, made on first use).
    `parking.ts`: `Parking` — tower flying to the boss's platform and riding on it, „P · 150 KM“ sign on its spot, warning
    ring 3 s before the next one.
  - `tornjevi.ts`: tower models (`napraviToranj(vrsta, grane)`: static + turning part; every upgrade
    step adds a prop and a gold stud on the plinth; cached by `kljucTornja` = `vrsta:a:b`),
    `BOJA_TORNJA` (colour of the ring, plinth and shop card), `VISINA_BACANJA`. The plinth radius
    equals `TORANJ_R`; models are drawn larger than life on purpose. **Keep a tower ≤ ~6,000 triangles fully upgraded**
    (in-game detail `DETALJ_IGRE`): Kazandžija 3,345–5,854, Harmonikaš 2,899–4,809.
    `majstori.ts`: `Majstori` — turning, throwing arm, placement bounce, upgrade flash, smoke, rings, circling trays,
    Harmonikaš swaying with notes above him.
  - `figure.ts`: chess pieces (`figura(vrsta)`, `savjetnik`) for the tower model and for the path; `Figure` draws `Stanje.figure` (drop,
    wobble on a hit, falling over), the walking Dama and the king of „Šah-mat“.
  - `fx.ts`: `Efekti` — projectiles and trails, hits, abilities (`sposobnost`), Harmonikaš's beat (`note`), stun stars,
    chimney smoke, victory fireworks, merged „+KM“ pop-ups (DOM) and screen flashes.
    `cestice.ts`: one particle pool, one draw call (900; 260 on low). `krugovi.ts`: ground rings and
    blobs, one draw call. `ptice.ts`: pigeons on the square that take off.
  - `slicice.ts`: `Slikar` (off-screen renderer) for guide thumbnails; `slicice(likovi)` = towers (shop, panel) and
    enemies (`Partija.najavi`, the „Novo: …“ card), rendered once per session.
  - `kit.ts`: canvas textures (`pripremiTeksture` must run first), cached materials, helpers.
  - `tekst.ts`: HUD icons, difficulty and map-rule labels, guide texts (`ULOGA_TORNJA`,
    `OPIS_PROTIVNIKA`, `SAVJET_PROTIVNIKA`).
