# Plan: Čuvari čaršije, ljepši izgled

Bolje teksture, svjetlo, animacije i efekti, uz istu igru. Pravila, brojke, mape i sačuvane partije se
ne mijenjaju: sve je u `view/` i `cuvari-carsije.css`, a `logic/`, `data/` i `maps/` ostaju kakvi jesu.

**Status (2026-12-27):** napravljeno, zajedno s dodatnim zahtjevima vlasnika iz §9: trake zdravlja, zum i
uočljiviji tornjevi. Iz §5 nisu urađene tri sitnice (navedene na kraju tog dijela). Čeka se proba na
pravom telefonu.

Lijevo je igra prije (1.0.0), desno sada. Ista mapa i isto doba dana:

![Dan: prije i sada](../mockups/cuvari-carsije-izgled-dan.jpg)
![Noć: prije i sada](../mockups/cuvari-carsije-izgled-noc.jpg)

Slike i mjerenje pravi `scripts/cuvari-carsije/slikaj.cjs` (uputa je na vrhu skripte).

## 1. Šta nije valjalo

Pregledano na 390 × 844: Baščaršija po danu i noću, Ferhadija u sumrak, Obala po danu.

| Gdje | Šta se vidi |
|---|---|
| **Tlo** | Jedna siva ploča s kockicama; kuće i drveće stoje na njoj kao na stolu |
| **Rub mape** | Iza posljednjih kuća je prazna ravnica |
| **Krovovi** | Crijep je nacrtan na 20 cm, pa se s visine kamere stopi u ravnu boju |
| **Miljacka** | Jednobojna traka koja se ne miče |
| **Noć** | Krovovi su crni, a policija je tamna mrlja na tamnom putu. Svijetli samo 6 fenjera |
| **Sumrak** | Sve je iste crveno-smeđe boje |
| **Kupole džamija** | Upale u krov, pa vire sa strane |
| **Hod** | Noge se miču istom brzinom kod svih, pa klize kad je protivnik brz ili usporen |
| **Vozila i dron** | Točkovi i elise drona stoje |
| **Pogodak i pad** | Pogođeni ne reaguje; oboreni nestane u pet sivih kugli |
| **Majstori** | Ruke su im nepokretne; Nana pri udarcu samo poskoči |
| **Natpisi „+KM“** | U gužvi se slažu jedan preko drugog |
| **Sposobnosti** | Četiri velika dugmeta pokrivaju ugao mape i kraj trake bossa |
| **Dugmad** | Greška u CSS-u: `.cc button { font: inherit }` pregazi font za „Igraj“, „Priručnik“, sposobnosti, kupovinu i prodaju. „Igraj“ je zato tanak i sitan (400/16 px umjesto 800/18 px), a natpisi sposobnosti preveliki (16 umjesto 12,5 px) |

## 2. Prvo napraviti mjesta

Izmjereno na 18. talasu s 10 nadograđenih tornjeva i 41–47 protivnika:

| | Poziva crtanja | Trouglova |
|---|---:|---:|
| **Ukupno po kadru** | **oko 1.220–1.240** | **1,7–1,85 miliona** |
| Protivnici | 430–500 | 0,83–1,06 mil. |
| Tornjevi | 640 | 0,48 mil. |
| Grad | 80–140 | 0,12–0,15 mil. |
| Projektili i efekti | 10–20 | 0,20–0,28 mil. |

To je mnogo za telefon, a ne vidi se. Jedna patrola ima 21.000 trouglova, a na ekranu je visoka
tridesetak piksela. Golubar (4/2) ima 88 mreža, a 72 su golubovi u letu. Otprilike polovina svega je drugi
prolaz za sjenke.

- **Likovi:** manje podjela na kuglama i valjcima. U probi patrola ima 4.900 trouglova i u igri
  izgleda isto. Puni model ostaje za sličice i Priručnik.
- **Materijali:** sjaj i metal idu u tjemena, a natpisi i amblemi u jednu zajedničku sliku. Patrola tako
  padne s 38 mreža na 14 bez zajedničke slike, a s njom na manje.
- **Golubovi:** svi golubovi na mapi u jednoj `InstancedMesh`, a krila maše shader. Isti lakši golub služi i
  kao projektil (sada 1.900–2.500 trouglova po komadu).
- **Sjenke:** protivnici bacaju sjenku pojednostavljenog tijela.
- **`PCFSoftShadowMap`** je izbačen iz naše verzije three.js-a (r187) i samo ispisuje upozorenje;
  prelazimo na `PCFShadowMap`.

