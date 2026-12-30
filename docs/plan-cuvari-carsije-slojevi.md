# Plan: Čuvari čaršije, slojeviti protivnici

Zahtjev vlasnika od 2026-12-29: „jači protivnici kad se ubiju ispuste onog slabijeg i sve do najslabijeg, da
funkcioniše kao slojevi, jer je igra prelagana ovako“. **Status: urađeno 2026-12-30** na svih šest mapa, s jačinom 1,15.
Vlasnik je plan odobrio 2026-12-29. Kako je na kraju ispalo i šta je drugačije nego u planu piše u §12; kako radi u kodu piše u
`CODEBASE.md` igre. Brojke u §3–§8 su iz mjerenja prije izrade, na tri mape Čaršije.

## 1. Ukratko

![Lanac slojeva](../mockups/cuvari-carsije-slojevi.jpg)

- **Svaki protivnik kad padne pusti slabijeg, do Parking kontrolora.** Specijalci → Dežurni → Saobraćajac →
  Patrola → Parking kontrolor. Vozila i bossovi puste po dva ili četiri.
- **Lako se pamti: jedan sloj = jedan fildžan = 2 KM.** To su skoro tačno današnje brojke, pa se fildžani i novac
  jedva mijenjaju. Teže je zato što skoro isti novac do 30. talasa mora srušiti **oko 40 % više zdravlja**.
- **Prvih 10 talasa ostaje skoro isto** (+12 % zdravlja), da početak ne bude pretežak. Poslije razlika raste.
- **Samo dijeljenje na slojeve ne pomaže.** Kad ukupno zdravlje ostane isto, igra postane čak lakša (§5).
- **Slojevi idu odmah poslije izdanja 2**, a prije nego što izdanje 2 izađe igračima (§9).

## 2. Odluke vlasnika

| # | Pitanje | Odgovor (2026-12-29) |
|---|---|---|
| 1 | Koliko teže? | **Varijanta 2 iz §5, s jačinom 1,15.** To je jedan broj (`JACINA_SLOJEVA`), pa se lako promijeni |
| 2 | Vrijede li slojevi i na tri postojeće mape? | **Da**, svuda isto. Dvije vrste pravila bi zbunjivale |
| 3 | Šta sa starim medaljama i rekordima? | **Ostaju.** Na dvije mape bot i sa slojevima dođe do istog talasa, a na Obali padne 10 talasa ranije (§8) |
| 4 | Šta s partijama koje su već započete? | **Nastavljaju se po novim pravilima**, uz poruku i obnovljen „povratak“ |
| 5 | Kad izlazi igračima? | **Zajedno s izdanjem 2**, da se medalje novih mapa ne osvajaju na lakšoj igri |

## 3. Koliko je igra sada laka

Bot „Mješavina“ miješa tornjeve i nadograđuje kao prosječan igrač. Na Lakom ima samo tornjeve s kojima se prvi put
dođe na mapu.

| | Baščaršija | Ferhadija | Obala |
|---|---:|---:|---:|
| Lako: ostalo fildžana (od 150) | 150 | 150 | 150 |
| Lako: koliko puta jače protivnike još izdrži | 1,75 | 1,5 | 1,5 |
| Lako: može prestati kupovati poslije talasa (od 30) | 18. | 18. | 20. |
| Srednje: ostalo fildžana (od 100) | 97 | 46 | 80 |
| Teško | pobjeda, 4 od 50 | poraz u 40. | poraz u 40. |

Bot „Jaka“ (rana zarada, pa skupi tornjevi) na Teškom pobijedi Baščaršiju s 38 fildžana i Obalu s 14.

**Zašto je laka, i šta slojevi rješavaju:**

| Uzrok | Rješavaju li slojevi |
|---|---|
| Gužva pada od jednog do tri pogotka i nestane, pa je samo hrana za tornjeve | **da**, to je glavna promjena |
| Na Baščaršiji (Lako) prvih 14 talasa niko ne prođe ni pola puta | **djelimično**: poslije 17. talasa stižu do tri četvrtine, a od 27. do kraja |
| Poslije 18–20. talasa novac na Lakom više ne treba | **ne**: i sa slojevima se može stati u 18.; za to su novi tornjevi i jači kasni talasi |
| Poslije 27. talasa nema ničeg novog | **ne**: to rješavaju nove četvrti i zadaci |
| Teško često padne na Ministrovoj koloni, a ne na gužvi | **namjerno ne**: Kolona ostaje jaka kao danas |

