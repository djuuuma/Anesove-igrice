# Plan: nova igra „Klikeri“ (`klikeri`)

Krug kredom na asfaltu, klikeri u sredini, tvoj na crti. Povučeš prstom unazad, pustiš, i izbiješ tuđe iz kruga. Ko prvi
izbije sedam, nosi pobjedu, a klikeri koje osvojiš idu u tvoju kesu.

![Klikeri: nišanjenje, sudar i kesa s osvojenim klikerima](../mockups/klikeri.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta): [`mockups/klikeri.html`](../mockups/klikeri.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje sa ostala četiri prijedloga i
zajednički način mjerenja: [`plan-nove-igre.md`](plan-nove-igre.md).

## 1. Ideja i šta je naše

- Igra iz dvorišta koju svi znaju, a na telefonu se rijetko vidi. Jedan potez, stvarna fizika, partija od 3–5 minuta.
- Od bilijara je razlikuje to što klikeri **ne idu u rupu nego iz kruga**, pa se isplati i razbiti gomilu i zaleći u
  krug.
- Klikeri su od pravog stakla: vrpca u sredini, svjetlo koje se lomi i svijetla mrlja na asfaltu ispod svakog. To je
  jedini ukras, sve drugo je kreda.
- Kesa je **samo za izgled**. Nijedan kliker nije jači od drugog i ništa se ne kupuje.

## 2. Pravila (Krug)

Pouzdana pisana pravila za klikere nisu nađena, a svaka mahala ima svoja. Ova su naša i lako se mijenjaju:

1. U krugu je 14 klikera, iste početne postavke za oba igrača. Gađaš s crte.
2. Povučeš unazad: smjer je suprotan od prsta, jačina je dužina povlačenja. Tačkice pokažu putanju do prvog sudara.
3. Sve što poslije udarca stane **izvan kruga** je tvoje.
4. Izbio si bar jedan: **gađaš ponovo**. Nisi: na redu je drugi.
5. Ako tvoj kliker ostane u krugu, sljedeći put gađaš **odatle**. Ako izađe, vraća se na crtu.
6. Prvi koji ima sedam pobjeđuje.

Da prvi igrač ne pobijedi u jednom nizu, u **prvom potezu nema ponovnog gađanja**. Toga u prijedlogu još nema.

**Fizika** (iz prijedloga): trenje 210 + 0,32 · brzina (px/s²), odbijanje 0,94, stalan korak 1/240 s. Račun koristi samo
sabiranje, množenje, dijeljenje i korijen, pa isti udarac na svakom telefonu mora dati isti ishod. Prijedlog je to
potvrdio ponavljanjem u istom Chromiumu; između iPhonea i Androida **nije provjereno**.

## 3. Modovi i sadržaj

- **Krug** (`klikeri`): protiv komšije u tri težine (Lako, Srednje, Teško).
- **Izazovi** (`klikeri-izazovi`): 40 nivoa koji se rješavaju u jednom do tri udarca, s 1–3 zvjezdice. Četiri dvorišta po
  deset nivoa, svako dodaje jednu stvar:

| Dvorište | Novo |
|---|---|
| Škola | osnove: pravo, ukoso, dva odjednom |
| Garaže | zid od kojeg se kliker odbije |
| Park | trava koja jako usporava |
| Čaršija | nagib: kaldrma polako vuče u stranu |

- **Dva igrača na istom telefonu:** isti krug, ekran se ne okreće, red je napisan imenom i bojom.

**Protivnik** isproba 48 udaraca kroz istu fiziku i uzme najbolji, uz malo drhtanje ruke. Težina mijenja samo broj
proba i drhtanje (12 / 48 / 120 proba; 4° / 1,7° / 0,6°). Nikad ne dobija pomoć koju ti nemaš.

**Kesa:** 24 klikera. Prvih deset je u prijedlogu (mačije oko, vrtlog, porculanac, mjehuraš, ćilibar, čelikar…). Novi
se dobije za pobjede i za zvjezdice, i uvijek se vidi šta treba za sljedeći.

## 4. Bodovi i rang-lista

- `klikeri`: bodovi partije = 100 po izbijenom + 200 za pobjedu + 50 po svakom izbijenom u istom nizu poslije prvog,
  puta težina (1 / 1,5 / 2). Server odbija više od 4.500 (svih 14 u jednom
  nizu, na Teško).
- `klikeri-izazovi`: zvjezdice, pa manje udaraca.
- Partija dva igrača na istom telefonu se ne upisuje.

## 5. Ekrani

1. **Početak:** asfalt i kreda, četiri reda napisana kredom: Protiv komšije, Izazovi, Dva igrača, Kesa.
2. **Igra:** gore rezultat i osvojeni klikeri u redu, u sredini krug, dole tvoj kliker. Na prvom udarcu ruka pokaže
   povlačenje i više se ne pojavi.
3. **Kesa:** izabrani kliker velik i okreće se pod prstom, ispod ostali u mreži, „Igraj ovim“.
4. **Izazovi:** nivoi kao kružići kredom, zvjezdice ispod.
5. **Kraj:** ko je pobijedio, šta je novo u kesi, „Ponovo“.

## 6. Izgled

- **Stil:** taman asfalt `#434E58`, bijela `#F4F1EA` i žuta `#FFE27A` kreda, sjena krošnje u uglu. Boju nose samo
  klikeri: narandžasta, zelena, plava, malina, tirkiz.
- **Slova:** Gabarito, podskup 21,9 KB.
- **Šta se pomjera:** klikeri se stvarno kotrljaju (vrpca u staklu se okreće koliko pređu), kreda se malo zapraši kad
  kliker pređe crtu. Pozadina stoji.

## 7. Brzina i grijanje

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 28 KB | 10,2 KB cijeli fajl |
| Skripta po kadru, sudar 15 klikera | ≤ 5 ms (95 %) | 1,6 ms sredina, 3,3 ms 95 % |
| Kadrova dok sve miruje | **0** | 0 |
| Poziva crtanja po kadru | ≤ 4 | 3 |
| Razmišljanje protivnika (48 proba) | bez zastoja | 50–63 ms odjednom |
| Spremno za igru | ≤ 900 ms | 1.298 ms |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Staklo crta grafički čip, a on **nije mjeren**: to je
najveća nepoznanica ovog plana i zato je prvi korak proba na telefonu.

Kako se to postiže:

- **Kad sve miruje, ne crta se ništa.** Većinu partije igrač nišani, a tada kadar nastane samo kad se
  prst pomjeri.
- **WebGL2 bez three.js** (three.js je 151 KB gzip). Cijela slika su tri poziva: tlo, sjene s mrljama svjetla, stakla.
- **Staklo** je 16 koraka po tački, samo unutar klikera. To je oko 4 % tačaka na ekranu. Ako kadar traje više od
  12 ms, igra prvo spusti korake na 10, pa gustinu piksela s 2 na 1,5.
- **Tlo** (asfalt, kreda, sjene) se nacrta jednom u teksturu. Prijedlog tu troši najviše vremena; u igri se zrno asfalta
  pravi u dva mala uzorka 256 × 256 koja se ponavljaju.
- **Protivnik** računa po osam proba između kadrova, pa nema zastoja od 60 ms.
- Ako telefon nema WebGL2 ili ga izgubi, klikeri se crtaju kao gotove slike na običnom platnu. Pravila su ista.

## 8. Zvuk i vibracija

Web Audio, bez fajlova. Sudar stakla su dva kratka visoka tona, čija jačina prati brzinu sudara; čelikar zvuči niže.
Kotrljanje je tih šum. Najviše šest zvukova odjednom. Vibracija 8–18 ms na tvom prvom sudaru.

## 9. Baza i značke

Migracija (sljedeći slobodan broj): redovi `klikeri` i `klikeri-izazovi`, granica bodova,
`klikeri_progress(user_id, nivo, zvjezdice, udarci)` i `klikeri_kesa(user_id, izabran)`. Koji su klikeri otključani se
računa iz pobjeda i zvjezdica, pa se ne može poslati lažna kesa.

| ID | Broji | Pragovi |
|---|---|---|
| `klikeri.pobjede` | pobjede protiv komšije | 10 / 50 / 150 |
| `klikeri.zvjezdice` | zvjezdice u izazovima | 30 / 75 / 120 |
| `klikeri.niz` | podvig: svih sedam u jednom nizu, na Teško | 1 |

## 10. Struktura koda

```
src/games/klikeri/
  index.ts           GameModule; mount učita KlikeriApp dinamičkim import()
  KlikeriApp.ts      ekrani, red poteza, čuvanje partije
  logic/fizika.ts    stalan korak, sudari (samo + − × ÷ i korijen)
  logic/pravila.ts   ko je na redu, šta je izvan, kraj
  logic/protivnik.ts probe po komadima
  levels/izazovi.ts  40 nivoa
  view/staklo.ts     WebGL2, dva programa; view/tlo.ts; view/rezerva.ts (bez WebGL2)
  view/kesa.ts, vrste.ts, zvuk.ts, klikeri.css, font/, logo.svg, CODEBASE.md
scripts/klikeri-izazovi.mjs   provjeri da je svaki nivo rješiv
```

## 11. Provjera

- **Vitest:** isti udarac daje isti ishod (zapisane vrijednosti na deset primjera, iste u Nodeu i pregledaču); klikeri
  nikad ne prođu jedan kroz drugi pri najvećoj brzini; pravila ponovnog gađanja; protivnik ne koristi ništa osim fizike.
- **Skripta za izazove:** traži najmanji broj udaraca za svaki nivo i odbije nivo koji se riješi slučajno (više od 5 %
  nasumičnih udaraca).
- **Protivnik protiv protivnika:** 500 partija; ko prvi igra smije dobiti najviše 55 %.
- **iPhone i Android:** isti zapis udarca mora dati isti ishod na oba. Bez toga nema dvoboja preko interneta.
- **iPhone:** kadar u najgorem sudaru i temperatura poslije deset partija.

## 12. Koraci

1. `igra/klikeri-osnova`: fizika, pravila, staklo na pravom telefonu, komšija. **Poslije ovoga se zna drži li telefon
   60 kadrova**; ako ne, ide rezervni način crtanja kao glavni.
2. `igra/klikeri-izazovi`: 40 nivoa i skripta.
3. `igra/klikeri-kesa`: kesa, dva igrača, zvuk, migracija i značke.
4. `igra/zajednicko-klikeri-pocetna`: mala scena i uvod na početnoj.

## 13. Rizici

- **Grafički čip na starijem telefonu** (gore: automatsko spuštanje i rezerva).
- **Prsti zaklanjaju kliker.** Povlačenje može početi bilo gdje na ekranu, ne samo na klikeru.
- **Boje klikera i slabovidnost.** Tvoj kliker uvijek ima žuti krug kredom; ostali su svi isti po vrijednosti, pa boja
  ništa ne odlučuje.

## 14. Pitanja za tebe

1. Kako su se klikeri igrali kod tebe: krug, rupa ili trokut? Pravila iz tvoje mahale su bolja od mojih.
2. Zvati ih **klikeri** ili drugačije (špekule, franje)?
3. Hoćeš li dvoboj preko interneta kao drugu fazu? Fizika je zato od početka ista na svakom telefonu, pa se šalje samo
   smjer i jačina.

**Nije u prvoj verziji:** dvoboj preko interneta, igra na rupu, mijenjanje klikera s drugima.
