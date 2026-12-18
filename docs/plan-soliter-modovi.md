# Plan: Soliter with two modes, Klasični and Spider

Status: **D1-D8 and the start of implementation were approved by the user on 2026-12-02.** Both
modes are built on `igra/soliter-modovi`, which starts from the shared change on
`igra/zajednicko-modovi-igara`. The migration is
`0024_soliter_spider.sql` (number chosen by the user on 2026-12-02); it is **not applied**. Not done:
real-phone tests, family
test games for the D7 numbers, the final merge and release. The final merge,
applying the migration and the release each still need separate approval.

**Built differently from section 4.2:** `GameTable` is a base class, and `klasicni.ts` and `spider.ts`
extend it. `modes.ts` holds only mode ids and names. Two small files were added: `logic/validate.ts`
(save checks) and `view/storage.ts` (local storage with an in-memory backup). Using a hint also counts
as starting a stage.

**Known conflict for the final merge:** `igra/zajednicko-rang-lista-pobjede` (98d0d81) conflicts with
the shared change in `CODEBASE.md`, `types.ts`, `Leaderboard.tsx` and `styles.css`. Keep both: mode tabs
and the `leaderboard: 'wins'` option, plus the rename of `bestScore` to `value` in leaderboard rows.
Its database function also needs a migration. `0024` is now taken by Spider, so that one and Block
Escape's must use later numbers.

**Merging (user, 2026-12-02): merge nothing, including into development, until all updates are finished.
Then merge everything together.** This replaces the merge order in section 7: igra/soliter-modovi starts
from igra/zajednicko-modovi-igara (b8e24a6), which stays unmerged. The final merge still needs the
user's approval.

## Summary

- **Today's Soliter is already Klasični.** It is Klondike, draw 1. Its rules, scoring, saves and
  scores stay exactly as they are.
- **The video confirms 1-suit Spider with 10 columns.** Its scoring is **60 points for every link**.
  A link is a face-up card lying directly on the next-higher card of its suit. This rule matches
  the displayed score after **all 10 counted moves**, checked with a replay script.
- **The video is only 27 s and ends mid-game**, at 480 points after 10 moves. It never shows a
  completed run, a win, a loss, undo or hint being used, or the `×3` multipliers changing. Every
  rule for those cases below is marked as a **proposal**.
- **Each mode gets its own best score and leaderboard.** This needs a small shared launcher change
  and one new row in `games`. Existing `soliter` scores become Klasični without any data change.
- **Spider is a series of stages** ("etape"). Each win starts a new deal, keeps the score and makes
  points worth more. With the proposed numbers (§2.3), 300,000+ takes about 8 good wins in a row, or
  about 6 with the top bonus. Only stage 1 and its 60 points per link come from the video.

---

## 1. What the video shows

Source: `aa soliter.mp4`, 27.0 s, 220×480, 30 fps, 811 frames. Every frame was extracted with the
ffmpeg bundled with Stremio; nothing was installed. I sampled the whole video once per second, play
every 0.2 s, and key events frame by frame or every second frame. Columns are K1–K10 from the
left. A time range means the change happened between those two frames.

### 1.1 Observed

| Time | Observation |
|---|---|
| 0.0–0.7 s | Home screen shows an all-time best of 379,564, "Continue Game" and "New Game". "New Game" is pressed. |
| 1.7–3.1 s | Score starts at **0**. The cards are dealt. |
| 3.1–7.0 s | **10 columns**: K1–K4 have 5 hidden + 1 open card, K5–K10 have 4 hidden + 1 open (**54 cards**). **5 stock packets.** All visible cards are spades. |
| throughout | HUD: Stage 1 `×1`, Time `×3`, Moves `×3`. **None of the multipliers changes** by the last readings (0:20, 10 moves). |
| 3–7 s | The clock stays at 0:00 until the first move. It jumps straight to 0:01 on that move (7.03 s). |
| 8.8–9.1, 9.5–9.7, 17.0–17.2, 19.5–19.7 s | Cards shake when they have no visible destination. **Moves and score do not change.** At 19.5 s, J-10 shakes while the Q above it stays still, so part of a run can be selected. |
| from 10.77 s | Open cards that are not part of the movable run at the bottom of their column are **dimmed**. |
| 10.77 s | A stock deal adds **1 open card to each of the 10 columns**. It counts as **1 move**, and 4 packets remain. |
| 7.03 and 19.97 s | Moving the last open card, or the whole open run, turns over the hidden card below it. |
| 18.1, 20.0, 24.5 s | Runs of 2, 3 and 3 cards move together, each as **1 move**. |
| 20.4–22.0 s | At 300, equal to the weekly best, there is **no** celebration. At 360 there is one mid-game. The target then changes to the monthly best (201,163). |
| throughout | Undo shows 2 and Hint shows 10. Neither is used. Undo is grey before the first move and stays active after the stock deal. |

