# Plan: nova igra „Block Escape“ (`block-escape`)

Logička igra s nivoima za jednog igrača. Blokovi su zatvoreni na tabli. Igrač
ih prevlači po tabli i svaki izvodi kroz vrata njegove boje. Nivo je riješen kad su svi vani.

**Status (2026-12-02):** igra je napravljena (koraci 2–6 na grani `igra/block-escape-pravila`):
pravila, 100 nivoa, mapa putovanja, ekran nivoa, bodovi, napredak na uređaju i na nalogu i
migracija `0026`. Na zahtjev korisnika („napravi cijelu igru, pa spoji i objavi“) prihvaćeni su
svi prijedlozi iz §11. **Odstupanja od plana** su u §9 (najvažnije: nivoe nije odigrao čovjek i
igra nije probana na pravom telefonu).

## 1. Inspiracija i šta je naše

Slike su uzor za **vrstu igre**: pomjeranje blokova, izlaz po boji, table raznih oblika, vrijeme
i prepreke koje se otvaraju usput. Ne pravimo kopiju te igre:

| Ne preuzimamo | Naše rješenje |
|---|---|
| kockice s ispupčenjima i debeli ljubičasti okvir | blokovi bez ispupčenja; **dizajn se mijenja na svakih 20 nivoa** (§6) |
| strelice na izlazima i mrvljenje bloka | vrata u stilu dizajna, s istim znakom kao blok; blok se provuče kroz njih, a brojač pokazuje koliko ih je vani |
| novčiće, raketu, NLO, oznake težine | nema novčića ni kupovine pomoći; „Poništi“ i „Ispočetka“ su besplatni |
| raspored blokova i nivoe sa slika | svi nivoi su novi: ručno napravljeni ili iz našeg generatora |
| isti skup prepreka i njihov izgled | zid s brojem i zvono u našem stilu, uz **vrata koja mijenjaju boju** i **boju na podu** (§3) |

Naziv „Block Escape“ je opisan i lako je moguće da ga već koristi neka druga igra. Prije eventualne objave
u prodavnici aplikacija treba ga provjeriti. Slug se poslije prvih rezultata ne mijenja.

## 2. Osnovna pravila

- Tabla je mreža do **8 × 10** polja i ne mora biti pravougaonik. Blok zauzima 1–6 spojenih
  polja i **ne okreće se**. Pomjera se gore, dolje, lijevo i desno, nikad dijagonalno, i ne
  prolazi kroz zid, prepreku ili drugi blok.
- U jednom prevlačenju blok može skrenuti više puta. Ostaje na polju na kojem je pušten; nema
  klizanja do zida.
- **Izlaz:** vrata stoje na ivici table. Blok izlazi ako su ispunjena sva tri uslova:
  1. ima trenutnu boju vrata;
  2. cijela njegova širina (kod bočnih vrata visina) staje u otvor;
  3. kad se **cijeli** blok gura pravo napolje, svako njegovo polje do vrata prelazi samo preko
     slobodnog poda ili vlastitih polja. To je bitno za L-oblike, jer drugi blok može biti u udubljenju.
- Blok ne izlazi čim dodirne vrata. Igrač ga mora **povući kroz njih** (bar 0,35 polja preko
  ivice). Dok ga drži, vrata svijetle ako može izaći.
- **Potez** je jedno prevlačenje koje promijeni polje ili završi izlazom. Pomjeranje i izlaz u istom
  prevlačenju su jedan potez. Povratak na početno polje prije puštanja nije potez.

## 3. Prepreke

| Prepreka | Pravilo |
|---|---|
| **Šina** | Blok se pomjera samo vodoravno ili samo uspravno. Može izaći samo na toj osi. |
| **Zid s brojem** | Zatvara polja dok s table ne izađe N blokova, bilo koje boje. Zatim trajno nestane. |
| **Blok sa zvonom** | Kad izađe, trajno se otvara kapija označena zvonom. Igrač ništa ne nosi. Ako ih ima više, svaki par dobija svoj broj. |
| **Vrata koja mijenjaju boju** | Imaju 2–3 boje ukrug i prikazuju trenutnu i sljedeću. Boja se mijenja samo kad blok izađe **kroz ta vrata**. |
| **Boja na podu** | Kad se prevlačenje završi tako da bar jedno polje bloka leži na mrlji, blok dobija njenu boju i znak. Sam prolazak ne boji, a mrlja se ne troši. Nivo ima mrlje **samo jedne boje**. |

Zid s brojem i kapija su u kodu ista stvar, **prepreka** s uslovom „poslije N izlazaka“ ili „kad
izađe blok X“. Ni jedna ne može stajati na bloku.

**Redoslijed nakon poteza:** prvo izlaz, zatim brojači i kapije, pa promjena boje tih vrata.
Ako blok nije izašao, provjerava se boja na podu. Sve se dešava odjednom, prije sljedećeg unosa.

### Kad se igrač može zaglaviti

Na nivoima koji imaju samo **osnovna pravila, šine, zid s brojem i zvono**, rješiv nivo uvijek
ostaje rješiv. Pomjeranja se mogu vratiti, a izlasci i otvaranja samo oslobađaju prostor.
Igrač se zato može namučiti, ali ne i pokvariti nivo.

**Vrata koja mijenjaju boju i boja na podu** ovo namjerno mijenjaju: pogrešan redoslijed ili pogrešno obojen
blok može zatvoriti put do rješenja. Zato dolaze posljednji, uz objašnjenje i neograničen
„Poništi“. Igra ne tvrdi da nivo više nije rješiv, jer to ne provjerava na telefonu.

## 4. Nivoi

