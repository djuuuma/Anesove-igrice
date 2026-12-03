# Plan: mini-igra Skocko (`sifra`) u Lagalici

Mini-igra ključa `sifra` (ime „Skocko“ u `names.ts`). Igrač na potezu pogađa skrivenu
kombinaciju od 4 znaka (od 6 mogućih, znakovi se smiju ponavljati). Prijedlozi izgleda i
igriva proba svih animacija: [`mockups/skocko-znakovi.html`](../mockups/skocko-znakovi.html).

## 1. Pravila (kako ih prevodimo u dvoboj)

- Partija ima **dvije runde Skocka**: u svakoj je jedan igrač „na potezu“ (= domaćin runde,
  `_duel_host`: parna runda p1, neparna p2), pa oba igrača dobiju svoju kombinaciju.
- Igrač na potezu ima **6 pokušaja**. Nakon svakog pokušaja dobija broj znakova na pravom
  mjestu (**crveni** krug) i na pogrešnom mjestu (**žuti** krug). Krugovi su uvijek poredani
  crveni → žuti → prazni, pa **ne odaju pozicije**.
- Ako ne pogodi (6 promašaja ili mu istekne vrijeme), **protivnik dobija jedan, 7. pokušaj**.
  Protivnik sve vrijeme gleda pokušaje uživo, pa ima iste informacije.
- Bodovanje:

  | Pogodak | Bodovi |
  |---|---|
  | 1.–4. pokušaj (igrač na potezu) | 20 |
  | 5. pokušaj | 15 |
  | 6. pokušaj | 10 |
  | 7. pokušaj (protivnik) | 10 |
  | niko | 0 |

- Vrijeme: **90 s** za igrača na potezu (svih 6 pokušaja), **25 s** za
  protivnikov 7. pokušaj. Nepotvrđen red se ne računa.

### Povratna informacija (ista u SQL-u i TS-u)

```
crveni = broj pozicija gdje je pokušaj[i] = tajna[i]
zajedno = Σ po znaku min(koliko puta u pokušaju, koliko puta u tajni)
žuti   = zajedno − crveni
```

Primjer s ponavljanjem: tajna ♥♥♠♦, pokušaj ♥♠♥♥ → crveni 1 (prvo ♥), zajedno = min(3,2)+min(1,1)
= 3 → žuti 2.

## 2. Tri prijedloga znakova

Znakovi su **vlastiti SVG oblici** (ne emoji — emoji izgledaju različito na Androidu i iPhoneu),
u jednom fajlu `view/skockoSymbols.ts`. Svih 6 se razlikuje **oblikom**, a u prijedlozima 2 i 3
i **bojom** (lakše za daltoniste i na malom ekranu).

| # | Stil | Znakovi | Za | Protiv |
|---|---|---|---|---|
| 1 | **Karte na stolu** — bijele karte na zelenoj čoji | srce, pik, baklava, tref, **zvijezda**, **kruna** | najčitljivije, odmah jasno | srce/baklava i pik/tref dijele boju (razlika samo oblikom) |
| 2 | **Bombončići** — svaki znak na svojoj šarenoj bomboni (paleta `colorway.css`) | srce, pik, baklava, tref, **bombona**, **lizalica** | u stilu cijele aplikacije, svaka boja = jedan znak | najviše boja na ekranu |
| 3 | **Neon** — svijetleći znakovi na tamnoj tabli | srce, pik, baklava, tref, **munja**, **mjesec** | najefektnije, „igra-šou“ osjećaj | slabije u svijetloj temi i na suncu |

**Odluka: 1 · Karte na stolu** (srce, pik, baklava, tref, zvijezda, kruna). Šesti znak
namjerno nije maskota iz TV kviza (originalan izgled, vidi CODEBASE: „Games must be original“).

Da se srce/baklava i pik/tref ne zamijene, oblici moraju biti krupni (≥ 70 % karte) i jasno
različiti (baklava s blago povijenim stranicama, tref od tri kruga sa stopicom), kao u mockupu.

Boje idu u `colorway.css` kao nove varijable (i za svijetlu temu):
`--sb-card` / `--sb-card-edge` (bijela karta i njen rub), `--sb-felt-1` / `--sb-felt-2`
(zelena čoja, gradijent), `--sb-felt-rim` (rub stola), `--sb-suit-red`, `--sb-suit-black`,
`--sb-suit-gold` (zvijezda, kruna), `--sb-hit` (crveni krug), `--sb-near` (žuti krug).
Polazne vrijednosti iz mockupa: karta `#fffaf2` / `#b9ad98`, čoja `#17704d` → `#0c4430`,
crvena `#e0284f`, crna `#1d1a24`, zlatna `#d89a00`, krugovi `#ff2e63` / `#ffd23f`.
U svijetloj temi čoja ostaje zelena (to je „sto“), mijenja se samo okolina ekrana.

