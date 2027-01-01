# Anesove igrice

Kolekcija mobilnih igrica (PWA). Vite + React + TypeScript.

Trenutna verzija: **1.12.0** — šta je mijenjano po verzijama piše u [CHANGELOG.md](CHANGELOG.md).

## Igre

| Igra | Folder | Adresa |
|------|--------|--------|
| Eksplozija Blokova | [`src/games/eksplozija-blokova/`](src/games/eksplozija-blokova/) | `/slozi` |
| Šestoboj (dvoboj ili grupa uživo; imena u [`names.ts`](src/games/sestoboj/names.ts)) | [`src/games/sestoboj/`](src/games/sestoboj/) | `/sestoboj` |
| Soliter | [`src/games/soliter/`](src/games/soliter/) | `/soliter` |
| Block Escape | [`src/games/block-escape/`](src/games/block-escape/) | `/block-escape` |
| Čuvari čaršije | [`src/games/cuvari-carsije/`](src/games/cuvari-carsije/) | `/cuvari-carsije` |
| Ludi spust (u izradi) | [`src/games/ludi-spust/`](src/games/ludi-spust/) | `/ludi-spust` |
| Šalter | [`src/games/salter/`](src/games/salter/) | `/salter` |
| Sudoku | [`src/games/sudoku/`](src/games/sudoku/) | `/sudoku` |
| Klikeri | [`src/games/klikeri/`](src/games/klikeri/) | `/klikeri` |
| Sevdah | [`src/games/sevdah/`](src/games/sevdah/) | `/sevdah` |
| Ne ljuti se (u izradi) | [`src/games/ne-ljuti-se/`](src/games/ne-ljuti-se/) | `/ne-ljuti-se` |

Svaka igra živi u svom folderu `src/games/<ime-igre>/` (njen `index.ts` izvozi `GameModule`)
i dodaje se u spisak u [`src/games/registry.ts`](src/games/registry.ts). Bilješke o kodu igre su
u njenom `CODEBASE.md`, a o zajedničkom dijelu u glavnom [`CODEBASE.md`](CODEBASE.md).

## Pokretanje

```bash
npm install      # instalira pakete i uključuje git provjeru verzije (.githooks)
npm run dev      # razvojni server (dostupan i s telefona u istoj mreži)
npm test         # testovi
npm run build    # produkcijski build u dist/
```

Produkcija je na Vercelu ([`vercel.json`](vercel.json) šalje sve rute na `index.html`).

## Verzije i evidencija promjena

Verzija je u `package.json` (oblika `GLAVNA.MANJA.SITNA`, npr. `0.1.0`) i prikazuje se u
aplikaciji u **Postavkama**. Na granama `igra/*` i `claude/*` se ne mijenja: zadatak dobija verziju tek
pri spajanju. **Svaki commit napravljen na `development` mora povećati verziju** za tačno jedan korak,
zavisno od veličine promjene:

| Promjena | Šta se povećava | Primjer |
|----------|-----------------|---------|
| Sitna promjena ili popravka (boja, tekst, bug) | zadnji broj | `0.1.0` → `0.1.1` |
| Nova mogućnost ili nova igra | srednji broj, zadnji se vraća na 0 | `0.1.3` → `0.2.0` |
| Veliki update (velika prerada, nekompatibilne promjene) | prvi broj, ostali se vraćaju na 0 | `0.4.2` → `1.0.0` |

Postupak za svaki commit na `development`:

```bash
npm version patch --no-git-tag-version   # ili minor / major
```

zatim u [CHANGELOG.md](CHANGELOG.md) na vrh dodaj `## [nova.verzija] – datum` s kratkim
spiskom promjena i commitaj `package.json`, `package-lock.json` i `CHANGELOG.md` zajedno s kodom.

