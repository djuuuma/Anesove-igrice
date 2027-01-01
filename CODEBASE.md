# CODEBASE.md — project map for agents

Read this first, then the notes of the game you work on (see **Games** below). Together they
replace exploring the repo from scratch. Rules for commits/branches are in
`CLAUDE.md` (mandatory). Last synced with code at **v0.46.0** (2026-12-18) — if `package.json`
is much newer, verify details before relying on them, and update this file when you change
architecture.

## What it is

**Anesove igrice** — a mobile-first PWA launcher of small games for family/friends.
Vite 8 + React 19 + TypeScript 7 + react-router 7, Supabase (auth + Postgres + RLS), hosted on
Vercel. Font: Baloo 2 (bundled via `@fontsource-variable`, works offline). Default theme dark.
**Every game loads its code and CSS only when opened** (the home screen must not wait for them): `index.ts` holds only
what the launcher shows (texts, logo, leaderboard, `hasSavedRun`) and `mount: lijeno(() => import('./igra'))`
(`lib/lijeno.ts`); `igra.ts` imports the CSS and exports `pokreni(container, ctx)`. Never import a view or game CSS from
`index.ts`. 3D games may use `three` (+ `@types/three`); they have their own loading screens in `mount`.

- **All user-facing text is Bosnian** (latinica). Code comments are Bosnian too. Keep that.
- Visual style: no shared candy look. The owner rejected „šareni bombončići“ (2026-12-10); agree
  each game's art direction with the owner instead of copying an old style.
- Games must be original (own name/art), even if in a known genre.

## Commands

```
npm run dev      # vite --host (port 5173); .claude/launch.json has "dev" and "dev-alt" (5174)
npm test         # vitest run — tests are src/**/*.test.ts (pure logic only, no DOM)
npm run build    # tsc -b && vite build
```

`npm install` sets `core.hooksPath=.githooks` → pre-commit and pre-merge-commit run
`scripts/check-version.mjs`: on `igra/*` and `claude/*` the version and CHANGELOG must stay
unchanged; on `main` no direct commits; elsewhere version +1 step, lockfile in sync, CHANGELOG
entry — except a commit that changes only `TODO.md` (no new version; may go straight to
`development`). A task merged into `development` is checked too; `--squash` there is refused.
commit-msg adds the owner as `Co-authored-by` when the author is Claude (cloud sessions). Hook
files must stay executable in git (mode 100755), or git silently skips them on Linux/macOS.

## Layout

