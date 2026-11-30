# CODEBASE.md — project map for agents

Read this first. It replaces exploring the repo from scratch. Rules for commits/branches are in
`CLAUDE.md` (mandatory). Last synced with code at **v0.10.0** (2026-11-28) — if `package.json`
is much newer, verify details before relying on them, and update this file when you change
architecture.

## What it is

**Anesove igrice** — a mobile-first PWA launcher of small games for family/friends.
Vite 8 + React 19 + TypeScript 7 + react-router 7, Supabase (auth + Postgres + RLS), hosted on
Vercel. Font: Baloo 2 (bundled via `@fontsource-variable`, works offline). Default theme dark.

- **All user-facing text is Bosnian** (latinica). Code comments are Bosnian too. Keep that.
- Visual style "šareni bombončići": candy colors, rounded blocks, soft animations.
- Games must be original (own name/art), even if in a known genre.

## Commands

```
npm run dev      # vite --host (port 5173); .claude/launch.json has "dev" and "dev-alt" (5174)
npm test         # vitest run — tests are src/**/*.test.ts (pure logic only, no DOM)
npm run build    # tsc -b && vite build
```

`npm install` sets `core.hooksPath=.githooks` → pre-commit runs `scripts/check-version.mjs`
(version +1 step, lockfile in sync, CHANGELOG entry, no direct commits on `main`).

## Layout

```
index.html                  data-theme="dark", theme-color meta, apple icons
vite.config.ts              PWA manifest (autoUpdate, offline font cache), __APP_VERSION__ define, vitest config
vercel.json                 SPA rewrite to index.html; sw.js no-cache; /assets immutable
supabase/migrations/0001_init.sql   whole DB schema (run manually in SQL editor)
scripts/check-version.mjs   pre-commit rules
scripts/build_slagalica_words.py  Slagalica dictionary builder (see Šestoboj → Slagalica)
scripts/data/               slagalica-rijeci.txt (+ weights, report, blocklist); PDF/JSON/hunspell sources gitignored
supabase/seed/              slagalica_words.csv / _1..12.sql (generated, load after 0007)
public/                     icon.svg, icon-192/512.png, apple-touch-icon.png
src/
  main.tsx                  routes + AuthProvider + applyTheme + registerSW
  env.d.ts / lib/env.d.ts   __APP_VERSION__, VITE_* env types
  auth/                     AuthProvider.tsx, context.ts (AuthState), useAuth.ts, errors.ts (→ Bosnian msgs)
  lib/
    supabase.ts             client or null (guest mode if env missing/invalid); authEmailDomain
    username.ts             validation + usernameToEmail (username → `<lower>@anesove-igrice.local`)
    scores.ts               fetchPersonalBests / fetchPersonalBest / fetchLeaderboard (rpc) / saveScore; 6 s timeout
    scoreUtils.ts           sanitizeResult (limits must match SQL checks), isNewRecord, save error msgs
    icons.ts                shared SVG icon set: `iconSvg(name)` (currentColor, 1em); use instead of emojis
    async.ts                withTimeout
    rng.ts                  seeded `Rng` (mulberry32) shared by games; never change the algorithm (saved runs)
    theme.ts                pref 'dark'|'light'|'auto' (localStorage `igrice.theme`, default dark); `initTheme()` sets <html data-theme> and follows the OS when auto
    sound.ts                localStorage `igrice.sound` ('off' = muted; default on)
    vibration.ts            localStorage `igrice.vibration` ('off' = no vibration; default on)
    pwa.ts                  install prompt (`beforeinstallprompt` captured in main.tsx), `checkForUpdate()` via SW registration
  launcher/                 React screens + styles.css (CSS tokens on :root / :root[data-theme='dark']);
                            Icon.tsx = React wrapper for `iconSvg`;
                            novosti.ts = short player-facing news („Šta je novo“ in Settings), hand-written,
                            NOT generated from CHANGELOG.md: add an entry on top with every version
                            that changes something players notice (skip technical-only versions)
  games/
    types.ts                GameModule / GameContext / GameResult contract
    registry.ts             `games` array + findGame(slug)
    eksplozija-blokova/     block puzzle (slug `slozi`)
    sestoboj/               live 1v1 duel of mini-games (slug `sestoboj`)
    soliter/                Klondike solitaire (slug `soliter`)
```

