# Game: Šalter (`src/games/salter/`)

Incremental game about Bosnian bureaucracy in 3D (three.js), career only, no leaderboard. Plan, rules
and all numbers: `docs/plan-salter.md` (Bosnian). Look to beat: the 3D side of `mockups/salter-izgled.html`.

**Status:** all three waves are merged on `igra/salter-igra`: the first term (six places, map, štele, album), the
Presidency session, election night, coalition talks, the second term and the (refused) pension. Heat and stutter
on a real phone are not confirmed yet. Released in 1.0.0; cloud save and badges came in 1.1.0 (needs migration 0051), see
`docs/plan-salter-nalog.md` (Bosnian).

- `ugovor.ts` — the contract: ids, `Stanje`, `Izracun`, `Akcija`, `Signal`, `Jezgro`, `Scena`, `Lik`,
  `MjestoScena`, `Dolazak`, `Okvir`, `Zvuk`, and the 3D layout `RASPORED`. Ids are saved: never rename.
- Flow: player → `Akcija` → `Jezgro` → `Stanje`/`Izracun` + `Signal` → scene, frame, sound. Views never
  change or compute game state.
- `SalterApp.ts` — wires the parts, owns the rAF loop (paces frames: 60 while something moves, 30 when calm via
  `Scena.tempo`, 10 when a sheet covers the scene via `Okvir.pokriva`), pointer input (tap/hold on the paper = stamp, drag
  elsewhere = slide the camera), autosave (10 s), pause on hidden. In dev `window.__salter` has `jezgro`,
  `scena`, `okvir` and `kadar(dt)` to step frames by hand (rAF stops in a hidden browser tab).
- `index.ts` — GameModule (slug `salter`); `mount` loads `SalterApp` and `pokretanje.ts` with `import()`. `index.ts`,
  `znacke.ts` (badge list), `logic/zapis.ts` and `ui/salter.css` load eagerly, so they must never import three.js or the rest of the game.
- **Saving:** the device is always first (`localStorage`, `logic/zapis.ts`); the account copy (migration 0051) follows. Guests have none.
  - `logic/spoj.ts` decides which save wins (table in the plan §2) from `Veza`: the account edition this save came from and
    what was played since without being sent. `net/nalog.ts`: `pravNalog` talks to the database, `Cuvar` decides when to send
    and read (one request at a time, also across exit and re-open).
  - `pokretanje.ts` starts the game with the right save and may stop and restart it (or show `ui/dvaspisa.ts`). Stopping the game
    writes its save, so the new one is written only after that.
  - `SalterApp` reports played time with each save, "important" signals and badges (`logic/znacke.ts`).
  - Dev without a database: `/salter?laznalog` (`=spor` slow, `=nema` offline) uses `net/laznalog.ts`; not in the production build.
- `logic/`, `data/`, `net/` — pure rules, numbers and saving (no DOM, no three.js).
- `view/alat/` — shared 3D kit: `Alat` (cached materials/textures, one per scene, disposes all), geometry
  helpers, `spojiPoMaterijalu` (merge static meshes), seeded canvas textures.
- `view/` — office scene; `view/likovi/` people; `view/mjesta/` window views, buildings, arrival, relief map, coats
  of arms. `scena.ts` is the entry; `red.ts` the queue, `kamera.ts`, `svjetlo.ts`, `cestice.ts` as named.
  - **Phones stutter and overheat easily (plan §12), so nothing big is built in one frame.** Builders are
    generators (`komadi*`, `*gradi`) run in slices by `poslovi.ts`; `grijanje.ts` compiles shaders while the screen
    is dark; `slanje.ts` uploads textures in strips; `jeftino.ts` patches three's shader to skip lights that add
    nothing. Shadow maps refresh only when a caster moves. The first people in the queue are a job too
    (`prvi-red` → `Red.prviPrikaz`; the dark ends only after it), and the frame's textures (`ui/materijali.ts`) are drawn
    one per task, all under the launcher's intro.
  - `view/sto/`: paper is drawn in a worker (`slike.radnik.ts` ← `crtaonica.ts` → `list.ts`, with a main-thread
    fallback); `lutka.ts` is one skinned mesh for all moving desk objects, `pravila.ts` the rule objects,
    `nalazi.ts` finds in Visoko, `mjesni.ts` local objects.
  - `view/prostor/`: `izgledi.ts` materials and colours per place, `zavicaj.ts` local furniture, `crtezi*.ts` wall
    pictures (worker-safe, no DOM), `sare.ts` sun patterns, `vrijeme.ts` weather and time of day.
  - Coats of arms: single switch `smijeGrb` in `view/mjesta/index.ts`. Dev shows all; a release shows one only with
    `grbOdobren: true` in `data/opcine.ts` (all six are true: the owner has the permits, 2026-12-27); `VITE_SALTER_GRBOVI=svi` shows all in a private test build.
- **Top of the term** (`Stanje.vrh`: `sjednica` → `izbori` → `koalicija` → new term, or `kraj` after the second): the place
  underneath stands still. Rules `logic/vrh.ts` and `logic/mandat.ts`, numbers `data/koalicija.ts` (second-term goals, prices,
  partners, the extra rule per place), rooms `view/vrh/`, screens `ui/vrh.ts`, `ui/papirivrha.ts`, `ui/pregovori.ts`, words
  `tekst/vrh.ts`. `Scena.pripremi(phase)` builds the room before the frame fades. Always read goals from `Izracun.uslovi`.
- `scripts/salter-mjeri.js` — dev console: `skoci(place, …)` and `vrh(phase, { mandat })` jump the career, `partija()` robot finds slow frames,
  `kadar()` cost of a calm frame. `/salter?brzina` shows fps, longest frame and quality on any build.
- `ui/` DOM frame (class prefix `sa-`), `tekst/` every word in the game (import only from `tekst/index.ts`),
  `zvuk.ts` Web Audio and vibration; sounds are synthesised in a worker (`ui/sinteza.radnik.ts`).
- Worst frames (birthday event, desk at 1366×768) are slightly over the 70k triangle target at quality 2;
  `Lik.detalj(false)` is the light model, `view/kvalitet.ts` lowers quality only when that really helps.
- `tekst/politicari.ts` is the only file with real people and their offices; recheck before every release.
