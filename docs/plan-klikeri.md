# Plan: nova igra „Klikeri“ (`klikeri`)

Krug kredom na asfaltu, klikeri u sredini, tvoj na crti. Povučeš prstom unazad, pustiš, i izbiješ tuđe iz kruga. Ko prvi
izbije sedam, nosi pobjedu, a klikeri koje osvojiš idu u tvoju kesu.

![Klikeri: nišanjenje, sudar i kesa s osvojenim klikerima](../mockups/klikeri.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta): [`mockups/klikeri.html`](../mockups/klikeri.html).

**Status (2026-12-29):** igra je napravljena: krug protiv komšije, 40 izazova, dva igrača, kesa, zvuk, značke, sličica i
uvod na početnoj. Migracija `0054_klikeri.sql` je napisana i testirana, ali **nije pokrenuta na živoj bazi**. Nije
provjereno na pravom telefonu (§11). Ispod piše kako igra stvarno radi; gdje se razlikuje od prijedloga, piše i zašto.
Kod je opisan u [`src/games/klikeri/CODEBASE.md`](../src/games/klikeri/CODEBASE.md).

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
5. Gađa se **uvijek s crte**. Prije udarca kliker možeš povući lijevo ili desno po njoj.
6. Prvi koji ima sedam pobjeđuje.

**Šta je promijenjeno i zašto.** U prijedlogu se gađalo odatle gdje kliker stane. U igri dva računara tada je drugi
igrač dobijao oko 98 % partija: prvi razbije gomilu, a drugi samo pokupi. S pravilom 5 onaj ko počinje dobija oko
polovine partija (§3), pa ne treba ni poseban izuzetak za prvi udarac.

**Fizika:** trenje 440 + 0,32 · brzina (px/s²), odbijanje 0,86 (o zid 0,72), trava usporava 3,4 puta jače, stalan korak
1/240 s. Udarac se smiri za 1–1,5 s. Račun koristi samo sabiranje, množenje, dijeljenje i korijen, pa isti udarac na
svakom telefonu mora dati isti ishod. To čuva test sa zapisanim vrijednostima; između iPhonea i Androida **nije
provjereno**.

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

U izazovu se izbija sve iz kruga, a crni klikeri moraju ostati. Tri zvjezdice su za određen broj udaraca, dvije za jedan
više, jedna za dva više. Svaki nivo je napravila i provjerila skripta (`scripts/build_klikeri.mjs`): za svaki postoji
rješenje za tri zvjezdice, a nivo koji riješi nasumično gađanje je odbačen.

**Protivnik** isproba nekoliko udaraca kroz istu fiziku i uzme najbolji, uz malo drhtanje ruke. Težina mijenja samo to,
pa komšija nikad nema pomoć koju ti nemaš. Računar protiv računara, po 100 partija:

| | Lako | Srednje | Teško |
|---|---:|---:|---:|
| Proba po udarcu | 4 | 9 | 24 |
| Drhtanje smjera | 6,3° | 3,4° | 1,7° |
| Udaraca koji nešto izbiju | 35 % | 53 % | 78 % |
| Udaraca u partiji | 28 | 18 | 11 |
| Dobija onaj ko počinje | 49 % | 53 % | 49 % |

Lako dobije 6 % partija protiv Srednjeg, a Srednje 13 % protiv Teškog.

**Kesa:** 24 klikera. Četiri su tu od početka, ostali se dobiju za pobjede (1–75) i za zvjezdice (6–120), i uvijek se vidi
šta treba za sljedeći. Kliker iz kese biraš za svoj.

## 4. Bodovi i rang-lista

- `klikeri`: pobjeda nosi 1000 + 100 po klikeru razlike + 50 po klikeru u najdužem nizu, puta težina (1 / 1,5 / 2).
  Rekord je **zbir u nizu pobjeda**: svaka sljedeća pobjeda dodaje svoje bodove, a poraz prekida niz. Za poraz se upiše
  50 po izbijenom puta težina, što je uvijek manje od 1000, pa baza zna šta je pobjeda.
- `klikeri-izazovi`: ukupan broj zvjezdica (najviše 120).
- Partija dva igrača na istom telefonu se ne upisuje.

## 5. Ekrani

1. **Početak:** krug s tvojim klikerima, veliko žuto dugme „Igraj protiv komšije“ (ili „Nastavi partiju“), izbor težine, pa
   Izazovi, Dva igrača i Kesa.
2. **Igra:** gore rezultat i osvojeni klikeri u redu, u sredini krug, dole tvoj kliker na crti. Na prvom udarcu piše
   kako se gađa.
3. **Kesa:** izabrani kliker velik i okreće se pod prstom, ispod ostali u mreži, „Igraš ovim“.
4. **Izazovi:** nivoi po dvorištima, zvjezdice ispod. Otvorena su prva tri neriješena.
5. **Kraj:** rezultat, bodovi, niz i novi kliker u kesi, koji se dokotrlja u krug.

Ishod udarca se izračuna i sačuva čim pustiš prst, pa izlazak iz igre ne može poništiti loš udarac.

## 6. Izgled

- **Stil:** taman asfalt `#434E58`, bijela `#F4F1EA` i žuta `#FFE27A` kreda, sjena krošnje u uglu. Boju nose samo
  klikeri: narandžasta, zelena, plava, malina, tirkiz.