## Routes (`src/main.tsx`)

| Path | Screen | Auth |
|------|--------|------|
| `/prijava` | `Login.tsx` — hero (CSS dice + rainbow wordmark) above a bottom „sheet“ with tabs Prijava / Novi nalog, username+password (icons, show-password toggle) | public |
| `/postavke` | `Settings.tsx` — account (username, change password; signed in only), theme incl. auto, sound, vibration, stats from `personal_bests` (signed in only), version + „Šta je novo“ (player news) + update check + install, author credits | public |
| `/` | `Home.tsx` — `UserBar` + greeting + floating candy bubbles + game cards (logo popping out top-left, name, description, personal best, „Igraj ▶“; whole card is a link overlay, rang-lista link on top) | RequireAuth |
| `/:slug` | `Play.tsx` — mounts the game | RequireAuth |
| `/:slug/rang-lista` | `Leaderboard.tsx` — top 50 | RequireAuth |

`RequireAuth`: `loading` → spinner text, `signedOut` → redirect `/prijava`; `unconfigured`
(no Supabase env) lets the user in as **guest** (nothing saved).

## Game plug-in contract (`src/games/types.ts`)

```ts
GameModule { slug, name, description, accent /*CSS bg, dark enough for white text*/, logo /*url*/,
             mount(container, ctx: GameContext): () => void /*cleanup*/ }
GameContext { bestScore: number|null, playerId: string|null /*null = guest*/, soundOn: boolean, vibrationOn: boolean,
              onGameOver(r: {score, durationMs}), onExit() }
```

`Play.tsx` flow: load personal best → `game.mount()` once per slug (refs avoid remounts) →
on `onGameOver` saves score in background (guest: skip); success is silent, failure shows a
`Toast`. Games are framework-agnostic (plain DOM/canvas); React renders nothing inside the container.

**Adding a game:** folder `src/games/<name>/` with `index.ts` exporting a `GameModule`, add it to
`registry.ts`, add a row to the README games table, and the DB needs
`insert into public.games (id, name) values ('<slug>', '<Name>');` (scores FK to `games.id`;
slug must match `^[a-z0-9-]{1,40}$`). Version bump = minor.

## Supabase / DB (`supabase/migrations/0001_init.sql`)

- Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, optional `VITE_AUTH_EMAIL_DOMAIN`
  (in `.env.local`, never commit; never use service_role). "Confirm email" must be OFF.
- Tables: `profiles(id→auth.users, username)` (unique on lower(username), regex
  `^[A-Za-z0-9_]{3,20}$`), `games(id text, name)`, `scores(user_id default auth.uid(), game_id,
  score 0..10M, duration_ms 0..24h, created_at)`.
- Trigger `handle_new_user` creates profile from `raw_user_meta_data.username`; rejects if
  username ≠ email local part. Trigger `scores_before_insert` forces user_id/created_at and
  rate-limits **10 scores/min/user** (`rate_limited` error).
- RLS: scores select/insert own only; no update/delete. Column-level insert grant
  (game_id, score, duration_ms).
- View `personal_bests` (security_invoker): user_id, game_id, best_score, games_played, last_played_at.
- RPC `get_leaderboard(p_game_id, p_limit=50)` security definer, best per user, max 100,
  authenticated only.
- Any schema change → new migration file `0002_...sql`; keep `scoreUtils.ts` limits in sync.
- Users change their own password in Settings (`changePassword` in AuthProvider re-checks the old
  password first). Reset of a forgotten password is still manual SQL (see README). Note: DB row for `slozi` still has name 'Složi!'.