```
index.html                  data-theme="dark", theme-color meta, apple icons; first paint before any JS (inline theme script +
                            „Učitavam…“ that looks like RequireAuth; colors and key duplicated from lib/theme.ts)
vite.config.ts              PWA manifest (autoUpdate, offline font cache), __APP_VERSION__ define, vitest config
vercel.json                 SPA rewrite to index.html; sw.js no-cache; /assets immutable
TODO.md                     task list (Veliki / Sitni zadaci); a task's line is deleted in its merge commit
supabase/migrations/        0001_init.sql (base schema) + numbered migrations, applied in order to the live DB
supabase/functions/         Edge Functions (Deno), deployed by hand: admin-lozinka (README → „Admin ekran“)
scripts/check-version.mjs   pre-commit and pre-merge-commit rules
scripts/build_*.mjs|.py     content builders per game (Slagalica words, Parovi, Asocijacije, Kviz,
                            Block Escape levels, Čuvari čaršije maps) — see that game's notes
scripts/sql-tests/*.mjs     PGlite tests of migrations (run each in a folder with
                            `npm i @electric-sql/pglite@0.5.16`: `node <test>.mjs <repo path>`)
scripts/benchmark/          speed benchmark: `node scripts/benchmark/pokreni.mjs [logika] [baza] [preglednik]`;
                            baseline and trial results in `docs/benchmark/`, goals in `docs/plan-100x.md`
scripts/data/               game content sources (Slagalica words, parovi/asocijacije/kviz JSON, Čuvari maps)
supabase/seed/              generated seed SQL (Slagalica words, parovi, asocijacije, kviz)
public/                     icon.svg, icon-192/512.png, apple-touch-icon.png
src/
  main.tsx                  routes + AuthProvider + `<PendingScores />` + applyTheme + registerSW (first visit: 4 s later, so precaching does not slow the opened screen) + Vercel `<Analytics />`
  env.d.ts / lib/env.d.ts   __APP_VERSION__, VITE_* env types
  auth/                     AuthProvider.tsx, context.ts (AuthState), useAuth.ts, errors.ts (→ Bosnian msgs)
  lib/
    supabase.ts             client or null (guest mode if env missing/invalid); authEmailDomain
    username.ts             validation + usernameToEmail (username → `<lower>@anesove-igrice.local`)
    scores.ts               fetchPersonalBests / fetchPersonalBest / fetchMyStats / fetchLeaderboard (rpc) /
                            fetchWinsLeaderboard (rpc) / fetchMyWins (rpc) / saveScore (error carries HTTP
                            `status`) / scoreAlreadySaved; 6 s timeout
    dnevni.ts               daily challenge, pure (tested): danas() (Europe/Sarajevo day), doNovogIzazova/tekstDoNovog,
                            parseIzazov, napredakIzazova (bar + text), satTekst; dnevniSeed = old challenge, only
                            the two games' tests still use it
    dnevniApi.ts            fetchIzazov(dan?) (rpc `dnevni_izazov`), last known one on the phone (`igrice.dnevni.<uid>`)
    scoreUtils.ts           sanitizeResult (limits must match SQL checks), isNewRecord, save/queued msgs
    pendingScores.ts        offline queue of unsent results (pure, tested): localStorage `igrice.neposlano.<userId>`,
                            max 50 (oldest dropped), isRetryable(err), sendPendingScores(userId, deps)
    pendingSync.ts          sendPending(userId) / sendPendingLater: real send (Web Lock per user, only for the
                            signed-in user, ≤ 8 per round, retry in 65 s after rate_limited)
    lijeno.ts               `lijeno(() => import('./igra'))` = a game's `mount` with loading text, error + retry (tested)
    gameModes.ts            score ids, names and leaderboard links for games with or without modes
    icons.ts                shared SVG icon set: `iconSvg(name)` (currentColor, 1em); use instead of emojis
    async.ts                withTimeout
    rng.ts                  seeded `Rng` (mulberry32) shared by games; never change the algorithm (saved runs)
    theme.ts                pref 'dark'|'light'|'auto' (localStorage `igrice.theme`, default dark); `initTheme()` sets <html data-theme> and follows the OS when auto
    sound.ts                localStorage `igrice.sound` ('off' = muted; default on)
    vibration.ts            localStorage `igrice.vibration` ('off' = no vibration; default on)
    pwa.ts                  install prompt (`beforeinstallprompt` captured in main.tsx), `checkForUpdate()` via SW registration
    rijeci.ts               `countWord(n, [one, few, many])` (Bosnian plural forms; re-exported by launcher/stats.ts)
    dostignuca.ts           badges, pure (tested): switch `DOSTIGNUCA_UKLJUCENA` + `dostignucaUkljucena()`, points/levels/
                            frames (same formulas as 0047), avatar icons/colours, text of shared and secret badges,
                            `grupeZnacki(games)`, `stanjeZnacke`, `uslovTekst`, queue helpers for game-reported values
    dostignucaApi.ts        badge RPCs (`provjeriZnacke`, `fetchProfil`, `urediAvatar`, `fetchAvatari`), „seen“ marker
                            (`igrice.dostignuca.vidjeno.<uid>`), queue of game values (`zapamtiMjeru` / `posaljiMjere`,
                            `igrice.dostignuca.red|poslano.<uid>`, never throws)
    zvonce.ts               badge bell (Web Audio) + short vibration
    pocetna.ts              what Home remembers per player (`igrice.pocetna.<uid>`: avatar/XP, bests, rank values, last
                            mode per game); shown at once, refreshed from the DB; cleared on sign-out
  launcher/                 React screens + styles.css (CSS tokens on :root / :root[data-theme='dark']);
                            Icon.tsx = React wrapper for `iconSvg`; cardValue.ts = rank value of a game (wins / own board);
                            novosti.ts = short player-facing news („Šta je novo“ in Settings), hand-written,
                            NOT generated from CHANGELOG.md: add an entry on top with every version
                            that changes something players notice (skip technical-only versions);
                            badges: Profil.tsx (profile, badge sheet, avatar editor), Avatar.tsx, znacka.ts (badge SVG,
                            pure), ZnackaSlika.tsx (`Znacka`, `Sheet` portal, `usePokret`), porukeZnacki.ts (toasts),
                            AccountPanel.tsx / StatsPanel.tsx (`StatsView` shared by Settings and profile);
                            daily challenge: DnevnaKartica.tsx (Home card), Dnevni.tsx (`/dnevni`), useDanas.ts;
                            Home (pocetna.css, `docs/plan-pocetna.md`): see „Home screen“ below
  games/
    types.ts                GameModule / GameContext / GameResult contract
    registry.ts             `games` array + findGame(slug)
    <game>/CODEBASE.md      notes for that game
    eksplozija-blokova/     block puzzle (slug `slozi`)
    sestoboj/               „Slagalica“: live 1v1 duel or 2–6 player group of six mini-games (slug `sestoboj`)
    soliter/                solitaire: modes Klasični (slug `soliter`) and Spider (`soliter-spider`)
    block-escape/           100-level sliding-block puzzle with a journey map (slug `block-escape`, DB 0026)
    cuvari-carsije/         3D tower defense on real Sarajevo streets (slug `cuvari-carsije`, DB 0040, 0056)
    ludi-spust/             3D sledding game (three.js), 50 levels in 5 worlds, all sound synthesized (DB 0039)
    salter/                 3D incremental game about Bosnian bureaucracy, career only, no leaderboard (slug `salter`, DB 0051)
    sudoku/                 classic sudoku, 20 levels, own leaderboard by stars (slug `sudoku`, DB 0052)
    klikeri/                marbles in a chalk circle: vs computer, 40 challenges, two players (slug `klikeri`, DB 0054)
    sevdah/                 sing into the microphone: 16 well-known public-domain songs, all sound synthesized (slug `sevdah`, DB 0055)
    ne-ljuti-se/            ludo-like board game: three computer characters, one phone, or live in a room with a code (slug `ne-ljuti-se`, DB 0057)
```

