# Plan: profil igrača i dostignuća (značke)

**Status (2026-12-19):** objavljeno u 0.50.0. Plan je odobren (odluke u §1, spisak, pragovi i
bodovi u §14) i dopunjen značkama za Ludi spust (§6, P6). Koraci 1–3 iz §12 su urađeni (0.49.0,
0.49.1–0.49.6, objava 0.50.0 s migracijom `0048_dostignuca_on.sql`); ostalo je čišćenje (korak 4)
i provjera pragova prve sedmice (§13). Izgled:
[`mockups/dostignuca-profil.html`](../mockups/dostignuca-profil.html).

Svaki igrač dobija **profil**: avatar, nivo, značke i statistiku. Profil se otvara dodirom na
svoje ime u zaglavlju, a tuđi dodirom na ime na rang-listi. **Značka** je emajl značka za jedan
cilj. Ono što se broji (pobjede, bodovi, nivoi) ima tri stepena: bronzu, srebro i zlato.
Poseban podvig (npr. Skocko iz prve) je jedna okrugla značka. Svaki stepen donosi **bodove**, a
zbir bodova daje **nivo** igrača s domaćim imenom i okvirom avatara.

Ukratko:

- **38 znački**: 22 sa stepenima, 11 podviga i 5 tajnih (§6). Najviše 2 270 bodova, nivo 20.
- **Svi kreću od nule** od dana objave. Izuzetak su Block Escape, Čuvari čaršije, Ludi spust i
  Sudoku, kod kojih se priznaje dosadašnji napredak (§2).
- **23 značke računa baza** iz podataka koje već ima, a **15 javljaju same igre** (§8).
- **Objava je jedna**, kad su gotovi baza, launcher i svih šest igara (§12).

## 1. Odluke (2026-12-19)

| # | Pitanje | Odluka |
|---|---|---|
| O1 | Ko vidi profil | **Moj i tuđi.** Dodir na moje ime u zaglavlju → moj profil; dodir na red rang-liste → profil tog igrača |
| O2 | Šta je na profilu | značke, **avatar**, nivo, **statistika** i **nalog** (lozinka) — oba se sele iz Postavki |
| O3 | Vrsta znački | **mješano**: brojive stvari imaju bronzu, srebro i zlato; podvizi su jedna značka |
| O4 | Napredak | **traka napretka** („8 / 10“) **i nivo igrača** od bodova |
| O5 | Obavještenje | **poruka** na vrhu (ne prekida igru) + **tačkica** na avataru dok se ne otvori profil |
| O6 | Nivo | **ime nivoa + okvir avatara** na nekim nivoima |
| O7 | Imena nivoa | **komšijska**: Novajlija → Komšija → Stalni gost → Domaćin → Gazda → Legenda mahale |
| O8 | Tajne značke | **nekoliko šaljivih** (4); zaključana pokazuje samo „?“ |
| O9 | Poređenje | uz značku piše **koliko igrača je ima**. Nema nivoa na rang-listama ni rang-liste po nivou |
| O10 | Stil značke | **A · emajl značka**; stepeni se moraju jako razlikovati, „WOW“ (§4) |
| O11 | Avatar | 10 ikonica (fildžan, džezva, sebilj, most, golub, tramvaj, lopta, mačka, zvijezda, slovo) + 8 boja |
| O12 | Unazad | **ne, svi od nule**, osim napretka u Block Escapeu i Čuvarima čaršije (O13) |
| O13 | Block Escape, Čuvari | **priznaje se stari napredak** (riješen nivo i medalja se ne mogu osvojiti ponovo) |
| O14 | Objava | **sve odjednom** (baza, launcher i sve igre zajedno) |
| O15 | Zvuk | **kratko zvonce** i trzaj vibracije pri otključavanju, ako su uključeni u Postavkama; zlato zvuči jače |

## 2. Pravila

- **Početak:** svaka značka broji samo ono što se desilo poslije trenutka objave
  (`dostignuca_postavke.pocetak`, upisuje ga migracija `…_dostignuca_on.sql`, §9). Prije toga
  sistem je isključen i ništa ne broji.
- **Izuzetak (O13):** značke Block Escapea, Čuvara čaršije i Sudokua čitaju cijeli napredak iz
  `block_escape_progress`, `cuvari_carsije_progress` i `sudoku_napredak`, bez obzira na vrijeme.
  Igrač koji je već na nivou 49 dobije bronzu za „20 nivoa“ pri prvoj provjeri poslije objave. Isto važi za
  **Ludi spust**: napredak je na telefonu, a igra javlja ukupne brojeve (nivoi, zvjezdice, sanke)
  pri pokretanju i poslije svakog nivoa, pa se i stari napredak broji od prve partije poslije objave.
