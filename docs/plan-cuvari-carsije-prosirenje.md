# Plan: Čuvari čaršije, veliko proširenje

Više mapa, tornjeva, protivnika i kratkih nivoa. Zahtjev vlasnika od 2026-12-29: „igrica je kratka i
treba imati još puno nivoa, mapa, tornjeva, sadržaja općenito“.

**Status (2026-12-29):** vlasnik je odgovorio na pitanja 2–5 (§12) i dao znak za početak. **Izdanje 1 („Temelj“)
je u verziji 1.6.0**. **Izdanje 2 („Stari grad“) je u verziji 1.8.0**: tri mape, Kazandžija i Harmonikaš,
dodaci „U civilu“ i „S termosicom“, Veliki pauk i svoji talasi (kako tačno rade piše u `CODEBASE.md` igre). **Izdanje 3
(„Zadaci“) je napisano**: 18 zadataka, pečati i Šahisti, a migracija 0056 je na živoj bazi (§9); čeka spajanje. Poslije izdanja 2 su
urađeni **slojeviti protivnici** na svim mapama ([`plan-cuvari-carsije-slojevi.md`](plan-cuvari-carsije-slojevi.md)), pa brojke
bota u §1 i §2 važe za igru prije slojeva. Prije toga je urađeno mjerenje
tadašnje igre (§1) i proba ruta za svih 15 novih mapa (§2). Osnovna pravila igre su u
[`plan-cuvari-carsije.md`](plan-cuvari-carsije.md), izgled u
[`plan-cuvari-carsije-izgled.md`](plan-cuvari-carsije-izgled.md).

| | Sada | Poslije proširenja |
|---|---:|---:|
| Mape | 3 | **18** (6 četvrti po 3) |
| Tornjevi | 5 | **12** |
| Nadogradnje | 40 | **96** |
| Vrste protivnika (bez bossova) | 12 | **20**, i dva nova „dodatka“ (§5) |
| Bossovi | 2 | **6** |
| Kratki nivoi („zadaci“, 4–7 min) | 0 | **54** |
| Šta se može osvojiti | 9 medalja | **54 medalje + 54 pečata** |
| Igranja na ×2, bez pauza i poraza | oko 3 h | **oko 25 h** |

Sadržaj izlazi u **sedam izdanja** (§10). Svako se može objaviti samo za sebe.

## 1. Zašto je kratka

Bot za balans (`logic/bot.ts`, strategija Mješavina) je odigrao sve mape:

| | Baščaršija | Ferhadija | Obala |
|---|---:|---:|---:|
| Lako, trajanje na ×2 | 12,3 min | 13,5 min | 15,5 min |
| Lako, izgubljeno fildžana (od 150) | 0 | 0 | 0 |
| Srednje, trajanje na ×2 | 18,3 min | 20,4 min | 25,5 min |

1. **Cijela igra se vidi za 41 minutu.** Tri pobjede na Lakom otvore sve mape i svih pet tornjeva.
2. **Poslije 27. talasa nema novog protivnika** osim Ministrove kolone u 40. Na Lakom (30 talasa) se ona
   nikad ni ne pojavi.
3. **Talasi su isti na svim mapama.** Talasi 11–50 su jedan obrazac u kojem samo rastu brojevi.
4. **Mape se razlikuju samo oblikom puta.** „Dva ulaza“ i „rijeka“ ne mijenjaju način igre.
5. **Uvijek ista ekipa.** SIPU otkriva samo Golubar, a Specijalce ruše samo Sebilj i Ćevabdžijin „Žar“, pa
   ih mora imati svaka partija. Vrsta štete „zvuk“ postoji u kodu, a nema je nijedan toranj.
6. **Nema ničeg kratkog.** Najkraća partija koja nešto donosi je 12 minuta.

U bazi je igrač koji je najdalje stigao pobijedio sve tri mape sa samo 4 medalje. Uzorak je mali, ali ide u
istom smjeru: nova mapa vuče više nego ista mapa na većoj težini. Zato plan ide na **mape i kratke nivoe**, a
ne na četvrtu težinu.