Pravilo provjeravaju git hookovi [`.githooks/pre-commit`](.githooks/pre-commit) i
[`.githooks/pre-merge-commit`](.githooks/pre-merge-commit)
(skripta [`scripts/check-version.mjs`](scripts/check-version.mjs)). Na `igra/*` i `claude/*`
odbijaju commit koji mijenja verziju ili CHANGELOG. Na `development` odbijaju `--squash` i commit ako
verzija nije povećana za jedan korak, ako `package-lock.json` ima drugu verziju ili ako
CHANGELOG nema zapis za novu verziju. Izuzetak je commit koji mijenja samo `TODO.md`: on ne
dobija novu verziju. Hookovi se uključuju sami pri `npm install`
(ili ručno: `git config core.hooksPath .githooks`).

## Grane: `igra/*`, `development` i `main`

| Grana | Čemu služi | Vercel |
|-------|------------|--------|
| `igra/<igra>-<zadatak>` | jedan zadatak za jednu igru (`igra/zajednicko-<zadatak>` za zajednički kod) | – |
| `claude/*` | isto, za zadatak iz cloud sesije (ime grane bira Claude) | – |
| `development` | spojeni zadaci, svaki sa svojom verzijom | *preview* adresa za probu (npr. na telefonu) |
| `main` | samo provjerene verzije koje igrači koriste | produkcija |

Na više igara se može raditi istovremeno: svaki zadatak ima svoju granu i svoj folder
(git worktree). Šta koji zadatak smije mijenjati piše u [`CLAUDE.md`](CLAUDE.md).

**1. Početak zadatka** (primjer: novi zvuk u Soliteru), iz glavnog foldera:

```bash
git worktree add -b igra/soliter-zvuk ../igrice-soliter-zvuk development
cp .env.local ../igrice-soliter-zvuk/    # ako postoji; bez njega igraš kao gost
cd ../igrice-soliter-zvuk
npm install
npm run dev -- --port 5181 --strictPort  # svaki folder ima svoj port: 5181, 5182…
```

Novi folder sadrži samo ono što je commitano na `development`. Necommitane promjene i novi
fajlovi iz glavnog foldera se ne prenose.

**2. Rad:** svaku završenu cjelinu commitaj odmah kad proradi (pravila igre, izgled, zvuk,
popravka…), jer svi ti commiti ostaju u historiji i GitHub broji svaki. Ne mijenjaj verziju,
`CHANGELOG.md`, `src/launcher/novosti.ts` ni „Trenutna verzija“ u ovom fajlu.

**3. Spajanje** (jedan zadatak u isto vrijeme). Prvo u folderu zadatka preuzmi ono što je u
međuvremenu spojeno, riješi eventualne konflikte i provjeri da sve radi:

```bash
git merge development
npm install
npm test && npm run build
```

Zatim u glavnom folderu, u kojem nema drugih započetih promjena:

```bash
git switch development
git merge --no-ff --no-commit igra/soliter-zvuk
npm version patch --no-git-tag-version   # ili minor / major
# dopiši CHANGELOG.md, „Trenutna verzija“ u README.md i, ako igrač primijeti promjenu, novosti.ts
npm install
npm test && npm run build
git add package.json package-lock.json CHANGELOG.md README.md src/launcher/novosti.ts
git commit -m "Soliter: novi zvuk (X.Y.Z)"
git push origin development
```

`--no-ff` je obavezan: svi commiti zadatka ostaju u historiji, a commit spajanja nosi verziju.
`--no-commit` ostavlja vrijeme da je upišeš. Git sam pripremi promjene zadatka za commit, pa
ručno dodaješ samo fajlove iz `git add` iznad. Ne koristi `--squash`: od svih commita ostane
jedan, pa se i na GitHub profilu računa kao jedan. Pregled samo po verzijama, bez pojedinačnih
koraka, daje `git log --first-parent --oneline`.

**4. Čišćenje:** kad je commit na `development`, obriši folder i granu zadatka. `-d` odbija
granu koja nije spojena. Za sljedeći zadatak napravi novu granu.

```bash
git worktree remove ../igrice-soliter-zvuk
git branch -d igra/soliter-zvuk
```

**Izdavanje (kad je `development` provjeren i radi):**

```bash
git switch main
git pull
git merge --ff-only development
git push origin main
git switch development
```

Pri spajanju se verzija **ne mijenja ponovo**. `main` dobija tačno onu verziju i one zapise
iz CHANGELOG-a koji su već napravljeni na `development`. Ako se od posljednjeg izdavanja
skupilo više manjih verzija (npr. 0.1.1, 0.1.2, 0.1.3), sve one ulaze u `main` odjednom.

