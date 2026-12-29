# Game: Šestoboj (`src/games/sestoboj/`)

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
- **Invite link** (`logic/poziv.ts`): „Pošalji kod“ (duel and group, `shareText`) shares the text
  plus `${origin}/sestoboj?kod=ABCD` (no Web Share → copies both). The constructor only reads `kod`
  (StrictMode mounts twice in dev); `loadActive` → `takeInvite` strips it with
  `history.replaceState` (reload doesn't rejoin) → `followInvite`: a match in progress wins (message
  with the code), my own room with that code just resumes, otherwise lobby + `joinCode` (same path
  as „Uđi“: duel, then group on `duel_not_found`; errors = the normal messages; after a duel join it
  leaves my waiting group lobby). Signed-out players keep `?kod=` through sign-in (launcher).
- `view/SestobojApp.ts` — DOM screens: lobby → waiting (code, share) → round → reveal → final.
  Dev console: `__sestoboj.debugDuel(raw, side)` (forced, sets the viewer) and
  `__sestoboj.debugMessage(raw)` (unforced — same path as a Realtime message; use it to test
  message ordering, duplicate skipping and transition animations). Resumes active duel on mount, polls `duel_sync` every 5 s as Realtime fallback, auto-submits
  at deadline. On finish calls `onGameOver({score: my points})` once per duel (localStorage key),
  never for the player who forfeited (`logic/rezultat.ts` `duelResultScore`; the opponent still gets theirs).
  **Badges** (`achievements` in `index.ts`, docs/plan-dostignuca.md): wins, streak, opponents and
  group win come from the DB (0047). When a round is revealed, `applyDuel` / `GrupaApp.applyGrupa`
  report once per round (`logic/znacke.ts`, pure, tested: `duelZnacke` / `grupaZnacke`) my valid
  word length (`sestoboj.rijec`, max 12), Skocko solved in attempt 1 and an exact Moj broj, via
  `ctx.onAchievement` (group: `GrupaCtx.onAchievement`) — only when `userId === ctx.playerId`, so the
  dev sims (`userId = 'u1'`) never report.
  Root `.sb` sits in `.sb-wrap` next to an overlay `.sb-fx` (re-renders replace only root's
  innerHTML), used for transitions seen live in `applyDuel`: `playIntro` (`view/shared/curtain.ts` „Igra N od M“
  + rule from `MINI_GAME_INTRO` in `names.ts`, on ready→generate / next game; next round of the
  same game gets the short `playHostSwap` banner instead) and `flyPoints`
  (gold „+N“ flies to `[data-score]`, `scoreShow` holds the old score meanwhile; rijec flies
  base = word length first, then the winner's longer-word bonus, then the computer bonus; labels from
  `rijecBonuses`, up to ~11.5 s in total). Rijec spin is a
  slot machine: `slotStops(updatedAt, playFrom, n)` (adapts to the SQL spin length) +
  `renderSlotLetters` + `data-stop` (server time) read by `SpinTicker`; broj spin does the same
  (target stops last). Scoreboard „Arena“ (`renderScoreboard`, `.sb-arena`, design from
  `mockups/sestoboj-1v1-semafor.html`): halves in p1/p2 colours with a slanted cut, avatar
  initial + online dot, ring timer medallion in the middle (`[data-clock]`, arc `pathLength=100`,
  set in `updateTimer`), track of all rounds below (`renderRoundTrack`, winner colour from
  `stagePoints`). Submitted (kviz: answered, `KvizPart.playerDone`) = no text, `doneFx` adds
  `done` (gold glow) and once `flash` (sweep + ring); `doneSeen` keeps the first-seen time and
  `--fx` (negative animation-delay) lets re-renders continue the flash, `DONE_FLASH_MS`.