## 2. Mape: 18 u šest četvrti

![Probne rute 15 novih mapa](../mockups/cuvari-carsije-nove-mape.jpg)

Svih 15 ruta je prošlo provjere iz `build_cuvari_carsije_mape.mjs` (najviše 130 × 175 m, put bez rupa,
prelaz samo mostom, bar 14 mjesta za toranj), a bot ih je sve pobijedio na Lakom **s današnjim** tornjevima i
talasima. Rute je našla automatska pretraga i čuvaju se u `scripts/data/cuvari-carsije/prijedlog-ruta.json`.
One su dokaz da mapa tu može stati; konačnu rutu biramo ručno.

Kolona „Teško“ kaže na kojem talasu padne Mješavina, ili „pobjeda“ ako izdrži svih 50. To je mjera koliko je
sam oblik puta težak, prije posebnih pravila.

| # | Mapa | Put, mjesta | Teško | Posebno pravilo (§3) |
|---|---|---|---:|---|
| | **1 · Čaršija** (postoji) | | | |
| 1 | Baščaršija | 363 m, 34 | pobjeda | nema |
| 2 | Ferhadija | 252 + 136 m, 30 | 40 | dva ulaza |
| 3 | Obala Miljacke | 425 m, 28 | 40 | dva mosta; kasnije i mjesta na vodi |
| | **2 · Stari grad** | | | |
| 4 | Bezistan (urađeno) | 328 m, 29 | 50 | natkriven dio puta |
| 5 | Vijećnica (urađeno, bez mjesta na vodi) | 476 m, 18 | 40 | malo mjesta, mjesta na vodi |
| 6 | Drvenija (urađeno) | 330 / 325 m, 33 | 33 | put se račva i opet spoji |
| | **3 · Mahale** | | | |
| 7 | Bistrik | 359 m, 33 | pobjeda | uzbrdo sporije, nizbrdo brže |
| 8 | Logavina | 348 m, 36 | 27 | magla u svakom 4. talasu |
| 9 | Vratnik | 362 m, 33 | 18 | tri mjesta na bedemu s većim dometom |
| | **4 · Grad** | | | |
| 10 | Skenderija | 566 m, 41 | pobjeda | dva mosta, dio puta ispod Ajfelovog mosta |
| 11 | Marijin Dvor | 493 m, 46 | pobjeda | tramvaj prelazi put |
| 12 | Ciglane | 364 m, 44 | 30 | kosi lift: dio puta protivnici prejure |
| | **5 · Izletišta** | | | |
| 13 | Žuta tabija | 358 m, 34 | 29 | svaki drugi talas dolazi s druge strane |
| 14 | Vrelo Bosne | 450 m, 24 | 50 | mostići, ostrva, mjesta na vodi |
| 15 | Trebević | 328 m, 48 | 50 | bob-staza: brzo, snijeg pojačava led i slabi vatru |
| | **6 · Po Bosni i Hercegovini** | | | |
| 16 | Travnik | 368 m, 40 | 40 | dva ulaza i uzbrdica |
| 17 | Jajce | 362 m, 47 | 50 | voda je jača blizu vodopada |
| 18 | Mostar | 415 m, 24 | 21 | dugme mape: skakač sa Starog mosta |

Sve mape 4–10 iz starog plana su tu. Nove su Bezistan, Vijećnica, Drvenija, Logavina, Žuta tabija, Travnik,
Jajce i Mostar; Ilidža je postala Vrelo Bosne, jer ravna aleja ne može stati u okvir.

**Otključavanje.** Prva četvrt ostaje kakva jeste (mapa po mapa). Svaka sljedeća se otvori kad se pobijede
**bar dvije od tri mape** prethodne, i tada su sve njene tri mape odmah otvorene. Tako jedna teška mapa ne
zaustavi igrača. Ko je već pobijedio tri mape, poslije nadogradnje odmah ima Stari grad i nov toranj.

**Šta je proba pokazala i mora se popraviti u skripti za mape:**