Pravila:

- **Na `main` se ne commita direktno.** Hook to odbija. I hitne popravke idu preko
  `development`, pa se spoje u `main`. Tako se verzije na dvije grane nikad ne sudaraju.
- Hook ne može provjeriti fast-forward. Zato zadaci u `development` idu samo preko `--no-ff`
  (commit spajanja se provjerava), a `main` samo sustiže `development`.
- Commiti se na GitHub profilu pojave tek kad stignu na `main`, dakle poslije izdavanja.
- `--ff-only` znači da `main` samo „sustigne“ `development`. Ako to ne prođe, neko je
  commitao direktno na `main`. Tada prvo spoji `main` u `development`, pa pokušaj ponovo.

## Nalozi i rang-lista (Supabase)

Igrači se prijavljuju samo **korisničkim imenom i lozinkom** (bez emaila). Rezultati se
čuvaju u Supabase bazi, a svaka igra ima rang-listu (top 50, najbolji rezultat po igraču;
za Slagalicu broj pobjeda).

Ako Supabase nije podešen, aplikacija i dalje radi: na ekranu za prijavu piše obavještenje,
a igra se može igrati kao gost (rezultati se ne čuvaju).

### Podešavanje (jednom)

1. **Napravi Supabase projekat.** Otvori <https://supabase.com/dashboard>, klikni
   **New project**, izaberi ime (npr. `anesove-igrice`), lozinku baze i regiju
   (npr. *Central EU (Frankfurt)*). Sačekaj da se projekat pokrene.