## Game: Eksplozija Blokova (`src/games/eksplozija-blokova/`)

Original Block-Blast-genre puzzle. **Slug stays `slozi`** (URL, DB scores, localStorage keys
depend on it) even though it was renamed from "Složi!"; class names use `slozi-` prefix.

- `index.ts` — GameModule; mounts `SloziApp`.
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
  - HUD: Rekord, score, combo, "↻ Nova igra" button (confirm; current score is recorded as finished).
  - Pointer drag from tray to board with target preview & to-be-cleared highlight; pops,
    particles, float texts, screen shake, vibration (`navigator.vibrate`), reduced-motion aware.
  - Intro „Veliki prasak“ on mount (`startIntro`, ~2.1 s): DOM `.slozi-fx` layer (logo img,
    ring, sparks via WAAPI) + canvas cells popping radially from the centre in `drawBoard`;
    HUD via `.slozi-intro` CSS class; tray uses `trayAnimT0`. Tap skips; off with reduced motion.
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
- `view/RecordParty.ts` — canvas fireworks + confetti rain behind the card; winds down and stops its
  loop after ~20 s, a tap wakes it. Destroyed in `clearOverTimers`.
- `view/draw.ts` — `CANDY` colors, `canvasTheme()` (reads theme), `drawCandy`, `roundRect`, `shade`.
- `view/sounds.ts` — `SloziSound`, Web Audio synthesized (no audio files); combo pitch climbs a
  pentatonic scale; `unlock()` on first gesture.
- `slozi.css` — game CSS tokens `--s-*`, light defaults + `:root[data-theme='dark'] .slozi` overrides.

## Game: Šestoboj (`src/games/sestoboj/`)

Live 1v1 duel (two phones, Supabase Realtime) through six mini-games in order: rijec, broj,
sifra, parovi, kviz, asocijacije. **All display names live in `names.ts`** (game name, tagline,
mini-game names) — never hard-code them elsewhere. All six are built; a new duel has 11 rounds,
`_duel_stages()` = rijec×2, broj×2, sifra×2, parovi×2, kviz×1, asocijacije×2 (0019, applied
2026-11-30). Requires sign-in.

- DB `supabase/migrations/0002_duels.sql` + `0003_duel_ready_fix.sql` +
  `0004_duel_host_generate.sql` + `0005_duel_play_90s.sql` + `0006_duel_broj_10_points.sql` +
  `0007_slagalica.sql` (run manually, in order; 0007 and 0008 are applied to the Anesove-igrice project; 0009 is applied at release). Phases: `ready` → (`generate` →
  `play` → `reveal`) per round. After join the duel waits in `ready` until both call
  `duel_ready(id)`. Each round has a **host** (`_duel_host` / TS `hostSide`: even stage = p1,
  odd = p2); round starts in `generate` (no numbers, `deadline` = auto-generate after 30 s)
  until the host calls `duel_generate(id)`; then `play_from` = now+`_duel_spin_seconds()` (3 s; 5 s since `0011_duel_spin_5s.sql`, applied to the Anesove-igrice project — clients spin numbers)
  and `deadline` = play_from+90 s (0005). Ties (same distance) → only the host scores; `stage_result.host`.
  Leaving in `ready` cancels (no winner). Every state
  transition must be a **single UPDATE** (Realtime sends each one; intermediate rows confuse
  clients). Client orders messages by `updated_at` (`isNewerOrSame`). The DB is the referee:
  `duels` (one row per match: code, status waiting/playing/finished/cancelled, p1/p2 + names,
  `stages[]`, `stage`, `phase` ready/generate/play/reveal, `play_from`, public `stage_data`, `stage_result`, `deadline`,
  submitted flags, scores, winner, forfeit_by) — RLS select for the two players only, in the
  `supabase_realtime` publication. `duel_answers` is not client-readable (answers hidden until
  the round resolves). All writes via RPC (security definer): `duel_create`, `duel_join(code)`,
  `duel_sync(id)` (advances when deadline passed, idempotent, row-locked), `duel_submit(id,
  stage, answer)`, `duel_leave(id)` (cancel waiting / forfeit), `duel_my_active()`. Each returns
  `{duel, now}`; client derives clock offset from `now`. Private helpers `_duel_*`, `_broj_eval`.
  Play 90 s, reveal 10 s (rijec with a computer bonus 14 s, `_rijec_reveal_seconds`, 0022, applied 2026-11-30;
  the client derives the length from `updatedAt` → `deadline`, `revealMs`), 2 s grace for late submits. Broj scoring (0006): round winner = closer to target (tie → host) gets 10, other 0.