**Ograničenje mjerenja.** Bot ima stalan red gradnje, savršeno bira mjesto i odmah pritišće dugmad, a čovjek vidi šta
prolazi i popravi se. Zato bot dobro **poredi** varijante, ali ne kaže koliko će nekome biti teško; razlika od 10–20
fildžana ne znači ništa. Konačnu jačinu bira vlasnik igranjem.

## 4. Lanac

`Zdravlje` je ljuska (samo taj sloj); u zagradi je zdravlje sa svim slojevima ispod, pa ono prije slojeva. U igri se svaki sloj
množi jačinom 1,15 i zaokruži.

| Protivnik | Pusti kad padne | Zdravlje (ukupno / danas) | Fildžani | KM ljuske (ukupno / danas) |
|---|---|---:|---:|---:|
| Parking kontrolor | niko | 1 (1 / 1) | 1 | 2 (2 / 2) |
| Patrola | 1 Parking kontrolor | 2 (3 / 3) | 2 | 2 (4 / 4) |
| Saobraćajac | 1 Patrola | 2 (5 / 3) | **3** (bilo 2) | 2 (6 / 4) |
| SIPA u civilu | 1 Patrola (padne mantil, ispod je uniforma) | 4 (7 / 4) | 3 | 2 (6 / 6) |
| Dežurni | 1 Saobraćajac | 6 (11 / 6) | 4 | 2 (8 / 8) |
| Specijalci | 1 Dežurni | 10 (21 / 8) | 5 | 2 (10 / 10) |
| Šef smjene | 2 Dežurna | 22 (44 / 16) | 10 | 4 (20 / 20) |
| Pauk | 2 Saobraćajca (bilo 2 Parkinga) | 20 (30 / 22) | 8 | 7 (19 / 19) |
| Marica | 4 Patrole; i dalje usput izbacuje po jednu | 70 (82 / 60) | 12 | 9 (25 / 25) |
| Dron | niko: najslabiji je u zraku | 1 (1 / 1) | 1 | 1 (1 / 1) |
| Helikopter | 2 Specijalca, spuste se na put | 75 (117 / 90) | 15 | 10 (30 / 30) |
| Džip pratnje | 2 Specijalca (kao danas) | 90 (132 / 136) | 20 | 40 (60 / 60) |
| Komandir (boss) | 2 Šefa smjene | 110 (198 / 160) | 50 | 110 (150 / 150) |
| Ministrova kolona (boss) | 2 Džipa (kao danas) | 900 (1164 / 1172) | svi | 500 (620 / 620) |
| Veliki pauk (boss) | 2 Pauka | 130 (190 / 130) | 50 | 200 (238 / 200) |

- **Puna oprema je još jedan sloj:** oklop spadne, a ispod je isti protivnik bez opreme. Oklop ima zdravlje jedne
  ljuske i donese KM cijelog protivnika. Danas je to duplo zdravlje za njega i za sve što iz njega izađe.
- **Jedno pravilo u kodu:** ko je ispod piše u polju `naPadu`, koje već postoji (Pauk, Kolona, Džip). `izbacuje`
  (Marica) ostaje posebno, jer se dešava dok je živa; izbačena Patrola ima svoj sloj kao svaka druga.
- **Bez kruga:** ispod smije biti samo neko ko odnese **manje fildžana**, pa se svaki lanac sigurno završi. To čuva test.
- **Kasniji protivnici** ([prošireni plan](plan-cuvari-carsije-prosirenje.md) §5) po istom pravilu: Motociklista →
  Saobraćajac; Vodič → pas i Patrola; Tržišni inspektor → 2 Parkinga; Komunalac → Parking; Vodeni top → 2 Dežurna;
  Kordon → 4 Patrole; Crni kombi → 3 SIPE; Nosač dronova → 4 Drona. Bossovi: Veliki pauk → 2 Pauka; Načelnik u
  helikopteru → 2 Šefa smjene; Bob četverac → 4 Saobraćajca; Sjednica Vlade → svaka limuzina 1 Džip.

