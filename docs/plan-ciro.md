# Plan: nova igra „Ćiro“ (`ciro`)

Gradiš prugu uskog kolosijeka kroz bosanske doline. Gradovi traže ugalj, so, drvo i šljive, ti prstom povežeš mjesta, a
vozovi sami razvoze. Mreža raste, narudžbi je sve više, i u jednom trenutku nešto stane.

![Ćiro: prva pruga, razvijena mreža i izbor na kraju sedmice](../mockups/ciro.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta): [`mockups/ciro.html`](../mockups/ciro.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje sa ostala četiri prijedloga i
zajednički način mjerenja: [`plan-nove-igre.md`](plan-nove-igre.md).

## 1. Ideja i šta je naše

- Uzor za žanr su mirne igre crtanja mreža (Mini Metro). Zajedničko im je samo „povuci liniju, vozovi rade sami“.
- **Naše je da teren odlučuje.** Pruga ne ide pravo, nego sama potraži dolinu, a uzbrdo voz uspori. Zato je put kroz
  Doboj često brži od kraćeg preko planine, i zato tunel vrijedi.
- **Roba, ne putnici.** Zenica daje ugalj, Tuzla so, Zavidovići drvo, Vareš rudu, Gradačac šljive. Mreža ima smisla jer
  zna šta kome treba.
- Gradovi i granična Sava su na stvarnim koordinatama. Pruge koje igrač gradi su izmišljene; igra ne tvrdi da su sve
  tako postojale. Uski kolosijek (760 mm) i nadimak Ćiro jesu stvarni
  ([izvor](https://en.wikipedia.org/wiki/Bosnian-gauge_railways)).

## 2. Pravila

- **Linija:** izabereš jednu od tri boje i prevučeš od grada do grada. Produžava se s bilo kojeg kraja. Dodir na
  izabranu boju je briše i vraća materijal.
- **Voz:** ide linijom tamo i nazad, ima tri vagona, jedan vagon je jedan tovar. Uzima ono što neko na mreži traži.
- **Narudžba:** oblačić nad gradom s robom i prstenom koji se prazni. U početku traje 60 s, kasnije kraće (najmanje 38 s).
- **Kraj:** tri propuštene narudžbe. Do tada nema kazne ni žurbe na ekranu.
- **Sedmica** traje 140 s (7 dana po 20 s). U nedjelju igra stane i biraš **jednu od dvije** ponuđene stvari:

| Ponuda | Šta radi |
|---|---|
| Dva vagona | jedan voz vozi pet tovara umjesto tri |
| Tunel | jedna dionica prođe pravo kroz planinu |
| Drugi voz | dva voza na istoj liniji |
| Nova boja | četvrta, pa peta linija |
| Stanica s magacinom | grad čuva dva tovara unaprijed |

- **Presjedanje robe:** tovar smije preći s jedne linije na drugu gdje se dodiruju. Voz ga ostavi, sljedeći ga uzme.
- **Pauza** je uvijek dozvoljena i tada se smije graditi. Ovo je mirna igra, a ne utrka prstiju.

Prijedlog pojednostavljuje dvije stvari: nema presjedanja (voz razvozi samo po svojoj liniji) i ponude na kraju
sedmice se vide, ali ne djeluju.

## 3. Mape

Pet dolina, uspravnih kao ekran telefona. Sljedeća se otvori kad na prethodnoj isporučiš 40 tovara.

| Mapa | Gradova | Posebno |
|---|---:|---|
| **Bosna** | 11 | uči osnove, široka dolina u sredini |
| **Neretva** | 9 | jedna uska dolina, tuneli su najvredniji |
| **Vrbas** | 10 | dvije doline s jednim prevojem između |
| **Drina** | 10 | rijeka se prelazi samo na tri mosta |
| **Una** | 10 | gradovi razbacani, mnogo kratkih linija |

Gradovi se ne pojave odjednom: igra počne s četiri, a novi dolazi otprilike svakih 45 s. Redoslijed i narudžbe dolaze
iz broja partije (`src/lib/rng.ts`), pa se svaka partija može tačno ponoviti u testu.

Tačni gradovi, rijeke i roba po mapi su prvi posao u koraku 2 i idu tebi na uvid prije crtanja.

## 4. Bodovi i rang-lista

- Bod je **isporučen tovar**. Jedan broj, isti na ekranu i na listi.
- Svaka mapa je mod s vlastitim rekordom: `ciro` (Bosna), `ciro-neretva`, `ciro-vrbas`, `ciro-drina`, `ciro-una`.
- Partija traje 6–15 minuta, pa se **čuva sama** i nastavlja s početne („Nastavi“).
- Granica na serveru: 5.000 po partiji (nekoliko puta više od onog što mreža može razvesti).

## 5. Ekrani

1. **Mape:** pet malih reljefa jedan ispod drugog, s rekordom. Zaključana je siva i piše koliko fali.
2. **Igra:** gore dan i broj isporučenih, tri kružića za propuste, dole boje linija i zalihe. Cijela mapa stane na
   ekran, bez pomjeranja i zumiranja.
3. **Kraj sedmice:** dvije kartice, jedan dodir.
4. **Kraj partije:** mreža ostane na ekranu, broj isporučenih, najbolja linija, „Ponovo“.

## 6. Izgled

- **Stil:** štampana reljefna karta. Šest slojeva visine od `#E7EFD0` do `#629254`, rijeke `#4A9FD4`, daleko preko Save
  `#DFE6DC`, donja traka `#17352F`.
- **Linije:** `#D8402F`, `#1F6FC0`, `#E8A50F`, i još `#7A4BA8`, `#1E8A7A`. Uvijek s bijelim pragovima, a svaka ima i
  drugačiji razmak pragova, pa se razlikuju i bez boje.
- **Slova:** Barlow Semi Condensed (kao na tablama uz prugu), podskup 36,8 KB; cilj je ≤ 25 KB s dvije debljine.
- **Šta se pomjera:** vozovi, dim, prsteni narudžbi. Reljef je jedna slika.

## 7. Brzina i grijanje

Ovo je jedina od pet igara u kojoj se stalno nešto kreće, pa je štednja najvažnija.

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova i mapa) | ≤ 28 KB | 9,9 KB cijeli fajl |
| Skripta po kadru, tri linije | ≤ 6 ms (95 %) | 3,7 ms sredina, 5,5 ms 95 % |
| Kadrova u igri | 30/s, a 60/s dok prst vuče | do 60/s |
| Kadrova na pauzi i u izboru | 0 | 0 |
| Spremno za igru | ≤ 700 ms | 1.240 ms |
| Mapa (podaci, sve zajedno) | ≤ 60 KB | računa se na telefonu |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Vrijeme grafičkog čipa i grijanje pravog telefona **nisu
mjereni**. Usporen Chromium je stizao oko 35 kadrova u sekundi.

Kako se to postiže:

- **Reljef se računa pri gradnji, ne na telefonu.** Skripta `scripts/build_ciro_mape.mjs` zapiše obrise šest slojeva
  kao putanje. Telefon ih samo oboji u jednu sliku. Tako nestaje najveći dio od 1.240 ms.
- **Pruge su druga slika** i crtaju se ponovo samo kad se mreža promijeni. Kadar je tada: dvije slike, vozovi, dim i
  prsteni.
- **Simulacija ide 20 puta u sekundi,** stalnim korakom, a crtanje samo popunjava između. Isti račun na svakom telefonu.
- **Putevi robe** se računaju pretragom grafa samo kad se mreža promijeni (najviše 14 gradova, ispod 1 ms).
- Dim je najviše 40 kružića iz unaprijed zauzetog niza. Bez zamućenja i sjena u toku igre.

## 8. Zvuk i vibracija

Web Audio, bez fajlova. Tiho „tak-tak“ preko sastava, glasnije što je više vozova, i dvotonska zviždaljka kod prve
isporuke na novoj liniji. Narudžba pred istekom ima jedan mekan ton, bez alarma. Vibracija 8 ms kad se grad zakači.

## 9. Baza i značke

Migracija (sljedeći slobodan broj): pet redova u `public.games` i granica bodova. Rang-liste rade s postojećom
tabelom `scores`, pa nove tabele nema.

| ID | Broji | Pragovi |
|---|---|---|
| `ciro.isporuke` | ukupno isporučenih tovara | 200 / 1.000 / 4.000 |
| `ciro.doline` | mape sa bar 80 isporučenih | 1 / 3 / 5 |
| `ciro.bez-tunela` | podvig: 100 isporuka na Neretvi bez ijednog tunela | 1 |

## 10. Struktura koda

```
src/games/ciro/
  index.ts          GameModule s pet modova; mount učita CiroApp dinamičkim import()
  CiroApp.ts        ekrani, pauza, čuvanje partije
  logic/mreza.ts    linije, presjedanja, putevi robe
  logic/teren.ts    visina i traženje doline za dionicu
  logic/sim.ts      korak 20 Hz: vozovi, narudžbe, sedmica (čisto, iz broja partije)
  mape/*.json       obrisi reljefa, rijeke, gradovi (pravi ih skripta)
  view/karta.ts, view/pruge.ts, view/vozovi.ts, view/ikone.ts
  sacuvano.ts, zvuk.ts, ciro.css, font/, logo.svg, CODEBASE.md
scripts/build_ciro_mape.mjs
```

## 11. Provjera

- **Vitest:** ista partija iz istog broja daje isti rezultat; roba uvijek stiže ako veza postoji; dionica nikad ne ide
  pravo preko najvišeg sloja bez tunela; čuvanje i nastavak daju istu partiju.
- **Automatski igrač** (skripta): 200 partija po mapi, sredina treba biti 60–110 isporuka. Bez toga se težina samo
  nagađa. Ovo za prijedlog **nije urađeno**, pa su brojevi narudžbi iz §2 početna vrijednost.
- **Chromium:** cijela prva sedmica dodirom, na 360 × 640 i 430 × 932; imena gradova se nigdje ne preklapaju.
- **iPhone:** 15 minuta bez prekida, mjeri se baterija i temperatura.

## 12. Koraci

1. `igra/ciro-mreza`: linije, vozovi, narudžbe, presjedanje, jedna mapa bez ukrasa, automatski igrač. **Tu se odluči da
   li je zabavno**, prije nego što se ulaže u izgled.
2. `igra/ciro-mape`: skripta za reljef, svih pet dolina, ikone, vozovi.
3. `igra/ciro-zavrsno`: sedmične ponude, čuvanje, zvuk, migracija i značke.
4. `igra/zajednicko-ciro-pocetna`: mala scena i uvod na početnoj.

## 13. Rizici

- **Najveći posao od pet.** Balans narudžbi, presjedanje i pet mapa traže najviše probe.
- **Prsti na malom ekranu.** Gradovi su bar 44 px razmaknuti za dodir, a kod gustih mapa bira se najbliži.
- **Previše na ekranu.** Zato nema novca ni menija s nadogradnjama: samo linije i jedan izbor sedmično.

## 14. Pitanja za tebe

1. Jesu li ti draže doline ili cijela BiH na jednoj mapi? Predlažem doline, jer imena stanu i brže se uči.
2. Smije li partija trajati do 15 minuta? Ostale igre su uglavnom kraće, zato se ova čuva sama.

**Nije u prvoj verziji:** putnici, novac, dvoboj, uređivač mapa, noć i zima.
