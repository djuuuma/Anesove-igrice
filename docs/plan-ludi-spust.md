# Plan: nova igra „Ludi spust“ (`ludi-spust`)

Igra sankanja s nivoima za jednog igrača. Igrač se praćkom izbaci na zaleđenu stazu,
spušta se kroz grad i planinu, izbjegava prepreke, skače preko rampi i stiže do cilja. Za
pečene kestene otključava nova „sanjkala“: od najlon kese do sanki na raketni pogon.

**Status (2026-12-10):** nacrt za potvrdu. Mockup izgleda i jednog igrivog probnog nivoa je u
`mockups/ludi-spust.html`. Kod igre nije napravljen. Odluke su u §11.

## 1. Inspiracija i šta je naše

Uzor za **vrstu igre** je mobilna igra *Sled Surfers* (CrazyLabs, 2025). Preuzimamo
mehaniku: start praćkom, slobodno upravljanje lijevo–desno, traka napretka do cilja, rampe,
korita (half-pipe), pojačanja i otključavanje sanki. Ne pravimo kopiju te igre:

| Ne preuzimamo | Naše rješenje |
|---|---|
| pingvina kao junaka | **Pahuljko**, okrugli bijeli zec u vunenoj kapi i šalu s motivom ćilima. Šal se vijori i pokazuje brzinu |
| low-poly 3D, plavo podne nebo, realistični neboderi | 2,5D na canvasu, **ravna geometrijska ilustracija u bojama bosanske zime**: bijeli snijeg, plavi led, sivi kamen, smeđe drvo, bakar i bordo. Okviri, dugmad i zastavica cilja imaju motive ćilima. **Nebo se mijenja po svijetu** (jutro, zalazak, noć) |
| američki grad, vozovi, hidranti, pustinja s kaktusima | naši krajevi: mahala, čaršija, stari most, planina, stara bob-staza (§4) |
| diskove i gume kao sanke | **domaća sanjkala**: najlon kesa, tepsija, lavor, drvene sanke, guma od traktora… (§5) |
| ulaznice s pahuljom kao valutu, reklame, kupovine | **pečeni kestenovi** (zimska poslastica s ulice) koji se skupljaju na stazi; nema reklama ni kupovine |
| njihove nivoe i raspored prepreka | svi nivoi su naši, ručno složeni od dijelova staze (§4) |

Naziv „Ludi spust“ treba provjeriti prije eventualne objave izvan porodice. Slug se poslije
prvih rezultata ne mijenja.

## 2. Tok jednog nivoa

1. **Start (praćka).** Pahuljko stoji na sanjkalu između dva stuba s užetom. Igrač povuče
   prst prema sebi i pusti. Luk na vrhu pokazuje snagu 0–100 %. Snaga **„tačno“** (zelena
   zona 90–100 %, ne preko) daje +10 % početne brzine i iskrice. Prejako zategnuto (zadrži li se
   prst duže od 1,5 s na 100 %) uže popusti na 80 %, da igrač ne drži uvijek do kraja.
2. **Spust.** Brzina raste nizbrdo, a pada na ravnom, uzbrdo i u snijegu pored staze.
   Igrač vuče prstom lijevo–desno bilo gdje po ekranu; Pahuljko prati prst s malim kašnjenjem
   (osjećaj klizanja po ledu). Nema traka: kretanje je slobodno po širini staze.
3. **Traka napretka** desno, od 0 % do zastavice. Ne vidi se tajmer, ali se vrijeme mjeri za bodove.
4. **Kraj.** Na cilju: ★ do ★★★ (§6), kestenovi, dugme „Dalje“. Udarac u prepreku = pad
   (Pahuljko se zakotrlja u grudvu), nivo kreće ispočetka. Dugme za ponovni start je uvijek gore desno.

Nivo traje **35–70 s**. Nivo se ne može izgubiti zbog sporosti: kad brzina padne skoro na nulu
(npr. uzbrdo), Pahuljko se sam odgurne štapovima do najmanje brzine.

## 3. Elementi staze

| Element | Pravilo |
|---|---|
| **Led** | osnovna podloga, malo trenje |
| **Snijeg pored staze** | jače trenje; nije pad. Ograde na ivicama vraćaju igrača unutra |
| **Prepreka** (snješko, kombi, kiosk, sanke druge djece, golubovi koji polete) | udarac = pad. Hitbox je manji od crteža (oprost 20 %) |
| **Pokretna prepreka** (auto koje prelazi raskrsnicu, tramvaj, žičara) | ide po stalnom rasporedu; nivo je uvijek isti |
| **Rampa** | skok; u zraku nema upravljanja, osim blagog. Preskače prepreke iza rampe |
| **Korito (half-pipe)** | staza se savija u polucijev; vožnja uz zid ubrzava pri silasku. Preko ivice se ne može |
| **Ubrzivač** (strelice na ledu) | +30 % brzine na 2 s |
| **Kesten** | +1 kesten; nizovi kestenova pokazuju dobru putanju |
| **Zlatni kesten** | 3 po nivou, sakriveni (iza rampi, visoko u koritu); utiču na ★ |

