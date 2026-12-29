# Plan: nova igra „Vodovod“ (`vodovod`)

Okrećeš kamene kanale dok voda s vrela ne stigne do svakog šadrvana u mahali. Gdje voda prođe, suha zemlja postane bašta, pa
cijela slika od pijeska pređe u zeleno.

![Vodovod: suha mahala, mahala s vodom i Ilidža s toplom vodom](../mockups/vodovod.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta): [`mockups/vodovod.html`](../mockups/vodovod.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje s ostala tri prijedloga i način
mjerenja: [`plan-nove-igre-2.md`](plan-nove-igre-2.md).

## 1. Ideja i šta je naše

- Vrsta slagalice je poznata (Pipes, Net). Naše je sve ostalo: mjesto, slika koja se mijenja, i topla voda.
- **Nagrada je vidljiva na svakom potezu.** Dobar potez ozeleni komad zemlje, a kanal otvoren u prazno pljuska. Ne treba
  brojač
  da vidiš jesi li bliže.
- **Priča je stvarna.** Sarajevo je vodovod dobilo u 15. stoljeću, uz Isa-bega Ishakovića; Gazi Husrev-begov je bio dug 13
  km,
  a na kraju osmanskog doba grad je imao 156 javnih česmi i 68 starih vodovoda od glinenih i drvenih cijevi. Izvori:
  [Slobodna Evropa](https://www.slobodnaevropa.org/a/sarajevo-cesme-voda/33099951.html),
  [Javne česme u Sarajevu, D. Jozić](https://prizes.new-european-bauhaus.europa.eu/system/files/webform/champions/863/CONFERENCE-PUBLIC%20FOUNTAINS-Javne_cesme_u_Sarajevu_-_Dino_Jozic.pdf).
  Jedna takva rečenica po mahali, s izvorom, a ne lekcija.
- **Čega nema:** redova s kanisterima (podsjeća na opsadu) i poplava.

## 2. Pravila

1. Dodir okrene pločicu za četvrt kruga udesno. Uzastopni dodiri iste pločice su **jedan potez**.
2. Nivo je riješen kad voda stigne do svake pločice i nigdje ne ističe.
3. **Tri kapi:** najmanji mogući broj poteza. Dvije: do 25 % više. Jedna: riješeno.
4. **Savjet** okrene jednu pločicu na pravo mjesto. S njim nivo nosi najviše jednu kap.
5. „Poništi“ vraća potez bez kazne, koliko god puta.

Elementi dolaze jedan po jedan:

| Element | Šta radi |
|---|---|
| Kuća | prepreka, tu nema kanala |
| **Zavrtana pločica** | ne okreće se; prva daje oslonac za razmišljanje |
| **Topla voda** | drugo vrelo; ide samo u hamame, a ne smije se spojiti s hladnom |

## 3. Sadržaj

**72 nivoa u šest mahala po 12**, i u svakoj zadnji je najteži. Otvorena su tri neriješena, pa jedan težak ne zaustavlja.

| Mahala | Tabla | Novo | Poteza za tri kapi |
|---|---|---|---:|
| Kovači | 4 × 5 | osnova | 11–19 |
| Bistrik | 5 × 6 | kuće i račve | 18–26 |
| Vratnik | 5 × 7 | zavrtane pločice | 21–28 |
| Ilidža | 5 × 7 | topla voda | 23–30 |
| Mejtaš | 6 × 8 | veličina | 29–42 |
| Trebević | 7 × 9 | sve zajedno | 37–50 |

- **Nivoe pravi skripta** ([`build_vodovod.mjs`](../scripts/build_vodovod.mjs), zasad proba). Za probu je napravila 160 tabli (osam postavki po 20) i svaka je imala **tačno
  jedno rješenje**; 149 se riješe čistim zaključivanjem, bez ijednog pogađanja. Raspon poteza u tabeli je iz te probe.
- U igru ulaze samo nivoi bez pogađanja. Skripta ih poreda po broju zaključaka koje treba izvesti, a krajnji izbor
  prođe ruka: lijepa mreža kanala se bira okom.
- **Vrelo dana:** jedna tabla od datuma, ista za sve, s nizom dana. Tek poslije prve verzije.

## 4. Bodovi i rang-lista

- Rekord je **zbir kapi** (najviše 216). Kod istog zbira bolji je onaj s manje poteza ukupno.
- Najmanji broj poteza za svaki nivo stoji i u bazi, pa server odbija nemoguć rezultat.

## 5. Ekrani

1. **Mahale:** grad odozgo s rijekom u sredini. Mahala koju si riješio je zelena, ostale su pijesak. Dodir otvori 12 nivoa.
2. **Igra:** gore ime mahale i potezi, dole Poništi, Savjet i Ispočetka. Bez uputstva u prozoru: prvi nivo ima tri pločice
   koje
   treba okrenuti i kod prve stoji prst.
3. **Kraj nivoa:** tabla ostane na ekranu u punoj zelenoj, dole kapi i dugme s imenom sljedećeg nivoa.

## 6. Izgled

- **Stil:** mahala odozgo u toplim bojama, kameni kanali, crveni krovovi s četiri vode, okrugle krošnje. Pozadina iz
  `#F0BD74` prelazi
  u `#A5D977`, voda je tirkizna, topla narandžasta `#F2603C`, a ploča na kraju tamnoplava.
- **Slova:** Reem Kufi (OFL), oblik kufskog pisma u latinici, podskup 13,4 KB.
- **Šta se pomjera:** pločica se okrene s blagim odskokom, voda poteče polje po polje, bašta nikne iza nje. Sjaj na vodi
  klizi
  nekoliko sekundi pa stane.
- **Boja nije jedini znak:** hamam ima kupolu, a šadrvan nema. Topla voda u igri dobija i mjehuriće, čega u prijedlogu još
  nema.

## 7. Brzina i grijanje

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 16 KB | 9,8 KB cijeli fajl |
| Svi nivoi (gzip) | ≤ 5 KB | nije mjereno |
| Skripta po kadru, voda teče | ≤ 8 ms (95 %) | 4,0 ms sredina, 7,4 ms 95 % |
| Kadrova kad se ništa ne kreće | 0 | 0 |
| Spremno za igru | ≤ 600 ms | 646 ms |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2, tabla 6 × 8 dok skripta okreće pločice. Pravi telefon i
grijanje **nisu mjereni**.

- Svaka vrsta pločice, kuća i krošnja se crta jednom u sličicu. Zemlja i kanali su jedna slika, a mijenja se samo dotaknuto
  polje.
- Kadar prelazi preko **svih** polja samo dok voda teče; u igri se crtaju samo polja koja se mijenjaju. To spušta 95 % s
  7,4 ms.
- Tok vode je pretraga po najviše 63 polja, ispod milisekunde.

## 8. Zvuk i vibracija

Web Audio, bez fajlova: kamen o kamen pri okretanju, žubor koji je puniji što je više česmi spojeno, i kratak ton za svaki
šadrvan. Tonovi idu po ljestvici, pa riješen nivo sam odsvira frazu. Vibracija 8 ms po okretanju.

## 9. Baza i značke

Sljedeći slobodan broj migracije (sad je to 0055): red `vodovod` u `public.games`, tabela
`vodovod_napredak(user_id, nivo, kapi, potezi)` i RPC `vodovod_sync` po uzoru na `klikeri_sync`.

| ID | Broji | Pragovi |
|---|---|---|
| `vodovod.kapi` | ukupno kapi | 60 / 140 / 216 |
| `vodovod.mahale` | mahale s vodom u svih 12 nivoa | 1 / 3 / 6 |
| `vodovod.majstor` | podvig: cijela mahala s tri kapi, bez savjeta i bez „Poništi“ | 1 |

## 10. Struktura koda

```
src/games/vodovod/
  index.ts          GameModule; mount: lijeno(() => import('./igra'))
  igra.ts           stilovi i pokreni(); VodovodApp.ts ekrani i tok
  logic/voda.ts     kuda voda ide, gdje ističe, miješa li se (čisto)
  logic/potezi.ts   brojanje poteza, kapi, poništavanje, savjet
  data/nivoi.ts     pravi ga scripts/build_vodovod.mjs, ne mijenja se ručno
  view/plocice.ts   kanali, kuće, šadrvani, hamami; view/tabla.ts kadar
  net/napredak.ts   kapi na nalogu; lokalna kopija po igraču
  zvuk.ts, vodovod.css, font/, logo.svg, CODEBASE.md
```

## 11. Provjera

- **Vitest:** svaki nivo ima tačno jedno rješenje, rješava se bez pogađanja, i upisani najmanji broj poteza je tačan; topla i
  hladna se nikad ne spoje u rješenju.
- **SQL (PGlite):** granice poteza po nivou, spajanje napretka s dva uređaja, skriveni nalozi.
- **Chromium:** svih 72 nivoa dodirom na 390 × 844; po jedan iz svake mahale na 360 × 640 i 430 × 932. Na 360 px širine
  polje na tabli 7 × 9 je oko 49 px, dovoljno za prst.
- **Telefon:** deset minuta igre, telefon ne smije biti vruć.

Urađeno na prijedlogu: svih pet nivoa riješeno dodirima za tri kapi na 360 × 640 i 390 × 844, bez greške.

## 12. Koraci

Svaka stavka je jedan commit.

1. `igra/vodovod-osnova`: pravila s testovima · skripta i 72 nivoa · pločice i voda · igra i kraj nivoa · zvuk.
2. `igra/vodovod-napredak`: ekran mahala · čuvanje na uređaju · migracija s testom · rang-lista i značke.
3. `igra/zajednicko-vodovod-pocetna`: sličica i uvod na početnoj (odvojeno, zajednički kod).

## 13. Rizici

- **Jednoličnost.** Zato novi element svakih 12 nivoa i kratke mahale; najviše vrijedi topla voda, pa dolazi u sredini.
- **Sitna polja** na tabli 7 × 9 i telefonu od 360 × 640. Ako smeta, zadnja mahala ostaje na 6 × 8.
- **Ploča na kraju pokriva dva reda** table na 360 × 640. U igri se tabla smanji umjesto da se podigne.
- **Istorija.** Svaka činjenica u igri mora imati izvor; podaci u §1 su iz rezultata pretrage, pa ih
  prije ugradnje treba potvrditi. Tačna godina prvog vodovoda nije potvrđena, zato piše samo stoljeće.

## 14. Pitanja za tebe

1. Koje mahale želiš? Mogu biti i drugi gradovi (Travnik, Mostar, Banja Luka).
2. Ime: **Vodovod**, **Česma** ili **Šadrvan**?
3. Treba li Vrelo dana odmah, ili tek kad vidimo da se igra?

**Nije u prvoj verziji:** Vrelo dana, pravljenje svojih nivoa, igra na vrijeme.