- **Proba prije objave:** dok je sistem isključen (`pocetak` null), provjera ipak radi za
  **skrivene naloge** (`tester`) i broji im sve, bez obzira na vrijeme. Tako se cijeli tok može
  isprobati na `development` preview adresi, a pravi igrači i dalje kreću od nule.
- **Stepeni idu redom:** bronza → srebro → zlato. Ako jedna partija pređe dva praga, dobiju se oba
  stepena odjednom (i bodovi za oba).
- **Jednom zauvijek:** otključan stepen ostaje i kad se npr. obriše rezultat ili promijeni bodovanje igre.
- **Vrijeme otključavanja** = trenutak provjere u bazi (provjera ide odmah poslije partije, pa je
  to praktično vrijeme uspjeha).
- **Skriveni nalozi** (`skriveni_nalozi`, 0038): partije sa skrivenim igračem ne daju pobjede ni
  značke iz pobjeda (isto kao rang-lista, preko `_sestoboj_pobjede()`). Skriveni nalog ima svoj
  profil i značke, ali ga drugi ne mogu otvoriti i ne ulazi u „ima je X od Y igrača“.
- **Gost** (bez Supabasea) nema profil, značke ni nivo.
- Značke ne utiču na rang-liste i ne daju ništa u igrama (bez nagrada osim okvira avatara).
- Kao i rezultati, igra javlja uspjeh sa telefona: to je zaštita za porodicu, ne od varanja.
  Baza ipak prima samo poznate ID-eve, s gornjom granicom vrijednosti i ograničenjem poziva (§9).

## 3. Profil

Nova stranica (samo za prijavljene): **`/profil`** (moj) i **`/profil/:ime`** (tuđi).
`profil` nikad ne smije biti slug igre; ruta se navodi prije `/:slug`.

Redom odozgo (mockup, telefon 1):

1. **Zaglavlje:** ← nazad, „Profil“.
2. **Glava:** avatar s okvirom (na mom profilu olovka za promjenu), ime, oznaka „Nivo 7“ i ime
   nivoa, traka do sljedećeg nivoa („330 / 350 bodova do nivoa 8 · Domaćin“), tri pločice:
   značke „17/27“, broj partija, „član od“ (`profiles.created_at`).
3. **Dostignuća „17 / 27“:** grupe redom kao kartice na početnom ekranu, pa „Sve igre“ i
   „Tajne“. Grupa ima kvadratić u boji igre i „3 / 4“. Mreža od 4 značke; ispod svake ime i:
   traka do sljedećeg stepena, „Zlato ✓“, „✓“ (podvig), „jednom“ (zaključan podvig) ili
   „tajna“. Nova značka ima oznaku „NOVO“ i pri prvom otvaranju profila se „zabode“ (§5).
4. **Statistika:** sadašnji panel „Moja statistika“ iz Postavki, isti sadržaj.
5. **Nalog** (samo moj profil): „Promijeni lozinku“, preseljeno iz Postavki.

**Dodir na značku** otvara donji list (telefon 2): velika značka u trenutnom stepenu, ime, igra i
opis. Ispod su tri reda (bronza, srebro, zlato), svaki s malom značkom tog stepena, uslovom,
datumom ili napretkom i bodovima. Zaključani stepeni se vide, da igrač zna šta slijedi. Na dnu
piše „Bronzu ima 7 od 11 igrača · srebro još niko“. Kod podviga je jedan red. Zaključana tajna
pokazuje „???“ i „Tajna značka — otkriješ je kad je osvojiš“.

**Tuđi profil** je isti ekran, bez olovke i bez dijela „Nalog“. Pokazuje njegov napredak.
Skriveni nalog ili nepostojeće ime → „Igrač nije pronađen“ i dugme nazad.

**Postavke** zadržavaju temu, zvuk, vibraciju, admina i dio „Aplikacija“ (verzija, novosti,
instalacija). Paneli „Nalog“ i „Moja statistika“ se brišu odatle.

**Početni ekran (`UserBar`):** lijevo avatar (44 px, s okvirom i tačkicom za novo), pored
ime i „Nivo 7 · Stalni gost“. Dodir na avatar ili ime → `/profil`. Desno ostaju Postavke i Odjava.

**Rang-liste:** svaki red dobija mali avatar (36 px) i vodi na profil tog igrača. Avatari se
učitaju jednim upitom na `profiles` za ID-eve s liste (tabela je čitljiva svima prijavljenima), pa
postojeći RPC-ovi rang-lista ostaju isti. Nivo se na rang-listi ne prikazuje (O9).