- `view/shared/` — rendering shared by the duel and (later) the group mode; no duel state,
  no p1/p2 assumptions (player colour comes from an `ownerCls(by)` callback, duel = `sb-side-<by>`):
  `dom.ts` (`esc`, `wait`, `played`, `reducedMotion`, `centerOf`), `spin.ts` (`slotStops`,
  `SpinTicker` = 70 ms ticker for `data-spin` / `data-type`), `rijecPanel.ts` (tiles, slot
  letters, word panel, `pickByKeyIndex`, `shuffleOrder`), `brojPanel.ts` (number tiles, spin,
  expression panel), `asocBoard.ts` (`renderAsocBoard<O>(state)`, `AsocFx`; generic over the
  owner `O` = side or seat, the caller passes the rules as `mayOpen` / `canGuess`), `paroviLines.ts`
  (SVG lines between pairs), `fly.ts` (`flyGain` — the „+N“ flight core; `SestobojApp.flyOne`
  only finds the source/score elements). Tests: `shared.test.ts`.
- **Colors: `colorway.css`** holds every `--sb-*` color (accent, good/hurry/gold, tiles 1–3 with
  -edge/-ink, keys, players p1/p2, confetti). New mini-games use only these tokens; no hex in
  `sestoboj.css` or new CSS. Imported in `igra.ts` (loaded on open) before `sestoboj.css`.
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
  - **Prepared sets (`0053_slagalica_brzina.sql`):** `slagalica_kompleti(id, slova, rijeci)` holds ready letters plus the words the
    computer may pick for them (`{"9": ["…"], …}`, from `_slagalica_rijeci`), so a round reads one row instead of searching the
    dictionary (524 → 2 ms). RLS on, no policies, no client grants: it would reveal the computer's word. An empty table or
    unknown letters fall back to a live search. The live DB has 5,000 sets. Fill: `select public._slagalica_napuni(500)` ten times; after a dictionary
    change `truncate public.slagalica_kompleti` first and fill again. Test: `scripts/sql-tests/slagalica.mjs` (Postgres 17).
  - Scoring: letters + 6 for the longer word (tie → host) + 3/6 if winner = / > computer; the loser
    gets their own letters. Play 60 s. `logic/slagalica.ts` mirrors all of this (`scoreRijec`,
    `computerTargetLen`, `drawLetters`) — **keep the SQL and the TS in sync**.
