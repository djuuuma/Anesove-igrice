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
- **Nova igra** smije dodati i svoj red u `registry.ts`, u tabelu igara u `README.md` i u
  tabelu u glavnom `CODEBASE.md`, te svoju migraciju (po pravilu iznad).

## Verzija i CHANGELOG (obavezno za svaki commit na `development`)

Na granama `igra/*` **ne mijenjaj** verziju, `CHANGELOG.md`, `src/launcher/novosti.ts` ni
„Trenutna verzija“ u `README.md`: to se upisuje tek pri spajanju. Šta treba upisati, napiši u
poruku commita. Promjenu verzije i `CHANGELOG.md` na tim granama hook odbija.

Svaki commit na `development` (i onaj kojim se spaja zadatak) mora povećati verziju u
`package.json` za tačno jedan korak i upisati promjene u `CHANGELOG.md`. Git hook
`.githooks/pre-commit` (`scripts/check-version.mjs`) odbija commit koji to ne uradi —
nikad ga ne zaobilazi (`--no-verify`).

Izuzetak: commit koji mijenja **samo `TODO.md`** (nova stavka ili izmjena opisa) ne mijenja
verziju ni `CHANGELOG.md`; hook ga pušta, i smije ići direktno na `development`.

- Sitna promjena ili popravka → `npm version patch --no-git-tag-version` (0.1.0 → 0.1.1)
- Nova mogućnost ili nova igra → `npm version minor --no-git-tag-version` (0.1.3 → 0.2.0)
- Veliki update / velika prerada → `npm version major --no-git-tag-version` (0.4.2 → 1.0.0)

Zatim na vrh `CHANGELOG.md` (ispod uvoda) dodaj:

```markdown
## [X.Y.Z] – GGGG-MM-DD

- kratko, na bosanskom: šta je novo / promijenjeno / popravljeno
```

i commitaj `package.json`, `package-lock.json` i `CHANGELOG.md` zajedno s promjenom.
Ažuriraj i „Trenutna verzija“ na vrhu `README.md`, a ako igrač primijeti promjenu, i
`src/launcher/novosti.ts`.

## Grane

- **Svaki zadatak ide na svoju kratku granu `igra/<igra>-<zadatak>`**, napravljenu iz
  najnovijeg `development`, u svom worktreeu. Za zajednički kod: `igra/zajednicko-<zadatak>`.
  Dvije sesije nikad ne mijenjaju fajlove u istom folderu. Ako si već u worktreeu na grani
  drugog imena, preimenuj je prije prvog commita: `git branch -m igra/<igra>-<zadatak>`.
- Priprema worktreea, portovi i tačne komande za spajanje su u `README.md` → „Grane“.
- **Spajanje u `development`:** samo kad korisnik to traži, jedan zadatak u isto vrijeme.
  Prvo u grani zadatka `git merge development`, pa testovi i build. Zatim na
  `development` **obavezno** `git merge --squash igra/<…>`, upiši verziju i promjene,
  ponovo pokreni testove i build i napravi jedan commit. Obično spajanje i fast-forward
  zaobilaze provjeru verzije, pa se za zadatke ne koriste.
- Poslije spajanja se grana i worktree brišu. Novi zadatak kreće iz ažuriranog `development`;
  spojena grana se ne koristi ponovo.
- Direktan commit na `development` je u redu samo za sitnicu koju korisnik tako zatraži,
  kad u tom folderu ne radi druga sesija.
- Na `main` se nikad ne commita direktno (hook to odbija). Ažurira se samo spajanjem:
  `git switch main && git merge --ff-only development`. Tada se verzija ne mijenja ponovo.
- Push na `main` je izdavanje u produkciju (Vercel), pa ga radi samo kad korisnik to traži.
