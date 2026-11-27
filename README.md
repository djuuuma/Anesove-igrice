# Anesove igrice

Kolekcija mobilnih igrica (PWA) u stilu „šareni bombončići“. Vite + React + TypeScript.

```bash
npm install
npm run dev      # razvojni server (dostupan i s telefona u istoj mreži)
npm test         # testovi
npm run build    # produkcijski build u dist/
```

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
