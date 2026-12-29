# Game: Eksplozija Blokova (`src/games/eksplozija-blokova/`)

Original Block-Blast-genre puzzle. **Slug stays `slozi`** (URL, DB scores, localStorage keys
depend on it) even though it was renamed from "Složi!"; class names use `slozi-` prefix.

- `index.ts` — GameModule; `igra.ts` (loaded on open) mounts `SloziApp`. `achievements` = badge text (docs/plan-dostignuca.md):
  `slozi.bodovi` / `slozi.partije` come from scores in the DB; `SloziApp.applyMove` reports
  `ctx.onAchievement('slozi.kombo', min(combo, 30))` from combo ×2 and `'slozi.cista-tabla'` on a
  perfect clear.
- `savedRun.ts` — `hasSavedRun(playerId)` for the launcher's „Nastavi“ (true = valid unfinished
  `slozi.run.<id|gost>` that `SloziApp` would resume, via `parseRun`; never throws), `hasSavedRunIn`
  (injected reader, tested in `savedRun.test.ts`) and `runKey` (also used by `SloziApp`).
- `logic/` — pure, tested, deterministic:
  - `game.ts`: 8×8 board (`Board` = flat number[64], 0 empty, 1..7 color; `idx(r,c)=r*8+c`),
    tray of 3 pieces (`null` = used), new tray when all 3 used; `generateTray(board, rng, moves)`
    Perfect-clear gift: if the board (≤45 % full) can be fully cleared with ≤3 pieces
    (`findPerfectClears` for 1–2 pieces, `tiledClear` for up to 3 that exactly fill chosen
    rows/cols), the tray contains them with `PERFECT_TRAY_CHANCE` (0.5). Search work is capped
    deterministically (no time limits — runs stay replayable from the seed).
    ≥1 piece always fits, and **almost every tray is solvable**: all 3 pieces fit in some order,
    with clears between (`traySolvable`, also applied to the gift tray). Past the early game the
    check is skipped with `uncheckedChance` (`UNCHECKED_CHANCE` 0.02), so an impossible tray is
    possible but very rare, on purpose. 20 rerolls, then `buildSolvableTray` picks each
    piece from shapes that fit after the previous ones (always works: after clears every row has an
    empty cell, so `dot` fits). Also adapts to difficulty (below). Scoring (all ×`SCORE_SCALE`=5 since v0.23.0): placement = cells×5; clears `lineBonus(n)=50·n(n+1)/2`
    × combo; perfect clear bonus `1500 + 3×clearPoints`. Old scores were scaled too (DB migration 0023,
    local best moved to `slozi.best5.<id>`, run v1 → v2 scales score/bestAtStart). Combo survives `COMBO_GRACE_MOVES=3`
    moves without clearing (lost on 3rd). `placePiece(state, trayIndex, row, col)` → `MoveResult|null`
    (immutable). `isStuck` → game over.
  - `bitboard.ts`: the board as two 32-bit numbers (`Bits {lo, hi}`, bit = `row * 8 + col`), used only by the tray generator
    (fits, best placements, perfect clears; ~100× faster than copying the array). Places are visited row by row and shapes in
    `SHAPES` order: the pieces a seed gives depend on it, so **don't change that order**. `bitboard.test.ts` compares it with
    cell-by-cell placing and holds a fingerprint of the trays from the old generator.
  - `difficulty.ts`: gradual difficulty, smooth `difficultyLevel(moves)` 0→1 over
    `DIFFICULTY_RAMP_MOVES`. `difficultyAt(moves, fill)` → `helpChance` (tray gets a piece that
    surely clears a line; scales with board fill, plus a late "rescue" chance on a crowded board),
    `uncheckedChance` (0 early, see above), and weight scales
    (big 5+ cell shapes rarer early, small ones more common). Never adversarial. No extra state:
    trays dealt = `floor(moves/3)+1`, so saved runs stay compatible.
  - `shapes.ts`: `SHAPES` from ASCII art with weights, no rotation (each orientation separate);
    `getShape(id)`.
  - `rng.ts`: re-exports the seeded `Rng` from `src/lib/rng.ts` (state stored in `GameState.rngState`).
  - `run.ts`: `SavedRun {v, state, activeMs, bestAtStart}`, `serializeRun`/`parseRun` (strict
    validation; returns null for old version/corrupt/finished). Bump `RUN_VERSION` if format changes.
  - Tests: `game.test.ts`, `run.test.ts`.