- **Parovi (`parovi`)** — turn-based: match 8 left terms (fixed order) to shuffled right terms.
  Plan/status: `docs/plan-parovi.md`. Content: `scripts/data/parovi.json` (80 sets) →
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
  `docs/plan-asocijacije.md`. Content: `scripts/data/asocijacije.json` (90 sets, accepted forms in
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
  `asocMoves` (flip / hit / miss fx + „+N“ via `flyAsoc`), `asocAct`. The answer input sits inside the picked solution cell (`editing`), and a missed guess stays in that cell (`tried`) until the next move; typed answer kept across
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
  Round host guesses (6 tries, 90 s total); on failure or timeout the opponent gets a 7th try
  (3 s handover via `play_from`, then 25 s; times since `0028_skocko_vrijeme.sql`). Points 20/20/20/20/15/10, 7th = 10. DB `0018_skocko.sql`
  (applied 2026-11-29): secret in `duel_secrets.data.secret`; `stage_data = {turn: host|opponent,
  guesses: [{by, combo, red, yellow}]}`; RPC `duel_skocko_guess(id, stage, combo)`; timeouts in
  `_duel_tick`; auto start. `logic/skocko.ts` mirrors `_skocko_feedback`/`_skocko_points` (PGlite
  test `scripts/sql-tests/skocko.mjs`). UI: `view/skockoView.ts` (`SkockoPart`, same hooks as
  `KvizPart`; animations use `--d` relative to when a state was first seen; board pieces `card`,
  `skSecretHtml`, `skDotsHtml`, `skConfettiHtml`, `playSkockoFx` are exported for the group
  Skocko), `skocko.css`; dev fake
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
- **Revanš** (`0044_sestoboj_revans.sql`, `logic/revans.ts`, PGlite test `scripts/sql-tests/revans.mjs`):
  `duels` / `grupe` get `revans_id` + `revans_by`. RPC `duel_revans(old id)` / `grupa_revans(old id)`
  (only players of the old match, `_duel_lock_mine` / `_grupa_lock_mine`): if the room in
  `revans_id` still waits → join it (duel: phase `ready`, my `p2_ready` = true, the creator still
  taps „Spreman sam“; group: I join ready); already in it → return it; else create a normal waiting
  room (like `duel_create` / `grupa_create`) and write it onto the OLD finished row in one UPDATE
  (`updated_at` unchanged — it is the win time in `_sestoboj_pobjede`). Others still watching the
  old row see it live. `parseRevans`: no `revans_id` key = DB without 0044 → no button (client and
  migration ship in any order). Duel end: `KrajPart.footHtml` „Revanš“ / „Prihvati revanš“ (+
  „bobo traži revanš!“) next to „Novi dvoboj“; `shows()` ignores `revans` and `refreshFoot()` patches
  only `[data-kraj-foot]` (busy, error, invite) so the win animation keeps running. My waiting
  revanš room says „Revanš: čekam da … prihvati“ (`revansFor`, in memory). Group end:
  `GrupaApp.krajFoot` („Revanš“ / „Uđi u revanš“ + „Nazad“), podium pops only on the first draw
  (`podiumFor`). Sim: `revans()`, console `__sestoboj.grupa.botRevans('u2')`. Entering another
  match resets `playStartedAt` (duration of back-to-back matches).
- **Leaderboard** (`leaderboard: 'wins'` in `index.ts`): all-time wins, not points. RPC
  `get_duel_wins_leaderboard(p_limit)` (`0025_sestoboj_pobjede.sql`, since `0029` also counts groups;
  security definer, authenticated only)
  counts `duels` with `status = 'finished'`, a `winner` and no `forfeit_by`, plus finished `grupe`
  with a `winner` and not `ended_early`, so draws, forfeits,
  cancelled and unfinished matches give no win. Same wins = same rank; earlier `max(updated_at)`
  is listed first. Must be applied before the release that ships the flag. Since
  `0038_skriveni_nalozi.sql` the rules live in the private `_sestoboj_pobjede()` (one row per win),
  shared by the list and `get_my_duel_wins()` (Home card „8 pobjeda“), and a match with a hidden
  account (`skriveni_nalozi`, e.g. tester) gives nobody a win. Matches still save
  points to `scores` (personal best, Settings stats), split by **mode** (`logic/modovi.ts`, names
  in `names.ts`): duel under `sestoboj` (no `mode`), group under `sestoboj-grupa` (`mode` added
  where `SestobojApp` builds the `GrupaApp` ctx). The games row and the move of older group
  scores (matched to finished `grupe` by player, points and ≤10 min after the end; not if a duel
  matches too) are in `0045_sestoboj_grupa_rekord.sql` (PGlite `grupa-rekord.mjs`); it must be
  applied before the client ships. The wins list is shared, so no mode tabs on the leaderboard
  (launcher `modesHaveOwnBoard`). Deleting an account cascades its duels, so
  opponents lose those wins. PGlite tests: `scripts/sql-tests/pobjede.mjs`, `skriveni.mjs`.
- **Group mode („Grupna igra“, 2–6 players; plan `docs/plan-sestoboj-grupa.md`)** — DB
  `0029_sestoboj_grupe.sql` + client (phase 3: lobby, Slagalica, Moj broj, end; phase 4: Kviz, see below). Table `grupe`: all public state in ONE row
  (`igraci` jsonb array `[{id,name,seat,score,ready,submitted,left}]`, seat = array index;
  `clanovi uuid[]` for RLS `clanovi @> [uid]` + Realtime; `stage_points` `{"<stage>": [per seat]}`
  written by the resolve itself, no trigger). `grupa_answers` / `grupa_secrets` have no client access.
  Lobby: status `waiting`, phase `lobby`; `grupa_create` (owner is ready), `grupa_join(code)`
  (max 6, idempotent), `grupa_ready(id, bool)`, `grupa_start` (owner, ≥2, all ready — one UPDATE),
  `grupa_leave` (owner cancels the lobby, others are removed and seats renumbered; in a match the
  player gets `left`, score frozen, <2 active → `finished` + `ended_early`), `grupa_sync`,
  `grupa_my_active`. Lobby expires after 15 min (`_grupa_tick` cancels it). Joining/creating leaves
  my other waiting rooms (and cancels my waiting duel). Room codes come from `_sestoboj_new_code()`
  under `pg_advisory_xact_lock(hashtext('sestoboj_code'))`, unique across waiting duels AND groups
  (`duel_create` uses it too). Rounds have no host: `generate` lasts `_duel_auto_seconds()`, then
  `_grupa_generate` reuses `_duel_new_stage_data`, spin and play times; `grupa_submit` (rijec
  `{idx}`, broj `{rpn}`) resolves as soon as every active player submitted. Scoring mirrored in
  `logic/grupa.ts` (`scoreRijecGrupa`, `scoreBrojGrupa`, `grupaWinner`, `grupaPlaces`): rijec = own
  letters, everyone with the longest word +6 and +3/+6 vs computer; broj = 10 to everyone nearest;
  winner = the only active player with the top score. `_grupa_stages(n)` is rijec ×2, broj ×2
  (0029), + kviz since `0031_sestoboj_grupa_kviz_on.sql`, then rijec ×2, broj ×2, sifra, kviz
  since `0033_sestoboj_grupa_skocko_on.sql`, then + parovi before kviz since
  `0035_sestoboj_grupa_parovi_on.sql`, then the full game rijec ×2, broj ×2, sifra, parovi, kviz
  + asocijacije × n since `0037_sestoboj_grupa_asocijacije_on.sql` (each `_on` migration is
  applied only AFTER the client that can show the game is on main; the latest one replaces the
  earlier ones). PGlite test `scripts/sql-tests/grupa.mjs`; vitest
  `logic/grupa.test.ts`.
  **Group Skocko** (`0032_sestoboj_grupa_skocko.sql`, mirrored in `logic/grupaSkocko.ts`, PGlite
  test `scripts/sql-tests/grupa-skocko.mjs`): same secret for all (`grupa_secrets.data.secret`),
  everyone guesses on their own board, 6 tries, 90 s, no host and no 7th try; points per solving
  try 20/20/20/20/15/10 (`_skocko_points`), else 0. Public `stage_data` = `{type, tries: [per
  seat], solved: [per seat]}` only; tries go to `grupa_answers.answer = {guesses: [{combo, red,
  yellow}]}`. RPC `grupa_skocko_guess(id, stage, combo)` and `grupa_moje(id)` return
  `{grupa, now, moje}` (my own board; `GrupaSnapshot.moje`). `igraci[].submitted` = board done
  (solved or 6 tries); the round resolves when all active players are done (also on
  `grupa_leave`) or at deadline + grace (`_grupa_skocko_resolve` from `_grupa_tick`) → `reveal`
  10 s with `stage_result = {type, secret, igraci: [{guesses, attempt, points}]}`; a player who
  left gets an empty board and 0. Client: `parseGrupa` puts it in `Grupa.skocko` (`stageData`
  null), `view/grupaSkocko.ts` = `GrupaSkockoPart` (my board as in the duel; the board is
  re-fetched with `grupa_moje` when `tries[me]` is ahead of it, e.g. after a reload; chips
  „3. pokušaj“ / „u 3. · +20“ with stamp / „✗ promašaj“; reveal = secret flip + all boards as
  mini boards ranked by `rankSkockoBoards`), CSS `.sb-gsk-*` in `grupa.css`.
  **Group Parovi** (`0034_sestoboj_grupa_parovi.sql`, mirrored in `logic/grupaParovi.ts`, PGlite
  test `scripts/sql-tests/grupa-parovi.mjs`): same set for all (same left order, same shuffled
  right column; `grupa_secrets.data = {set_id, key}`), everyone links on their own board, left
  terms top-down, ONE try per term (hit +2, miss = stays unlinked), a linked right term can't be
  picked again; 60 s (`_grupa_parovi_seconds`, not the duel's 12 s per move), max 16. Public
  `stage_data` = `{type, pitanje, left, right, done: [per seat], hits: [per seat]}`; picks go to
  `grupa_answers.answer = {picks: [{l, r, ok}]}`. RPC `grupa_parovi_pick(id, stage, l, right)`
  (`l` = my next term; a stale `l` is ignored and returns the current state) returns
  `{grupa, now, moje}`; `grupa_moje` (0032) also returns `{picks}`. `igraci[].submitted` = all 8
  done; resolve when all active are done (also on `grupa_leave`) or at deadline + grace
  (`_grupa_parovi_resolve`) → `reveal` 10 s with `stage_result = {type, key, igraci: [{picks,
  points}]}`. Client: `Grupa.parovi`, `view/grupaParovi.ts` = `GrupaParoviPart` (board like the
  duel in my seat colour, lines via `view/shared/paroviLines.ts`; chips „5/8 · +8“ / stamp at
  8/8; reveal = right column slides into the correct pairs (lines for my hits) + ranked list
  with 8 squares per player), CSS `.sb-gpar-*` in `grupa.css`.
  **Group Asocijacije** (`0036_sestoboj_grupa_asocijacije.sql`, mirrored in
  `logic/grupaAsocijacije.ts`, PGlite test `scripts/sql-tests/grupa-asocijacije.mjs`): N rounds at
  the end of the game, the host of round i is seat i (`stage − first asoc stage`) and plays
  first; a host who left has their round skipped (`_grupa_generate` jumps ahead or finishes the
  game). Turn order = seats from the player on turn onward (cyclic), players who left are
  skipped (`_grupa_asoc_next`). Moves as in the duel (open one field, then guess; hit = same
  player continues 20 s, miss / „Dalje“ = next player 30 s; timeout opens a random field), but
  when all fields are open everyone gets exactly ONE more move (`_grupa_asoc_attempts`, duel 2).
  Scoring = duel helpers (`_asoc_col_points`, `_asoc_final_points`); points go into `igraci` at
  once, `stage_points[stage]` is recomputed after every move. `stage_data` = `{type, host, turn,
  fields, cols, final, opened, move, left: [per seat], last}` with seats (numbers) for `turn` /
  `host` / `by`; `last.kind` adds `leave` (the player on turn left → `_grupa_asoc_after_leave`
  passes the turn at once). Secret `grupa_secrets.data = {set_id, fields, cols, final}`. RPCs
  `grupa_asoc_open / _guess / _pass(id, stage, move, …)` return `{grupa, now}` (stale `move` =
  current state). End → `reveal` 10 s with `stage_result = {type, host, fields, cols, final,
  igraci: [{points}]}`. Client: `Grupa.asoc`, `view/grupaAsoc.ts` = `GrupaAsocPart` (shared board
  with `sb-seat-N` colours, „Red:“ strip from `turnOrder`, chip „na potezu“ pulses (`.sb-gchip.turn`)
  and the round host has a crown (`AsocChip.host`), „+N“ flies from the solution to the chip after
  each hit, so GrupaApp skips its reveal flight for this game; reveal = full board + ranked list
  `rankAsocRound` with what each solved). The answer input is forwarded via
  `SestobojApp.onInput → GrupaApp.onInput`; `captureInput` / `afterRender` keep text and cursor
  across renders. CSS `.sb-gasoc-*` in `grupa.css`.
  **Group Kviz** (`0030_sestoboj_grupa_kviz.sql`, mirrored in `logic/grupaKviz.ts`, PGlite test
  `scripts/sql-tests/grupa-kviz.mjs`): 15 questions 6/6/3, fastest correct +6 (same ms → all
  fastest +6), slower correct 0, wrong −3, skip/none 0. Steps like the duel (`intro` → `ask` 10 s
  + 0.5 s grace → `show` 4 s, `_grupa_kviz_advance` from `_grupa_tick`, catches up missed steps
  in one UPDATE); the question closes as soon as every active player answered (also on
  `grupa_leave`). In `ask`, `igraci[].submitted` = answered this question (reset per question).
  `stage_data` = `{type, n, q, step, q_from, kategorija, pitanje, odgovori, last: {correct,
  igraci: [{c, ms, pts}]}, hist: [[pts per seat]]}`; picks stay in `grupa_secrets` until the
  question closes. Points go into `igraci` and `stage_points` per question; no `reveal` — the last
  `show` jumps to the next stage or `finished` (winner via `_grupa_winner`) in one UPDATE.
  RPC `grupa_kviz_answer(id, stage, q, choice)`. Client: `parseGrupa` puts it in `Grupa.kviz`
  (`stageData` stays null), `view/grupaKviz.ts` = `GrupaKvizPart` (question card as in the duel;
  after the question the mockup layout: answers 2×2 with players' avatars, rule line, ranked list
  with times on two decimals, „+6“ flies to the chip), CSS in `grupa.css` (`.sb-gkv-*`).
  Client: `logic/grupa.ts` also has `Grupa` + `parseGrupa` (Postgres `text[]` may arrive as
  `{a,b}`), `isNewerOrSameGrupa`, `seatOf`, `canStart`, `boardColumns`. `net/grupaApi.ts` =
  `GrupaBackend` interface + `GrupaApi` (channel `grupa:<id>`, postgres_changes on `grupe` +
  presence). `view/grupaView.ts` = `GrupaApp`: SestobojApp switches to screen `grupa` and only
  forwards click/key/tick/poll/render (`enterGrupa`, `runGrupa`); lobby button `grupa-create`;
  „Uđi“ tries `duel_join` first and falls back to `grupa_join` on `duel_not_found`; `loadActive`
  resumes a group after no duel (errors ignored, so a DB without 0029 keeps duels working).
  Screens: lobby (6 slots), scoreboard „Kartice“ (`.sb-gchip`, colour `.sb-seat-N` →
  `--sb-p1…p6`, `grupa.css`), rijec/broj via `view/shared/` panels, reveal list ranked by points
  (`.sb-gres`, points fly to each card), end with podium (hidden on `ended_early`). Curtain only
  when the game changes (`view/shared/curtain.ts`, rule text `GROUP_RULE`). `onGameOver` once per
  group (localStorage `sestoboj.grupa.reported.<id>`), not for a player who left (`grupaResultScore`). Dev: `__sestoboj.debugGrupaSim({bots,
  skill, botSpeed, quitter, only})` — `view/grupaSim.ts` fake server with bots, the real dictionary
  `scripts/data/kviz.json`, `scripts/data/parovi.json` and `scripts/data/asocijacije.json` (works in
  guest mode); `only: ['kviz']` / `['sifra']` / `['parovi']` plays just those rounds,
  `['asocijacije']` plays Asocijacije × N with bots taking turns (each sim has its own id `g-sim-<time>`);
  the sim is `__sestoboj.grupa` (`quit(id)`, `submitRijec`, …).
- Adding a mini-game: new `type` in `_duel_new_stage_data` + scoring branch in `_duel_resolve`
  (secret parts must not go into `stage_data`), stage list in `_duel_stages()`, logic + view in
  TS, mark it in `READY_MINI_GAMES`.
