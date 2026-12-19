# Game: Čuvari čaršije (`src/games/cuvari-carsije/`)

Tower defense in Sarajevo on real OSM streets (BTD5/BTD6-inspired, 3D view with three.js).
Plan, rules, decisions and build steps: `docs/plan-cuvari-carsije.md` (Bosnian). Done so far:
steps 2–8 (first version: 3 maps, 5 towers). Registered in `registry.ts` for everyone.
DB: migration `0040_cuvari_carsije.sql` (table `cuvari_carsije_progress`, RPCs
`cuvari_carsije_sync`, `get_cuvari_carsije_leaderboard`, `get_my_cuvari_carsije_bodovi`); PGlite
test `scripts/sql-tests/cuvari-carsije.mjs`.

- `index.ts` — `GameModule` with `leaderboard: rangLista`; `mount` lazy-loads `view/App`
  (three.js and the maps stay out of the launcher bundle) and waits for the Baloo 2 font
  (canvas textures use it).
- `savedRun.ts` — `hasSavedRun(playerId)` for the launcher's „Nastavi“: any key
  `cuvari-carsije.partija.<mapa>.<id|gost>` whose save passes `procitajPartiju` (the same check the
  game uses; `view/cuvanje.ts` imports it with `kljucPartije` and the `SacuvanaPartija` type). Loaded
  with the launcher, so it imports only `logic/types.ts` (no maps). Never throws; `imaPartiju(keys,
  read, id)` is tested in `savedRun.test.ts`.
- `net/rangLista.ts` — `CustomLeaderboard`: rows from `get_cuvari_carsije_leaderboard` (medals,
  then best wave; hidden accounts skipped), value = medals × 1000 + wave, shown by
  `opisBodova` („7 medalja · talas 42“); Home card from `get_my_cuvari_carsije_bodovi`. Loaded
  with the launcher, so it imports only `logic/bodovi.ts` (no maps).
- `net/nalog.ts` — `uskladiNapredak(sb, n)`: sends `uRedove(n)` to `cuvari_carsije_sync` and
  returns the merged progress (`izRedova`). The DB only adds medals and keeps the bigger wave.
- `cuvari-carsije.css` — all classes prefixed `cc-`; imported by `view/App.ts`, so it is lazy too.

- `maps/` — **generated** by `scripts/build_cuvari_carsije_mape.mjs` from
  `scripts/data/cuvari-carsije/mape.json` + saved OSM data; never edit `bascarsija.ts`,
  `ferhadija.ts`, `obala.ts` by hand.
  - `types.ts`: `Mapa` (metres; x right, z toward the player), `Put` (`tacke` every 2 m,
    `jezgro` = visible stretch, `mostovi`), buildings, streets, river, free-ground grid.
  - `tlo.ts`: `doPuta`, `naEkranu`, `mozeToranj` (tower radius `TORANJ_R` = 6 m).
  - `index.ts`: `MAPE` in unlock order, `mapaPoId`.
