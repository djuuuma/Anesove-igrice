# Game: Ne ljuti se (`src/games/ne-ljuti-se/`)

Ludo-like board game („Čovječe, ne ljuti se“). Plan and the owner's decisions: `docs/plan-ne-ljuti-se.md` (Bosnian);
playable design prototype with all four boards and the 13 powers: `mockups/ne-ljuti-se.html`. Done: step 1 (rules, Classic
board, three computer characters, same-phone play, saving, sound), step 2 (mystery boxes, wheel, 13 powers),
step 3 (Jezero, Bjelašnica, Ćilim), step 4 (live play, leaderboard, badges) and step 5 (home tile and intro, in `src/launcher`).

**Reported to the launcher / DB:** only live games (migration 0057, see „Live play“). The leaderboard (`net/rang.ts`) counts live wins; the four
badges are computed by the DB. No `onGameOver`. Wins against the computers are counted only on the device.

- `index.ts` — GameModule (slug **`ne-ljuti-se`**, never change). `mount` = `lijeno(() => import('./igra'))`.
- `logic/` (pure, tested). A side (`Strana`) is 0–3 in playing order: 0 top left (blue), 1 top right (yellow), 2 bottom right
  (green), 3 bottom left (red, always the phone's owner). A piece is one number (`korak`): −1 at home, 0–39 on the path counted
  from its own start, 40–43 in the goal.
  - `table.ts`: boards as data, in units of one field (9 × 13). Every board has 40 path fields and 10 between starts, so the
    rules never depend on the shape. A board may have `prevoz` (boat or ice: whoever lands there rides on, sending home whoever
    waits at the end, unless it is their own or a protected piece) or `sigurna` (fields where nobody can be captured). Special
    fields repeat every 10 fields, so they are equally far for everyone; boxes, traps and teleports never land on them.
  - `stanje.ts`: the game state and everything computed from it (who can go where, threats, `izZapisa` = checked saved state).
  - `moci.ts`: the 13 powers (`MOCI`: name, one sentence, good / bad / chaos) and what each may do. `moguce` = the powers that
    would do something right now; only those are drawn, all equally likely.
  - `pravila.ts`: `partija(stanje)` is a **generator**: it yields what happened (`baci`, `palo`, `korak`, `vracena`, `kutija`, …)
    and stops at a question (`jePitanje`: `biraj` a piece, `namjesti` the die, `gdje` goes the trap, `koga` to hit or swap with)
    until it gets an answer. UI, computers and tests all drive the same generator. Dice come from `stanje.rng`, so
    a resumed game throws the same numbers. A box drops right after `red` of the starting side (so a resumed game drops the same
    one), up to `stanje.kutija` (0, 3 or 6) on the board. Boxes and traps react only to walking forward, not to being moved by a power. Capturing is **not mandatory** (owner's decision).
  - `racunar.ts`: three characters = one scoring function with different weights (`NARAVI`). Measured on quick
    4-player games with boxes: Amra 25, Dedo 27, Komšija 24, neutral 24 % wins, the starter 26 %; about 185 throws without boxes,
    204 with up to 3 and 222 with up to 6. Who opens a given power wins 20–32 % (average 27 %). Re-measure after changing rules:
    `node scripts/ne-ljuti-se-simulacija.mjs table|moci|vjestina [games]` (it runs these same files). Quick 4-player throws with
    up to 3 boxes: Jezero 167, Ćilim 198, Klasična 204, Bjelašnica 230; on every board each character wins 23–28 %.
  - `sastav.ts`: who sits where (`ja`, `prijatelj`, `racunar`, `niko`) and all names. Alone you are „Ti“; with friends everyone
    is called by colour, which also avoids guessing anyone's gender.
- `sacuvano.ts`: localStorage `ne-ljuti-se.{partija,postavke}.<id|gost>`. A game is saved at the **start of every turn** and removed
  when it ends; leaving mid-turn replays that turn with the same dice.
- `NljApp.ts`: screens and field size (`--c`, px). `view/Pocetak` (board, seats, boxes, quick/full) → `view/Stol` (the game: turns events into
  animation, sound and questions) → `view/Kraj` (podium). `view/list.ts` = rules sheet with the list of powers, and questions.
- `view/Ploca.ts`: the board. The SVG (`view/table/<id>.ts`) is drawn once; pieces move only by `transform`. `view/ritam.ts`:
  every animation and wait goes through it, so a tap can speed up computer turns (×3.2) and leaving stops everything. There is
  no draw loop: 0 ms of script and layout while waiting; the jumping pieces stop by themselves after 6 s.
- `view/kolo.ts`: the wheel over the board, then a card; longer for a person (2.3 s) than for a computer (1.3 s), a tap closes the
  card (`ritam.preskoci`). The clicks are computed from the same curve that turns the wheel. `view/slicice.ts`: power icons, box.
- Shield = `.nlj-ima` on the piece; powers still waiting (`kocka`, `feferon`, `kafa`) stand by the side's name.
- With a friend in a top seat the lower panel, the wheel and the card turn 180° towards them (`okrenut`).
- `zvuk.ts`: Web Audio, no files. `font/`: Grandstander (OFL) subset; the file name must contain `latin`, or the PWA does not
  cache it. CSS classes start with `nlj-`; side colours are `.nlj-p0`–`.nlj-p3` (`--b`, `--t`, `--s`, `--n`).
- **New board:** (raises `VERZIJA_PRAVILA`, see below) data in `logic/table.ts` (`TABLE`), drawing in `view/table/`, entry in `view/table/index.ts` (background must reach x −2400…3300 for wide screens). The tests in
  `pravila.test.ts` check every board's path and goal.

## Live play (2–4 people, each on their own phone)

**The DB doesn't know the rules.** It stores an ordered log of decisions (`nlj_potezi`: `n`, `strana`, `sta`, `rng`), each with a fresh random
number drawn when the decision is written. Every phone runs the same `partija` generator over that log and gets the same game,
computers included. So nobody knows a throw in advance, the rules exist only in TypeScript, and there is no Edge Function to deploy or to
wait for. At the end each phone sends its `sazetak` (winner, captures, boxes); the DB records the first one, and if a later one
differs the game counts for nobody.

- **`VERZIJA_PRAVILA` (`logic/uzivo.ts`) must go up with any change that affects the course of a game**: rules, powers, board data, computer weights,
  the order of `rng` calls. A room only lets in phones with the same version (error `nlj_verzija`). Forget it and two
  phones on different releases play two different games. Keep `logic/` to plain arithmetic (no `Math.sin/exp/random` in decisions).
- `logic/uzivo.ts`: `uzivo(st, ljudi)` wraps `partija` and stops at `ceka` until it gets the next `Upis`. `sta` = an answer, `baci`, or one of
  the DB's own entries `istek` (20 s passed, the computer decides; two in a row = away), `izlaz`, `povratak`. An entry that doesn't fit the
  question is skipped, so a wrong or foreign entry can't break a game. Returns `kraj`, or `prekid` when no person is left.
- `logic/sastav.ts` `naDaljinu`: names for a live table. Everyone keeps the side they got in the room (the owner is red), the board is not turned.
- `logic/poziv.ts`: room code and invite link `/ne-ljuti-se?kod=ABCD`.
- `net/api.ts` (RPCs, error texts, Realtime on `nlj_partije` and `nlj_potezi`), `net/veza.ts` (`Veza`: the log without gaps, sending that
  retries until entry `n` exists, whoever wrote it; polls every 15 s, or 2.5 s when Realtime is down).
- `view/Uzivo.ts` (enter code, lobby), `view/Stol.ts` `tokUzivo` (fast-forwards when 4+ entries behind), `view/Pocetak.ts` („Partija uživo te
  čeka“). `NljApp.javiKraj` sends the summary, with retries.
- A game counts if at least two people made 5+ of their own decisions. Rooms and logs older than a day are deleted when somebody makes a new
  room; `nlj_rezultati` stays.
- **Tests:** `logic/uzivo.test.ts` (same log → same game, wrong entries, leaving and returning), `net/veza.test.ts`, `net/rang.test.ts`,
  `logic/poziv.test.ts`; DB: `scripts/sql-tests/ne-ljuti-se.mjs` (how to run is in its header).