- `logic/broj.ts` — tokens ↔ RPN, rules (each number once, exact integer division), `solve()`
  (shown as "Računar" in reveal). **`_broj_eval` in SQL must match `evalRpn`.** Answer = `{rpn}`
  with number indices 0..5 and op strings.
- `logic/duel.ts` — `Duel` type + `parseDuel` (snake_case row → camelCase), room codes.
- `net/api.ts` — `DuelApi` (RPC wrappers, `watch()` = postgres_changes on the row + presence),
  `duelErrorMessage`.
- `view/SestobojApp.ts` — DOM screens: lobby → waiting (code, share) → round → reveal → final.
  Dev console: `__sestoboj.debugDuel(raw, side)` (forced, sets the viewer) and
  `__sestoboj.debugMessage(raw)` (unforced — same path as a Realtime message; use it to test
  message ordering, duplicate skipping and transition animations). Resumes active duel on mount, polls `duel_sync` every 5 s as Realtime fallback, auto-submits
  at deadline. On finish calls `onGameOver({score: my points})` once per duel (localStorage key).
  Root `.sb` sits in `.sb-wrap` next to an overlay `.sb-fx` (re-renders replace only root's
  innerHTML), used for transitions seen live in `applyDuel`: `playIntro` (curtain „Igra N od M“
  + rule from `MINI_GAME_INTRO` in `names.ts`, on ready→generate / next game; next round of the
  same game gets the short `playHostSwap` banner instead) and `flyPoints`
  (gold „+N“ flies to `[data-score]`, `scoreShow` holds the old score meanwhile; rijec flies
  base = word length first, then the winner's longer-word bonus, then the computer bonus; labels from
  `rijecBonuses`, up to ~11.5 s in total). Rijec spin is a
  slot machine: `slotStops` (spin start = `updatedAt`, end = `playFrom`, so it adapts to the SQL
  spin length) + `renderSlotLetters` + `data-stop` (server time) in `startSpin`; broj spin does the
  same in `renderBrojPlay` (target stops last). Scoreboard = player halves in p1/p2 colours +
  ring timer (`[data-clock]`, arc `pathLength=100`, set in `updateTimer`).
- **Colors: `colorway.css`** holds every `--sb-*` color (accent, good/hurry/gold, tiles 1–3 with
  -edge/-ink, keys, players p1/p2, confetti). New mini-games use only these tokens; no hex in
  `sestoboj.css` or new CSS. Imported in `index.ts` before `sestoboj.css`.
