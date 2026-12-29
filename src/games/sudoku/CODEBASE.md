# Game: Sudoku (`src/games/sudoku/`)

Classic sudoku, 20 levels from easiest to hardest. Plan and decisions: `docs/plan-sudoku.md` (Bosnian).
Look: design „Boja“ (third tab of `mockups/sudoku-smjerovi.html`): every difficulty has its own screen colour, nine
separate white boxes. The owner rejected ornate designs („too much“): no textures, scenes or map pictures here. No 3D, no
canvas: plain DOM + CSS. Home tile and entrance: `src/launcher/scene/sudoku.ts`, `src/launcher/uvod/sudoku.ts`.

**Reported to the launcher / DB** (migration `0052_sudoku.sql`):

- every solved level → `ctx.onGameOver({ score: total stars, durationMs: play time of this game })`: one „partija“ in the
  stats (default `statsUnit`), daily count and played badges. Nothing is reported for abandoned games or after a sync.
- progress → RPC `sudoku_sync` (when the game opens, after every solved level, on `online`; signed-in only), then
  `ctx.onProgressSaved()`. The DB computes the three badges (`sudoku.nivoi`, `.zvjezdice`, `.podvig`) from it.
- `leaderboard` = `net/rang.ts`: total stars; the DB breaks ties by more solved levels, then shorter total time.

- `index.ts` — GameModule (slug **`sudoku`**, never change); `igra.ts` (loaded on open) mounts `view/SudokuApp`.
- `logic/` (pure, tested):
  - `tabla.ts`: board = 81 numbers row by row (0 = empty); candidate set = 9-bit mask (`bit(1)` = 1). `JEDINICE` =
    27 units (0–8 rows, 9–17 columns, 18–26 boxes), `SUSJEDI`, `VIDI`.
  - `rjesavac.ts`: human-like solver, always the cheapest step (`sljedeciKorak`): singles, blok (locked candidates),
    pair, hidden pair, triple, X-wing, XY-wing, swordfish. `rijesi` sums `CIJENA` = level difficulty (changing the costs
    changes all ratings). `nadjiRjesenja` = brute force, used for uniqueness.
  - `savjet.ts`: hint = one number that can be written now + a Bosnian explanation. Starts from correct digits only (ignores notes
    and wrong digits); prefers the selected cell if it has a single. `obrazac: true` = the text talks about marked cells.
  - `partija.ts`: immutable game: `upisi`, `zabiljezi`, `obrisi`, `ponisti` (unlimited), mistakes, hints, `zvjezdice`
    (3 = no mistake and no hint, 2 = at most 2 of each). A correct digit is locked; only undo removes it. A correct entry
    clears that note in its row/column/box. `uZapis` / `izZapisa` = saved game (checked, tied to the level's givens).
  - `napredak.ts`: best stars and best time per level, merged separately (idempotent, `spoji`); first 3 unsolved levels are
    open. `uRedove` / `izRedova` = rows for the RPC and back (bad rows skipped: the DB takes all or nothing).
  - `uskladjivanje.ts`: when to sync: one request at a time, a call during a request runs one more round, the answer is
    merged into the progress as it is when the answer arrives, nothing happens after `ugasi()`. No DOM or network (tested).
- `net/`: `napredak.ts` (`uskladiNapredak`, only while the same player is still signed in), `rang.ts` (`CustomLeaderboard`).
- `levels/nivoi.ts`: the 20 levels (givens + solution). **Never change a released level.** `nivoi.test.ts` checks one
  solution, solvable by logic, rising difficulty and solvable by hints alone. New selection:
  `node scripts/build_sudoku.mjs [--seed n] [--sekundi 60] [--upisi]` (writes only with `--upisi`).
- `sacuvano.ts`: localStorage `sudoku.napredak.<id|gost>` and `sudoku.partije.<id|gost>` (one unfinished game per level +
  `zadnji` = the one the big button continues); `hasSavedRun`. Saving progress merges with what is stored (two open windows).
  Unfinished games are never synced, and stay even if another device has solved that level.
- `view/` (classes `su-`): `SudokuApp.ts` (list ↔ level, saving), `Nivoi.ts` (level list), `Igra.ts` (one level), `izgled.ts`
  (difficulty names and colours: `boja` = screen `--su-k`, `broj` = player's digits on white `--su-m`; star and time text).
  In `Igra.ts` everything besides the board and keys (rule on level 1, hint, pause, end) is one panel under the board
  (`data-ploca` on `.su-igra` hides tools and keys). The clock (`performance.now`) stops while a panel is open or the app is hidden.
  Nothing animates while the player thinks; only the clock text changes once a second.
  Synced progress refreshes a visible list with `Nivoi.osvjezi`, which keeps the buttons (a tap or focus is not lost).
- `zvuk.ts`: Web Audio, no files. `font/`: Rubik (OFL), subset ASCII + č ć đ š ž + a few signs; the file name must contain `latin`,
  or the PWA does not cache it (`vite.config.ts`).