- **Znamenite zgrade nestanu.** Put je širi od stvarne ulice, pa skripta skloni ono što mu smeta: na prvoj
  probi je s mape Vijećnica nestala sama Vijećnica. Kad dobije pravilo koje već imaju bogomolje (pomjeri i
  malo smanji), ostane, a mapa i dalje prolazi s 19 mjesta. U `mape.json` ide spisak `cuvaj` za takve zgrade.
- **Uski sokaci.** Na Bezistanu je put kroz svaki sokak pojeo sve dućane. Razmak između dijelova puta od bar
  46 m vrati ih na mapu.
- **Širina rijeke** je sada ista svuda (24 m). Za izvor Bosne to je previše, pa postaje podatak mape.
- **Drugi krak puta.** Probne rute imaju po jedan put. Za Drveniju (račvanje) i Travnik (dva ulaza) drugi krak
  tek treba izabrati, a skripta dobija provjeru za račvanje, kakvu već ima za dva ulaza.
- **Spomen-obilježja** su provjerena samo za Bezistan, Vijećnicu, Drveniju i Logavinu (nema ih). Ostalih 11
  ruta je nađeno u podacima Overture Maps, gdje tih oznaka nema, pa ih mora provjeriti skripta na pravim OSM
  podacima. Mapa koja ne prođe dobija drugu rutu. Izuzetak kao za Ferhadiju se ne ponavlja.
- **Preuzimanje.** Za ta 4 mjesta podaci su već u repou. Za ostalih 11 skripta mora doći do
  `overpass-api.de`, koji cloud okruženje ove sesije ne pušta; treba ga dozvoliti ili skriptu jednom
  pokrenuti na svom računaru.

## 3. Pravila mapa

Svako pravilo je podatak mape, a ne poseban kod za jednu mapu, pa ga sljedeće mape i zadaci koriste ponovo.
Mapa ima spisak `pravila`, a dio puta na koji se pravilo odnosi stoji uz sam put, kao mostovi:

| Pravilo | Šta radi | Mape |
|---|---|---|
| **Natkriveno** | na tom dijelu puta protivnike gađaju samo tornjevi bliži od 18 m; leteći idu iznad krova i gađaju se normalno | Bezistan, Skenderija |
| **Račvanje** | put se podijeli pa spoji; protivnici idu naizmjenično | Drvenija |
| **Nagib** | dio puta s množiocem brzine: uzbrdo ×0,8, nizbrdo ×1,25, lift ×2,5, bob-staza ×1,5 | Bistrik, Ciglane, Trebević, Travnik |
| **Mjesta na vodi** | označena mjesta na rijeci, samo za Ribara (§4) | Obala, Vijećnica, Vrelo Bosne |
| **Bedem** | označena mjesta gdje toranj ima 25 % veći domet | Vratnik |
| **Magla** | svaki 4. talas domet svih tornjeva je 20 % manji; najavi se prije talasa | Logavina |
| **Prelaz** | svakih 20 s tramvaj pređe put: na zvono svi stanu 2 s, a ko je na šinama primi 10 štete | Marijin Dvor |
| **Dva smjera** | svaki drugi talas ide istim putem s drugog kraja | Žuta tabija |
| **Snijeg** | led traje 50 % duže, vatra gori 25 % kraće | Trebević |
| **Vodopad** | voda nanosi 25 % više štete u krugu od 30 m | Jajce |
| **Dugme mape** | jednom u talasu: skakač skoči s mosta, pljusak omami sve u krugu 2 s i nanese 20 štete vodom | Mostar |

Pravilo se vidi na mapi (strelice uz nagib, izmaglica, šine, krov providan kad je neko ispod) i ima po jednu
rečenicu na kartici mape i u Priručniku.

## 4. Tornjevi: sedam novih

Četiri su već osmišljena u starom planu (§6, tornjevi 3, 6, 7 i 8) i ostaju kako su tamo opisana:
**Kazandžija**, **Harmonikaš**, **Tramvaj** i **Kafedžija**. Tri su nova i popunjavaju uloge kojih nema:
zamke na putu, ekipa koja se kreće i toranj na vodi.

