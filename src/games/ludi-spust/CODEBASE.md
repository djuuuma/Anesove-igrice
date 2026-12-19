# Game: Ludi spust (`src/games/ludi-spust/`)

Single-player 3D sledding game with levels: Pahuljko (a white rabbit) is launched by a slingshot
down an icy chute through Bosnian towns, steers around obstacles and reaches the finish. Plan,
rules and build steps: `docs/plan-ludi-spust.md` (Bosnian). Look: `mockups/ludi-spust-3d.html`
(three.js test level; its physics is the source of `logic/`).

**Status:** plan steps 2–7 of 9 done: logic, 3D view, all track elements (ramps, boosts,
chestnuts + 3 golden, half-pipe „korito“, cars, trams and skiers crossing), points, stars,
end panel, progress and leaderboard score, world map, garage with 7 sleds, **50 levels in five
worlds** with their own sky, light and surroundings. Left: step 8 (look and animation polish, test
on a real phone) and step 9 (sound, vibration, effects). In `registry.ts` (card „Ludi spust“,
route `/ludi-spust`).

**Score and DB:** the leaderboard is the normal `'best'` list. The game's score is the **sum of the
best points of every level** in `LEVEL_IDS` (computed on the phone); it calls `onGameOver` after
**every** finished level with the new sum, and once on mount if the local sum is above
`ctx.bestScore` (e.g. played offline). DB: `0039_ludi_spust.sql` (only the row in `games`).

**Badges** (`achievements` in `index.ts`, docs/plan-dostignuca.md): progress lives only on the
phone, so `LudiSpustApp.reportBadges()` sends `badgeValues(progress, LEVEL_IDS, SLEDS.length)`
(`logic/progress.ts`, tested) as `ctx.onAchievement('ludi-spust.nivoi' | '.zvjezdice' | '.garaza')`
on mount, after every finished level and after taking a sled in the garage (limits 100 / 300 / 1).

- `index.ts` — GameModule (slug **`ludi-spust`**, never change). `mount` shows „Učitavam…“ and
  loads `view/LudiSpustApp` with a dynamic `import()`, so three.js (~600 kB) is its own chunk,
  not in the launcher bundle. `ludi-spust.css` (class prefix `ls-`) is imported eagerly.