## Routes (`src/main.tsx`)

| Path | Screen | Auth |
|------|--------|------|
| `/prijava` | `Login.tsx` — hero (CSS dice + rainbow wordmark) above a bottom „sheet“ with tabs Prijava / Novi nalog, username+password (icons, show-password toggle), „Zaboravio si lozinku? Javi se Anesu.“ under Uđi | public |
| `/postavke` | `Settings.tsx` — account (username, change password; signed in only), theme incl. auto, sound, vibration, stats from `personal_bests` (signed in only), version + „Šta je novo“ (player news) + update check + install, author credits. With badges on, account and stats move to the profile | public |
| `/profil`, `/profil/:ime` | `Profil.tsx` — only with badges on (else → `/postavke`): avatar, level + XP bar, badge groups (registry order, „Sve igre“, „Tajne“), badge sheet (tiers, progress, rarity), stats (`StatsView` from RPC `profil`), own: avatar editor + `AccountPanel`. „profil“ must never be a game slug | RequireAuth |
| `/` | `Home.tsx` — Sarajevo backdrop, header (greeting, level, XP bar → profile; Settings), `DnevnaKartica` (signed in only; goal, progress, week as a kilim), shelf of all games. See „Home screen“ | RequireAuth |
| `/dnevni` | `Dnevni.tsx` — daily challenge (`docs/plan-dnevni-cilj.md`): goal, countdown and who reached it, tabs Danas / Juče (`?dan=juce`). „dnevni“ must never be a game slug | RequireAuth |
| `/:slug` | `Play.tsx` — mounts the game; opened from the challenge card (`state.izazov`) it first toasts the goal | RequireAuth |
| `/:slug/rang-lista` | `Leaderboard.tsx` — top 50 by best score, or by duel wins when the game sets `leaderboard: 'wins'`, or the game's own list (`CustomLeaderboard`); tabs for games that have modes; smaller tabs „Ova sedmica“ / „Sve vrijeme“ (`?period=sedmica`, `launcher/boardPeriod.ts`) for best-score and wins lists, not for custom ones | RequireAuth |

`RequireAuth`: `loading` → spinner text, `signedOut` → redirect `/prijava` with `state.from` =
path + query + hash (`launcher/returnPath.ts`), and Login returns there after sign-in (e.g.
`/sestoboj?kod=ABCD`; only in-app paths, else `/`); `unconfigured`
(no Supabase env) lets the user in as **guest** (nothing saved).

## Home screen (`Home.tsx`, `pocetna.css`)

- **Data:** `usePocetna.ts` shows the remembered record (`lib/pocetna.ts`) at once, then fresh data (it waits for the
  entrance animation to end). Nothing known yet → empty space, never „Nivo 1“. `Broj.tsx` counts up when a best grew.
- **Backdrop:** `Scena.tsx` + `scenaSlika.ts` / `scenaZicara.css`, both **generated** by `node scripts/scena-pocetna.mjs`
  (edit the script, not the output). Only the cable cars move (`transform`). `.scena-vrh` is an invisible fixed strip that
  stops iOS 26+ from blurring the header of the installed app; it needs full width, > 10px height and an opaque
  `background-color`, and no `apple-mobile-web-app-status-bar-style` in `index.html`.
- **Shelf:** `Polica.tsx`; tile art is an SVG string per game in `scene/<game>.ts` (`scenaIgre(game)`, logo as
  fallback for a game without one) with a short „gag“ in `pocetna.css`. One visible tile plays its gag every 4.5 s while
  nobody touches the screen. Tile label: `plocica.ts` (`oznakaPlocice`: last played mode's best, else the highest;
  rank value; „Još nisi igrao“) or „Nastavi ▶“ (`hasSavedRun`). Scenes are launcher code and import nothing from games.
