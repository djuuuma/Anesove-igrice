# Plan: igrice 100 puta brže

**Status (2026-12-29):** svi koraci su napravljeni i benchmark na pravom kodu ispisuje **„Cilj 100x: 6 od 6“**.

- **Migracija 0053 je na živoj bazi od 2026-12-29**, s 5.000 kompleta slova (3,5 MB). Tamo izbor riječi računara sad traje
  u prosjeku 0,06 ms, a najviše 5,6 ms (1.000 pokušaja).
- **Učitavanje je brže, ali četiri od pet ciljeva iz §4 nisu dostignuta.**

Ukratko:

- **100x se odnosi na brzinu, i to po stvari, a ne na cijelu aplikaciju odjednom.** „Sve je 100x brže“ ne postoji: ekran
  ima 60 slika u sekundi i to je već dostignuto, a učitavanje ograničava mreža.
- **Šest mjesta je stvarno sporo ili troši bateriju bez razloga** i tu je 100x moguće (§2). Najveće je u Slagalici: baza na
  kraju svake runde „riječ“ radi pola sekunde, a dovoljne su 1–2 milisekunde.
- **Učitavanje može biti oko 4 puta brže do prve slike**, a ne 100 puta (§4).
- **Ostalo je već dobro** (rang-liste, baza sa 100 puta više igrača, savjeti u Sudoku) i ne treba ga dirati (§5).

## 1. Benchmark

```bash
node scripts/benchmark/pokreni.mjs                 # sve, oko 1,5 min
node scripts/benchmark/pokreni.mjs baza            # samo jedan dio: logika, baza ili preglednik
node scripts/benchmark/pokreni.mjs --upisi moj     # snimi brojeve svog računara…
node scripts/benchmark/pokreni.mjs --prema moj     # …i poredi s njima
```

| Dio | Šta radi |
|---|---|
| `logika` | najteži proračuni igara, uz **otisak rezultata**: brži kod koji daje drugačiji rezultat ne prolazi |
| `baza` | sve migracije u lokalnom Postgresu 17, pun rječnik, 22 prave runde Slagalice i 100 puta više igrača nego danas |
| `preglednik` | produkcijski build u Chromiumu: učitavanje na sporom telefonu (procesor 4x sporiji, 1,6 Mbps), crtanje dok niko ništa ne dira, zaleđenost pri savjetu |

- Početno stanje je u [`benchmark/pocetak.json`](benchmark/pocetak.json), a stanje poslije svih koraka u
  [`benchmark/poslije.json`](benchmark/poslije.json). Milisekunde zavise od računara, pa se porede samo snimci s istog. I isti
  računar zna biti sporiji: `poslije.json` je snimljen kad je bio 10–30% sporiji nego za `pocetak.json` (stari kod je tada
  davao iste, lošije brojeve), pa su stvarna poboljšanja u milisekundama nešto veća nego što piše.
- `baza` traži PGlite 0.3 (skripta ispiše kako se instalira). Mora 0.3 jer je to Postgres 17 kao na produkciji; Postgres 18
  sam zaobiđe glavnu grešku pa se ne bi vidjela. `preglednik` traži Playwright.
- Skripta ne dira živu bazu ni `dist/`.

## 2. Gdje je 100x moguće

| # | Šta | Početak | Sad | Bolje |
|---|---|---:|---:|---:|
| 1 | Slagalica: baza na kraju runde „riječ“ (lokalna baza) | 524 ms | 1,7 ms | **305x** |
| 2 | Block Blast: crtanja u sekundi dok tabla miruje | 6.830 | 0 | nestalo |
| 3 | Block Blast: računanje nova tri komada (najtežih 5%) | 9,8 ms | 0,09 ms | **108x** |
| 4 | Block Escape: ekran zaleđen dok se traži savjet (najteža tabla) | 467 ms | 0 | nestalo |
| 5 | Čuvari čaršije: crtanja u sekundi u pauzi | 1.198 | 0 | nestalo |
| 5 | Ludi spust: crtanja u sekundi iza ploče na kraju | 2.768 | 0 | nestalo |

Brojevi su s računara; telefon je višestruko sporiji, pa je tamo i zastoj duži. „0“ kod zaleđenosti znači da nijedan zastoj
nije duži od 50 ms.