- `data/` (numbers are first guesses, tuned by the balance bot in step 6):
  - `protivnici.ts`: `PROTIVNICI` — hp, speed (m/s), KM, lives, traits (flying, invisible,
    armour, damage multipliers, regen, heal, spawns, on-death children, tower stun).
  - `tornjevi.ts`: `TORNJEVI` (base towers), `TEZINE_PODACI`, `cijena`, `PRODAJA`.
  - `nadogradnje.ts`: `NADOGRADNJE` (2 branches × 4 steps per tower; each step = name, text,
    price, `izmjene: Partial<Statistika>`), `Udar` (what a hit does: damage, splash, burn,
    slow, stun, freeze, push back, mark, ground, armour melt…), `Statistika`, `Dodatni`
    (extra attacks: papuča, pite, prska, pismo, paket, mangal), `SPOSOBNOSTI` numbers.
  - `talasi.ts`: `talas(n)` (1–10 hand-written, 11–50 composed, 51+ = 41–50 with more hp; cached,
    don't mutate), `BOSS_TALASI`, `PRVI_TALAS`.
- `logic/` (pure, tested, no DOM; deterministic — randomness only via `st.rng` / `lib/rng.ts`):
  - `types.ts`: `Stanje` (mutable game state), `Protivnik`, `Toranj`, `Projektil`, `Dogadjaj`.
  - `put.ts`: `stazeMape(m)` (cached per map; spawn 15 m before the visible stretch, leak 15 m
    after), `polozaj(staza, s)`.
  - `statistika.ts`: `statistika(vrsta, [a, b])` (steps applied A1…Aa then B1…Bb, later
    overwrites; `udariGrana` fixes cross-branch `Udar` combos; cached — don't mutate),
    `statTornja`, `dozvoljeno` (4/2 rule), `sljedeciKorak`. **Logic reads stats only from here.**
  - `mete.ts`: `mozeGadjati(D)` (flying needs `zrak` or grounded; camo needs `vidi` or revealed),
    `izaberiMete(st, t, n, dohvat?)` (prvi/zadnji/najjači/najbliži; ties → id).
  - `igra.ts`: `novaIgra`, `postaviToranj`, `prodajToranj` (+ kasa), `promijeniMetu`,
    `nadogradi`, `cijenaNadogradnje`, `sposobnosti` (button list), `upotrijebi` (ability →
    events), `pokupiSitnis`, `isprazniKasu`, `pustiTalas`, `nastaviSlobodno`, `korak` (one
    1/60 s step → events), `doKrajaTalasa`, `dodajProtivnika`, `nanesiStetu`, `brzinaSada`,
    `sacuvaj`/`ucitaj` (snapshot only between waves, incl. upgrades, kasa, ability charge and
    coins; towers reset reload at wave end so a loaded game plays exactly like an uninterrupted one).
  - `napredak.ts`: player progress (plan §8–9), pure: `Napredak` {medalje per map: won
    difficulties, najvisiTalas per map}; `mapaOtkljucana` (previous map won on any difficulty),
    `dostupniTornjevi` (`POCETNI_TORNJEVI` + `OTKLJUCAVA[mapa]` for won maps), `tornjeviPrviPut`
    (minimal set on first visit; used by the balance test), `upisiPobjedu` → {napredak, novo:
    medalja/mape/tornjevi}, `upisiTalas`, `bodovi` (medals × 1000 + best wave),
    `procitajNapredak` (sanitizes stored JSON), `spojiNapredak` (union of medals, bigger wave),
    `uRedove`/`izRedova` (DB rows `{map_id, lako, srednje, tesko, talas}`; unknown maps from a
    newer version are dropped on read but stay in the DB). Never mutates its input.
  - `bodovi.ts`: `MAX_TALAS` (999, DB limit), `medaljaRijec` („2 medalje“, „5 medalja“),
    `opisBodova`. Kept tiny because the launcher bundle imports it.
  - `bot.ts`: balance bot. `odigraj(mapa, tezina, strategija, {doTalasa?, trag?})` plays a whole
    game through the normal commands (build order `Potez[]`: new tower or upgrade the i-th placed
    tower to [a, b]; spot = most path covered; buys between waves and every 3 s in a wave; uses
    abilities on bosses/crowds) → `RezultatBota` (win, wave, lives, lives lost per enemy, bosses
    that leaked with hp left). `STRATEGIJE`: pocetnik, mjesavina (average player), jaka.
  - Step order in `korak`: spawn (on two-entrance maps alternating; bosses always take the path
    with the longest visible stretch) → statuses (burn, slow, stun, freeze, mark…) and enemy
    abilities → ability zones (kiša, ljuta nana, sofra) → movement/leaks (→ `poraz`) → Golubar
    reveal + speed buff → towers fire (main + extra attacks) and abilities charge → projectiles
    (homing, or straight with pierce; somun bursts into ćevapi) → wave end (bonus 50 + n,
    Suvenirnica income or kasa, coins (they stay until tapped), Pazarni dan charge, `pobjeda` after the last wave).
  - Tests: `igra.test.ts` (core), `nadogradnje.test.ts` (every upgrade and ability),
    `balans.test.ts` (Mješavina wins Lako on every map; on Teško Početnik loses and Mješavina
    can't win with more than half the lives; ~20 s). `balans.izvjestaj.test.ts` is skipped unless
    `BALANS=1`: prints every strategy × difficulty × map (`STRAT=`, `TEZINE=`, `TRAG=1` per wave,
    `PROT="komandir.hp=150"` tries enemy numbers without editing data).
- `view/` (three.js; reads `Stanje`, never changes rules; models ported from
  `scripts/cuvari-carsije/mockup-3d-scene.js`):
  - `App.ts`: `CuvariApp` — menu: SVG city map (pins, padlocks), map cards with 3 medals and
    unlock hints, difficulty, „Nastavi“ for the map's saved game („Nova partija“ asks first),
    „Priručnik“, „Grafika: Visoka / Niska“ (toggle, saved per device); then a `Partija` with
    callbacks that write progress, the saved game and the graphics choice.
    Account sync (signed-in only, one call at a time, failures only `console.warn`): on open,
    after a win, on return to the menu and on `online`; merges with `spojiNapredak` and redraws
    the menu if nothing is open over it. Personal best = `bodovi` (medals × 1000 + best wave):
    `ctx.onGameOver` only when it beats the best reported so far (after a win, back to the menu,
    exit, or a sync that brought more), so waves don't each write a score row. After every
    successful sync: `ctx.onProgressSaved()` (launcher checks badges; the DB counts
    `cuvari-carsije.medalje` / `.talas` / `.tesko` from `cuvari_carsije_progress`; text in
    `index.ts` `achievements`). Plays the intro
    unless `prefers-reduced-motion`; owns the `CcZvuk` (unlocked on first pointerdown).
  - `uvod.ts`: `pustiUvod(root, zvuk)` — ~2.4 s „Sumrak na čaršiji“ overlay (skyline with
    Sebilj, domes and minaret rises, windows light up, title on copper tiles; Web Animations);
    tap skips; returns a stop function.
  - `zvuk.ts`: `CcZvuk` — Web Audio synth, no files; off when `ctx.soundOn` is false. Whistle
    (wave start, Komandir's stun), siren (boss appears), accordion (win, loss, intro), tram bell
    (wave survived), „puf“ (enemy gone; throttled), fildžan clink (leak), wood knock (place),
    coins, upgrade, „no“, ability sounds per `KodSposobnosti`.
  - `cuvanje.ts`: localStorage per player (`cuvari-carsije.napredak.<id|gost>`,
    `cuvari-carsije.partija.<mapa>.<id|gost>` = `SacuvanaPartija` {snimak, povratak, poraz});
    validates on read (`procitajPartiju` from `savedRun.ts`), falls back to memory if storage fails. Graphics quality is per device:
    `citajGrafiku()` / `pisiGrafiku()` (`cuvari-carsije.grafika` = `visoka` | `niska`, missing = auto;
    tested in `cuvanje.test.ts`).
  - `prirucnik.ts`: `Prirucnik` — guide overlay (tabs: towers with both branches, prices for
    the chosen difficulty and exact ability numbers; enemies with traits from `PROTIVNICI`,
    first wave and a hint; rules). Opened from the menu and from pause (Esc closes it).
    Thumbnails are rendered a few per tick with a temporary renderer and cached for the session.
  - `partija.ts`: `Partija` — game screen. rAF loop runs `korak` in fixed 1/60 s steps
    (×1/×2, max 16 per frame), turns `Dogadjaj`s into effects, syncs tower models and the enemy
    crowd, HUD (updated only on change), tower bar (tap-then-tap or drag), ghost + green
    free-ground overlay, snap to a free spot within 4 m, tower panel (target, sell, two upgrade
    branches with padlocks, kasa), ability buttons (top right, keys 1–7), tap coins, enemy
    status tints, tower model rebuilt when its upgrades change, pause,
    win/lose dialogs (one "continue from last wave" per game via `sacuvaj` before each wave;
    the snapshot also goes to `o.sacuvaj` → device; win dialog shows the medal and unlocks;
    locked towers show a padlock; first appearance of a new enemy type shows its tip),
    sounds through `o.zvuk`, auto-pause on `visibilitychange`. Pause has „Grafika: Visoka / Niska“
    (`postaviGrafiku`: scene + `fx.nisko` + `o.sacuvajGrafiku`). On the dev server the instance is `window.ccPartija`.
  - `scena.ts`: `Scena(el, mapa, { grafika, naNisko })` — renderer, camera fitted to `mapa.vidljivo`,
    `naTlu`/`naEkran`, day → dusk → night by wave (`dobaZaTalas`, smooth). Quality
    (`postaviKvalitet`): low = no shadows, pixelRatio 1, lamp `PointLight`s hidden; antialias only off
    when the game starts low (`grafika: 'niska'`). With no saved choice it drops to low by itself
    when 180 frames average < 30 fps (ignores hidden-tab frames) and calls `naNisko` (Partija saves
    it); a saved/manual choice is never changed automatically.
  - `grad.ts`: `napraviGrad` — static city merged into few meshes; ≤ 6 real lamp lights.
  - `spoji.ts`: `spoji` (merge by material, colour baked into vertices), `napraviRig`,
    `Gomila` (one `InstancedMesh` per rig part per material; legs/arms/rotor animated per
    instance; optional per-instance tint).
  - `likovi.ts`: enemy variants (`napraviProtivnike`, key from `kljucModela(p)`), `HODA`,
    beacon materials (`rotacije`).
  - `tornjevi.ts`: tower models (`napraviToranj(vrsta, grane)`: static + turning part, smoke,
    pigeons; every upgrade step adds a prop; cached by `kljucTornja` = `vrsta:a:b`),
    `slicice` (thumbnails for the bar), `VISINA_BACANJA`.
  - `fx.ts`: `Efekti` — instanced projectiles per `Oblik`, splash rings, mangal flame, ability
    zones (kiša, vrtlog, sofra), coins, puffs, stun stars; DOM KM pop-ups and screen flash.
    `nisko` (low graphics): 3 smoke/flame balls instead of 5/6, ≤ 20 puffs and ≤ 8 KM pop-ups.
  - `kit.ts`: canvas textures (`pripremiTeksture` must run first), cached materials, helpers.
  - `tekst.ts`: HUD icons, difficulty and map-rule labels, guide texts (`ULOGA_TORNJA`,
    `OPIS_PROTIVNIKA`, `SAVJET_PROTIVNIKA`).