| Toranj | Uloga koje sada nema | Otključava pobjeda na |
|---|---|---|
| Kazandžija | probija gomilu, skida oklop | Obala Miljacke |
| Harmonikaš | zvuk; otkriva nevidljive bez Golubara | Bezistan |
| Šahisti s Trga | zamke na putu | Drvenija |
| Kafedžija | pojačava tornjeve oko sebe | Bistrik |
| Mačke iz mahale | kreću se same, love brze | Logavina |
| Tramvaj | čisti cijeli put od kraja prema početku | Marijin Dvor |
| Ribar s Miljacke | povlači nazad; stoji samo na vodi | Žuta tabija |

### 10. Šahisti s Trga — zamke na putu (udarac; samo zemlja)
Penzioneri s velikog šaha na Trgu oslobođenja. Iznose figure na put u svom dometu, najviše 6 odjednom. Ko
naleti na figuru, primi udarac, a figura padne. Neiskorištene ostaju za sljedeći talas.

| | Grana A „Otvaranje“ | Grana B „Publika“ |
|---|---|---|
| 1 | **Dva pješaka:** iznose po dvije figure | **Savjetnici:** pored figure se uvijek neko raspravlja, protivnici uspore 25 % |
| 2 | **Top:** figura izdrži tri protivnika | **Skakač:** figura poslije udarca skoči na sljedećeg, do 2 puta |
| 3 | **Lovac:** udarac figure ide u krug 5 m | **Pat:** ko naleti stane 1,5 s (boss samo uspori) |
| 4 | **Dama:** jedna velika figura stalno šeta putem i udara sve | **Šah-mat** (dugme): najjači obični protivnik odmah pada, boss gubi 15 % zdravlja |

### 11. Mačke iz mahale — love same (udarac; zemlja, zrak od A2)
Kućica s tri mačke. Zalete se na najbližeg u dometu, ogrebu ga i vrate se.

| | Grana A „Čopor“ | Grana B „Umiljate“ |
|---|---|---|
| 1 | **Komšijske mačke:** pet mačaka umjesto tri | **Motaju se oko nogu:** ogrebani uspore 20 % |
| 2 | **Skok:** hvataju i dronove | **Devet života:** jednom u talasu vrate protivnika koji bi upravo prošao |
| 3 | **Mačak Garo:** jedan veliki mačak, jak udarac i omama 1 s | **Predu:** tornjevi u dometu se ne mogu omamiti ni zapečatiti |
| 4 | **Ponoćni koncert** (dugme): 8 s mačke jure po cijeloj mapi | **Vlasnica ulice** (dugme): mačka legne nasred puta i 4 s niko ne prođe (boss 1 s) |

### 12. Ribar s Miljacke — samo na mjestima na vodi (udarac i voda; samo zemlja, zrak od B3)
Zabaci udicu daleko (45 m), zakači protivnika i povuče ga 6 m unazad.

| | Grana A „Udica“ | Grana B „Mreža“ |
|---|---|---|
| 1 | **Jači najlon:** povlači i Pauka i Maricu | **Mreža:** baca mrežu u krug, uspori 30 % |
| 2 | **Dvije udice:** dva protivnika odjednom | **Mokra odjeća:** ulovljeni primaju 25 % više štete od vode |
| 3 | **Kapitalac:** ulovljeni ostane bez opreme i oklopa | **Visoko bacanje:** mreža hvata i leteće |
| 4 | **Som iz Miljacke** (dugme): ogroman som proguta jednog protivnika, boss primi 150 štete | **Riblja čorba:** tornjevi u dometu napadaju 15 % brže |

Pravilo 4/2, prodaja 70 % i vidljiva nadogradnja na modelu važe i za nove. Okvirne cijene: Šahisti 350,
Mačke 300, Ribar 450 KM.

## 5. Protivnici i bossovi