## 4. Svjetovi i nivoi

**Prva verzija ima 50 nivoa u pet svjetova po 10.** Svaki svijet ima svoje nebo, okolinu i
jedan novi element.

| Svijet | Okolina | Nebo | Novo |
|---|---|---|---|
| 1 Mahala (1–10) | strme uličice, kuće s krovovima pod snijegom, parkirani kombiji, ćevabdžinica | jutro, ružičasto-narandžasto | upravljanje, prepreke, kestenovi |
| 2 Čaršija (11–20) | kamene ulice, kiosci, česma, golubovi | podne, mint-plavo | rampe, pokretne prepreke |
| 3 Stari most (21–30) | rijeka pod ledom, kameni lukovi, skok s mosta | zalazak, ljubičasto | dugi skokovi, ubrzivači |
| 4 Planina (31–40) | četinari, vikendice, žičara, skijaši | večer, plavo-zlatno | korito, uske staze |
| 5 Bob-staza (41–50) | stara betonska bob-staza s grafitima, šuma | noć, lampioni i zvijezde | dugačka korita, sve zajedno |

Nivo se slaže od **dijelova staze** (ravno, krivina, strmina, rampa, korito, raskrsnica) i
liste prepreka po udaljenosti. Nivoi su podaci u TypeScriptu, bez generatora na telefonu.
Test provjerava svaki nivo: postoji prolaz širine bar 1,5 Pahuljka kroz svaki red prepreka,
iza svake rampe ima mjesta za doskok, nivo traje u zadanim granicama pri srednjoj brzini.

## 5. Sanjkala

Kestenovi se troše samo na sanjkala. Svako se razlikuje i izgledom i osobinama (ne mnogo, da
nivo ostane rješiv s prvim):

| Sanjkalo | Cijena | Osobina |
|---|---|---|
| Najlon kesa | početno | prosječno |
| Tepsija | 150 | brža na ledu, teže skreće |
| Lavor | 300 | lako skreće, sporija |
| Drvene sanke | 600 | stabilne: snijeg pored staze manje usporava |
| Guma od traktora | 1000 | jednom po nivou preživi udarac (odbije se) |
| Korito-sanke „Bob“ | 1600 | jače ubrzava u koritu |
| Sanke s raketom | 2500 | pri startu 3 s raketnog ubrzanja (plamen iz dvije cijevi) |

Kapa i šal Pahuljka mijenjaju boju po sanjkalu. Nema nadogradnji po nivoima ni drugih valuta.

## 6. Bodovi, zvjezdice i rang-lista

- **Bodovi nivoa** = 1000 za cilj + 10 po kestenu + 200 po zlatnom kestenu + bonus za vrijeme
  (do 500, linearno između „sporog“ i „brzog“ vremena nivoa) + 100 za savršen start.
- **★** cilj · **★★** cilj i 2 zlatna kestena ili brzo vrijeme · **★★★** sva 3 zlatna i brzo vrijeme.
- **Rang-lista:** zbir najboljih bodova svih nivoa. Poslije svakog završenog nivoa igra
  pozove `onGameOver` s novim zbirom, pa radi postojeća lista `'best'` bez novog RPC-a.
  Migracija treba samo red u `games`. (Rezultat računa telefon, kao i u drugim igrama.)

## 7. Napredak

Otključani nivoi, ★ po nivou, najbolji bodovi, kestenovi i sanjkala čuvaju se u
`localStorage` (`igrice.ludi-spust.v1`, uz try/catch), radi i bez interneta i kao gost.
Napredak na nalogu (kao `block_escape_progress`) je prijedlog za drugu verziju (§11).

## 8. Ekrani

1. **Mapa svjetova**: jedna staza od mahale gore do bob-staze, nivoi kao krugovi uz nju, trenutni nivo sa zastavicom, ★ ispod.
2. **Garaža**: sanjkala na policama, cijena, osobina jednom rečenicom, dugme „Uzmi“.
3. **Nivo**: igra preko cijelog ekrana; gore lijevo kestenovi, gore desno postavke i ponovni start,
   desno traka napretka.
4. **Kraj nivoa**: ★, bodovi po stavkama, „Ponovo“ / „Dalje“.

Sav tekst je na bosanskom; ikone iz `lib/icons.ts`.

## 9. Tehnika