**Cilj za istu scenu: najviše 300 poziva i 500.000 trouglova, zajedno sa svim novim iz §3–5.**

**Izmjereno poslije izrade** (8 nadograđenih tornjeva, Visoka grafika):

| Scena | Protivnika | Poziva | Trouglova |
|---|---:|---:|---:|
| Baščaršija, dan, 12. talas | 23 | 94 | 357.000 |
| Baščaršija, noć, 30. talas | 26 | 102 | 349.000 |
| Ferhadija, sumrak, 18. talas | 54 | 107 | 459.000 |
| Ista scena na Niskoj grafici | 54 | 74 | 312.000 |

## 3. Svjetlo i teksture

Ostaje pravilo da je sve nacrtano u kodu: nema slika ni modela sa strane, pa igra i dalje radi bez interneta.

- **Naslikano tlo.** Jedna slika po mapi (2048 px, oko 7 px po metru) nacrtana iz podataka mape: kamen
  oko kuća i ulica, trava u dvorištima, zemlja oko stabala, tamniji rub uz zidove i put. Zamjenjuje i
  do 128 posebnih mreža ulica.
- **Mapa svjetla.** Druga slika (1024 px) pamti gdje pada svjetlo svih fenjera i prozora. Čitaju je
  svi materijali, pa noću svijetli svaki fenjer, zidovi iznad dućana, lica policije i odsjaj u
  Miljacki. Zamjenjuje 6 pravih svjetala koja se sada računaju za svaki piksel.
- **Doba dana:** toplo sunce i plavkaste sjenke po danu, ljubičasto-zlatni sumrak, plava mjesečina
  noću. Tonovi prelaze s ACES na Neutral, koji crvenu ne pregori.
- **Svijetla ivica** na likovima i tornjevima, da se odvoje od puta i noću.
- **Krovovi:** krupniji crijep (oko 60 × 90 cm) s reljefom i razlikom od crijepa do crijepa, sljeme, poneka zakrpa.
- **Zidovi:** tamnija osnova, nekoliko vrsta prozora, pokoji mušebak i cvijeće; dućani s robom i
  različitim svjetlom noću.
- **Miljacka:** talasi, tok, pjena uz obalu, odsjaj neba i fenjera.
- **Drveće:** krošnje od listova umjesto kugli, u više nijansi, i njišu se na vjetru.
- **Rub mape:** padina s drvećem i mahalom koja blijedi u izmaglicu.
- **Kupole** se dižu na tambur iznad krova.
- **Sjaj** oko fenjera, žara i rotacija su prozirne sličice, bez obrade cijelog ekrana (*bloom*): ona
  je na telefonu skupa i traži drugačije glačanje ivica.

Naslikano tlo i mapa svjetla su obične slike, pa ih dobija i **Niska** grafika.

## 4. Šta je proba pokazala

- Smjer radi na dvije mape i u sva tri doba dana.
- Uz lakše likove, scena s 8 tornjeva i 34 protivnika ima oko 500.000–560.000 trouglova, zajedno s
  novim krošnjama. Na istoj slici noću prije je bilo 1,28 miliona.
- Broj poziva je i dalje velik (oko 900), jer spajanje iz §2 u probi nije rađeno.
- Tlo i svjetlo se crtaju za oko 50 ms na ovom računaru. Zamućenje mora ići jednom za cijeli sloj:
  dok je bilo za svaku kuću posebno, partija se nije otvorila ni za 25 s.
- `ctx.filter` nije pouzdan u Safariju, pa se zamućenje u igri radi smanjivanjem i povećavanjem slike.
- **Nije provjereno:** brzina i grijanje na pravom telefonu. Ovdje nema grafičke kartice.

Poznate greške probe: trava na nekim mjestima ide na trg, krovovi su malo prenarandžasti, na vrhu se
vidi ravan kraj tla.

## 5. Animacije i efekti

**Protivnici**
- Korak prati pređeni put, pa noge ne klize. Tijelo se blago njiše, a svaka služba ima svoj hod.
- Pogodak: kratak bljesak i trzaj. Prikaz ga prepozna po padu zdravlja, pa se logika ne dira.
- Pad: odleti šapka, lik se prevrne i nestane u oblačiću, a KM odlete u brojač.
- Zaleđeni su u ledu, zapaljeni se dime, usporeni cijede vodu (sada samo promijene boju).
- Vozila: točkovi se okreću, karoserija se ljulja, noću svijetle farovi. Dronu se vrte elise.