**Dva dodatka** (jeftina raznovrsnost). Grupa u talasu je imala samo „punu opremu“ (sada
zaseban sloj). Dodaju se još dva, i mogu se spajati:

- **U civilu:** bilo koji protivnik može doći nevidljiv, sa sunčanim naočalama.
- **S termosicom:** bilo koji protivnik se obnavlja, 5 % zdravlja u sekundi.

**Osam novih protivnika.** Svaki traži drugačiji odgovor, a ne samo više štete:

| Protivnik | Osobina | Šta pomaže | Četvrt |
|---|---|---|---|
| **Motociklista** | vrlo brz i ne može se usporiti | omama, led, Mačke, figure na putu | 3 |
| **Vodič sa psom** | kad vodič padne, pas potrči duplo brže; pas stane 2 s kod prvog Ćevabdžije jer miriše | Ćevabdžija uz put | 3 |
| **Tržišni inspektor** | svakih 10 s zapečati najbliži toranj trakom „ZATVORENO“ na 8 s | dodirni traku i toranj odmah radi | 3 |
| **Komunalac** | čisti put: skuplja figure, sofru i talog | običan udarac prije nego što dođe do njih | 4 |
| **Vodeni top** | vatra i voda mu ne mogu ništa; gasi zapaljene oko sebe | udarac i zvuk | 4 |
| **Kordon** | štit koji se obnovi ako ga niko ne pogodi 4 s; zvuk ga skida triput brže | Harmonikaš | 4 |
| **Crni kombi** | svi u krugu od 10 m oko njega su nevidljivi | Golubije oko, Harmonikaš; sruši kombi prvog | 5 |
| **Nosač dronova** | leti, spor, svakih 5 s pusti 3 drona | jaka odbrana od letećih | 5 |

Svaki dobija svoju boju, obris, veličinu i hod, po pravilu iz
[`plan-cuvari-carsije-izgled.md`](plan-cuvari-carsije-izgled.md) §10. Prijedlog: Inspektor smeđe odijelo i ogromna
rola trake, Komunalac tirkizni kombinezon i velika metla, Vodič sa psom kaki i veliki pas ispred njega, Kordon
red od četiri lika iza jednog dugog štita, Motociklista prugasta kaciga, a tri vozila drugačiji oblik krova.

**Svaki novi protivnik je slojevit:** kad padne, pusti slabijeg. Ko izađe iz kojeg piše u
[`plan-cuvari-carsije-slojevi.md`](plan-cuvari-carsije-slojevi.md) §4 („Kasniji protivnici“).

**Četiri nova bossa**, od druge četvrti po jedan (Mahale i Grad dijele Načelnika):

| Boss | Šta radi | Četvrt |
|---|---|---|
| **Veliki pauk** | svakih 15 s podigne najbliži toranj i odnese ga na parking. Vrati se na kraju talasa, ili odmah ako platiš 150 KM | 2 |
| **Načelnik u helikopteru** | leti; reflektorom osvijetli tri tornja, i dok traje oni ne gađaju | 3 i 4 |
| **Bob četverac** | juri stazom duplo brže od svih; kad prođe pola puta, stane da se odgurne | 5 |
| **Sjednica Vlade** | tri ministrove limuzine; dok su blizu jedna druge, svaka prima upola manje štete | 6, finale |

Iz pravila starog plana (§2) ostaje sve: niko ne puca iz oružja, bez ratnih motiva, sve službe su
ravnopravne. Vodeni top gasi vatru, a ne prska čuvare.

## 6. Talasi

- **Svaka četvrt ima svoj spisak talasa.** Spisak talasa Čaršije se ne mijenja; od slojeva su samo protivnici u
  njemu jači. Stare medalje i sačuvane partije vrijede.
- **U novim četvrtima je zadnji talas uvijek boss te četvrti**, na svakoj težini. Tako ga vidi i igrač na Lakom.
- **Tematski talasi** razbijaju obrazac, otprilike svaki peti: „Smjena“ (samo patrole, mnogo), „Roj“ (samo
  dronovi), „Tajna služba“ (svi u civilu), „Parada“ (redom po jedan od svake vrste).