**Prva verzija ima 100 nivoa u pet svjetova po 20.** Svaki svijet ima svoj dizajn (§6) i uvodi nešto novo:

| Svijet | Novo | Tabla | Blokova |
|---|---|---|---|
| 1 (1–20) | boje, veličina vrata, L-oblici | 4×5 → 6×7 | 2–9 |
| 2 (21–40) | šine | 5×6 → 6×8 | 6–12 |
| 3 (41–60) | zid s brojem (od 1. nivoa svijeta), zvono (od 8.) | 6×7 → 7×9 | 8–14 |
| 4 (61–80) | vrata koja mijenjaju boju | 5×6 → 7×8 | 6–8 (vidi provjeru niže) |
| 5 (81–100) | boja na podu, na kraju i sve zajedno | 5×6 → 8×10 | 6–12 |

- **Ručno se pravi oko 25 nivoa:** kratki uvodni nivoi za svaku novost (osnovna pravila i pet
  prepreka) i završni nivo svakog svijeta. **Ostali dolaze iz generatora**, a ulaze tek kad ih čovjek odigra i odobri.
- Težina raste u talasima: poslije težeg nivoa ide lakši, a novi svijet počinje lakše. Uvodni
  nivo ima jednu rečenicu i animirani prst, bez dugog uputstva.
- **Otključavanje:** uvijek su otvorena prva **tri neriješena** nivoa, pa jedan težak nivo ne
  zaustavlja igru. Riješeni nivoi se mogu ponavljati.
- `id` nivoa (npr. `k1-03`) je trajan. Poslije objave se **ne mijenjaju** raspored, pravila, vrijeme
  ni ciljni broj poteza, da rezultati ostanu uporedivi. Novi nivoi idu samo na kraj. Ako
  objavljen nivo ima grešku koja se mora ispraviti, o rezultatima se odlučuje posebno.

### Zapis nivoa

Tabla se piše kao tekst, pa se vidi i u kodu i u pregledu promjena. Ilustracija formata:

```ts
{
  id: 'k2-01',
  map: ['AA.#',
        '.B.x',
        '.BCC'],            // veliko slovo = blok, malo = prepreka, . = pod, # = van table
  blocks: {
    A: { color: 'crvena' },
    B: { color: 'zuta', axis: 'v' },
    C: { color: 'crvena' },
  },
  doors: [                   // prvo polje uz vrata, strana, dužina, boje ukrug
    { at: [2, 1], side: 'down', len: 1, colors: ['zuta'] },
    { at: [2, 3], side: 'right', len: 1, colors: ['crvena', 'zuta'] },
  ],
  barriers: { x: { after: 1 } },  // zid s brojem; kapija: { block: 'A' }
  paint: null,               // { color, cells: [[r, c], …] }
  timeSec: 45,
  targetMoves: 4,
}
```

Boje su `crvena`, `narandzasta`, `zuta`, `zelena`, `tirkizna`, `plava`, `ljubicasta` i `bijela`.
`logic/level.ts` pri učitavanju provjerava cijeli zapis: spojenost svakog bloka, da su sva polja vrata na
ivici poda, preklapanja vrata i polja, postojeće blokove i boje, uslove prepreka, granice table
i jedinstven `id`.

### Solver i generator

Alati rade **samo na računaru**, ne na telefonu. Koriste ista pravila kao igra
(`logic/game.ts`), pa nema druge kopije pravila koja bi se mogla razlikovati.

- **Solver** kao jedan potez broji pomjeranje do bilo kog dostupnog polja, isto kao igra. Blokovi istog
  oblika, boje i osobina smiju se zamijeniti pri prepoznavanju istih stanja.
  - *Bez šarenih vrata i boje na podu* (`staged`): BFS do prvog mogućeg izlaska, zadrži taj
    izlazak, pa ponovi. Prema §3 ovo ne gubi rješenje, ali ne mora naći najkraće.
  - *Sa šarenim vratima ili bojom na podu* (`events`): blokovi se pomjeraju polje po polje, a
    svaki nepovratni događaj (izlazak, bojenje) se odmah proba do kraja; ako vodi u stanje bez
    rješenja, pretraga se vraća. **Siguran izlazak** (kroz vrata jedne boje, blokom čija boja i
    boja s poda nisu na šarenim vratima) je jedini nastavak, jer nikad ne zatvara put.
  - Testovi upoređuju obje pretrage s običnom pretragom svih stanja na stotinama malih nasumičnih
    nivoa, a poseban test čuva pravilo sigurnog izlaska (prvo pravilo je imalo grešku).
  - Granica je **broj stanja, ne vrijeme**, da rezultat bude isti na svakom računaru. Ako je
    solver dostigne, nivo je „nepoznat“ i ne ulazi u igru.
- **Generator** iz seeda (`src/lib/rng.ts`) pravi tablu, blokove, vrata i prepreke. Zatim
  odbacuje nerješive, prelake i vrlo slične table (i njihove odraze). Prepreka ostaje samo ako
  bez nje rješenje bude drugačije, inače je samo ukras.
- **Težina** se procjenjuje iz dužine rješenja, najdužeg niza poteza između dva izlaska,
  broja blokova koji odmah mogu izaći i broja pregledanih stanja. To je samo pomoć pri
  redoslijedu; konačnu ocjenu daje probno igranje.
- Za svaki nivo se čuva **provjereno rješenje**. Običan test ga ponovi kroz pravila igre i
  tako dokaže da je nivo rješiv, bez sporog solvera. Rješenja su u
  `levels/rjesenja.ts`; od 2026-12-18 ih aplikacija učitava tek za dugme „Savjet“ (§13).