- **Slagalica (`rijec`)** — longest word from 12 tiles. Plan/status: `docs/plan-slagalica.md`.
  DB: 0007 (dictionary, letters, computer, scoring) and 0008 (`slagalica_check(word)` RPC for the
  live "✓ word exists" hint, authenticated only) are applied. **0009_slagalica_on.sql** (sets
  `_duel_stages()` to `{rijec,rijec,broj,broj}`) must be applied only AFTER the UI is released to
  main, because older clients cannot render `rijec`.
  - UI in `SestobojApp.ts`: `renderRijecPlay` (12 tiles, vowels use tile-2 colours, tap/unpick,
    🔀 ⌫ C, keyboard typing via `onDocKey`, live check `scheduleCheck` → `api.checkWord`, cached in
    `wordCheck`), `renderRijecReveal` (point breakdown via `scoreRijec`, computer word, host-tie
    note). `PLAY_MS` per type (rijec 60 s). Dev only: `__sestoboj.debugDuel(row, 'p1'|'p2')` and
    `__sestoboj.debugWords({word: bool})` render any state without the network (use the `dev-guest` launch config).
  - Tiles: 30-letter alphabet, `dž`/`lj`/`nj` = one tile; word length = number of tiles.
  - Dictionary `public.slagalica_words(word, computer, len, mask, counts)`, RLS on, no client
    access; a trigger fills len/mask/counts. Players may use any row (base forms plus inflected
    forms from hunspell); the computer uses only `computer = true` rows (hunspell-confirmed base forms).
    Rebuild: `python -I scripts/build_slagalica_words.py` → txt (`*` = computer), CSV/SQL seed.
  - Letters: `_slagalica_letters()` (4–6 vowels, frequency weights, max 2 of the same tile, rare tiles at most 1,
    reroll until best ≥ 7). Answer = `{idx: [tile indices]}`; `_slagalica_word` builds the word.
    The computer (`_slagalica_computer`) gives the longest word in 45 % of rounds, 1 shorter in 35 %, 2 shorter in 20 % (min 5).
  - Scoring: letters + 6 for the longer word (tie → host) + 3/6 if winner = / > computer; the loser
    gets their own letters. Play 60 s. `logic/slagalica.ts` mirrors all of this (`scoreRijec`,
    `computerTargetLen`, `drawLetters`) — **keep the SQL and the TS in sync**.
- **Parovi (`parovi`)** — turn-based: match 8 left terms (fixed order) to shuffled right terms.
  Plan/status: `docs/plan-parovi.md`. Content: `scripts/data/parovi.json` (40 sets) →
  `node scripts/build_parovi.mjs` → `supabase/seed/parovi_sets.sql` + `docs/parovi-pregled.md`.
  `logic/parovi.ts` (`applyPick`, `roundPoints`, `shuffleRound`) mirrors SQL. DB `0010_parovi.sql`
  (applied with the 40-set seed; `_duel_stages()` unchanged): `parovi_sets` and `duel_secrets` (hidden key, RLS no
  policies); moves via RPC `duel_parovi_pick(id, stage, move, right)` — each move one UPDATE, points
  added immediately; in `play` the `deadline` is the current move's deadline (12 s), `_duel_tick`
  → `_parovi_timeout` (counts as a miss, catches up several). Host misses → opponent tries the same
  term at once; next term starts with host again. Stage data: `{pitanje,left,right,cur,turn,steal,
  move,links,misses}`; result `{key, p1/p2 points}`. `duel_submit` rejects parovi.
  UI in `SestobojApp.ts`: `renderParoviPlay` / `renderParoviReveal` / `renderIdleParovi`, tap →
  `pickPair` (`paroviPending` blocks double taps), `paroviMoves(cur, d)` (called before render)
  picks the hit/miss animation and the per-move „+2“ flights (`flyPair` → `flyOne` with a source
  element, `fast`); `drawParoviLines` draws SVG lines between linked pairs (on render and resize),
  plus a red `snap` line for the last miss. Entrance during the spin: question typed via
  `[data-type]` in the spin interval, `.drop`/`.flip` with `--d` delays relative to spin start
  (`updatedAt`), so re-renders don't restart it. Reveal = same board with the right column in key
  order; `playParoviSort` (live only, `parSortKey`) slides right terms from their play rows, draws
  lines (dashed `none` for unmatched), then tallies round points into `[data-tally]` (`parTally`,
  `flyTally`) — the main score is not re-animated (already flown per move). In the duel since
  `0012_parovi_on.sql` (applied 2026-11-28, after the 0.14.1 release).