## 3. Animacije (po jedna za svaki dio)

Sve su kratke (≤ 0,6 s, osim pobjede), WAAPI/CSS kao u Eksploziji Blokova, i **isključene uz
`prefers-reduced-motion`** (tada samo promjena stanja). Logika nikad ne čeka animaciju — polje se
popuni odmah, animacija je samo ukras.

| # | Dio | Animacija | Trajanje |
|---|---|---|---|
| 1 | **Početak runde** | 4 ljubičasta poklopca „?“ padnu odozgo s malim odskokom, pa se jednom **promiješaju** (zamijene mjesta lukom); tipke sa znakovima iskoče jedna po jedna | ~1,3 s |
| 2 | **Unos znaka** | znak **doleti lukom** iz tastature u sljedeće prazno polje i pri dodiru se spljošti (squash & stretch) | 0,26 s + 0,22 s |
| 3 | **Brisanje (⌫)** | znak se zavrti i smanji do nule („ispari“) | 0,2 s |
| 4 | **Potvrda reda** | 4 polja se **okrenu kao karte** (rotateY) jedno za drugim — red je zaključan | ~0,6 s |
| 5 | **Crveni/žuti krugovi** | krugovi **kapnu** jedan po jedan (crveni prvi) s odskokom; bez pogodaka → mala drhtavica praznih krugova | 0,15 s po krugu |
| 6 | **Pogodak** | red dobije zlatni okvir, znakovi **skoče talasom** 2 puta, konfete iz reda i „+20“ koje odlebdi gore; vibracija | ~1,5 s |
| 7 | **Prelaz na protivnika** | traka u boji protivnika (`--sb-p2`) preleti preko table „Protivnik ima 7. pokušaj!“, a 7. red **pulsira** dok traje potez | 1,9 s |
| 8 | **Otkrivanje rješenja** | poklopci se **okrenu jedan po jedan** (0,16 s razmak) i pokažu tajnu; ako niko nije pogodio, kombinacija se kratko strese | ~1,1 s |
| 9 | **Malo vremena** (zadnjih 10 s) | sat i trenutni red pulsiraju bojom `--sb-hurry` (isto kao u Moj broj) | stalno |
| 10 | **Gledanje protivnika** | kad protivnik potvrdi red (Realtime), njegov red se pojavi odjednom: znakovi „iskaču“ s blagim zakašnjenjem, pa krugovi kao u #5 (protivnikovo polje unosa se ne prikazuje dok ne potvrdi) | ~0,8 s |

U mockupu se mogu isprobati 1–8; 9 i 10 koriste postojeće obrasce.

## 4. Stanje (0.19.0)

- **Baza:** `0018_skocko.sql` je primijenjena 2026-11-29. Tajna je u postojećoj tabeli
  `duel_secrets` (`data.secret`), a pokušaji idu kroz RPC `duel_skocko_guess`. Runda kreće sama
  nakon 5 s. Najava 7. pokušaja traje 3 s, pa protivnik ima 25 s.
- **Testovi:** `logic/skocko.test.ts` i `scripts/sql-tests/skocko.mjs` (PGlite, poredi SQL i TS).
- **Ekran:** `view/skockoView.ts`, `skocko.css` i boje u `colorway.css`. Proba bez baze:
  `__sestoboj.debugSkockoSim({ bot: 'slucajan' })` (konfiguracija `dev-guest`).
- **Zvuk** krugova („tik“) nije urađen.

## 5. Preostalo

1. ✅ Objava na `main` (0.20.1, 2026-11-30).
2. ✅ `0019_skocko_on.sql` primijenjena nakon objave (2026-11-30): Skocko × 2 poslije Moj broj,
   ukupno 11 rundi.
3. Odigrati pravu partiju na dva telefona.

## 6. Odluke

- Izgled: **1 · Karte na stolu**.
- Vrijeme: 90 s za 6 pokušaja i 25 s za 7. pokušaj (od 0028_skocko_vrijeme.sql; ranije 60 s i 15 s).
- Protivnik vidi samo potvrđene redove.