**Provjera izvodljivosti (2026-12-02).** Privremeni probni solver za osnovna pravila, nasumične
table 6×7 s 5 boja i po jednim vratima za svaku, po 200 tabli, najviše 20 000 stanja po tabli:

| Blokova | Rješivo | Nerješivo | Nepoznato | Zanimljivo* | Najviše poteza | Ukupno |
|---|---|---|---|---|---|---|
| 8 | 200 | 0 | 0 | 32 | 18 | 0,3 s |
| 10 | 199 | 1 | 0 | 67 | 23 | 0,4 s |
| 12 | 180 | 20 | 0 | 123 | 36 | 1,3 s |
| 13 | 180 | 19 | 1 | 131 | 40 | 2,0 s |

\* Nađeno rješenje ima bar 4 poteza više nego što ima blokova, a do nekog izlaska treba bar 3 poteza. Ovo
nije ocjena zabavnosti. Broj poteza je iz nađenog rješenja i ne mora biti najmanji.

Dakle, kandidata za **osnovna pravila** ima dovoljno, a najveći posao je izbor i probno igranje.

**Korak 2 (2026-12-02): probni nivoi.** Privremeni generator je napravio po tri nivoa za svaku
vrstu, a pravi solver ih je provjerio (`node scripts/build_block_escape.mjs`). Svaki se zadržao
samo ako je rješiv, ima bar 3 poteza više nego blokova i ako se bez prepreke rješava drukčije.

| Vrsta | Najveća tabla | Blokova | Rješenje | Stanja | Vrijeme |
|---|---|---|---|---|---|
| osnove | 6×7 | 8 | 29 poteza | 525 | < 0,1 s |
| šine | 6×8 | 12 | 27 poteza | 5 716 | 0,4 s |
| zid s brojem | 7×9 | 11 | 23 poteza | 5 452 | 0,2 s |
| zvono | 7×9 | 11 | 21 potez | 13 487 | 4,8 s |
| šarena vrata | 7×8 | 8 | 17 poteza | 7 356 | 0,1 s |
| boja na podu | 8×10 | 12 | 38 poteza | 129 071 | 3,5 s |

- **Veličine iz tabele u §4 važe.** Za svijet 4 gornja granica je **8 blokova**: od nasumičnih
  tabli 7×8 sa šarenim vratima njih oko 60 % dostigne granicu od 150 000 stanja, pa ih generator
  odbaci. Nivoi s 9–10 blokova ulaze samo ako ih solver ipak riješi u koraku 5.
- Šine trebaju vrata u liniji bloka; generator ih tako i postavlja, inače su skoro sve table nerješive.
- Na najgušćim tablama 7×9 (zvono, 12–13 blokova) dokaz da tabla nije rješiva traje dugo, pa
  generator tamo koristi 9–11 blokova.
- Izgled tabli u ovom koraku nije ocjenjivan; probni nivoi služe samo za provjeru pravila i alata.

## 5. Vrijeme, zvjezdice i bodovi

**Sat odbrojava, ali ne prekida nivo.** Kad vrijeme istekne, igrač nastavlja bez sata i još može
osvojiti jednu zvjezdicu. Nema života, čekanja ni kazne za novi pokušaj.

| Zvjezdice | Uslov |
|---|---|
| ★ | svi blokovi su izašli |
| ★★ | i završeno je u zadanom vremenu |
| ★★★ | i broj poteza nije veći od ciljnog, bez savjeta (§13) |

```
preostalo = max(0, timeSec − aktivnoMs / 1000)
vrijeme   = floor(300 · preostalo / timeSec)                                (0–300)
potezi    = floor(200 · clamp((2 · targetMoves − potezi) / targetMoves, 0, 1))  (0–200)
nivo      = 500 + vrijeme + potezi                                         (500–1000)
UKUPNO    = zbir najboljih bodova po nivou
```

- **Primjer:** limit 120 s i cilj 12 poteza; završeno za 45 s u 15 poteza → 500 + 187 + 150 = **837** i ★★.
- **Rang-lista i rekord prikazuju UKUPNO.** Najviše je 100 · 1000 = **100 000**, pa `MAX_SCORE` ostaje
  isti. Riješen novi nivo donosi bar 500 bodova. Slabije ponavljanje nikad ne smanjuje UKUPNO.
- Najbolje zvjezdice i najbolji bodovi pamte se posebno i mogu biti iz različitih pokušaja.
- **Ciljni broj poteza** je `ceil(1,25 · dužina provjerenog rješenja)`. **Početni limit** je
  `20 s + 6 s po potezu tog rješenja`, zaokružen naviše na 15 s. Zatim se podešava
  probnim igranjem dok je nivo još u izradi; formula ne zamjenjuje tu provjeru.
- Sat kreće prvim prevlačenjem i radi samo dok je igra vidljiva. **Pauza potpuno sakrije tablu**,
  da ne služi za besplatno razmišljanje. Na ekranu piše koliko je vremena ostalo.
- **„Poništi“** je neograničen. Vraća cijelo stanje table (i boje, vrata i prepreke), ali ne
  vraća vrijeme i **ne smanjuje broj odigranih poteza**. **„Ispočetka“** pravi nov pokušaj:
  vraća tablu, a vrijeme i poteze postavlja na nulu. Nakon prvog poteza traži potvrdu.

## 6. Ekran i upravljanje

**Dva ekrana, bez novih ruta:** mapa nivoa, pa igra. Donji dio mape prikazuje izabrani nivo i
dugme „Igraj“ (ili „Ponovi“). Na početku je izabran započet nivo, s dugmetom „Nastavi“. Ako ga
nema, izabran je prvi neriješen nivo. Strelica launchera uvijek vodi na
početnu i prije toga sačuva partiju; dugme „Nivoi“ vraća na mapu.

