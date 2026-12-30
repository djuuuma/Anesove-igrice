# Plan: nova igra „Čuvari čaršije“ (`cuvari-carsije`)

Tower defense za jednog igrača, kao humor iz gradskog života. Na čaršiju udari sva sila:
parking služba, saobraćajci, patrole svih naših policija, SIPA u civilu, pauk, marice i, na
kraju, ministrova kolona. Idu stvarnim sarajevskim ulicama. Čaršija se brani onim što ima:
ćevabdžija baca ćevape, nana papuče, Sebilj prska vodom, a golubovi s Baščaršije napadaju iz
zraka. Svaki toranj ima dvije grane nadogradnji po četiri koraka.

**Status (2026-12-11):** plan potvrđen u razgovoru, sve odluke su donesene (§14). Igra još nije napravljena.
Postoje proba podataka (`mockups/cuvari-carsije-osm-proba.html`), tri smjera dizajna
(`mockups/cuvari-carsije-smjerovi.html`, okvir iz smjera A) i **prihvaćen 3D izgled**
(`mockups/cuvari-carsije-3d.html`, §11). **Mape su gotove** (korak 2, §7): skripta, tri mape u
`src/games/cuvari-carsije/maps/` s testovima i 3D pregled `mockups/cuvari-carsije-mape.html`.
**Jezgro simulacije je gotovo** (korak 3, §12): čista logika s testovima, bez prikaza.
**Prikaz i kontrole su gotovi** (korak 4): partija se može odigrati od početka do kraja na sve tri
mape. **Nadogradnje i sposobnosti su gotove** (korak 5): svih 40 nadogradnji pet tornjeva,
7 dugmadi sposobnosti, kasa, svaka nadogradnja vidljiva na modelu. **Bot za balans je
gotov** (korak 6): igra svaku mapu i naštimao je bossove, Pauka i Helikopter (§12). **Medalje,
otključavanje i čuvanje partije su gotovi** (korak 7, §8). **Prva verzija je gotova** (korak 8):
napredak na nalogu i rang-lista (migracija 0040, §9), zvuk i uvod (§11), igra je u launcheru za
sve. Migracija je primijenjena na živu bazu 2026-12-11.

## 1. Inspiracija i šta je naše

Uzor za **mehaniku** je *Bloons TD 5*. Preuzimamo način igre, a ne sadržaj:

| Preuzimamo iz BTD5 (mehanika) | Naše rješenje |
|---|---|
| talasi koje igrač sam pokreće, bez vremenskog ograničenja, i ubrzanje ×2 | isto: dugme „Pusti ih!“ pokreće talas; sljedeći ide tek kad prethodni završi (§3) |
| dvije grane nadogradnji po 4 koraka, najviše 4/2 ili 2/4 | isto pravilo (§6); svaka nadogradnja donosi **novu sposobnost**, ne samo jače brojke |
| sposobnosti koje igrač pokreće dugmetom | 4. korak s „svakih N s“ je dugme (§6) |
| novac za svakog pobijeđenog protivnika, bonus na kraju runde, farma | KM po protivniku, mali bonus na kraju talasa i **Suvenirnica** (§4) |
| osobine protivnika: nevidljivi, otporni na šiljke, oklop, obnavljanje, krupni koji se raspadaju | naši protivnici s istim *vrstama* osobina, ali drugačijim pravilima (§5) |
| isti talasi na svim mapama, težinu daje mapa | isto: jedan spisak talasa, mape se razlikuju oblikom puta i posebnim pravilom (§7) |
| medalje po mapi za Lako / Srednje / Teško i slobodna igra poslije pobjede | isto (§8) |
| izbor mete: prvi, zadnji, najjači, najbliži | isto |
| majmuni, baloni, njihovi nazivi, crteži, mape i sastav rundi | **ništa od toga.** Likovi, protivnici, mape, brojke i izgled su naši |

## 2. Tema i granice

- **Protivnici su stvarne službe** sa stvarnim nazivima: Policija Kantona Sarajevo, FUP,
  Policija RS, Policija Brčko distrikta, Granična policija, SIPA, saobraćajna policija,
  parking služba, pauk. Crtani su što vjernije (uniforme, oznake, oprema), ali u crtanom stilu.
  Kad padnu, nestanu u oblačiću dima („puf“) i ostave KM.
- **Uniforme:** kroj, trake i amblemi su stvarni, provjereni na fotografijama (10. 12. 2026). **Boje od
  29. 12. 2026. nisu**, jer se protivnici na telefonu nisu razlikovali: svaka vrsta ima svoju boju
  ([`plan-cuvari-carsije-izgled.md`](plan-cuvari-carsije-izgled.md) §10). Stvarni izgled, za poređenje:
  - **KS i FUP** nose jedinstvenu uniformu FBiH (Uredba Vlade FBiH 2023, u KS od 14. 9. 2025).
    Gornji dio i rukavi su jarkoplavi, donji dio i hlače teget, a između je tanki bijeli porub.
    Šapka je teget s jarkoplavom trakom i crnim šiltom. Na grudima je zlatna značka, a na rukavu
    teget štit sa zlatnim rubom. KS i FUP se razlikuju samo oznakom na rukavu.
  - **Policija RS:** teget jakna i hlače, svijetloplava košulja, teget šapka sa svijetlom
    (srebrnom) trakom, natpis „ПОЛИЦИЈА“ ćirilicom i oznaka s crveno-plavo-bijelom trobojkom.
  - **Granična policija BiH:** teget košulja i hlače, teget kačket i zastava BiH na rukavu.
  - **Policija Brčko distrikta:** fotografiju nismo našli. Dok se ne provjeri, nosi običnu teget
    uniformu s oznakom „BD“.
  - **Saobraćajac:** uniforma FBiH, bijela šapka i fluorescentni prsluk.
  - Za specijalce (§5) vrijedi isto pravilo: interventne jedinice nose plave, a specijalne bordo
    beretke i maskirne jakne.
- **Sve policije su ravnopravne:** obične patrole dolaze u uniformama svih službi, s istim
  osobinama. Nijedna služba nije „gora“ ili „jača“ od druge.
- **Pravilo:** igra se ne poigrava ratom ni opsadom. Niko u igri ne puca iz vatrenog oružja,
  a čuvari nemaju ni topove, ni snajpere, ni minobacače. Policija nosi svoju opremu, ali je ne
  koristi. Spomen-mjesta (Markale, Sarajevske ruže, Tunel spasa, Vječna vatra) nisu ni bojište ni cilj.
  **Izuzetak, odluka 17:** mapa Ferhadija ostaje iako je spomen-obilježje na Markalama oko 110 m
  od puta, a sarajevska ruža ispred Katedrale je na samom putu. Spomenici se na mapi ne crtaju i
  nisu cilj; u skripti je to `"spomenici": "dozvoljeno"` samo za Ferhadiju, a druge mape padaju
  na provjeri ako im je spomen-obilježje blizu.