## 4. Izgled značke (emajl)

Kao stare sabiračke značkice: metalni rub, emajl u boji igre (`accent`), ikonica iz zajedničkog
seta. **Stepen se vidi po obliku, ne samo po boji:**

| Stanje | Izgled | Pokret |
|---|---|---|
| zaključano | neobojen lim: tamni štit, isprekidan rub, utisnuta ikonica | — |
| bronza | goli štit, mat bronzani rub, jedna utisnuta zvjezdica | — |
| srebro | štit + **krilca** sa strane + **plava traka** s dvije zvjezdice, sjajan rub | odsjaj pređe preko značke svakih 7 s |
| zlato | štit + **lovorov vijenac** + **zvijezda** na vrhu + **crvena traka** s tri zvjezdice, žuti sjaj iza | zrake se polako okreću, odsjaj svake 3 s, iskre trepere |
| podvig | **okrugla** značka, mesingani rub s perlicama (kao kovanica) | — |
| tajna (otključana) | okrugla, **prelivajući rub** (duga), tamni emajl | boje ruba se polako okreću |

- Crta se kao SVG u kodu (`src/launcher/znacka.ts`, čista funkcija kao `iconSvg`), bez slika.
  Prvi oblik je u mockupu; boje metala i oblici se tamo dorađuju prije izrade.
- Ikonice znački se dodaju u `src/lib/icons.ts` (mreža 24×24, linija 2.2): prasak, kalendar,
  lanac, tabla, plamen, ljudi, karte, munja, pauk, mapa, zvijezda, štit, talas, igra, mjesec,
  upitnik, olovka. Ikonice avatara: fildžan, džezva, sebilj, most, golub, tramvaj, lopta, mačka.
- `prefers-reduced-motion`: nema okretanja, odsjaja, iskri ni „zabadanja“.
- Na profilu se pomjeraju samo zlatne značke; više od toga bi smetalo i trošilo bateriju.

## 5. Obavještenje i zvuk

- **Poruka** (postojeći `Toast` u `Play.tsx`, nova vrsta „značka“ sa žutim rubom): mala značka,
  „Nova značka: Šampion“, ispod „Slagalica · bronza“, desno „+10“. Stoji 3 s na vrhu, preko igre,
  i ne prekida partiju. Više odjednom → jedna poruka „3 nove značke · +60“. Novi nivo → posebna
  poruka poslije: „Novi nivo 8 · Domaćin“ (i „Otključan srebrni okvir“ kad ga nivo donosi).
- **Zvonce:** zajednički `src/lib/zvonce.ts` (Web Audio, sintetizovan ton, bez fajlova), samo
  kad je zvuk uključen; uz njega trzaj vibracije ako je uključena. Bronza i srebro kratko, zlato i
  novi nivo jače i duže. Igre imaju svoje zvukove; zvonce je kratko da se ne preklapa.
- **Tačkica** na avataru u zaglavlju dok igrač ne otvori svoj profil. Pamti se na telefonu:
  `localStorage` `igrice.dostignuca.vidjeno.<userId>` = vrijeme najnovije viđene značke.
- **„Zabadanje“:** pri otvaranju profila nove značke (novije od „viđeno“) dolete u svoje mjesto:
  povećane, nagnute i svijetle, pa sjednu uz mali val oko sebe (dugme ▶ u mockupu).

## 6. Spisak (38)

ID = `<games.id>.<ime>` (`zajednicko.` i `tajno.` za ostale) i **nikad se ne mijenja** nakon
objave; ime, opis i pragovi se smiju mijenjati (otključano ostaje). **Izvor:** *baza* = računa
`dostignuca_provjeri()`; *igra* = igra javlja `ctx.onAchievement`. Pragovi su provjereni na živoj
bazi (2026-12-19, samo čitanje): najaktivniji igrač ima 8 pobjeda u Slagalici, rekord 73 810 u
Eksploziji, 21 pobjedu u Soliteru (najbrža 70 s), 49 nivoa i 116 zvjezdica u Block Escapeu,
2 medalje i talas 40 u Čuvarima.

**Bodovi:** bronza 10, srebro 25, zlato 50 (značka sa sva tri = 85); podvig i tajna 25.

### Eksplozija Blokova (`slozi`)

| ID | Ime | Uslov (bronza / srebro / zlato) | Izvor |
|---|---|---|---|
| `slozi.bodovi` | Majstor eksplozija | 10 000 / 30 000 / 60 000 bodova u partiji | baza |
| `slozi.partije` | Još jedna partija | 10 / 50 / 200 partija | baza |
| `slozi.kombo` | Lančana reakcija | kombo ×3 / ×5 / ×8 | igra |
| `slozi.cista-tabla` | Prvi prasak | podvig: očišćena cijela tabla | igra |

