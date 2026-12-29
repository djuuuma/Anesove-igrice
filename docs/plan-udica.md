# Plan: nova igra „Udica“ (`udica`)

Mirno pecanje na našim vodama. Zabaciš, gledaš plovak, i kad potone, imaš sekundu. Svaka riba ide u album pa nazad u
vodu. U igri je isto doba dana kao napolju, pa je jezero u zoru drugačije nego uveče.

![Udica: čekanje na plovak, borba s ribom i kartica ulova](../mockups/udica.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta): [`mockups/udica.html`](../mockups/udica.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje sa ostala četiri prijedloga i
zajednički način mjerenja: [`plan-nove-igre.md`](plan-nove-igre.md).

## 1. Ideja i šta je naše

- Jedina igra u aplikaciji koja **smiruje**: nema kraja partije, isteka vremena ni protivnika. Otvoriš je na dvije minute.
- Razlog da se vratiš nije kazna nego radoznalost: neke ribe uzimaju samo u zoru, neke samo u određenom dijelu godine.
- Vode i ribe su naše, s narodnim i latinskim imenom. Usput se nešto i nauči: najmanja mjera i lovostaj.
- **Svaka riba se pušta.** Dugme na kartici je „Pusti je nazad“, i drugog nema.
- Nema novca, prodaje ribe, kupovine štapova ni energije koja se čeka.

## 2. Pravila

1. **Zabaci:** držiš prst, snaga raste i pada; pustiš. Dalje je dublje, a tamo su druge ribe.
2. **Čekaj:** plovak miruje 2,5–7,5 s, zatim se 1–3 puta trzne. To riba proba mamac. Ko tada povuče, otjera je.
3. **Potone:** imaš 1 s da dodirneš ekran.
4. **Borba:** držiš = motaš i najlon se zateže; pustiš = popusti, a riba ode malo dalje. Kazaljka treba ostati u
   zelenom:

| Zona | Zategnutost | Šta se dešava |
|---|---|---|
| Siva | 0–24 % | labavo; poslije 2 s u ovoj zoni riba se otkači (u prijedlogu još ne) |
| Zelena | 24–78 % | motaš oko 2 m u sekundi |
| Crvena | 78–100 % | preko 100 % najlon pukne |

5. **Kartica:** riba, dužina, najveća do sada, najmanja mjera i lovostaj.

Jedan ulov traje 20–40 sekundi. Svaka vrsta se bori drugačije: pastrmka kratko i naglo, som sporo i teško, jegulja
stalno mijenja smjer. To su tri broja po vrsti (snaga, ritam, izdržljivost), bez posebnog koda.

## 3. Sadržaj: šest voda i 24 vrste

Prijedlog ima jednu vodu i jednu ribu. Spisak ispod je **nacrt iz opšteg znanja**; prije izrade ga treba potvrditi s
nekim ko peca i sa zvaničnim popisom.

| Voda | Glavne vrste | Otvara se |
|---|---|---|
| **Plivsko jezero** | potočna pastrmka, dužičasta pastrmka, klen | odmah |
| **Una** | lipljen, skobalj, peš | 2 vrste |
| **Drina** | mladica, mrena, manjić | 4 vrste |
| **Hutovo blato** | jegulja, linjak, crvenperka, šaran | 6 vrsta |
| **Neretva** | glavatica, mekousna, strugač | 9 vrsta |
| **Sava** | som, smuđ, štuka, bolen, deverika, bodorka, grgeč, babuška | 11 vrsta |

- U tabeli je svaka vrsta kod vode gdje je najčešća. Klen, skobalj, štuka i bodorka uzimaju na više voda.
- Otključavanje traži manje vrsta nego što ih do tada ima, da te lovostaj ne zaustavi.
- **Doba dana** dolazi sa sata u Sarajevu: zora, dan, sumrak, noć, prema stvarnom izlasku i zalasku sunca za taj
  datum. Jednom dnevno smiješ sam izabrati doba, da onaj ko igra samo uveče ne ostane bez zore.
- **Godišnja doba** mijenjaju boje obale i maglu, a zimi na krovovima mlinčića leži snijeg.
- **Lovostaj:** vrsta u lovostaju ne uzima. U albumu piše kad se vraća („od 1. marta“).
- **Pravilo za sadržaj, u testu:** na svakoj vodi, u svako doba dana i svaki mjesec uzimaju bar tri vrste.

Podaci o mjerama i lovostaju su iz
[pravilnika Federacije BiH](https://faolex.fao.org/docs/pdf/bih145964.pdf) (Sl. novine FBiH 63/05): potočna
pastrmka 25 cm, 1. 10.–28. 2.; mladica 70 cm, 1. 1.–31. 5.; mekousna 30 cm; glavatica 60 cm. Za lipljena se izvori ne
slažu, a u Republici Srpskoj važe drugi propisi. **Prije izdavanja sve provjeriti u važećem pravilniku,** a na kartici
će pisati da je podatak informativan.

## 4. Bodovi i rang-lista

- Svaka vrsta nosi najviše 100 × rijetkost (1–5) bodova, srazmjerno dužini tvoje najveće: potočna pastrmka od 34 cm, uz
  najveću moguću 60 cm i rijetkost 2, vrijedi 113.
- Broji se **samo najveća od svake vrste**, pa uporno lovljenje iste ribe ne donosi ništa. Rang-lista: broj vrsta u
  albumu, pa zbir bodova.
- Vlastita rang-lista (`CustomLeaderboard`), jer partije nemaju kraj. Red izgleda „17 vrsta“.
- Dužinu određuje igra, a server odbija dužinu veću od najveće za tu vrstu i više od 40 ulova u 10 minuta.

## 5. Ekrani

1. **Voda** je početni ekran: odmah možeš zabaciti. Gore lijevo voda i doba dana, gore desno album.
2. **Borba:** luk sa zategnutošću i metri do obale. Ništa drugo.
3. **Kartica ulova.**
4. **Album:** 24 polja; neulovljena riba je obris s nagovještajem („Una, u sumrak“).
5. **Izbor vode:** šest traka, svaka je isječak te obale. Zaključana kaže koliko vrsta fali.

## 6. Izgled

- **Stil:** mirna ilustracija u slojevima magle. U zoru nebo `#8CC3C6` prema `#F3E8BD`, brda `#A5CBBD`, `#3D7A78` i
  `#1F4F52`, voda do `#0A3E46`, plovak `#D93A2B`, kartica `#D3E8DD`.
- **Slova:** Alegreya (kao u starom ključu za ribe), podskup 65,3 KB. To je previše: s dvije debljine i kurzivom samo
  za latinska imena cilj je ≤ 38 KB.
- **Ribe** su nacrtane kodom: obris od desetak tačaka, peraja, šara (tačke, pruge, krljušt) i prelaz boja. Jedna vrsta
  je oko 1 KB podataka, bez slika.
- **Šta se pomjera:** odraz u vodi, magla, krugovi, štap i najlon.
- **Smanjeno kretanje:** odraz i magla stoje.

## 7. Brzina i grijanje

Igra se drži otvorenom dugo i mirno, pa čekanje mora biti skoro besplatno.

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 30 KB s 24 ribe | 9,1 KB cijeli fajl, jedna riba |
| Skripta po kadru, borba | ≤ 6 ms (95 %) | 3,1 ms sredina, 4,9 ms 95 % |
| Kadrova dok se čeka | 20/s | 18/s |
| Kadrova na kartici i u albumu | 0 | 0 na kartici |
| Spremno za igru | ≤ 600 ms | 495 ms |
| Platna u memoriji | ≤ 14 MB | 4,9 MB na ekranu + slojevi |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Vrijeme grafičkog čipa i grijanje pravog telefona **nisu
mjereni**.

Kako se to postiže:

- Obala se nacrta jednom. **Odraz je ista slika** okrenuta naopako i izrezana u 64 trake koje se lagano pomjeraju: 64
  kopiranja umjesto računanja vode.
- Boja dubine i magla su gotove slike. Bez zamućenja u toku igre.
- Dok se čeka, obala se ne crta ponovo: osvježava se samo voda ispod nje.
- Album crta ribe u male slike jednu po jednu, po jednu u kadru, i pamti ih.
- Druga voda se sprema tek kad je izabereš, a prethodna se briše iz memorije.

## 8. Zvuk i vibracija

Web Audio, bez fajlova: tiha voda, vjetar, ptica u zoru, cvrčci uveče. Trzaj plovka je mekan „pluk“, namotavanje niz
tihih klikova čija brzina prati prst. Vibracija ima posebnu ulogu: 6 ms kad riba proba, 25 ms kad plovak potone, pa se
može pecati i bez gledanja. (Safari na iPhoneu ne podržava vibraciju; tamo ostaje zvuk.)

## 9. Baza i značke

Migracija (sljedeći slobodan broj): red `udica`, tabela `udica_vrste(id, najveca_cm, rijetkost)`,
`udica_album(user_id, vrsta, cm, ulova, prvi_put)`, RPC za sinhronizaciju po uzoru na `sudoku_sync` i RPC rang-liste
koji preskače skrivene naloge.

| ID | Broji | Pragovi |
|---|---|---|
| `udica.album` | vrste u albumu | 8 / 16 / 24 |
| `udica.ulovi` | puštene ribe ukupno | 50 / 250 / 1.000 |
| `udica.kapitalac` | podvig: riba od bar 95 % najveće dužine za svoju vrstu | 1 |

## 10. Struktura koda

```
src/games/udica/
  index.ts            GameModule s vlastitom rang-listom; mount učita UdicaApp dinamičkim import()
  UdicaApp.ts         ekrani i tok
  logic/pecanje.ts    zamah, čekanje, ugriz, borba (čisto, stalan korak)
  logic/izbor.ts      koja vrsta uzima: voda, dubina, doba dana, mjesec
  logic/sunce.ts      izlazak i zalazak za Sarajevo
  data/vrste.ts       24 vrste: mjere, borba, opis, oblik i šara
  data/vode.ts        šest voda
  view/obala/*.ts     jedna funkcija po vodi; view/voda.ts, view/riba.ts, view/album.ts
  net/album.ts        nalog + lokalna kopija
  zvuk.ts, udica.css, font/, logo.svg, CODEBASE.md
```

## 11. Provjera

- **Vitest:** bar tri vrste za svaku vodu, doba i mjesec; svaka voda se može otključati u svakom mjesecu; svaka vrsta
  se može uloviti; izlazak sunca za Sarajevo tačan do 5 minuta na četiri datuma; borba se
  pravilnim puštanjem uvijek može dobiti; dužine unutar granica.
- **Skripta:** 10.000 ulova po vodi; koliko u prosjeku treba do punog albuma (cilj 3–5 sedmica po desetak ulova dnevno).
- **SQL (PGlite):** granice dužine, sinhronizacija, rang-lista bez skrivenih naloga.
- **Chromium:** 360 × 640 i 430 × 932, sva četiri doba na svih šest voda (24 slike na uvid).
- **iPhone:** 15 minuta čekanja, potrošnja baterije.

## 12. Koraci

1. Spisak vrsta i voda na tvoj uvid.
2. `igra/udica-osnova`: Plivsko jezero, četiri doba dana, pet vrsta, album.
3. `igra/udica-vode`: ostalih pet voda i svih 24 vrste.
4. `igra/udica-nalog`: migracija, rang-lista, značke, zvuk.
5. `igra/zajednicko-udica-pocetna`: mala scena i uvod na početnoj.

## 13. Rizici

- **Mnogo crtanja:** šest obala i 24 ribe. Zato idu po komadima, a igra može izaći već s dvije vode.
- **Tačnost.** Pogrešno ime ili mjera bode oči ribarima; popis mora neko provjeriti.
- **Sporo za one koji vole brzinu.** To je namjera; za brzinu postoje Lasta i Klikeri.

## 14. Pitanja za tebe

1. Koje vode obavezno moraju biti tu? Imaš li nekog ribolovca da pregleda spisak?
2. Smeta li ti što se neka riba može uloviti samo u određenom mjesecu?

**Nije u prvoj verziji:** oprema i mamci, takmičenja, pecanje s prijateljem, vrijeme prema stvarnoj prognozi.
