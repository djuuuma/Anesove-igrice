# Plan: Čuvari čaršije, slojeviti protivnici

Zahtjev vlasnika od 2026-12-29: „jači protivnici kad se ubiju ispuste onog slabijeg i sve do najslabijeg, da
funkcioniše kao slojevi, jer je igra prelagana ovako“. **Status: prijedlog, čeka odobrenje.** Igra još nije mijenjana;
sve brojke su izmjerene na probnoj verziji, istim botom koji već čuva balans.

## 1. Ukratko

![Lanac slojeva](../mockups/cuvari-carsije-slojevi.jpg)

- **Svaki protivnik kad padne pusti slabijeg, do Parking kontrolora.** Specijalci → Dežurni → Saobraćajac →
  Patrola → Parking kontrolor. Vozila i bossovi puste po dva ili četiri.
- **Lako se pamti: jedan sloj = jedan fildžan = 2 KM.** To su skoro tačno današnje brojke, pa se fildžani i novac
  jedva mijenjaju. Teže je zato što isti novac mora srušiti **oko 40 % više zdravlja**.
- **Prvih 10 talasa ostaje skoro isto** (+12 % zdravlja), da početak ne bude pretežak. Razlika raste od 14. talasa.
- **Samo dijeljenje na slojeve ne pomaže.** Kad ukupno zdravlje ostane isto, igra postane čak lakša (§5).
- **Slojevi idu odmah poslije izdanja 2**, a prije nego što izdanje 2 izađe igračima (§9).

## 2. Odluke za vlasnika

| # | Pitanje | Prijedlog |
|---|---|---|
| 1 | Koliko teže? | **Varijanta 2 iz §5.** Jačina je jedan broj; isprobaj na telefonu, pa po želji 1,0 → 1,15 |
| 2 | Vrijede li slojevi i na tri postojeće mape? | **Da**, svuda isto. Dvije vrste pravila bi zbunjivale |
| 3 | Šta sa starim medaljama i rekordima? | **Ostaju.** Bot i sa slojevima dođe do sličnog talasa u Slobodnoj igri (§8) |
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
| Jedan dobar pogodak skine cijelog protivnika, pa je gužva samo hrana za tornjeve | **da**, to je glavna promjena |
| Na Baščaršiji prvih 13 talasa niko ne prođe ni pola puta | **djelimično**: od 14. talasa dođu dalje |
| Od 18. do 20. talasa novac više ne treba (Lako) | **ne**: za to su novi tornjevi i jači kasni talasi |
| 150 fildžana na Lakom: greška se skoro ne osjeti | **djelimično**: veći propust sada više košta |
| Poslije 27. talasa nema ničeg novog | **ne**: to rješavaju nove četvrti i zadaci |
| Teško često padne na Ministrovoj koloni, a ne na gužvi | **namjerno ne**: bossovi ostaju jaki kao danas |

**Ograničenje mjerenja.** Bot ima stalan red gradnje, bira mjesto po dužini puta i dugmad pritišće odmah. Čovjek
gradi sporije, ali vidi šta prolazi i popravi se. Zato bot dobro **poredi** varijante, a ne kaže tačno koliko će
nekome biti teško. Rezultat zna skočiti i na malu promjenu brojke, pa razliku od 10–20 fildžana ne treba shvatiti
ozbiljno. Konačnu jačinu bira vlasnik igranjem.

## 4. Lanac

`Zdravlje` je ljuska (samo taj sloj); u zagradi je zdravlje sa svim slojevima ispod, pa današnje.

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

- **Puna oprema je još jedan sloj:** oklop spadne, a ispod je isti protivnik bez opreme. Oklop ima zdravlje jedne
  ljuske i donese KM cijelog protivnika. Danas je to duplo zdravlje za njega i za sve što iz njega izađe.
