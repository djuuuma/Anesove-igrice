# Anesove igrice — upute za rad na projektu

**Prije rada pročitaj [`CODEBASE.md`](CODEBASE.md)** (zajednički dio: launcher, baza, pravila)
**i `src/games/<igra>/CODEBASE.md`** za igru na kojoj radiš. To je sažeta mapa koda, da ne
moraš istraživati repozitorij ispočetka. Kad mijenjaš arhitekturu, ažuriraj onaj fajl na koji
se promjena odnosi: detalji igre idu samo u fajl te igre.

## Granice između igara

Na više igara se radi istovremeno, pa zadatak za jednu igru mijenja samo:

- njen folder `src/games/<igra>/` (Šestoboj sa svih šest mini-igara je jedna igra) i
- fajlove samo te igre u `docs/`, `mockups/`, `scripts/` i `supabase/seed/`.

Igra nikad ne uvozi kod druge igre; zajednički kod ide u `src/lib/`.

- **Zajednički kod** (`src/lib`, `src/launcher`, `src/auth`, `src/games/types.ts`,
  `src/games/registry.ts`, konfiguracija i paketi): ako ga igra treba mijenjati, to je
  odvojena, mala promjena koja se završi prva. Ostali zadaci je zatim preuzmu.
- **Baza:** migracije imaju jedan zajednički niz brojeva i jednu živu bazu. Samo jedna sesija
  u isto vrijeme priprema ili primjenjuje migraciju. Prije toga provjeri najnoviji
  `development` i uzmi sljedeći slobodan broj. Ako ne znaš radi li neko drugi na
  migraciji, pitaj korisnika.

## Verzija i CHANGELOG (obavezno za svaki commit)

Svaki commit mora povećati verziju u `package.json` za tačno jedan korak i upisati promjene
u `CHANGELOG.md`. Git hook `.githooks/pre-commit` (`scripts/check-version.mjs`) odbija commit
koji to ne uradi — nikad ga ne zaobilazi (`--no-verify`).

- Sitna promjena ili popravka → `npm version patch --no-git-tag-version` (0.1.0 → 0.1.1)
- Nova mogućnost ili nova igra → `npm version minor --no-git-tag-version` (0.1.3 → 0.2.0)
- Veliki update / velika prerada → `npm version major --no-git-tag-version` (0.4.2 → 1.0.0)

Zatim na vrh `CHANGELOG.md` (ispod uvoda) dodaj:

```markdown
## [X.Y.Z] – GGGG-MM-DD

- kratko, na bosanskom: šta je novo / promijenjeno / popravljeno
```

i commitaj `package.json`, `package-lock.json` i `CHANGELOG.md` zajedno s promjenom.
Ažuriraj i „Trenutna verzija“ na vrhu `README.md`.

## Grane

- Sav rad i svi commiti idu na granu `development`. Na `main` se nikad ne commita direktno
  (hook to odbija).
- `main` se ažurira samo spajanjem: `git switch main && git merge --ff-only development`.
  Pri spajanju se verzija ne mijenja ponovo.
- Push na `main` je izdavanje u produkciju (Vercel), pa ga radi samo kad korisnik to traži.