- **Nov protivnik ili dodatak bar svakih 5 talasa** do 30. talasa. To provjerava test.
- U kodu: `talas(n)` je postao `talas(cetvrt, n)`, a Slobodna igra ponavlja zadnjih 10 talasa te četvrti.

## 7. Zadaci: 54 kratka nivoa

Svaka mapa poslije prve pobjede otvori **tri zadatka**: 5–15 talasa s jednim neobičnim pravilom, 4–7 minuta.
Uspjeh donosi **pečat**. Zadatak sam daje tornjeve koji mu trebaju, i one koje igrač još nije otključao. Kratak
je, pa nema sačuvane partije: poslije poraza se igra iz početka.

Prvih 18:

| Mapa | 1 | 2 | 3 |
|---|---|---|---|
| Baščaršija | **Samo nane** (12 talasa) | **Roj nad Sebiljem:** samo leteći (10) | **Jedan fildžan:** niko ne smije proći (10) |
| Ferhadija | **Suprotan smjer** (12) | **Racija:** talasi idu bez pauze (12) | **Sezona:** zaradi 5.000 KM do 12. talasa |
| Obala Miljacke | **Četiri majstora:** najviše 4 tornja (15) | **Dva komandira:** pripremi se za jedan veliki talas (5) | **Noćna smjena:** počni od 20. talasa sa 5.000 KM (10) |
| Bezistan | **Golubarev dan:** samo Golubari (12) | **Skupa čaršija:** cijene duple (12) | **Suprotan smjer** (12) |
| Vijećnica | **Bez nadogradnji** (10) | **Ministar dolazi:** jedna kolona, 8.000 KM (5) | **Nema povratka:** bez prodaje, a svaki toranj samo jednom (12) |
| Drvenija | **Svirka:** barem pola štete zvukom (12) | **Tajna služba:** svi u civilu (10) | **Žurba:** svi 30 % brži (12) |

Zadatak je red podataka u `data/zadaci.ts`: mapa, naziv, opis, talasi, početni novac i životi, dozvoljeni
tornjevi, pravila i cilj. Osam pravila (`obrnuto`, `bezPauze`, `najviseTornjeva`, `bezProdaje`,
`bezNadogradnji`, `poJedan`, `mnozilacCijena`, `mnozilacBrzine`) i tri vrste cilja (preživi, zaradi, šteta
određenom vrstom) dovoljni su za svih 54. Za svaki zadatak test ima zapisan redoslijed gradnje kojim ga bot
prođe, pa nijedan ne može izaći nerješiv.

Novac i fildžani su naštimani botom: nasumične gradnje većinom izgube, a zapisano rješenje prođe. „Noćna smjena“
je zato dobila 5.000 KM umjesto prvobitnih 6.000.

## 8. Meni i udobnost

Bez ovoga se 18 mapa i 12 tornjeva ne može koristiti na telefonu:

- **Meni po četvrtima.** Kartica četvrti na karti grada (medalje i pečati, npr. „5/18“), pa njene tri mape.
  Danas su sve mape u jednom spisku, a s 18 bi do težine i dugmeta „Igraj“ trebalo dugo listati.
- **Traka tornjeva** ima pet stalnih mjesta. S više tornjeva se pomjera prstom ulijevo; vidi se pet i po
  kartica, da je jasno da ima još. Prevlačenje tornja na mapu ostaje pokret prema gore.
- **Najava sljedećeg talasa:** iznad „Pusti ih!“ sličice ko dolazi i ima li dodataka.
- **×3 i „Sam pusti talase“.** Teško traje oko 30 minuta na ×2, pa je ovo najveća ušteda vremena. Sam
  pusti stane pred bossom i kad se izgubi fildžan.
- **Sposobnosti** (izdanje 2)**:** najviše 6 dugmadi odjednom; iste vrste su već spojene, a ostale se otvore dodirom na „+“.
- **Priručnik** (izdanje 2) dobija filter po četvrti i ne otkriva protivnike koje igrač još nije sreo.