## 5. Uporedba varijanti

Sve četiri imaju isti lanac i ista pravila; 4 se još i grana (npr. Patrola pusti 2 Parkinga, Šef 2 Specijalca).
Redoslijed mapa: Baščaršija / Ferhadija / Obala. Broj je koliko je fildžana ostalo, a „p 27“ je poraz u 27. talasu.

| Varijanta | Zdravlje do 30. talasa | KM do 30. talasa | Lako (150) | Srednje (100) | Teško (50) |
|---|---:|---:|---|---|---|
| Danas | 7.394 | 9.128 | 150 / 150 / 150 | 97 / 46 / 80 | 4 / p 40 / p 40 |
| 1 · Isto zdravlje, podijeljeno | 7.595 | 9.718 | 150 / 150 / 150 | 100 / 100 / 100 | 50 / p 50 / 26 |
| **2 · Teža gužva** (prijedlog, §4) | **10.501** | **9.718** | **84 / 150 / 150** | **100 / 36 / 70** | **p 50 / p 27 / p 29** |
| 2 · ista, jačina 1,15 | 11.278 | 9.718 | 69 / 150 / 134 | 90 / p 36 / p 40 | p 40 / p 20 / p 27 |
| 3 · Današnje zdravlje + slojevi | 12.195 | 9.718 | 121 / 139 / 150 | 95 / p 40 / 50 | p 50 / p 20 / p 28 |
| 4 · Grananje | 13.850 | 11.887 | 110 / 145 / 146 | 96 / 36 / 71 | 17 / p 20 / p 50 |

- **1** ne odgovara na zahtjev: višak štete se više ne gubi, a štit i obnova štite samo jedan sloj.
- **2** drži početak i Kolonu kao danas, a otežava gužvu između. Bot i dalje prođe Lako i Srednje na sve tri mape.
- **3** je teža i na samom početku (+38 % zdravlja u prvih 10 talasa), a na Teškom je Ferhadija gotova već u 20.
- **4** donosi 30 % više novca, pa teže talase plaća igraču, a ima i najviše padova za crtanje.
- **Može li se Teško dobiti s varijantom 2?** Kad računar sam traži redoslijed gradnje: na Baščaršiji i Obali da, sa
  svih 50 fildžana. Na Ferhadiji ne (129 pokušaja, najdalje 40. talas), ali ni danas (79 pokušaja, najdalje 50.).
- **Pošteno rečeno:** s jačinom 1,0 se na Lakom razlika osjeti samo na Baščaršiji, na Srednjem je umjerena, a na Teškom
  velika. Ako i dalje bude lako, `JACINA_SLOJEVA` (množi zdravlje svih slojeva) se digne na 1,15: bot tada na Srednjem
  gubi dvije od tri mape.

## 6. Pravila skidanja sloja

| Šta | Prelazi na onog ispod? | Zašto |
|---|---|---|
| Višak štete | **da**, prvom, pa šta ostane sljedećem | šteta se ne gubi i ne umnožava; jaka Nana ima smisla |
| Usporenje, vatra, oznaka Golubara | **da**, koliko je vremena ostalo | inače bi te nadogradnje vrijedile mnogo manje |
| Led i omama | ne; ispušteni 1 s ne može u led | led i omama pucaju s ljuskom |
| „Već vraćen“, „već odgurnut“, „već jeo za sofrom“ | **da** | jednom za cijelog protivnika; inače bi ga Sebilj vraćao na svakom sloju i nikad ne bi prošao |
| Dodaci iz izdanja 2: „U civilu“, „S termosicom“ | **da**, do dna lanca | dodatak je na cijelom protivniku, a ne na ljusci |
| Osobine vrste: štit Specijalaca, oklop Pauka, SIPIN mantil, termosica Dežurnog | ne | svaki sloj ima svoje; to je i zabavno: svaki traži drugi odgovor |

- **Obnova** puni samo sloj koji je na putu. Skinuti sloj se nikad ne vraća, pa nema beskonačnog novca.
- **Isti napad skida jednog protivnika samo jednom.** Projektil koji probija, krug i ćevapi iz somuna ne pogađaju onoga
  ko je upravo izašao (višak štete je jedini izuzetak). Kiša ćevapa i Mangal udaraju više puta, pa svaki udar vrijedi za
  sebe. Tepsija („sitne obara“) obori jedan sloj, ne cijeli lanac.
