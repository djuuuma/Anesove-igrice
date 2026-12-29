# Plan: nova igra „Sudoku“ (`sudoku`)

Zahtjev vlasnika od 2026-12-28: klasični sudoku, 20 nivoa od najlakšeg ka težem, izgled „prebrutalno dobar“,
tri dizajna na uvid prije izrade.

**Status (2026-12-29):** svi koraci iz §9 su napravljeni u dizajnu **C. Boja** (izbor vlasnika 2026-12-28), izdanje 1.4.0.
Otvoreno: brzina, grijanje i osjećaj težine na pravom iPhoneu nisu potvrđeni.

## 1. Tri dizajna

Prva tri dizajna (Kamen, Ćilim, Vitraž) je vlasnik odbio 2026-12-28: „zbunjujući i nisu intuitivni, previše su too much“.
Od tada važi: **bez glumljenih materijala, priča i mapa-slika.** Raspored je isti u sva tri nova dizajna, a
razlikuju se samo boje, slova i jedan detalj.

Igrivi prijedlog: [`mockups/sudoku-smjerovi.html`](../mockups/sudoku-smjerovi.html), pregled na jednoj slici:
[`mockups/sudoku-smjerovi.jpg`](../mockups/sudoku-smjerovi.jpg).

| | **A. Papir** | **B. Noć** | **C. Boja** |
|---|---|---|---|
| Tabla | bijela, crne linije | tamna, tanke linije | bijele kutije na punoj boji |
| Zadati broj | štampan, crn | bijel | crn |
| Tvoj broj | pisan rukom, plava hemijska | topla narandžasta | boja nivoa |
| Izabrano polje | žuto kao marker | svijetli, red i kolona blijede od njega | debeli okvir |
| Greška | zaokružena crvenom | crveno polje | crveno polje |
| Poseban detalj | broj se ispiše potezom | svjetlo oko polja | svaka težina ima svoju boju |
| Slabost | bijel ekran uveče | najmanje poseban | jake boje u dugoj partiji |

**Izabrano: C (Boja).** U igri je u odnosu na prijedlog promijenjeno: izabrano polje je žuto (okvir u boji ekrana se u
uglu table gubio), greška je puno crveno polje, Teško je narandžasto umjesto crveno (da se ne miješa s greškom), a
igračevi brojevi na Majstorskom su svjetlije ljubičasti od ekrana (da se razlikuju od zadatih).

## 2. Pravila

- Klasični 9 × 9: svaki red, kolona i kutija 3 × 3 imaju brojeve 1–9. Svaki nivo ima tačno jedno rješenje i
  rješava se logikom, bez pogađanja.
- **Greška se pokaže odmah** i broji se, ali partija nikad ne propada.
- **Bilješke:** mali brojevi u polju; sami se brišu kad se broj upiše u isti red, kolonu ili kutiju.
- **Savjet** ne upiše broj odmah. Prvi dodir osvijetli mjesto i kaže zašto („U ovoj kutiji 7 može samo ovdje“),
  a drugi upiše broj. Koristi isti rješavač kojim su nivoi ocijenjeni.
- **Poništi** je besplatno i neograničeno.
- **Tačan broj se zaključa** (mijenja ga samo „Poništi“).
- **Zvjezdice:** 3 = bez greške i savjeta; 2 = do dvije greške i do dva savjeta; 1 = riješeno.
- **Otključavanje:** otvorena su prva tri neriješena nivoa (kao u Block Escapeu), da jedan težak nivo ne zaustavi igrača.

## 3. Nivoi

Probni generator je 2026-12-28 napravio stvarnih 20 nivoa; svi su u prijedlogu i mogu se igrati. Posebnom provjerom je
potvrđeno da svaki ima tačno jedno rješenje. **Težina** je zbir cijena svih koraka koje čovjek mora napraviti, pa
raste i kad je zadatih brojeva više.

| Nivoi | Težina | Zadatih | Ocjena | Šta treba znati |
|---|---|---|---|---|
| 1–5 | Lako | 43 → 35 | 38 → 46 | jedino mjesto u kutiji |
| 6–10 | Srednje | 24–34 | 50 → 69 | jedino mjesto u redu i koloni, jedini mogući broj |
| 11–15 | Teško | 30 → 24 | 78 → 147 | zaključani brojevi, parovi |
| 16–20 | Majstorski | 26–28 | 155 → 215 | X-krilo, XY-krilo, sabljarka |

- Ocjena raste sa svakim nivoom, bez skoka unazad.
- Konačnih 20 se bira iz istog generatora (`scripts/build_sudoku.mjs`). Ocjena je računska: kako se težina stvarno
  osjeća, treba da potvrdi igranje, posebno prelazi 5→6, 10→11 i 15→16.
- **Objavljen nivo se više ne mijenja**, jer za njega važe upisani rezultati.

## 4. Ekrani

1. **Nivoi:** četiri reda po pet (Lako, Srednje, Teško, Majstorski), zvjezdice na riješenim, jedno dugme „Igraj nivo N“.
2. **Partija:** gore nivo i vrijeme; tabla preko cijele širine; Poništi, Obriši, Bilješke, Savjet; red dugmadi
   1–9. Broj izblijedi kad je svih devet upisano.
