# Plan: dnevni izazov (zajedničko)

> **Zamijenjeno 2026-12-24:** izazov je sada jedna igra s konkretnim ciljem i XP nagradom, vidi
> [`plan-dnevni-cilj.md`](plan-dnevni-cilj.md). Ovaj plan opisuje stari kod koji je još u Soliteru i
> Block Blastu (do čišćenja iz `TODO.md`).

Svaki dan svi igrači dobiju isti izazov: istu podjelu u Soliteru (Klasični i Spider) i isti
početak u Eksploziji Blokova. Rezultati idu na dnevnu rang-listu, odvojenu od običnih rekorda.

**Status (2026-12-19): sva tri koraka su spojena — zajednički dio i baza 0049 u 0.51.0,
Soliter u 0.52.0, Eksplozija u 0.53.0. Dugme „Završi“ iz ovog plana se u igrama zove „Kraj“.**
Odluke iz §13 su potvrđene onako kako su predložene. Stavka „Zajedničko: dnevni izazov“
iz `TODO.md`. Plan Solitera
(`docs/plan-soliter.md`) i plan Block Escapea izazov vode kao „nije u prvoj verziji“; ovaj
dokument to ne mijenja.

## 1. Ukratko

- **Igre:** Soliter Klasični, Soliter Spider (jedna etapa) i Eksplozija Blokova (§2).
- **Dan** se mijenja u ponoć po sarajevskom vremenu. **Seed** se računa iz datuma i ID-a igre (§3).
- **Jedan pokušaj po igri dnevno.** Računa se prvi završeni pokušaj (§4).
- **Rezultati** idu u novu tabelu `dnevni_rezultati`, ne u `scores`, pa obični rekordi, kartice i
  statistika ostaju kakvi jesu (§5, §6).
- **Dnevna rang-lista** po igri za danas i juče, bez skrivenih naloga (§7).
- **Gost** igra isti izazov, ali rezultat ostaje samo na uređaju (§8).
- **Ulaz:** traka „Dnevni izazov“ na početnom ekranu i nova stranica `/dnevni` (§9).

## 2. Igre i pravila izazova

| Igra (ID rezultata) | Šta je isto za sve | Kraj pokušaja | Napomena |
|---|---|---|---|
| Soliter Klasični (`soliter`) | cijela podjela: `deal(seed)` | pobjeda ili „Završi“ | Pravila i bodovi kao inače (po jedna karta, pobjeda ≥ 1000). Podjela ne mora biti rješiva, ali je svima ista. |
| Soliter Spider (`soliter-spider`) | podjela prve etape (1 boja) | pobjeda u etapi ili „Završi“ | Samo jedna etapa, bez nastavka u seriju. Pravila prve etape: 2 poništavanja, 5 savjeta. Bodovi = bodovi te etape. |
| Eksplozija Blokova (`slozi`) | prazna tabla i prvi set komada: `newGame(seed)` | nijedan komad ne staje ili „Završi“ | Kasniji komadi zavise od table igrača (§2.1). |

U izazovu nema dugmeta „Nova igra“ ni „Ispočetka“. Umjesto njega je „Završi“: pokušaj se
zaključuje s trenutnim bodovima (uz potvrdu). Izlaz iz igre ne prekida pokušaj; igrač ga kasnije
nastavlja, kao i sada.

**Nisu u prvoj verziji:** Soliter „Tri karte“ i „Spider 2 boje“ (još nisu spojeni u `development`;
dodaju se kasnije istim putem, samo novi ID u listi), Block Escape (nivoi su unaprijed napravljeni,
nema seeda), Šestoboj i kvizovi (pitanja, ne podjela), Čuvari čaršije i Ludi spust.

### 2.1 Eksplozija: isti početak ili isti niz komada

`generateTray(board, rng, moves)` gleda popunjenost table i bira samo set koji staje na tablu.
Zato isti seed daje svima isti prvi set, a poslije nekoliko poteza igrači dobijaju različite komade.

- **A (prijedlog): isti seed.** Logika igre se ne mijenja. U igri piše „Svi kreću od istih komada“.
  Sreća s komadima kasnije nije ista za sve, ali je raspodjela ista kao u običnoj partiji.