2. **Pokreni migraciju.** U projektu otvori **SQL Editor** → **New query**, zalijepi
   cijeli sadržaj datoteke [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   i klikni **Run**. Treba pisati *Success. No rows returned*.
3. **Isključi potvrdu emaila.** **Authentication** → **Sign In / Providers** → **Email**:
   - **Enable Email provider** mora biti uključeno,
   - **Confirm email** **isključi** i klikni **Save**.

   (Adrese su interne, npr. `anes@anesove-igrice.local`, i niko na njih ne prima poštu.
   Ako je potvrda uključena, registracija neće moći da se završi.)
4. **Kopiraj ključeve.** **Project Settings** → **API** (ili **Data API** / **API Keys**):
   kopiraj **Project URL** i **anon public** ključ (ili *publishable* ključ).
   U korijenu projekta napravi `.env.local` (može kopiranjem `.env.example`):

   ```bash
   VITE_SUPABASE_URL=https://tvojprojekat.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

   `.env.local` se ne commita (u `.gitignore` je). **Nikad** ne stavljaj `service_role` ključ ovdje.
5. **Pokreni aplikaciju:** `npm run dev`, otvori adresu koju ispiše, klikni **Novi nalog**
   i napravi prvi nalog.

Za produkcijski build iste dvije varijable treba podesiti i na hostingu (npr. Netlify/Vercel
→ Environment variables) prije `npm run build`.

### Ako registracija javi grešku o adresi

Supabase odbija adrese na „test“ domenama (example.com, `.test`, `.invalid`…). Ako i
`.local` bude odbijen (poruka „Server ne prihvata internu adresu…“), dodaj u `.env.local`:

```bash
VITE_AUTH_EMAIL_DOMAIN=igrice.tvojadomena.ba
```

Može biti bilo koja poddomena domene koju posjeduješ — pošta se nikad ne šalje.
**Ne mijenjaj ovu vrijednost kad ljudi već naprave naloge**, jer se onda ne bi mogli prijaviti.

### Pravila

- Korisničko ime: 3–20 znakova, slova a–z (bez kvačica), brojevi i `_`. Jedinstveno je
  bez obzira na velika i mala slova (`Anes` i `anes` su isto ime).
- Lozinka: bar 6 znakova.
- Zaštita od varanja (osnovna): rezultat mora biti između 0 i 10 000 000, trajanje između
  0 i 24 h; svako može upisati samo svoje rezultate, a niko ih ne može mijenjati ni brisati;
  najviše 10 rezultata u minuti po igraču.
- Nova igra u launcheru treba i svoj red u tabeli `games`:
  `insert into public.games (id, name) values ('slug-igre', 'Ime igre');`

### Zaboravljena lozinka

Pošto nema emaila, „Reset password“ link ne može stići. Najlakše: admin postavi novu lozinku u
aplikaciji (Postavke → Admin → „Lozinka“, vidi [Admin ekran](#admin-ekran-lozinke-i-skriveni-nalozi)).
Bez admin ekrana lozinku postavlja odrasla osoba u SQL Editoru (ime pisati malim slovima, uz
domenu iz koraka iznad):

```sql
update auth.users
set encrypted_password = crypt('nova_lozinka', gen_salt('bf'))
where email = 'ime@anesove-igrice.local';
```

### Skriveni nalozi (npr. „tester“)

Nalog za probu ne treba biti na rang-listama. Skriven nalog se normalno prijavljuje i igra, ali
ga nema ni na jednoj rang-listi, a partija Slagalice u kojoj je igrao ne daje pobjedu nikome
(migracija `0038_skriveni_nalozi.sql`; `tester` je već skriven). Admin to radi u aplikaciji
(Postavke → Admin → „Sakrij“ / „Vrati“), a može i u SQL Editoru:

```sql
-- sakrij
insert into public.skriveni_nalozi (user_id)
select id from public.profiles where lower(username) = 'ime' on conflict do nothing;

-- vrati na rang-liste
delete from public.skriveni_nalozi
where user_id = (select id from public.profiles where lower(username) = 'ime');
```

### Admin ekran (lozinke i skriveni nalozi)

Admin (na početku samo nalog `anes`) u **Postavkama** vidi panel **Admin**: spisak igrača s
pretragom, „Sakrij“ / „Vrati“ (rang-liste) i „Lozinka“ (nova lozinka za igrača koji je zaboravio
svoju). Ostali igrači panel ne vide. Postavlja se jednom:

1. **Migracija.** U SQL Editoru pokreni [`supabase/migrations/0043_admin.sql`](supabase/migrations/0043_admin.sql).
   Napravi tabelu `admini` i u nju doda nalog `anes`. Od tada panel radi, a sakrivanje odmah.
2. **Edge Function za lozinke.** Tuđa lozinka se može promijeniti samo ključem `service_role`, pa
   to radi mala funkcija na Supabase serveru:
   [`supabase/functions/admin-lozinka/`](supabase/functions/admin-lozinka/) (`index.ts` + `logic.ts`).
   Ključ joj Supabase daje sam (tajne `SUPABASE_URL` i `SUPABASE_SERVICE_ROLE_KEY` postoje u
   svakoj funkciji), pa se ništa ne podešava ručno. **Ključ `service_role` nikad ne ide u
   aplikaciju ni u `.env.local`.** Postavljanje s računara (treba Node, Docker ne treba):

   ```bash
   npx supabase login
   npx supabase functions deploy admin-lozinka --project-ref <ref> --use-api
   ```

   `<ref>` je dio adrese projekta `https://<ref>.supabase.co`. Može i u Dashboardu: **Edge
   Functions** → **Deploy a new function** → **Via Editor**, ime `admin-lozinka`, oba fajla pod
   istim imenima. Funkcija sama provjerava token igrača i da je pozivalac u tabeli `admini`.
   Ako „Postavi“ javlja grešku, a u **Edge Functions → admin-lozinka → Logs** piše `Invalid JWT`,
   postavi je ponovo s `--no-verify-jwt` (provjera tokena je ionako u funkciji).
3. **Provjera:** prijavi se kao `anes`, Postavke → Admin → kod nekog igrača „Lozinka“.

Dok funkcija nije postavljena, „Postavi“ kaže da funkcija još nije postavljena na serveru;
sakrivanje radi i bez nje. Lozinka drugog admina se ovdje ne mijenja (svoju admin mijenja u
„Nalog“ → „Promijeni lozinku“). Novi admin, u SQL Editoru:

```sql
insert into public.admini (user_id)
select id from public.profiles where lower(username) = 'ime' on conflict do nothing;
```