## 9. Napredak, baza i rang-lista

- **Mape i medalje ne traže migraciju.** Tabela `cuvari_carsije_progress` prima bilo koji `map_id`, do 50
  mapa po igraču, a starija aplikacija nepoznate mape preskoči.
- **Pečati su tražili jednu migraciju**, `0056_cuvari_zadaci.sql` (na živoj bazi od 2027-01-01):
  kolona `zadaci text[]`, `cuvari_carsije_sync` je prima i vraća, pečat se samo dodaje. Stara aplikacija ga ne
  šalje i ne smije ga obrisati. Test u `scripts/sql-tests/cuvari-carsije.mjs`.
- **Rang-lista** broji medalje i pečate zajedno, pa najveći talas. Red piše „21 trofej · talas 62“. Oblik broja
  (× 1000 + talas) ostaje isti, pa stari rekordi vrijede.
- **Značke** (ista migracija): „Pečati“ 5 / 20 / 54 i podvig „Cijeli grad“ za pobjedu na svih 18 mapa
  (dodaje se tek u izdanju 7, kad mape postoje). Pragovi
  za „Čuvar“ se ne diraju.
- **Dnevni izazov:** Čuvara danas nema na spisku jer baza ne zna šta je odigrano danas. S pečatima bi se moglo
  („Osvoji jedan pečat“), ali tek kad ih ima dovoljno; to je zajednički kod i poseban zadatak.

## 10. Izdanja

Svako izdanje je jedna ili više grana `igra/cuvari-carsije-<naziv>` i poslije njega je igra cijela.

| # | Izdanje | Sadržaj | Veličina |
|---|---|---|---|
| 1 | **Temelj** (`-temelj`), **gotovo** | mape se učitavaju jedna po jedna, pravila mapa kao podaci, talasi po četvrti, meni po četvrtima, traka tornjeva, najava talasa, ×3 i „Sam pusti talase“ | srednje |
| 2 | **Stari grad** (`-stari-grad`) | mape 4–6; Kazandžija i Harmonikaš; „U civilu“ i „S termosicom“; Veliki pauk | veliko |
| 3 | **Zadaci** (`-zadaci`), **napisano** | 18 zadataka za mape 1–6, migracija, pečati, značke; Šahisti | srednje |
| 4 | **Mahale** (`-mahale`) | mape 7–9; Kafedžija i Mačke; Motociklista, Vodič sa psom, Inspektor; Načelnik; 9 zadataka | veliko |
| 5 | **Grad** (`-grad`) | mape 10–12; Tramvaj; Komunalac, Vodeni top, Kordon; 9 zadataka | veliko |
| 6 | **Izletišta** (`-izletista`) | mape 13–15; Ribar (i mjesta na vodi na Obali i Vijećnici); Crni kombi, Nosač dronova; Bob četverac; 9 zadataka | veliko |
| 7 | **Po BiH** (`-bih`) | mape 16–18; Sjednica Vlade; 9 zadataka; završna scena | srednje |

Izdanja 1–3 mogu početi odmah: podaci za mape 4–6 su u repou. Poslije njih igra već ima 6 mapa, 8 tornjeva i 18
zadataka, oko 8 sati umjesto 3. Od izdanja 4 treba pristup OSM podacima (§2).

Redoslijed u svakom izdanju s mapama: ruta i pregled mape → pravilo mape u logici s testom → tornjevi i
protivnici u logici → balans botom → modeli i efekti → zadaci → proba na telefonu. Svaki korak je bar jedan
svoj commit (npr. po jedan za mapu, toranj, protivnika), kako traži `CLAUDE.md`.

## 11. Tehnika i granice

- **Učitavanje (urađeno).** Tri mape su bile 54 KB (gzip) u paketu igre od 138 KB, a još 15 bi dodalo oko 270 KB.
  Zato je svaka mapa poseban paket, a paket igre je sada 86 KB. Meni i `napredak.ts` čitaju samo mali
  `maps/popis.ts` (id, naziv, četvrt, pravila), koji pravi ista skripta. Meni učita tri mape izabrane četvrti i
  od njih nacrta sličice. PWA i dalje sačuva sve mape za igru bez interneta.