- **B: isti niz za sve.** Komadi se vuku iz niza koji ne gleda tablu. Tada nestaje garancija da set
  staje i prilagođavanje težine, pa je to nova varijanta pravila, s novom verzijom zapisa i dosta
  posla u `logic/game.ts`.

## 3. Dan i seed

- **Dan** je datum u zoni `Europe/Sarajevo`, oblik `GGGG-MM-DD`. Izazov se mijenja u ponoć po
  sarajevskom vremenu, i ljeti i zimi.
  - Klijent: `new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Sarajevo', year: 'numeric',
    month: '2-digit', day: '2-digit' }).format(new Date())`, što daje npr. `2026-12-18`.
  - Server: `(now() at time zone 'Europe/Sarajevo')::date`.
- **Seed** je 32-bitni FNV-1a hash teksta `dnevni:v1:<dan>:<igra>`. Igre već primaju takav broj:
  `deal(seed)` u Soliteru i `newGame(seed)` u Eksploziji, oba preko `Rng` iz `src/lib/rng.ts`.
  ID igre je u tekstu, pa Klasični i Spider ne dijele seed.

```ts
// src/lib/dnevni.ts (skica)
export const DNEVNE_IGRE = ['soliter', 'soliter-spider', 'slozi'] as const;

export function danas(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Sarajevo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

export function dnevniSeed(dan: string, igra: string): number {
  let h = 0x811c9dc5;
  for (const ch of `dnevni:v1:${dan}:${igra}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h | 0;
}
```

- **`v1` u tekstu:** ako se ikad promijeni način dijeljenja (`deal`, `generateTray`), isti dan bi
  na dvije verzije aplikacije dao različite podjele. Takva promjena ide uz `v2`, i to od sljedećeg dana.
- **Seed nije tajna.** Formula je u kodu, pa se buduća podjela može izračunati unaprijed. Za
  porodičnu aplikaciju to prihvatamo; i obične rezultate šalje klijent bez provjere na serveru.
- **Pogrešan sat na uređaju** daje podjelu drugog dana. Server prima rezultat samo za danas i juče
  (§6), pa takav rezultat odbije, a igra pokaže poruku.

## 4. Pokušaji

- **Jedan pokušaj po igri dnevno.** Na listu ide prvi završeni pokušaj.
- Na uređaju: pokušaj se čuva pod ključem izazova (§8). Dok nije završen, otvaranje izazova ga
  nastavlja. Kad je završen, izazov za taj dan pokazuje samo rezultat.
- U bazi: primarni ključ `(user_id, igra, dan)` i `on conflict do nothing`. Drugi poslani rezultat
  za isti dan se ne upisuje, ni s drugog uređaja.
- **Rupa koju svjesno ostavljamo:** na drugom uređaju (ili poslije brisanja podataka) ista podjela
  se može otvoriti ponovo dok prvi pokušaj nije završen. Stroža varijanta: server bilježi početak
  pokušaja (red bez bodova), a kasniji rezultat samo popuni taj red. To traži internet na početku
  i jednu funkciju više, pa je predlažemo tek ako se pokaže potrebnom.
- **Ponoć:** pokušaj pripada danu svog seeda, koji se čuva u zapisu. Partija započeta prije
  ponoći i završena poslije ide na prethodni dan; zato server prima i jučerašnji dan. Nezavršeni
  pokušaj od juče se poslije ponoći više ne nudi i briše se.

## 5. Bodovi i čuvanje: novi ID-evi ili nova tabela

| | Novi ID u `games` (npr. `soliter-dnevni`) + tabela `scores` | Nova tabela `dnevni_rezultati` |
|---|---|---|
| Lista po danu | nova funkcija filtrira `created_at`; partija završena poslije ponoći upadne u pogrešan dan | dan je kolona, tačno |
| Jedan rezultat dnevno | ne može se nametnuti (`scores` prima sve, do 10 u minuti) | primarni ključ |
| Lični rekordi, kartice, statistika | dnevni rezultati postaju nova „igra“ u `personal_bests` i u postavkama, pa launcher treba izuzetke | ostaju netaknuti |
| Modovi u launcheru | treba novi mod ili izuzetak u `scoreIds` | ništa |
| Posao | manja migracija, ali više izuzetaka u launcheru | tabela, dvije funkcije, PGlite test |

**Prijedlog: nova tabela.** Bodovi se računaju isto kao u običnoj partiji te igre. Dnevni rezultat
ne ulazi u obične rekorde ni na običnu rang-listu, a obična partija ne ulazi u izazov.

## 6. Baza (skica migracije)

Broj se bira pri izradi: sljedeći slobodan na najnovijem `development`, uz pitanje korisniku radi
li neko drugi na migraciji. U trenutku pisanja na `development` je najveći `0040`, `0039` je
rezervisan, a `0046` koristi grana Soliter modova. Naziv: `00NN_dnevni_izazov.sql`.

```sql
create table if not exists public.dnevni_rezultati (
  user_id     uuid not null references auth.users (id) on delete cascade,
  igra        text not null references public.games (id)
              check (igra in ('soliter', 'soliter-spider', 'slozi')),
  dan         date not null,
  score       integer not null check (score between 0 and 10000000),
  duration_ms integer not null check (duration_ms between 0 and 86400000),
  created_at  timestamptz not null default now(),
  primary key (user_id, igra, dan)
);