### 1.2 Every score change

| # | Time | Move | Links: net change | Points | Total |
|---|---|---|---|---|---|
| 1 | 7.00–7.03 | 8: K9 → 9 on K10 (reveals a 6) | +1 | +60 | 60 |
| 2 | 10.73–10.77 | Stock deal: 9 K 2 J **7** 10 J 10 8 6. The 7 lands on the 8 in K5 | +1 | +60 | 120 |
| 3 | 14.43–14.47 | 7: from the 8 in K5 → 8 on K9 | −1 +1 = 0 | **0** | 120 |
| 4 | 15.30–15.50 | 10: K6 → J on K4 (the Q below was already open) | +1 | +60 | 180 |
| 5 | 16.10–16.30 | 10: K8 → J on K7 | +1 | +60 | 240 |
| 6 | 17.90–18.10 | J-10: K4 → Q on K6 | +1 | +60 | 300 |
| 7 | 19.90–19.97 | Q-J-10: K6 → K on K2 (reveals an A) | +1 | +60 | 360 |
| 8 | 22.03–22.23 | 6: K10 → 7 on K9 | +1 | +60 | 420 |
| 9 | 23.43–23.50 | 8: from the 9 in K10 → 9 on K1 | −1 +1 = 0 | **0** | 420 |
| 10 | 24.37–24.47 | 8-7-6: K9 → 9 on K10 | +1 | +60 | 480 |

Final check: K1 has 1 link (9-8), K2 has 3 (K-Q-J-10), K7 has 1 (J-10) and K10 has 3 (9-8-7-6).
That is **8 links × 60 = 480**.

What this tells us:

- **Revealing a card earns nothing.** Moves 1 and 7 reveal a card but earn the same +60 as moves
  that reveal nothing.
- **Run length does not matter.** Moving 1, 2 or 3 cards earns the same +60.
- **There is no per-move cost.** Moves 3 and 9 cost 0, and no observed move loses points.
- Points appear when the move starts, before the cards land. A "+60" label follows the card moves
  that score, but none appears after the deal.

### 1.3 Inferred, not proven

- **104 cards (8 sets of one suit):** based on 54 cards + 5 packets of 10. Only one packet is dealt.
- **The deal scores through its 8-7 link.** A flat +60 per deal, with no points for links it
  creates, would give the same total. One deal cannot separate the two. The link rule is simpler.
- **Links are counted from the current table.** "Award +60 for a net new link and never subtract
  points" gives the same result here. Only a move that breaks a link without making one can tell
  them apart, such as moving part of a run to an empty column.
- **Tapping moves cards automatically.** Cards travel straight to their destination and points
  appear at once, but no touches are visible, so dragging is not ruled out. In move 4, both K4
  and K7 were valid and K4 was used. That fits "leftmost first", but it is only one example.
- **Standard Spider moves:** the movable part is a descending run of one suit. It goes onto the
  next-higher card. The video shows no exception, and no move to an empty column.
- **Unfinished games may count towards records.** The weekly best of 300 is low enough to fit this.

### 1.4 Not settled by the video

1. What a completed K→A run does: how it is removed, any bonus, and whether its 12 links still count.
2. How `Stage`, `Time` and `Moves` affect the score, and when they change. `60 × 1 × 3 × 3` would
   be 540, so 60 is **not** the base value in a simple product. A product needs a base of 6⅔.
   `10 × stage × (time + moves)` gives 60, but so do other formulas. They may also affect only a
   later bonus.
3. What raises the stage, and whether a new stage means a new deal with the score carried over.
   With a constant 60 per link, one deal gives at most 8 × 12 × 60 = **5,760**. A best of 379,564
   therefore suggests growing multipliers, bonuses or several stages. The video does not say which.
4. Winning, losing and running out of moves.
5. Whether undo takes points back or still counts as a move, and what happens after 2 undos or 10 hints.
6. Whether the stock can be dealt with an empty column, and which cards can move into one.
7. Tap priority, what a hint shows, and whether pausing stops the clock.

---

## 2. Rules and scoring

### 2.1 Klasični: unchanged

It keeps today's rules: 7 columns, draw 1, unlimited recycles, alternating colours, only a king (or a
run starting with one) in an empty column, four foundations, "Završi" and unlimited undo. Scoring also stays the
same:

`max(0, 10 × foundation cards + 5 × revealed − 5 × undos − 10 × paid recycles)`, plus
`1000 + max(0, 1200 − seconds)` on a win.

A score of 1000 or more still always means a win, and the maximum is still 2825. `RUN_VERSION`
stays 1, so saved games still work.

