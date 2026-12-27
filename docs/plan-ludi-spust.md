# Plan: nova igra „Ludi spust“ (`ludi-spust`)

Igra sankanja s nivoima za jednog igrača. Igrač se praćkom izbaci na zaleđenu stazu,
spušta se kroz grad i planinu, izbjegava prepreke, skače preko rampi i stiže do cilja. Za
kovanice (KM) otključava nova „sanjkala“: od najlon kese do sanki na raketni pogon.

**Status (2026-12-19):** **Igra je u pravom 3D-u** (three.js); izgled je pokazao
igrivi probni nivo `mockups/ludi-spust-3d.html`. Prvi mockup `mockups/ludi-spust.html` (canvas)
ostaje samo za poređenje. Kod igre: urađeni su koraci 2–7 iz §10 (logika s testovima, 3D prikaz, svi elementi staze,
bodovi, ★, napredak i rezultat za rang-listu, mapa svjetova, garaža sa 7 sanjkala i 50 nivoa u pet
svjetova, svaki sa svojim nebom i okolinom). Zvuk i vibracija su gotovi
(korak 9); ostaje proba na pravom telefonu. Odluke su u §11.

## 1. Inspiracija i šta je naše

Uzor za **vrstu igre** je mobilna igra *Sled Surfers* (CrazyLabs, 2025). Preuzimamo
mehaniku: start praćkom, slobodno upravljanje lijevo–desno, traka napretka do cilja, rampe,
korita (half-pipe), pojačanja i otključavanje sanki. Ne pravimo kopiju te igre:

| Ne preuzimamo | Naše rješenje |
|---|---|
| pingvina kao junaka | **Pahuljko**, okrugli bijeli zec u vunenoj kapi i šalu s motivom ćilima. Šal se vijori i pokazuje brzinu |
| plavo podne nebo, realistični neboderi, njihove modele | **low-poly 3D napravljen u kodu, u bojama bosanske zime**: bijeli snijeg, plavi led, sivi kamen, smeđe drvo, bakar i bordo. Okviri, dugmad i zastavica cilja imaju motive ćilima. **Nebo se mijenja po svijetu** (jutro, zalazak, noć) |
| američki grad, vozovi, hidranti, pustinja s kaktusima | naši krajevi: mahala, čaršija, stari most, planina, stara bob-staza (§4) |
| diskove i gume kao sanke | **domaća sanjkala**: najlon kesa, tepsija, lavor, drvene sanke, guma od traktora… (§5) |
| ulaznice s pahuljom kao valutu, reklame, kupovine | **kovanice od 1 i 2 KM** koje se skupljaju na stazi (do decembra 2026. pečeni kestenovi); nema reklama ni kupovine |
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
4. **Kraj.** Na cilju: ★ do ★★★ (§6), kovanice, dugme „Dalje“. Udarac u prepreku = pad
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
| **Kovanica 1 KM** | +1 KM u garažu; nizovi kovanica pokazuju dobru putanju |
| **Kovanica 2 KM** (zlatna) | 3 po nivou, sakrivene (iza rampi, visoko u koritu); utiču na ★ |
| **Velika strmina** | nagib od 0,35 do 0,9: ubrzanje i do 44 m/s, na rubu kratak let; pred njom stoji znak i natpis |
| **Vozilo** | 10 vrsta po pravim modelima stoji na stazi; auto, tramvaj, autobus, traktor i ralica prelaze raskrsnicu |
| **Pojačanje** (1–3 po nivou) | magnet 8 s, štit do prvog udarca, raketa 3 s, dvostruke marke 10 s, leteći ćilim 4 s |

## 4. Svjetovi i nivoi

**Prva verzija ima 50 nivoa u pet svjetova po 10.** Svaki svijet ima svoje nebo, okolinu i
jedan novi element.

| Svijet | Okolina | Nebo | Novo |
|---|---|---|---|
| 1 Mahala (1–10) | strme uličice, kuće s krovovima pod snijegom, parkirani kombiji, ćevabdžinica | jutro, ružičasto-narandžasto | upravljanje, prepreke, kovanice |
| 2 Čaršija (11–20) | kamene ulice, kiosci, česma, golubovi | podne, mint-plavo | rampe, pokretne prepreke |
| 3 Stari most (21–30) | rijeka pod ledom, kameni lukovi, skok s mosta | zalazak, ljubičasto | dugi skokovi, ubrzivači |
| 4 Planina (31–40) | četinari, vikendice, žičara, skijaši | večer, plavo-zlatno | korito, uske staze |
| 5 Bob-staza (41–50) | stara betonska bob-staza s grafitima, šuma | noć, lampioni i zvijezde | dugačka korita, sve zajedno |