### Mapa putovanja (`mockups/block-escape-mapa.html`)

- **Jedna duga mapa:** put počinje u vrtu na dnu i vodi kroz luku, čaršiju i led do svemira na
  vrhu. Svaki svijet ima šest crteža i svoju stazu. Stanice su blokovi tog svijeta, s brojem i zvjezdicama.
- **Balon** stoji kod prvog neriješenog nivoa, a zlatna staza vodi do njega. Poslije riješenog
  nivoa balon leti samo ako se prvi neriješen nivo promijenio. Nivoi riješeni preko reda
  prikazuju zvjezdice, ali ne pomjeraju balon.
- **Zaključan svijet je pod oblacima** i piše koliko nivoa treba do otvaranja. Svijet se
  otvara čim njegov prvi nivo uđe među tri otvorena (§4): kamera ode do njega, oblaci se
  raziđu, pa se kamera vrati. Kad balon stigne u novi svijet, pojavi se njegov naziv.
- **Dan i noć** prate temu aplikacije. Noću svijetle prozori, fenjeri, svjetionik, svici i polarna svjetlost.
- **Dodir** bira nivo, a drugi dodir iste stanice ili „Igraj“ ga otvara: tabla se širi iz
  stanice. Zaključana stanica se zatrese i pojavi se kratka poruka. Pet znakova na dnu vodi
  do svjetova i prikazuje napredak u svakom.
- **Igrač uvijek ima prednost:** prevlačenje prekida pomjeranje kamere, izbor drugog svijeta
  prekida i let, a napredak je sačuvan prije animacije. Poslije prekida je mapa odmah u tačnom stanju.
- **Brzina:** animacije rade samo u svijetu koji se vidi i u susjednom. U igri je svaki svijet poseban SVG, a
  daleki se uklanjaju iz prikaza. Stanice su prava dugmad od najmanje 44 px i na širini 320 px.
  Uz `prefers-reduced-motion` nema leta, kretanja kamere ni pokreta u pozadini.
- Novi svijet se dodaje na vrh mape, pa se postojeće stanice ne pomjeraju.

### Igra

```
 Nivoi      Nivo 23       [pauza]
 ⏱ 1:24     Potezi 7 / cilj 12
 ┌──────── vrata ────────┐
 │         tabla         │
 └──────── vrata ────────┘
       5 / 11 vani
 [Poništi]         [Ispočetka]
```

(Skica je samo raspored. U igri su SVG ikonice, ne emoji.)

- **DOM + SVG, ne canvas:** blokova je malo, oblici su oštri, a pomjeraju se preko `transform`.
  Svaki blok ima jednu konturu bez linija između polja.
- **Prevlačenje:** Pointer Events, `setPointerCapture`, `touch-action: none` na tabli i jedan
  aktivni prst. Blok prati prst **korak po korak kroz slobodna polja** i ide dalje samo dok se
  tako približava prstu. Brz pokret zato ne preskače zid, a blok sam ne obilazi prepreku. Na
  uglu prvo pokuša osu na kojoj je prst dalje, pa drugu. Crtanje između polja ne mijenja
  stanje igre; potez se upisuje tek pri puštanju ili izlasku.
- Na `pointercancel`, promjenu veličine ili skrivanje aplikacije nedovršeno prevlačenje se
  vraća na početak i nije potez. Pauza i prozori ne dozvoljavaju unos na tabli.
- **Veličina:** cijela tabla s vratima staje bez skrolanja na 320×568, i kad ima 8×10 polja.
  Polje je tada oko 34 px. Prihvata se i dodir malo pored bloka (bira se najbliži, do pola
  polja). Pored prsta se vidi cijeli blok. Dugmad su najmanje 44 px.
- **Boje:** najviše 8, a svaka ima i **svoj oblik znaka** na bloku i vratima (npr. kap,
  zvijezda, list, mjesec), pa se igra ne oslanja samo na boju. Ista je paleta znakova u obje teme.
- **Izgled: nov dizajn na svakih 20 nivoa.** Mijenjaju se materijal blokova, tabla, vrata i
  pozadina, ne samo boje. Pravila, raspored dugmadi i **znakovi boja ostaju isti**. Žele, lica i
  tegla su odbačeni. Izabran je prijedlog **Putovanje** iz `mockups/block-escape.html`:

  | Nivoi | Svijet | Blokovi |
  |---|---|---|
  | 1–20 | Vrt | cvjetne gredice |
  | 21–40 | Luka | splavovi |
  | 41–60 | Čaršija | ćilimi |
  | 61–80 | Led | sante leda |
  | 81–100 | Svemir | dijelovi svemirske stanice |

  Dizajn zavisi samo od broja nivoa. I kad se stari nivo ponavlja, ima svoj dizajn. Mapa
  povezuje svih pet, a kraj 20, 40, 60. i 80. nivoa najavljuje sljedeći. Svaki dizajn ima svijetlu i
  tamnu pozadinu ekrana, a sama tabla je ista u obje teme. Sljedećih 20 nivoa
  dobija nov dizajn. Objavljen dizajn se smije dotjerati jer ne mijenja rješenje ni bodove.
  CSS klase počinju sa `be-`, a boje ekrana su `--be-*` varijable.
- **Animacije:** blok klizi kroz vrata, zid s brojem i kapija nestaju, a obojen blok se pretopi u novu
  boju. Svi dizajni koriste iste pokrete. Na tabli svaka animacija traje najviše oko 650 ms, logika ih ne čeka, a uz
  `prefers-reduced-motion` promjena je trenutna. Zvuk je sintetizovan (Web Audio), a zvuk
  i vibracija poštuju postavke iz `ctx`.
