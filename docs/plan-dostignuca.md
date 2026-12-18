# Plan: dostignuća (bedževi) kroz sve igre

**Status (2026-12-18):** samo plan, čeka odobrenje (§11). Ništa nije napravljeno ni primijenjeno
na bazu. TODO: „Zajedničko: dostignuća (bedževi) kroz sve igre“.

Dostignuće je mala značka za jedan konkretan uspjeh, npr. „Prvi prasak“ (prvo čišćenje cijele
table) ili „Deset pobjeda“ u Slagalici. Svaki igrač vidi svoja dostignuća u Postavkama, a novo
dostignuće se javi kratkom porukom čim se otključa. Nema nagrada ni bodova: dostignuća su samo
za zabavu i da se otkriju dijelovi igara koje igrač još nije probao.

Ukratko:

- **28 dostignuća** u pet igara i 2 zajednička (§2).
- **Većinu (21) računa baza** iz podataka koje već čuva (rezultati, dvoboji, grupe, napredak u
  Block Escapeu i Čuvarima). Ona se dobiju i **unazad**, za već odigrane partije.
- **Ostalih 7 javlja igra**, jer baza za njih nema podatke (npr. kombo ili Skocko iz prve).
  Za njih igra dobija jedan novi poziv u ugovoru (`ctx.onAchievement`).
- Jedna nova tabela `dostignuca` i tri RPC-a, u jednoj migraciji (§5).

## 1. Pravila

- Dostignuće se otključava **jednom** i ostaje zauvijek (i kad se npr. obriše rezultat).
- Vrijeme otključavanja je vrijeme samog uspjeha kad ga baza zna (npr. vrijeme desete pobjede),
  inače vrijeme upisa.
- Partije sa **skrivenim nalogom** (`skriveni_nalozi`, 0038, npr. tester) ne daju dostignuća
  iz pobjeda, isto kao što ne daju pobjede na rang-listi. Skriveni nalog sam može imati
  dostignuća (ne vide se nigdje osim u njegovim Postavkama).
- Dostignuća ne utiču na rang-liste i ne vide se drugim igračima (prva verzija).
- Kao i rezultate, igra javlja uspjeh sa telefona. To je zaštita za porodicu i prijatelje, ne
  zaštita od varanja.

## 2. Spisak

ID = `<games.id>.<kratko-ime>` (slug igre ili mod, npr. `soliter-spider`; zajednička:
`zajednicko.<ime>`). ID se nikad ne mijenja
nakon objave; ime i opis se smiju mijenjati. **Izvor:** *baza* = računa `dostignuca_provjeri()`
iz postojećih tabela; *igra* = igra javlja `ctx.onAchievement(id)`. **Unazad** = da li ga igrači
dobiju za partije odigrane prije objave.

Pragovi su provjereni na živoj bazi (samo čitanje, 2026-12-18): Eksplozija Blokova — medijan
8 760, 90 % partija ispod 38 190, najviše 73 810; Soliter Klasični — 29 pobjeda, najbrža 70 s,
medijan pobjede 164 s.

### Eksplozija Blokova (`slozi`)

| ID | Ime | Uslov | Izvor | Unazad |
|---|---|---|---|---|
| `slozi.cista-tabla` | Prvi prasak | prvo čišćenje cijele table | igra | djelimično¹ |
| `slozi.kombo-5` | Lančana reakcija | kombo ×5 | igra | ne |
| `slozi.10000` | Pet cifara | 10 000 bodova u jednoj partiji | baza | da |
| `slozi.50000` | Majstor eksplozija | 50 000 bodova u jednoj partiji | baza | da |
| `slozi.100-partija` | Stalni gost | 100 završenih partija | baza | da |

¹ Čišćenje table mijenja izgled blokova (`slozi.skin` u localStorage nije 0), pa igra pri
pokretanju može javiti dostignuće ako je izgled već promijenjen na tom telefonu.

### Slagalica (`sestoboj`, `sestoboj-grupa`)

Pobjede su tačno one s rang-liste (`_sestoboj_pobjede()`, 0038): dvoboj ili grupa, bez predaja
i bez skrivenih naloga.