### Slagalica (`sestoboj`, `sestoboj-grupa`)

Pobjede su one s rang-liste (`_sestoboj_pobjede()`): dvoboj ili grupa, bez predaje, bez skrivenih.

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `sestoboj.pobjede` | Šampion | 1 / 10 / 30 pobjeda | baza |
| `sestoboj.niz` | U naletu | 3 / 5 / 10 pobjeda zaredom¹ | baza |
| `sestoboj.protivnici` | Društven | pobjeda protiv 2 / 4 / 7 različitih igrača | baza |
| `sestoboj.rijec` | Rječnik | riječ od 8 / 10 / 12 slova u Slagalici | igra |
| `sestoboj.grupa` | Prvi u grupi | podvig: pobjeda u grupi od bar 3 igrača | baza |
| `sestoboj.skocko` | Iz prve | podvig: Skocko pogođen u prvom pokušaju | igra |
| `sestoboj.moj-broj` | Na dlaku | podvig: tačan broj u Mom broju | igra |

¹ Niz = moje završene partije po vremenu kraja; poraz ili neriješeno ga prekida (moja predaja i
izlazak iz grupe su poraz). Partije koje se ne broje (protivnikova predaja, prekinuta grupa,
skriveni igrač) niz ne prekidaju. Isto pravilo kao pobjede/porazi u statistici (0042).

### Soliter (`soliter`, `soliter-tri`, `soliter-spider`, `soliter-spider-2`)

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `soliter.pobjede` | Pasijans | 1 / 10 / 50 pobjeda u Klasičnom ili Tri karte (rezultat ≥ 1000) | baza |
| `soliter.munja` | Munja | pobjeda u Klasičnom ili Tri karte za manje od 5:00 / 3:00 / 1:30 | baza |
| `soliter-spider.etape` | Pauk | 1 / 3 / 5 dobijenih etapa u jednoj seriji (Spider, bilo koja boja) | igra |
| `soliter.bez-ponistavanja` | Bez kajanja | podvig: pobjeda u Klasičnom bez poništavanja | igra |

### Block Escape (`block-escape`) — stari napredak se priznaje

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `block-escape.nivoi` | Putnik | 20 / 60 / 100 riješenih nivoa | baza |
| `block-escape.zvijezde` | Zvjezdano nebo | 30 / 150 / 300 zvjezdica | baza |

### Čuvari čaršije (`cuvari-carsije`) — stari napredak se priznaje

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `cuvari-carsije.medalje` | Čuvar | 1 / 4 / 9 medalja | baza |
| `cuvari-carsije.talas` | Talas za talasom | preživljen 25. / 50. / 75. talas | baza |
| `cuvari-carsije.tesko` | Zlatni čuvar | podvig: pobjeda na Teškom (bilo koja mapa) | baza |
| `cuvari-carsije.pecati` | Pečati | 5 / 20 / 54 pečata za riješene zadatke (`0056_cuvari_zadaci.sql`) | baza |

### Ne ljuti se (`ne-ljuti-se`) — samo partije uživo

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `ne-ljuti-se.pobjede` | Prvi u kući | 5 / 25 / 100 pobjeda uživo (`0057_ne_ljuti_se_uzivo.sql`) | baza |
| `ne-ljuti-se.vracene` | Marš kući | 25 / 150 / 600 tuđih figura vraćenih kući | baza |
| `ne-ljuti-se.kutije` | Šta li je unutra | 25 / 150 / 600 otvorenih kutija | baza |
| `ne-ljuti-se.mirna` | Bez ljutnje | podvig: dobijena puna partija u kojoj ti niko nije vratio figuru | baza |

### Ludi spust (`ludi-spust`) — stari napredak se priznaje

Napredak (nivoi, zvjezdice, sanke) je samo na telefonu, pa sve tri značke javlja igra: ukupne
brojeve iz svog napretka pri pokretanju i poslije svakog završenog nivoa.

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `ludi-spust.nivoi` | Sankaš | 10 / 30 / 50 završenih nivoa | igra |
| `ludi-spust.zvjezdice` | Zvjezdana staza | 30 / 90 / 150 zvjezdica | igra |
| `ludi-spust.garaza` | Puna garaža | podvig: svih 7 sanki u garaži | igra |

### Šalter (`salter`) — stari napredak se priznaje

