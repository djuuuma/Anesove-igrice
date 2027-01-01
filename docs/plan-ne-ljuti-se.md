# Plan: nova igra „Ne ljuti se“ (`ne-ljuti-se`)

„Čovječe, ne ljuti se“ s figurama koje se stvarno ljute, na četiri različite table, s kutijama iznenađenja iz kojih kolo
sreće izvuče moć ili nevolju. Ko je stalno vraćan kući puni živac i smije udariti o sto.

![Ne ljuti se: izbor table, četiri table i kolo sreće](../mockups/ne-ljuti-se.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta):
[`mockups/ne-ljuti-se.html`](../mockups/ne-ljuti-se.html).

**Status (2027-01-01):** plan je odobren (odluke su u §13). Svi koraci iz §11 su napravljeni, u
`src/games/ne-ljuti-se/`. Poređenje s ostala tri
prijedloga i način mjerenja: [`plan-nove-igre-2.md`](plan-nove-igre-2.md).

## 1. Šta je novo u ovoj verziji

| Primjedba vlasnika | Rješenje |
|---|---|
| Figure su neprimjetne na tabli | Krupnije su, imaju tamni obris i bijeli rub, a tabla je tiša (§2) |
| Različite vrste tabli | Četiri table: različit oblik puta, izgled i jedno posebno polje (§3) |
| Kutije s nasumičnom moći | Kutija padne na polje, kolo se zavrti, 13 moći (§4) |