**Majstori i tornjevi**
- Ćevabdžija zamahne i roštilj plane; Nana zamahne oklagijom ili baci papuču; golubovi polete s
  golubarnika; Sebilj prsne vodom; Suvenirnica zablista kad stigne zarada.
- Postavljanje: toranj padne, odskoči i digne prašinu. Nadogradnja: novi dio iskoči uz zlatni bljesak.
- Između napada dišu i gledaju oko sebe.

**Efekti**
- Jedan sistem čestica s mekim sličicama (dim, iskre, kapi, perje, brašno, prašina), do dva poziva
  crtanja. Zamjenjuje kugle.
- „+KM“ natpisi koji se pojave blizu i skoro istovremeno saberu se u jedan.
- **Sposobnosti kao predstava:** Sarajevska zima zabijeli krovove i pada snijeg; Miljacka pošalje talas
  niz put; Kiša ćevapa ima sjenke i dim na tlu; Jato s Vijećnice preleti cijelu mapu; Pazarni dan
  zaspe konfete.
- **Boss:** traka se uveze, svjetlo se kratko priguši, a pri padu ekran blago zadrhti.

**Grad živi:** dim iz dimnjaka, golubovi koji se dignu kad naiđe policija, sjenke oblaka, tende i
zastavice na vjetru. Ništa od toga ne ide na put, da se protivnici jasno vide.

Kad uređaj traži manje pokreta, ekran ne drhti. Niska grafika ima manje čestica.

**Nije urađeno:** tende i zastavice se ne miču na vjetru; svjetlo se ne priguši kad dođe boss; pogođeni
protivnik samo zabljesne, bez trzaja, a KM ne odlete u brojač nego brojač poskoči.

## 6. Okvir i meni

- Popravljen font na dugmadima.
- Sposobnosti su okrugla dugmad s ikonom i prstenom punjenja, uz desni rub i ispod trake bossa. Naziv
  se vidi kratko kad se pojavi nova sposobnost, a na računaru i pod mišem.
- Sličice tornjeva iznad imena, bez preklapanja; nova rasvjeta kao u igri.
- KM i fildžani poskoče kad se promijene.
- Meni: svaka mapa ima svoju sličicu nacrtanu iz stvarnih ulica i kuća.
- Pobjeda: vatromet nad čaršijom i medalja koja se okrene. Poraz: razbijen fildžan.

## 7. Koraci

Svih pet koraka (lakša scena, svjetlo, pokret, efekti, okvir) urađeno je na jednoj grani,
`igra/cuvari-carsije-izgled`, jer je vlasnik tražio da se odmah krene s cijelom izradom.

**Provjera:** `npm test` i `npm run build`. Testovi logike i balansa moraju proći bez
izmjena, jer se pravila ne diraju. Uz to slike prije i poslije, te sačuvana partija iz stare verzije
koja se mora otvoriti.

**Rizici**

| Rizik | Šta radimo |
|---|---|
| Telefon se grije ili usporava | Probati na telefonu prije objave. Automatski prelaz na Nisku ostaje |
| Učitavanje traje duže | Slike se crtaju jednom po mapi; cilj je najviše 0,3 s više na telefonu |
| Ljepše, ali nečitljivo | Put ostaje najtamnija traka, bez ukrasa na njemu; zelena polja za tornjeve se moraju vidjeti i na travi |

## 8. Odluke

Vlasnik je 2026-12-27 rekao da se krene s izradom i nije posebno odgovarao na pitanja, pa važe prijedlozi:

| # | Pitanje | Uzeto |
|---|---|---|
| 1 | Je li izgled iz probe pravi smjer? | Da, uz ispravljene greške iz §4 |
| 2 | Koliko trave? | Samo u dvorištima i oko drveća; trgovi i sokaci su kamen |
| 3 | Smije li ekran zadrhtati kad padne boss? | Da, kratko i samo tada; nikad uz „manje pokreta“ |
| 4 | Objava po koracima ili sve odjednom? | Sve zajedno, kad vlasnik zatraži spajanje |

## 9. Dodatni zahtjevi vlasnika (2026-12-27)

**Trake zdravlja.** Iznad svakog oštećenog protivnika; jaki (16 i više zdravlja) i bossovi je imaju uvijek.
Zelena, žuta pa crvena; crtice dijele zdravlje na jednake dijelove, a bijeli dio pokaže koliko je upravo skinuto.
Boss ima zlatni obrub i veliku traku s brojem na vrhu, a protivnik u punoj opremi plavi obrub.