Dodano migracijom `0051_salter.sql` ([`plan-salter-nalog.md`](plan-salter-nalog.md) §5). Igra računa
vrijednosti iz karijere i javlja ih pri otvaranju i poslije svega važnog. Šalter ne upisuje
rezultate, pa ne ulazi u „Svestrani“, „Vjeran“ ni „Zaigran“. Peta značka je među tajnama.

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `salter.mjesta` | Premještaj | 1 / 3 / 6 različitih završenih mjesta | igra |
| `salter.pecati` | Sve uredno | 6 / 12 / 18 pečata za uspjeh, oba mandata zajedno | igra |
| `salter.konsenzus` | Konsenzus | podvig: Predsjedništvo saglasno | igra |
| `salter.penzija` | Penzija | podvig: rješenje o penziji poslije drugog mandata | igra |

### Sudoku (`sudoku`) — cijeli napredak se broji

Dodano migracijom `0052_sudoku.sql`. Baza računa vrijednosti iz `sudoku_napredak`. Sudoku ne ulazi u
„Svestrani“.

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `sudoku.nivoi` | Kutija po kutija | 5 / 10 / 20 riješenih nivoa | baza |
| `sudoku.zvjezdice` | Zvjezdani red | 20 / 40 / 60 zvjezdica | baza |
| `sudoku.podvig` | Bez gumice | podvig: nivo 20 s 3 zvjezdice (bez greške i savjeta) | baza |

### Klikeri (`klikeri`)

Dodaje migracija `0054_klikeri.sql`. Prve dvije računa baza, iz upisanih rezultata i iz `klikeri_napredak`. Klikeri ne
ulaze u „Svestrani“.

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `klikeri.pobjede` | Strah mahale | 10 / 50 / 150 pobjeda protiv komšije | baza |
| `klikeri.zvjezdice` | Četiri dvorišta | 30 / 75 / 120 zvjezdica u izazovima | baza |
| `klikeri.niz` | Bez predaha | podvig: svih 7 zaredom, na Teško | igra |

### Sevdah (`sevdah`)

Dodaje migracija `0055_sevdah.sql`. Prve dvije računa baza iz `sevdah_napredak`. Sevdah ne ulazi u „Svestrani“.

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `sevdah.pjesme` | Duša mahale | 3 / 7 / 11 pjesama s barem 75 % meraka | baza |
| `sevdah.merak` | Merak ćejf | 3000 / 6500 / 9500 bodova sa svih pjesama | baza |
| `sevdah.bez-daha` | Bez daha | podvig: 98 % meraka u jednoj pjesmi | igra |

### Sve igre

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `zajednicko.dani` | Vjeran | 3 / 7 / 30 dana zaredom s bar jednom partijom (sarajevsko vrijeme) | baza |
| `zajednicko.partije` | Zaigran | 50 / 250 / 1000 partija u svim igrama² | baza |
| `zajednicko.svestrani` | Svestrani | podvig: bar jedna partija u svakoj igri s početnog ekrana | baza |

² Bez rezultata koji nisu partije (igre sa `statsUnit`, npr. nivoi Block Escapea), kao „Ukupno
partija“ u statistici.

### Tajne (uslov se ne vidi dok se ne otključa)

| ID | Ime | Uslov | Izvor |
|---|---|---|---|
| `tajno.nocna-ptica` | Noćna ptica | partija završena između 1 i 5 ujutro | baza |
| `tajno.docek` | Doček | partija na Novu godinu (31. 12. 23:00 – 1. 1. 1:00) | baza |
| `tajno.za-dlaku` | Za dlaku | pobjeda u dvoboju Slagalice s jednim bodom razlike | baza |
| `tajno.ne-predaje-se` | Ne predaje se | pobjeda u Slagalici odmah poslije 5 poraza zaredom | baza |
| `salter.garaza` | Legalizovano | Šalter: ispraćena cijela priča strica Milana | igra |

## 7. Nivo i avatar

**Nivo** n traži ukupno `5 · (n − 1) · (n + 2)` bodova:

| Nivo | Bodova | Ime | Okvir avatara |
|---|---|---|---|
| 1 / 2 | 0 / 20 | Novajlija | — |
| 3 / 4 | 50 / 90 | Komšija | — |
| 5 / 6 / 7 | 140 / 200 / 270 | Stalni gost | bronzani |
| 8 / 9 / 10 | 350 / 440 / 540 | Domaćin | srebrni |
| 11 / 12 / 13 | 650 / 770 / 900 | Gazda | zlatni |
| 14 … 20 | 1040 / 1190 / 1350 / 1520 / 1700 / 1890 / 2090 | Legenda mahale | zlatni sa sjajem |