| ID | Ime | Uslov | Izvor | Unazad |
|---|---|---|---|---|
| `sestoboj.prva-pobjeda` | Prva pobjeda | prva pobjeda | baza | da |
| `sestoboj.10-pobjeda` | Deset pobjeda | 10 pobjeda | baza | da |
| `sestoboj.50-pobjeda` | Pedeset pobjeda | 50 pobjeda | baza | da |
| `sestoboj.grupa` | Prvi u grupi | pobjeda u grupi od bar 3 igrača | baza | da |
| `sestoboj.niz-3` | Tri zaredom | 3 pobjede zaredom² | baza | da |
| `sestoboj.pet-protivnika` | Pet protivnika | pobjeda protiv 5 različitih igrača | baza | da |
| `sestoboj.skocko-iz-prve` | Iz prve | Skocko pogođen u prvom pokušaju | igra | ne |
| `sestoboj.12-slova` | Rječnik | riječ od svih 12 slova u Slagalici | igra | ne |

² Niz = moje završene partije po vremenu kraja. Poraz ili neriješeno prekida niz (moja predaja i
izlazak iz grupe su poraz). Partije koje se ne broje (protivnikova predaja, prekinuta grupa,
skriveni nalog) niz ne prekidaju. Isto pravilo kao pobjede/porazi u statistici (0042).

### Soliter (`soliter`, `soliter-spider`)

Klasični: rezultat ≥ 1000 je uvijek pobjeda (`src/games/soliter/CODEBASE.md`), a `scores`
čuva i trajanje (vidljivo vrijeme od prvog poteza). Spider: rezultat ne pokazuje koliko je etapa
dobijeno, pa te javlja igra.

| ID | Ime | Uslov | Izvor | Unazad |
|---|---|---|---|---|
| `soliter.prva-pobjeda` | Sve na mjestu | prva pobjeda u Klasičnom | baza | da |
| `soliter.10-pobjeda` | Pasijans | 10 pobjeda u Klasičnom | baza | da |
| `soliter.munja` | Munja | pobjeda u Klasičnom za manje od 2 minute | baza | da |
| `soliter.bez-ponistavanja` | Bez kajanja | pobjeda u Klasičnom bez poništavanja poteza | igra | ne |
| `soliter-spider.etapa` | Pauk | prva dobijena etapa u Spideru | igra | ne |
| `soliter-spider.5-etapa` | Pet etapa | 5 dobijenih etapa u jednoj seriji | igra | ne |

### Block Escape (`block-escape`)

Napredak je u bazi (`block_escape_progress`: nivo, zvjezdice, bodovi; 5 svjetova po 20 nivoa,
`k1-01` … `k5-20`). Računa se samo napredak usklađen s nalogom.

| ID | Ime | Uslov | Izvor | Unazad |
|---|---|---|---|---|
| `block-escape.svijet-2` | Novi svijet | riješen prvi nivo drugog svijeta (`k2-01`) | baza | da |
| `block-escape.zvijezde` | Zvjezdano nebo | 3 zvjezdice na svih 20 nivoa jednog svijeta | baza | da |
| `block-escape.kraj` | Kraj puta | riješeno svih 100 nivoa | baza | da |

### Čuvari čaršije (`cuvari-carsije`)

Napredak je u bazi (`cuvari_carsije_progress`: medalje Lako/Srednje/Teško i najveći talas po
mapi; mape Baščaršija, Ferhadija, Obala). Teško ima 50 talasa, a Slobodna igra ide dalje.

| ID | Ime | Uslov | Izvor | Unazad |
|---|---|---|---|---|
| `cuvari-carsije.medalja` | Čuvar | prva medalja | baza | da |
| `cuvari-carsije.zlato` | Zlatni čuvar | pobjeda na Teškom (bilo koja mapa) | baza | da |
| `cuvari-carsije.sve-mape` | Cijela čaršija | medalja na sve 3 mape | baza | da |
| `cuvari-carsije.talas-60` | Do kasno u noć | preživljen 60. talas (Slobodna igra) | baza | da |

### Zajednička