**Zašto baš ova mjesta.** Vrijeme igranja na živoj bazi do 2026-12-29: Slagalica 18,5 h, Spider 16,8 h, Soliter 6,6 h, Block
Blast 5,3 h, Čuvari čaršije 1,6 h, Block Escape 1,0 h, Ludi spust 0,4 h (Šalter se ne bilježi). Spider i Soliter u mirovanju
već ne crtaju ništa.

## 3. Koraci

Redoslijed je po koristi za igrače. Svaki korak je zaseban commit; verzija je uz naslov.

### Korak 1: Slagalica, riječ računara (1.4.4, migracija 0053)

**Uzrok:** u `_slagalica_fits` (0007) Postgres 17 „razlije“ pomoćni upit, pa slova iste runde ponovo prebroji za svaku od
19.677 riječi. Na živoj bazi to traje 690–766 ms, u svakoj rundi „riječ“ dvoboja i grupe.

- **1a. Jedna riječ:** `with r as materialized (…)`. Runda pada s 551 na 15 ms (**37x**), uz isti rezultat. Najmanji rizik.
- **1b. Spremljeni kompleti:** tabela `slagalica_kompleti` s oko 5.000 kompleta slova i unaprijed nađenim riječima
  računara (oko 5 MB). Runda pada na 1,5 ms, a nova slova s 14 na 1 ms. Tek ovo je 100x.
  - Tabela mora imati RLS bez ijednog prava za igrače; inače bi se riječ računara mogla pročitati prije kraja runde.
  - Ako kompleta nema u tabeli, koristi se dosadašnji put (iz 1a).
- **Provjera:** `pokreni.mjs baza`, postojeći testovi u `scripts/sql-tests/` i novi test da igrač ne može čitati tabelu.
  Poslije objave provjeriti prosjek `duel_submit` na živoj bazi (sad 205 ms, najviše 1,8 s).

### Korak 2: Block Blast crta samo kad se nešto mijenja (1.4.6)

**Uzrok:** `SloziApp.frame` crta cijelu tablu 60 puta u sekundi i kad igrač samo razmišlja. To troši bateriju i grije telefon.

- Crtati samo dok traje vučenje ili animacija i kad se promijeni stanje, veličina, tema ili izgled blokova.
- **Rizik:** zaboravljen razlog za crtanje ostavi staru sliku na ekranu. Ručno proći okretanje telefona, promjenu teme,
  povratak iz druge aplikacije, kraj igre i dnevni izazov.

### Korak 3: Block Blast, brži generator komada (1.4.5)

**Uzrok:** `generateTray` za svaki pokušaj kopira tablu od 64 polja i ponovo traži pune linije (najduže izmjereno 111 ms).

- Tabla postaje dva 32-bitna broja, pa se linije i mjesta provjeravaju računskim operacijama.
- **Uslov:** isti komadi i isto stanje generatora brojeva, jer se sačuvane partije ponavljaju iz sjemena. U probi nema
  nijedne razlike na 6.609 tabli. Stari generator ostaje u testu kao mjerilo.

### Korak 4: Block Escape, savjet u pozadini (1.4.7)

**Uzrok:** `GameView.askHint` traži savjet na glavnoj niti. Većina savjeta traje ispod 1 ms, ali najgori traju i 0,9 s na
računaru, i toliko ekran stoji.

- Isti račun ide u Web Worker, uz kratko „tražim…“ na dugmetu. Savjet ne stiže brže, ali se ekran više ne zaledi.

### Korak 5: 3D igre ne crtaju ono što se ne vidi (1.4.8 i 1.4.9)

- **Čuvari čaršije:** pauza se crta još 1 s pa stane, a mirna priprema između talasa ide na 30 slika u sekundi.
- **Ludi spust:** scena iza ploče živi još 2 s, pa za 1 s uspori i stane. Na mapi petlja kadrova više ne radi: tjerala je i
  puls oznake da ide preko procesora (60 → 8 ms rada u sekundi).
- **Nije uspjelo:** mapa Block Escapea troši 60–100 ms procesora u sekundi (cilj 20). Svjetovi van
  ekrana već miruju, a trošak prave ukrasi u vidljivom svijetu (vjetrenjača, leptiri, zvjezdice).