- **Kraj nivoa:** zvjezdice, vrijeme, potezi, bodovi nivoa, novi UKUPNO i oznaka ako je nivo
  popravljen. Dugmad su „Sljedeći“, „Ponovo“ i „Nivoi“. Poslije zadnjeg nivoa je završni ekran kolekcije.
- **Pristupačnost:** dugmad i nivoi imaju `aria-label` (i broj zvjezdica), prozori vraćaju
  fokus, a sat se ne čita svake sekunde. Igranje table tastaturom nije u prvoj verziji.

## 7. Kod i čuvanje

Sve je u `src/games/block-escape/`. Ništa se ne uvozi iz druge igre, a zajednički kod se ne mijenja.

| Fajl | Uloga |
|---|---|
| `index.ts`, `block-escape.css`, `logo.svg`, `CODEBASE.md` | modul, izgled, logo i bilješke |
| `logic/types.ts` | tipovi nivoa, stanja i poteza |
| `logic/game.ts` | `initialState`, `reachable`, `canExit`, `applyMove`, `isSolved`; ne mijenjaju ulaz, a nedozvoljen potez daje `null` |
| `logic/level.ts` | čitanje i stroga provjera zapisa nivoa |
| `logic/score.ts` | bodovi, zvjezdice i UKUPNO na jednom mjestu |
| `logic/progress.ts` | spajanje napretka, otključavanje i lokalni zapis |
| `logic/run.ts` | započet nivo: čuvanje, provjera i ponavljanje poteza |
| `logic/solver.ts` | za alate i testove; aplikacija ga učitava samo za savjet (§13) |
| `logic/savjet.ts` | savjet za sljedeći potez iz provjerenog rješenja (§13) |
| `levels/` | `index.ts` s trajnim redoslijedom, kasnije pet fajlova s nivoima; `probni.ts` = 18 probnih nivoa |
| `levels/rjesenja.ts` | provjerena rješenja (generiše skripta); čitaju ih testovi i savjet |
| `net/progress.ts` | sinhronizacija preko `src/lib/supabase.ts` i `withTimeout` |
| `view/BlockEscapeApp.ts` | životni ciklus, ekrani, sat, čuvanje i kraj nivoa |
| `view/themes/` | pet dizajna; svaki crta pod, blokove i vrata, a izbor zavisi samo od broja nivoa |
| `view/boardView.ts`, `view/layout.ts`, `view/drag.ts` | SVG tabla; čista računica veličine i prevlačenja |
| `view/map/` | mapa: raspored staze (čista računica s testovima), pet crtanih svjetova, kamera, balon i oblaci |
| `view/sounds.ts`, `view/icons.ts` | zvuk i ikonice samo ove igre |
| `scripts/build_block_escape.mjs` | provjerava nivoe i piše rješenja; u koraku 5 i kandidate i `docs/block-escape-pregled.md` |

Skripta učitava TypeScript pravila preko Viteovog `ssrLoadModule` (`configFile: false`), pa nije
potreban novi paket. Proba na postojećoj logici Solitera je uspjela (2026-12-02). Kandidati idu u
`scripts/data/block-escape/` i ne ulaze u build dok nisu odobreni.

```ts
type Pos = readonly [row: number, col: number];
type Move =
  | { t: 'move'; block: string; to: Pos }
  | { t: 'exit'; block: string; from: Pos; door: number };   // from = dostupno polje prije izlaza

interface State {                       // nizovi idu redom blokova i vrata iz nivoa
  pos: (Pos | null)[];                  // null = izašao
  colors: ColorId[];
  doorTurn: number[];                   // izlasci kroz vrata; boja = colors[turn % broj boja]
}
```

Broj izašlih i otvorene prepreke računaju se iz `pos`, da nema dva zapisa iste stvari.

**Lokalno** (`<id>` = `playerId` ili `gost`; svaki pristup je u `try/catch`):

- `block-escape.progress.<id>`: `{ v, levels: { [id]: { stars, points } } }`. Pri čitanju se
  svaki zapis posebno provjeri. Nepoznat `id` se čuva, ali se ne računa, da stara verzija aplikacije ne obriše
  napredak iz novijih nivoa.
- `block-escape.run.<id>`: `{ v, levelId, levelHash, moves, madeMoves, activeMs }`. Stanje se dobija
  ponavljanjem poteza. Odbija se zapis s drugim hashom nivoa, nedozvoljenim potezom, već riješen
  ili s `madeMoves < moves.length`. Otvaranje drugog nivoa traži potvrdu prije nego što ga zamijeni.
- Čuva se poslije svakog poteza, poništavanja, skrivanja aplikacije i u `destroy()`. `destroy()` uz to
  gasi slušaoce, sat, animacije, `ResizeObserver` i zvuk.

### Napredak na nalogu

Postojeća tabela `scores` čuva samo UKUPNO. Iz nje se ne vidi koji su nivoi riješeni, pa bi
igrač na novom telefonu počeo ispočetka. Zato **prva verzija čuva napredak i u bazi**:

- Igra odmah radi s lokalnim napretkom. Sinhronizacija ide u pozadini pri otvaranju, poslije svakog
  riješenog nivoa i kad se veza vrati (`online`), najviše jedan zahtjev u isto vrijeme. Promjene
  nastale tokom zahtjeva šalju se u sljedećem.
- Za svaki nivo se uzima **veći** broj bodova i **veći** broj zvjezdica, i lokalno i u bazi. Isti zahtjev
  se zato može bezbjedno ponoviti, a dva uređaja ne brišu jedan drugom napredak.
- Odgovor se **spaja s trenutnim** lokalnim stanjem, ne zamjenjuje ga. Zanemaruje se ako je
  igra u međuvremenu zatvorena. Ako veze nema, igra i dalje radi i kasnije pokuša ponovo.