- **Entrance:** `ulaz.ts` (plain DOM overlay in `<body>`, WAAPI) + `UlazProvider.tsx` (`useUlaz()` click handler) is the
  **only** animation when entering a game; games must not have their own intro. The tile grows over the screen, the route
  changes underneath once it is covered (250 ms), title letters arrive, and at ≥ 960 ms *and* once the game has drawn
  itself (`kadSeUcita` → `skloniUlaz`: the container has content, no longer says only „Učitavam…“ and holds no `[data-ucitava]`) the hero does its
  gag with sparks and the picture leaves (~2 s in total). A tap skips it, Back plays it in reverse, also midway. A game
  opened by URL or reloaded gets the same without the tile. `krajUlaza()` resolves when nothing is on top any more (toasts
  wait for it). `rekordi.ts` prefetches personal bests on click.
  - `uvod/<igra>.ts` = one `Uvod` per game (`tip.ts`: letter style and keyframes, `nebo`/`prvi` SVG layers, sparks,
    sounds, timing, `izlaz`), registered in `uvod/index.ts` (a game without one gets plain tiles + iris). `uvod/izlazi.ts`
    = the eight ways the picture leaves, `iskre.ts` = canvas sparks, `zvuk.ts` = Web Audio, `uvod.css` = looks.
- **Celebration:** `useSlavlje.ts` (steps `slavi-traka` → `slavi` → `stiglo` → `slavi-kraj` on `<main>`), sky in
  `nebo.ts` (canvas: fireworks at night, pigeons by day). Once, when the remembered challenge was unfulfilled and the
  fresh one is fulfilled.
- `pokret.ts` `mirno()` = reduced motion: no gags, growth or celebration, only a short fade.

## Game plug-in contract (`src/games/types.ts`)

```ts
GameModule { slug, name, description, accent /*CSS bg, dark enough for white text*/, logo /*url*/,
             statsUnit?: [one, few, many] /*Settings word for games_played, default partija*/,
             statsWinScore?: {[scoreId]: minScore} /*Settings shows win % (count of own scores ≥ min)*/,
             leaderboard? /*'best' (default) | 'wins' | 'nema' (no leaderboard, no trophy) | CustomLeaderboard*/, modes?: {id, name}[],
             hasSavedRun?(playerId|null): boolean /*unfinished game to resume → „Nastavi ▶“ on Home*/,
             achievements?: GameAchievement[] /*badge text: {id, name, icon, description, goal ({n} {w}), words?, format?}*/,
             dnevni?: scoreId[] /*old daily challenge, ignored by the launcher*/,
             mount(container, ctx: GameContext): () => void /*cleanup*/ }
GameContext { bestScore: number|null /*for slug*/, bestScores: Record<scoreId, number>,
              playerId: string|null /*null = guest*/, soundOn: boolean, vibrationOn: boolean,
              onModeChange(id|null), onGameOver(r: {score, durationMs, mode?}), onExit(),
              onAchievement(id, value? /*default 1*/) /*game-reported badge value; no-op while badges are off*/,
              onProgressSaved() /*progress saved outside onGameOver (e.g. Block Escape) → badge check*/,
              dnevni? /*old daily challenge, never sent*/ }
```

**Daily challenge** (`docs/plan-dnevni-cilj.md`, DB 0050): one game and one goal per day for everyone,
reached in normal games (any number of tries), worth 5–15 XP once a day. Games know nothing about it:
the DB computes it from `scores` during the badge check (`dostignuca_provjeri` returns `izazov`), and
Play toasts „Dnevni izazov ispunjen! +10 XP“. The older seeded challenge (`docs/plan-dnevni-izazov.md`,
0049) is off: its code is still in Soliter and Block Blast (`ctx.dnevni`, `GameModule.dnevni`) until the
cleanup tasks in TODO.

**Badges** (`docs/plan-dostignuca.md`, DB 0047): a game lists its badges' text in `achievements`
(ids `<game>.<name>`, must exist in `dostignuca_spisak`; rules and thresholds live only in the DB).
Badges the DB computes need nothing else; for `izvor = 'igra'` the game calls
`ctx.onAchievement(id, value)` (best value; queued per player, sent together after 1.2 s). Play.tsx
runs `provjeriZnacke()` after each saved score and after `onProgressSaved`, then shows badge toasts
(+ level-up toast, bell, vibration). Released in 0.50.0: the switch `DOSTIGNUCA_UKLJUCENA` in
`lib/dostignuca.ts` is true and `0048_dostignuca_on.sql` set the start time. The switch and the old
Settings layout (account + stats) are still in the code until the cleanup task in TODO.