- **Asocijacije (`asocijacije`)** — turn-based: 4 columns × 4 fields + final answer. Plan/status:
  `docs/plan-asocijacije.md`. Content: `scripts/data/asocijacije.json` (40 sets, accepted forms in
  `prihvata`) → `node scripts/build_asocijacije.mjs` → `supabase/seed/asocijacije_sets.sql` +
  `docs/asocijacije-pregled.md`. `logic/asocijacije.ts` mirrors SQL: `normalizeAnswer`/`matchesAnswer`
  (no diacritics needed, stem of 5+ letter answers + up to 3 letters), `applyOpen`/`applyGuess`/
  `applyPass`/`applyTimeout`, scoring (column 2 + closed fields, final 5 + unsolved columns).
  Turn: open one field, then guess (hit → keep guessing, 20 s; miss/„Dalje“ → opponent, 30 s); when all
  fields are open each player has 2 more turns. DB `0013_asocijacije.sql` (applied with the 40-set seed, 2026-11-28):
  `asocijacije_sets`, secret board in `duel_secrets`, RPC `duel_asoc_open/guess/pass(id, stage, move, …)`,
  `_asoc_timeout` in `_duel_tick` (opens a random field if the player did not). PGlite test:
  `scripts/sql-tests/asocijacije.mjs` (also compares `_asoc_match` with the TS). UI in `SestobojApp.ts`:
  `renderAsocBoard` (2×2 quadrants, final in the middle), `renderAsocPlay`/`renderAsocReveal`,
  `asocMoves` (flip / hit / miss fx + „+N“ via `flyAsoc`), `asocAct`, typed answer kept across
  re-renders (`asocText`, focus restored in `render`). Dev: `__sestoboj.debugAsocSim({set, follow})`
  (`view/asocSim.ts`, a fake server using the TS logic; messages go through the non-forced path).
  Enters the duel only via `0014_asocijacije_on.sql` after release.
- **Ko ne zna, ne zna (`kviz`)** — 10 questions × 4 answers, both answer at once; first correct
  +6, slower correct 0, wrong −3, „Ne znam“/none 0; speed = server ms from `q_from` (tie → host).
  Plan/status: `docs/plan-kviz.md`. Content `scripts/data/kviz.json` (315, tezina 1–3; 4/4/2 per
  duel) → `node scripts/build_kviz.mjs` → `supabase/seed/kviz_questions.sql` + `docs/kviz-pregled.md`.
  DB `0015_kviz.sql` (applied 2026-11-28 with the 315-question seed; after 0013): `kviz_questions` (no client access), secret
  `{ids, qs[{k,p,o,c}], picks, res}` in `duel_secrets`; steps in `stage_data.step`: `intro` (no
  question text during the spin; `deadline = play_from`) → `ask` (10 s + `_kviz_grace` 0.5 s) →
  `show` (3 s) → … → reveal. `_kviz_advance` (from `_duel_tick`) does all expired steps in one
  UPDATE, last created step gets live time. RPC `duel_kviz_answer(id, stage, q, choice)`; picks
  stay secret until the question closes. PGlite test `scripts/sql-tests/kviz.mjs`.
  `logic/kviz.ts` = `kvizPoints` (mirror of `_kviz_points`) + parsing. UI: `view/kvizView.ts`
  (`KvizPart`; App calls `onDuel` before render, `afterRender`, `tick` — the client calls
  `duel_sync` when a step expires), `kviz.css`; dev fake server `view/kvizSim.ts`
  (`__sestoboj.debugKvizSim({bot})`). In the duel since `0016_asocijacije_kviz_on.sql` (applied 2026-11-28 after the 0.17.3 release).
