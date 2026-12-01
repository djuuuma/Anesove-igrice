# Game: Soliter (`src/games/soliter/`)

Klondike, draw 1, unlimited recycles, random (not always solvable) deals. Plan and decisions:
`docs/plan-soliter.md`. DB: only `0021_soliter.sql` (row in `games`, needed by the
scores FK), applied 2026-11-30 before the release.

- `logic/` (pure, tested): `cards.ts` (card = 0..51, suit = floor(c/13): heart, spade, diamond,
  club; even = red), `game.ts` (immutable `State`, top of a pile = last item; `applyMove` → null if
  illegal; `bestMove` = tap; `hasAnyMove` is conservative; `autoFinishMoves` once no column card is
  face down), `score.ts`, `run.ts`.
- Score is computed from the state, never accumulated: 10/foundation card + 5/revealed card −
  5/undo − 10/recycle (free when nothing is face down), floored at 0; win adds 1000 +
  max(0, 1200 − seconds). **Invariant: score ≥ 1000 ⇔ win** (best loss = 615).
- Saved run = seed + move list + undo count, rebuilt by `replay` (undo = replay without the last
  move). Bump `RUN_VERSION` if the deal, move rules or format change. Keys
  `soliter.best.<id|gost>`, `soliter.run.<id|gost>`. Clock: first move → end, visible time only.
- `view/SoliterApp.ts` — DOM cards moved with `transform`. `state` is always the truth; `shown`
  lags only during the win animation. `finishRound` clears the run and calls `onGameOver` once,
  before any animation; called on a win and on a confirmed new game, never on exit.
- `view/layout.ts` (pure, tested): positions, column squeezing and `hitTest` (input uses geometry,
  not DOM targets). The readable-label test depends on the corner size in `soliter.css`.
- Dev only: `__soliter.debugLoad(state)` (all 52 cards required); never saved or reported.
