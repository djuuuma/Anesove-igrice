# Evidencija promjena (CHANGELOG)

Ovdje se bilježi šta je mijenjano u aplikaciji, po verzijama. Najnovija verzija je na vrhu.
Pravila za povećanje verzije su u [README-u](README.md#verzije-i-evidencija-promjena).

Format zapisa:

```markdown
## [0.29.0] – 2026-12-09

- Šestoboj: nova tabla s rezultatom u dvoboju „Arena“ — strane u bojama igrača, vrijeme u
  medaljonu u sredini i traka svih rundi obojena pobjednikom runde.
- Predaja (i odgovor u kvizu) se sad vidi po zlatnom bljesku i sjaju umjesto teksta „✓ predao“.

## [X.Y.Z] – GGGG-MM-DD

- Kratko, razumljivo: šta je novo, šta je promijenjeno, šta je popravljeno.
```

## [1.13.0] – 2027-01-01

- **Nova igra: Ne ljuti se.** Krug, četiri figure i kocka, po uzoru na „Čovječe, ne ljuti se“. Figure imaju lica i ljute se,
  a ko je stalno vraćan kući napuni živac, udari o sto i baca ponovo.
- Četiri table: Klasična, Jezero (čamci), Bjelašnica (led) i Ćilim (sigurna šara).
- Kutije iznenađenja s kolom sreće i 13 moći. Mogu se isključiti, a u Ludnici ih je duplo više.
- Protiv tri računara (Amra, Dedo, Komšija), s prijateljima za istim telefonom ili uživo: 2–4 igrača, soba s kodom ili linkom.
  Ko se ne javi 20 sekundi, umjesto njega odigra računar, a u partiju se može vratiti.
- Rang-lista pobjeda uživo i četiri nove značke (ukupno 49). Baza: migracija 0057.
- Početna: pločica i uvod za novu igru.

## [1.12.0] – 2027-01-01

- Čuvari čaršije: 18 zadataka, po tri na svakoj mapi. Kratki su (5–15 talasa), svaki ima jedno neobično pravilo, a otvore
  se poslije prve pobjede na mapi.
- Za riješen zadatak se dobije pečat. Pečati se čuvaju na nalogu i na rang-listi se broje zajedno s medaljama (trofeji).
- Novi majstor: Šahisti s Trga iznose velike figure na put i čekaju da policija naleti, i nevidljiva. Imaju dvije grane
  nadogradnji, s Damom koja šeta putem i dugmetom „Šah-mat“. Otključavaju se pobjedom na Drveniji.
- Nova značka „Pečati“ (5 / 20 / 54).
- Baza: migracija `0056_cuvari_zadaci.sql` (na živoj bazi od 2027-01-01).

## [1.11.0] – 2026-12-30

- Čuvari čaršije: protivnici sada imaju slojeve. Kad jači padne, iz njega izađe slabiji, sve do Parking kontrolora:
  Specijalci → Dežurni → Saobraćajac → Patrola → Parking kontrolor. Vozila i bossovi puste po dva ili četiri. Važi na
  svim mapama i igra je teža.
- Puna oprema je zaseban sloj: prvo spadne oklop, a ispod je isti protivnik bez nje.
- Ko prođe, odnese onoliko fildžana koliko slojeva još ima, pa se svaki skinuti sloj isplati.
- Dodir na sličicu u najavi talasa pokaže ko je ispod koga. Priručnik ima karticu „Slojevi“.
- Talasi Starog grada su prilagođeni slojevima.
- Započete partije se nastavljaju po novim pravilima i dobiju nov povratak poslije poraza. Medalje i rekordi ostaju.

## [1.10.0] – 2026-12-30

- Čuvari čaršije: kad kasu imaju bar dvije Suvenirnice, jedno dugme pokupi KM iz svih. Ima ga na mapi i u panelu
  Suvenirnice.
- Nadogradnja „Turistička tura“ umjesto novčića po mapi: 380 KM po talasu i još 25 KM za svaku drugu vrstu majstora u
  blizini, najviše 100 KM. Nepokupljeni novčići iz sačuvane partije isplate se odmah.
- Panel Suvenirnice piše tačnu zaradu, s turom i Sezonom.

## [1.9.0] – 2026-12-29

- Sevdah: pjeva se svojim glasom u mikrofon, a ne više prstom. Igra prati visinu glasa i pjesmu pomjeri prema pjevaču.
  Oktava se ne ocjenjuje, a kašnjenje mikrofona igra nalazi sama. Snimak se ne čuva i ne šalje.
- Sevdah: izbor „Preko zvučnika“ ili „Imam slušalice“ i jasna poruka kad mikrofon nije dozvoljen, zauzet ili ga nema.
- Sevdah: umjesto jedanaest starih pjesama sada je 16 poznatih, po žanrovima (naše i komšijske, za slavlje, znaju ih svi, za
  najmlađe). Raniji rezultati nisu brisani.
- Sevdah: najava pjesme stane i na položen telefon; ispravljena je linija ispod slova u uvodu.

## [1.8.0] – 2026-12-29

- Čuvari čaršije: nova četvrt Stari grad s mapama Bezistan, Vijećnica i Drvenija. Otvara se poslije dvije pobjede u
  Čaršiji. Na Bezistanu put ide ispod krova, pa tamo gađaju samo bliski majstori, a na Drveniji se račva pa spoji.
- Dva nova majstora s po osam nadogradnji: Kazandžija (otključava ga Obala Miljacke) i Harmonikaš (Bezistan).
- Nov boss Veliki pauk odnosi tornjeve na parking; vraćaju se za 150 KM ili na kraju talasa.
- Protivnici mogu biti „U civilu“ (nevidljivi) i „S termosicom“ (obnavljaju zdravlje).
- Stari grad ima svojih 50 talasa, među njima tematske: Smjena, Roj, Parada i Tajna služba.
- Najviše šest dugmadi sposobnosti odjednom, ostale otvara „+“. Zaključan toranj u traci kaže gdje se otključava.
- Priručnik je podijeljen po četvrtima i ne otkriva protivnike koje igrač još nije sreo.
- Lakše crtanje kad je na putu gužva: najteži trenutak je ispod 500.000 trouglova na svih šest mapa.
- Sofra na mapi s dva puta služi protivnike s oba puta. Amblemi patrole više ne nestaju poslije više partija.
- Plan za slojevite protivnike (`docs/plan-cuvari-carsije-slojevi.md`); izrada je sljedeća.

## [1.7.1] – 2026-12-29

- Čuvari čaršije: popravljeno da dodir na toranj u donjem dijelu ekrana na telefonu ponekad odmah proda toranj, kupi
  nadogradnju ili promijeni koga gađa. Panel se otvarao pod prstom, pa je isti dodir pogodio dugme u njemu.

## [1.7.0] – 2026-12-29

- Nova igra: Sevdah. Pjevaš prstom: melodija teče niz ekran kao svilena traka, a pjesma koju pogodiš procvjeta u vez.
- Deset narodnih pjesama iz Bosne i Hercegovine po zapisima Franje Š. Kuhača (Zagreb 1879–1881), među njima sevdalinka
  „Kolika je Jahorina planina“, i jedna nova, „Niz Miljacku“. Izvor piše uz svaku pjesmu.
- Melodiju nose naizmjenično glas i violina, uz saz; može i samo jedno. Svaku pjesmu možeš prvo poslušati. Sav zvuk pravi
  telefon, bez fajlova.
- Rang-lista po zbiru meraka, najbolji merak svake pjesme na nalogu i tri značke (migracija 0055).
- Test baze za Klikere ne pada kad kasnija migracija doda značke.

## [1.6.0] – 2026-12-29

- Čuvari čaršije: protivnici se lako razlikuju po boji, predmetu, veličini i hodu, a puna oprema je vidljiv oklop.
  Kad se pojavi nov protivnik, uz savjet se vidi i njegova slika. Priručnik opisuje kako koji izgleda.
- Čuvari čaršije: prije svakog talasa se vidi ko dolazi i koliko ih je.
- Čuvari čaršije: brzina ×3 i dugme „Sam pusti talase“, koje stane pred bossom i kad neko prođe. Oboje se pamti na uređaju.
- Čuvari čaršije: meni se otvara na mapi s nedovršenom partijom i piše dokle se stiglo. Priručnik objašnjava posebna
  pravila mapa.
- Čuvari čaršije, priprema za nove mape: svaka mapa je poseban paket (paket igre 138 → 86 KB), četvrti imaju svoje talase
  i otključavanje, a traka tornjeva se pomjera kad ih je više od pet. Talasi na postojećim mapama su isti.
- Plan proširenja Čuvara čaršije na 18 mapa i 12 tornjeva u sedam izdanja (`docs/plan-cuvari-carsije-prosirenje.md`);
  izdanje 1 je u ovoj verziji.

## [1.5.2] – 2026-12-29

- Način rada (igrač ne primijeti ništa): zadatak se commita u malim završenim cjelinama i spaja u `development` s
  `git merge --no-ff`, pa svi commiti ostaju u historiji. Verziju dobija commit spajanja, a `--squash` hook odbija.
- Na granama `claude/*` (cloud sesije) verzija se ne mijenja, kao ni na `igra/*`.
- Commit iz cloud sesije dobija vlasnika kao koautora (hook `commit-msg`).

## [1.5.1] – 2026-12-29

- Spojeno sve iz 1.4.3–1.4.14 (benchmark i „100 puta brže“) s Klikerima iz 1.5.0. Obje strane su rađene od 1.4.2, pa te
  verzije stoje ispod 1.5.0 iako nisu dio nje.
- Migracije 0053 (Slagalica) i 0054 (Klikeri) su na živoj bazi.

## [1.5.0] – 2026-12-29

- Nova igra: Klikeri. Krug kredom na asfaltu: povučeš prstom unazad, pustiš i izbiješ klikere iz kruga; prvi do sedam
  pobjeđuje. Protiv komšije u tri težine, 40 izazova u četiri dvorišta, dva igrača na istom telefonu i kesa s 24
  staklena klikera.
- Klikeri: dvije rang-liste, napredak izazova na nalogu i tri značke (migracija `0054_klikeri.sql`, mora se pokrenuti
  na bazi prije objave). Broj 0053 pripada nespojenom radu na Slagalici.
- Početni ekran: sličica i uvod za Klikere.
- Planovi i igrivi prijedlozi za još četiri igre: Lasta, Ćiro, Jamb i Udica (`docs/plan-nove-igre.md`).

## [1.4.14] – 2026-12-29

- Šestoboj: Slagalica je brža i igračima. Migracija 0053 je na živoj bazi, s 5.000 spremljenih kompleta slova, pa kraj runde
  „riječ“ više ne čeka pretragu rječnika.

## [1.4.13] – 2026-12-29

- Plan „100 puta brže“: upisani rezultati na pravom kodu (6 od 6 ciljeva) i šta nije dostignuto; „Šta je novo“ za igrače.

## [1.4.12] – 2026-12-29

- Šalter se brže otvara i pri ulasku kraće zastane: ljudi u redu i teksture okvira se prave po malo, ispod uvoda.

## [1.4.11] – 2026-12-29

- Prva posjeta: spremanje igara za rad bez interneta sačeka da se otvoreni ekran učita, pa se igra otvorena preko linka
  pojavi ranije.

## [1.4.10] – 2026-12-29

- Aplikacija se brže otvara: prva slika stiže skoro odmah (na sporom telefonu 0,5 s umjesto 2,2 s), a svaka igra se učita
  tek kad se otvori. Bez interneta igra nudi „Pokušaj ponovo“.

## [1.4.9] – 2026-12-29

- Ludi spust: scena iza ploče na kraju vožnje se smiri i stane, a na mapi 3D prikaz više ne radi u pozadini. Telefon se manje
  grije i troši manje baterije.

## [1.4.8] – 2026-12-29

- Čuvari čaršije: u pauzi se mapa više ne crta, a između talasa, dok ništa ne diraš, ide na 30 slika u sekundi. Telefon se
  manje grije i troši manje baterije.

## [1.4.7] – 2026-12-29

- Block Escape: „Savjet“ više ne zaledi ekran na teškim tablama. Traženje ide u pozadini, a za to vrijeme se može igrati;
  ako se tabla u međuvremenu promijeni, savjet se ne troši.

## [1.4.6] – 2026-12-29

- Block Blast više ne crta tablu 60 puta u sekundi dok igrač razmišlja: crta samo dok se nešto kreće (vučenje, brisanje,
  nova ladica, kraj igre). Manje troši bateriju i manje grije telefon; izgled je isti.

## [1.4.5] – 2026-12-29

- Block Blast: računanje nova tri komada je oko 100 puta brže, pa više nema sitnog zastoja kad se ladica napuni. Komadi
  su isti kao prije za istu partiju (provjereno na 23.228 tabli), pa sačuvane partije i dnevni izazov rade bez promjene.

## [1.4.4] – 2026-12-29

- Slagalica: riječ računara na kraju runde „riječ“ više ne traži cijeli rječnik nego čita spremljen red (pola sekunde →
  2 ms). Izbor riječi i težina su isti. Migracija `0053_slagalica_brzina.sql` **još nije primijenjena** na živu bazu.
- Test `scripts/sql-tests/slagalica.mjs` poredi nove riječi sa starom pretragom i provjerava da ih igrač ne može vidjeti.

## [1.4.3] – 2026-12-29

- Benchmark `node scripts/benchmark/pokreni.mjs`: mjeri logiku igara, bazu i preglednik i poredi ih s početnim stanjem.
- Plan za 100 puta brže igrice ([`docs/plan-100x.md`](docs/plan-100x.md)), s izmjerenom probom za svaki od šest ciljeva.
  U samim igrama i u bazi ništa nije promijenjeno.

## [1.4.2] – 2026-12-29

- Šalter: lišće na stablu u fascikli „Štele“ se crta cijelo. Lišće s lijeve strane grana bilo je dopola i punilo
  konzolu greškama.

## [1.4.1] – 2026-12-29

- Početni ekran: i prvi povratak iz igre se sada smanji u sličicu. Prije se poslije otvaranja aplikacije na početnom
  ekranu slika pri prvom povratku samo ugasila.

## [1.4.0] – 2026-12-29

- Nova igra **Sudoku** (`/sudoku`): 20 nivoa od lakog do majstorskog. Svaka težina ima svoju boju, a svaki nivo jedno
  rješenje do kojeg se dolazi bez pogađanja.
- Bilješke koje se same brišu, neograničeno poništavanje i savjet koji prvo objasni zašto broj ide baš tu.
- Tri zvjezdice za nivo bez greške i savjeta; uvijek su otvorena prva tri neriješena nivoa. Započeti nivo se nastavlja.
- Napredak je na nalogu, uz rang-listu po zvjezdicama i tri značke: „Kutija po kutija“, „Zvjezdani red“ i „Bez gumice“.
- Nivoe pravi i provjerava skripta `scripts/build_sudoku.mjs`.

## [1.3.1] – 2026-12-29

- Baza za novu igru Sudoku (migracija 0052): napredak po nivou, rang-lista po zvjezdicama i tri nove značke
  (ukupno 38). Upis samo preko funkcije `sudoku_sync`.
- Početni ekran: sličica i uvod za Sudoku, s novim izlazom u devet kutija. Igra stiže u sljedećoj verziji.

## [1.3.0] – 2026-12-27

- Ludi spust ima zvuk. Klizanje po ledu prati brzinu, skretanje i vjetar, u zraku led utihne, a svako sanjkalo
  zvuči drugačije.
- Kovanice zaredom idu uz ljestvicu, a 2 KM imaju svoje fanfare. Svoj zvuk imaju i ubrzivač, velika strmina, rampa,
  skok, doskok, pojačanja i udarci (snijeg, drvo, kamen, lim, grane, sijeno).
- Auta, tramvaj, autobus, traktor, ralica i skijaši se jave prije nego što pređu stazu.
- Okolina svakog od pet svjetova, Pahuljkov glas, trubači na cilju, zvjezdice, mapa i garaža.
- Zvukovi se crtaju jednom, u pozadinskoj niti (bez fajlova), i poštuju postavku zvuka. Skripta
  `scripts/ludi-spust-zvuk.mjs` ih mjeri i snima za slušanje.

## [1.2.0] – 2026-12-27

- Čuvari čaršije: novi izgled. Naslikano tlo, krovovi od crijepa, Miljacka koja teče, drveće od listova i novo
  svjetlo za dan, sumrak i noć.
- Trake zdravlja iznad oštećenih i jakih protivnika; boss ima i veliku traku s brojem.
- Zum mape do 3×: štipanje, točkić, dugmad + i − ili tipke; zumirana mapa se povlači.
- Tornjevi su veći i na postolju, svaka vrsta ima svoju boju, a kupljene nadogradnje su zlatne kugle na postolju.
  Dio tornja iza kuće vidi se kroz nju kao silueta.
- Animacije: hod vezan za pređeni put, točkovi, padovi, zamasi majstora, čestice, sposobnosti preko cijele mape i
  vatromet na kraju.
- Okrugla dugmad sposobnosti, sličice mapa u meniju i popravljen font na dugmadima.
- Scena je lakša za telefon: oko 100 umjesto 1.230 poziva crtanja i manje od 0,5 umjesto 1,8 miliona trouglova.
- Pravila, brojke, mape i sačuvane partije su iste.

## [1.1.0] – 2026-12-27

- Šalter čuva napredak na nalogu: igra se nastavlja na svakom uređaju na kojem je igrač prijavljen. Uređaj i dalje
  čuva prvi, pa igra radi i bez interneta, a zapis se pošalje kad se veza vrati.
- Kad je igrano odvojeno na dva uređaja, igrač bira na ekranu „Dva spisa“ s kojim nastavlja.
- Album na dnu piše kad je napredak zadnji put zaveden na nalog.
- Pet znački za Šalter (jedna tajna). Ono što je osvojeno od verzije 1.0.0 se priznaje pri prvom ulasku.
- Traži migraciju 0051 na bazi; bez nje napredak ostaje samo na uređaju.

## [1.0.1] – 2026-12-27

- Baza za napredak u Šalteru (migracija 0051): jedan red po igraču, upis samo preko funkcije `salter_sacuvaj`.
- Pet novih znački za Šalter u spisku (još ih igra ne javlja) i ikona pečata.

## [1.0.0] – 2026-12-27

- Nova igra **Šalter** (`/salter`): 3D igra o našoj birokratiji. Udaraš pečate, zapošljavaš rodbinu,
  kupuješ opremu i skupljaš štele od podruma u Varešu do Sarajeva.
- Šest mjesta: Vareš, Visoko, Neum, Trebinje, Banja Luka i Sarajevo. Svako ima svoje pravilo, izgled,
  stranke, grb i načelnika ili gradonačelnika.
- Kraj mandata: sjednica Predsjedništva, izborna noć i koalicioni pregovori, pa drugi mandat i
  (odbijena) penzija.
- Dok igrača nema, predmeti se skupljaju i šalteri malo zarade.
- Igra nema rang-listu. Napredak se za sada čuva samo na uređaju, a značaka još nema.
- Crta se samo onoliko kadrova koliko treba, da se telefon manje grije.

## [0.57.1] – 2026-12-27

- Launcher podržava igru bez rang-liste (`leaderboard: 'nema'`): nema trofeja, a adresa rang-liste vodi na igru.
- Uvod pri ulasku čeka da igra nacrta prizor (`data-ucitava`), pa se poslije njega ne vidi prazan ekran.
- Pripremljeni sličica na polici i uvod za Šalter; novi izlaz iz uvoda „roletna“ i iskre u obliku papira.

## [0.57.0] – 2026-12-24

- Ludi spust, popravljeno: krovovi, snijeg na njima, krošnje i sjene više ne trepere.
- Umjesto kestena skupljaju se kovanice od 1 KM i 2 KM koje izgledaju kao prave; ranije skupljeni
  kesteni ostaju u garaži kao marke. Bodovanje je isto.
- Vozila su rađena po pravim modelima: Golf 2, Fićo, Jugo, Stojadin, Mercedes, Niva, karavan, kombi,
  traktor, autobus, tramvaj i ralica. Ljepši su i snješko, sanduci, kamen, jelka, skijaš i rampa.
- Velike strmine u svakom nivou: ubrzanje preko 150 km/h, kratak let preko ruba i natpis „STRMINA!“.
- Jači osjećaj brzine: niža i šira kamera, sjajan led s tragovima, motke, kapije i zastavice uz stazu,
  snijeg koji se razvlači i brzina u km/h na ekranu. Uz „manje kretanja“ u uređaju kamera je mirna.
- Pet pojačanja: magnet, štit, raketa, dvostruke marke i leteći ćilim, s ikonama koliko još traju.
- Svih 50 nivoa je složeno iznova (skokovi preko auta, raskrsnice, grbe, više puteva); ID-jevi,
  zvjezdice i najbolji bodovi ostaju. Nove provjere: vidljivost prepreka, siguran doskok, lukovi.
- Življa okolina u svih pet svjetova: raznovrsnije kuće, dućani s natpisima, sijalice, prelazi i sitnice.
- Tehnički: oko upola manje poziva crtanja po sličici; novi fajlovi su opisani u CODEBASE.md igre.

## [0.56.0] – 2026-12-24

- Ulazak u igru ima samo jednu animaciju umjesto dvije: stari uvodi su izbačeni iz igara.
- Nova je bogatija i svoja za svaku igru: slova naslova, iskre i zvuk, pa se igra otkrije iza blokova,
  karte koja odleti, balona, kapije čaršije, vala snijega ili kruga oko mozga. Dodir je preskače.
- Isti uvod ima i igra otvorena linkom; poruka o cilju dnevnog izazova sačeka njegov kraj.
- Na pločici Slagalice piše ABC umjesto LAS.

## [0.55.1] – 2026-12-24

- Popravljeno: na iPhoneu (iOS 26 i noviji) ime, avatar i dugme Postavke na vrhu početne više ne bi
  trebali biti zamućeni; prostor oko sata je sada u boji neba.

## [0.55.0] – 2026-12-24

- Nova početna: Sarajevo u pozadini (tamna tema noć, svijetla jutro) sa žičarom koja polako vozi;
  mjehurići su uklonjeni.
- Sve igre stanu na jedan ekran: svaka pločica je mala scena igre s rekordom ili „Nastavi ▶“.
- Klik na igru: scena se raširi preko ekrana dok se igra učitava; Nazad je isto unazad.
- Kartica dnevnog izazova ima sedmicu kao ćilim; kad se izazov ispuni, pečat, „+10 XP“ i vatromet
  ili golubovi.
- Zaglavlje: pozdrav, nivo i XP traka. „Odjava“ je sada na profilu, uz „Promijeni lozinku“.
- Nivo, rekordi i avatar se pamte na telefonu, pa se vide odmah i bez interneta.

## [0.54.0] – 2026-12-24

- Dnevni izazov je sada jedna igra s konkretnim ciljem, isti za sve: 10 ciljeva ukrug (Block Blast,
  Block Escape, Soliter, Spider, Ludi spust), koliko god pokušaja, 5–15 XP za nivo. Zamjenjuje stari
  izazov (tri igre, ista podjela, jedan pokušaj).
- Početni ekran: kartica izazova s napretkom; `/dnevni` pokazuje ko je izazov ispunio danas i juče.
- Poslije partije: poruka „Dnevni izazov ispunjen! +10 XP“. Na profilu se bodovi za nivo zovu XP.
- Baza: migracija `0050_dnevni_cilj.sql` (primijenjena na živu bazu 2026-12-24).
- Plan i skica nove početne: `docs/plan-pocetna.md`, `mockups/pocetna.html`.

## [0.53.0] – 2026-12-19

- Block Blast: dnevni izazov — svi tog dana kreću od istih komada, jedan pokušaj dnevno („Kraj“
  ga zaključuje); rezultat ide na dnevnu listu, ne u rekorde.

## [0.52.0] – 2026-12-19

- Soliter: dnevni izazov u Klasičnom i Spideru — svi tog dana igraju istu podjelu, jedan pokušaj
  dnevno („Kraj“ ga zaključuje), Spider samo jedna etapa. Ulaz je traka „Dnevni izazov“ na
  početnom ekranu, a rezultat ide na dnevnu listu, ne u rekorde.

## [0.51.0] – 2026-12-19

- Dnevni izazov, zajednički dio: tabela dnevnih rezultata i dnevna rang-lista u bazi
  (migracija `0049_dnevni_izazov.sql`: jedan rezultat po igri i danu, samo danas i juče, bez
  skrivenih naloga).
- Traka „Dnevni izazov“ na početnom ekranu i stranica `/dnevni` (Danas / Juče, vrijeme do novog
  izazova); vide se tek kad neka igra dobije izazov.
- Rezultat izazova koji nije poslan čeka na telefonu i šalje se kasnije.

## [0.50.0] – 2026-12-19

- Zajedničko: **značke su uključene za sve.** Dodir na svoje ime gore lijevo otvara profil sa
  30 znački iz svih igara (bronza, srebro, zlato, podvizi i tajne), nivoom i avatarom; viši nivo
  otključava okvir avatara. Nalog i statistika su sad na profilu.
- Baza: migracija `0048_dostignuca_on.sql` postavlja početak brojanja — svi kreću od nule
  (napredak Block Escapea, Čuvara čaršije i Ludog spusta se broji cijeli).

## [0.49.6] – 2026-12-19

- Ludi spust: spisak znački (Sankaš, Zvjezdana staza, Puna garaža); igra javlja završene
  nivoe, zvjezdice i punu garažu. Značke su još isključene.

## [0.49.5] – 2026-12-19

- Čuvari čaršije: spisak znački (Čuvar, Talas za talasom, Zlatni čuvar); poslije sačuvanog
  napretka launcher ponovo provjeri značke. Značke su još isključene.

## [0.49.4] – 2026-12-19

- Block Escape: spisak znački (Putnik, Zvjezdano nebo); poslije sačuvanog napretka launcher
  ponovo provjeri značke. Značke su još isključene.

## [0.49.3] – 2026-12-19

- Slagalica: spisak znački (Šampion, U naletu, Društven, Rječnik, Prvi u grupi, Iz prve, Na
  dlaku); igra javlja dužinu riječi, Skocka iz prve i tačan broj, u dvoboju i u grupi. Značke
  su još isključene.

## [0.49.2] – 2026-12-19

- Soliter: spisak znački (Pasijans, Munja, Pauk, Bez kajanja); igra javlja pobjedu bez
  poništavanja i broj dobijenih etapa u Spideru. Značke su još isključene.

## [0.49.1] – 2026-12-19

- Block Blast: spisak znački (Majstor eksplozija, Još jedna partija, Lančana reakcija, Prvi
  prasak); igra javlja combo i čistu tablu. Značke su još isključene.

## [0.49.0] – 2026-12-19

- Zajedničko: pripremljene značke (dostignuća), nivo i profil igrača s avatarom — stranica
  profila s emajl značkama po igrama (bronza, srebro, zlato, podvizi i tajne), detalj značke,
  promjena avatara (ikonica, boja, okvir po nivou), avatar i nivo u zaglavlju i na
  rang-listama, poruka o novoj znački i novom nivou u igri. Još su isključene (prekidač u
  `src/lib/dostignuca.ts`); aplikacija izgleda kao prije.
- Baza: migracija 0047 (značke, vrijednosti iz igara, avatar, profil). Dok početak nije
  postavljen, značke se broje samo skrivenim nalozima, za probu.
- Plan dostignuća dopunjen Ludim spustom (30 znački).

## [0.48.0] – 2026-12-19

- Nova igra **Ludi spust** (`/ludi-spust`, u izradi): 3D sankanje. Pahuljko se praćkom izbaci na
  zaleđenu stazu i spušta kroz 50 nivoa u pet svjetova (mahala, čaršija, stari most, planina,
  bob-staza), svaki sa svojim nebom, okolinom i preprekama: rampe, korita, ubrzivači, auta,
  tramvaji i skijaši.
- Pečeni kestenovi se troše u garaži na 7 sanjkala (od najlon kese do sanki s raketom), svako s
  drugačijom vožnjom. Do ★★★ po nivou; rang-lista je zbir najboljih bodova svih nivoa (migracija
  `0039_ludi_spust.sql`, već pokrenuta u bazi).
- Još nisu urađeni dorada izgleda, zvuk i vibracija (koraci 8 i 9 u `docs/plan-ludi-spust.md`).
- Alat `scripts/ludi-spust-nivoi.mjs` slaže nivoe i snima rute autopilota (`--rute`); testovi
  nivoa ponavljaju rute, pa traju oko sekunde.

## [0.47.0] – 2026-12-19

- Soliter: novi zvukovi „Kristal“ (marimba i zvončići) u svim modovima, uz nove zvukove kad se
  karta okrene, kad uzmeš savjet i kad stignu novi savjeti.
- Soliter Spider: nova animacija između etapa „Put etapa“. Na kartici etape medalja dobijene
  etape zasja, bodovi se izbroje, žeton skoči na sljedeću etapu i stignu savjeti. Za novu etapu
  se karte skupe, promiješaju u dvije polovine i podijele. Dodir preskače animaciju.
- Soliter Spider: dobijena etapa donosi više savjeta: +2, +3, +4, a od 4. etape +5 (bilo +1).

## [0.46.0] – 2026-12-18

- Kartica igre pokazuje „Nastavi ▶“ kad imaš nedovršenu partiju (Block Blast, Soliter, Čuvari
  čaršije).
- Soliter: postotak pobjeda u statistici (Klasični i Tri karte; rezultat ≥ 1000 je pobjeda).
- Dokumentacija: `CODEBASE.md` usklađen s ovom verzijom (migracije 0041–0046, sljedeća slobodna
  0047).

## [0.45.4] – 2026-12-18

- Plan dnevnog izazova (Soliter i Block Blast, dnevna rang-lista) u `docs/plan-dnevni-izazov.md` —
  čeka odluke.

## [0.45.3] – 2026-12-18

- Plan dostignuća (bedževa) kroz sve igre u `docs/plan-dostignuca.md` — čeka odluke.

## [0.45.2] – 2026-12-18

- Block Blast (Eksplozija Blokova): provjera nedovršene partije za oznaku „Nastavi“
  (`savedRun.ts`).

## [0.45.1] – 2026-12-18

- Čuvari čaršije: provjera sačuvane partije za oznaku „Nastavi“ (`savedRun.ts`, bez učitavanja
  mapa).

## [0.45.0] – 2026-12-18

- Čuvari čaršije: izbor „Grafika: Visoka / Niska“ u meniju i pauzi pamti se na uređaju; niska
  grafika gasi sjenke, svjetla fenjera i dio efekata za slabije telefone.

## [0.44.0] – 2026-12-18

- Block Escape: dugme „Savjet“ pokazuje sljedeći potez (tri savjeta po pokušaju); nivo riješen uz
  savjet dobija najviše dvije zvjezdice, bodovi se ne mijenjaju.

## [0.43.1] – 2026-12-18

- Soliter: provjera nedovršene partije u svim modovima za oznaku „Nastavi“ (`savedRun.ts`).

## [0.43.0] – 2026-12-18

- Soliter: novi mod „Spider 2 boje“ — pik i srce; zajedno se prenose i slažu samo nizovi iste
  boje; svoj rekord i rang-lista.

## [0.42.0] – 2026-12-18

- Soliter: novi mod „Tri karte“ — iz špila se otvaraju po tri karte, sa svojim rekordom i
  rang-listom; izbor moda je u dvije kolone.
- Baza: migracija 0046 (igre `soliter-tri` i `soliter-spider-2`).

## [0.41.0] – 2026-12-18

- Slagalica: grupa i dvoboj imaju odvojen lični rekord i statistiku (Postavke: „Slagalica –
  Dvoboj“ i „Slagalica – Grupa“); rang-lista pobjeda ostaje zajednička.
- Baza: migracija 0045 (igra `sestoboj-grupa`; stari rezultati grupe prebačeni pod grupu).

## [0.40.0] – 2026-12-18

- Slagalica: dugme „Revanš“ na kraju dvoboja i grupne partije — isti igrači odmah igraju novu
  partiju, ostali ulaze jednim dodirom.
- Baza: migracija 0044 (`duel_revans`, `grupa_revans`, kolone `revans_id` i `revans_by`).

## [0.39.1] – 2026-12-18

- Igra može javiti da ima nedovršenu partiju (`GameModule.hasSavedRun`); kartica na početnom
  ekranu tada pokazuje „Nastavi ▶“.

## [0.39.0] – 2026-12-18

- Admin ekran u Postavkama (samo za Anesa): nova lozinka za igrača i sakrivanje naloga s
  rang-lista.
- Baza: migracija 0043 (tabela `admini`, `admin_je_li`, `admin_igraci`, `admin_sakrij`) i Edge
  Function `admin-lozinka` (README → „Admin ekran“).

## [0.38.0] – 2026-12-18

- Bolja statistika u Postavkama: Slagalica pobjede, porazi i neriješeno (po pravilima rang-liste),
  Block Escape broji riješene nivoe („nivoa“), a igra može dobiti i postotak pobjeda
  (`statsWinScore`).
- Baza: migracija 0042 (`get_my_duel_record`).

## [0.37.1] – 2026-12-18

- Igra s modovima i rang-listom po pobjedama (ili vlastitom) na kartici pokazuje vrijednost s
  rang-liste, a rang-lista nema tabove za modove (priprema za odvojene rekorde u Slagalici).

## [0.37.0] – 2026-12-18

- Rang-lista ima tabove „Ova sedmica“ i „Sve vrijeme“; sedmica počinje u ponedjeljak u 00:00 po
  sarajevskom vremenu. Block Escape i Čuvari čaršije ostaju samo „Sve vrijeme“.
- Baza: migracija 0041 (`get_weekly_leaderboard`, `get_weekly_duel_wins_leaderboard`; skriveni
  nalozi se preskaču).

## [0.36.0] – 2026-12-18

- Rezultat se ne gubi bez interneta: kad slanje ne uspije zbog veze (ili previše partija u
  minuti), rezultat se čuva na telefonu i šalje kad se veza vrati, pri pokretanju aplikacije ili
  poslije sljedećeg rezultata (`src/lib/pendingScores.ts`, `pendingSync.ts`).

## [0.35.10] – 2026-12-18

- Soliter (Spider): nove karte se mogu podijeliti i kad ima praznih kolona — padnu i na prazna
  polja; savjet više ne traži popunjavanje kolona prije dijeljenja.

## [0.35.9] – 2026-12-18

- Slagalica: ko preda dvoboj ili izađe iz grupne partije, ne dobija sačuvane bodove (predaja više
  ne može postati lični rekord).

## [0.35.8] – 2026-12-18

- Slagalica: poziv linkom — „Pošalji kod“ šalje i link (`/sestoboj?kod=ABCD`) koji otvara igru i
  odmah ulazi u sobu (prvo dvoboj, pa grupa); kod se zatim briše iz adrese.

## [0.35.7] – 2026-12-18

- Slagalica: novi opis na kartici igre — „Šest igara: dvoboj 1 na 1 ili grupa do 6 igrača.“

## [0.35.6] – 2026-12-18

- Slagalica: SQL testovi ponovo prolaze — asocijacije (broj setova iz podataka), Skočko (90 s / 25
  s iz `skocko.ts`), a kviz i grupne asocijacije više ne zavise od slučajnog izbora.

## [0.35.5] – 2026-12-18

- Slagalica: test rječnika više ne pada na vremenskom ograničenju kad se puste svi testovi
  (pogrešne riječi se skupe, pa jedna provjera).

## [0.35.4] – 2026-12-18

- Prijava vraća igrača na tačnu adresu, s upitom (npr. Slagalica s kodom sobe); vraća se samo na
  adrese unutar aplikacije.
- Na ekranu prijave piše „Zaboravio si lozinku? Javi se Anesu.“

## [0.35.3] – 2026-12-18

- Provjera verzije pri commitu sada radi i na Linuxu i Macu (i u sesijama u oblaku):
  `.githooks/pre-commit` je označen kao izvršni fajl, pa ga git više ne preskače.
- Commit koji mijenja samo `TODO.md` ne traži novu verziju i smije ići direktno na
  `development` (`scripts/check-version.mjs`, `CLAUDE.md`, `README.md`).
- `CODEBASE.md` usklađen s kodom (migracije, skripte, PGlite testovi, Slagalica s grupom);
  bilješke Solitera: migracija 0024 je primijenjena.

## [0.35.2] – 2026-12-18

- `TODO.md`: 20 novih zadataka iz pregleda aplikacije — 13 velikih (npr. rezultati bez
  interneta, sedmična rang-lista, dnevni izazov, revanš u Slagalici, Soliter po tri karte) i
  7 sitnih (npr. poziv linkom u Slagalicu, bodovi pri predaji, provjera verzije pri commitu).
  Samo dokumentacija.

## [0.35.1] – 2026-12-11

- TODO: plan za popravku testa rječnika Slagalice koji pada na vremenskom ograničenju kad se
  puste svi testovi. Samo dokumentacija.

## [0.35.0] – 2026-12-11

- Nova igra **Čuvari čaršije**: 3D tower defense na stvarnim ulicama Sarajeva (OpenStreetMap).
  Tri mape (Baščaršija, Ferhadija, Obala Miljacke), pet majstora s po dvije grane nadogradnji i
  dugmadima sposobnosti, 13 vrsta protivnika s bossovima, tri težine s medaljama, otključavanje
  mapa i tornjeva, nastavak započete partije, Priručnik, zvuk i uvod.
- Napredak se čuva i na nalogu; rang-lista po broju medalja, pa najvećem talasu (migracija 0040,
  primijenjena 2026-12-11).

## [0.34.5] – 2026-12-10

- Ludi spust: 3D probni nivo Mahale (`mockups/ludi-spust-3d.html`) i plan prebačen na pravi 3D (three.js). Samo dokumentacija; igra još nije u aplikaciji.

## [0.34.4] – 2026-12-10

- Dodan paket three.js za 3D igre (prvo za Ludi spust). Launcher se ne mijenja: 3D dio igre učitava se tek kad se igra otvori.

## [0.34.3] – 2026-12-10

- Ludi spust: plan nove igre sankanja (`docs/plan-ludi-spust.md`) i mockup izgleda s jednim igrivim probnim nivoom (`mockups/ludi-spust.html`). Samo dokumentacija; igra još nije u aplikaciji.

## [0.34.2] – 2026-12-10

- Dokumentacija: uklonjen opis stila „šareni bombončići“ iz README-a, CODEBASE.md i plana Solitera; izgled svake igre se dogovara posebno. Postojeći izgled igara se ne mijenja.

## [0.34.1] – 2026-12-10

- `TODO.md`: novi sitni zadatak za Soliter Spider — nove karte se mogu podijeliti i kad ima
  praznih kolona.

## [0.34.0] – 2026-12-10

- Rang-liste: nalozi za probu (npr. „tester“) se više ne prikazuju ni na jednoj rang-listi, a
  partija Slagalice u kojoj je igrao takav nalog ne daje pobjedu nikome.
- Početni ekran: kartica Slagalice pokazuje broj pobjeda („8 pobjeda“), a kartica Block Escapea
  nivo („Nivo 26“) — isto što i njihove rang-liste. Bodovni rekordi ostaju u Postavkama.
- Baza: migracija `0038_skriveni_nalozi` (tabela `skriveni_nalozi`, sve rang-liste preskaču
  skrivene naloge, nove funkcije `get_my_duel_wins` i `get_my_block_escape_furthest`). Već je
  primijenjena na bazu (2026-12-10), prije ovog izdanja; starim verzijama ne smeta.
- `CustomLeaderboard` dobija `loadMine()` (vrijednost prijavljenog igrača za karticu).
- README: kako sakriti nalog ili ga vratiti na rang-liste.

## [0.33.1] – 2026-12-10

- Novi fajl `TODO.md`: spisak velikih i sitnih zadataka s pravilima upisivanja (stavka se briše
  u commitu kojim se zadatak spaja u `development`).

## [0.33.0] – 2026-12-09

- Šestoboj, grupna igra: nove **Asocijacije** za 2–6 igrača — N rundi, svako jednom počinje kao domaćin; igra se redom po mjestima (otvori polje pa pogađaj; pogodak — igraš dalje 20 s, promašaj ili „Dalje“ — sljedeći igrač, 30 s). Kad je sve otvoreno, svako ima još jedan potez. Iznad table je traka „Red:“, igrač na potezu pulsira na semaforu, a domaćin runde ima krunu; bodovi dolete poslije svakog pogotka. Time je grupna partija puna: Slagalica ×2, Moj broj ×2, Skocko, Parovi, Ko ne zna ne zna i Asocijacije × N.
- Baza: migracija 0036_sestoboj_grupa_asocijacije (RPC grupa_asoc_open, grupa_asoc_guess, grupa_asoc_pass). Asocijacije ulaze u grupnu partiju tek s 0037_sestoboj_grupa_asocijacije_on (zamjenjuje 0035), koja se primjenjuje POSLIJE izdanja ove verzije na main.
- Zajednička tabla Asocijacija radi i s mjestima u grupi (dvoboj radi isto).

## [0.32.0] – 2026-12-09

- Šestoboj, grupna igra: novi **Parovi** za 2–6 igrača — isti parovi za sve, svako spaja na svojoj tabli redom odozgo (jedan pokušaj po pojmu, 2 boda po paru, najviše 16, 60 s). Za vrijeme runde se od drugih vidi samo napredak („5/8 · +8“), a na kraju runde se desna kolona posloži u tačne parove i pokaže lista svih igrača s pogocima i promašajima.
- Baza: migracija 0034_sestoboj_grupa_parovi (RPC grupa_parovi_pick; tuđi potezi su tajni do kraja runde). Parovi ulaze u grupnu partiju tek s 0035_sestoboj_grupa_parovi_on (zamjenjuje 0033), koja se primjenjuje POSLIJE izdanja ove verzije na main.
- Razvoj: svaki grupni sim ima svoj id (drugi sim na istoj stranici više ne ostaje bez poruka).

## [0.31.0] – 2026-12-09

- Šestoboj, grupna igra: novi **Skocko** za 2–6 igrača — svi pogađaju istu tajnu, svako na svojoj tabli (6 pokušaja, 90 s; pogodak iz 1.–4. pokušaja 20, iz 5. 15, iz 6. 10 bodova, bez 7. pokušaja). Za vrijeme runde se od drugih vidi samo napredak („3. pokušaj“, „u 3. · +20“), a na kraju runde se otkrije tajna i sve table, poredane po bodovima.
- Baza: migracija 0032_sestoboj_grupa_skocko (RPC grupa_skocko_guess i grupa_moje; tuđi pokušaji su tajni do kraja runde). Skocko ulazi u grupnu partiju tek s 0033_sestoboj_grupa_skocko_on (zamjenjuje 0031), koja se primjenjuje POSLIJE izdanja ove verzije na main.
- Dijelovi table Skocka iz dvoboja su izdvojeni da ih koristi i grupa (dvoboj radi isto).

## [0.30.0] – 2026-12-09

- Šestoboj, grupna igra: nova igra **Ko ne zna, ne zna** za 2–6 igrača — 15 pitanja (6 lakih, 6 srednjih, 3 teška), svi odgovaraju odjednom. Najbrži tačan +6 (isto vrijeme do ms → svi najbrži), sporiji tačan 0, netačan −3. Poslije pitanja se vidi ko je šta odgovorio i za koliko, na dvije decimale.
- Baza: migracija 0030_sestoboj_grupa_kviz (RPC grupa_kviz_answer, koraci pitanja kao u dvoboju, pitanje se zatvara čim svi odgovore). Kviz ulazi u grupnu partiju tek s 0031_sestoboj_grupa_kviz_on, koja se primjenjuje POSLIJE izdanja ove verzije na main.

## [0.28.0] – 2026-12-09

- Slagalica: nova **Grupna igra** za 2–6 igrača. Osnivač pravi sobu s kodom, ostali ulaze istim poljem kao za dvoboj, a partija kreće kad su svi spremni. Za sada 2× Slagalica i 2× Moj broj, bez domaćina: svi igraju istovremeno, najduža riječ (+6) i najbliži broj (10) boduju se svima koji ih imaju.
- Semafor s karticama za do 6 igrača (kartica se oboji i dobije pečat ✓ kad igrač preda), pregled runde poredan po mjestima, kraj s podijem. Pobjede iz grupe se broje u rang listi pobjeda (izjednačenje za prvo mjesto i prekinuta partija se ne broje).
- Baza: migracija 0029_sestoboj_grupe (tabele grupe, grupa_answers, grupa_secrets, RPC grupa_*; kodovi soba jedinstveni i među dvobojima). Zajednički prikaz Slagalice/Mog broja/zavjese izdvojen u view/shared.

## [0.27.0] – 2026-12-09

- Šestoboj, Asocijacije: 50 novih asocijacija o Sarajevu (ukupno 90) — Baščaršija, Grbavica, Trebević, Vijećnica, ćevapi i burek, Olimpijada '84, Koševo, Jala Brat, Dino Merlin, Bijelo dugme, Indexi, Mujo i Haso i druge.

## [0.26.10] – 2026-12-09

- Šestoboj, Parovi: 40 novih kompleta (ukupno 80), među njima šest muzičkih — izvođači i njihove pjesme (YU rok, velikani, novi hitovi, YU hitovi, Eurosong, svjetski izvođači).

## [0.26.9] – 2026-12-08

- Šestoboj Skočko: uneseni znak se briše i klikom na njega (ostali se pomjere ulijevo), uz dugme za brisanje.

## [0.26.8] – 2026-12-03

- Šestoboj, Asocijacije: odgovor se upisuje u samoj izabranoj koloni ili konačnom rješenju (umjesto kartice ispod table), a promašen pokušaj ostaje vidljiv u tom polju do sljedećeg poteza.
- Dodana Vercel Web Analytics (broj posjeta i pregleda stranica).

## [0.26.7] – 2026-12-03

- Šestoboj, Skočko: igrač na potezu ima 90 s za pogađanje (ranije 60 s), a protivnik za 7. pokušaj 25 s (ranije 15 s).
- Baza: migracija `0028_skocko_vrijeme.sql` (`_duel_play_seconds('sifra')`, `_skocko_extra_seconds`), mora se primijeniti prije objave.

## [0.26.6] – 2026-12-03

- Block Escape: animacija ulaska „Polijetanje“ – balon izroni iz oblaka, ime igre se složi od blokova, pa se oblaci razmaknu i otkriju mapu. Dodir je preskače; isključena uz „manje pokreta“.

## [0.26.5] – 2026-12-03

- Soliter: animacija ulaska „Lepeza asova“ – četiri asa padnu na sto, rašire se u lepezu i okrenu, pa odlete i otkriju izbor igre. Dodir je preskače; isključena uz „manje pokreta“.

## [0.26.4] – 2026-12-03

- Slagalica: animacija ulaska „Slaganje“ – pločice s imenom igre padnu i slože se u red, prođe zlatni talas, pa se zavjesa skupi u krug. Dodir je preskače; isključena uz „manje pokreta“.

## [0.26.3] – 2026-12-03

- Soliter Spider: na početku niza imaš 5 savjeta, a svaka dobijena etapa donosi još jedan; neiskorišteni savjeti se prenose u sljedeću etapu (ranije 10 po etapi). Započeti nizovi se pri učitavanju prevode na novo pravilo; bodovanje je nepromijenjeno.

## [0.26.2] – 2026-12-02

- Block Escape: rang-lista pokazuje nivo na kojem je igrač („Nivo 38“, „Sve završeno“) umjesto bodova; isti nivo dijeli mjesto, a unutar njega odlučuju zvjezdice pa bodovi.
- Baza: migracija `0027_block_escape_rang_nivoi.sql` (RPC `get_block_escape_leaderboard`), mora se primijeniti prije objave.

## [0.26.1] – 2026-12-02

- Rang-lista: igra može imati vlastitu rang-listu i sama birati kako se vrijednost prikazuje (osnova za rang-listu Block Escapea po nivou).

## [0.26.0] – 2026-12-02

- Nova igra **Block Escape**: 100 nivoa u kojima se blokovi izvode kroz vrata svoje boje, u pet
  svjetova (vrt, luka, čaršija, led, svemir) s novim dizajnom na svakih 20 nivoa. Prepreke: šine,
  zid s brojem, zvono i kapija, vrata koja mijenjaju boju i boja na podu.
- Izbor nivoa je mapa putovanja s balonom; zaključani svjetovi su pod oblacima, a mapa ima dan i noć.
- Zvjezdice za vrijeme i broj poteza; kad vrijeme istekne, nivo se može završiti za jednu zvjezdicu.
  Rang-lista broji zbir najboljih bodova po nivou. Napredak se čuva na uređaju i na nalogu.
- Nivoi: 6 ručnih uvodnih, ostali iz generatora; svaki je provjeren solverom
  (`node scripts/build_block_escape.mjs`). Nivoe nije odigrao čovjek.
- Baza: migracija `0026_block_escape.sql` (red u `games`, tabela `block_escape_progress`,
  funkcija `block_escape_sync`), mora se primijeniti prije objave.

## [0.25.0] – 2026-12-02

- Slagalica: rang-lista prikazuje ukupan broj pobjeda umjesto najboljeg rezultata. Broje se
  samo pobjede na bodove (predaja i neriješeno ne), uključujući i ranije odigrane partije.
  Lični rekord na početnom ekranu i u postavkama i dalje pokazuje bodove.
- Baza: migracija `0025_sestoboj_pobjede.sql` (funkcija `get_duel_wins_leaderboard`),
  primijenjena 2026-12-02.

## [0.24.0] – 2026-12-02

- Soliter: novi mod **Spider** (jedna boja, 10 kolona) s etapama u kojima se bodovi prenose,
  savjetima i posebnom rang-listom. Soliter sada počinje izborom moda; dosadašnja igra je mod
  „Klasični“, a njeni rezultati i sačuvane partije ostaju.
- Baza: migracija `0024_soliter_spider.sql` (red za Spider u `games`), primijenjena 2026-12-02.

## [0.23.5] – 2026-12-02

- Tehnička priprema: igra može imati modove s odvojenim rekordima, statistikom i rang-listama
  (kartice na rang-listi). Postojeće igre rade kao prije.
- Popravljeno: kasna greška pri čuvanju rezultata više ne poništava noviji, bolji rekord tokom igre.

## [0.23.4] – 2026-12-02

- Rang-lista može rangirati igrače po ukupnom broju pobjeda u dvobojima (opcija
  `leaderboard: 'wins'` u igri). Još nije uključena ni za jednu igru, pa se ništa ne vidi.

## [0.23.3] – 2026-12-02

- Plan za novu igru Block Escape (`docs/plan-block-escape.md`): pravila, prepreke, 100 nivoa,
  bodovi, čuvanje napretka i koraci izrade.
- Mockupi: tri prijedloga izgleda, od kojih je izabrano Putovanje (`mockups/block-escape.html`),
  i mapa putovanja za izbor nivoa (`mockups/block-escape-mapa.html`). Aplikacija je ista.

## [0.23.2] – 2026-12-02

- Novi način rada: svaki zadatak ima svoju granu `igra/*` i svoj folder (git worktree). Verzija i
  CHANGELOG se upisuju tek pri spajanju u `development` (`git merge --squash`).
- Provjera prije commita na granama `igra/*` odbija promjenu verzije i CHANGELOG-a. Provjere na
  `development` i `main` su iste kao prije. Aplikacija je ista.
- `.gitattributes`: rječnik uvijek ima LF, pa testovi Slagalice prolaze i u novom worktreeu na Windowsu.

## [0.23.1] – 2026-12-02

- Dokumentacija: bilješke o svakoj igri su u njenom folderu (`src/games/<igra>/CODEBASE.md`), a
  glavni `CODEBASE.md` opisuje samo zajednički dio.
- `CLAUDE.md`: granice između igara, zajedničkog koda i baze, da se na više igara može raditi
  istovremeno. Aplikacija je ista.

## [0.23.0] – 2026-11-30

- Block Blast: svi bodovi su pomnoženi sa 5 (polje 5, jedna linija 50, čista tabla 1500 + 3× bodovi brisanja).
- Stari rezultati se množe istim faktorom: rang-lista i rekordi u bazi (migracija `0023_slozi_bodovi_x5.sql`),
  lokalni rekord na uređaju i nedovršena sačuvana partija.

## [0.22.7] – 2026-11-30

- Postavke: dugme „Šta je novo“ ispod verzije otvara kratke novosti po verzijama. Prvo se vidi
  pet najnovijih, a ostale otvara „Prikaži starije“.

## [0.22.6] – 2026-11-30

- Početni ekran, prijava, postavke i rang-lista: ikonice u istom stilu umjesto emojija.
- Rang-lista: prva tri mjesta su u zlatnom, srebrnom i bronzanom krugu.
- Postavke: zvuk i vibracija imaju vidljive natpise.

## [0.22.5] – 2026-11-30

- Slagalica (najduža riječ): bodovi na kraju runde sada lete odvojeno: baza, bonus za dužu
  riječ (ili za domaćina), pa bonus prema računaru.
- Runda s bonusom prema računaru ima pauzu od 14 s umjesto 10 s, da se animacija stigne
  završiti (migracija 0022, primijenjena).

## [0.22.4] – 2026-11-30

- Block Blast i Soliter: emojiji su uklonjeni, a dugmad za novu igru i poništavanje imaju
  ikonice u istom stilu kao Slagalica.
- Block Blast: kraća poruka kad je rezultat blizu rekorda.

## [0.22.3] – 2026-11-30

- Slagalica: kod riječi iste dužine sada tačno piše „+6 domaćin“ umjesto „+6 duža riječ“.
- Kraći tekst i manje ponavljanja u svih šest mini-igara.
- Skocko: dugme uvijek piše „Potvrdi“, a aktivno je kad su izabrana sva četiri znaka.

## [0.22.2] – 2026-11-30

- Slagalica: kraći tekst u predvorju i prije rundi, bez ponovljenih naslova, uputa i oznaka.
- Dugme „Generiši“ se sada zove „Izvuci slova“ ili „Izvuci brojeve“.
- Predaja partije se potvrđuje u prozoru unutar igre.
- Poruke o greškama više ne pominju tehničke detalje, a poruka s kodom sobe je kraća.

## [0.22.1] – 2026-11-30

- Slagalica: emojiji su uklonjeni iz dugmadi, statusa i rezultata.
- Domaćin, mini-igre i tipke za miješanje i brisanje imaju nove ikonice u istom stilu.
- Sat prikazuje samo krug kad se vrijeme ne odbrojava.

## [0.22.0] – 2026-11-30

- Eksplozija Blokova: novi rekord sada ima pravo slavlje. Rezultat se utrkuje sa starim
  rekordom, blokovi slože krunu, pa krenu zraci, nova fanfara, konfete i vatromet.
- Kartica pokazuje za koliko je rekord bolji, uz pohvalu prema napretku.
- Dodir preskače korake, a kad slavlje počne, svaki dodir van dugmadi pali novi vatromet.
  Uz smanjene animacije prikazuje se mirna verzija.

## [0.21.1] – 2026-11-30

- `0021_soliter.sql` primijenjena na bazu prije objave, pa baza prihvata rezultate Solitera.
- Dokumentacija: ažurirani `CODEBASE.md` i plan za Soliter.

## [0.21.0] – 2026-11-30

- Nova igra: **Soliter** (`/soliter`). Klasična pravila s otvaranjem po jedne karte, dodir ili
  prevlačenje, poništavanje poteza, dugme „Završi“ i nastavak prekinute partije.
- Bodovi: karte na bazama i otkrivene karte, uz kazne za poništavanje i vraćanje karata u špil.
  Pobjeda donosi +1000 i bonus za brzinu, pa je uvijek iznad poraza. Lični rekord i rang-lista.
- Baza: `0021_soliter.sql` treba primijeniti **prije** objave; još nije primijenjena.
- Generator slučajnih brojeva je sada zajednički (`src/lib/rng.ts`). Algoritam je isti, pa
  sačuvane partije Eksplozije Blokova i dalje rade.

## [0.20.3] – 2026-11-30

- Eksplozija Blokova: tri komada koja se nikako ne mogu postaviti sada su izuzetno rijetka.
  Skoro svaka nova trojka ima barem jedno rješenje (nekim redoslijedom, uz brisanje linija).
  Ranije je to važilo samo na početku, pa je kasnije poraz često bio neizbježan.

## [0.20.2] – 2026-11-30

- Skocko je u partiji: `0019_skocko_on.sql` primijenjena na bazu nakon objave verzije 0.20.1.
  Nove partije imaju 11 rundi (Skocko × 2 poslije igre Moj broj).
- Dokumentacija: ažuriran spisak rundi u `CODEBASE.md` i plan za Skocko.

## [0.20.1] – 2026-11-30

- `0020_stage_points.sql` primijenjena na bazu: partije napravljene od sada pamte bodove po
  rundama. Ranije partije nemaju te podatke.

## [0.20.0] – 2026-11-30

- Šestoboj: novi kraj partije „Semafor“ — bodovi oba igrača po svakoj igri i ukupan rezultat.
  Vidi se ko je bolji u kojoj igri, a prikazane su i izjednačene, prekinute i neodigrane igre
  i negativni bodovi.
- Efektnija pobjeda: boja pobjednika preplavi semafor, padne medalja i polete konfete. Dodir
  preskače animaciju; poštuje se postavka „manje animacija“. Poraz je mirniji.
- Animacija se ne prekida kad protivnik napusti ekran, a zavjesa runde ne prekriva rezultat
  poslije predaje. Na telefonima 375 × 667 sve stane bez skrolanja.
- Baza: `0020_stage_points.sql` (bodovi po rundama) JOŠ NIJE primijenjena; do tada se vidi samo
  ukupan rezultat. Može prije ili poslije objave. Test: `scripts/sql-tests/bodovi-po-rundama.mjs`.
- Mockup s tri prijedloga: `mockups/sestoboj-kraj.html`.

## [0.19.0] – 2026-11-29

- Skocko: nova mini-igra, izgled „Karte na stolu“ (srce, pik, baklava, tref, zvijezda, kruna).
  6 pokušaja za 60 s, a ako domaćin ne pogodi, protivnik ima 7. pokušaj (15 s). Bodovi:
  20 (1.–4. pokušaj), 15 (5.), 10 (6. i 7.). Protivnik uživo gleda potvrđene redove.
- Skocko: animacije za ulaz, unos, brisanje, potvrdu, krugove, pogodak, prelaz na protivnika,
  otkrivanje rješenja i malo vremena; radi i tastatura (1–6, Backspace, Enter).
- Baza: `0018_skocko.sql` je primijenjena. `0019_skocko_on.sql` (Skocko ulazi u partiju) se
  pokreće tek NAKON objave. Test: `scripts/sql-tests/skocko.mjs`.
- Igra „Eksplozija Blokova“ se sada zove „Block Blast“ (adresa `/slozi` i rekordi ostaju isti).

## [0.18.2] – 2026-11-28

- `0017_auto_start.sql` primijenjena na bazu: Parovi, Asocijacije i Ko ne zna, ne zna kreću sami
  nakon 5 s, a kviz poslije zadnjeg pitanja odmah prelazi na sljedeću igru.

## [0.18.1] – 2026-11-28

- Moj broj: novi ekran rezultata „ljestvica“ — računar kao mjera na vrhu, ispod igrači poredani
  po blizini cilju (mjesto, izraz, rezultat, razlika ±, bodovi; domaćin označen krunom).

## [0.18.0] – 2026-11-28

- Šestoboj: Parovi, Asocijacije i Ko ne zna, ne zna kreću sami nakon 5 s (nema dugmeta „Generiši“
  — nema šta da se izvlači); Slagalica i Moj broj i dalje čekaju domaćina. Migracija
  `0017_auto_start.sql` (još nije primijenjena na bazu).
- Ko ne zna, ne zna: nema više ekrana „Tačni odgovori“ ni zbira na kraju — poslije zadnjeg
  pitanja odmah ide sljedeća igra.
- Parovi i Asocijacije: na pregledu runde uklonjene kartice „koliko je ko imao“ (parova, kolona).

## [0.17.4] – 2026-11-28

- Objavljeno (0.17.3 na `main`) i `0016_asocijacije_kviz_on.sql` primijenjena na bazu: nove
  partije imaju 9 rundi — Slagalica × 2, Moj broj × 2, Parovi × 2, Ko ne zna, ne zna,
  Asocijacije × 2.

## [0.17.3] – 2026-11-28

- Ko ne zna, ne zna: odigran pravi dvoboj preko servera u dva prozora (svih 10 pitanja, oba
  tačna skoro istovremeno, „Ne znam“, bez odgovora, ponovno učitavanje usred pitanja) — sve
  isto u oba prozora i u bazi.
- Popravljeno: kad je kartica preglednika skrivena, stara kartica pitanja, „−3“ i konfete više ne
  ostaju zaglavljeni na ekranu. Razlika u brzini ispod 0,1 s piše se u ms, a pravilo „−3“ s
  pravim minusom.

## [0.17.2] – 2026-11-28

- Ko ne zna, ne zna i Asocijacije spremni za partiju: u lobiju više nisu „uskoro“, a
  `0016_asocijacije_kviz_on.sql` (primjenjuje se tek nakon objave) pravi partiju od 9 rundi:
  Slagalica × 2, Moj broj × 2, Parovi × 2, Ko ne zna, ne zna × 1, Asocijacije × 2.

## [0.17.1] – 2026-11-28

- Ko ne zna, ne zna: migracija `0015_kviz.sql` i 315 pitanja primijenjeni na bazu (provjereno:
  sadržaj u bazi = `scripts/data/kviz.json`, klijent ne čita pitanja). Kviz još nije u partiji.

## [0.17.0] – 2026-11-28

- Ko ne zna, ne zna: ekran igre — uvod (❓ novčić, odbrojavanje, tačkice napretka), pitanje se
  otkuca, odgovori padnu kaskadno, odabir u boji igrača, „Ne znam“, tik i vibracija zadnje 3 s,
  otkrivanje (tačan zasija, pogrešan se trese, značke s vremenom), „+6“ leti / „−3“ pada,
  kartica izleti pri novom pitanju, pregled runde s 10 tačnih odgovora. Tastatura: 1–4 / A–D, 0 / N.
- Negativan zbir partije se u rezultate upisuje kao 0.
- Za razvoj: lažni server kviza s botom (`__sestoboj.debugKvizSim()`).
- Kviz još nije u partiji (čeka primjenu 0015 na bazu i objavu).

## [0.16.3] – 2026-11-28

- Asocijacije: polja pogođene kolone dobiju boju igrača koji ju je pogodio; kad igrač pogodi
  konačno rješenje, sva preostala polja i rješenja kolona se jedno po jedno otvore u njegovoj boji.
- Asocijacije: zatvorena polja su mentol-zelena (plava je boja drugog igrača).
- Popravka (sve igre s letom bodova): kad je aplikacija u pozadini, animacije stoje, pa je let
  „+N“ zapinjao i rezultat na tabli ostajao star. Sad se let završi najkasnije poslije svog
  trajanja, rezultat se uvijek vrati na pravi (najkasnije za 4 s), nova runda kreće od pravog
  rezultata, a tragovi leta i konfete se ne gomilaju.
- Asocijacije: odigran pravi dvoboj preko servera u dva prozora (dvije runde).

## [0.16.2] – 2026-11-28

- Ko ne zna, ne zna: plan (`docs/plan-kviz.md`), 315 pitanja u 10 kategorija
  (`scripts/data/kviz.json` → seed + `docs/kviz-pregled.md`), logika bodovanja (+6 brži tačan,
  0 sporiji tačan, −3 netačan) s testovima.
- Migracija `0015_kviz.sql`: pitanja i odgovori na serveru, brzinu mjeri server, svaki prelaz
  jedan UPDATE, sustizanje kad niko nije tu; testirano u PGlite (79 provjera). Još nije
  primijenjena na bazu i kviz još nije u partiji.

## [0.16.1] – 2026-11-28

- Asocijacije: migracija 0013 i 40 asocijacija primijenjeni na bazu (Asocijacije još nisu u
  partiji — to radi 0014 nakon objave).

## [0.16.0] – 2026-11-28

- Asocijacije: ekran igre — tabla s četiri kolone i konačnim rješenjem u sredini, otvaranje
  polja (okretanje), unos odgovora (ostaje pri dnu ekrana, ne gubi se dok kucaš), „Dalje ▶“,
  pogođena kolona u boji igrača s „+N“ koji odleti na tablu, promašaj se trese i vidi se šta je
  ukucano, pokušaji kad su sva polja otvorena, otkrivanje cijele table na kraju.
- Asocijacije još nisu u partiji: čekaju migraciju 0013 na bazi i objavu.
- Lobby: spisak igara se piše „A, B, C i D“.

## [0.15.2] – 2026-11-28

- Asocijacije (u izradi): migracija `0013_asocijacije.sql` — tabela asocijacija, skrivena
  tabla u `duel_secrets`, potezi na serveru (`duel_asoc_open`, `duel_asoc_guess`,
  `duel_asoc_pass`), rok po potezu, istek, bodovanje. Testirana u PGlite
  (`scripts/sql-tests/asocijacije.mjs`); još nije primijenjena na bazu.

## [0.15.1] – 2026-11-28

- Asocijacije (u izradi, još nisu u partiji): plan (`docs/plan-asocijacije.md`), prvih 40
  asocijacija (`scripts/data/asocijacije.json`, pregled u `docs/asocijacije-pregled.md`),
  provjera odgovora (bez kukica, oblici riječi) i logika runde s testovima.

## [0.15.0] – 2026-11-28

- Igra se sada zove „Slagalica“ (ime u `names.ts`).
- Parovi, početak runde: pitanje se otkuca, lijeva kolona padne kao domine, desna se okrene.
- Parovi, promašaj: crvena linija do pogrešnog pojma se nacrta, pukne i padne.
- Parovi, kraj runde: desna kolona klizne tako da je svaki tačan pojam u redu svog para, pa se
  nacrtaju linije (u boji igrača, isprekidano sivo za nespojene); zatim svaki spojen par pošalje
  „+2“ u bodove runde.
- Parovi: let „+2“ za svaki potez je brži, da ne kasni za igrom.
- Za razvoj: `__sestoboj.debugMessage(…)` šalje stanje istim putem kao prave poruke.

## [0.14.3] – 2026-11-28

- Popravljeno: igrač koji je prvi predao ponekad nije prešao na rezultate kad preda drugi.
  Baza „predao“ i rezultate upiše s istim vremenom, a igra je drugu poruku pogrešno smatrala
  ponovljenom (greška iz 0.14.0/0.14.1). Sad se preskače samo potpuno isto stanje.

## [0.14.2] – 2026-11-28

- Lagalica: migracija `0012_parovi_on.sql` je pokrenuta na bazi — partija je sada Slagalica × 2,
  Moj broj × 2 i Parovi × 2 (važi za nove dvoboje).

## [0.14.1] – 2026-11-28

- Lagalica: ekran se više ne crta ponovo kad se stanje nije promijenilo (provjera svakih 5 s,
  ponovljeni „na vezi“ signali) — nestalo je treperenje i ponovno „iskakanje“ slova u riječi.
  Pri dodavanju slova iskoči samo novo slovo.
- Bodovi runde lete sporije, a bonus u Slagalici dolazi jasno odvojeno poslije baze.
- Ako se igra ponovo učita na samom početku pregleda runde, bodovi se i dalje pokažu letom.
- (Dio ovih izmjena u `SestobojApp.ts` ušao je već u commit 0.14.0.)

## [0.14.0] – 2026-11-28

- Lagalica: nova mini-igra **Parovi** — ekran za spajanje 8 pojmova. Domaćin spaja redom,
  promašaj odmah preuzima protivnik, 12 s po potezu. Spojeni parovi dobijaju boju igrača i
  liniju, pogodak poskoči, promašaj se trese, a „+2“ odleti na tablu nakon svakog pogotka.
  Na kraju runde vide se svi tačni parovi i ko ih je spojio.
- Parovi ulaze u partiju tek kad se nakon objave pokrene `0012_parovi_on.sql`.

## [0.13.6] – 2026-11-28

- Migracija `0011_duel_spin_5s.sql` je pokrenuta na bazi: vrtnja slova i brojeva traje 5 sekundi.

## [0.13.5] – 2026-11-28

- Slot mašina (slova i brojevi) je sporija: sve se vrti oko trećine vrtnje, pa pločice staju jedna
  po jedna. Vrijeme se računa iz trajanja vrtnje u bazi; nova migracija
  `0011_duel_spin_5s.sql` produžava vrtnju s 3 na 5 sekundi (pokreće se ručno).
- Slagalica: bodovi idu u dva koraka — prvo „+N baza“ (dužina riječi) za oba igrača, pa
  „+N bonus“ pobjedniku runde, svaki put s letom do rezultata.
- Leteća pločica s bodovima ostaje unutar ekrana.

## [0.13.4] – 2026-11-28

- Parovi (Lagalica): migracija `0010_parovi.sql` i 40 kompleta parova primijenjeni na bazu.
  Partija se ne mijenja dok ekran za Parove ne bude objavljen.

## [0.13.3] – 2026-11-28

- Parovi (Lagalica): migracija baze `0010_parovi.sql` — kompleti parova i skriveni ključ,
  potez po potez na serveru (12 s po potezu, istek = promašaj), bodovi odmah nakon poteza.
  Parovi još nisu u partiji.

## [0.13.2] – 2026-11-28

- Parovi (Lagalica): logika runde — domaćin spaja redom odozgo, promašaj odmah preuzima
  protivnik, 2 boda po paru, 12 s po potezu; tipovi stanja runde i testovi.

## [0.13.1] – 2026-11-28

- Parovi (Lagalica): plan igre (`docs/plan-parovi.md`) i prvih 40 kompleta parova na 10 tema
  (`scripts/data/parovi.json`), uz test sadržaja, skriptu za SQL seed i pregled kompleta.

## [0.13.0] – 2026-11-28

- Lagalica: novi gornji panel „Dvoboj u bojama“ — svaki igrač u svojoj boji (ti uvijek lijevo),
  iznad je igra i runda, a vrijeme je krug u sredini koji se prazni (plav pri generisanju,
  crven pred kraj, zlatan na pregledu).
- Moj broj: nakon „Generiši“ brojevi se vrte kao slot mašina i staju jedan po jedan, a ciljni
  broj staje zadnji uz veći poskok.

## [0.12.1] – 2026-11-28

- Slagalica: slova se nakon „Generiši“ prvo vrte ~1,5 s, pa tek onda staju jedno po jedno.
- Nova runda iste igre: umjesto zavjese kratka traka „👑 Domaćin: ime · Runda N/M“, a kruna
  na tabli poskoči kod novog domaćina.
- Zavjesa broji igre, a ne runde (dvije Slagalice su „Igra 1“, Moj broj je „Igra 2 od 2“).
- Popravljeno: omotač animacija je dijelio ime klase s krunom domaćina.

## [0.12.0] – 2026-11-28

- Lagalica: prije svake igre ljubičasta „zavjesa“ s brojem igre, imenom i kratkim pravilom
  (npr. „Igra 1 od 2 · Slagalica · Složi najdužu riječ od 12 slova“).
- Slagalica: nakon „Generiši“ slova se vrte kao slot mašina i staju jedno po jedno, slijeva nadesno.
- Bodovi runde: zlatna pločica „+N“ iskoči kod pobjednika, leti do rezultata na tabli, prsnu
  konfete, a rezultat se odbroji do nove vrijednosti.

## [0.11.0] – 2026-11-28

- Eksplozija Blokova: 12 novih stilova blokova koji se smjenjuju nakon čiste table (ukupno 16):
  Zlato, Neon, Led, Pastel, Drvo, Mjehurići, Smaragdi, Crno-bijelo, Cigle, Lava, Srebro i Malina.
- Jednobojni stilovi (Zlato, Led, Drvo, Smaragdi, Cigle, Lava, Srebro, Malina) — svi blokovi iste boje;
  Pastel i Crno-bijelo preslikavaju boje, a konfete prate boju stila.

## [0.10.0] – 2026-11-28

- Nova mini-igra u Lagalici: **Slagalica**. Od 12 slova složi najdužu riječ za 60 sekundi
  (tapom na slova ili kucanjem). Dok slažeš, odmah piše „✓ riječ postoji“ ili „✗ nema u
  rječniku“. Na kraju runde vide se obje riječi, riječ računara i bodovi: slova + 6 za dužu
  riječ + 3 ili 6 bonusa prema računaru.
- Partija će biti Slagalica × 2 i Moj broj × 2, čim se nakon objave pokrene migracija
  0009_slagalica_on.sql.

## [0.9.4] – 2026-11-28

- Eksplozija Blokova: combo zvuk je oktavu niži i mekši (trokutasti umjesto kvadratnog tona),
  a i najveći combo više ne ide u piskave visine.
- Eksplozija Blokova: mala šansa za čistu tablu. Kad se tabla može potpuno očistiti s najviše
  tri komada, nova trojka u pola slučajeva sadrži baš te komade (ostatak je običan, pa priliku
  i redoslijed i dalje treba sam vidjeti). U simulaciji: oko 8 takvih prilika na 1000 poteza.
- Eksplozija Blokova: čista tabla mijenja stil blokova — Bombone 🍬 → Žele 🍮 → Kristali 💎 →
  Pikseli 👾 → … Preko table pređe sjajni talas koji pokaže novi stil, blokovi u ladici se
  okrenu kao karte, uz natpis „Novi stil“, zvuk i vibraciju. Stil se pamti na uređaju.
- Natpis „Učitavam… 🍬“ na vrhu igre više se ne vidi dok igra kreće; pojavi se samo ako
  učitavanje rekorda potraje duže od sekunde.

## [0.9.3] – 2026-11-28

- Slagalica (priprema): baza je spremna za mini-igru. Migracija 0007_slagalica.sql dodaje
  rječnik (tabela slagalica_words), generisanje 12 slova, riječ računara i bodovanje. Već je
  primijenjena na Supabase, a rječnik je uvezen (281 278 riječi, od toga 19 677 za računar).
  Partije i dalje igraju samo Moj broj dok ne bude gotov ekran za Slagalicu.
- Rječnik se može uvesti i jednim CSV fajlom (supabase/seed/slagalica_words.csv).

## [0.9.2] – 2026-11-28

- Eksplozija Blokova: animacija ulaska „Veliki prasak“. Logo igre se pojavi, nadima i trese, pa
  pukne u konfete sa žutim talasom (uz zvuk i kratku vibraciju). Polja table zatim iskaču od
  sredine prema ivicama, a rezultat i komadi dolete na svoja mjesta. Dodir bilo gdje preskače
  animaciju; ako je na telefonu uključeno smanjenje animacija, nema je.

## [0.9.1] – 2026-11-28

- Slagalica (priprema): igrač smije i druge oblike riječi (kuće, kući, pišem…). Dodano je
  ~239 000 oblika iz hunspella, pa igrači ukupno imaju ~281 000 riječi. Računar daje samo
  potvrđeni osnovni oblik (~19 700 riječi).
- Slagalica (priprema): logika igre i testovi: 12 pločica iz abecede od 30 slova (dž, lj i nj
  su jedna pločica), bodovanje (slova + 6 za dužu riječ + 3 ili 6 bonusa prema računaru,
  neriješeno ide domaćinu), „slabiji“ računar i generator slova.

## [0.9.0] – 2026-11-28

- Prijava: kad se prebacuješ između „Prijava“ i „Novi nalog“, žuta pilula klizne na drugi tab,
  kockice se „bace“ (skok i okret), a polja forme ulete jedno za drugim.
- Animacija ulaska nakon prijave: ladica s formom klizne dole, kockice se zavrte i uvećaju, a na
  početnom ekranu pozdrav i kartice igara ulete jedna za drugom.
- Lagalica ima opis na početnom ekranu: „Izazovi nekoga na 1v1 dvoboj u šest mini-igara.“

## [0.8.0] – 2026-11-28

- Novi izgled ekrana za prijavu: velike kockice koje lebde, šareni naslov i forma u „ladici“
  odozdo. Polja imaju ikonice, a dugme 👁️ prikazuje ili sakriva lozinku.

## [0.7.2] – 2026-11-28

- Slagalica (priprema): očišćen rječnik bosanskog jezika za buduću mini-igru, s ~42 000 riječi
  od 3 do 12 slova. OCR greške su izbačene ili popravljene uz pomoć hunspell rječnika, a
  vulgarne riječi su izbačene. Dodani su skripta, izvještaj i seed fajlovi za bazu.
- Izvorni PDF i JSON rječnika premješteni su iz `public/` u `scripts/data/` da ne završe u objavljenoj aplikaciji, i nisu u gitu.

## [0.7.1] – 2026-11-28

- Dvoboj, mini-igra s brojevima: pobjednik runde dobija 10 bodova, drugi 0. Pobjeđuje onaj ko je
  bliži traženom broju; ako su jednako blizu (isti broj), pobjeđuje domaćin runde. Tačan pogodak
  više ne donosi 20. Treba pokrenuti migraciju 0006_duel_broj_10_points.sql u Supabase.

## [0.7.0] – 2026-11-28

- Novi izgled početnog ekrana: pozdrav „Zdravo, ime! Šta igramo?“, veće kartice igara s logom koji
  „iskače“ iz kartice, opisom igre, rekordom i dugmetom „Igraj ▶“, te bombone koje plutaju u pozadini.

## [0.6.0] – 2026-11-28

- Nova igra: dvoboj uživo za dva igrača na dva telefona, u šest mini-igara (za sada je gotova
  mini-igra s brojevima, dvije runde). Soba se pravi s kodom od 4 znaka; igra počinje kad oba
  igrača pritisnu „Spreman sam!“. Bodove računa server, a odgovor protivnika se ne vidi do kraja runde.
- Svaka runda ima domaćina 👑 (runda 1 onaj ko je napravio sobu, runda 2 drugi igrač): domaćin
  pritisne „Generiši“, brojevi se 3 s vrte, pa kreće 90 s. Isti rezultat → bodove dobija domaćin.
- Animacija pobjednika (pehar, konfete), nastavak partije nakon osvježavanja stranice.
- Sva imena igre i mini-igara su u jednom fajlu (names.ts), sve boje mini-igara u colorway.css.
- Baza: nove migracije 0002–0005 (pokreću se ručno u Supabase SQL editoru, redom).

## [0.5.1] – 2026-11-28

- Postavke: nova sekcija „Nalog“ gdje prijavljeni igrač vidi svoje ime i može sam promijeniti
  lozinku (prvo se provjeri trenutna lozinka).
- Postavke: tema „Auto“ koja prati tamnu ili svijetlu temu telefona.
- Postavke: vibracija se može isključiti; Eksplozija Blokova to poštuje.
- Postavke: „Moja statistika“ — ukupno partija, a po igri rekord, broj partija i datum zadnje igre.
- Postavke: dugme „Provjeri ažuriranje“ i „Instaliraj na početni ekran“ (na iPhoneu uputa).
- Postavke: na dnu piše ko je napravio aplikaciju, s linkom na anesdjumisic.online.

## [0.5.0] – 2026-11-28

- Eksplozija Blokova: igra je na početku lakša i postepeno postaje teža. U početku često
  dolazi blok koji sigurno može obrisati red ili kolonu, sva tri bloka uvijek stanu na tablu,
  a veliki blokovi su rjeđi. Pomoć se kroz partiju glatko povlači, a kad je tabla jako puna,
  ponekad stigne i „spasilac“. Nedovršene partije se nastavljaju kao i prije.

## [0.4.2] – 2026-11-28

- Eksplozija Blokova: ekran se više ne pomjeri dole kad se ispod rekorda pojavi dugme
  „↻ Nova igra“ — mjesto za dugme je uvijek rezervisano.

## [0.4.1] – 2026-11-28

- Novi fajl CODEBASE.md: sažeta mapa koda, arhitekture i baze za AI agente; CLAUDE.md upućuje na njega.

## [0.4.0] – 2026-11-28

- Eksplozija Blokova: combo ×2 i više sada vibrira (više trzaja za veći combo) i blago drma tablu.
- Animirani kraj igre: komadi koji ne stanu trepere crveno, blokovi otpadaju s table, a rezultat se
  izbroji na kartici. Novi rekord dobija pečat, konfete i fanfaru; blizu rekorda piše
  „Još samo X do rekorda!“. Dodir preskače animaciju.
- Dugmad „Igraj ponovo“ i „Nazad“ rade tek nakon 0,6 s, da se nova partija ne pokrene slučajno.
- Novi zvukovi za kraj igre: „ne stanu“, padanje blokova i kucanje dok se rezultat broji.

## [0.3.1] – 2026-11-28

- Login stranica u bojama „Kockice“ (tamna tema): ljubičasta pozadina kao na ikoni, ikona iznad
  naslova, žuti aktivni tab i okvir polja, crveno dugme „Uđi“.

## [0.3.0] – 2026-11-28

- Eksplozija Blokova pamti nedovršenu partiju na uređaju (posebno za svakog igrača): nakon izlaska
  ili zatvaranja aplikacije igra nastavlja tačno gdje je stala — ista tabla, komadi, bodovi i combo.
- Novo dugme „↻ Nova igra“ usred partije, uz potvrdu; trenutni rezultat se tad upisuje kao
  završena partija.
- Trajanje partije broji samo vrijeme stvarnog igranja (pauza dok je aplikacija u pozadini).

## [0.2.2] – 2026-11-28

- Novi font **Baloo 2** u cijeloj aplikaciji i u tekstovima unutar igre; dio je aplikacije
  (bez Google servera) i radi i bez interneta.
- Nakon partije više ne izlazi obavijest „Rezultat sačuvan“ (greška pri čuvanju se i dalje prikazuje).
- Naslov „Anesove igrice“ na glavnom meniju ravnomjerno odmaknut od gornje trake.

## [0.2.1] – 2026-11-28

- Eksplozija Blokova: popup za kraj igre u tamnom stilu (tamna kartica, žuto-narandžasti rezultat,
  crveno dugme „Igraj ponovo“, zlatni naslov za novi rekord) umjesto pastelnih boja.

## [0.2.0] – 2026-11-28

- Nova ikona aplikacije: dvije kockice za igru na tamnoj pozadini.
- iOS sada dobija pravu PNG ikonu za home screen (`apple-touch-icon.png`, 180×180), jer SVG ne podržava.
- PWA manifest ima PNG ikone 192×192 i 512×512 (i za Android / maskable).

## [0.1.0] – 2026-11-28

Prva verzija launchera s jednom igrom.

**Launcher**

- Vite + React + TypeScript PWA (manifest, service worker, ikona); radi i kad je instalirana na telefon.
- Prijava samo korisničkim imenom i lozinkom (Supabase, interni email bez slanja pošte);
  gost režim kad Supabase nije podešen.
- Rang-lista po igri (top 50, najbolji rezultat po igraču) i lični rekord na kartici igre.
- Rezultati se čuvaju u pozadini; osnovna zaštita od varanja (granice rezultata i trajanja,
  RLS, najviše 10 rezultata u minuti).
- Ekran Postavke (⚙️): izbor teme (tamna po defaultu, svijetla se pamti na uređaju),
  prekidač za zvuk i prikaz verzije iz `package.json`.
- Kartica igre na početnom ekranu: tamno plava s logom i imenom igre.
- Vercel: sve rute vode na `index.html` (nema 404 na `/prijava`, `/slozi`).

**Igra „Eksplozija Blokova“** (`src/games/eksplozija-blokova/`, adresa `/slozi`)

- Logika igre: tabla, trojka komada, brisanje redova i kolona, bodovanje i combo (s testovima).
- Canvas prikaz u stilu šarenih bombončića, jače i zasićenije boje blokova.
- Prevlačenje prstom (komad lebdi iznad prsta), pregled postavljanja i isticanje linija koje će se obrisati.
- HUD s bodovima, rekordom i combo indikatorom; animacije brisanja, konfete, leteći tekst, vibracija.
- Bonus za čistu tablu: 300 + 3× bodovi za brisanje iz tog poteza.
- Zvukovi kroz Web Audio (bez fajlova), combo zvuk koji raste sa svakim većim comboom.
- Ekran za kraj igre s „Igraj ponovo“; lokalni rekord po igraču.
- Vlastiti SVG logo.