- Oznake i grbove crtamo sami, pojednostavljeno, u kodu. Ne preuzimamo slike s interneta.

## 3. Tok partije

1. Igrač bira mapu i težinu. Dobija početni novac i **živote** (prikazani kao fildžani).
2. Između talasa postavlja, nadograđuje i prodaje tornjeve. Vrijeme je neograničeno.
3. „Pusti ih!“ pokreće talas. Za vrijeme talasa može i dalje graditi. Dugme ×2 ubrzava igru.
4. Protivnik koji stigne do kraja puta oduzme živote: koliko, zavisi od njegove snage (§5).
5. Talas je gotov kad nestane i posljednji protivnik. Igra se **sama sačuva** na početku
   svakog talasa, pa se partija može nastaviti i sutra.
6. **Pobjeda:** preživljen posljednji talas → medalja za tu težinu. Zatim može „Slobodna
   igra“: talasi se nastavljaju beskonačno i sve su jači.
7. **Poraz:** životi na 0 → „Probaj ponovo“ od početka ili jednom po partiji od posljednjeg
   sačuvanog talasa.

## 4. Novac (KM)

- **Glavni izvor je pobijeđeni protivnik**; jači donosi više (§5). Protivnik iz kojeg izađu
  manji daje novac za sebe, a zatim i za svakog manjeg.
- **Bonus na kraju talasa:** 50 KM + broj talasa.
- **Suvenirnica** (§6, toranj 9) zarađuje od turista na kraju svakog talasa.
- Neke nadogradnje povećavaju zaradu od protivnika (Tramvaj → Kazna, Suvenirnica → Mjenjačnica).
- Prodaja tornja vraća **70 %** ukupno uloženog.
- Cijene po težini: Lako ×0,85, Srednje ×1, Teško ×1,1.

## 5. Protivnici

Svaki protivnik ima **zdravlje** i nagradu kad padne. Krupni nose ili ispuštaju manje.
Policija ne napada tornjeve, osim Komandira (vidi tabelu).

| Protivnik | Opis | Osobina | KM | Životi |
|---|---|---|---|---|
| **Parking kontrolor** | s blokom kazni | osnovni, dolazi u gomilama | 2 | 1 |
| **Patrola** | dvojica policajaca: KS, FUP, RS, Brčko ili Granična | srednje jaki; uniforma se mijenja, osobine su iste | 4 | 2 |
| **Saobraćajac** | s pištaljkom i palicom | kad ga prvi put pogodiš, zazviždi i **ubrza 50 %** | 4 | 2 |
| **SIPA u civilu** | sunčane naočale, jakna | **nevidljiv**: gađaju ga samo tornjevi koji „vide“ | 6 | 3 |
| **Dežurni s termosicom** | pije kafu u hodu | **obnavlja se**; vatra i papuča to prekidaju na 3 s | 8 | 4 |
| **Policijski dronovi** | roj od 6 | **leteći**: gađaju ih samo tornjevi koji gađaju zrak | 1 po dronu | 1 |
| **Specijalci** | sa štitovima i kacigama | **ne primaju udarce** (bačene stvari se odbiju od štita); voda ×2 | 10 | 5 |
| **Šef smjene** | s dokumentima pod rukom | **liječi** protivnike oko sebe | 20 | 10 |
| **Pauk** | šlep-služba | **oklop** (svaki udarac slabiji za 1, pa se najslabiji odbiju), spor; kad stane, iskoče **2 parking kontrolora** | 15 | 8 |
| **Marica** | policijski kombi | usput **izbacuje Patrole** (svake 4 s) | 25 | 12 |
| **Helikopter** | policijski | leteći, vrlo jak | 30 | 15 |
| **Komandir s megafonom** (boss) | „Svi stoj!“ | svakih 8 s **omami tornjeve** oko sebe na 2 s | 150 | 50 |
| **Ministrova kolona** (glavni boss) | crna limuzina s rotacijom | spora i vrlo jaka; kad stane, izađu **2 džipa pratnje**, a iz svakog po 2 Specijalca | 500 | sve |

- **U punoj opremi** (od kasnijih talasa): bilo koji protivnik dvostruko jači, nosi duplo KM.
- **Vrste štete:** *udarac* (bačene stvari), *vatra*, *voda*, *zvuk*. Pojedini protivnici su
  otporni na jednu vrstu, pa igrač mora miješati tornjeve.

## 6. Tornjevi i nadogradnje

**Pravilo grana:** svaki toranj ima granu A i granu B, po 4 nadogradnje. Obje grane mogu do 2.
Treća i četvrta nadogradnja mogu samo na jednoj grani: dozvoljeno je najviše **4/2** ili
**2/4** (u kodu: uvijek `min(a, b) ≤ 2`). Kad igrač uzme 3. korak na jednoj grani, 3. i 4.
korak druge grane se zaključaju. Svaka nadogradnja dodaje **novu sposobnost**.

Sposobnosti 4. koraka koje rade „svakih N s“ su **dugme**: pojavi se ikonica, igrač je dodirne,
pa se puni iznova.

**Prva verzija ima 5 tornjeva** (označeni ★). Ostala četiri dolaze s novim mapama.

### 1. Ćevabdžija ★ — osnovni bacač (udarac; zemlja i zrak)
| | Grana A „Desetka“ | Grana B „Roštilj“ |
|---|---|---|
| 1 | **Pola porcije:** baca 3 ćevapa u lepezi | **Vrelo s roštilja:** ćevapi pale (vatra kroz vrijeme), Dežurni se ne obnavlja |
| 2 | **Probija:** ćevap prolazi kroz 3 protivnika | **S lukom:** od luka suze, pogođeni uspore 25 % |
| 3 | **Somun-bomba:** somun se na meti raspadne u 10 ćevapa na sve strane | **Žar:** baca žar koji prsne u krug; vatra pogađa i Specijalce |
| 4 | **Majstor sa čaršije** (dugme): kiša ćevapa po cijelom putu u dometu | **Mangal:** stalni plamen ispred sebe; topi oklop Pauku |

### 2. Nana s oklagijom ★ — izbliza, jako (udarac; samo zemlja)
| | Grana A „Oklagija“ | Grana B „Pita“ |
|---|---|---|
| 1 | **Široki zamah:** udara sve u luku ispred sebe | **Burek:** baca pitu, šteta u krug, gađa izdaleka |
| 2 | **Papuča:** baca papuču daleko, omami na 1 s | **Tri pite:** redom burek (šteta), sirnica (lijepi, usporava), krompiruša (omami) |
| 3 | **„Ko je ovo napravio?!“:** prvi udarac vrati protivnika malo unazad | **Tepsija:** cijela tepsija, veliki krug, sitne obara |
| 4 | **Nana se naljutila** (dugme): vrtlog oklagijom oko sebe, velika šteta bossovima | **Sofra** (dugme): sofra na putu; obični protivnici stanu da jedu 3 s |