| ID | Ime | Uslov | Izvor | Unazad |
|---|---|---|---|---|
| `zajednicko.svestrani` | Svestrani | bar jedan rezultat u svakoj igri³ | baza | da |
| `zajednicko.sedmica` | Sedmica | igrao 7 dana zaredom (bilo koja igra, po sarajevskom vremenu) | baza | da |

³ „Svaka igra“ = igre s kartice na početnom ekranu (mod se ne traži posebno). Kad dođe nova igra,
dostignuće ostaje onima koji su ga već dobili.

## 3. Kako se otkrivaju

### Šta baza već zna

| Igra | Podaci | Dovoljno za |
|---|---|---|
| Eksplozija Blokova | `scores` (bodovi, trajanje, vrijeme) | bodove i broj partija; ne zna kombo ni čišćenje table |
| Slagalica | `duels`, `grupe` (igrači, bodovi, pobjednik, predaja, izlazak, kraj = `updated_at`), `_sestoboj_pobjede()` | pobjede, nizove, protivnike, veličinu grupe; ne zna pokušaje u Skocku ni složene riječi (u redu ostaje samo zadnja runda) |
| Soliter | `scores` (Klasični: ≥ 1000 = pobjeda, trajanje) | pobjede i brzinu u Klasičnom; ne zna poništavanja ni etape u Spideru |
| Block Escape | `block_escape_progress` | sve iz §2 |
| Čuvari čaršije | `cuvari_carsije_progress` | sve iz §2 |

### Baza (21 dostignuće)

RPC `dostignuca_provjeri()` za prijavljenog igrača provjeri sva pravila iz §2 sa izvorom *baza*,
upiše ona koja nedostaju i vrati sva njegova dostignuća (s oznakom šta je novo u tom pozivu).
Pravila su u jednoj SQL funkciji, kao `_sestoboj_pobjede()`. Launcher je zove:

- pri otvaranju Postavki (panel „Dostignuća“) i
- poslije svakog uspješno sačuvanog rezultata (`Play.tsx`, poslije `saveScore`) i poslije
  usklađivanja napretka (Block Escape i Čuvari već šalju rezultat preko `onGameOver`).

Prvi poziv poslije objave otključa sve što je igrač već zaslužio (unazad). Igrač tada vidi jednu
zbirnu poruku („Otključano 7 dostignuća“), ne sedam.

### Igra (7 dostignuća)

Igra zna trenutak uspjeha i javlja ga jednim pozivom `ctx.onAchievement('slozi.kombo-5')`. Smije
ga javiti više puta (npr. svaki kombo ×5); launcher pamti šta je već poslao i šalje samo novo,
preko `dostignuca_upisi(ids)`. Baza prima samo ID-eve sa izvorom *igra* (spisak u funkciji).

Mjesta u kodu (svako je mala izmjena u folderu te igre):

- Eksplozija Blokova: `view/SloziApp.ts` — `res.perfectClear` i kombo (`state.combo`), plus
  provjera `slozi.skin` pri pokretanju (¹).
- Slagalica: Skocko (pogodak u prvom redu) i Slagalica (riječ od 12 slova) u `view/` dvoboja i
  grupe; samo za igrača koji je to sam uradio.
- Soliter: `klasicni.ts` (pobjeda bez poništavanja), `spider.ts` (dobijena etapa; 5 u seriji iz
  `SpiderRun`).

## 4. Gdje se vide

- **Postavke → „Dostignuća“** (ispod „Moja statistika“, samo prijavljeni): „12 od 28“, pa
  značke po igrama redom kao na početnom ekranu. Otključana značka: krug u boji kartice igre
  (`accent`) s ikonicom igre i ime; dodir pokaže uslov i datum. Zaključana: siva, s uslovom
  (bez tajnih dostignuća u prvoj verziji).
- **Poruka pri otključavanju:** postojeći `Toast` u `Play.tsx`, npr. „Novo dostignuće: Lančana
  reakcija“. Više odjednom → jedna zbirna poruka. Bez zvuka i animacije preko igre, da ne
  smeta (igra može imati svoju animaciju kraja).
