# Plan: nova početna (zajedničko)

Početni ekran dobija Sarajevo u pozadini, sve igre na jednom ekranu i dnevni izazov sa sedmicom u
obliku ćilima. Skica: [`mockups/pocetna.html`](../mockups/pocetna.html) (otvara se dvoklikom; dugmad
na dnu mijenjaju temu, stanje izazova i cilj i puštaju slavlje; klik na pločicu otvara probni ulaz u
igru). Plan odobrio vlasnik 2026-12-24. Urađeno u verziji 0.55.0; kratka mapa koda
je u [`CODEBASE.md`](../CODEBASE.md) → „Home screen“.

## 1. Zašto

- Mjehurići su zadnji ostatak „bombončića“ i ništa ne znače.
- Na prvi ekran stanu dvije od šest igara (stranica je visoka oko 1650 px na telefonu).
- Dok se učitava, kratko piše „Nivo 1“ i „…“; bez interneta tako i ostane.

## 2. Raspored (375×812: sve stane bez skrolanja)

1. **Zaglavlje:** avatar, pozdrav s imenom („Dobro jutro / Dobar dan / Dobro veče“, granice u 5, 10 i
   18 h), nivo i XP traka; desno Postavke. Pozdrav više nema svoj red, pa se vidi pozadina.
   „Odjava“ je samo na profilu, uz „Promijeni lozinku“ (`AccountPanel`).
2. **Pozadina** se vidi oko 100 px između zaglavlja i kartice izazova (kartica počinje na 168 px).
3. **Kartica dnevnog izazova** (§4).
4. **Polica igara:** 2 kolone, od 900 px 3 kolone. Pločica je mala scena igre (§3a) s imenom i
   jednom oznakom: trofej i rezultat, koja otvara rang-listu (dodir 44 px). Započeta partija: žuto
   „Nastavi ▶“ i mali trofej. Igra koju igrač još nije igrao: „Još nisi igrao“. Ostatak pločice
   otvara igru.
   - **Soliter:** rekord moda koji je zadnji igran, s imenom moda („Spider 12.400“). Zadnji mod se
     pamti na telefonu; dok ga nema, pokazuje se mod s najviše bodova.

**Gost** postoji samo u verziji bez podešene baze: „Dobar dan!“, bez izazova, rezultata i trofeja.

## 3. Pozadina

Crta je `scripts/scena-pocetna.mjs` (isti seed = ista slika): zvijezde i mjesec ili jutarnje sunce,
daleke planine, Trebević s borovima, mahala na padinama, pa red čaršijskih krovova s katedralom,
sahat-kulom, džamijom, Sebiljem i Vijećnicom. Na telefonu se vide prve četiri znamenitosti, a na širem
ekranu i Vijećnica, stanice žičare i toranj. Boje su CSS varijable: tamna tema je noć s upaljenim
prozorima, svijetla jutro.

- **Žičara stalno i polako vozi:** tri crvene kabine gore i dvije svijetle dole, 120 s od stanice do
  stanice (oko 5 px u sekundi).
- Kabine su zasebni slojevi između dva mirna SVG-a i miče im se samo `transform`, pa se slika ne
  crta ponovo. Ništa drugo se u pozadini ne miče.
- Smanjene animacije (`prefers-reduced-motion`): kabine stoje raspoređene po užetu.
- U aplikaciji: `launcher/Scena.tsx`; skripta upisuje `launcher/scenaSlika.ts` i `scenaZicara.css`
  (oko 27 KB, 9 KB sabijeno), a skica ostaje kakva je odobrena. Mjehurići i njihov CSS se brišu.
- Iznad 1600 px ivice slike se stapaju s pozadinom.

## 3a. Pločice i ulaz u igru

Svaka pločica ima pozadinu igre i **junaka** koji viri preko gornje ivice. Junak ima jednu kratku
radnju (do 1,1 s):