### 3. Kazandžija — majstor iz Kazandžiluka, probojni (udarac; zemlja i zrak)
| | Grana A „Tacne“ | Grana B „Čekić“ |
|---|---|---|
| 1 | **Bakrena tacna:** vrti se i prolazi kroz 6 protivnika | **Kovani čekić:** svaki udarac skida oklop |
| 2 | **Odbija se:** tacna skače s mete na metu (do 4) | **Iskre:** udarac pali protivnike okolo |
| 3 | **Dvije ruke:** dvije tacne odjednom, na suprotne strane | **Zakivanje:** prikuje protivnika za tlo 1,5 s (bossa 0,5 s) |
| 4 | **Krug od bakra:** 8 tacni stalno kruži oko njega | **Kazan** (dugme): ogroman bakreni kazan padne na najjačeg protivnika |

### 4. Sebilj ★ — voda i kontrola (voda; zemlja, zrak od B1)
Legenda kaže: ko se napije vode sa Sebilja, vratit će se u Sarajevo. Ovdje se vraćaju protivnici.
| | Grana A „Hladna voda“ | Grana B „Ko se napije…“ |
|---|---|---|
| 1 | **Prskalica:** prska u krug, malo štete svima | **Mlaz:** jak mlaz u liniju, prolazi kroz sve, gađa i zrak |
| 2 | **Ledena voda:** usporava 40 % | **Vrati se!:** pogođene (ne bossove) vraća 2 s unazad po putu, svakog samo jednom |
| 3 | **Zaleđeno:** zaledi na 1,5 s (bossove samo uspori) | **Prizemljeno:** obara dronove; helikopter na 3 s spusti nisko, pa ga gađaju i zemaljski tornjevi |
| 4 | **Sarajevska zima** (dugme): sve protivnike na mapi zaledi na 3 s | **Miljacka nadošla** (dugme): val niz cijeli put vrati obične 5 s unazad |

### 5. Golubar ★ — golubovi s Baščaršije (udarac; zrak i zemlja; „vidi“ od A2)
| | Grana A „Jato“ | Grana B „Pismonoša“ |
|---|---|---|
| 1 | **Veće jato:** 4 goluba umjesto 2 | **Hitna pošta:** tornjevi u dometu napadaju 10 % brže |
| 2 | **Golubije oko:** vidi SIPU u civilu i otkriva je svim tornjevima u dometu | **Preporučeno:** golub nosi „pismo“ do bilo kojeg protivnika na mapi |
| 3 | **Iznenađenje odozgo:** označeni protivnik prima 25 % više štete od svih | **Paket s kajmakom:** pada paket, usporava i nanosi štetu u krug |
| 4 | **Nebo nad Baščaršijom:** 20 golubova kruži nad cijelom mapom | **Jato s Vijećnice** (dugme): sva jata se obruše na najjačeg protivnika |

### 6. Harmonikaš — zvuk u krug (zvuk; zemlja i zrak)
| | Grana A „Sevdah“ | Grana B „Rok“ |
|---|---|---|
| 1 | **Tužna pjesma:** protivnici u krugu uspore 20 % | **Pojačalo:** dvostruko jači zvuk |
| 2 | **Dert:** svaki 4. takt ih natjera da sjednu i plaču 1 s | **Dugi ton:** veći krug, malo odgurne protivnike |
| 3 | **Rasplakani:** nevidljivi u krugu postaju vidljivi, niko se ne obnavlja | **Rif koji probija štit:** Specijalci 3 s ostaju bez štita, Pauk bez oklopa |
| 4 | **Sevdalinka cijele mahale** (dugme): svi na mapi uspore 50 % na 6 s | **Koncert na stadionu** (dugme): veliki udarni val, šteta i omamljivanje 2 s |

### 7. Tramvaj — depo koji šalje tramvaj niz put (udarac; samo zemlja)
Depo stoji bilo gdje. Tramvaj vozi od kraja puta prema početku i gazi protivnike.
| | Grana A „Linija“ | Grana B „Kontrola karata“ |
|---|---|---|
| 1 | **Češće:** tramvaj polazi duplo češće | **Kontrolor:** iskoči i zaustavlja protivnike 1,5 s („Karte, molim!“) |
| 2 | **Prikolica:** dva vagona, gazi duplo više | **Kazna:** zaustavljeni protivnici daju 50 % više KM |
| 3 | **Žica pod naponom:** iskre s mreže pogađaju i leteće (lanac na 3) | **Dvojica kontrolora:** zaustavljaju i leteće |
| 4 | **Ekspres Ilidža – Baščaršija** (dugme): zglobni tramvaj gura i bossove unazad | **Racija** (dugme): svi na mapi stanu 2 s i do kraja talasa daju duplo KM |

### 8. Kafedžija — podrška (vatra; zemlja)
| | Grana A „Ćejf“ | Grana B „Džezva“ |
|---|---|---|
| 1 | **Bosanska kafa:** tornjevi oko njega napadaju 15 % brže | **Vrela džezva:** prolije kafu, mala šteta vatrom u krug |
| 2 | **Rahatlokum:** tornjevi oko njega imaju 15 % veći domet | **Talog:** ostaje lokva taloga koja usporava |
| 3 | **Fildžan za svakog:** tornjevi oko njega probijaju po jednog protivnika više | **Gatanje iz fildžana:** pokaže šta dolazi u sljedećem talasu i označi najjačeg (+50 % štete) |
| 4 | **Sijelo** (dugme): tornjevi oko njega 10 s napadaju duplo brže | **Popust kod komšije:** nadogradnje tornjeva oko njega 15 % jeftinije |

### 9. Suvenirnica ★ — zarada od turista (ne napada)
Na kraju svakog talasa donese KM. Ne mora stajati uz put.
| | Grana A „Turisti“ | Grana B „Kasa“ |
|---|---|---|
| 1 | **Razglednice:** +60 KM po talasu | **Kasa:** zarada ide u kasu i svaki talas raste 10 %; igrač je pokupi dodirom (do 3000 KM) |
| 2 | **Džezve i fildžani:** +150 KM po talasu | **Mjenjačnica:** svaki pobijeđeni protivnik u dometu daje +1 KM |
| 3 | **Turistička tura:** +300 KM i još 25 KM za svaku drugu vrstu majstora u krugu, najviše 100 KM (do 2026-12-30: sitniš po mapi) | **Zlatarska radnja:** kasa do 10 000 KM, raste 15 % |
| 4 | **Sezona na čaršiji:** +700 KM, a sve Suvenirnice na mapi zarađuju 20 % više | **Pazarni dan** (dugme): odmah isplati 1500 KM; puni se 5 talasa |

Okvirne cijene: Ćevabdžija 200, Golubar 250, Kazandžija 300, Nana 350, Sebilj 400,
Harmonikaš 450, Tramvaj 500, Kafedžija 550, Suvenirnica 600 KM. Sve brojke se štimaju simulacijom (§12).

