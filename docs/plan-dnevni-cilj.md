# Plan: dnevni izazov s ciljem (zajedničko)

Svaki dan je na redu **jedna igra i jedan konkretan cilj**, isti za sve, npr. „Ostvari 10.000
bodova u jednoj partiji“ u Block Blastu. Ko ga ispuni dobije nekoliko XP za nivo. Zahtjev vlasnika
od 2026-12-24; zamjenjuje stari izazov (`plan-dnevni-izazov.md`: tri igre, ista podjela, jedan
pokušaj, dnevna rang-lista).

## 1. Pravila

- Dan se mijenja u ponoć po sarajevskom vremenu.
- Cilj se ispunjava **običnim partijama** te igre, bez ograničenja broja pokušaja. Nema posebnog
  režima u igri: rezultat ide i u rekorde i na rang-liste kao inače.
- XP se dobije jednom dnevno, čim je cilj ispunjen, i sabira se s bodovima znački (isti nivo i isti
  okviri avatara).
- Broji se partija upisana tog dana u bazu. Rezultat koji je čekao internet broji se u dan kad je
  poslan.
- Skriveni nalog može ispuniti izazov, ali se ne vidi na spisku. Gost nema nivo, pa ni izazov.

## 2. Spisak ciljeva

Ciljevi idu ukrug, od dana kad je migracija primijenjena. Pragovi su izabrani prema stvarnim
partijama do 2026-12-24 (npr. najbolja partija dana u Block Blastu: polovina ≥ 14.400).

| # | Igra | Cilj | XP |
|---|------|------|----|
| 0 | Block Blast | Ostvari 10.000 bodova u jednoj partiji | 10 |
| 1 | Block Escape | Riješi 3 nivoa | 5 |
| 2 | Soliter – Klasični | Dobij jednu partiju | 10 |
| 3 | Ludi spust | Završi 3 nivoa | 5 |
| 4 | Block Blast | Ostvari 20.000 bodova u jednoj partiji | 15 |
| 5 | Soliter – Spider | Ostvari 25.000 bodova u jednoj seriji | 10 |
| 6 | Block Escape | Riješi 5 nivoa | 10 |
| 7 | Block Blast | Ostvari bar 3.000 bodova u 3 partije | 10 |
| 8 | Soliter – Klasični | Dobij partiju za manje od 4 minute | 15 |
| 9 | Ludi spust | Završi 5 nivoa | 10 |

**Nisu u spisku:** Slagalica (treba protivnik, pa cilj ne zavisi samo od igrača) i Čuvari čaršije
(rezultat upisuje samo kad je novi rekord, pa baza ne zna šta je odigrano danas).

Novi cilj ili drugi prag = nova migracija koja mijenja `dnevni_ciljevi`. `redoslijed` mora ići bez
rupa. Tekst je u bazi, pa aplikacija ne mora na novu verziju.

## 3. Baza (`0050_dnevni_cilj.sql`)

- `dnevni_ciljevi(redoslijed, igra, tekst, mjera, prag, cilj, xp)`; `mjera` je `bodovi` (najveći
  rezultat), `partije` (broj partija s bar `prag` bodova) ili `vrijeme` (najkraća takva partija u ms).
- `dnevni_ispunjeni(user_id, dan, igra, tekst, xp, achieved_at)`, jedan red po igraču i danu.
- `dostignuca_postavke.dnevni_od`: prvi dan; cilj dana je `(dan − dnevni_od) mod broj ciljeva`.
- `_dostignuca_bodovi` = bodovi znački + XP izazova.
- `_dostignuca_provjeri` (poslije svake partije) upiše ispunjen izazov i vrati ga u polju `izazov`.
  Gleda danas i juče, pa se partija završena pred ponoć ne izgubi.
- `dnevni_izazov(p_dan)`: cilj, moj napredak i ko ga je ispunio; samo danas i juče. Vraća i
  `sedmica` (moji ispunjeni dani od ponedjeljka do nedjelje) i `od` (prvi dan kad sam mogao igrati
  izazov), za ćilim na novoj početnoj ([`plan-pocetna.md`](plan-pocetna.md) §4).
- Klijent ne šalje bodove izazova: sve se računa iz `scores`.
- Test: `scripts/sql-tests/dnevni-cilj.mjs`.

Migracija ide **prije** objave aplikacije. Stara verzija aplikacije s njom radi normalno.

## 4. Aplikacija

- `launcher/DnevnaKartica.tsx`: kartica na početnom ekranu (cilj, igra, XP, traka napretka,
  „Igraj“ / „Probaj opet“ / „ispunjeno!“, „Ispunili: 3“). Zadnje stanje se pamti na telefonu.
- `launcher/Dnevni.tsx` (`/dnevni`): cilj, vrijeme do novog i ko je ispunio, danas i juče.
- `launcher/Play.tsx`: igra otvorena s kartice prvo kratko pokaže cilj; kad je ispunjen, iskoči
  „Dnevni izazov ispunjen! +10 XP“ (i novi nivo, ako ga ima).
- `lib/dnevni.ts` (čisto, testovi) i `lib/dnevniApi.ts` (poziv baze i zapis na telefonu).

## 5. Nije u ovoj verziji

Prikaz sedmice (podaci su u bazi, crta je nova početna), niz ispunjenih dana, ciljevi za Slagalicu i Čuvare čaršije, izbor cilja u Admin ekranu.

## 6. Objava

1. Primijeniti `0050_dnevni_cilj.sql` na živu bazu (jednom; tog dana kreće cilj 0).
2. Spojiti granu u `development` (minor verzija), pa po želji `main`.

## 7. Čišćenje poslije

Soliter i Block Blast još imaju kod starog izazova (`ctx.dnevni`), koji launcher više ne pokreće.
Izbacuje ga svaka igra u svom zadatku, a zatim se brišu polja `dnevni` u `games/types.ts`,
`dnevniSeed` i, novom migracijom, tabela `dnevni_rezultati` s funkcijama iz 0049 (stavke u `TODO.md`).