### 2.2 Spider rules

| Rule | Basis |
|---|---|
| 104 cards of one suit (pik), columns of 6/6/6/6/5/5/5/5/5/5, 5 deals of 10 | layout observed, total inferred |
| Move a descending same-suit run, or its lower part, onto the next-higher card | observed; standard rule |
| Any movable run can go into an empty column | proposal (standard rule) |
| A newly exposed hidden card turns over as part of the same move | observed |
| A deal adds one open card to each column and counts as one move | observed |
| ~~A deal needs every column filled, except when fewer than 10 cards are on the table~~ **Changed 2026-12-18:** a deal is allowed whenever the stock has cards; new cards also land on empty columns | owner's request (TODO). The rule is more permissive, so old saves still replay and `SPIDER_RUN_VERSION` stays 2 |
| A complete open K→A run is removed automatically, including after a deal. Several can go at once, and newly exposed cards turn over | proposal (standard rule) |
| All 8 runs completed = the stage is won. The next stage is a new random deal, and the score carries over | stages approved (D1); not shown in the video |
| The series has no stage limit. It ends only when "Nova igra" is confirmed. Getting stuck does not end it automatically | proposal |
| Deals are random and may not be solvable, as in Klasični | proposal |

### 2.3 Spider scoring

Stages are approved (D1). **The numbers are proposed (D7).** Only 60 points per link in stage 1 comes
from the video.

```
n     = stage number (1, 2, 3, …)
links = links between open cards + 12 × completed runs      (0–96, this stage only)

stage points = 60 × n × links
win bonus    = n × floor(5 × (1320 − t) × (300 − m) / 108)  (only when the stage is won)
               t = whole seconds of active play, limited to 240–960
               m = moves in the list + undos, limited to 120–240
total        = min(10,000,000, all won stages + current stage points)
```

The win bonus is `n × 1000 × time × moves`, using whole numbers. Time is `(1320 − t) / 360` and moves
is `(300 − m) / 60`. Each falls in a straight line:

| Multiplier, reset each stage | ×3 | ×2 | ×1 |
|---|---|---|---|
| Time | up to 4:00 | 10:00 | from 16:00 |
| Moves (a deal counts as 1, a hint as 0) | up to 120 | 180 | from 240 |

| Stages won | Slowest (1 × 1) | Good (2 × 2 = 4) | Maximum (3 × 3 = 9) |
|---|---|---|---|
| 1 | 6,760 | 9,760 | 14,760 |
| 3 | 40,560 | 58,560 | 88,560 |
| 6 | 141,960 | 204,960 | **309,960** |
| 7 | 189,280 | 273,280 | 413,280 |
| 8 | 243,360 | **351,360** | 531,360 |
| 9 | **304,200** | 439,200 | 664,200 |

- These are totals after a win. Because unfinished stages add points too, a series can pass 300,000
  partway through a stage. The score stays at 10,000,000 once it gets there, which can't happen
  before stage 37. `sanitizeResult` rejects anything higher, so apply the limit before submitting.
- Points for the current stage come only from its table. Moving cards back and forth earns nothing
  extra. Undo restores the exact table points but counts as a move. Splitting a run into an empty
  column costs `60 × n` until it is joined again. Completed runs keep their 12 links.
- **Winning always beats not finishing the same stage** when the earlier points are the same. A win
  adds at least `6,760 × n`; an unfinished stage adds at most `5,700 × n` (95 links). This stops at
  the 10,000,000 limit, where totals can tie. A later unfinished stage can beat an earlier win, so
  **the score does not show how many stages were won**.
- **Example:** stage 1 won in 10:00 with 180 moves gives 5,760 + 4,000 = 9,760. Ten links in stage 2
  add 10 × 120 = 1,200, for a total of **10,960**.

**Undo and hints.** The video shows 2 and 10. The proposal is **2 undos and 10 hints per stage**.
Unused ones do not carry over. They have no direct point penalty, and the remaining number survives
a restart. A hint costs 1, or nothing if it finds no move. There are no ads or refills during a
stage. Undo cannot go back to the previous stage.

A won stage needs only its active time and move count to recalculate its points. The current stage
needs its seed, move list, undos and time. **No individual move needs a time.**

#### How the limits were chosen

The bots were temporary scripts using the proposed deal and move rules, with random deals and no
undo or hints.

| Bot | Wins | Moves per win: min / median / p90 |
|---|---|---|
| One step ahead, visible cards only, 600-move limit | 621 of 3000 | 165 / 446 / 570 |
| Up to 4 moves ahead, visible cards only, 400-move limit | 35 of 86 (41%) | 124 / 231 / 359 |
| Search that sees every card, width 40, up to 259 moves | 40 of 60 | 92 / 109 / 150 |
| Search that sees every card, width 150, up to 259 moves | 23 of 30 | 92 / 100 / 126 |