- **Početni ekran:** ništa u prvoj verziji (vidi §11, D6).

## 5. Čuvanje i migracija

Jedna nova migracija (sljedeći slobodan broj u trenutku izrade), idempotentna, u stilu 0038/0040:

```sql
create table if not exists public.dostignuca (
  user_id uuid not null references public.profiles (id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9-]{1,40}\.[a-z0-9-]{1,40}$'),
  achieved_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.dostignuca enable row level security;
-- Vidim samo svoja; upis samo preko RPC-ova ispod.
create policy dostignuca_select_own on public.dostignuca
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.dostignuca from anon, authenticated;
grant select on public.dostignuca to authenticated;

-- Pravila iz §2 (izvor „baza“): jedan red po dostignuću s vremenom uspjeha.
create or replace function public._dostignuca_baza(p_uid uuid)
returns table (id text, achieved_at timestamptz) …  -- security definer, set search_path = ''
-- npr. 10. pobjeda: (select won_at from _sestoboj_pobjede() where user_id = p_uid
--                    order by won_at offset 9 limit 1)

-- Upiše nedostajuća i vrati sva moja (novo = upisano u ovom pozivu).
create or replace function public.dostignuca_provjeri()
returns table (id text, achieved_at timestamptz, novo boolean) …

-- Dostignuća koja javlja igra: samo ID-evi s liste _dostignuca_igra(), najviše 20 u pozivu,
-- serijalizovano po igraču (pg_advisory_xact_lock) i ograničeno kao scores (10 poziva u minuti).
create or replace function public.dostignuca_upisi(p_ids text[])
returns table (id text, achieved_at timestamptz, novo boolean) …

revoke execute on function public._dostignuca_baza(uuid), public._dostignuca_igra()
  from public, anon, authenticated;
revoke execute on function public.dostignuca_provjeri(), public.dostignuca_upisi(text[])
  from public, anon;
grant execute on function public.dostignuca_provjeri(), public.dostignuca_upisi(text[])
  to authenticated;
```

- Brisanje naloga briše i njegova dostignuća (`on delete cascade`). Dostignuća protivnika
  ostaju (za razliku od pobjeda, koje nestanu s obrisanim dvobojem).
- Spisak za prikaz (ime, opis, ikonica, izvor) je u kodu igre: novo neobavezno polje
  `GameModule.achievements`, pa svaka igra drži svoja imena (kao `names.ts` u Slagalici). Zajednička
  dva su u `src/lib/dostignuca.ts`. ID iz baze koji klijent ne zna (novija verzija) se ne
  prikazuje.
- **Redoslijed objave:** migracija prije klijenta. Stari klijenti je ne koriste, pa im ne smeta.
  Klijent bez migracije (greška RPC-a) samo sakrije panel.

### Ugovor (`src/games/types.ts`)

```ts
/** Dostignuće igre (prikaz u Postavkama). ID = `<games.id>.<ime>`, ne mijenja se. */
export interface GameAchievement {
  id: string;
  name: string;
  /** Uslov, npr. „Kombo ×5“. */
  description: string;
}
// GameModule:
  achievements?: readonly GameAchievement[];
// GameContext:
  /** Igra javlja dostignuće koje sama otkrije (§2, izvor „igra“); smije više puta. */
  onAchievement(id: string): void;
```

## 6. Gosti i bez interneta

- **Gost** (aplikacija bez Supabase, npr. `dev-guest`): baza ne postoji, pa nema dostignuća iz
  baze ni panela u Postavkama (kao i statistika). `onAchievement` ne radi ništa. Ne prebacuje se
  ništa na nalog — u produkciji je prijava obavezna.
- **Prijavljen, bez interneta:** dostignuća iz igre čekaju u redu na telefonu
  (`localStorage`, isti red kao rezultati bez interneta, TODO „rezultat se ne gubi bez
  interneta“) i šalju se kasnije. Dostignuća iz baze se ne gube: izračunaju se pri sljedećem
  `dostignuca_provjeri()`.

## 7. Koraci