- **Jedno pravilo u kodu:** ko je ispod piše u polju `naPadu`, koje već postoji (Pauk, Kolona, Džip). `izbacuje`
  (Marica) ostaje posebno, jer se dešava dok je živa; izbačena Patrola ima svoj sloj kao svaka druga.
- **Bez kruga:** ispod smije biti samo neko ko odnese **manje fildžana**. To provjerava test za svakog protivnika,
  pa se svaki lanac sigurno završi kod Parking kontrolora ili Drona.

**Kasniji protivnici** ([prošireni plan](plan-cuvari-carsije-prosirenje.md) §5), po istom pravilu:

| Novi | Pusti | Novi | Pusti |
|---|---|---|---|
| Motociklista | 1 Saobraćajac | Nosač dronova | 4 Drona (i usput ih izbacuje) |
| Vodič sa psom | Pas + 1 Patrola | Veliki pauk (boss) | 2 Pauka |
| Tržišni inspektor | 2 Parking kontrolora | Načelnik u helikopteru (boss) | 2 Šefa smjene |
| Komunalac | 1 Parking kontrolor | Bob četverac (boss) | 4 Saobraćajca |
| Vodeni top | 2 Dežurna | Sjednica Vlade (boss) | svaka limuzina 1 Džip |
| Kordon | 4 Patrole | Crni kombi | 3 SIPE |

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
- **3** je teža i na samom početku (+38 % zdravlja u prvih 10 talasa), a na Teškom je Ferhadija gotova već u 20.
- **4** donosi 30 % više novca, pa teže talase plaća igraču. Uz to je na putu najviše likova.
- **2** drži početak i bossove kao danas, a otežava gužvu između. Prosječan bot i dalje prođe Lako i Srednje na sve
  tri mape, ali s manjom rezervom: na Srednjem Baščaršija više ne izdrži ni 1,25 puta jače protivnike.
- **Pošteno rečeno:** na Lakom i Srednjem razlika s jačinom 1,0 je umjerena, a na Teškom velika. Ako vlasniku i dalje
  bude lako, `JACINA_SLOJEVA` se digne na 1,15: bot tada na Srednjem gubi dvije od tri mape.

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
- **Isti napad skida jednog protivnika samo jednom.** Projektil koji probija, krug i ćevapi iz somuna ne pogađaju
  onoga ko je upravo izašao; pogodi ga tek sljedeći napad (višak štete je jedini izuzetak). Kiša ćevapa i Mangal
  udaraju više puta, pa svaki njihov udar vrijedi za sebe.
- **Imunitet važi za svaki sloj:** ako je ispod Specijalac, višak od udarca se odbije od štita.
- **Mjesto:** prvi izađe tačno gdje je pao onaj iznad, ostali po 1,5 m iza njega, istim putem. Niko se ne pojavi
  ispred, pa niko ne preskoči izlaz niti dio odbrane. Talas je gotov tek kad nema nijednog sloja.

## 7. Fildžani i novac

- **Ko prođe, odnese sve slojeve u sebi:** Specijalci 5 fildžana, a ako si im skinuo dva sloja, 3. Danas isto vrijedi
  i jedan preostali udarac i cijelo zdravlje. Sada se svaki skinuti sloj isplati i kad protivnik na kraju prođe.
- **Nagrada je podijeljena na ljuske**, a zbir je isti kao danas; jedino Saobraćajac ukupno vrijedi 6 umjesto 4 KM.

| KM od protivnika | 10. talas | 20. | 30. | 40. | 50. | zbir 1–30 | zbir 1–50 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Danas | 204 | 381 | 727 | 1.460 | 2.335 | 9.128 | 36.075 |
| Sa slojevima | 204 | 397 | 749 | 1.488 | 2.369 | 9.718 | 37.561 |

- **Mjenjačnica** (+1 KM za svakog ko padne) bi u 30. talasu brojala 237 slojeva umjesto 98 protivnika. Zato broji
  samo onoga ko je došao u talasu, ne i ispuštene. Isto i brojač „pobijedio“ na tornju.