- 120 moves is close to the 4-move visible-cards bot's best win (124). At the pace in the video's
  opening, about 1.9 s per move, 120 moves take just under 4 minutes. Later moves may be slower.
- The samples are small, move figures include wins only, and bots are not people. A failed search
  does not prove a deal is unsolvable. **Do not use these win rates to predict player wins.**
- A series depends heavily on the win rate. If every stage had the same independent chance of a win,
  8 in a row would be about 43% at a 90% win rate and 17% at 80%.
- **Test the numbers with real games before release.** Changing them later would make old and new
  leaderboard scores incomparable.

---

## 3. Player flow

1. Home keeps **one Soliter card**. Its best-score line shows both modes, e.g.
   `Klasični 2425 · Spider 10960`, with `—` for a mode with no score.
2. `/soliter` opens **"Izaberi igru"** with two cards. Each shows the mode's best score and
   **"Nastavi"** if it has a saved game, otherwise **"Igraj"**:
   - **Klasični:** "7 kolona · slaži po boji od asa do kralja"
   - **Spider:** "10 kolona · jedna boja · složi 8 nizova od kralja do asa"
   - The last-used mode is highlighted, but the player still chooses.
3. During play, a **"Mod"** button returns to this screen. It **saves the game and never submits a
   score**. Each mode keeps its own unfinished game. For Spider, that is the whole series: "Nastavi"
   reopens its current stage, and the card also shows e.g. "Etapa 3". The launcher's back arrow still goes to Home.
4. Spider's HUD shows `Rekord · Bodovi · Vrijeme`, with the time multiplier beside the time, e.g.
   `3:42 ×3`. `Bodovi` is the series total. The middle of the table's top row has two short lines:
   `Etapa 1` and `Potezi 84 ×3`, so small screens don't need another HUD row. The multipliers show
   one decimal at most, rounded down; scoring uses the exact values. Help must say that they affect
   **only the bonus for winning the stage**, not points per card.
   Tools: `Poništi 2`, `Savjet 10`, `Nova`, `Mod`, `?`. On narrow screens, Nova and Mod show only
   an icon with an `aria-label`. Tapping the stock deals. Klasični also gets the Mod button.
5. Spider messages:
   - ~~Deal blocked: "Prvo popuni prazne kolone."~~ (removed 2026-12-18: dealing is never blocked
     while the stock has cards)
   - No hint found: "Nema korisnog poteza." or, if a deal is possible, "Podijeli nove karte." Neither
     uses up a hint.
   - No moves left: "Nema više poteza." with Poništi (if any remain) and Nova.
   - Passing the mode's best mid-game: a short "Novi rekord!" once per series, even after a restart. Equalling it, or having
     no earlier best, does not trigger it. This is only for the player's own best.
     **Weekly and monthly targets are left out.**
6. **After a stage win,** the card says e.g. "Etapa 1 završena!". It shows the stage's points, time
   and move multipliers, bonus and total, plus "Sljedeća etapa" and "Izlaz". The next stage is
   already saved, so leaving here and returning opens it. Its clock starts with the first move.
   There is no "Igraj ponovo" after a Spider win.
7. **Ending a series:** the Nova confirmation says "Niz se završava. Nova igra počinje od etape 1.",
   and shows the total. Signed-in players with the current stage already started also see "Rezultat
   se upisuje na rang-listu." The same confirmation appears at the start of stage 2 or later, even
   before the first move. If that stage has not started, its total was already submitted after the
   previous win, so the game does not submit it again.
8. **When scores are submitted:**

   | Event | Klasični (unchanged) | Spider |
   |---|---|---|
   | Win | submit, game ends | submit the **series total**; the series continues |
   | Confirmed "Nova igra" after the game/stage has started | submit | submit the total, including the unfinished stage |
   | Confirmed "Nova igra" before it starts | nothing | nothing |
   | Exit, close or change mode | nothing | nothing |

   When saved, a Spider win counts as one game in statistics, and so does an unfinished stage
   submitted by "Nova igra". The leaderboard uses only the best total. `durationMs` is the active
   time for the whole series, limited to 24 hours by the existing code.
9. Spider's help covers points per link in each stage, completed runs, the win bonus, what resets
   each stage, and how a series ends.

Only the gameplay follows the video. The purple table, candy card backs, crown cards, icons,
sounds and animations stay ours. Nothing is copied from the app in the video: not its name, green
felt, card art, trophy banner or menu. Dimmed cards use our own colour variables.

---

## 4. Code changes

### 4.1 Shared launcher change (separate task, merged first)