alter table public.dnevni_rezultati enable row level security;
revoke all on public.dnevni_rezultati from anon, authenticated;
grant select on public.dnevni_rezultati to authenticated;
-- Igrač direktno čita samo svoje redove (traka na početnom ekranu); upis ide samo kroz funkciju.
create policy "dnevni: svoji redovi" on public.dnevni_rezultati
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.upisi_dnevni_rezultat(
  p_igra text, p_dan date, p_score integer, p_duration_ms integer
) returns boolean            -- true = upisan, false = za taj dan već postoji
language plpgsql
security definer             -- namjerno: tabela nema insert za klijenta
set search_path = ''
as $$
declare
  v_danas date := (now() at time zone 'Europe/Sarajevo')::date;
begin
  if (select auth.uid()) is null then
    raise exception 'nije prijavljen';
  end if;
  if p_dan not between v_danas - 1 and v_danas then
    raise exception 'pogresan dan';
  end if;
  insert into public.dnevni_rezultati (user_id, igra, dan, score, duration_ms)
  values ((select auth.uid()), p_igra, p_dan, p_score, p_duration_ms)
  on conflict (user_id, igra, dan) do nothing;
  return found;
end;
$$;
```

- Provjere bodova i trajanja su iste kao u `scores` (check), a lista igara je u checku kolone.
  Nova igra u izazovu = nova migracija koja proširi check.
- Igrač nema `update` ni `delete`, kao ni u `scores`.
- Funkcije: `revoke all … from public, anon` i `grant execute … to authenticated`.
- Migracija mora biti idempotentna (`if not exists`, `create or replace`, `drop policy if exists`)
  i kompatibilna unazad: stara aplikacija tabelu ne vidi.
- Skice iz §6 i §7 su 2026-12-18 probane u PGlite-u, nad svim migracijama do `0040` (privremeni
  test, nije u repou). Prolazi sljedeće: drugi upis istog dana vraća `false`, a stari dan i igra
  van liste se odbijaju. Jučerašnji dan se prima. Lista preskače skriveni nalog, igrač direktno
  vidi samo svoje redove, a direktan insert je zabranjen.

## 7. Dnevna rang-lista

```sql
create or replace function public.get_dnevna_rang_lista(
  p_igra text, p_dan date default null, p_limit integer default 50
) returns table (
  rank bigint, user_id uuid, username text, score integer, duration_ms integer, achieved_at timestamptz
)
language sql
stable
security definer -- namjerno: čita rezultate svih igrača za jedan dan
set search_path = ''
as $$
  select
    rank() over (order by r.score desc, r.duration_ms asc)::bigint,
    r.user_id, p.username, r.score, r.duration_ms, r.created_at
  from public.dnevni_rezultati r
  join public.profiles p on p.id = r.user_id
  where r.igra = p_igra
    and r.dan = coalesce(p_dan, (now() at time zone 'Europe/Sarajevo')::date)
    and not exists (select 1 from public.skriveni_nalozi h where h.user_id = r.user_id)
    and (select auth.uid()) is not null
  order by r.score desc, r.duration_ms asc, r.created_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