- Napredak gosta ostaje samo na uređaju i **ne prenosi se** na nalog, jer isti telefon može
  koristiti više osoba.

### Redoslijed na kraju nivoa

1. Zaustavi sat, obriši započeti nivo i upiši bolji rezultat u lokalni napredak.
2. Tačno jednom pozovi `onGameOver({ score: UKUPNO, durationMs: trajanje tog nivoa })`.
3. Pokreni sinhronizaciju napretka, pa animaciju. Izlazak tokom animacije ne gubi rezultat.

- `onGameOver` se poziva za **svaki riješen nivo**, i kad rezultat nije popravljen. Zato „broj
  partija“ u postavkama znači broj završetaka nivoa. Prekid i „Ispočetka“ ne šalju ništa.
- Ako upis u `scores` ne uspije, sljedeći završetak opet šalje cijeli UKUPNO, pa se rang-lista
  ispravi. Uz to, pri otvaranju se poslije **uspješne** sinhronizacije jednom pošalje UKUPNO s trajanjem 0
  ako je veći od `ctx.bestScore ?? 0`. Tako se ispravi i rezultat spojen s dva uređaja.
  Taj rijetki dodatni red povećava broj partija za jedan, što je prihvatljivo.
- Ograničenje od 10 upisa u minuti ostaje. Na vrlo kratkim nivoima može se pojaviti postojeća
  poruka, ali napredak ostaje sačuvan, a UKUPNO se šalje ponovo.

## 8. Baza i launcher

- `registry.ts` dobija igru „Block Escape“, a postojeći kod rješava karticu, `/block-escape`,
  rang-listu i statistiku. Dodaju se i dozvoljeni redovi u tabele u `README.md` i glavnom `CODEBASE.md`.
- **Migracija** je `supabase/migrations/0026_block_escape.sql` (0024 i 0025 su u međuvremenu
  uzele druge igre).
  1. `games` dobija red `('block-escape', 'Block Escape')`.
  2. `block_escape_progress`: `user_id → profiles` (`on delete cascade`), `level_id`
     (`^k[1-9][0-9]?-[0-9]{2}$`), `stars` 1–3, `points` 500–1000 i `updated_at`; primarni ključ
     je `(user_id, level_id)`. RLS je uključen i igrač može čitati samo svoje redove. Klijent nema
     pravo direktnog upisa, izmjene ni brisanja, a `anon` nema nikakav pristup.
  3. `block_escape_sync(p_results jsonb)`: `security definer`, prazan `search_path`, samo za
     `authenticated`. Igrača uzima iz `auth.uid()` i odbija poziv bez njega. Prima niz od najviše 500 rezultata i za svaki
     provjerava polja i granice. Duple nivoe prvo spoji, pa uradi upsert s `greatest(...)`. Vraća sav napredak
     tog igrača. Poziv s praznim nizom samo čita. Jedan igrač može imati najviše 500 redova;
     zaključavanje po igraču sprječava da istovremeni pozivi pređu tu granicu.
- `MAX_SCORE` i postojeće funkcije ostaju isti. Kao i sada, rezultat računa klijent, pa ovo nije
  potpuna zaštita od varanja. Server provjerava vlasnika i granice, ne i rješenje nivoa.
- **Redoslijed:** migracija ide **prije** pusha na `main`, jer `scores` bez reda u `games`
  odbija rezultate. Staroj verziji aplikacije ne smeta. Primjenjuje se samo na projekat
  **Anesove-igrice**, uz izričito odobrenje. Probni nalozi iz provjere se ne koriste na živoj rang-listi.

## 9. Koraci

Svaki zadatak ide na svoju granu iz najnovijeg `development`, po pravilima iz `CLAUDE.md`.
Korak 1 je prvi zadatak, a koraci 2–6 mogu biti na jednoj grani dok igra nije spremna za spajanje.
Ako se spajaju odvojeno, igra ne ide u `registry.ts` prije koraka 6.

1. ✔ **Izgled (završeno 2026-12-02):** odobreni su Putovanje (`mockups/block-escape.html`) i mapa
   (`mockups/block-escape-mapa.html`). Izbor
   nivoa iz prvog mockupa više ne važi; njegovi ekrani igre i kraja ostaju uzor.
2. ✔ **Pravila i dokaz alata (napravljeno 2026-12-02, grana `igra/block-escape-pravila`):**
   `logic/` (zapis, pravila, solver), `scripts/build_block_escape.mjs` i 18 probnih nivoa, po tri
   za svaku vrstu, s najvećom tablom svakog svijeta. Rezultati su u §4. `logic/score.ts`,
   `progress.ts` i `run.ts` dolaze u koraku 4.
3. ✔ **Igriv uzorak** — napravljen kao dio cijele igre. Prevlačenje je provjereno u pregledniku
   (miš i simulirani dodir), **ne na pravom telefonu**; odluka „da li je zabavno“ nije donesena prije
   pravljenja svih nivoa, jer je korisnik tražio cijelu igru odjednom.
4. ✔ **Cijela petlja i napredak:** mapa, sat, pauza, poništavanje, nastavak, zvjezdice, bodovi, kraj,
   lokalni napredak, sinhronizacija (`net/progress.ts`) i `0026_block_escape.sql` sa SQL testom
   (`scripts/sql-tests/block-escape.mjs`, 25 provjera u PGliteu).