| Igra | Scena | Radnja |
|---|---|---|
| Block Blast | tabla, žuti prasak, složene kocke | komad padne, donji red bljesne i nestane |
| Slagalica | mozak i pločice A-B-C | mozak poskoči, slova se okrenu |
| Soliter | zelena čoha, lepeza karata s ćilim-poleđinom | lepeza se skupi i raširi |
| Block Escape | brda, tabla s vratima, balon | vrata zasvijetle, balon se digne |
| Čuvari čaršije | Sebilj pred zalazak, krovovi | golubovi odlete i vrate se |
| Ludi spust | planine, Pahuljko na sankama | skok uz prašinu snijega |
| Sudoku | tabla od devet bijelih kutija, žuto polje | zadnji broj padne na mjesto, kutija zasvijetli |

- **Živa polica:** dok niko ne dira ekran, svake 4,5 s jedna vidljiva pločica odigra svoju radnju.
  Poslije dodira pauza od 4 s; ne radi ni dok je kartica u pozadini.
- **Klik:** pločica potone 5 px, pa se scena raširi preko cijelog ekrana (440 ms) i junak dođe u
  sredinu. Slijedi **uvod**, jedina animacija pri ulasku (igre više nemaju svoj): iza junaka se
  pojave nebo i zrake, odozdo se digne bliska slika, a slova naslova stignu jedno za drugim. Kad je
  igra spremna, junak odigra radnju uz udar, iskre i zvuk, pa se slika skloni i otkrije igru. Sve
  zajedno traje oko 2 s.

| Igra | Slova | Kako se otkrije igra |
|---|---|---|
| Block Blast | blokovi padnu i odskoče | ekran se raspadne u blokove |
| Slagalica | pločice se okrenu | krug se zatvori oko mozga |
| Soliter | podijeljene karte | cijela slika postane karta i odleti |
| Block Escape | drvene kocke doklize | balon odnese nebo, za njim oblaci |
| Čuvari čaršije | bakarne pločice se utisnu | otvori se rezbarena kapija |
| Ludi spust | slova pod snijegom dokližu | val snijega odnese sliku |
| Sudoku | bijela polja u kutijama po tri | devet kutija se raširi i redom ode |

- **Dodir** bilo gdje preskače uvod. **Nazad** je isto unazad i brže (oko 330 ms), i kad se pritisne
  na pola puta. Isto radi i dugme na kartici izazova.
- **U aplikaciji:** igra se učitava ispod uvoda. Ako do vrhunca (oko 1 s) nije spremna, slika je ekran
  za učitavanje, a poslije 1,2 s se pojave „Učitavam…“ i dugme Nazad. Igra otvorena linkom ili
  osvježena ima isti uvod, bez širenja s pločice; povratak s rang-liste ga nema.
- Scene su u `launcher/scene/<igra>.ts`; to je dio launchera i ne uvozi kod igre. Pločice su manje
  na ekranu užem od 350 px, a veće na visokom telefonu i od 900 px.
- Uvodi su u `launcher/uvod/<igra>.ts`, a izlazi u `launcher/uvod/izlazi.ts`.
- Smanjene animacije: bez radnji, širenja i uvoda, samo kratko pretapanje.

## 4. Kartica dnevnog izazova

`DnevnaKartica.tsx` ostaje, mijenja se izgled. Tekst cilja je iz baze, u najviše dva reda na 320 px
(provjereno za svih 10 ciljeva).

| Stanje | Izgled |
|---|---|
| nije igrano | boja igre, cilj, „Još nisi igrao danas“, „Budi prvi!“ ili „Ispunili: 3“, „Igraj ▶“ |
| u toku | traka i napredak („7.420 / 10.000“, „Najbrže 4:35“), „Ispunili: 3“, „Probaj opet ▶“ |
| ispunjen | mirna podloga, „Ispunjeno: 12.480“ (kod ciljeva s brojem partija samo „Ispunjeno!“), vrijeme do novog, „Ko je ispunio: 4“ |

„Ispunili“ i „Ko je ispunio“ vode na `/dnevni`; ostatak kartice u igru.