Sa 2 270 bodova (sve značke) danas se dolazi do nivoa 20. Nove igre donose nove značke, pa i
više nivoa. Formula i imena su u `src/lib/dostignuca.ts` (Vitest), a baza vraća samo bodove.

**Avatar:** ikonica (10, uključujući slovo imena) + boja (8: plava, ljubičasta, petrolej,
zelena, bakar, crvena, oker, grafit) + okvir (bez, ili bilo koji otključan nivoom). Novi igrač ima
slovo i boju izračunatu iz ID-a (uvijek ista, ništa se ne upisuje). Promjena: olovka na mom
profilu → donji list s ikonicama, bojama i okvirima (telefon 3); zaključani okviri su sivi s
„od nivoa 8“. Okvir „auto“ (podrazumijevano) = najbolji otključan.

## 8. Kako se otkrivaju

### Baza (23 značke)

Sva pravila su u bazi: tabela `dostignuca_spisak` (ID, igra, pragovi, izvor, granica, tajna,
smjer „više/manje je bolje“) i funkcija `_dostignuca_mjere(uid)` koja za igrača izračuna trenutnu
vrijednost svake mjere iz postojećih tabela (`scores`, `duels`, `grupe`,
`block_escape_progress`, `cuvari_carsije_progress`), uz filter „od početka“ gdje vrijedi (§2).
Sudoku, Klikeri, Sevdah, Čuvarevi pečati i Ne ljuti se imaju svoje funkcije `_sudoku_mjere(uid)` (0052), `_klikeri_mjere(uid)` (0054),
`_sevdah_mjere(uid)` (0055), `_cuvari_mjere(uid)` (0056) i `_nlj_mjere(uid)` (0057), a `_dostignuca_sve_mjere` spaja sve.
`dostignuca_provjeri()` uporedi vrijednosti s pragovima, upiše nove stepene i vrati ih.

Launcher je zove:

- poslije svakog uspješno sačuvanog rezultata u `Play.tsx` (i poslije slanja rezultata iz reda),
- pri otvaranju profila.

Block Escape i Čuvari čuvaju napredak svojim RPC-om (`net/`), odvojeno od rezultata. Ako se
pokaže da provjera stigne prije usklađivanja napretka, igra poslije uspješnog usklađivanja
pozove `ctx.onProgressSaved()` (novo, neobavezno), a launcher tada ponovi provjeru.

### Igra (10 znački)

Igra javlja vrijednost u trenutku uspjeha: `ctx.onAchievement('slozi.kombo', 5)` (za podvig
bez broja: `ctx.onAchievement('slozi.cista-tabla')`). Smije javljati više puta; launcher
šalje samo veću vrijednost od već poslane, a baza pamti najveću (`dostignuca_mjere_igre`).
Baza prima samo ID-eve s izvorom *igra*, s gornjom granicom (npr. kombo ≤ 30, riječ ≤ 12, etape
≤ 8). Bez interneta vrijednosti čekaju na telefonu (§10).

| Igra | Gdje u kodu (orijentaciono) |
|---|---|
| Eksplozija Blokova | `view/SloziApp.ts`: kombo i čišćenje cijele table |
| Slagalica | `view/` dvoboja i grupe: složena riječ (broj pločica), Skocko pogođen u 1. redu, tačan broj u Mom broju; samo za igrača koji je to sam uradio |
| Soliter | `view/klasicni.ts` (pobjeda bez poništavanja), `view/spider.ts` (dobijene etape u seriji) |
| Ludi spust | `view/LudiSpustApp.ts`: završeni nivoi, zvjezdice i sanke iz `progress` (pri pokretanju i u `finish()`), granice 100 / 300 / 1 |

## 9. Baza (migracije)

Dvije migracije: **`0047_dostignuca.sql`** (korak 1) i `00NN_dostignuca_on.sql` (broj = sljedeći
slobodan pri objavi).
Prije pripreme provjeriti najnoviji `development` i da niko drugi ne radi migraciju; svaku
primjenu na živu bazu (Anesove-igrice, `cwbesdsxajmkbqtwkiyn`) potvrđuje Anes.

**`00NN_dostignuca.sql`** (idempotentna, u stilu 0038/0040), sistem ostaje isključen:

- `profiles`: nove kolone `avatar text` (ID ikonice ili null = slovo), `avatar_boja text`
  (jedna od 8 ili null), `okvir smallint` (null = auto, 0 = bez, 1–4). Provjere (check) na
  dozvoljene vrijednosti. Upis samo preko RPC-a.
- `dostignuca_postavke` (jedan red): `pocetak timestamptz` (null = isključeno) i `igre text[]`
  (kartice početnog ekrana za „Svestrani“; nova igra dopiše svoj ID u svojoj migraciji).