## 7. Mape: stvarne ulice

**Izvor podataka je OpenStreetMap**, a ne Google Maps. Google ne dozvoljava preuzimanje i
čuvanje svojih podataka za drugu upotrebu, a nema ni gotovog konektora u ovom radnom okruženju.
OSM je besplatan (licenca ODbL) i traži samo navod „© OpenStreetMap contributors“ u igri.
**Proba je uspjela:** za Baščaršiju smo dobili 233 ulice, 1230 obrisa zgrada, Miljacku i
tramvajsku prugu. Put protivnika izračunat je automatski po stvarnoj mreži ulica.

**Mapa mora biti zbijena.** Prvi put (Kovači → Latinska ćuprija, 920 m) bio je predug: u 3D
prikazu su tornjevi i likovi na telefonu bili sitni. Vidljivi dio mape je zato najviše
**130 × 175 m** (skripta i testovi to provjeravaju). U 3D mockupu je to 112 × 145 m, a put je dug 450 m.

Kako nastaje mapa (`node scripts/build_cuvari_carsije_mape.mjs`, zadane tačke u
`scripts/data/cuvari-carsije/mape.json`):
1. Ručno za svaku mapu: područje, nekoliko tačaka kroz koje put mora proći (početak,
   znamenitosti, cilj), posebno pravilo.
2. Skripta jednom preuzme OSM podatke za to područje i sačuva ih u repo
   (`scripts/data/cuvari-carsije/`). Igra nikad ne ide na internet po mape.
3. Skripta nađe najkraći put po stvarnim ulicama kroz zadane tačke, pojednostavi ga i zagladi.
   Zatim okrene mapu da stane na uspravan ekran. **Krajevi puta izlaze van ekrana** stvarnim
   ulicama, pa protivnici dolaze iz grada i odlaze u grad.
4. Put je nacrtan **šire nego u stvarnosti** (10 m), kao kaldrma s ivičnjacima i fenjerima.
   Raspored ulica, skretanja i znamenitosti ostaju stvarni, kao na turističkoj karti.
5. Zgrade se podignu iz stvarnih obrisa (§11). Visina se uzme iz broja spratova u OSM-u ili
   procijeni po površini, a stara čaršija uz put ostaje niska. Zgrade koje bi stajale na putu se izostave.
   **Bogomolje se nikad ne izostave:** ako ih širi put zahvati, malo se pomjere od puta (do 8 m)
   i, samo ako treba, smanje. Katedrala na Ferhadiji je tako pomjerena, a ostala je pune veličine.
6. Tornjevi se postavljaju na slobodno tlo (trgovi, avlije, sporedne ulice), a ne na put, vodu,
   zgrade i drveće. Skripta svakih 22 m puta, naizmjenično lijevo i desno, skloni manje zgrade
   oko jednog mjesta uz put (trg za toranj), a mapa mora imati bar 14 mjesta za toranj
   (poluprečnik 6 m) do 28 m od puta. Slobodno tlo je u mapi zapisano kao mreža 2 × 2 m.
7. Mapa je fajl `src/games/cuvari-carsije/maps/<id>.ts` (tip `Mapa` u `maps/types.ts`): putevi
   s vidljivim dijelom i mostovima, zgrade, ulice, rijeka, drveće, fenjeri, znamenitosti, smjer
   sjevera i mreža slobodnog tla. `maps/tlo.ts` kaže smije li toranj stati na neko mjesto.
   Mapa koja ne prođe provjere (rupa u putu, kraj puta na ekranu, prevelika, rijeka bez mosta,
   premalo mjesta za tornjeve, spomen-obilježje) se ne upiše.

**Prva verzija ima 3 mape** (★). Ostale su plan za nadogradnje; kraći put s manje krivina je teži.

| # | Mapa | Put (stvarne ulice) | Posebno pravilo |
|---|---|---|---|
| 1 ★ | **Baščaršija** | Sagrdžije → Sebilj → Luledžina → Oprkanj → Bravadžiluk → Kazandžiluk → Ćulhan → Sarači (kao u 3D mockupu) | nema, uvodna; Sebilj stoji na svom mjestu |
| 2 ★ | **Ferhadija** | 1: Mula Mustafe Bašeskije → oko Katedrale (Trg fra Grge Martića) → Strossmayerova; 2: Ferhadija od istoka → Strossmayerova | dva ulaza koji se spoje ispred Katedrale |
| 3 ★ | **Obala Miljacke** | šetalište uz Miljacku → Obala Isa-bega Isakovića → Careva ćuprija → Obala Kulina bana → Latinska ćuprija → Za Beglukom | put dvaput prelazi rijeku, mostovima; Miljacka je u sredini petlje |
| 4 | **Bistrik** | strme vijugave ulice južne strane | uzbrdo protivnici sporiji, nizbrdo brži |
| 5 | **Vratnik** | kroz gradsku kapiju, uz bedeme | toranj na bedemu ima veći domet |
| 6 | **Skenderija** | uz Miljacku do Ajfelovog mosta | dio puta je ispod mosta (zemaljski tornjevi ga ne vide) |
| 7 | **Ciglane** | stepenice i kosi lift | protivnici na liftu jure |
| 8 | **Marijin Dvor** | široke ulice i tramvajska petlja | Tramvaj ovdje vozi brže |
| 9 | **Ilidža** | Velika aleja do Vrela Bosne | dugo ravno, gradi se samo između stabala i na ostrvima |
| 10 | **Trebević** | stara olimpijska bob-staza | finale, vijugavo i dugo, najjači talasi |

Kasnije: Mostar, Jajce, Travnik, Počitelj, Banja Luka.

Novi redoslijed i pravila za mape 4–18 (prijedlog od 2026-12-29) su u
[`plan-cuvari-carsije-prosirenje.md`](plan-cuvari-carsije-prosirenje.md) §2–3.

Gotove mape (vidljivi dio, put na ekranu, mjesta za toranj): Baščaršija 119 × 151 m, 363 m, 34;
Ferhadija 118 × 161 m, 252 + 136 m, 30; Obala Miljacke 112 × 173 m, 425 m, 28. Put je zaobljen na
uglovima (luk 7 m) i ima tačku svaka 2 m.

## 8. Težine, medalje, otključavanje

| | Lako | Srednje | Teško |
|---|---|---|---|
| talasa | 30 | 40 | 50 |
| životi | 150 | 100 | 50 |
| cijene | ×0,85 | ×1 | ×1,1 |

- Svaka mapa ima 3 medalje (po jedna za svaku težinu).
- Sljedeća mapa se otvara kad se prethodna pobijedi na bilo kojoj težini.
- **Tornjevi se otključavaju mapama**, a sve nadogradnje otključanog tornja su odmah dostupne.
  Prva verzija: na početku Ćevabdžija, Nana i Golubar; pobjeda na Baščaršiji otvara Sebilj,
  a na Ferhadiji Suvenirnicu. Ostali tornjevi dolaze s mapama 4–7.