- **Crtanje.** Ostaje granica od 300 poziva i 500.000 trouglova po kadru. Najteža scena je sa slojevima
  494.000, pa novi modeli moraju biti lakši ili se na mapi uprošćava grad. Mjeri `scripts/cuvari-carsije/guzva.cjs`.
- **Prvo pravi telefon.** Proba novog izgleda na telefonu još nije urađena (`TODO.md`). Mora biti prije
  izdanja 2, jer sve novo ide preko toga.
- **Logika** dobija četiri nove stvari: predmete na putu (figure, talog), jedinice koje se kreću (mačke,
  tramvaj), dijelove puta s osobinama i stanje „toranj ne radi“ s razlogom (omamljen, zapečaćen, odnesen).
  Ostaje deterministična.
- **Sačuvana partija** se čuva samo između talasa. Figure na putu i nova polja tornja ulaze u snimak kao
  neobavezna, pa se stare partije i dalje otvaraju.
- **Bot i testovi.** Bot dobija strategije s novim tornjevima. Balans se sada testira oko 7 s po mapi; za 18
  mapa se dijeli u po jedan fajl za četvrt, da ide istovremeno. Mapa se testira s **najmanje** tornjeva s
  kojima se do nje može doći (dvije od tri mape prethodne četvrti).
- **Talasi Čaršije se ne mijenjaju** (čuva ih kontrolni zbir). Nova četvrt ne smije promijeniti ni protivnike i tornjeve tako da
  testovi balansa za ranije mape padnu; ako neki zapisani redoslijed prestane dobijati, mora se naći nov.

**Rizici**

| Rizik | Šta radimo |
|---|---|
| 96 nadogradnji i 20 protivnika razbiju balans | nov toranj ulazi s botom i izvještajem za sve dotadašnje mape; brojke se mijenjaju samo u `data/` |
| Previše novog odjednom za porodičnu igru | najviše dva nova tornja i tri protivnika po izdanju; svaki protivnik se prvi put najavi savjetom |
| Lako je prelako (prije slojeva Mješavina bez ijednog izgubljenog fildžana na 14 od 18 mapa) | vlasnik je tražio težu igru: slojevi, s jačinom u jednom broju (`JACINA_SLOJEVA`). Lako mora ostati dobivo s bar 50 fildžana; ostalo rade pravila mapa, bossovi i zadaci |
| Ruta padne na provjeri spomenika ili ne liči na mjesto | uz svaku mapu bar dvije rute; vlasnik potvrdi 3D pregled prije nastavka |
| Posao stane na pola | svako izdanje je cjelina i može biti posljednje |

## 12. Odluke

Vlasnik je 2026-12-29 potvrdio odgovore 2–5. Na prvo pitanje nije posebno odgovorio, pa važi prijedlog.

| # | Pitanje | Odgovor |
|---|---|---|
| 1 | Je li ovo pravi obim (18 mapa, 12 tornjeva, 54 zadatka)? | Prijedlog: **da**, po izdanjima; poslije izdanja 3 pogledati kako se igra, pa potvrditi ostatak |
| 2 | Smije li čaršija van Sarajeva (Travnik, Jajce, Mostar)? | **Da**, kao posljednja četvrt |
| 3 | Vrijedi li pečat na rang-listi isto kao medalja? | **Da**, najjednostavnije je za objasniti |
| 4 | Jesu li novi protivnici u redu (vodeni top, pas, inspektor)? | **Da**, uz pravila iz §5 |
| 5 | Trajno jačanje tornjeva kroz igranje (kao u BTD)? | **Ne još:** kvari balans i poređenje na rang-listi |

## 13. Nije u ovom planu

Igra u dvoje, heroji, trajna jačanja, pravljenje vlastitih mapa, kupovine, novi zvukovi osim onih koje
donose novi tornjevi i bossovi, promjena izgleda.