`onGameOver` can currently save only under the game's slug, and each game has one best score and
one leaderboard. The change adds optional modes, so other games work as before:

```ts
export interface GameMode { id: string; name: string }   // id = games.id
GameModule.modes?: readonly GameMode[];                   // the first id must equal slug
GameContext.bestScores: Readonly<Record<string, number>>; // bestScore stays
GameContext.onModeChange(id: string | null): void;        // null = mode selection
GameResult.mode?: string;                                // omitted = slug
```

| File | Change |
|---|---|
| `src/games/types.ts` | The types above |
| New `src/lib/gameModes.ts` + test | Pure helpers that take a game as input: its score ids, valid mode (`null` if unknown) and score name. They must not import the registry |
| `src/launcher/Play.tsx` | Load all bests with the existing `fetchPersonalBests`, but keep a ref **per score id**. Save under the validated mode. An unknown mode shows an error and is **never** saved as `soliter`. After a save, refresh that mode's best only. Point the trophy link at the active mode without remounting the game |
| `src/launcher/Leaderboard.tsx` | Tabs for games with modes, e.g. `/soliter/rang-lista?mod=soliter-spider`. A missing or invalid mode opens the first tab. Ignore late responses after switching tabs |
| `src/launcher/Home.tsx`, `Settings.tsx`, `styles.css` | Best score per mode on Home; names such as "Soliter – Spider" in statistics; tab styles |
| `CODEBASE.md` | Updated game contract |

`saveScore`, `fetchLeaderboard`, `fetchMyStats` and the database functions already accept or return
any game id. `registry.ts` does not change. **Soliter declares its modes only in the second task,**
so after the first merge no game offers modes yet.

### 4.2 Soliter (`src/games/soliter/`)

Keep the two sets of rules separate and share the rest. One combined `State` with mode checks
everywhere would put the working Klasični game at risk.

| File | Change |
|---|---|
| `logic/game.ts`, `logic/score.ts` | **Unchanged** Klasični rules |
| New `logic/spider/cards.ts` | Ids 0..103, so each copy has its own DOM element. Value = `id % 13`; suit is always pik. **Don't use Klasični's `suitOf`**, which breaks above 51 |
| New `logic/spider/game.ts` + test | `deal`, `applyMove`, completed-run removal, `legalMoves`, `bestMove`, `hint`, `hasAnyMove`, `isMove`, `isWon` |
| New `logic/spider/score.ts` + test | Stage points, win bonus, multipliers and the 10,000,000 limit, with all score values in one place |
| New `logic/spider/series.ts` + test | Pure series logic: calculate the total, finish a stage and prepare the next, and read/write the Spider save |
| `logic/run.ts` | Klasični keeps its current exports and exact format. Only generic replay and validation helpers are shared; Spider's series save stays in `series.ts` |
| `view/SoliterApp.ts` | Becomes a small wrapper that shows mode selection or one game, and reports mode changes |
| New `view/GameTable.ts` | Shared code **moved out of** today's `SoliterApp`: clock, saving, pointer input, card elements, rendering, dialogs, effects and submitting each result once. The mode decides what happens after a win: Klasični ends, Spider starts the next stage |
| New `view/modes.ts`, `view/klasicni.ts`, `view/spider.ts` | Interface for mode-specific rules, layout, HUD, tools, text, score, win behaviour, tap/drop targets and end animation, plus the two modes. "Završi" and recycling stay in Klasični; hints and completed runs stay in Spider |
| New `view/modeMenu.ts` | The "Izaberi igru" screen |
| `view/layout.ts` | Keep Klasični's layout and share the generic helpers (`Rect`, `inside`, `overlap`, `columnSteps`) |
| New `view/spiderLayout.ts` + test | Ten-column layout and touch detection |
| `view/cardView.ts` | Take value and suit instead of a 0..51 id |
| `view/sounds.ts`, `soliter.css`, `index.ts` | Completed-run sound, styles, and the two modes |
| `CODEBASE.md` | Architecture and rules for both modes |

`src/lib/icons.ts` needs new shared icons for Savjet and Mod. They go in the shared task (4.1).

**Spider state and moves**

```ts
interface SpiderState { stock: number[]; columns: Column[]; completed: number[][] }
type SpiderMove = { t: 'deal' } | { t: 'move'; from: number; count: number; to: number };
```

- `applyMove` never changes its input. It handles the move, any removed runs and any turned-over
  cards together, so undo reverses all of it.
- **Tap:** non-empty targets first, choosing the one that makes the longest run, then the leftmost.
  Next comes the leftmost empty column. Moving a whole column to an empty one is skipped when
  nothing is hidden below it. This matches move 4, but otherwise it is a proposal.