- **Kako je urađeno (korak 7):**
  - Medalje su bronzana (Lako), srebrna (Srednje) i zlatna (Teško). Na kraju pobjede piše nova
    medalja i šta se otključalo; novi toranj se može koristiti odmah, i u Slobodnoj igri.
  - Meni: stilizovana karta Sarajeva (Miljacka, tačke mapa redom otključavanja, katanci), ispod
    kartice mapa s tri medalje i napomenom šta treba pobijediti ili šta pobjeda otključava.
    Zaključan toranj u traci ima katanac i natpis gdje se otključava; i Priručnik to piše.
  - **Po jedna nedovršena partija za svaku mapu**, sačuvana na početku svakog talasa. U meniju
    je tada „Nastavi“ (težina i talas), a „Nova partija“ prvo pita jer briše započetu.
  - Poslije poraza partija ostaje sačuvana samo dok ima povratak: „Nastavi“ iz menija troši
    jedini povratak, a drugi poraz je briše. Poslije pobjede se briše (Slobodna igra se opet
    sačuva na početku talasa).
  - Kad se neki protivnik prvi put pojavi u partiji (u svom prvom talasu), kratko piše njegov
    savjet iz Priručnika (osim Parkinga, Patrole i Džipa).
  - Pamti se i najveći preživljen talas po mapi, za bodove iz §9.
  - Sve se čuva na uređaju, posebno za svakog igrača i gosta (`view/cuvanje.ts`); na nalogu u
    koraku 8. Logika je u `logic/napredak.ts` (`logic/napredak.test.ts`). Test balansa igra Lako
    samo s tornjevima s kojima se na mapu prvi put dođe (Baščaršija s tri), i prolazi.

## 9. Bodovi i rang-lista

- Rang-lista po **broju medalja** (kao Block Escape po nivou), s izjednačenjima po
  najvećem talasu. Napredak se čuva na uređaju i na nalogu.
- Lični rekord u postavkama: ukupni bodovi (medalje × 1000 + najveći talas).
- **Kako je urađeno (korak 8):**
  - Migracija `0040_cuvari_carsije.sql` (0039 je zauzela Ludi spust): tabela
    `cuvari_carsije_progress` (po igraču i mapi: tri medalje i najveći talas, do 999), upis samo
    preko `cuvari_carsije_sync` (medalja koja je jednom osvojena ostaje, talas se pamti najveći,
    sve ili ništa, najviše 50 mapa). Test u PGlite: `scripts/sql-tests/cuvari-carsije.mjs`.
  - Rang-lista: broj medalja, pa najveći talas na bilo kojoj mapi (bilo koja težina i Slobodna
    igra); isti par dijeli mjesto. Red piše „7 medalja · talas 42“. Skriveni nalozi se ne vide.
  - Kartica igre na početnom ekranu pokazuje isto (moje medalje i talas).
  - Usklađivanje s nalogom: pri otvaranju igre, poslije pobjede, pri povratku u meni i kad se
    vrati internet. Gost čuva samo na uređaju.
  - Lični rekord se javlja launcheru samo kad je veći (poslije pobjede, pri povratku u meni,
    izlasku ili kad usklađivanje donese više), a ne poslije svakog talasa.

## 10. Ekrani

1. **Karta Sarajeva:** stilizovana karta grada s mapama kao tačkama, medalje i katanci.
2. **Izbor težine** i „Nastavi“ ako postoji sačuvana partija.
3. **Igra:** mapa preko cijelog ekrana; gore KM, fildžani, talas „12/40“; dolje traka
   tornjeva (prevuci na mapu ili dodirni pa dodirni mjesto), dugmad sposobnosti, „Pusti ih!“, ×2, pauza.
4. **Panel tornja** (dodir na toranj): dvije grane sa 4 polja, zaključana polja s katancem,
   izbor mete, „Prodaj“, broj pobijeđenih.
4a. **Priručnik** (iz menija i iz pauze): svi tornjevi s nadogradnjama, cijenama i
   sposobnostima, svi protivnici s osobinama i savjetom, i kratka pravila. Brojke se čitaju iz
   `data/`, pa su uvijek tačne; cijene su za izabranu težinu.
5. **Kraj:** pobjeda (medalja, „Slobodna igra“, „Dalje“) ili poraz.

## 11. Izgled i zvuk

Prerada izgleda (napravljena 2026-12-27: teksture, svjetlo, animacije, trake zdravlja, zum) ima svoj plan:
[`plan-cuvari-carsije-izgled.md`](plan-cuvari-carsije-izgled.md).

**Izgled je 3D mini-grad**, kao u *BTD6* ili igrama gradnje grada. Prihvaćen je
`mockups/cuvari-carsije-3d.html` (slika: `mockups/cuvari-carsije-3d.png`). Okvir (HUD) je iz
smjera A „Sumrak na čaršiji“ (`mockups/cuvari-carsije-smjerovi.html`). Ravni 2D crteži likova
i puta iz tih smjerova su odbijeni.

- **Grad:** stvarne zgrade s Baščaršije podignute kao male kuće. Imaju krov na četiri vode od
  crijepa, prozore s kapcima i dućane s drvenim ćepencima u prizemlju, a neke i dimnjake.
  Zidovi su u toplim bojama maltera. Ima Miljacke, drveća i fenjera.
- **Kamera:** gleda koso odozgo (oko 48°), pa se vide i krovovi i zidovi. Cijela mapa stane na ekran, a može se
  zumirati do 3×.
- **Put:** kaldrma s ivičnjacima, toplija i tamnija od ostalih ulica, da se odmah vidi kuda idu.
- **Likovi:** meki 3D, krupne glave, oči, obrve i brkovi, s blagim sjenčenjem i sjenkama.
  Na mapi su krupniji nego u stvarnosti (čovjek oko 8 m, toranj oko 13 m), da se na telefonu
  jasno vide. Policija je u stvarnim uniformama svoje službe (§2), sa šapkom, značkom, opasačem, futrolom,
  radiom i natpisom. Vozila (pauk, marica) imaju rotacije koje trepću.
- **Tornjevi:** svaki je mala scena: ćevabdžija s roštiljem, dimom i tablom „ĆEVAPI“, nana na
  ćilimu s tepsijom pite, golubar s golubarnikom i golubovima koji kruže, Sebilj po uzoru na
  pravi (na svom stvarnom mjestu na mapi), suvenirnica s bakrenim džezvama i tendom.
- **Sve se miče:** protivnici hodaju, tornjevi se okreću prema meti, ćevapi lete, Sebilj prska, golubovi kruže.
- **Svjetlo se mijenja kroz partiju:** prvi talasi su po danu, zatim dolazi sumrak (pale se
  fenjeri), a talasi s bossom su noću (pale se i prozori i dućani, najjače se vide rotacije).
  Svjetlo pokazuje napredak, a prvi talasi ostaju lako čitljivi.