5. ✔ **Nivoi:** 100 nivoa. Šest uvodnih je ručno (`levels/rucni.ts`: k1-01, k2-01, k3-01, k3-08,
   k4-01, k5-01), ostale je napravio generator (`scripts/block_escape_generator.mjs`,
   `node scripts/build_block_escape.mjs --generate <svijet>`) po planu svakog mjesta: veličina,
   broj blokova, prepreke i željena težina. Svaki ima provjereno rješenje, a prepreka mora
   mijenjati rješenje. **Odstupanje:** planirano je oko 25 ručnih nivoa, probno igranje svakog nivoa
   i proba uvodnih nivoa s dvije osobe; ništa od toga nije urađeno. Završni nivoi svjetova su
   generisani. Nivoi se poslije objave ne mijenjaju, pa se slabi nivoi zamjenjuju novim paketom.
6. ✔ **Dotjerivanje i spajanje:** svih pet svjetova na mapi, logo, zvuk, vibracija, animacije,
   dokumentacija i registracija. Nije napravljeno: `window.__blockEscape.debugLoad` (samo za razvoj).
7. **Izdavanje** (zatraženo 2026-12-02): migracija `0026` na projekat Anesove-igrice → spajanje u
   `development` → `main`. Prijavljeni igrač u produkciji nije probao jer agent nema nalog.

## 10. Provjera

**Automatski testovi (Vitest)**

- Pravila: svi smjerovi, skretanje, sudari, rupe i ivice table; potez ne mijenja ulazno stanje.
- Izlaz: pogrešna boja, preuzak otvor, ugao, šina, L-oblik sa slobodnim i zauzetim udubljenjem.
- Svaka prepreka posebno i zajedno, uz redoslijed iz §3. Posebno: zadnji potreban izlazak uklanja zid s brojem,
  vrata mijenjaju boju samo poslije vlastitog izlaska, prolazak preko boje na podu ne boji blok.
- Nasumični dozvoljeni potezi: nema preklapanja ni izlaska van poda; potpuno poništavanje vraća početno stanje.
- Na malim nivoima bez šarenih vrata i boje na podu, brzi i puni solver se slažu da li je nivo rješiv.
  Na nivoima s njima postoji primjer u kojem pogrešan izbor vodi u stanje bez rješenja, a solver ipak nađe pravo.
- Svih 100 nivoa: ispravan zapis, jedinstven `id`, hash odgovara rješenju i rješenje izvodi sve
  blokove. Poslije objave test s hashom cijelog nivoa hvata i slučajnu promjenu limita ili cilja.
- Bodovi: primjer iz §5, tačno na limitu i poslije njega, cilj, dvostruki cilj i granice 500/1000;
  lošiji pokušaj ne smanjuje UKUPNO. Na limitu (`aktivnoMs = timeSec · 1000`) se ★★ još dobija.
- Napredak i započet nivo: dva uređaja, ponovljen odgovor, promjena tokom zahtjeva, nepoznat
  nivo, pokvaren zapis, drugi igrač, završena partija, poništavanje poslije nastavka i tri otvorena nivoa.
- Mapa: stanice se ne preklapaju i ostaju na ekranu, svijet se otvara u pravom trenutku (i kad
  su nivoi riješeni preko reda), a balon je uvijek kod prvog neriješenog nivoa.
- Prevlačenje i raspored: brz pokret ne prolazi kroz zid, nema automatskog obilaska, prekid ne
  pravi potez, a 8×10 staje na 320×568 uz visinu zaglavlja i sigurnosne margine.

**Baza** (`scripts/sql-tests/block-escape.mjs`, po uzoru na postojeće testove): dva igrača ne vide
tuđe redove, direktan upis je odbijen, `anon` je odbijen, loši podaci ne ostavljaju djelimičan upis,
slabiji rezultat ne mijenja bolji, dupli nivoi se spajaju, a granica od 500 važi i kroz više poziva.
PGlite ima samo jednu vezu, pa istovremeni pozivi nisu provjereni testom; čuva ih zaključavanje po igraču.

**U pregledniku i na telefonu**

- `npm test` i `npm run build` prolaze i nema grešaka u konzoli. Solver i rješenja su u `dist/`
  samo kao posebni dijelovi koje igra učitava tek na prvi „Savjet“ (§13).
- Svih pet dizajna, sa svim preprekama, na 320×568, 375×812, tabletu i desktopu, u obje teme i uz smanjene animacije. Posebno se provjerava da
  se boje razlikuju samo po znakovima (snimak u sivim tonovima).
- Pauza, skrivanje, izlazak i nastavak usred nivoa; izlazak tokom završne animacije; jedan
  `onGameOver` po riješenom nivou; prekid i povratak veze.
- Mapa: otvaranje i dolazak u svaki svijet, prekid svake animacije, povratak iz nivoa, danju i
  noću. Na slabijem telefonu skrolanje cijele mape ostaje tečno.
- Android i iPhone: dodir malog bloka, uglovi, brzo prevlačenje i igranje jednom rukom. Emulacija
  nije dovoljna. Na slabijem telefonu prevlačenje ostaje tečno i na tabli 8×10.
- Samo u razvoju: `window.__blockEscape.debugLoad(levelId, moves?)`. Takva partija se nikad ne
  čuva niti šalje launcheru.

## 11. Odluke za potvrdu

| Pitanje | Prijedlog |
|---|---|
| Naziv i adresa | **Block Escape**, `/block-escape` |
| Kad vrijeme istekne | ✔ **potvrđeno 2026-12-02: igra se nastavlja**, najviše ★ |
| Rang-lista | ✔ **zbir najboljih bodova po nivou** |
| Dizajn | ✔ **potvrđeno 2026-12-02: mijenja se na svakih 20 nivoa**, prijedlog **Putovanje** |
| Izbor nivoa | ✔ **potvrđeno 2026-12-02: mapa putovanja** (§6) |
| Broj nivoa | ✔ **100** u pet svjetova |
| Napredak | ✔ **na nalogu**, uz rad bez interneta (tabela `block_escape_progress`) |
| Težak nivo | ✔ **tri otvorena neriješena nivoa**, bez kupovine pomoći |