- **Hint:** does not change the game. It ignores pointless moves and picks in this order: completes
  a run; reveals a card or empties a column; adds a link; any other useful move. Ties go to the
  longer run, then the leftmost column. It highlights the cards and their target for about 1.5 s.
- **No moves left:** shown only when no useful column move and no legal deal remain. It may miss a
  lost game, but it must never report one that can still continue.

**Spider series and save**

```ts
interface SpiderRun {
  v: 1;
  won: { activeMs: number; moves: number }[];  // moves = moves in the list + undos
  seed: number; moves: SpiderMove[]; undos: number; hints: number; activeMs: number; // current stage
  bestAtStart: number; recordShown: boolean;   // for the whole series
}
```

- Stage = `won.length + 1`. The total is **calculated from `won` and the replayed current stage**,
  not saved as a separate number that could become wrong. `SpiderMove` does not change.
- A stage has **started** after its first move, or if an undo or hint was used. Save stage 1 once it
  has started. From stage 2, also save and restore a stage **with no moves**. Today's `parseRun`
  rejects such saves, so Spider needs its own check. Validate every number, the 2/10 limits and
  every move. A saved current stage must not already be won.
- **Win order:** block input → calculate the result → write **one** save with the won stage and the
  next seed → update the local best → call `onGameOver` once → animate. If the app closes after the
  save but before submission, the next submitted total still includes those points. This also
  covers a failed submission while the series continues. There is no separate retry queue. If local
  storage is unavailable, the series still continues until the app closes.
- **"Nova igra" order:** after confirmation, calculate the result if the stage has started → remove
  the old save → update the local best → submit once → start a new series. If that last submission
  fails, the player sees the existing error message, but the result is not retried (same as
  Klasični). If the previous win's submission failed and the new stage has not started, "Nova igra"
  does not retry it either. Making a move first sends the total again.
- Debug states never save, change the best or submit.

---

## 5. Data and release

| | Klasični | Spider |
|---|---|---|
| Score id | `soliter` (existing) | `soliter-spider` (new) |
| Best on the device | `soliter.best.<id\|gost>` (unchanged) | `soliter-spider.best.<id\|gost>` |
| Saved game | `soliter.run.<id\|gost>` (unchanged, v1) | `soliter-spider.run.<id\|gost>` (v1) |

- The last-used mode is stored in `soliter.mode.<id|gost>`. All local-storage access stays in
  `try/catch`.
- Existing Soliter scores, bests and saved games become Klasični **without conversion**. Spider
  starts empty. The two scales are too different to share a leaderboard.
- Statistics list each mode separately, and the total includes both. No win-rate statistic is planned.
- A Spider save holds the whole series. It stays **only on that device**, so clearing site data loses
  the unfinished series. Totals already saved on the server remain on the leaderboard.
- Guests and offline play work as now: local best and saved game, but no server score. Failed
  submissions have no separate retry (§4.2 covers later results in the same series).

**Migration:** the latest file in the local and last-fetched remote branches is `0023`, so the
next number is **currently** `0024`. Fetch and check again before creating the file, and make sure
no other session is preparing a migration. **There is now a `block-escape-plan` worktree. If it is
for a new game, it may need the same number, so ask the user before reserving one:**

```sql
insert into public.games (id, name) values ('soliter-spider', 'Soliter – Spider')
on conflict (id) do update set name = excluded.name;
```

- It only adds or renames that one row. It needs no new table, access rule or function. It does not
  touch existing scores and must not include or run `0023`.
- Apply it only to **Anesove-igrice** (`cwbesdsxajmkbqtwkiyn`), with the user's approval and
  **before any signed-in Spider test, including on the Vercel preview, and before pushing `main`**.
  Otherwise the database rejects every Spider score.
- Old app versions still work. Until updated, their statistics may show `soliter-spider` as the name.
- If the app is rolled back, leave the row in place. Deleting it would also delete its scores.

---

## 6. Ten columns on mobile

The video confirms ten. Proposed sizes are 6 px side padding and 2 px gaps on phones:
`card width = floor((width − 12 − 9 × 2) / 10)`.

| Screen width | Card width | Card height (×1.42) |
|---|---|---|
| 320 px | 29 px | 41 px |
| 375 px | 34 px | 48 px |
| 390 px | 36 px | 51 px |

- **Cards:** the value is large, about 0.5 × card width. A small suit symbol goes in the corner only
  when it fits beside "10". With one suit, the value matters more. Klasični cards don't change.
- **Top row:** completed runs overlap on the left, `Etapa` and `Potezi` (two lines) sit in the middle, and up to 5 stock
  packets overlap on the right. Tapping anywhere on the stock deals.
