# Plan: Čuvari čaršije, ljepši izgled

Bolje teksture, svjetlo, animacije i efekti, uz istu igru. Pravila, brojke, mape i sačuvane partije se
ne mijenjaju: sve je u `view/` i `cuvari-carsije.css`, a `logic/`, `data/` i `maps/` ostaju kakvi jesu.

**Status (2026-12-27):** plan i proba izgleda su gotovi, izrada nije počela. Čekaju se odluke iz §8.

Lijevo je igra sada (1.0.0), desno proba. Ista mapa, isti talas i tornjevi, isti ugao:

![Dan: sada i proba](../mockups/cuvari-carsije-izgled-dan.jpg)
![Noć: sada i proba](../mockups/cuvari-carsije-izgled-noc.jpg)

Proba pokriva samo tlo, svjetlo, krovove, vodu, drveće i lakše likove (§4). Animacije, efekti i okvir u
njoj nisu dirani. Kod je u `scripts/cuvari-carsije/proba-izgleda.patch` (`git apply`); služi kao
polazište i nije za spajanje.

## 1. Šta sada ne valja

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

Kad uređaj traži manje pokreta, nema drhtanja, prigušivanja ni konfeta. Niska grafika ima manje čestica.

## 6. Okvir i meni

- Popravljen font na dugmadima.
- Sposobnosti su okrugla dugmad s ikonom i prstenom punjenja, uz desni rub i ispod trake bossa. Naziv
  se vidi kad se nova sposobnost prvi put pojavi i na dug dodir.
- Sličice tornjeva iznad imena, bez preklapanja; nova rasvjeta kao u igri.
- KM i fildžani poskoče kad se promijene.
- Meni: svaka mapa ima svoju sličicu nacrtanu iz stvarnih ulica i kuća.
- Pobjeda: vatromet nad čaršijom i medalja koja se okrene. Poraz: razbijen fildžan.

## 7. Koraci

Svaki korak je svoja grana, svoja verzija i može se objaviti sam.

| # | Grana | Sadržaj | Gotovo kad |
|---|---|---|---|
| 1 | `igra/cuvari-carsije-laksa-scena` | §2, font dugmadi i skripta koja slika sve mape u tri doba dana i ispiše pozive i trouglove | slika izgleda isto; ≤ 300 poziva i ≤ 450.000 trouglova |
| 2 | `igra/cuvari-carsije-svjetlo` | §3 | sve tri mape kao u probi ili bolje, bez njenih grešaka; proba na telefonu |
| 3 | `igra/cuvari-carsije-pokret` | §5, protivnici i tornjevi | svaka vrsta protivnika i svaki toranj pregledan izbliza |
| 4 | `igra/cuvari-carsije-efekti` | §5, čestice, sposobnosti, boss, grad | svih 7 sposobnosti snimljeno; i dalje ≤ 300 poziva i ≤ 500.000 trouglova |
| 5 | `igra/cuvari-carsije-okvir` | §6 | provjereno na 360 i 430 px širine i na računaru |

Korak 1 je prvi jer pravi mjesto za ostale. Najveća razlika se vidi poslije koraka 2.

**Provjera u svakom koraku:** `npm test` i `npm run build`. Testovi logike i balansa moraju proći bez
izmjena, jer se pravila ne diraju. Uz to slike prije i poslije, te sačuvana partija iz stare verzije
koja se mora otvoriti.

**Rizici**

| Rizik | Šta radimo |
|---|---|
| Telefon se grije ili usporava | Mjeri se na telefonu poslije koraka 2, prije nego što se dodaje pokret. Automatski prelaz na Nisku ostaje |
| Učitavanje traje duže | Slike se crtaju jednom po mapi; cilj je najviše 0,3 s više na telefonu |
| Ljepše, ali nečitljivo | Put ostaje najtamnija traka, bez ukrasa na njemu; zelena polja za tornjeve se moraju vidjeti i na travi |

## 8. Odluke koje čekaju vlasnika

| # | Pitanje | Prijedlog |
|---|---|---|
| 1 | Je li izgled iz probe pravi smjer? | **Da**, uz ispravljene greške iz §4 |
| 2 | Koliko trave? Prava Baščaršija je uglavnom kamen | **Trava samo u dvorištima i oko drveća**, trgovi i sokaci ostaju kamen |
| 3 | Smije li ekran blago zadrhtati kad padne boss? Do sada je kamera potpuno nepomična | **Da**, kratko i samo tada |
| 4 | Objava po koracima ili sve odjednom? | **Koraci 1 i 2 zajedno**, pa ostali redom |

## 9. Nije u ovom planu

Nove mape, tornjevi i protivnici, promjena balansa, okretanje i zumiranje kamere, kiša i godišnja doba
kao stalno vrijeme na mapi, novi zvukovi.