- **Okvir:** orahovo drvo i bakar (Kazandžiluk), font Baloo 2. Traka tornjeva (150 px) je
  **uvijek vidljiva**, i za vrijeme talasa. Sličice tornjeva u traci se iscrtaju iz istih 3D modela.
- **Sve je napravljeno u kodu** (three.js): oblici, a teksture (malter, crijep, kaldrma, ćilim,
  kapci) su nacrtane na canvasu. Nema slika ni modela sa strane, ni „bombončić“ stila.
- Zvukovi Web Audio kao u drugim igrama: pištaljka, sirena, harmonika, zvono tramvaja, „puf“
  kad protivnik nestane.
- **Kako je urađeno (korak 8):**
  - Pištaljka kad krene talas i kad Komandir viče „Svi stoj!“; sirena kad se pojavi boss;
    harmonika za pobjedu (vesela fraza), poraz (tužna) i uvod; zvono tramvaja kad talas prođe;
    „puf“ kad protivnik nestane (veći za vozila i bossa); zvecne fildžan kad neko prođe; drveni
    „tak“ kad se postavi toranj; sitniš za KM; svaka sposobnost ima svoj zvuk.
  - Uvod „Sumrak na čaršiji“ (~2,4 s) pri ulasku u igru: iz dna izroni silueta čaršije (kuće,
    Sebilj, kubeta i munara), pale se prozori, ime igre padne na bakarnim pločicama, pa sve ode
    i otkrije meni. Dodir ga preskače; nema ga ako uređaj traži manje pokreta.

## 12. Tehnika

- `src/games/cuvari-carsije/`
  - `logic/` čista logika, bez DOM-a, s testovima: simulacija u fiksnim koracima (60 po
    sekundi), kretanje po putu (udaljenost duž linije), mete, projektili, šteta po vrsti,
    talasi, novac, životi, pravilo grana. Deterministično (`lib/rng.ts`), pa je ista partija
    uvijek ista i može se sačuvati između talasa.
    - `logic/types.ts` tipovi stanja; `logic/put.ts` staza po pređenom putu; `logic/mete.ts`
      izbor mete (prvi, zadnji, najjači, najbliži; leteće i nevidljive); `logic/igra.ts`
      partija: `novaIgra`, `postaviToranj`, `prodajToranj`, `nadogradi`, `upotrijebi`
      (sposobnost), `isprazniKasu`, `pustiTalas`, `korak` (1/60 s, vraća
      događaje za efekte), `doKrajaTalasa`, `sacuvaj`/`ucitaj` (snimak između talasa).
    - `logic/statistika.ts` statistika tornja iz nadogradnji (`statistika(vrsta, grane)`) i
      pravilo 4/2; `data/nadogradnje.ts` grane, koraci, cijene i sposobnosti.
  - `data/` tornjevi, nadogradnje, protivnici i talasi kao podaci, ne kao kod.
  - `maps/` **generisane** mape (iz skripte), nikad ručno mijenjane.
  - `view/` **three.js (WebGL)**. Logika ostaje ravna (x, z u metrima), a prikaz samo čita
    njeno stanje i crta ga u 3D. HUD, traka tornjeva i panel su DOM preko scene. Modeli su
    preneseni iz mockupa (`scripts/cuvari-carsije/mockup-3d-scene.js`).
    - `view/grad.ts` grad iz mape: zgrade, ulice, rijeka, mostovi, put, znamenitosti, drveće i
      fenjeri, spojeni u nekoliko velikih mreža (malo poziva crtanja).
    - `view/likovi.ts` protivnici i vozila, `view/tornjevi.ts` tornjevi (svaka nadogradnja
      dodaje predmet na model; model se pravi po ključu vrsta:A:B), `view/spoji.ts` spajanje mreža i crtanje svih protivnika iste vrste
      jednim pozivom (noge i ruke se pomjeraju po instanci).
    - `view/fx.ts` projektili po obliku (ćevap, somun, žar, pite, papuča, voda, mlaz, golub,
      pismo, paket), krug pogotka, plamen, sposobnosti koje traju, dim, „puf“, KM.
    - `view/scena.ts` kamera, svjetlo dan → sumrak → noć po talasima, kvalitet prikaza.
    - `view/partija.ts` ekran igre i kontrole, `view/App.ts` izbor mape i težine,
      `view/prirucnik.ts` priručnik (tornjevi, protivnici, pravila; tekstovi u `view/tekst.ts`).
  - `net/` napredak i rang-lista (kao Block Escape).
- **Paket `three`** je u projektu (zajednička promjena 0.33.3). Igra ga učitava dinamičkim
  `import()` tek kad se otvori (lazy chunk), pa launcher ne postaje sporiji.
- `scripts/build_cuvari_carsije_mape.mjs` (OSM → mape) i `scripts/data/cuvari-carsije/`
  (`mape.json` sa zadanim tačkama i sačuvani OSM podaci `<id>-osm.json`). `--preuzmi [id]`
  ponovo preuzme OSM podatke, `--pregled <html>` napravi 3D pregled mapa (modeli iz mockupa,
  `scripts/cuvari-carsije/pregled-mapa*.{mjs,js}`).
- **Pravila i prvi brojevi iz koraka 3** (štimaju se u koraku 6):
  - Protivnik se pojavi 15 m prije vidljivog dijela puta i oduzme živote 15 m poslije njega.
    Na mapi s dva ulaza protivnici idu naizmjenično. Služba Patrole se bira iz seed-a.
  - Oklop Pauka umanjuje svaki pogodak, bilo koje vrste. „Kad stane“ (Pauk, kolona) znači
    kad padne. Pratnja kolone je poseban protivnik **Džip** (120 zdravlja, 40 KM, 20 života).
  - Početni novac 650 KM na svim težinama; Suvenirnica bez nadogradnje 80 KM po talasu.
  - Bossovi: Komandir u 20., 30. (u punoj opremi) i 45. talasu (dvojica), Ministrova kolona u
    40. i 50. (u punoj opremi). Prvih 10 talasa je napisano rukom, ostali se slažu po pravilima
    (`data/talasi.ts`). Slobodna igra ponavlja talase 41–50, svaki put +12 % zdravlja.
  - Tornjevi bez nadogradnji: Ćevabdžija domet 27 m, 1 šteta / 0,95 s; Nana 16 m, 3 / 1,2 s,
    izbliza; Golubar 33 m, 2 mete po 1 / 1 s; Sebilj 31 m, 2 vode / 0,8 s. Osnovni tornjevi ne
    vide SIPU i jedva probijaju Paukov oklop, pa bez nadogradnji (korak 5) igra pada oko
    15.–19. talasa.