```

- Isti oblik kao `get_leaderboard` iz `0038`: skriveni nalozi se preskaču, neprijavljeni ne dobija
  ništa, najviše 100 redova.
- **Poredak:** više bodova, pa kraće vrijeme, pa ko je prije završio. Svaki igrač ima tačno jedan
  red po danu, pa `distinct on` nije potreban.
- Klijent: `fetchDailyLeaderboard(igra, dan)` u `src/lib/scores.ts` vraća `LeaderboardRow[]`,
  kao i postojeće liste.
- Lista pokazuje **danas** i **juče**. Starije liste ostaju u bazi, ali se u prvoj verziji ne prikazuju.

## 8. Gost i rad bez interneta

- **Gost** (Supabase nije podešen) igra isti izazov po istim pravilima. Rezultat ostaje na uređaju,
  a umjesto liste piše „Prijavi se da uđeš na dnevnu listu“. Rang-lista gostu ionako nije dostupna.
- **Zapis na uređaju:** svaka igra ima svoj ključ, u svom prefiksu, po igraču:
  - Soliter: `<mod>.dnevni.<igrač|gost>`;
  - Eksplozija: `slozi.dnevni.<igrač|gost>`.

  Zapis je `{ dan, run }` dok traje i `{ dan, score, durationMs }` kad je završen. Postoji samo
  jedan dan; stariji zapis se briše. Obični ključ partije (`…run…`) se ne dira, pa izazov ne
  prekida običnu partiju, a „Nastavi“ na početnom ekranu i dalje znači običnu partiju.
- **Bez interneta:** izazov se igra normalno. Igra rezultat javi kroz `onGameOver`, kao i sada, a
  slanje radi launcher. Ako slanje ne uspije, `Play.tsx` rezultat stavi u svoj red
  `dnevni.neposlano.<igrač>` i ponovo ga pošalje pri sljedećem otvaranju početnog ekrana. Server
  prima i jučerašnji dan, pa rezultat stigne ako se pošalje do sljedeće ponoći; stariji se iz reda
  briše. Sada launcher nema red za neposlane rezultate; ovo je mali, zaseban red samo za izazov.
  Launcher ne čita ključeve igara, a igre ne čitaju ovaj red.

## 9. Ulaz u igru (izgled)

- **Početni ekran:** traka iznad kartica: „Dnevni izazov · 18. 12.“ i tri mala dugmeta s logoima
  (Klasični, Spider, Eksplozija). Stanje po igri: „Igraj“ ili „✔ 1.240“ (uz „čeka slanje“ dok je
  rezultat u redu iz §8). Dodir na naslov otvara `/dnevni`. Stanje se čita iz vlastitih redova u
  bazi (RLS) i iz reda neposlanih rezultata. Nedovršen pokušaj traka ne prepoznaje; igra ga sama
  nastavi kad se izazov otvori.
- **Stranica `/dnevni`:** kartice za tri igre, „Danas“ / „Juče“, lista (mjesto, ime, bodovi, vrijeme)
  s istaknutim vlastitim redom i „Novi izazov za 5 h 12 min“.
- **U igri:** iznad table piše „Dnevni izazov · 18. 12.“. Nema „Nova igra“, ima „Završi“. Na kraju:
  bodovi i „Rezultat je na dnevnoj listi“ (ili „Rezultat se šalje čim bude interneta“).
- Pokretanje: `/<slug>?dnevni=<igra>`, npr. `/soliter?dnevni=soliter-spider`. `Play.tsx` provjeri da je
  `igra` u `DNEVNE_IGRE` i u `scoreIds(game)` i igri preda dan kroz kontekst (§10).
- Meniji igara (izbor moda Solitera, početni ekran Eksplozije) u prvoj verziji **nemaju** svoje
  dugme za izazov; ulaz je jedan, na početnom ekranu.

## 10. Promjene po fajlovima i redoslijed

1. **Zajedničko** (`igra/zajednicko-dnevni-izazov`, ide prvo):
   - `src/lib/dnevni.ts` (+ test): `DNEVNE_IGRE`, `danas`, `dnevniSeed`;
   - `src/lib/scores.ts`: `saveDailyResult(igra, dan, result)` (poziva `upisi_dnevni_rezultat`),
     `fetchDailyLeaderboard`, `fetchMyDaily(dan)`;
   - `src/games/types.ts`: `GameContext.dnevni: { dan: string; igra: string } | null` i
     `GameResult.dnevni?: string` (dan);
   - `src/launcher/Play.tsx`: čita `?dnevni=`, puni `ctx.dnevni`, a rezultat s `dnevni` šalje kroz
     `saveDailyResult` umjesto `saveScore`; neuspjelo slanje ide u red neposlanih (§8);
   - `src/launcher/Home.tsx`, `styles.css`, nova `src/launcher/Dnevni.tsx` i ruta `/dnevni` u `src/main.tsx`;
   - migracija `00NN_dnevni_izazov.sql` i PGlite test u `scripts/sql-tests/`.
2. **Soliter** (`igra/soliter-dnevni-izazov`): `klasicni.ts` i `spider.ts` kreću iz
   `dnevniSeed(dan, igra)` kad je `ctx.dnevni` zadat; poseban ključ zapisa; „Završi“ umjesto
   „Nova igra“; Spider bez nastavka u sljedeću etapu.
3. **Eksplozija Blokova** (`igra/eksplozija-blokova-dnevni-izazov`): `newGame(dnevniSeed(…))`,
   poseban ključ, „Završi“, natpis „Svi kreću od istih komada“.

Koraci 2 i 3 su nezavisni i mogu ići istovremeno, poslije spajanja koraka 1.

## 11. Testovi

- `src/lib/dnevni.test.ts`: dan oko ponoći zimi (22:59 / 23:00 UTC) i ljeti (21:59 / 22:00 UTC),
  oba dana promjene sata (2026-03-29, 2026-10-25); seed je stalan za zadati dan i različit po igri.
- Igre: dnevna podjela je `deal(dnevniSeed(dan, igra))`; nastavak pokušaja; završen pokušaj se ne
  može ponovo igrati; stari dan se briše; neposlan rezultat se ponovo šalje.
- PGlite: upis jednom → `true`, drugi put → `false`; dan prije juče i sutrašnji dan se odbijaju;
  neprijavljeni ne može ni upisati ni čitati; igrač ne vidi tuđe redove direktno; lista je poredana
  i preskače skrivene naloge; ponovno pokretanje migracije ne javlja grešku.
- Playwright na 320 i 360 px: traka na početnom ekranu, `/dnevni`, cijeli pokušaj u svakoj igri.

## 12. Nije u prvoj verziji

Niz uzastopnih dana, medalje i značke, arhiva starih izazova, ponovno igranje iste podjele radi
vježbe, provjera rezultata na serveru ponavljanjem poteza, samo rješive podjele u Klasičnom,
obavještenja o novom izazovu, „Tri karte“ i „Spider 2 boje“ u izazovu.

## 13. Odluke za potvrdu

| Pitanje | Prijedlog |
|---|---|
| Igre u prvoj verziji | Soliter **Klasični**, Soliter **Spider** (1 boja, jedna etapa) i **Eksplozija Blokova** |
| Eksplozija: šta je isto | **isti početak** (isti seed); kasniji komadi zavise od table (§2.1, varijanta A) |
| Kad se mijenja izazov | u **ponoć po sarajevskom vremenu** (`Europe/Sarajevo`) |
| Seed | FNV-1a od `dnevni:v1:<dan>:<igra>` u `src/lib/dnevni.ts`; formula nije tajna |
| Broj pokušaja | **jedan po igri dnevno**, računa se prvi završeni; provjera na uređaju i jedan red u bazi |
| Stroža provjera (server bilježi početak) | ne u prvoj verziji (§4) |
| Gdje se čuvaju rezultati | **nova tabela `dnevni_rezultati`**, ne `scores` (§5) |
| Ulazi li izazov u obične rekorde | **ne** |
| Poredak na listi | bodovi, pa kraće vrijeme, pa ko je prije završio |
| Koje liste se vide | **danas i juče**, po igri, bez skrivenih naloga |
| Kasni rezultat | server prima **danas i juče** (ponoć, slab internet) |
| Gost | igra izazov, rezultat samo na uređaju, nema liste |
| Ulaz | **traka na početnom ekranu** i stranica `/dnevni`; bez dugmeta u menijima igara |
| Migracija | `00NN_dnevni_izazov.sql`, broj se bira pri izradi uz pitanje korisniku |
