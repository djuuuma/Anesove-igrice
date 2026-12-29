# Game: Sevdah (`src/games/sevdah/`)

You sing with a finger: the melody flows down the screen as a silk band and the finger's left/right position is the pitch of
the voice. What you sing well turns into embroidery. Plan, rules and decisions: `docs/plan-sevdah.md` (Bosnian). Look: crimson
damask, apricot silk, roses. Home tile and entrance: `src/launcher/scene/sevdah.ts`, `src/launcher/uvod/sevdah.ts`.

**Reported to the launcher / DB** (migration `0055_sevdah.sql`):

- finished song → `ctx.onGameOver` (`sevdah`): score = **sum of the best merak of every song** (0–1000 each), not of this song.
- progress → RPC `sevdah_sync` (on open, after a better merak, on `online`; signed-in only), then `ctx.onProgressSaved()`.
  Only the merak goes to the account; the embroidery (`vez`, which 0.08 s steps were hit) stays on the device.
- badges: `sevdah.pjesme`, `sevdah.merak` (DB), `sevdah.bez-daha` (reported by the game at ≥ 980).

- `index.ts` — GameModule (slug **`sevdah`**, never change). `mount` loads `igra.ts` → `view/SevdahApp` with `import()`; only
  `index.ts` and the logo are in the main bundle.
- `pjesme/` — the songs, `index.ts` = order on screen, easy → hard (measured, see below). **Never change a released `id`.**
  - `kuhac.ts`: ten real folk songs, copied note by note from the page images of Franjo Š. Kuhač, „Južno-slovjenske narodne
    popievke“ (Zagreb 1879–1881, public domain by age; archive.org `junoslovjenskena00kuha`). The header lists the only
    deviations. **Never add a melody or lyrics from memory or from the web without a checked source**; `izvor` is shown to the
    player. `vrsta` says „sevdalinka“ only where a source calls it that (Jahorina), otherwise „narodna iz …“.
  - `niz-miljacku.ts`: written for this game, and says so.
- `logic/` (pure, tested):
  - `pjesma.ts`: song format → `razvij()` = phrases, notes, syllables, chords in seconds. A syllable is
    `[text, beats, tones]`; `Bb4:2` = two parts long, `~` = trill, `-` = breath. `strofe(melody, ...verses)` puts several
    verses on one melody and throws if syllables and notes do not match. `taktovi` = changing metre, `ton` = transposition
    (written notes stay as in the source). `visina(f, t)` = pitch curve with slides and trills.
  - `merak.ts`: accuracy (≤ 20 px clean, ≥ 52 px nothing), average over sung time, verdicts. `napredak.ts`: best per song, saved
    and merged. `uskladjivanje.ts`: when to sync.
- `zvuk/` (Web Audio, no files): `izvodjac.ts` = `Instrumenti` (saz = Karplus-Strong strings computed once per tone; voice = two
  oscillators through three formants, vowel from the syllable; or violin) and `Izvodjac` (the clock, scheduling 0.6 s ahead,
  sleep 1.5 s after the song stops). `smjena.ts` (tested) = who carries each phrase: by default voice and violin take turns line by
  line, changing only in a breath; the player can pick just one. Without sound the song still runs, on the browser clock. `pratnja.ts` = what the saz plays;
  slow songs get four strokes per beat. `sat.ts` = audio clock smoothed by the browser clock, so the band does not jitter.
- `view/` (classes `sv-`):
  - `SevdahApp.ts` (screens, saving, scores) → `Spisak` (songs as towels), `Pjevanje` (start, singing, listening, pause), `Kraj`.
  - `Traka.ts`: the band is painted in half-screen tiles, in three layers (silk, empty, embroidered). A frame only places tiles,
    copies what was just sung well and draws the roses that are growing. Draws only while a song runs: **0 frames otherwise**.
  - `natpisi.ts` (tested): which side of the band each syllable stands on, for the whole song at once, so that nothing overlaps.
  - `vez.ts`: the embroidered picture of a whole song. `izgled.ts`: colours, rose, leaf, damask.
- `sacuvano.ts`: localStorage `sevdah.{napredak,boja}.<id|gost>` (`boja` = `oboje` when nothing is saved). `net/napredak.ts`: the RPC.
- `font/`: Yeseva One and Alegreya Sans (OFL) subsets; the file name must contain `latin`, or the PWA does not cache it. A new
  song may need letters that are not in the subset.

**Measured** (2026-12-29, Chromium): an exact finger gets 100 %, 40 px off gets 38 %. A simulated average player gets 88–94 %, but
78 % in the two fast songs (Dva su cvijeta, Udaralo): speed makes a song hard, not ornaments. Voice and violin are within 2 cents
of the written tone, peak level 0.80. Script per frame at 6× slower CPU: 2.2 ms median, 4.0 ms 95 %. Not measured: a real phone.

When testing with Playwright on the dev server, restart it after editing: Vite then serves changed modules as `…?t=…`, and a test
that imports the plain address patches a second copy.