3. **Kraj:** kratak talas preko table, zvjezdice, vrijeme, greške, „Igraj nivo N+1“ i „Svi nivoi“, ispod riješene table.
4. **Nivo 20:** isti kraj, uz poruku da je svih 20 riješeno i ukupan broj zvjezdica.

- Označeno polje, njegov red, kolona i kutija, te isti brojevi su istaknuti. Na računaru rade strelice i brojevi.
- Vrijeme stoji na pauzi, dok je otvoren savjet i dok je aplikacija u pozadini; pauza sakrije brojeve. Svaki nivo pamti
  svoju započetu partiju, a dugme „Nastavi nivo N“ nudi zadnju.
- Radi od 360 × 640 naviše. Bez animacija kad je uključeno smanjeno kretanje.
- Pristupačnost: tabla je 81 pravo dugme, da čitač ekrana pročita „red 3, kolona 5, broj 7“.

## 5. Crtanje i grijanje telefona

- Tabla je običan HTML i CSS, font Rubik je u folderu igre. Bez WebGL-a i bez three.js.
- Dok igrač razmišlja, mijenja se samo sat, jednom u sekundi. Bez beskonačnih animacija.
- Upis traje oko 0,3 s, kraj nivoa oko 1,5 s.
- **Nije provjereno:** osjećaj i grijanje na pravom iPhoneu (korak 3).

## 6. Zvuk i vibracija

Web Audio, bez fajlova, po postavkama launchera. Tiho i kratko: upis, bilješka, greška, popunjen
red, kolona ili kutija, kraj nivoa.

## 7. Napredak i baza

- Prvo se čuva na uređaju (`sudoku.napredak.<id|gost>`, `sudoku.partije.<id|gost>`), zatim na nalogu; spajanje po nivou
  uzima više zvjezdica i kraće vrijeme, svako posebno.
- **Kad se šalje na nalog:** pri otvaranju igre, poslije svakog riješenog nivoa i kad se vrati internet. Jedan zahtjev u
  isto vrijeme; nivo riješen usput šalje se odmah poslije njega. Greška se igraču ne pokazuje. Gost ništa ne šalje.
- **Započete partije** ostaju samo na uređaju, i kad je taj nivo u međuvremenu riješen na drugom uređaju.
- **Migracija `0052_sudoku.sql`:**
  - red u `games`: `('sudoku', 'Sudoku')`;
  - tabela `sudoku_napredak` (igrač, nivo 1–20, zvjezdice 1–3, najbolje vrijeme); čita se samo svoje, upis samo kroz funkciju;
  - `sudoku_sync(p_rezultati)`, `get_sudoku_leaderboard(p_limit)`, `get_my_sudoku()`; skriveni nalozi se preskaču;
  - PGlite test `scripts/sql-tests/sudoku.mjs`.
- **Rezultat za statistiku:** svaki riješen nivo je jedna partija; bodovi su sve zvjezdice do tada, a trajanje vrijeme te
  partije. Zato Postavke i profil kao rekord pokazuju ukupan broj zvjezdica.
- **Rang-lista:** po ukupnim zvjezdicama (najviše 60). Pri istom broju zvjezdica bolji je ko ima više riješenih nivoa (da
  kraći zbir vremena ne bude nagrada za manje riješenih), pa tek onda ko ima kraći zbir najboljih vremena.
- **Značke** (tri nova reda u `dostignuca_spisak`, računa ih baza iz napretka na nalogu); „Svestrani“ se ne mijenja:

| ID | Ime | Uslov |
|---|---|---|
| `sudoku.nivoi` | Kutija po kutija | 5 / 10 / 20 riješenih nivoa |
| `sudoku.zvjezdice` | Zvjezdani red | 20 / 40 / 60 zvjezdica |
| `sudoku.podvig` | Bez gumice | nivo 20 bez greške i savjeta |

## 8. Struktura koda

Stvarno stanje je u `src/games/sudoku/CODEBASE.md`.

## 9. Koraci izrade

1. **Izbor dizajna** i odgovori iz §10.
2. Grana `igra/sudoku-igra` u svom worktreeu. Logika, rješavač, generator i 20 nivoa, s testovima.
3. **Tabla i brojevi u izabranom dizajnu, pa proba na iPhoneu.** Vlasnik je 2026-12-29 rekao da se nastavi; utisak s
   telefona još nije zapisan.
4. Spisak nivoa, kraj nivoa, završetak igre, zvuk.
5. Migracija 0052, sinhronizacija, rang-lista, značke. Migracija ide na živu bazu prije objave igre.
6. Odvojena mala promjena `igra/zajednicko-sudoku-ulaz`: sličica na početnoj i uvod pri ulasku (`scene/`, `uvod/`).
7. Red u `registry.ts`, `README.md` i `CODEBASE.md`, testovi, build, spajanje kao nova manja verzija kad kažeš.

## 10. Otvorena pitanja

1. ~~Koji dizajn?~~ Boja (2026-12-28).
2. **Ime igre:** izdato kao „Sudoku“ (prijedlog).
3. **Rang-lista** je napravljena po prijedlogu: zvjezdice, pa vrijeme (§7). Ili ipak samo po vremenu?