`hasSavedRun(playerId)` (optional): true when this player (null = guest) has an unfinished game the
game would resume. Synchronous, fast, never throws (read localStorage in try/catch); Home calls it
once per visit through `launcher/savedRun.ts` (which also swallows errors) and then shows
„Nastavi ▶“ (lemon pill) and a small trophy instead of the best on the tile, for signed-in players and guests.

`leaderboard: 'wins'` makes the leaderboard call RPC `get_duel_wins_leaderboard(p_limit)` (rows: rank,
user_id, username, wins, achieved_at) instead of `get_leaderboard`. Used by Slagalica (`sestoboj`, migration 0025).
The RPC's migration must be applied before a release that turns it on. Personal bests (Settings) still
show points; the Home card shows my wins (`fetchMyWins` → RPC `get_my_duel_wins()`, 0038).

`leaderboard: CustomLeaderboard` (`{ note, load(limit), loadMine(), format(value) }`, in `games/types.ts`) lets a game
load its own already-ranked `LeaderboardRow[]` (usually from its own RPC) and choose how `value` is shown;
`note` is the caption above the list. `load` gets no mode (no mode tabs, see Modes). `loadMine()` gives the
signed-in player's own value (null = none yet) for the Home tile (`launcher/cardValue.ts`).

`Play.tsx` flow: load personal bests → `game.mount()` once per slug (refs avoid remounts) →
on `onGameOver` saves score in background (guest: skip); success is silent, failure shows a
`Toast`. A game may call `onGameOver` more than once per mount.

**Results are not lost offline:** if saving fails for a network/timeout/server/auth reason or
`rate_limited` (`isRetryable`), Play puts the result in the player's queue (`lib/pendingScores.ts`)
and the toast says it will be sent later; validation errors are not queued. `launcher/PendingScores.tsx`
(in `main.tsx`) sends the queue when signed in / at app start, on `online` and when the app comes
back to the foreground; Play also sends it after every successful save. A result whose request may
have reached the DB (anything but `rate_limited`) is first looked up (`scoreAlreadySaved`: same game,
score and duration_ms since 1 h before the game) to avoid duplicates; a rare duplicate is still
possible and only adds one to „partija“ in the stats. `created_at` is set by the DB, so a late
result gets the send time. Games are framework-agnostic
(plain DOM/canvas); React renders nothing inside the container.

**Modes (optional):** each mode has its own best score, statistics and leaderboard
(`/:slug/rang-lista?mod=<id>`). `mode.id` is a score id (`games.id`, so it needs its own DB row), and
the **first one must equal `slug`**. A result without `mode` is saved under `slug`; an unknown mode is
never saved. `onModeChange` only sets which leaderboard the trophy opens. Helpers: `lib/gameModes.ts`.
A per-mode leaderboard exists only for `leaderboard: 'best'` (`modesHaveOwnBoard`). With `'wins'` or a
`CustomLeaderboard` there is one list for all modes: no mode tabs and no `?mod=` (`leaderboardModes`,
`leaderboardPath`), and the Home tile shows the rank value (`rankValueLoader` in `cardValue.ts`) instead
of a best per mode; personal bests and Settings stats stay per mode (e.g. „Slagalica – Grupa“).

**Adding a game:** folder `src/games/<name>/` with `index.ts` exporting a `GameModule` and its own
`CODEBASE.md`, add it to `registry.ts`, add a row to the README games table and to **Games** below, and the DB needs
`insert into public.games (id, name) values ('<slug>', '<Name>');` (scores FK to `games.id`;
slug must match `^[a-z0-9-]{1,40}$`). Version bump = minor.

## Supabase / DB (`supabase/migrations/`)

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
- **Weekly lists** (`0041_sedmicna_rang_lista.sql`): `get_weekly_leaderboard(p_game_id, p_limit)` and
  `get_weekly_duel_wins_leaderboard(p_limit)` — same columns as the all-time RPCs, only rows since
  Monday 00:00 Europe/Sarajevo (private `_pocetak_sedmice(t)`; scores by `created_at`, wins by
  `_sestoboj_pobjede().won_at`). Client: `fetchLeaderboard(id, limit, period)` /
  `fetchWinsLeaderboard(limit, period)`. PGlite test: `scripts/sql-tests/sedmica.mjs`.
- **Hidden accounts** (`0038_skriveni_nalozi.sql`): table `skriveni_nalozi(user_id)` (RLS on, no
  policies, no client access; `tester` is in it). Every leaderboard RPC skips hidden accounts, and a
  Slagalica match (duel or group) with a hidden player gives nobody a win. The account still plays
  and keeps personal bests. Hide / unhide = SQL in README → „Skriveni nalozi“. A new leaderboard RPC
  must skip them too. PGlite test: `scripts/sql-tests/skriveni.mjs`.
