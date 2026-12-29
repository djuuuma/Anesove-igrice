# Game: Sevdah (`src/games/sevdah/`)

You sing **into the microphone**: the melody flows down the screen as a silk band, left/right is pitch, and a ball shows where
your voice is. What you sing in tune turns into embroidery. (Until 1.7.0 the finger was the voice; the owner wanted real singing.) Plan, rules and decisions: `docs/plan-sevdah.md` (Bosnian). Look: crimson
damask, apricot silk, roses. Home tile and entrance: `src/launcher/scene/sevdah.ts`, `src/launcher/uvod/sevdah.ts`.

**Reported to the launcher / DB** (migration `0055_sevdah.sql`):

- finished song → `ctx.onGameOver` (`sevdah`): score = **sum of the best merak of every song** (0–1000 each), not of this song.
- progress → RPC `sevdah_sync` (on open, after a better merak, on `online`; signed-in only), then `ctx.onProgressSaved()`.
  Only the merak goes to the account; the embroidery (`vez`, which 0.08 s steps were hit) stays on the device.
- badges: `sevdah.pjesme`, `sevdah.merak` (DB), `sevdah.bez-daha` (reported by the game at ≥ 980).

- `index.ts` — GameModule (slug **`sevdah`**, never change). `mount` loads `igra.ts` → `view/SevdahApp` with `import()`; only
  `index.ts` and the logo are in the main bundle.
- `pjesme/` — 16 songs; `index.ts` = order on screen: by genre (`ZANROVI` in `logic/pjesma.ts`), easier first inside a genre.
  **Never change a released `id`.** `poznate.ts` = notes and lyrics from the LilyPond scores in English Wikipedia articles;
  `zbirka.ts` = notes from John Chambers' ABC collection (trillian.mit.edu). Each header lists every deviation from the source,
  and pitch and onset of every note were compared with the source by script. **Never add a melody or lyrics from memory or without
  a checked source**, and only songs that are traditional or long out of copyright: the app and the repo are public. `izvor` is
  shown to the player.
- `logic/` (pure, tested):
  - `pjesma.ts`: song format → `razvij()` = phrases, notes, syllables, chords in seconds. A syllable is
    `[text, beats, tones]`; `Bb4:2` = two parts long, `~` = trill, `-` = breath. `strofe(melody, ...verses)` puts several
    verses on one melody and throws if syllables and notes do not match. `taktovi` = changing metre, `ton` = transposition
    (written notes stay as in the source). `visina(f, t)` = pitch curve with slides and trills. `\u00a0` = space inside one syllable.
  - `sluh.ts`: how the game hears. `visinaIzUzorka` = McLeod pitch detection on 40 ms at ~12 kHz; `odstupa` ignores octaves;
    `tacnostGlasa`: ≤ 0.7 semitones clean, ≥ 2.2 nothing. `Glas` smooths readings, bridges consonants, and takes its noise threshold
    from the intro. `Slusalac` compares six possible delays (30–380 ms; no API reports it) and keeps the one that fits best.
    `pomakZaGlas` transposes the song (−6…5) to the tone the player held for „aaa“.
  - `merak.ts`: average accuracy over sung time (silence = 0), verdicts. `napredak.ts`: best per song, saved
    and merged. `uskladjivanje.ts`: when to sync.
- `zvuk/` (Web Audio, no files): `izvodjac.ts` = `Instrumenti` (saz = Karplus-Strong strings computed once per tone; voice = two
  oscillators through three formants, vowel from the syllable; or violin) and `Izvodjac` (the clock, scheduling 0.6 s ahead,
  sleep 1.5 s after the song stops). `smjena.ts` (tested) = voice and violin take turns line by line,
  changing only in a breath. Without sound the song still runs, on the browser clock. `pratnja.ts` = what the saz plays;
  patterns per metre (2, 3, 4, 6, 7), slow songs get four strokes per beat. `sat.ts` = audio clock smoothed by the browser clock, so the band does not jitter.
  - `mikrofon.ts`: own `AudioContext`; the sound is never stored or sent. `otvori()` returns null or why it cannot listen
    (`zabranjen`, `nema`, `nepodrzan`). Muted in a pause, closed on the song list and when the app is hidden. iPhone needs
    `audioSession.type = 'play-and-record'`.
- `view/` (classes `sv-`):
  - `SevdahApp.ts` (screens, saving, scores) → `Spisak` (songs as towels), `Pjevanje` (start, „aaa“, singing, listening, pause,
    microphone errors), `Kraj`. **What the player hears:** through the speaker only the saz (the microphone would score the melody
    instead of the player), in headphones the melody too, quietly; „Poslušaj prvo“ plays it in full. The intro gives the first tone.
    A song above F5 (`najvise > 8`) is played an octave lower.
  - `Traka.ts`: the band is painted in half-screen tiles, in three layers (silk, empty, embroidered). A frame only places tiles,
    copies what was just sung well and draws the roses that are growing. Draws only while a song runs: **0 frames otherwise**.
  - `natpisi.ts` (tested): which side of the band each syllable stands on, for the whole song at once, so that nothing overlaps.
  - `vez.ts`: the embroidered picture of a whole song. `izgled.ts`: colours, rose, leaf, damask.
- `sacuvano.ts`: localStorage `sevdah.{napredak,glas,slusalice}.<id|gost>` (`glas` = comfortable tone, semitones from A4). `net/napredak.ts`: the RPC.
- `font/`: Yeseva One and Alegreya Sans (OFL) subsets; the file name must contain `latin`, or the PWA does not cache it. A new
  song may need letters that are not in the subset.

**Measured** (2026-12-29, Chromium, synthetic singers fed in as the microphone; none of this is a real voice or phone): in „Kalinka“
exact 99 %, ordinary (±0.6 semitone drift, vibrato, late) 97 %, weak (±1.6) 76 %, one held tone 10 %, silence 0 %; ordinary gets
95–98 % in the 10 songs tried. Voice and violin are within 2 cents of the written tone in all songs, peak level ≤ 0.88. Script per frame at 6× slower CPU, listening included: 2.5 ms median, 4.9 ms 95 %.
Not measured: a real phone, echo from the speaker, Bluetooth delay.

To test singing, replace `navigator.mediaDevices.getUserMedia` with oscillators driven by the pitch the band asks for. The headless
shell has no microphone API; permission tests need full Chromium (`--headless=new --use-fake-device-for-media-stream`).
When testing with Playwright on the dev server, restart it after editing: Vite then serves changed modules as `…?t=…`, and a test
that imports the plain address patches a second copy.