**Ćilim** na dnu kartice ima sedam dana, P–N:

| Dan | Izgled |
|---|---|
| ispunjen | utkan romb |
| propušten | tamna rupa s crticom |
| danas, neispunjen | žuti isprekidani romb |
| tek dolazi, ili prije `od` | blijedi isprekidani romb |

Podaci: `dnevni_izazov` (0050) vraća `sedmica` (moji ispunjeni dani u sedmici tog dana, npr.
`["2026-12-21"]`) i `od` (prvi dan kad je igrač mogao igrati izazov). Dan prije `od` nije propušten.
U `lib/dnevni.ts` ide `sedmicaIzazova(dan, sedmica, od)` s testovima, a `parseIzazov` čita nova polja
(zapis na telefonu bez njih = prazna sedmica).

**Slavlje**, jednom kad se izazov ispuni (kad se igrač vrati na početnu), oko 3 s:

| Element | Uloga | Kreće | Traje | Pokret | Odnos |
|---|---|---|---|---|---|
| traka i broj | uvod | 0 ms | 450 ms | napuni se, broj otkuca do rezultata | — |
| kartica | podrška | 470 ms | 300 ms | boja igre se pretopi u mirnu podlogu | čeka traku |
| pečat ✔ | **glavni** | 470 ms | 240 ms | padne na logo, logo se trzne | zajedno s karticom |
| romb na ćilimu | podrška | 730 ms | 0,6 s | tka se red po red | kreće s udarcem pečata |
| „+10 XP“ | podrška | 710 ms | 620 ms | u luku odleti do XP trake | kreće s udarcem |
| nebo | podrška | 710 ms | 2,5–3 s | noću vatromet iza krovova, ujutro jato golubova | kreće s udarcem |
| XP traka i avatar | podrška | 1330 ms | 500 ms | traka se napuni, avatar poskoči, „+10 XP“ uz nivo | kad XP stigne |
| odsjaj na ćilimu | ukras | 1310 ms | 800 ms | pređe jednom s lijeva na desno | poslije romba |

- **Ne miče se:** pločice (pažnja je na izazovu), naslov i dugme kartice (samo se pretope), žičara
  (vozi kao i inače).
- Ništa ne blokira dodir. Ako igrač ode s ekrana ili se stanje promijeni, slavlje se prekida i ostaje
  gotovo stanje. Uz smanjene animacije odmah stoji gotovo stanje.
- Nebo je jedno platno između zadnjeg i prednjeg sloja scene i briše se čim završi. Vatromet: 7 raketa
  po 84 iskre.
- Provjeriti na telefonu: da pečat i kretanje „+10 XP“ izgledaju kao jedan udarac i da vatromet na
  slabijem Androidu ne trza.

## 5. Zapamćeno stanje

- Nivo, XP, rekordi i avatar se pamte na telefonu po igraču i odmah pokazuju, pa se osvježe iz baze.
  Prvi put, bez zapisa, umjesto „Nivo 1“ stoji prazno mjesto.
- Kad je rekord porastao od zadnjeg otvaranja, broj jednom otkuca od starog do novog (0,6 s).
- Odjava briše zapis tog igrača.

## 6. Redoslijed rada

1. Zapamćeno stanje i zaglavlje s XP trakom.
2. Pozadina i žičara; mjehurići se brišu.
3. Polica 2×3 sa scenama i radnjama.
4. Kartica izazova s ćilimom i slavljem.
5. Ulaz iz pločice u igru.
6. Ulaz poslije prijave skratiti s 950 na oko 400 ms i ne ponavljati ga na sistemsko Nazad.

**Provjeriti:** 320×568, 375×812, 430×932, 1280 i 1920 px, obje teme, smanjene animacije, dugo ime
(20 znakova), iPhone sa zarezom, glatkoću i potrošnju baterije na slabijem Androidu.

## 7. Nije u ovoj verziji

- „3. mjesto ▲“ na pločici: traži novu funkciju u bazi.
- Pozadina koja prati doba dana ili vrijeme.