Sve odluke su potvrđene 2026-12-02 (preostale zahtjevom da se napravi i objavi cijela igra).

## 12. Nije u prvoj verziji

Novčići, pomoći, životi, reklame, dnevni izazov, uređivač nivoa za
igrače, beskrajni generisani nivoi na telefonu, rang-lista po nivou, povezani blokovi koji se
kreću zajedno, igranje tastaturom i provjera rješenja na serveru. Kasniji paketi nivoa dodaju se na
kraj. Ako ukupan broj nivoa pređe 500, prvo se migracijom poveća granica iz §8.

Savjet za sljedeći potez je dodat kasnije (§13).

## 13. Savjet (dodato 2026-12-18)

Dugme **„Savjet“** je u donjem redu, između „Poništi“ i broja izašlih blokova, s brojem preostalih
savjeta. Na uskom ekranu (do 520 px) sva tri dugmeta tog reda imaju ikonicu iznad natpisa.

- **Tri savjeta po pokušaju** (`HINTS_PER_TRY` u `logic/score.ts`). „Ispočetka“ i „Ponovo“ daju nova
  tri, „Poništi“ ih ne vraća. Iskorišteni savjeti se čuvaju u započetom nivou (`hints` u
  `block-escape.run.*`). Verzija zapisa ostaje 1: zapis bez savjeta je isti kao prije, a stari zapis
  se čita kao 0 savjeta.
- **Cijena:** bilo koji savjet uzima treću zvjezdicu tog pokušaja (★★★ traži i igru bez savjeta).
  Bodovi se ne mijenjaju: već zavise od vremena i poteza, a potez iz savjeta se broji kao svaki
  drugi. Ranije upisani rezultati ostaju isti, a server i dalje čuva veće zvjezdice i veće bodove
  posebno. Na kraju nivoa red „Bez savjeta“ pokazuje koliko je savjeta iskorišteno.
- **Prikaz:** blok treperi, mjesto na koje treba da ode ima isprekidan obris, a za izlazak svijetle
  i vrata. Kratka poruka stoji na suprotnoj strani table od cilja i nestaje kad igrač uhvati blok
  ili poslije 5 s. Oznake na tabli nestaju sa sljedećim potezom ili poništavanjem.
- **Zašto unaprijed provjerena rješenja:** solver je za telefon prespor. Mjereno na računaru, od
  početka nivoa: ukupno 30,6 s za 100 nivoa, prosječno 306 ms, najsporiji k3-17 8,4 s (39 000
  stanja), pa k2-15 4,5 s i k3-18 3,4 s; 29 nivoa traje duže od 100 ms. Zato savjet koristi
  rješenja iz `levels/rjesenja.ts`, koja pravi `scripts/build_block_escape.mjs`. Aplikacija ih
  učitava tek na prvi pritisak (oko 80 kB, 9 kB gzip, uz 7 kB za `savjet.ts` i solver). PWA ih
  ima u kešu, pa savjet radi i bez interneta. Rješenje koje ne odgovara nivou (drugi hash) ne daje savjet.
- **Algoritam** (`logic/savjet.ts`, `nextHint`):
  1. Tabla je na putu rješenja → sljedeći potez rješenja. Bez šarenih vrata i boje na podu blok koji
     je već izašao samo oslobađa mjesto, pa se poredi samo raspored blokova koji su još na tabli, a
     potezi izašlih blokova se preskaču.
  2. Inače A* (najviše 3000 stanja) traži najbliži položaj s puta do kojeg se stiže samo
     pomjeranjem blokova, bez izlazaka i bez bojenja. Savjet je prvo prevlačenje na tom putu.
  3. Inače solver od trenutne table, najviše 3000 stanja (npr. blokovi su izašli drugim redom).
  4. Inače se nudi povratak na zadnji igračev položaj koji je bio na putu rješenja: prozor „Savjet“
     s dugmadima „Odustani“ i „Vrati“, a sat stoji dok je prozor otvoren. Savjet se troši tek kad se
     potez pokaže, pa „Odustani“ ništa ne košta. Broj odigranih poteza se ne smanjuje.
- **Provjera:** 1000 nasumičnih tabli (10 po nivou, 3–15 nasumičnih poteza), pa igra samo po
  savjetima: sve su riješene i nijedan savjet nije bio nedozvoljen. Povratak je trebao 42 puta (4 %),
  uvijek na nivou sa šarenim vratima ili bojom na podu; bez koraka 3 trebao bi 129 puta. Savjet traje
  prosječno 0,4 ms, 99 % poziva ispod 7 ms, a najduže 270 ms (k3-15, kad radi solver). Na telefonu
  treba računati nekoliko puta duže. Od početka nivoa savjeti prate tačno provjereno rješenje
  (test za svih 118 nivoa, i probne).

### Odluke za potvrdu

| Pitanje | Prijedlog |
|---|---|
| Broj savjeta | **3 po pokušaju**; „Ispočetka“ i „Ponovo“ daju nova tri |
| Cijena savjeta | **najviše ★★** za taj pokušaj; bodovi se ne mijenjaju |
| Mjesto dugmeta | **donji red**: Poništi · Savjet · vani · Ispočetka |
| Nepovratan pogrešan potez | ponuda **„Vrati“** na zadnji dobar položaj (troši savjet tek poslije potvrde) |
| Rješenja u aplikaciji | **učitavaju se tek na prvi savjet** (oko 80 kB), bez računanja na telefonu |