- **Prikaz:** canvas 2D s pseudo-3D projekcijom staze (segmenti koji se crtaju od daljine
  prema kameri, kao kod starih trkačkih igara). Krivine, strmine i nagib korita su osobine
  segmenta; prepreke i ukrasi su ravne slike (sprite) skalirane po udaljenosti. **Bez novih
  paketa** (nema three.js), pa nema promjene zajedničkog koda.
- **Slike:** crtaju se u kodu (oblici, prelazi boja) ili kao mali SVG-ovi u folderu igre,
  pretvoreni u slike pri pokretanju. Bez velikih PNG-ova, radi brzog učitavanja i rada bez interneta.
- **Logika odvojena od prikaza:** `logic/` (fizika, sudari, bodovi, nivoi, napredak) bez
  DOM-a, s testovima u vitestu; `view/` crta i čita dodir.
- **Fiksni korak fizike** 120 Hz, crtanje na `requestAnimationFrame`; ista vožnja daje isti
  rezultat bez obzira na telefon.
- **Zvuk** preko Web Audio (šuštanje leda raste s brzinom, skok, kesten, pad); poštuje
  `soundOn`. **Vibracija** pri padu i doskoku; poštuje `vibrationOn`.
- **Efekti:** linije brzine, pahulje, trag iza sanjkala, lagano drmanje kamere pri doskoku.
  Na slabijim telefonima manje čestica (mjeri se FPS prvih sekundi).
- Uspravno, safe-area, bez zumiranja, kao ostale igre.

### Dorada izgleda

Mockup (`mockups/ludi-spust.html`) je **grub nacrt**: pokazuje boje, oblike i raspored, ali ne i
konačan izgled. Igra se ne smatra gotovom dok ova dorada nije urađena i probana na telefonu:

- **Pahuljko:** na startu diše i mrda ušima; pri zatezanju praćke se skupi, pri izbacivanju se
  istegne; u krivini se nagne; u skoku podigne uši, pri doskoku se spljošti i odskoči; pri padu
  se zakotrlja u grudvu i otrese snijeg; na cilju skoči i mahne kapom.
- **Crteži:** dvije do tri nijanse po plohi i tanke tamnije ivice umjesto ravnih ploha; više
  vrsta kuća, auta i ukrasa u svakom svijetu; golubovi polete kad Pahuljko prođe.
- **Staza:** led s pukotinama i odsjajem, trag sanki iza Pahuljka, snježna prašina pri skretanju.
- **Nebo i svjetlo:** oblaci u slojevima, dim iz dimnjaka, prozori koji navečer trepere, sjene
  prepreka prema suncu.
- **Kestenovi:** pri uzimanju odlete do brojača; zlatni imaju sjaj.
- **Sučelje:** okviri s motivom ćilima dobiju rese; paneli ulaze animirano; zvjezdice se pale
  jedna po jedna, a bodovi se odbrojavaju; prijelazi mapa → nivo → kraj.
- **Mapa i garaža:** oblaci koji putuju, žičara koja vozi, Pahuljko koji ide do sljedećeg nivoa;
  izabrano sanjkalo se okreće na ćilimu.
- **Mjera:** 60 sličica u sekundi na srednjem telefonu.

## 10. Koraci izrade

1. Logika: staza od segmenata, fizika (nagib, trenje, upravljanje), sudari, praćka; testovi.
2. Prikaz staze i Pahuljka, upravljanje prstom; jedan probni nivo.
3. Rampe, korito, pokretne prepreke, ubrzivači, kestenovi.
4. Bodovi, ★, kraj nivoa, napredak, `GameModule` i red u `registry.ts`; migracija s redom u `games`.
5. Mapa svjetova i garaža.
6. 50 nivoa i test koji ih provjerava; izgled pet svjetova.
7. Dorada izgleda i animacija (§9 → „Dorada izgleda“), svijet po svijet, uz probu na pravom telefonu.
8. Zvuk, vibracija, efekti; završna proba na pravom telefonu.

## 11. Odluke za potvrdu

| Pitanje | Prijedlog |
|---|---|
| Naziv i adresa | **Ludi spust**, `/ludi-spust` |
| Junak | **Pahuljko**, bijeli zec u vunenoj kapi |
| Izgled | 2,5D canvas, ravna geometrijska ilustracija u bojama bosanske zime, motivi ćilima; bez three.js |
| Okolina | mahala → čaršija → stari most → planina → bob-staza |
| Broj nivoa | **50** u pet svjetova |
| Pad | nivo ispočetka (bez života i čekanja) |
| Valuta | pečeni kestenovi, samo za sanjkala |
| Rang-lista | zbir najboljih bodova po nivou |
| Napredak | na uređaju u prvoj verziji; na nalogu kasnije |

## 12. Nije u prvoj verziji

Beskrajni spust, dnevni izazov, trke protiv drugih igrača ili „duha“, trikovi u zraku,
uređivač staza, napredak na nalogu, reklame i kupovine.