- **Settings stats** (`StatsPanel`, helpers `launcher/stats.ts`): rows in registry order, unit word from
  `statsUnit` („nivoa“; only „partija“ games count in „Ukupno partija“), win % for `statsWinScore`,
  wins/losses/draws for `leaderboard: 'wins'` (own row before the modes, or inside the single row).
  `get_my_duel_record()` (`0042_slagalica_statistika.sql`) → (wins, losses, draws) for the
  signed-in player in Slagalica; wins = `_sestoboj_pobjede()` (same as card/ranking), loss = lost on
  points, own forfeit or leaving a group; draw = duel without winner or shared first place in a
  group; opponent's forfeit and early-ended groups (if I stayed) don't count; matches with a hidden
  account don't count. PGlite test: `scripts/sql-tests/statistika.mjs`. Soliter's win % needs no RPC
  (`fetchMyScoreCount`: own scores ≥ 1000, RLS).
- **Badges** (`0047_dostignuca.sql`): `profiles` gets `avatar`, `avatar_boja`, `okvir` (0–4, null =
  best unlocked). Tables (RLS on, no client access): `dostignuca_postavke(pocetak, igre)` (start
  time; null = system off, then only hidden accounts are counted, for testing), `dostignuca_spisak`
  (38 badges, five of them added by 0051 and three by 0052: thresholds, `izvor` baza|igra, `manje`, `granica`, `tajna`), `dostignuca(user_id, id,
  stepen, achieved_at)`, `dostignuca_mjere_igre` (game-reported best values),
  `dostignuca_javljanja` (rate limit). RPCs (authenticated): `dostignuca_provjeri()` → jsonb
  `{novo, bodovi, ukljuceno}`, `dostignuca_javi(p_mjere jsonb)` (≤ 20 keys, 0..granica, 20 calls/min,
  errors `invalid_mjere` / `rate_limited`), `profil(p_ime, p_pobjede)` (null for hidden/missing),
  `profil_uredi(p_avatar, p_boja, p_okvir)` (`invalid_avatar`, `okvir_zakljucan`),
  `avatari(p_ids)`. Points 10/25/50 (one-off 25); level n needs 5·(n−1)·(n+2). PGlite test:
  `scripts/sql-tests/dostignuca.mjs`. `0048_dostignuca_on.sql` = release (`pocetak = now()`, once).
- `0049_dnevni_izazov.sql`: old seeded challenge (`dnevni_rezultati`, `upisi_dnevni_rezultat`,
  `get_dnevna_rang_lista`), unused since 0050; to be dropped (TODO). Test: `scripts/sql-tests/dnevni.mjs`.