Nivo se slaže od **dijelova staze** (ravno, krivina, strmina, rampa, korito, raskrsnica) i
liste prepreka po udaljenosti. Nivoi su podaci u TypeScriptu, bez generatora na telefonu.
Test provjerava svaki nivo: postoji prolaz širine bar 1,5 Pahuljka kroz svaki red prepreka,
iza svake rampe ima mjesta za doskok, nivo traje u zadanim granicama pri srednjoj brzini.

## 5. Sanjkala

Marke se troše samo na sanjkala. Svako se razlikuje i izgledom i osobinama (ne mnogo, da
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

- **Bodovi nivoa** = 1000 za cilj + 10 po kovanici od 1 KM + 200 po kovanici od 2 KM + bonus za vrijeme
  (do 500, linearno između „sporog“ i „brzog“ vremena nivoa) + 100 za savršen start.
- **★** cilj · **★★** cilj i dvije kovanice od 2 KM ili brzo vrijeme · **★★★** sve 3 i brzo vrijeme.
- „Dvostruke marke“ i vrijednost kovanice od 2 KM donose više maraka u garažu, ali ne i bodova.
- **Rang-lista:** zbir najboljih bodova svih nivoa. Poslije svakog završenog nivoa igra
  pozove `onGameOver` s novim zbirom, pa radi postojeća lista `'best'` bez novog RPC-a.
  Migracija treba samo red u `games`. (Rezultat računa telefon, kao i u drugim igrama.)

## 7. Napredak

Otključani nivoi, ★ po nivou, najbolji bodovi, marke i sanjkala čuvaju se u
`localStorage` (`igrice.ludi-spust.v1.<igrač ili gost>`, uz try/catch), radi i bez interneta i kao gost.
Napredak na nalogu (kao `block_escape_progress`) je prijedlog za drugu verziju (§11).

## 8. Ekrani

1. **Mapa svjetova**: jedna staza od mahale gore do bob-staze, nivoi kao krugovi uz nju, trenutni nivo sa zastavicom, ★ ispod.
2. **Garaža**: sanjkala na policama, cijena, osobina jednom rečenicom, dugme „Uzmi“.
3. **Nivo**: igra preko cijelog ekrana; gore lijevo kovanice, gore desno postavke i ponovni start,
   desno traka napretka.
4. **Kraj nivoa**: ★, bodovi po stavkama, „Ponovo“ / „Dalje“.

Sav tekst je na bosanskom; ikone iz `lib/icons.ts`.

## 9. Tehnika

- **Prikaz:** pravi 3D u **three.js** (WebGL). Staza je traka uz središnju liniju sastavljenu od
  komada (dužina, skretanje, strmina), s presjekom korita i snježnim nasipima; okolina (kuće,
  ograde, drveće, brda) gradi se iz istih podataka. Svjetlo: nebo + sunce sa sjenom koje prati
  Pahuljka, magla na kraju vidika. Polazna tačka za kod je `mockups/ludi-spust-3d.html`.
- **Paket:** `three` i `@types/three` dodaju se kao posebna mala zajednička promjena
  (`igra/zajednicko-three`) prije koda igre. Igra učitava svoj 3D prikaz dinamičkim `import()`
  u `mount`, pa three.js ne ulazi u glavni paket launchera; service worker ga kešira za rad bez
  interneta (nikad s CDN-a).
- **Modeli i teksture:** low-poly modeli se grade u kodu (kutije, valjci, ikosaedri s ravnim
  sjenčenjem i bojama po vrhovima). Natpisi, ćilimi i strelice crtaju se na canvasu pri pokretanju.
  Bez 3D fajlova i velikih PNG-ova, radi brzog učitavanja.
- **Brzina:** statična okolina se spaja u veće mreže po dijelovima staze (120 m) i crtaju se samo
  dijelovi blizu Pahuljka; kestenovi su instance. Proba ima oko 260 hiljada trouglova i 135 poziva
  crtanja, a cilj za igru je do 150 hiljada i 80 (Pahuljko spojen u nekoliko mreža, jednostavnija
  daleka okolina). Ako FPS padne, igra sama isključi sjene pa smanji oštrinu.
- **Logika odvojena od prikaza:** `logic/` (fizika, sudari, bodovi, nivoi, napredak) bez
  DOM-a, s testovima u vitestu; `view/` crta i čita dodir.
- **Fiksni korak fizike** 120 Hz u koordinatama staze (dužina, bočni pomak, visina), crtanje na
  `requestAnimationFrame`; ista vožnja daje isti rezultat bez obzira na telefon.
- **Kamera:** prati iza Pahuljka, spusti se na start, na cilju ga obiđe; pri brzini se vidni ugao
  malo raširi, pri doskoku se lagano drmne.
- **Zvuk** preko Web Audio (šuštanje leda raste s brzinom, skok, kovanica, pad); poštuje
  `soundOn`. **Vibracija** pri padu i doskoku; poštuje `vibrationOn`.
- **Efekti:** pahulje, snježna prašina, iskre i konfete kao čestice; trag iza sanjkala.
  Na slabijim telefonima manje čestica (mjeri se FPS prvih sekundi).
- Uspravno, safe-area, bez zumiranja, kao ostale igre.

### Dorada izgleda

3D proba (`mockups/ludi-spust-3d.html`) već ima dio ovoga (Pahuljko diše, skupi se, nagne, zakotrlja
se u grudvu i maše kapom; sjene; sjaj zlatnih kestenova), ali je i dalje **nacrt**. Igra se ne
smatra gotovom dok ova dorada nije urađena i probana na telefonu:

- **Pahuljko:** na startu diše i mrda ušima; pri zatezanju praćke se skupi, pri izbacivanju se
  istegne; u krivini se nagne; u skoku podigne uši, pri doskoku se spljošti i odskoči; pri padu
  se zakotrlja u grudvu i otrese snijeg; na cilju skoči i mahne kapom.
- **Modeli:** više vrsta kuća, auta i ukrasa u svakom svijetu, s mekšim prelazima boja;
  golubovi polete kad Pahuljko prođe.
- **Staza:** led s pukotinama i odsjajem, trag sanki iza Pahuljka, snježna prašina pri skretanju.
- **Nebo i svjetlo:** oblaci u slojevima, dim iz dimnjaka, prozori koji navečer trepere, sjene
  prepreka prema suncu.
- **Kovanice:** uz magnet dolete do Pahuljka; zlatne imaju sjaj.
- **Sučelje:** okviri s motivom ćilima dobiju rese; paneli ulaze animirano; zvjezdice se pale
  jedna po jedna, a bodovi se odbrojavaju; prijelazi mapa → nivo → kraj.
- **Mapa i garaža:** oblaci koji putuju, žičara koja vozi, Pahuljko koji ide do sljedećeg nivoa;
  izabrano sanjkalo se okreće na ćilimu.
- **Mjera:** 60 sličica u sekundi na srednjem telefonu.

## 10. Koraci izrade

1. Zajednička promjena: `three` i `@types/three` u projekat (`igra/zajednicko-three`).
2. Logika: staza od komada, fizika (strmina, trenje, upravljanje), sudari, praćka; testovi.
3. 3D prikaz staze i Pahuljka (iz 3D probe), kamera, upravljanje prstom; jedan probni nivo.
4. Rampe, korito, pokretne prepreke, ubrzivači, kestenovi. *(Urađeno; od pokretnih prepreka zasad
   samo auto na raskrsnici, tramvaj i žičara dolaze sa svojim svjetovima.)*
5. Bodovi, ★, kraj nivoa, napredak, `GameModule` i red u `registry.ts`; migracija s redom u `games`.
   *(Urađeno; migracija `0039_ludi_spust.sql`.)*
6. Mapa svjetova i garaža. *(Urađeno: mapa s 50 mjesta, zaključani nivoi „stižu uskoro“; garaža
   sa 3D izlogom i 7 sanjkala, svako s vlastitim osobinama u fizici.)*
7. 50 nivoa i test koji ih provjerava; izgled pet svjetova. *(Urađeno: nivoe slaže alat
   `scripts/ludi-spust-nivoi.mjs` od obrazaca, a zadržava samo one koje autopilot pređe svakim
   sanjkalom; testovi po svijetu provjeravaju prolaze, doskoke, trajanje i ★★★. Novo po svjetovima:
   kiosk, tramvaj, kamen, rijeka s mostovima, jelka, skijaš, žičara, bala sijena, noć sa zvijezdama.)*
8. Dorada izgleda i animacija (§9 → „Dorada izgleda“), svijet po svijet, uz probu na pravom telefonu.
9. ~~Zvuk i vibracija~~ (gotovo, `src/games/ludi-spust/zvuk/`); ostaje završna proba na pravom telefonu.

## 11. Odluke za potvrdu

| Pitanje | Prijedlog |
|---|---|
| Naziv i adresa | **Ludi spust**, `/ludi-spust` |
| Junak | **Pahuljko**, bijeli zec u vunenoj kapi |
| Izgled | **odlučeno (2026-12-10):** pravi 3D (three.js), low-poly modeli u kodu, boje bosanske zime, motivi ćilima |
| Okolina | mahala → čaršija → stari most → planina → bob-staza |
| Broj nivoa | **50** u pet svjetova |
| Pad | nivo ispočetka (bez života i čekanja) |
| Valuta | kovanice 1 i 2 KM (KM), samo za sanjkala |
| Rang-lista | zbir najboljih bodova po nivou |
| Napredak | na uređaju u prvoj verziji; na nalogu kasnije |

## 12. Nije u prvoj verziji

Beskrajni spust, dnevni izazov, trke protiv drugih igrača ili „duha“, trikovi u zraku,
uređivač staza, napredak na nalogu, reklame i kupovine.
