# Game: Ne ljuti se (`src/games/ne-ljuti-se/`)

Ludo-like board game („Čovječe, ne ljuti se“). Plan and the owner's decisions: `docs/plan-ne-ljuti-se.md` (Bosnian);
playable design prototype with all four boards and the 13 powers: `mockups/ne-ljuti-se.html`. Done: step 1 (rules, Classic
board, three computer characters, same-phone play, saving, sound). Next: boxes with powers, then the other three boards, then live play.

**Reported to the launcher / DB:** nothing yet. `leaderboard: 'nema'`, no `onGameOver`, no badges, no migration. Wins against the
computers are counted only on the device.

- `index.ts` — GameModule (slug **`ne-ljuti-se`**, never change). `mount` = `lijeno(() => import('./igra'))`.
- `logic/` (pure, tested). A side (`Strana`) is 0–3 in playing order: 0 top left (blue), 1 top right (yellow), 2 bottom right
  (green), 3 bottom left (red, always the phone's owner). A piece is one number (`korak`): −1 at home, 0–39 on the path counted
  from its own start, 40–43 in the goal.
  - `table.ts`: boards as data, in units of one field (9 × 13). Every board has 40 path fields and 10 between starts, so the
    rules never depend on the board.
  - `stanje.ts`: the game state and everything computed from it (who can go where, threats, `izZapisa` = checked saved state).
  - `pravila.ts`: `partija(stanje)` is a **generator**: it yields what happened (`baci`, `palo`, `korak`, `vracena`, …) and stops
    at `biraj` until it gets an answer. UI, computers and tests all drive the same generator. Dice come from `stanje.rng`, so
    a resumed game throws the same numbers. Capturing is **not mandatory** (owner's decision).
  - `racunar.ts`: three characters = one scoring function with different weights (`NARAVI`). Measured over 8,000 quick games:
    Amra 27, Dedo 27, Komšija 24, neutral 22 % wins; a quick 4-player game is about 185 throws. Re-measure after changing rules.
  - `sastav.ts`: who sits where (`ja`, `prijatelj`, `racunar`, `niko`) and all names. Alone you are „Ti“; with friends everyone
    is called by colour, which also avoids guessing anyone's gender.
- `sacuvano.ts`: localStorage `ne-ljuti-se.{partija,postavke}.<id|gost>`. A game is saved at the **start of every turn** and removed
  when it ends; leaving mid-turn replays that turn with the same dice.
- `NljApp.ts`: screens and field size (`--c`, px). `view/Pocetak` (seats, quick/full) → `view/Stol` (the game: turns events into
  animation, sound and questions) → `view/Kraj` (podium). `view/list.ts` = rules sheet and questions.
- `view/Ploca.ts`: the board. The SVG (`view/table/<id>.ts`) is drawn once; pieces move only by `transform`. `view/ritam.ts`:
  every animation and wait goes through it, so a tap can speed up computer turns (×3.2) and leaving stops everything. There is
  no draw loop: 0 ms of script and layout while waiting; the jumping pieces stop by themselves after 6 s.
- With a friend in a top seat the lower panel turns 180° towards them (`okrenut`).
- `zvuk.ts`: Web Audio, no files. `font/`: Grandstander (OFL) subset; the file name must contain `latin`, or the PWA does not
  cache it. CSS classes start with `nlj-`; side colours are `.nlj-p0`–`.nlj-p3` (`--b`, `--t`, `--s`, `--n`).
- **New board:** data in `logic/table.ts` (`TABLE`), drawing in `view/table/`, entry in `view/table/index.ts`. The tests in
  `pravila.test.ts` check every board's path and goal.
