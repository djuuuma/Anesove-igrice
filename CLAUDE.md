# Anesove igrice — upute za rad na projektu

**Prije rada pročitaj [`CODEBASE.md`](CODEBASE.md)** — sažeta mapa koda, arhitekture i baze,
da ne moraš istraživati repozitorij ispočetka. Ažuriraj je kad mijenjaš arhitekturu.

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