- `view/SloziApp.ts` (~1000+ lines) — canvas renderer + DOM HUD/overlay:
  - **Draws only while something moves:** `wake()` schedules a frame and `frame` asks for the next one only while `moving(now)`
    is true, so an idle board costs nothing. Anything new that shows on the canvas must call `wake()`, and a new animation
    must be added to `moving`.
  - HUD: Rekord, score, combo, "↻ Nova igra" button (confirm; current score is recorded as finished).
  - Pointer drag from tray to board with target preview & to-be-cleared highlight; pops,
    particles, float texts, screen shake, vibration (`navigator.vibrate`), reduced-motion aware.
  - Block skins (`SKINS` + `drawBlock` in draw.ts; each skin = `draw` fn + optional `tint`; mono skins
    map every color to one, e.g. zlato/led/drvo; `skinColor` for confetti; append new skins only — the
    index is stored); current
    skin in localStorage `slozi.skin`. Perfect clear → `changeSkin`: diagonal sweep + per-block
    flip (`skinAt`/`block`). All block drawing goes through `this.block(...)`.
  - Game over sequence: `stuck` (750 ms) → blocks `fall` (950 ms) → `card` with score count-up,
    "Igraj ponovo"; tap skips.
  - New record: 2 s count-up races a bar past the old record → `recordFinale`: crown assembles from
    DOM blocks (`CROWN`) → slam: dark overlay (`.is-party`, both themes), rays, fanfare, gain pill,
    `RecordParty`. Taps skip each step, then launch fireworks. Reduced motion: static end state.
  - Persistence (localStorage, per player, guest = `gost`): `slozi.best5.<id>` local best (old unscaled `slozi.best.<id>` ×5 on first read),
    `slozi.run.<id>` unfinished run (saved on moves, visibility change, destroy → resumes exactly).
    Duration counts only active (visible) time.
  - Dev only: `window.__slozi.debugSetState({...})` in console.
- **Daily challenge** (`dnevni: ['slozi']` in `index.ts`; docs/plan-dnevni-izazov.md, variant A).
  With `ctx.dnevni`, `SloziApp.izazov` is set: `newGame(izazov.seed)` (same empty board and first
  tray for everyone; later trays depend on the board), `runKey` = `slozi.dnevni.<id|gost>` holding
  `logic/dnevni.ts` records (`{dan, run}` while playing, `{dan, score, durationMs}` when done;
  another day doesn't count), read through `readSaved` and written through `storeRun`. HUD shows
  „Izazov · date“; „Nova igra“ becomes „Kraj“ (`endChallenge`: blocks fall, then the card). The
  result goes out as `onGameOver({…, dnevni: dan})`, never into the local or DB best. The end card
  has no „Igraj ponovo“; reopening a played challenge shows `showPlayed` (locked board + score).
  A float „Svi kreću od istih komada“ appears once at the start of a fresh attempt.
- `view/RecordParty.ts` — canvas fireworks + confetti rain behind the card; winds down and stops its
  loop after ~20 s, a tap wakes it. Destroyed in `clearOverTimers`.
- `view/draw.ts` — `CANDY` colors, `canvasTheme()` (reads theme), `drawCandy`, `roundRect`, `shade`.
- `view/sounds.ts` — `SloziSound`, Web Audio synthesized (no audio files); combo pitch climbs a
  pentatonic scale; `unlock()` on first gesture.
- `slozi.css` — game CSS tokens `--s-*`, light defaults + `:root[data-theme='dark'] .slozi` overrides.
