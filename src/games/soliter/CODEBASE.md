# Game: Soliter (`src/games/soliter/`)

Modes under one card. Each has its own rules, score id, saved game and leaderboard:

- **Klasični** (`soliter`): Klondike, draw 1, unlimited recycles.
- **Tri karte** (`soliter-tri`): Klondike, draw 3, unlimited recycles; same scoring as Klasični.
- **Spider** (`soliter-spider`): 1 suit, 10 columns, a series of stages with a carried-over score.
- **Spider 2 boje** (`soliter-spider-2`): the same with spades and hearts (4 sets each).

Deals are random (not always solvable). Plans and decisions: `docs/plan-soliter.md` (Klasični and
Tri karte), `docs/plan-soliter-modovi.md` (modes, Spider and Spider 2 boje). DB: each score id needs its row in
`games` (scores FK). `soliter` is in `0021_soliter.sql` (applied 2026-11-30). The `soliter-spider` row
is in `0024_soliter_spider.sql` (applied 2026-12-02). `soliter-tri` (and `soliter-spider-2`) are in
`0046_soliter_novi_modovi.sql` (**not applied yet**; apply before release).

## Logic (`logic/`, pure, tested)

**Klasični**
- `cards.ts` (card = 0..51, suit = floor(c/13): heart, spade, diamond, club; even = red), `game.ts`
  (immutable `State`, top of a pile = last item; `applyMove` → null if illegal; `bestMove` = tap;
  `hasAnyMove` is conservative; `autoFinishMoves` once no column card is face down), `score.ts`, `run.ts`.
- Score is computed from the state, never accumulated: 10/foundation card + 5/revealed card −
  5/undo − 10/recycle (free when nothing is face down), floored at 0; win adds 1000 +
  max(0, 1200 − seconds). **Invariant: score ≥ 1000 ⇔ win** (best loss = 615), in both modes.
- **Tri karte** = the same code with `State.draw: 3` (`deal(seed, 3)`; no field = draw 1, so Klasični
  states and saves are unchanged). A draw moves up to 3 cards, the third one on top; only the top
  waste card plays. `reachableWaste` simulates draw/recycle to find which cards can reach the top
  (`hasAnyMove` uses it, so it stays exact). With draw 3 all cards face up is not a sure win, so
  „Završi“ is offered only when `autoFinishMoves` (foundation moves + draw/recycle, stops after two
  recycles without progress) finds the win.

**Spider (`logic/spider/`)**
- `cards.ts`: ids 0..103, rank = c % 13, set = c / 13. `spiderSuit(c, suits)`: always spades, or with
  2 suits odd sets are hearts. Never use `suitOf` from `../cards` here.
- **2 suits** = the same code with `SpiderState.suits: 2` (`deal(seed, 2)`, same shuffle; no field = 1
  suit, so 1-suit states and saves are unchanged). Any card goes on the next-higher one (`fits`), but
  a run (`runLength(up, suits)`: what moves together, what is dimmed) and a link (`linked`: what
  scores) need the same suit, so a completed K→A run is always one suit. Tap prefers a same-suit
  target, then the longest run. Scoring, undos, hints and stages are the same as 1 suit.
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
  the start of a series; won stage n adds `stageHints(n)` = min(n + 1, 5) (+2, +3, +4, then +5);
  unused ones carry over (`hintBank` = hints at stage start, `hints` = used this stage; a save is
  rejected above `maxHintBank(won)`; v1 saves are upgraded on load); m = moves + undos. From stage
  2, a stage with no moves is also saved. A 2-suit save has `suits: 2`; `parseSpider(raw, suits)`
  rejects the other mode's save.
- `spider.test.ts` includes the 10 moves from the reference video and a full 109-move win (seed 2).

**Saved games** = seed + move list, rebuilt by `replay` (undo = replay without the last move).
Bump `RUN_VERSION` / `SPIDER_RUN_VERSION` if the deal, move rules or format change (for Spider, also
scoring). A Tri karte save has `draw: 3` and `parseRun(raw, draw)` rejects the other mode's save.
Keys: `<score id>.best|run.<id|gost>`, `soliter.mode.<id|gost>`. Clock: first move → end,
visible time only. `view/storage.ts` falls back to memory when `localStorage` is unavailable.

