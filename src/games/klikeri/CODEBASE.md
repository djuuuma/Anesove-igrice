# Game: Klikeri (`src/games/klikeri/`)

Marbles knocked out of a chalk circle. Plan, rules and decisions: `docs/plan-klikeri.md` (Bosnian). Look: dark asphalt,
chalk, and real-looking glass; only the marbles carry colour. Home tile and entrance: `src/launcher/scene/klikeri.ts`,
`src/launcher/uvod/klikeri.ts`.

**Reported to the launcher / DB** (migration `0054_klikeri.sql`):

- finished game vs komšija → `ctx.onGameOver` (`klikeri`): a win reports the sum of the current winning streak (≥ 1000 =
  `POBJEDA`, also `statsWinScore`), a loss 50 per knocked-out marble × difficulty (always < 1000). Two players: nothing.
- solved challenge → `klikeri-izazovi`: total stars. Progress → RPC `klikeri_sync` (on open, after a solved challenge or a
  win, on `online`; signed-in only), then `ctx.onProgressSaved()`. The DB counts wins itself from `scores`.
- badges: `klikeri.pobjede`, `klikeri.zvjezdice` (DB), `klikeri.niz` (reported by the game).

- `index.ts` — GameModule (slug **`klikeri`**, never change). `mount` loads `view/KlikeriApp` with `import()`, so only
  `index.ts`, `sacuvano.ts` and the rules they need are in the main bundle.
- `logic/` (pure, tested), units = board 390 × 552:
  - `fizika.ts`: fixed step 1/240 s, **only + − × ÷ and sqrt**, so a shot must end the same on every phone. Never add
    `Math.sin`, `atan2`, `pow`. Walls (thick lines), grass (circles), slope. `doKraja` = simulate until everything rests.
  - `udarac.ts`: drag → direction and strength. `partija.ts`: 14 marbles, first to 7; you always shoot from the line and
    may slide along it; any knock-out = shoot again; the waiting player's marble is out of play (`van`). `uZapis` /
    `izZapisa` = saved game (checked; the score is recomputed from the marbles).
  - `protivnik.ts`: the opponent tries 4 / 9 / 24 shots with the same physics, picks the best and adds a shaky hand.
    `razmisli` is a generator, run in pieces between frames. Measured computer vs computer (100 games each): whoever
    starts wins 49–53 %, hits 35 / 53 / 78 %, a game lasts 28 / 18 / 11 shots; „lako“ beats „srednje“ 6 %, „srednje“
    beats „tesko“ 13 %. Changing `TRENJE`, `ODBIJANJE` or the rules changes all of this and may break challenges.
  - `bodovi.ts` (points and streak), `izazov.ts` (challenge: par = 3 stars, +1, +2; black marbles must stay),
    `napredak.ts` (best stars and shots per level, merged separately), `uskladjivanje.ts` (when to sync).
- `levels/izazovi.ts`: 40 challenges, 10 per yard (škola, garaže, park, čaršija). **Never change a released level.**
  `rjesenja.ts` = a 3-star solution for each, used only by the test. New selection:
  `node scripts/build_klikeri.mjs [--seed n] [--sekundi 50] [--upisi]` (writes only with `--upisi`).
- `vrste.ts`: 24 marbles of the bag (look only; the index is saved, so only append) and what unlocks each. The bag is always
  computed from wins and stars, never stored.
- `sacuvano.ts`: localStorage `klikeri.{napredak,partija,postavke}.<id|gost>`; `hasSavedRun`.
- `net/napredak.ts`: the RPC, only while the same player is still signed in.
- `view/` (classes `kl-`):
  - `KlikeriApp.ts` (screens, saving, scores) → `Meni`, `Krug` (vs komšija or two players), `Spisak` + `Izazov`, `Kesa`;
    `panel.ts` = end and question panels.
  - `Platno.ts`: the **one** canvas shared by all screens; each screen gives it a `Prizor`. A frame is drawn only when
    requested (`zakazi`): **0 draws while the player thinks**. Slow frames lower the quality (`klikeri.kvalitet`, kept for 7
    days). Handles a lost WebGL context.
  - `staklo.ts`: WebGL2, three draw calls (ground, shadows, all marbles instanced). The coloured sheets inside the glass are
    integrated exactly per step (`list`), so there is no banding and few steps are enough. `rezerva.ts`: Canvas 2D when there is
    no WebGL2. `tlo.ts` / `nacrtaj.ts`: ground and chalk, painted once into a texture.
  - `Stol.ts`: runs the physics on screen, rolls the marbles, aiming, chalk dust.
  - The result of a shot is computed and saved **at the moment of the shot** (`Krug.pucaj`), so leaving mid-roll cannot undo it.
- `zvuk.ts`: Web Audio, no files. `font/`: Gabarito (OFL) subset; the file name must contain `latin`, or the PWA does not
  cache it.