- **Imunitet važi za svaki sloj:** ako je ispod Specijalac, višak od udarca se odbije od štita.
- **Mjesto:** prvi izađe gdje je pao onaj iznad, ostali po 1,5 m iza njega, pa niko ne preskoči izlaz. Talas je gotov tek
  kad nema nijednog sloja.

## 7. Fildžani i novac

- **Ko prođe, odnese sve slojeve koje još ima:** netaknuti Specijalci 5 fildžana, a kad si im skinuo dva sloja, 3. Danas
  protivnik s jednim preostalim zdravljem odnese isto kao netaknut; sada se svaki skinuti sloj isplati.
- **Nagrada je podijeljena na ljuske**, a zbir je isti kao danas; jedino Saobraćajac ukupno vrijedi 6 umjesto 4 KM.

| KM od protivnika | 10. talas | 20. | 30. | 40. | 50. | zbir 1–30 | zbir 1–50 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Danas | 204 | 381 | 727 | 1.460 | 2.335 | 9.128 | 36.075 |
| Sa slojevima | 204 | 397 | 749 | 1.488 | 2.369 | 9.718 | 37.561 |

- **Mjenjačnica** (+1 KM za svakog ko padne) bi u 30. talasu brojala 237 slojeva umjesto 98 protivnika. Zato broji
  samo onoga ko je došao u talasu, ne i ispuštene. Isto i brojač „pobijedio“ na tornju.

## 8. Izgled, brzina i postojeći igrači

**Kako igrač vidi sloj**

- Sloj **ne pada na zemlju** kao danas: kapa ili glavni predmet odleti, a iz malog oblaka iskoči sljedeći u svojoj boji.
  Cijeli pad ostaje samo za posljednji sloj, vozila i bossove. Tako se vidi da nije gotovo.
- Svaka vrsta već ima svoju boju, obris i hod, pa novih modela nema. Traka zdravlja važi za sloj koji je na putu.
- Zvuk „puf“ je za sloj tiši i viši, a „+KM“ se za isto mjesto sabere u jedan natpis.
- **Najava talasa** ostaje ista, a dodir na sličicu pokaže lanac. **Priručnik** dobije red sličica „Ispod: …“ i karticu
  „Slojevi“.

**Brzina** (Visoka grafika, telefon 390 × 844, Ferhadija, najteži trenutak koji bot sretne, 34. talas)

| | Danas | Sa slojevima | Granica |
|---|---:|---:|---:|
| Najviše protivnika odjednom | 91 | 92 | |
| Pozivi crtanja | 129 | 129 | 300 |
| Trouglovi | **625.000** | **644.000** | 500.000 |
| Najviše padova u 0,75 s | 12 | 24 | |

**Granica trouglova je u kasnim talasima probijena već danas**; dosadašnje mjerenje (459.000) je išlo samo do 30. talasa.
Slojevi dodaju oko 3 %, a 25 tijela koja padaju u isto vrijeme još 120.000. Zato prvo ide lakši model za gužvu: ista
funkcija s manje detalja daje trećinu manje trouglova po liku, pa bi scena po računu pala na oko 510.000. Ostatak se
dobije kad sjenka i obris preskoče sitne dijelove. Logika nije problem: jedan korak traje 0,04 ms, kao i danas. Mjereno
je na računaru, a ne na pravom telefonu.

**Postojeći igrači**

- **Bez migracije.** Medalje i najveći talas ostaju, a protivnici se nigdje ne čuvaju.
- **Rang-lista:** u Slobodnoj igri na Lakom bot „Jaka“ danas padne u 60. / 50. / 60. talasu, a sa slojevima u
  60. / 50. / 50. (uvijek ga zaustavi Ministrova kolona). Na Obali će stari rekord biti teže stići.
- **Sačuvane partije** se otvaraju, jer se čuvaju samo tornjevi i novac. Bot koji je 20 talasa igrao po starom pa
  prešao na slojeve i dalje dobije Srednje na dvije od tri mape. Zato: poruka „Protivnici sada imaju slojeve“ i nov „povratak“.