- **Skocko (`sifra`)** — Mastermind-type code, 4 of 6 symbols with repeats. Plan: `docs/plan-skocko.md`.
  Round host guesses (6 tries, 60 s total); on failure or timeout the opponent gets a 7th try
  (3 s handover via `play_from`, then 15 s). Points 20/20/20/20/15/10, 7th = 10. DB `0018_skocko.sql`
  (applied 2026-11-29): secret in `duel_secrets.data.secret`; `stage_data = {turn: host|opponent,
  guesses: [{by, combo, red, yellow}]}`; RPC `duel_skocko_guess(id, stage, combo)`; timeouts in
  `_duel_tick`; auto start. `logic/skocko.ts` mirrors `_skocko_feedback`/`_skocko_points` (PGlite
  test `scripts/sql-tests/skocko.mjs`). UI: `view/skockoView.ts` (`SkockoPart`, same hooks as
  `KvizPart`; animations use `--d` relative to when a state was first seen), `skocko.css`; dev fake
  server `view/skockoSim.ts` (`__sestoboj.debugSkockoSim({bot: 'pametan'|'slucajan'|false})`).
  In the duel since `0019_skocko_on.sql` (applied 2026-11-30 after the 0.20.1 release).
- **Auto start** (`0017_auto_start.sql`, applied 2026-11-28): parovi/asocijacije/kviz (and sifra since 0018) spend only
  `_duel_auto_seconds()` (5 s) in `generate` (`_duel_wait_seconds(type)`), then `_duel_tick` starts
  them — no „Izvuci…“ button (TS `AUTO_START_TYPES`/`generateMs` in `logic/duel.ts`, `renderGenerate`).
  Kviz has no `reveal`: `_kviz_commit(finished)` jumps straight to the next stage (or finish) in one
  UPDATE. Parovi/Asocijacije reveal no longer show per-player round cards.
- **End screen („Semafor“)** — `view/krajView.ts` (`KrajPart`), `kraj.css`; design picked from
  `mockups/sestoboj-kraj.html`. Per-game points come from `duels.stage_points`
  (`0020_stage_points.sql`, applied 2026-11-30): `{"<stage>": [p1, p2]}`, written by the BEFORE
  UPDATE trigger `duels_track_points` from the score change, credited to the OLD stage (the kviz
  end adds points and advances in one UPDATE) — new mini-games need nothing extra. Missing key =
  0 : 0; `NULL` = match started before 0020. `logic/kraj.ts` `gameScores(d)` sums rounds per game
  (done / cut / none after a forfeit) and returns null when points are unknown or do not add up →
  the screen shows only totals, so client and migration can ship in any order. Scores may be
  negative and the forfeit winner may have fewer points. The final look is always in the DOM and
  animations only lead to it (`fill: backwards`, tap skips); delays use empty animations, not
  `setTimeout`, so totals stay in sync. `render()` skips redrawing while `kraj.shows(duel)`
  (presence changes would stop the animation). PGlite test: `scripts/sql-tests/bodovi-po-rundama.mjs`.
- Adding a mini-game: new `type` in `_duel_new_stage_data` + scoring branch in `_duel_resolve`
  (secret parts must not go into `stage_data`), stage list in `_duel_stages()`, logic + view in
  TS, mark it in `READY_MINI_GAMES`.

## Game: Soliter (`src/games/soliter/`)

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

## Conventions / gotchas

- Always wrap `localStorage` in try/catch (private mode); app must work offline and as guest.
- Supabase calls go through `withTimeout`; errors map to Bosnian messages (`auth/errors.ts`,
  `scoreUtils.scoreSaveErrorMessage`).
- Theme: add colors as CSS variables for both themes; canvas reads theme via `canvasTheme()`.
- Mobile: safe-area insets, portrait, no zoom, `overscroll-behavior: none`.
- Version shown in Settings comes from `package.json` via `__APP_VERSION__`.
- Every commit: version bump + CHANGELOG + README "Trenutna verzija" (see `CLAUDE.md`).
  Work on `development`; push to `main` = production release, only when asked.
- Files are LF in the working copy (git warns about CRLF conversion; harmless).