## 8. Izgled, brzina i postojeći igrači

**Kako igrač vidi sloj**

- Sloj **ne pada na zemlju** kao danas: kapa ili glavni predmet odleti, mali oblak, i iz njega iskoči sljedeći u svojoj
  boji. Cijeli pad ostaje samo za posljednji sloj, vozila i bossove. Tako se vidi da nije gotovo.
- Svaka vrsta već ima svoju boju, obris i hod, pa novih modela nema. Traka zdravlja važi za sloj koji je na putu.
- Zvuk „puf“ je za sloj tiši i viši, a „+KM“ se za isto mjesto sabere u jedan natpis.
- **Najava talasa** ostaje ista: ko dolazi i koliko ih je. Dodir na sličicu pokaže lanac te vrste.
- **Priručnik:** kod svakog protivnika red sličica „Ispod: …“ i broj slojeva; u pravilima jedna kartica „Slojevi“.

**Brzina** (Visoka grafika, telefon 390 × 844, najteži trenutak koji bot sretne)

| | Danas | Sa slojevima | Granica |
|---|---:|---:|---:|
| Najviše protivnika odjednom (Ferhadija) | 91 | 92 | |
| Jedan korak logike, prosjek (računar) | 0,04 ms | 0,03 ms | oko 5 ms |
| Pozivi crtanja, 34. talas | 129 | 129 | 300 |
| Trouglovi, 34. talas | **625.000** | **644.000** | 500.000 |
| Najviše padova u 0,75 s (Ferhadija) | 12 | 25 | |

**Granica trouglova je probijena već danas.** Dosadašnje mjerenje (459.000) je išlo do 30. talasa s manje ljudi. Slojevi sami
dodaju 3 %, ali duplo više padova bi dodalo još do 120.000. Zato prije slojeva ide jeftiniji model za gužvu: ista
funkcija s manje detalja već sada daje trećinu manje trouglova po liku (Patrola 7.300 → 4.900), a sloj koji spadne crta
se česticama umjesto cijelim tijelom.

**Postojeći igrači**

- **Bez migracije.** Medalje i najveći talas ostaju, a protivnici se nigdje ne čuvaju.
- **Rang-lista:** u Slobodnoj igri na Lakom bot „Jaka“ danas padne u 60. / 50. / 60. talasu, a sa slojevima u
  60. / 50. / 50. (na svim mapama ga zaustavi Ministrova kolona). Stari rekordi su zato i dalje dostižni.
- **Sačuvane partije** se otvaraju, jer se čuvaju samo tornjevi i novac. Bot koji je 20 talasa igrao po starom pa
  prešao na slojeve i dalje dobije Srednje na dvije od tri mape. Zato: poruka „Protivnici sada imaju slojeve“ i nov „povratak“.
- **Test koji čuva talase Čaršije ostaje:** spisak talasa se ne mijenja, pa ni kontrolni zbir. Mijenja se samo da se Šef
  smjene prvi put vidi u 20. talasu (izađe iz Komandira). Dodaje se drugi zbir, za tabelu iz §4.

## 9. Izdanje 2 i redoslijed

Slojevi idu **poslije** spajanja obje grane izdanja 2 u `development`. Mijenjaju isti dio koda (`padni`, `pogodi`,
`protivnici.ts`, bot), pa bi se usred rada sudarali. Idu **prije** izdanja 3, jer svaki zadatak ima zapisano rješenje bota
koje bi se moralo ponovo tražiti. Dok slojevi ne dođu, izdanje 2 radi po današnjim pravilima.