- **Test koji čuva talase Čaršije ostaje:** spisak talasa se ne mijenja, pa ni kontrolni zbir. Samo se Šef smjene prvi
  put vidi talas ranije, u 20. (izađe iz Komandira). Dodaje se drugi zbir, za tabelu iz §4.

## 9. Izdanje 2 i redoslijed

Slojevi idu **poslije** spajanja obje grane izdanja 2 u `development`, jer mijenjaju isti dio koda (`padni`, `pogodi`,
petlja projektila, bot). Idu **prije** izdanja 3, jer svaki zadatak ima zapisano rješenje bota koje bi se moralo ponovo
tražiti. **Izdanje 2 ne čeka slojeve** i radi se po današnjim pravilima. Kazandžija i Harmonikaš zbog slojeva ne moraju
mijenjati ništa.

| Grana | Uraditi | Ne raditi |
|---|---|---|
| Obje | Šteta samo kroz `primijeni`, `pogodi` i `udariKrug`. „Svakog samo jednom“ je polje na protivniku | oduzimati `hp` direktno; štimati brojke do kraja; test koji traži da je put prazan čim neko padne |
| Mape, dodaci, boss | „U civilu“ i „S termosicom“ su polja na protivniku i u grupi, kao `oprema`, i prosljeđuju se svuda gdje i ona (`naPadu`, `izbacuje`). Obnova je postotak zdravlja tog sloja. Veliki pauk odmah dobije `naPadu`: 2 Pauka | dodatak vezati za vrstu; praviti talase težim od Čaršije: slojevi kasnijim talasima dodaju još 5–50 % zdravlja |

**Šta iz izdanja 2 prilagođava grana slojeva** (po kodu grana od 2026-12-29):

- **Tacna koja se odbija:** ispušteni se upiše u `pogodjeni` prije nego što tacna traži sljedećeg. Inače bi joj on bio
  najbliži, pa bi jedno bacanje skinulo sve slojeve istom protivniku.
- **Kazan:** udari metu, pa u istom trenutku i krug oko nje; krug preskače ispuštene.
- **Zakivanje i „Dert“:** predah od 3 s (`slobodanDo`) prelazi na sloj ispod, da ga čekić ne drži na svakom sloju.
  „Rif“ (`bezStitaDo`) važi samo za taj sloj, kao i skinut oklop.
- **Novi tornjevi i nove mape nisu bili u ovom mjerenju**; mjeri ih korak 6.

## 10. Koraci

Grana `igra/cuvari-carsije-slojevi` iz `development` poslije izdanja 2. Svaki red je bar jedan commit i igra poslije njega radi.

**Svi koraci su urađeni.**

| # | Commit | Test |
|---|---|---|
| 1 | **Već u izdanju 2:** lakši model protivnika kad je gužva | mjerenje (`guzva.cjs`): 34. talas na Ferhadiji 365.000 umjesto 581.000 trouglova, a najteži trenutak talasa 30–50 na svih šest mapa 471.000 |
| 2 | Pravila sloja u `padni` (višak, šta prelazi, jedan napad jedan sloj), još sa starim brojkama | po jedan test za svaki red tabele iz §6; postojeći testovi prolaze |
| 3 | Lanac i brojke iz §4, `JACINA_SLOJEVA` | bez kruga; zbir fildžana ispod nije veći od roditeljevog; zbir KM; kontrolni zbir tabele; osam starih testova dobije nove brojke (npr. Pauk, Specijalci, Tepsija) |
| 4 | Puna oprema kao sloj | zdravlje, KM i šta ostane kad oklop spadne |
| 5 | Mjenjačnica i brojač tornja broje samo one iz talasa | KM poslije Specijalaca u dometu |
| 6 | Balans i nova strategija bota „Iskusna“, sve četvrti | Lako dobijeno s bar 50 fildžana i tornjevima prvog dolaska; Srednje dobijeno; Teško dobije „Iskusna“, a „Mješavina“ ne |
| 7 | Skidanje sloja na ekranu i zvuk | slike dan i noć, 390 × 844 i 340 × 620 |
| 8 | Lanac u Priručniku i najavi talasa | pregled na malom telefonu |
| 9 | Poruka i nov povratak za započete partije; zatim `CODEBASE.md` i ovaj plan | stari snimak se otvori i odigra |