- **Long columns:** squeeze the hidden cards first, then dimmed cards, then the movable run. Don't
  use scrolling, because it would clash with dragging. At 320×400, there are 296 px for card
  spacing. Five hidden cards use 10 px, leaving about **15 px per open card for 20 open cards**.
  That fits a 14.5 px label. 24 cards get about 12 px each, so labels start to be covered. Even
  longer columns must still fit and work, but their labels can overlap.
- **Touch:** columns are narrower than the usual 44 px target. The gaps therefore belong to the
  nearest column, a drop can use the whole column, and tapping can replace dragging. If part of a
  card is covered, the topmost card under the finger is selected. Buttons stay at least 44 px.
- **Performance:** there are 104 cards in the DOM. Create them once, reuse them between stages and remove them when
  the mode changes. On a real phone, check the deal and 13-card run animations. If they stutter,
  simplify Spider's shadows and 3D flip first.
- Test 320×568, 375×812, 390×844, landscape, tablet and desktop. On wide screens, limit the card
  size and centre the table.

---

## 7. Work order and checks

The new workflow is committed on `development` (`4d9c6fe`, 0.23.2): one `igra/*` branch and worktree
per task, and **no version or changelog edits on those branches**. Version steps happen during the
squash merge. Reread `CLAUDE.md` and start from the latest `development`. Leave the three untracked
mockups alone.

1. **Settle D2–D8** (§8; D1 is done). Copy the approved plan to `docs/plan-soliter-modovi.md` on the Soliter branch.
2. **Shared task** on `igra/zajednicko-modovi-igara`: §4.1.
   *Done when:* existing games behave as before, tests cover the mode helpers, and a temporary
   two-mode game (not committed) confirms saving, bests, tabs and statistics. Squash-merge it
   **only when the user asks**, as its own commit and version step (patch if players see no
   change). No `novosti.ts` entry is needed.
3. **Soliter task** on `igra/soliter-modovi`, started from the updated `development`:
   1. Split up `SoliterApp` **without changing Klasični**. All existing Soliter tests must pass
      before any Spider code is added.
   2. Add Spider's rules, scoring, stage series, saves and tests.
   3. Add its layout, mode selection, touch controls, HUD, hints, help and end screen.
   4. Polish both themes, reduced motion, sound and vibration. Update
      `src/games/soliter/CODEBASE.md` and add a note at the top of `docs/plan-soliter.md` that
      links to the new plan.
   5. Prepare the migration after checking its number (done: `0024_soliter_spider.sql`).
   6. Have real players test several complete stages **as guests**, so no scores are submitted. Note
      each time, move count and win or loss. Confirm the D7 numbers with the user before release.
4. **Merge, only when the user asks.** In the task branch, run `git merge development`, the tests
   and the build. Then squash-merge into `development`, and run the tests and build again. The
   squash commit includes a **minor** version step, `package.json`, `package-lock.json`,
   `CHANGELOG.md`, "Trenutna verzija" in `README.md`, and a `novosti.ts` entry, e.g. "Soliter:
   novi mod Spider, s posebnom rang-listom." Choose the exact version numbers when merging.
5. **Release, only when the user asks:** get approval → apply the migration → test a signed-in
   game → fast-forward and push `main` → check production.

**Automated tests**

- **Video replay:** use a fixed starting state with the visible cards from the video and filler
  hidden cards. All 10 moves must give `60, 120, 120, 180, 240, 300, 360, 420, 420, 480`.
- **Deal:** repeatable with a seed; 104 unique ids and 8 of each value; 6×4 + 5×6 columns; 50
  stock cards; an unchanged Klasični deal for the same seed.
- **Moves:** whole and partial runs; illegal moves; empty columns; turning cards over; blocked
  deals; and the fewer-than-10-cards exception.
- **Completed runs:** after a move and after a deal, several at once, and the last card in a
  column. Check the revealed card, undo and the win.
- **Random legal play on many seeds:** no card is lost or duplicated, inputs stay unchanged, and
  every score matches a fresh link count.
- **Scores:** rearranged links, splits and completed runs in stages 1 and 2; both multipliers on
  and just beyond their limits; whole-number rounding; every total in the §2.3 table; the 10,960
  example; and the 10,000,000 limit.
- **Series:** the stage number and points carry over; undo, hints, time and moves reset; undo cannot
  return to the previous stage; `recordShown` stays set; and, below the 10,000,000 limit, a win
  beats an unfinished stage when earlier points are the same.
- **Undo, hints and no moves left:** limits, saving and restoring, move count, legal hints, no
  charge without a hint, and no false "no moves left".
- **Saves:** both modes round-trip, including a Spider stage 2 with no moves; an unstarted stage 1,
  an already-won current stage and invalid `won` data are rejected; a real v1 Klasični save loads; saves that are invalid, for the
  wrong mode or over the limits are rejected; the modes can't overwrite each other.