| Ko | Uraditi | Ne raditi |
|---|---|---|
| **Obje grane** | Šteta samo kroz `primijeni` / `pogodi` / `udariKrug`; krug ide preko kopije spiska; projektil upisuje pogođene u `pogodjeni`. „Svakog samo jednom“ je polje na protivniku, ne spisak u tornju. Svako novo polje u `Protivnik` dobije početnu vrijednost u `dodaj` i komentar prelazi li na sloj ispod | ne oduzimati `hp` direktno, ne štimati brojke do kraja, ne pisati test koji traži da poslije pada put bude prazan (koristiti Parking, Dron ili velik `hp`) |
| **(a) mape, dodaci, boss** | `U civilu` i `S termosicom` su polja na protivniku i u grupi, kao `oprema`; proslijediti ih na oba mjesta gdje se prosljeđuje oprema (`naPadu`, `izbacuje`). Obnova je postotak zdravlja tog sloja. Veliki pauk odmah dobije `naPadu: 2 Pauka` | ne upisivati osobinu u `PROTIVNICI`; talase Starog grada ne praviti težim od Čaršije, jer će slojevi dodati još 30–50 % |
| **(b) Kazandžija, Harmonikaš** | Tacna koja probija ili se odbija koristi `pogodjeni`; skinut oklop i „bez štita“ važe samo za taj sloj; guranje koristi postojeće `odgurnut` | ne računati cijenu po broju oborenih |

## 10. Koraci

Grana `igra/cuvari-carsije-slojevi` iz `development` poslije izdanja 2. Svaki red je bar jedan commit i poslije njega
igra radi.

| # | Commit | Test |
|---|---|---|
| 1 | Lakši model protivnika kad je gužva | mjerenje: 34. talas ispod 500.000 trouglova |
| 2 | Pravila sloja u `padni` (višak, šta prelazi, jedan napad jedan sloj), još sa starim brojkama | po jedan test za svaki red tabele iz §6; postojeći testovi prolaze |
| 3 | Lanac i brojke iz §4, `JACINA_SLOJEVA` | bez kruga; zbir fildžana ispod nije veći od roditeljevog; zbir KM; kontrolni zbir tabele; sedam starih testova dobije nove brojke |
| 4 | Puna oprema kao sloj | zdravlje, KM i šta ostane kad oklop spadne |
| 5 | Mjenjačnica i brojač tornja broje samo one iz talasa | KM poslije Specijalaca u dometu |
| 6 | Balans i nova strategija bota „Iskusna“, sve četvrti | Lako dobijeno s bar 50 fildžana i tornjevima prvog dolaska; Srednje dobijeno; Teško može dobiti samo „Iskusna“ |
| 7 | Skidanje sloja na ekranu i zvuk | slike dan i noć, 390 × 844 i 340 × 620 |
| 8 | Lanac u Priručniku i najavi talasa | pregled na malom telefonu |
| 9 | Poruka i nov povratak za započete partije | stari snimak se otvori i odigra |
| 10 | `CODEBASE.md` i ovaj plan | |

## 11. Rizici

| Rizik | Šta radimo |
|---|---|
| Teško postane nemoguće | korak 6 traži zapisan redoslijed gradnje koji dobija; inače se brojke spuste |
| Prva mapa pretežka za djecu | početak ostaje isti, a test traži bar 50 fildžana na Lakom s tri tornja |
| Ferhadija je već najteža (kratak drugi put) | jačina se bira po njoj, a ne po Baščaršiji |
| Preskupo za stariji telefon | korak 1 ide prvi; Niska grafika nema sjenke ni pad tijela |
| Igrač ne razumije zašto se neko „vraća“ | iskakanje iz oblaka, savjet kad se prvi put desi i kartica u Priručniku |

## 12. Šta se mijenja u starijim planovima

Prošireni plan kaže „ne dizati brojke“ i „Čaršija se ne mijenja“. Novi zahtjev je važniji: **spisak talasa Čaršije ostaje
isti, ali su protivnici u njemu slojeviti i ukupno jači.** Ostaje da se jačina ne diže posebno za svaku mapu.
Prošireni plan se ispravi kad se slojevi spoje, da se ne sudari s izdanjem 2.