**Ime** ostaje „Ne ljuti se“: „Mensch ärgere Dich nicht“ je zaštićen žig firme Schmidt Spiele
([registar DPMA](https://register.dpma.de/DPMAregister/marke/register/293721/DE?lang=en)). Za naš prevod nisam našao zapis,
ali to nije pravna provjera. Table, figure i kocka su nacrtane za ovu igru.

## 2. Figure

Stare figure su imale bijeli obris na bijelom putu, a uglovi u punoj boji su bili jači od njih.

| | Prije | Sad |
|---|---:|---:|
| Veličina na ekranu od 390 px | 37 × 51 px | 48 × 62 px |
| Obris prema putu (kontrast) | 1 : 1 | 13 : 1 do 17 : 1 |
| Rub prema tamnoj podlozi | 7 : 1 do 8 : 1 | 7 : 1 do 10 : 1 |
| Figura kod kuće | na podlozi iste boje | na svijetloj ploči |

- **Velika glava s licem**, malo tijelo. Lice i dalje govori stanje: mirna, prestravljena kad je protivnik na šest polja
  iza nje, sretna u kući, a kad je vrate crvena, s parom iz ušiju.
- **Znak na prsima** (krug, kvadrat, trougao, romb), da se strane razlikuju i bez boje.
- **Kad biraš:** figure koje smiju ići poskakuju na bijelom prstenu, a isprekidan krug pokaže gdje bi svaka stala.
- **Pravilo za svaku tablu, i za buduće:** svijetla puna boja i tamni obris pripadaju samo figurama i kutijama. Ukrasi na
  tabli su uvijek tiši od polja.

## 3. Table

Sve imaju 40 polja i 10 polja između dva starta, pa su pravila svuda ista. Mijenjaju se oblik puta, izgled i jedno posebno
polje, koje je svakom igraču jednako daleko.

| Tabla | Oblik | Posebno polje |
|---|---|---|
| **Klasična** | krst | nema, za one koji hoće samo pravu igru |
| **Jezero** | put oko vode, kuće su molovi | čamac te preveze 6 polja dalje |
| **Bjelašnica** | iks u snijegu | ko stane na led, klizne do prvog suhog polja |
| **Ćilim** | stepenasti romb, tkana polja | na šari te niko ne može vratiti |

- Čamac i led voze i kad te na cilju čeka tuđa figura: ona ide kući. Ako je tamo tvoja ili zaštićena figura, ostaješ gdje si.
- Nova tabla je spisak od 40 tačaka, crtež i jedno pravilo, pa se kasnije lako dodaje (npr. Čaršija noću, Neretva).

## 4. Kutije

1. Na početku svakog kruga na nasumično prazno polje padne ljubičasta kutija, dok ih na tabli nema tri.
2. Otvori je figura koja **stane** na nju, ne ona koja prođe.
3. Zavrti se kolo s 13 jednakih ploha, pa se šansa vidi. Svijetle su dobre, tamne loše.
4. Kolo nikad ne stane na nešto što se ne može izvesti (npr. Štela kad niko nije kod kuće).

| Moć | Šta uradi | Ko dobije partiju* |
|---|---|---:|
| **Zamka** (tvoja) | staviš mišolovku na prazno polje; ko stane na nju, ide kući | 27,8 % |
| **Burek** | figura se najela: još 6 polja naprijed | 30,0 % |
| **Zamjena** | zamijeniš mjesto s tuđom figurom do 10 polja daleko | 28,5 % |
| **Hamajlija** | tri kruga tu figuru niko ne može vratiti | 29,1 % |
| **Štela** | nova figura izlazi bez šestice | 26,5 % |
| **Feferon** | sljedeće bacanje vrijedi duplo | 28,9 % |
| **Pauk** | odveze tuđu figuru, koju ti izabereš, 8 polja nazad | 29,1 % |
| **Namještena kocka** | sljedeći broj biraš, ne bacaš | 29,4 % |
| **Teleport** (tvoja) | figura iskoči negdje na tabli, nekad naprijed, nekad nazad | 31,2 % |
| **Pegla** (tvoja „vrati se u kućicu“) | ostala je uključena, figura trči kući | 19,4 % |
| **Propuh** | odnese figuru 5 polja nazad | 23,9 % |
| **Kafa** | sjediš i piješ je, preskačeš krug | 23,2 % |
| **Merhamet** | onaj ko je zadnji ide 6 polja naprijed | 24,9 % |

\* Brza partija, četiri igrača. Prosjek onoga ko otvori bilo koju kutiju je 27,1 %. Moći ga
pomjere najviše za 4 poena gore ili 8 dole, pa nijedna sama ne odluči partiju.

**Pravila da nema zabune:**

- Kutiju, zamku i posebno polje pokreće samo kretanje naprijed: kocka, Burek i Štela. Tu se smije i nadovezati: burek pa kutija.
- Kad te nešto prebaci (Propuh, Pauk, Teleport, Merhamet), staneš na prvo prazno polje i ništa se dalje ne dešava.
- Zamka je jedna po igraču i svi je vide. Zato je dobra: tjera druge da biraju drugu figuru.
- Hamajlija i šara na Ćilimu štite i od Pauka i od Zamjene, ali ne od Zamke, Pegle i Propuha.

**Izbor prije partije:** Bez kutija / Kutije (do 3, u tabelama „Obično“) / Ludnica (do 6). Klasična bez kutija je prava stara igra.

### Šta kaže simulacija

`node scripts/ne-ljuti-se-simulacija.mjs` igra pravilima iz prijedloga, po 4.000 partija po redu (računar na svim stranama):

| Brza, 4 igrača | Bacanja bez kutija | Obično | Ludnica | Kutija u partiji (Obično) | Vraćenih figura |
|---|---:|---:|---:|---:|---:|
| Klasična | 191 | 209 | 228 | 13,5 | 18,8 |
| Jezero | 161 | 176 | 184 | 10,6 | 16,3 |
| Bjelašnica | 208 | 237 | 260 | 15,2 | 23,7 |
| Ćilim | 188 | 203 | 216 | 13,3 | 17,7 |

- **Kutije produže brzu partiju 8–14 %,** a punu na Klasičnoj s 424 na 483 bacanja.
- **Redoslijed ostaje pošten:** onaj ko počinje dobije 25–27 % partija u četvero i 49–53 % u dvoje.
- **Vještina se ne gubi:** ko igra kao naš računar protiv trojice nasumičnih dobije 43 % bez kutija, 45 % s njima.
- **Trajanje:** u prijedlogu bacanje traje oko 1,9 s, a kutija još oko 3,5 s. Po tome je brza partija oko 7 minuta (Jezero 6,
  Bjelašnica 8), a puna oko 17.
- **Dvije greške koje je našla simulacija:** Zamjena bez granice je dobijala 42 % partija, a Feferon je mogao zauvijek
  zaustaviti figuru kojoj treba tačno 1. Obje su popravljene i idu u testove igre.

## 5. Ostala pravila

1. Svako ima četiri figure. Prva je već na startu, da igra odmah krene.
2. Šestica izvodi figuru i daje novo bacanje. Ko nema čime pomaći, ima tri pokušaja.
3. Staneš li na tuđu figuru, ona ide kući. Vraćanje **nije obavezno**: uvijek smiješ izabrati drugu figuru. Na svoju ne
   možeš stati.
4. U kuću se ulazi tačnim brojem.
5. **Živci** (0–3) rastu za 1 kad te bilo šta vrati kući i kad promašiš sva tri pokušaja. Kad je pun, dobiješ **„Udri o
   sto“**: figure poskoče, kocka se baci ponovo, a živac padne na 0.
6. Ako je moguć samo jedan potez, odigra se sam.
7. **Brza:** pobjeđuje ko prvi uvede dvije figure. **Puna:** sve četiri.

## 6. Načini, pobjede i ekrani

| Način | Ko igra | Internet |
|---|---|---|
| **Protiv računara** | ti i jedan, dva ili tri računara | ne treba |
| **Za istim telefonom** | 2–4 igrača, telefon leži na stolu | ne treba |
| **Uživo** | 2–4 igrača, kod od četiri znaka | treba |

- **Računari su likovi:** Amra igra na sigurno, Dedo juri u kuću, Komšija vraća koga god stigne i skuplja kutije. Kocka i kolo
  su svima isti. U prijedlogu još svi igraju isto.
- **Broje se pobjede uživo**, kao u Šestoboju, i upisuje ih baza (§8). Pobjede protiv računara se vide samo na tvom ekranu.
- **Početak:** velika slika table, četiri table za izbor, kutije, Brza / Puna, „Igraj“ i „?“ sa spiskom moći. Ovdje dolazi i
  izbor ko sjedi gdje, te „Uživo“.
- **Igra:** tabla preko cijele širine, dole ploča u boji igrača na redu, s kockom i jednim dugmetom.
- **Kutija:** kolo preko table (tebi 2,3 s, računaru 1,3 s), pa karta s jednom rečenicom. Moć koja čeka (Feferon, Namještena
  kocka, Kafa) stoji kao sličica uz ime.
- **Kraj:** postolje u četiri boje, zadnji se puši. „Još jedna“ ili „Druga tabla“.
- **Ubrzavanje:** dodir na tablu dok igraju računari ubrza njihova bacanja. U prijedlogu toga još nema.

## 7. Izgled, brzina i zvuk

- **Boje igrača** su na svim tablama iste: crvena `#E8352B`, plava `#2467E8`, žuta `#FFBE1A`, zelena `#1C9C58`, tinta
  `#1D1A2F`. Kutija je ljubičasta `#8B3FF0`, jer je to jedina boja koju niko nema.
- **Slova:** Grandstander (OFL), podskup s našim slovima.
- **Smanjeno kretanje:** figura odmah stane na cilj, kolo odmah pokaže rezultat, sto se ne trese.

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 32 KB s igrom uživo | 23,2 KB cijeli fajl |
| Slova | ≤ 30 KB | 29,8 KB |
| Petlja crtanja | nema je | nema je |
| Skripta i raspored dok čeka igrača | 0 ms | 0 ms |
| Spremno za igru | ≤ 500 ms | 390 ms |
| Prelazak na drugu tablu | ≤ 120 ms | 60–82 ms |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Pravi telefon i grijanje **nisu mjereni**.

- Svaka tabla je jedan SVG nacrtan jednom. Figure, kutije i zamke se pomjeraju samo s `transform`. Animacije koje pozivaju
  igrača staju same poslije nekoliko sekundi.
- **Zvuk** (Web Audio, bez fajlova): kotrljanje kocke, tup korak, „pff“ kad se figura naljuti, udarac o sto, škljocanje kola
  koje usporava, različit ton za dobru i lošu moć, zaveslaj i led. Vibracija: pad kocke, kraj kola i udarac o sto.

## 8. Baza, igra uživo i značke

Migracija `0057_ne_ljuti_se_uzivo.sql`. Tabele i kod su svoji, igra ne uvozi tuđi kod.

- **Pravila su samo na jednom mjestu**, u `logic/pravila.ts`. Baza ih ne zna: čuva redom upisane odluke („bacam“, „figura 2“,
  „zamka na polje 17“) i uz svaku svjež slučajni broj. Svaki telefon iz toga računa istu partiju.
- **Zašto ne Edge Function, kako je prvo planirano:** funkcija bi pri prvom pozivu kasnila na svakom potezu i morala bi se ručno
  objavljivati uz svaku promjenu pravila. Ovako je potez jedan kratak upis u bazu, a objava igre je dovoljna.
- **Kocku, kolo i mjesto kutije bira server.** Broj se izvuče tek kad je odluka upisana, pa niko ne zna unaprijed šta će pasti.
  Baza pazi da svako upisuje samo za sebe i redom, a nemoguć upis svi telefoni jednako preskoče.
- **Rok od 20 s** po odluci, i za izbor moći. Kad istekne, za odsutnog odigra računar; poslije dva propuštena računar igra bez
  čekanja. Ko izađe, može se vratiti dok partija traje.
- **Kraj:** svaki telefon pošalje svoj sažetak. Ako se ne slažu, partija se ne broji nikome. Ne broji se ni ako barem dvoje
  ljudi nije samo odigralo pet odluka, pa se pobjede ne mogu skupljati u praznoj sobi.
- **Ista verzija pravila u sobi:** kad se pravila promijene, povećava se `VERZIJA_PRAVILA`, a ko ima staru verziju dobije
  poruku da zatvori i ponovo otvori aplikaciju.

| ID | Broji | Pragovi |
|---|---|---|
| `ne-ljuti-se.pobjede` | pobjede uživo | 5 / 25 / 100 |
| `ne-ljuti-se.vracene` | figure koje si vratio kući, uživo | 25 / 150 / 600 |
| `ne-ljuti-se.kutije` | otvorene kutije, uživo | 25 / 150 / 600 |
| `ne-ljuti-se.mirna` | podvig: puna partija uživo dobijena a da te niko nije vratio | 1 |

## 9. Struktura koda

```
src/games/ne-ljuti-se/
  index.ts           GameModule; mount: lijeno(() => import('./igra'))
  igra.ts            stilovi i pokreni(); NljApp.ts ekrani i tok
  logic/pravila.ts   potezi, vraćanje, živci, kutije; generator koji javlja događaje i pita za izbor
  logic/moci.ts      13 moći: uslov, učinak, tekst
  logic/table.ts     četiri table kao podaci
  logic/racunar.ts   tri lika kao tri skupa faktora
  logic/uzivo.ts     ista partija iz odluka upisanih u bazi
  view/table/*.ts    crtež svake table; view/figura.ts, view/kocka.ts, view/kolo.ts, view/slicice.ts
  net/               api.ts pozivi i Realtime; veza.ts jedna soba; rang.ts rang-lista
  sacuvano.ts        sačuvana partija po igraču
  zvuk.ts, ne-ljuti-se.css, font/, logo.svg, CODEBASE.md
```

Pravila su u prijedlogu već napisana ovako: isti generator vodi ekran i simulaciju, pa se prenose skoro bez izmjena.

## 10. Provjera

- **Vitest:** svaka moć posebno (i uslov kad je nema), čamac i led u zauzeto polje, zaštićena šara, tačan ulaz u kuću, tri
  pokušaja; 2.000 partija po tabli se završi, a onaj ko počinje dobije 23–28 %.
- **Baza (SQL test):** cijela partija u četvero, istekao rok, izlazak i povratak, dvostruko slanje, tuđi potez.
- **Chromium:** cijela partija dodirom na svakoj tabli, na 360 × 640, 390 × 844 i 430 × 932; dva preglednika uživo.
- **Telefon:** četvero ljudi za stolom i četvero uživo. Prijedlog to nije mogao pokazati.

Urađeno na prijedlogu: skripta je dodirima odigrala cijelu partiju na svakoj tabli bez greške, a svih 192.000 simuliranih partija
se završilo.

## 11. Koraci

Svaka stavka je jedan commit.

1. **Gotovo.** `igra/ne-ljuti-se-osnova`: pravila s testovima · Klasična tabla i figure · kocka · tri lika · početak i kraj · čuvanje
   partije · zvuk.
2. **Gotovo.** `igra/ne-ljuti-se-kutije`: moći s testovima · kutije i kolo · izbor polja i figure · spisak moći.
3. **Gotovo.** `igra/ne-ljuti-se-table`: Jezero · Bjelašnica · Ćilim · izbor table.
4. **Gotovo.** `igra/ne-ljuti-se-uzivo`: migracija s testom · veza i sobe · ekran uživo · rang-lista i značke.
5. **Gotovo.** `igra/zajednicko-ne-ljuti-se-pocetna`: sličica i uvod na početnoj (odvojeno, zajednički kod).

Izdaje se sve odjednom, poslije koraka 5 (odluka vlasnika).

## 12. Rizici

- **Igra uživo vjeruje telefonima.** Dvoje koji se dogovore mogu lažirati pobjedu. Za igru među poznatima je to prihvatljivo.
- **Previše sreće.** Kutije su pojačivač, ne pravilo: mogu se isključiti, a kolo nema moć koja sama dobija partiju.
- **Duga puna partija** (oko 17 minuta). Brza je prva ponuđena, računari se mogu ubrzati, a partija se čuva.
- **Kolo dosadi.** Zato je za računar kraće. Ako na telefonu i dalje smeta, skraćuje se poslije prvih nekoliko kutija.

## 13. Odluke vlasnika (2027-01-01)

1. Svih 13 moći ostaje, s ovim imenima.
2. Ostaju ove četiri table: Klasična, Jezero, Bjelašnica i Ćilim.
3. Vraćanje figure nije obavezno i nema kazne za onoga ko ga propusti.
4. Igra protiv računara, za istim telefonom i uživo izlaze zajedno.

**Nije u prvoj verziji:** pet i šest igrača, birani izgled figura, poruke, turniri.