- **Prikaz i kontrole iz koraka 4:**
  - Meni je za sada samo spisak mapa (sve otključane) i tri težine. Karta Sarajeva, medalje i
    katanci dolaze u koraku 7.
  - Toranj se postavlja dodirom (izaberi pa dodirni mjesto) ili prevlačenjem iz trake. Dok se
    bira mjesto, zelena polja na mapi pokazuju gdje toranj može stati, a dodir pored njih
    toranj „primakne“ na najbliže slobodno mjesto (do 4 m).
  - Panel tornja: izbor mete, broj oborenih i „Prodaj“ (70 %). Krug pokazuje domet.
  - Pauza: „Nastavi“, grafika visoka/niska, „Izbor mape“, izlaz. Igra se sama pauzira kad se
    aplikacija skloni. Na sporom uređaju sama prelazi na nisku grafiku (bez sjenki).
  - Na tastaturi: Esc (odustani / zatvori / pauza) i razmak („Pusti ih!“).
- **Pravila i prvi brojevi iz koraka 5** (cijene i brojke su u `data/nadogradnje.ts` i
  štimaju se u koraku 6):
  - Statistika: koraci se primjenjuju redom A1…A4 pa B1…B4; kasniji korak prepisuje isto
    polje, a kombinacije grana koje mijenjaju isti udar (npr. vatra + luk) su napisane posebno.
  - Nadogradnja se kupuje bilo kad u partiji i ulazi u prodaju (70 %). Prodaja Suvenirnice
    isplati i kasu.
  - Bossovi se ne mogu omamiti, vratiti ni odgurnuti; led ih samo uspori 50 %. Poslije
    odmrzavanja protivnik je 1 s otporan na led. Vatra (gori) ide kroz oklop.
  - Nana: pite su drugi napad uz oklagiju, idu redom burek → sirnica → krompiruša. „Ko je ovo
    napravio?!“ i „Vrati se!“ djeluju na svakog protivnika samo jednom, leteće ne pomjeraju.
  - Golubar: „Golubije oko“ otkriva SIPU svim tornjevima u dometu Golubara; ubrzanje tornjeva
    se ne sabira (vrijedi najveće).
  - Suvenirnica: zarada po koraku je ukupna (140 / 230 / 380 / 780 KM), ne dodaje se na
    prethodnu. A3 je do 2026-12-30 bacao sitniš po mapi, a sada je Turistička tura: 25 KM za
    svaku drugu vrstu majstora do 30 m od Suvenirnice, najviše četiri vrste. Kasa raste po talasu i ne može preko svog maksimuma.
    Kad kasu imaju bar dvije Suvenirnice, jedno dugme (na mapi i u panelu) prazni sve.
  - Papuča (Nana A2), kao i vatra, prekida Dežurnom obnavljanje na 3 s (§5).
  - **Sposobnosti:** nova je odmah spremna. Pune se samo dok traje talas (Pazarni dan
    se puni 5 talasa) i rade samo dok ima protivnika (Pazarni dan uvijek). Ako ih ima više
    tornjeva, jedno dugme koristi prvi spreman (na dugmetu piše npr. „1/2“). Tipke 1–7.
    - Kiša ćevapa (45 s): 3 s, 2 štete svakih 0,25 s svima u dometu Ćevabdžije.
    - Nana se naljutila (40 s): 3 s vrtlog, 2 štete svakih 0,2 s u 18 m, bossovima 5 puta više.
    - Sofra (50 s): sofra na najbližem mjestu puta 12 s; obični protivnici stanu jesti 3 s,
      svaki samo jednom.
    - Sarajevska zima (60 s): svi zaleđeni 3 s, bossovi usporeni 50 %.
    - Miljacka nadošla (60 s): obični protivnici na zemlji vraćeni 5 s hoda unazad.
    - Jato s Vijećnice (45 s): golubovi svih Golubara na najjačeg protivnika, ukupno
      120 štete + 40 za svakog sljedećeg Golubara.
    - Pazarni dan (5 talasa): odmah 1500 KM.
  - Dugmad sposobnosti stoje gore desno na mapi; spremna svijetle, a punjenje se vidi kao traka.
- **Balans:** skripta-bot igra svaku mapu jednostavnim strategijama. Test pada ako mapa na
  Lakom nije pobjediva ili je Teško prelako.
  - Bot (`logic/bot.ts`) gradi po redoslijedu iz strategije, tornjeve stavlja na mjesto koje
    pokriva najviše puta, kupuje između talasa i svake 3 s u talasu, a kasu
    prazni tek kad mu zatreba. Dugmad koristi kad je tu boss ili gužva.
  - Strategije: **Početnik** (samo osnovni Ćevabdžije), **Mješavina** (prosječan igrač: miješa
    tornjeve i nadograđuje) i **Jaka** (rana Suvenirnica, pa jaki tornjevi).
  - Test (`logic/balans.test.ts`): Mješavina pobijedi Lako na svakoj mapi; na Teškom Početnik
    izgubi, a Mješavina ne pobijedi s više od pola fildžana. Izvještaj za sve strategije i
    težine: `BALANS=1 npx vitest run balans.izvjestaj` (`PROT="komandir.hp=150"` proba brojke
    bez mijenjanja podataka, `TRAG=1` ispisuje svaki talas).
  - Promjene iz koraka 6 (prvi prijedlog → sada): Pauk oklop 2 → 1 i zdravlje 30 → 20;
    Komandir zdravlje 500 → 160 i brzina 4 → 3; Ministrova kolona zdravlje 2000 → 900;
    Helikopter brzina 9 → 7. **Bossovi uvijek idu dužim putem** (Ferhadija), da ih igrač stigne
    gađati.
  - Stanje (Mješavina / Jaka): Lako pobijede obje na sve tri mape; Srednje obje na sve tri;
    Teško Mješavina izgubi na Ferhadiji i Obali, a na Baščaršiji jedva pobijedi (4 fildžana),
    Jaka pobijedi Baščaršiju i Obalu, a na Ferhadiji izgubi kod 30. talasa.
- **Baza:** red u `games`, tabela napretka i RPC za sinhronizaciju i rang-listu. Migracija
  dobija sljedeći slobodan broj (sada bi bila `0038`; provjeriti u trenutku pravljenja i pitati prije primjene).
- Performanse: do ~200 protivnika i projektila na ekranu, mreža za brzo traženje meta. Isti
  protivnici se crtaju zajedno (instancing), grad je nekoliko spojenih mreža. Cilj je 60 fps na
  srednjem telefonu. **Kvalitet se sam prilagodi:** ako je sporo, gase se sjenke i smanji
  rezolucija, a u postavkama postoji „Grafika: visoka / niska“ (detalji u nastavku).

### Kvalitet grafike (dodato 2026-12-18)