- `logic/` (pure, tested; no DOM, no three.js; **no trig in physics**, so rides are identical on
  every device):
  - `constants.ts`: every tuning number (m, s). `FIXED_DT` = 1/120 s. Changing them changes the
    difficulty of all levels (`levels.test.ts` must still pass).
  - `track.ts`: `Piece` = `[length, turnDeg (minus = left), grade]`; `buildTrack` samples the
    centreline every `DS` = 2 m from `S_MIN` = −30 (heading eased over each piece, grade averaged
    over ±8 points). World: x right, y up, forward = −z, heading 0 = −z. `trackAt` → position,
    heading, grade, curvature, right vector; `gradeCurvatureAt` is what physics uses.
    `PROFILE`/`profileHeight` = normal cross-section (flat ice to 3.9 m, snow bank peaking at 6.7 m).
  - `surface.ts`: what the ice looks like at (s, x), shared by physics and view. `pipeWeight` (0–1,
    smoothstep over `PIPE_EASE` = 12 m at each end of a pipe), `surfaceHeight` / `surfaceSlope`
    (blend of `PROFILE` and `PIPE_PROFILE`), `xLimit` (XMAX 4.25, in a pipe up to XMAX_PIPE 5.6).
  - `level.ts`: `RawLevel` (id, name, `world` 1–5 (default 1, picks the look), pieces, start,
    finish, obstacles, and optional ramps, boosts,
    chestnuts, golden (≤ 3), pipes `{from, to}`, movers, `fast`/`slow` times; default from length
    via `FAST_VREF`/`SLOW_VREF`) → `parseLevel` validates (`LevelError`,
    Bosnian message) and builds the track; every list is sorted by `s`. Obstacle sizes in
    `OBSTACLE_SIZE` (`snjesko sanduk sanduk2 golf kombi` everywhere, plus `kiosk` čaršija, `kamen`
    stari most, `jelka` planina, `bala` bob-staza), mover sizes in `MOVER_SIZE` (`auto`, `tramvaj`
    on a cross street, `skijas` over the snow; lie across the track); the view draws models of the same size. Chestnuts and golden ones are one
    list (`chestnuts`, `golden` flag; `top` = height above the centreline incl. pipe wall). Rules:
    ramps must fit the corridor and not be in a pipe, movers not in a pipe, pipes not overlapping.
  - `ride.ts`: `RideState` (mutable; **copy with `cloneRide`**, it holds `got: Uint8Array` of taken
    chestnuts), phases `start → voznja → pad | cilj` (a crash bounces back a little so the
    snowball stays in front). `step(c, level, dt, on?)`, in order: speed (grade·GRAV − DRAG·v²,
    cap VMAX, or VBOOST while a boost lasts; overspeed decays), steering (curves push `target`
    outward; on a pipe wall `target` slides down; in the air only `AIR_STEER` of lateral speed),
    pipe energy (climbing costs `PIPE_UP` of the height, descending gives it all back), then
    ramps (mount only in the first half; jump off the end with vh = RAMP_VH + RAMP_VH2·v/VREF; off
    the side = fall), boosts (+30 %, 2 s, once each), chestnuts (box around the rider, by height
    too), obstacles, movers, finish. `clock` runs on after a crash/finish (movers keep moving),
    `time` (for score) does not. Events (`RideEvent`): `start uze skok doskok kesten ubrzanje pad
    cilj odbijanje`. `steerBy(c, level, dx)` = finger drag as a fraction of screen width.
    `newRide(level, sled)`: the sled's multipliers scale `DRAG`, the speed cap, lateral speed,
    `WALL_DRAG` and `PIPE_UP`; `shield` (guma) bounces off one obstacle (slows, pushes `target`
    beside it, `odbijanje` event) instead of a crash; `rocket` (raketa) = boost for that many s from
    launch (`slingshot.release`).
  - `sleds.ts`: `SLEDS` (7, in price order: najlon 0, tepsija 150, lavor 300, drvene 600, guma
    1000, bob 1600, raketa 2500), each with name, garage text, stats (brzina/upravljanje/otpornost
    1–5) and physics multipliers. `sledById` (unknown → najlon), `sledState(p, id)` →
    `izabrano | tvoje | moze | malo`, `takeSled(p, id)` buys if needed and selects (null if too
    expensive). `sleds.test.ts` checks each sled's effect and that the autopilot finishes with each.
  - `score.ts`: `POINTS` and `scoreRide(level, ride)` (plan §6): 1000 finish + 10/chestnut +
    200/golden + time bonus (500 up to `fast`, 0 at `slow`) + 100 perfect start; ★ finish, ★★ two
    golden or fast, ★★★ all golden and fast. Changing it changes saved results.
  - `progress.ts`: `Progress` (best `{stars, points}` per level id, chestnut wallet `kest` (+ regular
    chestnuts of every finished ride), `sled`/`owned` for the garage). `parseProgress` sanitizes
    saved JSON; `addResult` (immutable; stars and points kept separately at their max),
    `totalPoints`/`totalStars` over current level ids only, `isOpen` (next level opens when the
    previous one is finished), `nextLevel`.
  - `collisions.ts`: obstacles in `s` order (`c.next` skips passed ones); jumping higher than an
    obstacle clears it. `moverX(m, clock)` = sawtooth from `from` to `to` every `period` s
    (+`offset`); `checkMovers` uses it.
  - `slingshot.ts`: `setPull` / `holdTick` / `release`. ≥ 90 % pull = perfect start (+10 % speed);
    holding 100 % longer than 1.5 s slips the rope (max 80 %, no perfect start); ≤ 10 % does not launch.
  - `autopilot.ts`: tools/tests only, never imported by the game. `planTarget` tries lateral
    targets 1.5 s ahead with the game's own step (a coarser step squeezed past obstacle corners),
    prefers chestnuts (golden ×25) and boosts; `autoRun` drives a level (optionally with `steer`).
    **Routes:** `recordRoute(level)` = autopilot ride with targets rounded to `ROUTE_Q` = 0.05 m,
    returned as a run-length string (`v*n`, v = target / 0.05); `replayRoute(level, route)` drives
    the same ride again (physics is deterministic) in a fraction of the time. The autopilot costs
    3–5 s of CPU per level; replaying is ~0.1 s.
