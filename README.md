# Anesove igrice

Kolekcija mobilnih igrica (PWA) u stilu „šareni bombončići“. Vite + React + TypeScript.

Trenutna verzija: **0.23.1** — šta je mijenjano po verzijama piše u [CHANGELOG.md](CHANGELOG.md).

## Igre

| Igra | Folder | Adresa |
|------|--------|--------|
| Eksplozija Blokova | [`src/games/eksplozija-blokova/`](src/games/eksplozija-blokova/) | `/slozi` |
| Šestoboj (dvoboj uživo; imena u [`names.ts`](src/games/sestoboj/names.ts)) | [`src/games/sestoboj/`](src/games/sestoboj/) | `/sestoboj` |
| Soliter | [`src/games/soliter/`](src/games/soliter/) | `/soliter` |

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
aplikaciji u **Postavkama**. **Svaki commit mora povećati verziju** za tačno jedan korak,
zavisno od veličine promjene:

| Promjena | Šta se povećava | Primjer |
|----------|-----------------|---------|
| Sitna promjena ili popravka (boja, tekst, bug) | zadnji broj | `0.1.0` → `0.1.1` |
| Nova mogućnost ili nova igra | srednji broj, zadnji se vraća na 0 | `0.1.3` → `0.2.0` |
| Veliki update (velika prerada, nekompatibilne promjene) | prvi broj, ostali se vraćaju na 0 | `0.4.2` → `1.0.0` |

Postupak za svaki commit:

```bash
npm version patch --no-git-tag-version   # ili minor / major
```

zatim u [CHANGELOG.md](CHANGELOG.md) na vrh dodaj `## [nova.verzija] – datum` s kratkim
spiskom promjena i commitaj `package.json`, `package-lock.json` i `CHANGELOG.md` zajedno s kodom.

Pravilo provjerava git hook [`.githooks/pre-commit`](.githooks/pre-commit)
(skripta [`scripts/check-version.mjs`](scripts/check-version.mjs)): commit se odbija ako
verzija nije povećana za jedan korak, ako `package-lock.json` ima drugu verziju ili ako
CHANGELOG nema zapis za novu verziju. Hook se uključuje sam pri `npm install`
(ili ručno: `git config core.hooksPath .githooks`).

## Grane: `development` i `main`

| Grana | Čemu služi | Vercel |
|-------|------------|--------|
| `development` | sav svakodnevni rad, svaki manji update | *preview* adresa za probu (npr. na telefonu) |
| `main` | samo provjerene verzije koje igrači koriste | produkcija |

**Svaki manji update (na `development`):**

```bash
git switch development
# ... izmjene ...
npm version patch --no-git-tag-version   # ili minor / major
# dopiši CHANGELOG.md pod novom verzijom
git add -A
git commit -m "Kratak opis promjene"
git push origin development
```

Verzija se povećava pri **svakom** commitu i na `development`. Tako svaki push dobija svoj
broj, a u Postavkama na preview adresi se vidi koju verziju trenutno probaš.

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
- Spajanje (`merge`) se ne provjerava hookom, jer ne uvodi nove promjene.
- `--ff-only` znači da `main` samo „sustigne“ `development`. Ako to ne prođe, neko je
  commitao direktno na `main`. Tada prvo spoji `main` u `development`, pa pokušaj ponovo.

## Nalozi i rang-lista (Supabase)

Igrači se prijavljuju samo **korisničkim imenom i lozinkom** (bez emaila). Rezultati se
čuvaju u Supabase bazi, a svaka igra ima rang-listu (top 50, najbolji rezultat po igraču).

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

Pošto nema emaila, „Reset password“ link ne može stići. Lozinku postavlja odrasla osoba u
SQL Editoru (ime pisati malim slovima, uz domenu iz koraka iznad):

```sql
update auth.users
set encrypted_password = crypt('nova_lozinka', gen_salt('bf'))
where email = 'ime@anesove-igrice.local';
```