## 11. Rizici

| Rizik | Šta radimo |
|---|---|
| Teško na Ferhadiji se ne može dobiti (§5) | **riješeno:** redoslijed je nađen za svih šest mapa i čuva ga `balans.tesko.test.ts`; brojke Teškog nisu spuštane |
| Prva mapa pretežka za djecu | početak ostaje skoro isti, a test traži bar 50 fildžana na Lakom s tri tornja |
| Preskupo za stariji telefon | korak 1 ide prvi, a mjeri se i Niska grafika |
| Igrač ne razumije zašto se neko „vraća“ | iskakanje iz oblaka, savjet kad se prvi put desi i kartica u Priručniku |

**Prošireni plan** kaže „ne dizati brojke“ i „Čaršija se ne mijenja“. Novi zahtjev je važniji: spisak talasa Čaršije
ostaje isti, ali su protivnici u njemu jači. Taj plan je ispravljen zajedno sa slojevima.

## 12. Kako je ispalo

Koliko fildžana ostane, prije slojeva → sa slojevima; „p 33“ je poraz u 33. talasu. Prije je verzija 1.10.0.

| Bot | Težina | Baščaršija | Ferhadija | Obala | Bezistan | Vijećnica | Drvenija |
|---|---|---:|---:|---:|---:|---:|---:|
| Mješavina, tornjevi prvog dolaska | Lako (150) | 150 → 60 | 150 → 142 | 150 → 150 | 142 → 103 | 129 → 118 | 134 → 128 |
| Mješavina | Srednje (100) | 97 → 100 | p 40 → p 33 | 80 → p 40 | 71 → 25 | 36 → p 30 | 20 → p 34 |
| Mješavina | Teško (50) | 4 → p 50 | p 40 → p 20 | p 40 → p 28 | p 45 → p 20 | p 30 → p 20 | p 30 → p 20 |
| Iskusna | Srednje (100) | 94 → 94 | 97 → 97 | 100 → 100 | 97 → 97 | 75 → 64 | 100 → 72 |
| Zapisani redoslijed (Iskusna na 1–3) | Teško (50) | 41 → 41 | 44 → 39 | 50 → 46 | 31 | 46 | 35 |

- **Teže je za prosječnog igrača, a ne za iskusnog.** Mješavina je Srednje dobijala na pet mapa, a sada na dvije. Ko
  izabere prave tornjeve i digne ih do 4. koraka, i dalje sve dobije.
- **Početak nije teži.** Proba s neiskusnim igračem (slučajna mjesta uz put i slučajne kupovine, 40 partija po mapi, Lako): na
  Baščaršiji do 10. talasa u pola partija ne prođe niko, a u 90 % njih prođe najviše 20 fildžana, isto kao prije slojeva. Do
  kraja takav igrač na sve tri mape Čaršije stigne 26 od 120 puta (prije 51), a u Starom gradu 57 (prije 51).
- **Obala i Ferhadija na Lakom su i dalje blage** (150 i 142 od 150). S jačinom 1,35 Mješavina na Lakom ostane s 25 na
  Baščaršiji i 76–129 na ostalim mapama, a Iskusna i dalje dobije Srednje svuda. S 1,6 Lako na Baščaršiji više nije dobivo.
- **Crtanje:** najteži trenutak je 494.000 trouglova (Drvenija, 45. talas, 135 protivnika) i 175 poziva. Rezerve skoro nema.

**Drugačije nego u planu**

| Šta | Zašto |
|---|---|
| Talasi Starog grada su promijenjeni: manje jakih protivnika od 11. talasa, više Parking kontrolora | sa slojevima je bot na Srednjem od 21. do 30. talasa gubio prosječno 79 fildžana, a na Čaršiji 12. Sada 48, kao prije slojeva |
| Projektil koji je letio prema oborenom nastavi za prvim koji izađe | inače bi promašio, a na ekranu se vidi samo da je kapa odletjela |
| Skidanje sloja na ×3 traje duže nego igra (dijeli se korijenom brzine) | na ×3 bi trajalo desetinku sekunde i ne bi se vidjelo |
| Teško u Starom gradu ne dobije jedna strategija, nego svaka mapa svoja | mape traže različite tornjeve; važno je da rješenje postoji |