**Zum scene**, do 3×. Na telefonu štipanje i povlačenje, na računaru točkić i povlačenje, svuda dugmad + i −
dolje lijevo i tipke `+`, `−`, `0` i strelice. Kad se toranj vuče uz rub zumirane mape, mapa klizi za njim.
Ugao kamere se ne mijenja, a na punom pogledu cijela mapa ostaje na ekranu.

**Tornjevi više do izražaja:**
- 10–30 % veći i na uzdignutom postolju. Mjesto koje zauzimaju (6 m) i sva pravila su isti.
- Svaka vrsta ima svoju boju: prsten na tlu (zasvijetli kad toranj baci) i ista boja na kartici u traci.
- Svijetli obris po vanjskoj ivici i življe boje, a grad oko njih je malo mirniji.
- Svaka kupljena nadogradnja je zlatna kugla na postolju: prva grana lijevo, druga desno.
- Krošnja koja zaklanja toranj se smanji dok je toranj tu, a dio tornja iza kuće se vidi kroz nju kao
  šrafirana silueta u njegovoj boji.
- Nazivi sposobnosti se pokažu kratko, pa dugmad pokrivaju manje mape.

Zum na Obali u sumrak i Ferhadija po danu:

![Zum i trake zdravlja](../mockups/cuvari-carsije-izgled-zum.jpg)

## 10. Protivnici koji se razlikuju na prvi pogled (2026-12-29)

Vlasnik: „protivnici se teško razlikuju, popravi da budu više raznoliki i lakši za razaznat“. Na punom
pogledu je lik visok tridesetak piksela, a skoro svi su bili isti teget čovječuljak iste veličine.

![Prije i sada](../mockups/cuvari-carsije-protivnici.jpg)

**Pravilo za svakog protivnika, i za buduće:** svoja glavna boja, svoj obris (kapa i jedan preveliki
predmet, jer se odozgo najviše vide glava i ramena), svoja veličina i svoj hod.

| Protivnik | Boja | Po čemu se prepozna | Veličina | Hod |
|---|---|---|---:|---|
| Parking kontrolor | žuta | kocka „P“ na štapu | 0,84 | skakuće sitnim koracima |
| Patrola | plava | uvijek dvojica | 1 | običan |
| Saobraćajac | bijela | podignuta crvena tablica „STOP“ | 1,04 | maršira; kad ubrza, nagne se |
| SIPA u civilu | ljubičasta | šešir, mantil, novine; proziran dok nije otkriven | 1 | šunja se |
| Dežurni | narandžasta | pletena kapa, ogromna termosica na leđima | 1,06, debeo | gega se |
| Specijalci | crna | dvojica pod štitovima, jedan sprijeda i jedan nad glavama | 1,02 | zbijeno, sitno |
| Šef smjene | zelena | dugi šinjel, velika šapka, hrpa papira | 1,28 | stomak naprijed |
| Komandir | crvena | ogrtač i ogroman megafon | 1,8 | teški koraci |
| Dron | tirkizna | četiri obruča | | |
| Pauk, Marica, Helikopter | žuta, bijela, plava | kran s crvenim autom; kombi; crveno-bijela elisa | vozila +27 % | |
| Kolona, Džip | crna sa zlatom, siva | duga limuzina sa zastavama; četvrtast, s krovnim svjetlima | | |

- **Puna oprema** je sada čelični oklop s plavim svjetlom (ranije samo plavi rub trake zdravlja).
- **Tamni obris** oko policije; tornjevi zadržavaju svijetli, pa se odmah vidi ko je čiji.
- **Najava novog protivnika** ima sličicu i okvir u njegovoj boji. Opisi u Priručniku govore kako izgleda.
- Noću su likovi i tornjevi malo svjetliji.
- **Uniforme više nisu u tačnim bojama** (osnovni plan §2): svih pet službi u Patroli nosi istu, svjetliju
  plavu, a razlikuju se kapom, trakom, amblemom i natpisom. Ostali su u bojama iz tabele.

Boje provjerava `likovi.test.ts` (svake dvije moraju biti dovoljno daleko), a izgled
`scripts/cuvari-carsije/postroj.cjs`. Trouglova je ostalo skoro isto: Ferhadija, 18. talas, 54 protivnika:
464.000 (bilo 456.000), 116 poziva crtanja. Pravila i brojke igre nisu mijenjani.

## 11. Nije u ovom planu

Nove mape, tornjevi i protivnici, promjena balansa, okretanje kamere, kiša i godišnja doba kao stalno
vrijeme na mapi, novi zvukovi.