- **Gdje se bira:** dugme „Grafika: Visoka / Niska“ u meniju igre (ispod Priručnika, s kratkim
  opisom) i u pauzi. Izbor je jedan za cijeli uređaj (`cuvari-carsije.grafika` u localStorageu, uz
  try/catch; ako zapis ne uspije, vrijedi dok je igra otvorena).
- **Niska grafika:** bez sjenki, platno s jednim pikselom po CSS pikselu (`pixelRatio` 1), bez
  pravih svjetala fenjera (fenjeri i prozori i dalje svijetle), manje kuglica dima i plamena (3
  umjesto 5 i 6), najviše 20 oblačića dima i 8 natpisa „+KM“ odjednom (inače 50 i 30). Kad je
  niska izabrana prije partije, platno je i bez antialiasa (on se bira samo pri pravljenju platna).
- **Automatski:** dok igrač nije birao, igra počne s visokom i pređe na nisku ako je prosjek 180
  kadrova sporiji od 30 fps. To se zapamti kao „Niska“, pa sljedeća partija odmah počne brže.
  Kad igrač sam izabere, igra više ne mijenja kvalitet sama.
- **Mjerenje** (Playwright, Chromium bez grafičke kartice (SwiftShader), 360×740 uz gustinu 2,
  Baščaršija s 10 tornjeva i 40–50 protivnika, 6 s; prosječno vrijeme kadra):

  | | prije | poslije |
  |---|---|---|
  | visoka | 396 ms (2,5 fps) | 394 ms (2,5 fps) |
  | niska, uključena u pauzi | 142 ms (7,0 fps) | 121 ms (8,2 fps) |
  | niska, izabrana prije partije | — | 97 ms (10,3 fps) |

  Softversko crtanje je mnogo sporije od telefona, pa su važni samo odnosi: niska grafika je oko
  4 puta brža od visoke, a nova niska oko trećine brža od stare. Na pravom slabijem telefonu
  mjerenje još nije urađeno.

| Pitanje | Prijedlog |
|---|---|
| Gdje je izbor | **meni igre i pauza**, jedan za cijeli uređaj |
| Šta niska gasi | **sjenke, oštrinu ×2, prava svjetla fenjera, dio dima i natpisa**; modeli i animacije ostaju |
| Automatsko spuštanje | **ostaje**, i pamti se kao „Niska“ dok igrač ne izabere sam |

## 13. Koraci izrade

Svaki korak je posebna grana `igra/cuvari-carsije-<korak>`:

1. ~~Mockup ekrana igre~~: urađeno (`mockups/cuvari-carsije-smjerovi.html` za okvir,
   `mockups/cuvari-carsije-3d.html` za 3D grad, likove i tornjeve).
2. ~~Skripta za mape i prve 3 mape~~: urađeno (§7; `maps/maps.test.ts`, pregled
   `mockups/cuvari-carsije-mape.html`).
3. ~~Jezgro simulacije s testovima~~: urađeno (§12; `logic/igra.test.ts`).
4. ~~Prikaz i kontrole~~: urađeno (§12; igra se vidi samo na razvojnom serveru).
5. ~~Nadogradnje (pravilo 4/2) i dugmad sposobnosti za 5 tornjeva prve verzije~~: urađeno
   (§12; `logic/nadogradnje.test.ts`).
6. ~~Svi protivnici, talasi i bot za balans~~: urađeno (§12; `logic/balans.test.ts`).
7. ~~Težine, medalje, otključavanje, čuvanje partije~~: urađeno (§8; `logic/napredak.test.ts`).
8. ~~Napredak na nalogu i rang-lista (migracija), zvuk, uvod, `CODEBASE.md`, registracija u
   launcheru~~: urađeno (§9, §11; migracija 0040 primijenjena 2026-12-11).

Poslije prve verzije: mape 4–10 i tornjevi Kazandžija, Harmonikaš, Tramvaj, Kafedžija. Kako i kojim
redom: [`plan-cuvari-carsije-prosirenje.md`](plan-cuvari-carsije-prosirenje.md).

## 14. Odluke

Potvrđeno 2026-12-10:

1. **Tema:** humor iz gradskog života; protivnici su policija (KS, FUP, RS, Brčko, Granična,
   SIPA, saobraćajna), parking služba, pauk i ministrova kolona.
2. **Stvarni nazivi**, protivnici „padnu“ kao u običnom tower defenseu (puf, dim, KM).
3. **Izgled policije:** što vjernije (oznake, oprema), u crtanom stilu.
4. **Naziv:** „Čuvari čaršije“, slug `cuvari-carsije`.
5. **Izgled:** 3D mini-grad nacrtan u kodu (three.js), okvir iz smjera A „Sumrak na čaršiji“,
   svjetlo od dana do noći kroz talase, traka tornjeva uvijek vidljiva (§11). Svaka policija
   nosi oznake svoje službe (§2); boje su od 2026-12-29 po vrsti protivnika.
6. **Novac:** od protivnika, plus bonus na kraju talasa, plus toranj za zaradu (Suvenirnica).
7. **Model protivnika:** zdravlje, krupni ispuštaju manje.
8. **4. korak:** dugme koje igrač pritisne.
9. **Otključavanje:** toranj po mapi, nadogradnje odmah dostupne.
10. **Prva verzija:** 3 mape i 5 tornjeva (Ćevabdžija, Nana, Golubar, Sebilj, Suvenirnica).
11. **Kamera:** ugao je stalan i cijela mapa stane na ekran (kao BTD6); od 2026-12-27 može se zumirati do 3×. Zato su mape zbijene (§7).
12. **Gdje stoje tornjevi:** samo na slobodnom tlu, ne na krovovima (§7, korak 6).
13. **Nadogradnje na modelu:** svaka od 8 nadogradnji se vidi na tornju (npr. ćevabdžija dobije
    veći roštilj, pa mangal), kao u BTD6.
14. **Pravilo iz §2:** bez rata i opsade, niko ne puca, spomen-mjesta nisu bojište.
15. **Rang-lista po medaljama** (§9).
16. **Ostalo kako piše:** prodaja 70 %, brzine ×1/×2, jedan „Probaj ponovo“ od sačuvanog
    talasa, talasi i životi iz §8. Brojke se još mogu štimati botom za balans (§12).
17. **Ferhadija ostaje mapa 2** (odluka 2026-12-10), iako su spomen-obilježje na Markalama i
    sarajevska ruža blizu puta. Izuzetak je samo za ovu mapu (§2).

Otvorene su samo odluke za potvrdu o kvalitetu grafike (§12, „Kvalitet grafike“, 2026-12-18).
Nove stvari koje traže odluku pitaju se prije izrade.

## 15. Nije u prvoj verziji

Mape 4–10 i gradovi izvan Sarajeva, tornjevi 3, 6, 7 i 8, toranj na vodi (čamdžija na
Miljacki), dnevni izazovi i posebne misije, „heroji“, igra u dvoje, pomoćni predmeti za
jednokratnu upotrebu.