1. **Baza:** migracija (§5) + PGlite test `scripts/sql-tests/dostignuca.mjs`. *Gotovo kad* svako
   pravilo iz §2 prolazi na granici (9 i 10 pobjeda, 119 i 120 s, `k1-20` i `k2-01`…), unazad
   s tačnim vremenom, skriveni nalog ne daje ništa, ponovno pokretanje ne mijenja ništa, anon
   ne smije, klijent ne može upisati ID sa izvorom *baza*.
2. **Launcher (zajednički kod, prvi):** `types.ts` (§5), `src/lib/dostignuca.ts` (spisak
   zajedničkih, poziv RPC-ova, red bez interneta), `Play.tsx` (`onAchievement`, poziv poslije
   čuvanja, poruka), `Settings.tsx` panel, CSS značke. Testovi: spajanje spiska iz registra,
   jedinstveni ID-evi, ispravan format, zbirna poruka.
3. **Igre (svaka svoja grana, poslije koraka 2):** `achievements` u `index.ts` i pozivi
   `onAchievement` (§3). Za igre bez dostignuća iz igre (Block Escape, Čuvari) samo spisak.
4. **Dokumentacija:** glavni `CODEBASE.md` (ugovor, Postavke, baza) i `CODEBASE.md` svake igre.
5. **Objava, samo na zahtjev:** migracija → provjera na jednom nalogu → push na `main`.

## 8. Provjera

- PGlite (korak 1) i Vitest (korak 2).
- Playwright s lažnim Supabaseom: panel (prazan, djelimičan, sve otključano), poruka poslije
  partije, zbirna poruka pri prvom pozivu, baza bez migracije (panel se ne vidi), 320 px širine,
  obje teme.
- Poslije migracije, samo čitanjem: koliko bi igrača dobilo koje dostignuće unazad (da pragovi
  nisu ni prelaki ni preteški).

## 9. Nije u prvoj verziji

Dostignuća drugih igrača i profil igrača, rang-lista po dostignućima, tajna dostignuća,
traka napretka („7/10 pobjeda“), nagrade (npr. novi izgled blokova), stepeni (bronza/srebro/zlato)
i obavještenja van aplikacije.

## 10. Rizici

- Dostignuća iz igre se mogu lažirati kao i rezultati (vidi §1). Ona iz baze su tačna koliko i
  podaci iz kojih se računaju.
- `dostignuca_provjeri()` čita više tabela; za porodičnu aplikaciju to su stotine redova, pa je
  dovoljno zvati je poslije partije, ne stalno.
- Promjena bodovanja igre (npr. Eksplozija ×5 u 0023) mijenja smisao pragova; dostignuća koja
  su već dobijena ostaju.

## 11. Odluke za potvrdu

| # | Pitanje | Prijedlog |
|---|---|---|
| D1 | Spisak i imena | **28 dostignuća iz §2**; imena i pragovi se mogu mijenjati prije objave |
| D2 | Ko računa | **baza** gdje ima podatke (21), **igra** samo gdje baza ne zna (7) |
| D3 | Unazad | **da** za sva iz baze, s vremenom samog uspjeha |
| D4 | Skriveni nalozi | partije sa skrivenim nalogom **ne daju** dostignuća iz pobjeda (kao rang-lista) |
| D5 | Gdje se vide | **Postavke → „Dostignuća“** + kratka poruka pri otključavanju; zbirna poruka za više odjednom |
| D6 | Početni ekran | **ništa** u prvoj verziji (kasnije npr. „12/28“ pored imena) |
| D7 | Drugi igrači | **ne vide** tuđa dostignuća u prvoj verziji |
| D8 | Gosti | **bez dostignuća** (nema baze); ništa se ne prebacuje na nalog |
| D9 | Bez interneta | dostignuća iz igre **čekaju u redu** na telefonu; ona iz baze se izračunaju kasnije |
| D10 | Spisak u kodu | imena u igri (`GameModule.achievements`), zajednička u `src/lib/dostignuca.ts` |
| D11 | Tajna dostignuća | **nema** u prvoj verziji: zaključana značka pokazuje uslov |
| D12 | Redoslijed rada | baza → launcher → igre (svaka svoja grana), objava tek kad su bar baza i launcher gotovi |