- `dostignuca_spisak`: pravila iz §6.
- `dostignuca (user_id → profiles on delete cascade, id → spisak, stepen 1..3, achieved_at)`,
  PK `(user_id, id, stepen)`. RLS uključen, bez politika: čita se i piše samo preko RPC-ova.
- `dostignuca_mjere_igre (user_id, id, vrijednost, updated_at)`: najveće vrijednosti koje su
  javile igre; `dostignuca_javljanja (user_id, at)`: pozivi `javi` za ograničenje (briše stare).
- RPC-ovi (`security definer`, `set search_path = ''`, samo `authenticated`):
  - `dostignuca_provjeri()` → jsonb `{novo: [{id, stepen, at}], bodovi}` (novi stepeni i
    ukupni bodovi);
  - `dostignuca_javi(p_mjere jsonb)` → upiše mjere igre (najviše 20 u pozivu, 20 poziva u
    minuti, `pg_advisory_xact_lock` po igraču), pa uradi isto što i `dostignuca_provjeri()`;
  - `profil(p_ime text, p_pobjede jsonb)` → jsonb za mene (`p_ime` null) ili neskrivenog
    igrača: ime, avatar, član od, bodovi, značke s datumima, trenutne vrijednosti mjera (za
    trake), statistika po igri (rekord, partije, zadnja partija, broj pobjeda za igre iz
    `p_pobjede` = `statsWinScore`), pobjede/porazi/neriješeno u Slagalici, spisak s pragovima i
    koliko igrača ima koji stepen (bez skrivenih). Skriven ili nepostojeći → null;
  - `avatari(p_ids uuid[])` → avatar, boja, okvir (auto = najbolji otključan) i bodovi za
    najviše 100 igrača (rang-liste, zaglavlje); za mene i vrijeme najnovije značke (tačkica).
    Okvir „auto“ zavisi od bodova, pa avatari ne idu običnim upitom na `profiles`;
  - `profil_uredi(p_avatar, p_boja, p_okvir)` → provjeri da je okvir otključan nivoom.
- Isključeno (`pocetak` null): `provjeri` i `javi` ne rade ništa; `profil` i `profil_uredi`
  rade (avatar se može testirati prije objave).

**`00NN_dostignuca_on.sql`** (pri objavi, §12): `pocetak = now()`.

PGlite test `scripts/sql-tests/dostignuca.mjs` (§13).

## 10. Launcher (zajednički kod)

- **`src/games/types.ts`:** `GameModule.achievements?: readonly GameAchievement[]` (ID, ime,
  ikonica, opis s mjestom za broj i oblici riječi za 1 / 2–4 / 5+, npr. „{n} pobjeda“) i
  `GameContext.onAchievement(id, value?)` + neobavezni `onProgressSaved()`. Pragove daje baza;
  igra drži samo tekst. Zajedničke i tajne značke su u `src/lib/dostignuca.ts`.
- **`src/lib/dostignuca.ts`:** pozivi RPC-ova (s `withTimeout`), nivo i ime nivoa iz bodova,
  red na telefonu za vrijednosti iz igre (`igrice.dostignuca.red.<userId>`, najveća po ID-u,
  šalje se uz `pendingSync`), „viđeno“ za tačkicu, prekidač `DOSTIGNUCA_UKLJUCENA` (§12).
- **`src/launcher/znacka.ts`** (SVG značke, §4), **`Profil.tsx`** + ruta, `UserBar.tsx`,
  `Settings.tsx` (paneli se sele), `Leaderboard.tsx` (avatar i link), `Play.tsx` (provjera,
  `onAchievement`, poruka, zvonce), `Toast.tsx` (vrsta „značka“), `src/lib/zvonce.ts`, CSS.
- Kad je prekidač isključen, aplikacija izgleda kao sada: nema avatara ni profila, Postavke
  imaju nalog i statistiku, `onAchievement` ne radi ništa.

## 11. Gosti i bez interneta

- **Gost:** nema profila, avatara ni znački (kao statistika danas). `onAchievement` ne radi ništa.
- **Bez interneta:** značke iz baze se ne gube, izračunaju se pri sljedećoj provjeri. Vrijednosti
  iz igre čekaju u redu na telefonu i šalju se kad se vrati internet. Profil bez interneta →
  „Profil se sad ne može učitati. Provjeri internet.“

## 12. Koraci i objava

Svaki korak je svoja grana i svoj worktree iz najnovijeg `development` (pravila u `CLAUDE.md`).