- **Slova:** Gabarito, podskup 17,4 KB.
- **Šta se pomjera:** klikeri se stvarno kotrljaju (vrpca u staklu se okreće koliko pređu), kreda se malo zapraši kad
  kliker pređe crtu. Pozadina stoji.

## 7. Brzina i grijanje

| | Cilj | Izmjereno u igri* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 28 KB | 25,6 KB (23,3 kod + 2,3 stilovi) |
| Skripta po kadru, prvi udarac u gomilu | ≤ 5 ms (95 %) | 0,2 ms sredina, 2,3 ms 95 % |
| Poziva crtanja dok sve miruje | **0** | 0 |
| Poziva crtanja po kadru | ≤ 4 | 3 |
| Razmišljanje komšije na Teško | bez zastoja | u komadima od 5 ms |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844. Staklo crta grafički čip, a on **nije mjeren**: to se može
vidjeti samo na pravom telefonu.

Kako se to postiže:

- **Kad sve miruje, ne crta se ništa.** Većinu partije igrač nišani, a tada kadar nastane samo kad se
  prst pomjeri.
- **WebGL2 bez three.js** (three.js je 151 KB gzip). Cijela slika su tri poziva: tlo, sjene s mrljama svjetla, stakla.
- **Staklo** je 16 koraka po tački, samo unutar klikera (oko 4 % ekrana). Listovi boje u staklu se računaju tačno, a ne
  uzorkom, pa nema pruga ni s malo koraka. Ako su kadrovi u prosjeku sporiji od 22 ms, igra prvo spusti korake na 10,
  pa gustinu piksela s 2 na 1,5, i to pamti sedam dana.
- **Tlo** (asfalt, kreda, sjene) se nacrta jednom u teksturu.
- **Protivnik** računa po malo između kadrova.
- Ako telefon nema WebGL2 ili ga izgubi, klikeri se crtaju kao gotove slike na običnom platnu. Pravila su ista.

## 8. Zvuk i vibracija

Web Audio, bez fajlova. Sudar stakla su dva kratka visoka tona, čija jačina prati brzinu sudara; čelikar zvuči niže.
Kotrljanje je tih šum. Najviše šest zvukova odjednom. Vibracija 8–18 ms na tvom prvom sudaru.

## 9. Baza i značke

Migracija `0054_klikeri.sql` (0053 drži nespojen rad na Slagalici): redovi `klikeri` i `klikeri-izazovi`, tabela
`klikeri_napredak(user_id, nivo, zvjezdice, udarci)` i RPC `klikeri_sync`, koji spaja napredak i vrati broj pobjeda. Pobjede
baza broji iz upisanih rezultata, a kesa se računa iz pobjeda i zvjezdica, pa se ne može poslati lažna. **Mora se
pokrenuti prije objave igre**, inače se rezultati ne upisuju. Test: `scripts/sql-tests/klikeri.mjs`.

| ID | Broji | Pragovi |
|---|---|---|
| `klikeri.pobjede` | pobjede protiv komšije | 10 / 50 / 150 |
| `klikeri.zvjezdice` | zvjezdice u izazovima | 30 / 75 / 120 |
| `klikeri.niz` | podvig: svih sedam u jednom nizu, na Teško | 1 |

## 10. Struktura koda

Vidi [`src/games/klikeri/CODEBASE.md`](../src/games/klikeri/CODEBASE.md).

## 11. Provjera

Urađeno: Vitest (fizika, pravila, protivnik, bodovi, spremanje, svih 40 izazova rješivo za tri zvjezdice), test migracije u
PGlite, i prolazak kroz sve ekrane u Chromiumu na 360 × 640, 390 × 844, 430 × 932 i 1024 × 768, sa smanjenim
animacijama, bez WebGL2 i s izgubljenom grafikom usred partije.

**Ostaje, samo na pravom telefonu:**

- drži li 60 kadrova u razbijanju gomile i grije li se poslije deset partija (iPhone i slabiji Android);
- zvuk i vibracija;
- isti udarac s istim ishodom na iPhoneu i Androidu. Bez toga nema dvoboja preko interneta.

## 12. Rizici

- **Grafički čip na starijem telefonu** (§7: automatsko spuštanje i crtanje bez WebGL2).
- **Prsti zaklanjaju kliker.** Povlačenje može početi bilo gdje na ekranu, ne samo na klikeru.
- **Boje klikera i slabovidnost.** Tvoj kliker je uvijek na crti; ostali svi vrijede isto, pa boja ništa ne odlučuje. Crni
  klikeri u izazovima se razlikuju i po svjetlini.

## 13. Pitanja za tebe

1. Kako su se klikeri igrali kod tebe: krug, rupa ili trokut? Pravila iz tvoje mahale su bolja od mojih.
2. Ostaje li ime **Klikeri** ili drugačije (špekule, franje)? Ime se može mijenjati, a adresa `/klikeri` poslije objave ne.
3. Hoćeš li dvoboj preko interneta kao drugu fazu?

**Nije u prvoj verziji:** dvoboj preko interneta, igra na rupu, mijenjanje klikera s drugima.