- `levels/index.ts`: `LEVELS` in unlock order (50: `svijet1.ts` … `svijet5.ts`, ten each, ids
  `mahala-01`…`mahala-10`, `carsija-`, `most-`, `planina-`, `bob-`), `LEVEL_IDS` (never change an id)
  and `WORLD_NAMES` (also the map's band labels).
- `levels/svijet<N>.ts`: plain level data **generated by `scripts/ludi-spust-nivoi.mjs`** (run by
  hand: `node scripts/ludi-spust-nivoi.mjs [world…]`; rewrites the whole file of each world it
  builds). The tool builds each level from patterns (row with a gap, slalom, parked cars, ramp over
  obstacles, boost, pipe, narrow track, crossing), difficulty rising 1 → 50, seed per level in a
  comment; a level is kept only if the checks and the autopilot pass (najlon: no crash, all 3 golden,
  35–70 s; weak start; every other sled), otherwise the next seed is tried. After writing levels it
  records the routes too. Hand edits are allowed; the tests below guard them, and after a hand edit
  (or a physics change in `logic/`) re-record the routes: `node scripts/ludi-spust-nivoi.mjs --rute`
  (fails and writes nothing if the autopilot can't get ★★★ on some level).
- `levels/rute.ts`: `RUTE[id]` = the autopilot's route for every level (generated, ~19 kB, tests
  only; the game never imports it).
- `levels/kit.ts`: helpers for writing levels: `line` (chestnuts in a row), `arc` (chestnuts on the
  jump path after a ramp), `zig` (chestnuts zig-zagging up both pipe walls).
- `levels/provjere.ts`: plan §4 checks shared by tests and the tool: `narrowestPassage` (≥
  `PASSAGE_MIN` = 1.5 riders; rows up to `JUMP_ROW` m after a ramp are jumped), `badLandings`
  (nothing in the ramp's line 20–45 m after it), `LEVEL_TIME` 35–70 s.
- `levels/provjeriSvijet.ts` + `svijet<N>.test.ts` (one file per world): for each level the checks
  above, then its route replayed with najlon finishes without a crash, takes all 3 golden, inside
  `LEVEL_TIME` and with ★★★ (a failure says to re-record routes). All 50 take ~1 s. Do not put the
  live autopilot back into these tests: 50 autopilot rides (~3 min of CPU) made other games' 5-s
  tests time out in the full `npm test`. The few remaining autopilot tests (test level, sleds) have
  `timeout: 30_000`.
- `levels/probni.ts`: test level „Mahala (proba)“ (layout of the 3D mockup + a pipe at 440–470 and
  a car crossing at s 342), not a game level (not in `LEVELS`); kept for the logic tests.
  `levels.test.ts`: 50 levels, 5 × 10 in world order, unique ids and names, worlds get longer; on
  the test level the autopilot finishes with all 3 golden (strong and weak launch), driving
  straight jumps the kombi and hits a snowman, rides are deterministic, a replayed route equals the
  recorded ride; the strong autopilot ride earns ★★★ (22.3 s, fast = 24.4 s).
- `view/` (three.js; ported from the 3D mockup):
  - `LudiSpustApp.ts`: screens `mapa | garaza | nivo` (starts on the map). `playLevel(i)` shows
    „Učitavam…“ and builds the level into `levelGroup` (old one disposed; materials and shapes are
    per level); physics and the main render run only on `nivo`, input is ignored elsewhere. In
    the garage only the showcase is drawn. `applyTheme()` (in `buildLevel`) sets fog, background,
    hemisphere light and sun from the level's world, and class `ls-noc` on the root in the night
    world (light HUD text over the dark sky). Renderer, lights, fog, fixed-step loop (`FIXED_DT`), input (drag down =
    slingshot pull, horizontal drag = `steerBy`, ←/→ or A/D), ride events → effects and toasts,
    panels („Pao si!“; „Cilj!“ with stars, points by item, level record or „Novi rekord nivoa!“, what
    is missing for ★★★; „Dalje“ to the next level if open, otherwise „Mapa“). On the `cilj` event `finish()` scores
    the ride, updates and saves progress and calls `onGameOver`. Auto quality
    (`igrice.ludi-spust.kvalitet` in localStorage): 2 = shadows + DPR ≤ 2, 1 = no shadows, 0 = also
    DPR 1; drops one level after two 3-s windows below 45 fps. In dev, `window.__ludiSpust` is the
    app (for browser checks; `paused` stops physics, `visuals(dt)` + `renderer.render` draw a frame).
  - `world.ts`: `buildWorld` = sky from the world's theme (gradient sphere; at night stars and a
    moon), terrain mesh (`makeGround(level)` = surface + noisy hills, flat cross street at each
    `auto`/`tramvaj` (skiers cross over the snow), rails where a tram runs, river bed left of the
    track in world 3 (`riverWeight`); pipe walls coloured as ice; hill colours from the theme), the
    world's surroundings (`okolina.ts`), mountains with haze, obstacles (incl. the world ones) and
    ramps, slingshot posts, start/finish arches. Static
    parts are merged per 120 m (`Batch`); `cull(s)` shows only [s−140, s+420]. The terrain does not
    cast shadows. `wpos(track, s, u, h)` = world point.
  - `svjetovi.ts`: `THEMES[world]` (plan §4): sky colours, fog colour and distance, hemisphere and
    sun light, hill colours, horizon haze, share of lit windows, `night`. Morning (mahala), noon
    (čaršija), sunset (stari most), evening (planina), night (bob-staza).
  - `okolina.ts`: `buildEnvironment(ctx)` picks the world: mahala (houses with doksat, fences and
    gates, mosque, snowmen, lamps), čaršija (shops, domes, tower, fountain, pigeons), stari most
    (stone houses, river under ice with three bridges, minaret over the river), planina (dense
    firs, cabins, two cable cars over the track), bob-staza (concrete walls with graffiti, lanterns,
    forest). Nothing is built on cross streets (`onStreet`). Shared helpers: `fence`, `hills`, `lamps`.
  - `zgrade.ts`: `makeZgrade(GEO, win)` = building and decoration models (kuća, kapija, četinar,
    voćka, lampa, munara, džamija, dućan, kubeta, kula, česma, golubovi, kamena kuća, most,
    vikendica, stub žičare), drawn into a chunk's `lit`/`glow` batches; `win` = share of lit windows.
  - `mapa.ts`: `MapScreen` (DOM + SVG, from the 2D mockup): one path through 5 world bands
    (`WORLD_NAMES`) with 50 slots (one per level; a slot without a level would be locked, „stiže
    uskoro“), stars under finished levels,
    current level (`currentLevel` = first unfinished) with flag and pulse, scrolled into view;
    header ★ n/max, wallet, Garaža. Max width 560 px on wide screens.
  - `garaza.ts`: `GarageScreen` (DOM): header, transparent `izlog` (the app draws the 3D
    showcase into its rect), text and stat bars, 7 cards (thumbnails, price/„Tvoje“/„Izabrano“),
    action button „Uzmi za X“ / „Izaberi“ / „Izabrano ✓“ / „Treba još N kestenova“.
  - `izlog.ts`: `Showcase` = own scene (wooden wall, ćilim) with a second Pahuljko turning on the
    viewed sled, rendered with scissor into the izlog rect; `thumbnails(renderer)` renders every
    sled once into a render target → PNG data URLs.
  - `sanjkala.ts`: `makeSledModel(id)` for all 7 sleds, `SLED_Y` (seat height), `SLED_COLOR`
    (Pahuljko's hat and scarf follow the sled), rocket flames (`FLAME`), `disposeSled`.
  - `storage.ts`: progress in localStorage `igrice.ludi-spust.v1.<playerId|gost>` (per player, so
    two accounts on one device never send each other's sum), try/catch.
  - `items.ts`: what changes during a ride: chestnuts (two `InstancedMesh`, taken ones hidden,
    glow sprites on golden), boosts (one mesh, scrolling arrow texture), movers (car, tram or
    skier, moved by `moverX`).
  - `models.ts`: obstacle (incl. kiosk, kamen, jelka, bala), mover (golf, tramvaj, skijas), ramp
    and chestnut models (same sizes as the logic).
  - `pahuljko.ts` (model, `setSled(id)` swaps the sled and recolours hat/scarf, rocket flames while
    the rocket burns, snowball after a crash, squash/lean/ears/hat
    animation, leans back on a ramp), `camera.ts` (chase camera, rises with the pipe wall, intro,
    finish orbit, shake, FOV by speed and boost), `particles.ts` (dust, sparks, confetti,
    snowfall), `hud.ts` (DOM HUD: chestnut counter with 3 golden slots, restart, progress, power,
    toasts, panels with stars/table/notes/buttons; map button; `setGoldenSlots(n)` per level), `textures.ts` (canvas banners, ćilim, boost
    arrows, glow), `util3d.ts` (shapes, `Batch`, colours, rng, noise).
  - Cost on the test level (375×812, shadows on): ~125 draw calls, ~250k triangles; without
    shadows ~78 calls, ~185k. The 50 levels are about the same (seen in a desktop browser, shadows
    on: 115–130 calls, 195–250k triangles). Pahuljko is 45 separate meshes (~90 of the calls with shadows):
    merging his static parts is the main saving left (plan target ≤ 80 calls, ≤ 150k triangles).