1. **`igra/zajednicko-dostignuca`** (prvo, zajednički kod): plan i mockup (ovo), migracija 1 +
   PGlite test, launcher iz §10 s prekidačem **isključenim**. Spaja se u `development` kao
   jedan commit (minor). Migracija 1 se smije primijeniti odmah poslije (isključena je, ne smeta).
2. **Igre, svaka na svojoj grani, poslije koraka 1, mogu paralelno:**
   `igra/eksplozija-dostignuca`, `igra/sestoboj-dostignuca`, `igra/soliter-dostignuca`,
   `igra/block-escape-dostignuca`, `igra/cuvari-carsije-dostignuca`, `igra/ludi-spust-dostignuca`.
   Svaka: `achievements` u `index.ts`, pozivi `onAchievement` (§8), svoj `CODEBASE.md`. Block
   Escape i Čuvari samo spisak (+ `onProgressSaved` ako treba).
3. **Objava (O14, sve odjednom), samo kad Anes kaže:** provjera na `development` preview
   adresi s prekidačem uključenim lokalno → commit koji uključi prekidač (+ CHANGELOG,
   `novosti.ts`, glavni `CODEBASE.md`) → primjena `…_dostignuca_on.sql` → odmah push na `main`.
   Od tog trenutka svi kreću od nule.
4. **Čišćenje (sitni zadatak poslije objave):** ukloniti prekidač i stari izgled Postavki.

## 13. Provjera

- **PGlite** (`dostignuca.mjs`): svaki prag na granici (9 i 10 pobjeda; 2:59 i 3:00 u Munji;
  `k1-20` i `k2-01`…); ništa prije `pocetak` (osim Block Escapea i Čuvara); isključeno → ništa;
  dva stepena odjednom; ponovna provjera ne mijenja ništa; skriveni igrač ne daje pobjede ni
  značke i ne vidi mu se profil; `javi` odbija nepoznat ID, ID s izvorom *baza*, prevelike
  vrijednosti i previše poziva; `profil_uredi` odbija zaključan okvir; anon ne smije ništa.
- **Vitest:** nivo iz bodova (granice), imena nivoa, tekst uslova (1 / 2–4 / 5+), red bez
  interneta, spisak (jedinstveni ID-evi, ispravan format, svaki ID iz igre ima tekst), SVG značke
  za svako stanje.
- **U pregledniku** (dev server, 360 px, obje teme): moj i tuđi profil, skriveni igrač, detalj
  značke, promjena avatara, poruka i zvonce poslije partije, zbirna poruka, novi nivo, tačkica i
  „zabadanje“, bez interneta, `prefers-reduced-motion`.
- **Poslije objave**, samo čitanjem: koliko je igrača dobilo koji stepen prve sedmice (da pragovi
  nisu prelaki ni preteški).

## 14. Potvrđeno prije izrade (2026-12-19)

Anes je potvrdio sve stavke kako piše. Pragove treba ponovo provjeriti prvu sedmicu poslije
objave (§13).

| # | Šta | Odluka |
|---|---|---|
| P1 | Spisak i imena (§6) | 27 znački kako piše; imena se mogu mijenjati i kasnije |
| P2 | Pragovi (§6) | kako piše, kalibrisano na živoj bazi |
| P3 | Bodovi i krivulja nivoa (§6, §7) | 10 / 25 / 50, podvig i tajna 25; nivo n = 5·(n−1)·(n+2) |
| P4 | Peto ime nivoa | „Gazda“ (u pitanju je greškom pisalo „Gaša“) |
| P5 | Tajna „Doček“ | ostaje i ako objava bude poslije Nove godine (čeka sljedeću) |
| P6 | Ludi spust (dopuna) | 3 značke iz §6 (Sankaš, Zvjezdana staza, Puna garaža); imena i pragovi se mogu mijenjati do objave |

## 15. Nije u prvoj verziji

Titula ispod imena, vitrina s tri izabrane značke, nivo pored imena na rang-listama, rang-lista
po nivou, otključavanje ikonica avatara značkama, nagrade u igrama (npr. izgled blokova),
slike avatara s telefona, obavještenja van aplikacije.

## 16. Rizici

- Svi kreću od nule, pa prvih dana gotovo niko nema srebro i zlato. To je namjerno (O12).
- Vrijednosti koje javlja igra se mogu lažirati kao i rezultati (§2).
- `dostignuca_provjeri()` čita više tabela; za porodičnu aplikaciju (12 igrača, stotine
  partija) to je zanemarivo, ali se zove samo poslije partije i pri otvaranju profila.
- Promjena bodovanja igre mijenja smisao pragova; otključani stepeni ostaju.
- Okretanje i odsjaj na mnogo SVG-ova može trošiti bateriju: pomjeraju se samo zlatne značke.