- **Nije dirano:** Šalter iza otvorenog lista već radi na 10 slika u sekundi, a svijet iza lista namjerno teče dalje.

## 4. Gdje 100x nije moguće: učitavanje (korak 6)

Prvi put na sporom telefonu i vezi od 1,6 Mbps. Poslije prve posjete fajlovi su na telefonu, pa mreža više nije problem, ali
zastoj procesora u Šalteru ostaje.

| Šta | Početak | Sad | Cilj |
|---|---:|---:|---:|
| Prvo što se vidi | 2,3 s | **0,5 s** | ispod 0,8 s ✓ |
| Početna spremna | 2,3 s | 1,8 s | ispod 1,7 s |
| Čuvari čaršije | 4,5 s | 3,8 s | ispod 3 s |
| Ludi spust | 4,6 s | 3,9 s | ispod 3 s |
| Šalter | 8,7 s | 7,4 s | ispod 4 s |

Ovdje su oba stanja mjerena naizmjenično na istom računaru, pa se početak malo razlikuje od `pocetak.json`.

- **6a. Pet igara se učita tek kad se otvore** (1.4.10): glavni kod je pao s 309 na 175 KB, a stilovi s 35 na 15 KB (gzip).
- **6b. Prva slika je u samom `index.html`** (1.4.10), u pravoj temi, bez čekanja na JavaScript.
- **Usput nađeno** (1.4.11): pri prvoj posjeti je spremanje svih igara za rad bez interneta uzimalo vezu otvorenoj igri. Ludi
  spust na ograničenoj vezi: 4,0 → 3,5 s.
- **6c. Šalter** (1.4.12): zastoj procesora 1,9 → 0,9 s.

**Zašto ostali ciljevi nisu dostignuti:** ostatak je preuzimanje. Šalter ima 715 KB, a to na 1,6 Mbps samo po sebi traje oko
3,6 s; Čuvari i Ludi spust imaju po 500 KB (2,5 s), od čega je dobar dio biblioteka za 3D. Dalje bi moglo samo dijeljenjem
koda igara, uz mnogo više rada za nekoliko desetina sekunde. Poslije prve posjete ovo više ne važi, jer su fajlovi na telefonu.

## 5. Šta ne treba dirati

- **Baza za više igrača.** Sa 100 puta više igrača i partija početna traži 9 ms, rang-lista 12 ms, a provjera znački 7 ms.
- **Savjeti u Sudoku i Spideru** (oko 1–2 ms) i **simulacija Čuvara** (0,3 ms i u talasu 80).
- **Memorija:** poslije pet ulazaka i izlazaka iz svake igre nema curenja vrijednog popravke.

## 6. Mjerilo za kraj

- `pokreni.mjs` ispiše **„Cilj 100x: 6 od 6“** na pravom kodu, bez ijednog ✗ (kvar ili drugačiji rezultat).
- Svaki korak prije spajanja prolazi testove, build i svoj dio benchmarka, a rezultat se upiše u poruku commita.

## 7. Šta nije provjereno

- **Pravi telefon.** Sporost je oponašana u Chromiumu; bateriju i grijanje treba potvrditi na uređaju (za Šalter postoji
  `/salter?brzina`).
- **Prave partije Slagalice poslije migracije 0053.** Funkcije su izmjerene na živoj bazi, ali cijeli poziv `duel_submit`
  (prije: prosjek 205 ms, najviše 1,8 s) treba pogledati kad se odigra nekoliko dvoboja.
- **Šestoboj poslije prijave.** Kod mu se sad učitava pri otvaranju. Ekran za gosta je isti kao prije i njegove klase se ne
  sudaraju sa stilovima launchera, ali cijeli dvoboj nije odigran na ovoj verziji.
- **Prvi poziv za slova** na živoj bazi u novoj vezi traje oko 1 s, a uzrok nije utvrđen. Korak 1b ga vjerovatno zaobilazi;
  provjeriti poslije objave.
- **Značenje „100x“.** Plan ga čita kao brzinu i potrošnju. Ako je prijatelj mislio na sadržaj, izgled ili broj igrača (sad
  4–7 aktivnih sedmično), to nije problem brzine i traži drugi plan.