- **Daily challenge** (`0050_dnevni_cilj.sql`): `dnevni_ciljevi` (list of goals incl. their text; goal of the
  day = `(dan − dostignuca_postavke.dnevni_od) mod count`, `redoslijed` without gaps; `mjera` bodovi |
  partije | vrijeme), `dnevni_ispunjeni` (PK user+dan, XP). Private `_dnevni_cilj`, `_dnevni_vrijednost`
  (from `scores` of that Sarajevo day, rows with duration 0 skipped), `_dnevni_upisi` (today and
  yesterday). `_dostignuca_bodovi` = badge points + challenge XP; `_dostignuca_provjeri` also returns
  `izazov: [{dan, igra, tekst, xp}]`. RPC `dnevni_izazov(p_dan default today)` → goal, my value,
  `ispunjen`, `igraci` (no hidden accounts), `sedmica` (my reached days, Mon–Sun of that day's week) and `od`
  (first day I could play it), both not shown yet (`docs/plan-pocetna.md`); only today and yesterday, else
  `pogresan_dan`. New or changed
  goals = new migration, no app release needed. PGlite test: `scripts/sql-tests/dnevni-cilj.mjs`.
- **Šalter** (`0051_salter.sql`): `salter_karijera` (one row per player: `izdanje` = save counter, `verzija`, `uredjaj`,
  `zapis` jsonb ≤ 32 KB; read own row, write only through the RPC). `salter_sacuvaj(p_osnova, p_uredjaj, p_zapis)` →
  `{sacuvano, izdanje, updated_at}`, or on conflict `sacuvano: false` plus `verzija` and `zapis` from the account; accepts
  when there is no row, `p_osnova` = `izdanje` or the same device wrote last, never a lower `v`; error `invalid_zapis`.
  Five badges in `dostignuca_spisak` (`izvor` igra); no row in `games`. Test: `scripts/sql-tests/salter.mjs`.
- **Sudoku** (`0052_sudoku.sql`): `sudoku_napredak` (PK user+`nivo` 1–20, `zvjezdice` 1–3, best `ms` ≤ 24 h; read own rows,
  write only through the RPC). `sudoku_sync(p_rezultati)` (`[{nivo, zvjezdice, ms}]`, ≤ 100, all or nothing, `[]` = just read)
  merges best stars and best time separately and returns my merged progress; errors `invalid_rezultati`,
  `too_many_rezultati`. `get_sudoku_leaderboard(p_limit)` → (rank, user_id, username, zvjezdice, ms, achieved_at) by total
  stars, then number of solved levels, then total time (fewer levels would otherwise mean a shorter time);
  `get_my_sudoku()` = my total stars. Three badges (`izvor` baza) from private `_sudoku_mjere(uid)`, which
  `_dostignuca_sve_mjere` (re-created here) adds to the 0047 values: after re-running 0047, run 0052 again. Test:
  `scripts/sql-tests/sudoku.mjs`.
- **Klikeri** (`0054_klikeri.sql`; on the live DB since 2026-12-29): two `games` rows and
  `klikeri_napredak` (PK user+`nivo` 1–40, `zvjezdice` 1–3, `udarci` 1–20; read own rows, write only through the RPC).
  `klikeri_sync(p_nivoi)` (`[{nivo, zvjezdice, udarci}]`, ≤ 100, all or nothing, `[]` = just read) merges both values
  separately and returns `{nivoi, pobjede}`; `pobjede` = my `klikeri` scores ≥ 1000. Errors `invalid_nivoi`,
  `too_many_nivoi`. Badges `klikeri.pobjede`, `.zvjezdice` (baza, private `_klikeri_mjere`) and `.niz` (igra, `granica` 1).
  It re-creates `_dostignuca_sve_mjere` with everything in 0052: after re-running 0047 or 0052, run 0054 again. Test:
  `scripts/sql-tests/klikeri.mjs`.
- **Sevdah** (`0055_sevdah.sql`; on the live DB since 2026-12-29): `games` row and `sevdah_napredak` (PK user+`pjesma`, `merak`
  1–1000; read own rows, write only through the RPC). `sevdah_sync(p_pjesme)` (`[{pjesma, merak}]`, ≤ 100, all or nothing, `[]` =
  just read) keeps the better merak and returns all of mine. The DB does not know the list of songs, so a new song needs no
  migration. Errors `invalid_pjesme`, `too_many_pjesme`. Badges `sevdah.pjesme`, `.merak` (baza, private `_sevdah_mjere`) and
  `.bez-daha` (igra, `granica` 1). It re-creates `_dostignuca_sve_mjere` with everything in 0054: after re-running 0047, 0052 or
  0054, run 0055 again. Test: `scripts/sql-tests/sevdah.mjs`.
- **Čuvari čaršije, seals** (`0056_cuvari_zadaci.sql`; on the live DB since 2027-01-01): `cuvari_carsije_progress.zadaci text[]` (ids of won
  challenges, ≤ 10 per map, only added). `cuvari_carsije_sync` takes an optional `zadaci` per map (older apps don't send it and lose nothing)
  and returns it; errors `invalid_maps`, `too_many_maps`, `too_many_zadaci`. The leaderboard's `medalje` and `get_my_cuvari_carsije_bodovi` count medals + seals.
  Badge `cuvari-carsije.pecati` (baza, private `_cuvari_mjere`). It re-creates `_dostignuca_sve_mjere` with everything in 0055: after
  re-running 0047, 0052, 0054 or 0055, run 0056 again; 0040 can't be re-run any more. Test: `scripts/sql-tests/cuvari-carsije.mjs`.
- **Ne ljuti se, live play** (`0057_ne_ljuti_se_uzivo.sql`; on the live DB since 2027-01-01): `nlj_partije` (rooms, code of 4 characters), `nlj_potezi` (ordered log of decisions,
  each with a server random number) and `nlj_rezultati`; the first two are in the Realtime publication, members read their own rooms, writes
  only through RPCs: `nlj_napravi`, `nlj_udji`, `nlj_racunar`, `nlj_pocni`, `nlj_izadji`, `nlj_opet`, `nlj_moja`, `nlj_stanje`, `nlj_potez`,
  `nlj_istek`, `nlj_vrati`, `nlj_kraj`. The DB does not know the rules: phones compute the game from the log and a game counts only if their
  summaries agree (see the game's CODEBASE.md). Leaderboard `get_nlj_leaderboard` / `get_my_nlj_pobjede` (wins). Badges `ne-ljuti-se.pobjede`,
  `.vracene`, `.kutije`, `.mirna` (baza, private `_nlj_mjere`). It re-creates `_dostignuca_sve_mjere` with everything in 0056: after re-running
  0047, 0052, 0054, 0055 or 0056, run 0057 again. Test: `scripts/sql-tests/ne-ljuti-se.mjs`.
- Any schema change → new migration with the next free number (one shared sequence; unmerged work
  can hold a number, e.g. 0039 = Ludi spust). 0041–0057 are taken (weekly lists, stats, admin,
  Slagalica revanš and group record, Soliter modes, badges, badges on, daily challenge, daily goal, Šalter, Sudoku,
  Slagalica speed, Klikeri, Sevdah, Čuvari seals, Ne ljuti se live; 0045–0046 are described in the games' CODEBASE.md), so the next free one is **0058**. Keep
  `scoreUtils.ts` limits in sync.
- Users change their own password in Settings (`changePassword` in AuthProvider re-checks the old
  password first).
- **Admin** (`0043_admin.sql`): table `admini(user_id)` (RLS on, no client access; seeded with
  lower(username) = 'anes'), RPCs `admin_je_li()`, `admin_igraci()` (players + hidden/admin flags) and
  `admin_sakrij(p_user_id, p_skriven)` (both check the caller via private `_admin_provjeri()`,
  error `not_admin`). Settings shows `launcher/AdminPanel.tsx` only when `admin_je_li()` is true
  (error = hidden). A forgotten password is reset by the **Edge Function**
  `supabase/functions/admin-lozinka` (Deno; `index.ts` wires supabase-js with the auto-provided
  `SUPABASE_SERVICE_ROLE_KEY`, `logic.ts` = pure handler: CORS, caller JWT → `auth.getUser`, caller
  in `admini`, body `{userId, password}` 6–72 chars, target not an admin, `auth.admin.updateUserById`).
  Client: `lib/admin.ts` (`supabase.functions.invoke`, error codes → Bosnian). The function is
  deployed by hand (README → „Admin ekran“); never put the service role key in the app.
  Tests: `scripts/sql-tests/admin.mjs` (PGlite), `src/lib/adminLozinka.test.ts` (logic.ts + messages).

## Games

Each game has its own notes. Read (and update) only the notes of the game you work on. Paths in
them such as `logic/…` and `view/…` are relative to the game folder; `src/…`, `docs/…`,
`scripts/…`, `supabase/…` and bare migration numbers are relative to the repo root.

| Game | Slug | Notes |
|------|------|-------|
| Eksplozija Blokova | `slozi` | [`src/games/eksplozija-blokova/CODEBASE.md`](src/games/eksplozija-blokova/CODEBASE.md) |
| Šestoboj (all six mini-games) | `sestoboj` | [`src/games/sestoboj/CODEBASE.md`](src/games/sestoboj/CODEBASE.md) |
| Soliter | `soliter` | [`src/games/soliter/CODEBASE.md`](src/games/soliter/CODEBASE.md) |
| Block Escape | `block-escape` | [`src/games/block-escape/CODEBASE.md`](src/games/block-escape/CODEBASE.md) |
| Čuvari čaršije | `cuvari-carsije` | [`src/games/cuvari-carsije/CODEBASE.md`](src/games/cuvari-carsije/CODEBASE.md) |
| Ludi spust | `ludi-spust` | [`src/games/ludi-spust/CODEBASE.md`](src/games/ludi-spust/CODEBASE.md) |
| Šalter | `salter` | [`src/games/salter/CODEBASE.md`](src/games/salter/CODEBASE.md) |
| Sudoku | `sudoku` | [`src/games/sudoku/CODEBASE.md`](src/games/sudoku/CODEBASE.md) |
| Klikeri | `klikeri` | [`src/games/klikeri/CODEBASE.md`](src/games/klikeri/CODEBASE.md) |
| Sevdah | `sevdah` | [`src/games/sevdah/CODEBASE.md`](src/games/sevdah/CODEBASE.md) |
| Ne ljuti se | `ne-ljuti-se` | [`src/games/ne-ljuti-se/CODEBASE.md`](src/games/ne-ljuti-se/CODEBASE.md) |

## Conventions / gotchas

- Always wrap `localStorage` in try/catch (private mode); app must work offline and as guest.
- Supabase calls go through `withTimeout`; errors map to Bosnian messages (`auth/errors.ts`,
  `scoreUtils.scoreSaveErrorMessage`).
- Theme: add colors as CSS variables for both themes; canvas reads theme via `canvasTheme()`.
- Mobile: safe-area insets, portrait, no zoom, `overscroll-behavior: none`.
- Version shown in Settings comes from `package.json` via `__APP_VERSION__`.
- Each task has its own `igra/<game>-<task>` branch + worktree (cloud session: `claude/*`), is
  committed in small finished steps and does not touch the version. It is merged into
  `development` with `--no-ff`; the merge commit carries the version bump + CHANGELOG + README
  "Trenutna verzija" (+ `novosti.ts` if players notice). Rules: `CLAUDE.md`; commands: README →
  „Grane“. Push to `main` = production release, only when asked.
- Files are LF in the working copy (git warns about CRLF conversion; harmless).
