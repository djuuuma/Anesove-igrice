# Game: Soliter (`src/games/soliter/`)

Two modes under one card. Each has its own rules, score id, saved game and leaderboard:

- **Klasični** (`soliter`): Klondike, draw 1, unlimited recycles.
- **Spider** (`soliter-spider`): 1 suit, 10 columns, a series of stages with a carried-over score.

Deals are random (not always solvable). Plans and decisions: `docs/plan-soliter.md` (Klasični),
`docs/plan-soliter-modovi.md` (modes and Spider). DB: each score id needs its row in `games` (scores
FK). `soliter` is in `0021_soliter.sql` (applied 2026-11-30). The `soliter-spider` row
is in `0024_soliter_spider.sql` (applied 2026-12-02).

## Logic (`logic/`, pure, tested)

**Klasični**
- `cards.ts` (card = 0..51, suit = floor(c/13): heart, spade, diamond, club; even = red), `game.ts`
  (immutable `State`, top of a pile = last item; `applyMove` → null if illegal; `bestMove` = tap;
  `hasAnyMove` is conservative; `autoFinishMoves` once no column card is face down), `score.ts`, `run.ts`.
- Score is computed from the state, never accumulated: 10/foundation card + 5/revealed card −
  5/undo − 10/recycle (free when nothing is face down), floored at 0; win adds 1000 +
  max(0, 1200 − seconds). **Invariant: score ≥ 1000 ⇔ win** (best loss = 615).

**Spider (`logic/spider/`)**
- `cards.ts`: ids 0..103, rank = c % 13, always spades. Never use `suitOf` from `../cards` here.
- `game.ts`: one `applyMove` does the move, removes complete K→A runs and turns cards over. A deal
  is allowed whenever the stock has cards, and new cards also land on empty columns (earlier all
  columns had to be filled; old saves still replay). `hint` never looks at hidden cards and never
  fills an empty column just to deal. `hasAnyMove` is conservative.
- `score.ts`: stage n scores 60 × n per link (a face-up card directly on the next-higher one; a
  completed run keeps its 12). A stage win adds n × floor(5 × (1320 − t) × (300 − m) / 108), with t
  limited to 240–960 s and m to 120–240. Total is capped at `MAX_SCORE`. With the same earlier
  points, a win beats the same stage unfinished (below the cap), but **the score doesn't show how
  many stages were won**.
- `series.ts`: `SpiderRun` = won stages (time, moves) + the current stage's seed and moves. Totals
  are always recalculated, never saved. 2 undos per stage. Hints: 5 at
  the start of a series, +1 per won stage, unused ones carry over (`hintBank` = hints at stage start,
  `hints` = used this stage; v1 saves are upgraded on load); m = moves + undos. From stage
  2, a stage with no moves is also saved.
- `spider.test.ts` includes the 10 moves from the reference video and a full 109-move win (seed 2).

**Saved games** = seed + move list, rebuilt by `replay` (undo = replay without the last move).
Bump `RUN_VERSION` / `SPIDER_RUN_VERSION` if the deal, move rules or format change (for Spider, also
scoring). Keys: `<score id>.best|run.<id|gost>`, `soliter.mode.<id|gost>`. Clock: first move → end,
visible time only. `view/storage.ts` falls back to memory when `localStorage` is unavailable.

## View (`view/`)

- `SoliterApp.ts` shows `modeMenu.ts` or one table inside its own `.sol-host` (position: relative), and calls `ctx.onModeChange`.
  On mount it plays `intro.ts` „Lepeza asova“ (~2.4 s overlay `.sol-intro`: four aces fall, fan out, flip,
  fly away) over the menu; tap skips, off with reduced motion. Changing modes saves
  the game and never submits. Mode ids and names are in `modes.ts`.
- `GameTable.ts` is the shared base: DOM cards moved with `transform`, input, clock, undo, dialogs
  and effects. `klasicni.ts` and `spider.ts` add the rules, layout, HUD and game flow. **Call `start()`
  after `new`**, because subclass fields are not set during the base constructor. `state` is always
  the truth; `shown` lags only during the win animation.
- **Submitting:** Klasični clears the run and calls `report` once, on a win or a confirmed new game.
  A Spider win makes **one** save with the won stage and next seed, then calls `report` with the
  series total, then animates, so closing the app can't lose or repeat a win. A confirmed new game
  submits only if the current stage has started. Exit never submits. Failed submissions aren't
  retried, but later totals from the same series include those points.
- `layout.ts` / `spiderLayout.ts` (pure, tested): positions, column squeezing and hit testing (input
  uses geometry, not DOM targets). Label tests depend on corner sizes in `soliter.css`; Spider's
  must match `LABEL`.
- Dev only: `__soliter.debugLoad(state)` for the open mode (every card required: 52 or 104); never
  saved or reported.