- **Spider layout:** sizes from §6, 5 + 20 readable cards at 320×400, extreme columns still fit,
  and touches and drops in the gaps work.
- **Launcher helpers:** games without modes use their slug, valid modes work, and unknown modes are
  rejected. The current tests don't use a DOM, so check the React screens in the browser.

**Browser and phone checks**

- Run `npm test` and `npm run build`. Use `dev-guest` with the screen sizes from §6, both themes and
  reduced motion. Check for console errors.
- Switch modes mid-game, reload, then continue both games. Check tapping, dragging, cancelled
  drags, resizing, long columns and completing a run during a deal.
- Use test-only states for a win, no moves and completed runs. They must never save or submit.
- In a local-only test page outside the repository, use a fake `onGameOver` to record results from
  real play. Check each row in the §3 submission table, including several wins in one series. Every
  submitted event must send **one** result with the correct mode, total and time (for Spider, the
  whole series). Test a failed submission followed by another win.
- Close the app during the win animation and at "Sljedeća etapa". Reopening must show the next stage
  with the correct total, and must not award the win twice. Check rapid repeated taps too.
- Test on a real Android phone and iPhone. After the migration, play a signed-in Spider series with at least one stage win,
  **with the user's approval because players can't delete scores in the app**. Check its database
  rows, best, statistics and leaderboard, and make sure the Klasični leaderboard did not change.

---

## 7a. Addendum: Spider 2 boje (2026-12-18)

Built as a fourth mode, `soliter-spider-2` („Spider 2 boje“, row in `0046_soliter_novi_modovi.sql`),
from the TODO item. D2 said one suit for now; this adds two suits with its own leaderboard.

- 104 cards: 4 sets of spades and 4 of hearts. The shuffle is the same as 1 suit for the same seed;
  a card's suit follows from its set (odd sets are hearts).
- Any card (or same-suit run) may go on the next-higher card of either suit, or into an empty column.
  Only a **same-suit** descending run moves together; other open cards are dimmed. Only a same-suit
  K→A run is completed and removed.
- **Links:** only a card on the next-higher card **of the same suit** counts (this was already the
  definition in §1). A heart on a spade earns nothing until it is moved onto a heart. So the 96-link
  maximum, the win bonus and „a win beats the same stage unfinished“ all stay as in §2.3.
- Tap: a same-suit target first (it makes a link), then the longest run, then leftmost, empty last.
  Hints and „no moves left“ use the same rules as 1 suit (a link only counts in the same suit).
- Scoring numbers, undos (2), hints (5 at the start, then +2, +3, +4 and +5 per won stage; changed 2026-12-19, was +1) and stages are the same as 1 suit. The
  leaderboard is separate, so the scales don't need to match. 2-suit stages take more moves, so the
  time/move multipliers will usually be lower; check with real games.

| Decision | Choice (built) |
|---|---|
| Mode id and name | `soliter-spider-2`, „Spider 2 boje“ (stats: „Soliter – Spider 2 boje“) |
| Suits | spades and hearts (black and red, easy to tell apart) |
| Links | same suit only |
| Numbers | same as 1 suit (D7), separate leaderboard |
| Undo / hints | same as 1 suit |

## 8. Decisions for the user

| # | Decision | Recommendation |
|---|---|---|
| **D1** | How can Spider reach 300,000+? | **Decided 2026-12-02: use stages, and carry the score over after each win.** |
| **D2** | How many suits? | **One suit**, as in the video. Don't add 2 or 4 suits now; their scores would need separate leaderboards. |
| **D3** | What do undo 2 and hint 10 mean? | **2 undos and 10 hints per stage**, with no carry-over, direct point penalty or refills during the stage. Undo still counts as a move. Klasični keeps unlimited undo at −5 each. |
| **D4** | Can you deal with an empty column? | ~~**No**, as in standard Spider, except with fewer than 10 cards on the table.~~ **Changed by the owner 2026-12-18: yes**, new cards also land on empty columns. |
| **D5** | Separate leaderboards? | **Yes, under one Soliter card**, with Klasični and Spider tabs. Existing scores stay in Klasični. |
| **D6** | What happens after confirming "Nova igra"? | **End the series and start again from stage 1.** If the current stage has started, submit the total including its points. Getting stuck does not end the series automatically. |
| **D7** | Which stage scoring numbers? | **Use §2.3**: 60 × stage per link, 1,000 × stage × time × moves per win, time limits 4:00–16:00 and move limits 120–240. Test with real games before release. |
| **D8** | When should a Spider total be submitted? | **After every stage win**, and when D6 applies. Each saved result counts as one game in statistics. |