`savedRun.ts` (game root): `savedGame(mode, playerId, read?)` — the save of one mode if `parseRun` /
`parseSpider` of that mode accepts it (untouched games don't count; Spider also returns the stage),
used by the mode menu's „Nastavi“; `hasSavedRun(playerId)` = any of the four modes (for the
launcher's „Nastavi“, never throws); `hasSavedRunIn(read, playerId)` for tests (`savedRun.test.ts`).

## View (`view/`)

- `SoliterApp.ts` shows `modeMenu.ts` or one table inside its own `.sol-host` (position: relative), and calls `ctx.onModeChange`.
  On mount it plays `intro.ts` „Lepeza asova“ (~2.4 s overlay `.sol-intro`: four aces fall, fan out, flip,
  fly away) over the menu; tap skips, off with reduced motion. Changing modes saves
  the game and never submits. Mode ids, names, `drawFor` and `suitsFor` are in `modes.ts`; the menu
  is a two-column grid (easier mode left, harder right). `KlasicniTable` serves both Klasični modes,
  `SpiderTable` both Spider modes. Root class is `sol sol-<mode id>`: Spider CSS lists both ids.
- `GameTable.ts` is the shared base: DOM cards moved with `transform`, input, clock, undo, dialogs
  and effects. `beginShuffledDeal` (used between Spider stages): one WAAPI animation per card
  (id `deal`) takes it from its old place to a center pile, splits it into two halves, riffles them
  back and deals; class `sol-deck` keeps every card face down until the end, then the top cards
  flip. A banner element can ride above the table meanwhile. A tap (`endDeal`) skips it; `begin`
  always ends it quietly.
- `sounds.ts` „Kristal“: marimba and bells synthesized with Web Audio (no audio files), notes from
  one C-major pentatonic scale (a foundation card's bell rises with its rank), through a compressor.
  Klasični and Spider also play `flip` when a move turns a card face up.
- Spider stage card („Put etapa“): a row of 5 stage medals; the won one lights up, the points count
  up to the new total, a token hops to the next stage and „+N savjeta“ pops (`playStagePath`, timers
  in `fxTimers`). „Sljedeća etapa“ shows the medals above the table while it shuffles and deals.
  With reduced motion everything is shown at once. `klasicni.ts` and `spider.ts` add the rules, layout, HUD and game flow. **Call `start()`
  after `new`**, because subclass fields are not set during the base constructor. `state` is always
  the truth; `shown` lags only during the win animation.
- **Badges** (`achievements` in `index.ts`, docs/plan-dostignuca.md): `soliter.pobjede` and
  `soliter.munja` come from scores ≥ 1000 in the DB. On a win `klasicni.ts` reports
  `ctx.onAchievement('soliter.bez-ponistavanja')` when `undos === 0`, and `spider.ts` reports
  `'soliter-spider.etape'` = stages won in the series (max 8); never in debug.
- **Submitting:** Klasični clears the run and calls `report` once, on a win or a confirmed new game.
  A Spider win makes **one** save with the won stage and next seed, then calls `report` with the
  series total, then animates, so closing the app can't lose or repeat a win. A confirmed new game
  submits only if the current stage has started. Exit never submits. Failed submissions aren't
  retried, but later totals from the same series include those points.
- **Daily challenge** (`dnevni` in `index.ts` = `DNEVNI_MODOVI`: Klasični and Spider 1 suit;
  docs/plan-dnevni-izazov.md). With `ctx.dnevni` for one of them, `SoliterApp` opens that table
  directly (no intro, no menu, last mode untouched). `GameTable.izazov` switches the table: deal
  from `izazov.seed`, `runKey` = `<mode>.dnevni.<id|gost>` holding `logic/dnevni.ts` records
  (`{dan, run}` while playing, `{dan, score, durationMs}` when done; another day doesn't count),
  read and written only through `readRun` / `writeRun` (`fitsChallenge` rejects a save with
  another seed). HUD shows „Izazov · date“ instead of the record; „Nova“ and „Mod“ become „Kraj“
  (`confirmEnd` → `endChallenge`: lock the attempt with the current points). `report` in a
  challenge writes the done record and sends `{…, dnevni: dan}` without touching the record or
  best. Spider plays one stage (2 undos, 5 hints), a win doesn't continue the series. Reopening a
  played challenge shows the deal locked and the challenge card („Izazov je odigran“).
- `layout.ts` / `spiderLayout.ts` (pure, tested): positions, column squeezing and hit testing (input
  uses geometry, not DOM targets). With draw 3 the top 3 waste cards fan left into the empty slot
  next to the foundations; the top card stays on the waste slot (the only tappable one). Label tests depend on corner sizes in `soliter.css`; Spider's
  must match `LABEL`.
- Dev only: `__soliter.debugLoad(state)` for the open mode (every card required: 52 or 104); never
  saved or reported.
