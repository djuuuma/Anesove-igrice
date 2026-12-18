# Plan: nova igra „Soliter“ (`soliter`)

> Ovaj plan sada važi za mod **Klasični** (pravila i bodovi su isti). Modovi, Spider i nova podjela
> koda su u [`plan-soliter-modovi.md`](plan-soliter-modovi.md).

Klasični soliter (pravila Klondike) za jednog igrača, s bodovima, ličnim rekordom i
rang-listom. Pravila su tradicionalna. Karte, poleđina, sto, zvukovi i animacije su naši.

**Status (2026-11-30):** igra je napravljena i provjerena u pregledniku kao gost (0.21.0).
`0021_soliter.sql` je primijenjena prije objave. Preostalo: provjera upisa s prijavljenim
igračem i provjera na pravom telefonu.

## 1. Pravila

- Jedan špil od 52 karte. U 7 kolona ide 1–7 karata, samo je zadnja otvorena. Preostale 24 su u špilu.
- **Kolone:** slažu se naniže, naizmjenično crvena/crna. Može se prenijeti i dio otvorenog niza.
  U praznu kolonu ide samo kralj (ili niz koji počinje kraljem).
- **Baze (4):** po boji, od asa do kralja. Gornja karta se smije vratiti u kolonu.
- **Špil:** otvara se **po jedna karta**. Kad se potroši, otvorene karte se vraćaju u špil istim
  redom, neograničeno puta. Uzeti se može samo gornja otvorena karta.
- Kad se zatvorena karta otkrije, automatski se okreće (dio istog poteza, i pri poništavanju).
- **Pobjeda:** sve 52 karte su na bazama.

**Samo „po jedna“ u prvoj verziji.** Launcher ima jednu rang-listu po igri, a rezultati s
otvaranjem po jedne i po tri karte nisu uporedivi. Ako zatreba „po tri“, dobija poseban slug
i svoju rang-listu.

Podjela je slučajna, pa **neke partije nisu rješive**. To je klasično ponašanje i pisaće u pravilima igre.

## 2. Bodovanje

Osnova se računa **iz trenutnog stanja**, ne sabiranjem po potezu. Zato se bodovi ne mogu
skupljati premještanjem iste karte, a „Poništi“ sam vraća tačan iznos.

| Stavka | Bodovi |
|---|---|
| Karta na bazi | **+10** (vraćanje u kolonu oduzima tih 10) |
| Otkrivena karta u koloni (21 na početku zatvorena) | **+5**, jednom po karti |
| Svako „Poništi“ | **−5** |
| Svako vraćanje karata u špil dok ima zatvorenih karata u kolonama | **−10** |
| Pobjeda | **+1000** |
| Vremenski bonus, samo uz pobjedu | **+max(0, 1200 − sekunde)** |

```
osnova    = 10 · karteNaBazama + 5 · otkrivene
kazna     = 5 · poništavanja + 10 · naplaćenaVraćanja
bodovi    = max(0, osnova − kazna)
konačno   = bodovi + (pobjeda ? 1000 + max(0, 1200 − floor(aktivnoMs / 1000)) : 0)
```

- **Svaka pobjeda je iznad svakog poraza:** poraz ima najviše 51·10 + 21·5 = **615**, a pobjeda
  najmanje **1000**. Najviše moguće je 625 + 1000 + 1200 = **2825**, što staje u granice baze.
- `poništavanja` nikad ne opada. `naplaćenaVraćanja` je dio stanja i vraća se pri poništavanju.
- Poništavanje je neograničeno, ali košta. Inače bi se besplatno moglo viriti u zatvorene karte.
- **Primjer:** pobjeda za 6:00, 4 poništavanja, 2 naplaćena vraćanja → 625 − 20 − 20 + 1000 + 840 = **2425**.
- **Vrijeme** kreće prvim potezom i teče samo dok je aplikacija vidljiva. Dok je otvoren
  prozor (pravila, potvrda), vrijeme i dalje teče da pauza ne bi služila za razmišljanje.

### Kad se rezultat upisuje

| Događaj | Upis |
|---|---|
| Pobjeda | odmah, **prije** završne animacije |
| „Nova igra“ usred partije | uz potvrdu, trenutni bodovi (bez bonusa), kao u Block Blastu |
| Izlazak ili zatvaranje aplikacije | ništa: partija se čuva i nastavlja |
| Partija bez ijednog poteza | ništa |

Sačuvana partija se briše s uređaja prije jedinog poziva `onGameOver({ score, durationMs })`.
`Play.tsx` radi ostalo. Gost ima samo lokalni rekord. Kao i u drugim igrama, ako upis ne uspije
(npr. bez interneta), igrač dobije poruku, a taj rezultat ne stiže na rang-listu.

## 3. Logika (`src/games/soliter/logic/`)

Čisti TypeScript bez DOM-a, deterministički, kao u Block Blastu.

- **`cards.ts`**: karta je broj 0..51 (`suit = floor(c / 13)`, `rank = c % 13`), uz pomoćne
  funkcije za boju i oznaku (A, 2–10, J, Q, K).
- **`game.ts`**: `deal(seed)` (Fisher–Yates), `legalMoves`, `applyMove` (ne mijenja ulaz, `null`
  za nedozvoljen potez), `isWon`, `canAutoFinish`, `autoFinishMoves`, `hasAnyMove`.

  ```ts
  interface State {
    stock: number[]; waste: number[];
    foundations: number[][];                  // 4, po boji
    columns: { down: number[]; up: number[] }[]; // 7
    paidRecycles: number;
  }
  type Move =
    | { t: 'draw' } | { t: 'recycle' }
    | { t: 'wf' } | { t: 'wc'; to: number }
    | { t: 'cf'; from: number }
    | { t: 'cc'; from: number; count: number; to: number }
    | { t: 'fc'; suit: number; to: number };
  ```

- **`score.ts`**: formula iz §2 na jednom mjestu. Vraća i stavke za završnu karticu.
- **`run.ts`**: `SavedRun { v, seed, moves, undos, activeMs, bestAtStart }`. Pamti se **seed +
  spisak poteza**, a stanje se dobija ponavljanjem:
  - „Poništi“ skine zadnji potez, ponovi ostale i poveća `undos`;
  - `parseRun` odbija svaki zapis s nedozvoljenim potezom, pa nema posebne provjere 52 karte;
  - zapis može kasnije poslužiti za provjeru na serveru (nije u ovoj verziji).
- **RNG:** `eksplozija-blokova/logic/rng.ts` prelazi u `src/lib/rng.ts`. Block Blastov
  `logic/rng.ts` ga samo ponovo izvozi, pa se ostali fajlovi ne mijenjaju. Algoritam ostaje isti zbog sačuvanih partija.

**„Završi“** se nudi čim nema zatvorenih karata u kolonama. S otvaranjem po jedne i neograničenim
vraćanjem pobjeda je tada sigurna: sljedeća najniža karta koja nedostaje je ili na vrhu
kolone ili dostupna kroz špil. Vraćanja su tada besplatna. Svi potezi se **odmah** primijene i
rezultat upiše, a animacija ide poslije, pa ne troši vremenski bonus.

**„Nema više poteza“** je samo savjet, partija se ne prekida sama. `hasAnyMove` provjerava **sve**
karte iz špila i otvorene hrpe, vraćanje s baza i dijelove nizova. Ne broji samo otvaranje
karata, vraćanje u špil i selidbu cijele kolone s kraljem u praznu kolonu. Poruka nudi
„Poništi“ i „Nova igra“. Pošto se broje i potezi koji ne vode naprijed, poruka se neće
pojaviti u svakoj izgubljenoj partiji. Zato je „Nova igra“ uvijek dostupna.

## 4. Ekran (`src/games/soliter/view/`)

**DOM + CSS, ne canvas:** 52 elementa nisu zahtjevna, tekst je oštar, a pomjeranje preko
`transform` je jednostavno. Elementi karata se prave jednom i samo im se mijenja položaj.

- **`SoliterApp.ts`**: životni ciklus, HUD, unos, prozori, čuvanje. `destroy()` snima partiju i
  gasi slušaoce, tajmere, animacije, `ResizeObserver` i zvuk.
- **`layout.ts`**: čista računica položaja iz dimenzija ekrana i stanja (s testovima).
- **`cardView.ts`**: izgled karte i vlastiti SVG znakovi. Oblici srca, pika, baklave i trefa iz
  `skockoView.ts` mogu biti polazna tačka, ali se kopiraju da igre ostanu nezavisne.
- **`sounds.ts`**: kratki sintetizovani zvukovi (Web Audio), bez audio fajlova.

```
 Rekord 2425      Bodovi 185      ⏱ 3:42
 [A♥][A♠][A♦][A♣]       [otvorena][špil]
 [k1][k2][k3][k4][k5][k6][k7]
 [↶ Poništi]   [✨ Završi]   [↻ Nova igra]   [?]
```

- **Veličina:** portret na telefonu, bez skrolanja, cilj od 320 px širine (karta oko 40 px).
  Najduža kolona ima 6 zatvorenih + 13 otvorenih karata. Razmak u koloni se sabija da sve stane,
  prvo kod zatvorenih karata. Na širem ekranu karta ima najveću širinu, a sto je centriran.
- **Prevlačenje:** Pointer Events + `touch-action: none`, jedan aktivni prst. Bira se dozvoljeno
  mjesto s najvećim preklapanjem. Nedozvoljen potez ili `pointercancel` vraća karte nazad.
- **Dodir:** šalje kartu na najbolje mjesto: baza → neprazna kolona → prazna kolona (kralj).
  Niz ide samo u kolonu. Dodir karte s baze ne radi ništa, vraća se samo prevlačenjem.
- **Čitljivost:** krupna oznaka i znak u uglu, boje se razlikuju i oblikom. Dugmad su najmanje
  44 px i imaju `aria-label`. Promjene bodova se ne čitaju stalno čitaču ekrana.
- **Izgled:** ljubičasto-plavi sto, zaobljene svijetle karte, poleđina s originalnim uzorkom
  bombona. J, Q i K imaju veliko slovo i krunicu, bez kopiranih portreta. CSS klase počinju
  sa `sol-`, boje su `--sol-*` varijable za obje teme, a tu je i novi `logo.svg`.
- **Animacije:** dijeljenje (~1 s), let i okretanje karte, „+10“ ka bodovima, konfete za
  pobjedu. Dodir preskače duge animacije. Logika ih ne čeka, a uz `prefers-reduced-motion`
  su isključene. Zvuk i vibracija poštuju `ctx.soundOn` i `ctx.vibrationOn`.
- **Završna kartica:** bodovi na bazama, otkrivene karte, kazne, pobjeda, vremenski bonus,
  ukupno, vrijeme i „Novi rekord!“. Dugmad „Igraj ponovo“ i „Izlaz“.

Lokalni ključevi: `soliter.best.<playerId|gost>` i `soliter.run.<playerId|gost>`. Prikazani
rekord je veći od `ctx.bestScore` i lokalnog. Svaki pristup `localStorage` je u `try/catch`.

## 5. Launcher i baza

- `src/games/soliter/index.ts` izvozi `GameModule` (slug i naziv `soliter` / „Soliter“), a
  `registry.ts` ga dodaje u spisak. Kartica, `/soliter`, `/soliter/rang-lista` i statistika u
  postavkama rade preko postojećeg koda.
- Nova migracija `supabase/migrations/0021_soliter.sql` (0021 je sljedeći broj u repozitoriju):

  ```sql
  insert into public.games (id, name) values ('soliter', 'Soliter')
  on conflict (id) do update set name = excluded.name;
  ```

- Nema novih tabela, RLS pravila ni RPC-ova. Rekord i rang-lista već koriste najveći rezultat, a
  `scores` čuva i trajanje. `MAX_SCORE` se ne mijenja.
- **Redoslijed izdavanja:** migracija ide **prije** pusha na `main`. Bez reda u `games`, strani
  ključ odbija svaki rezultat. Stara verzija aplikacije ne koristi ovaj red, pa joj ne smeta
  (obrnuto od migracija koje uključuju runde Šestoboja).
- Migracija se primjenjuje samo na projekat **Anesove-igrice**, uz izričito odobrenje.
- Kao i sada, rezultat šalje klijent (RLS, granice i 10 upisa u minuti). To je osnovna zaštita za
  porodicu i prijatelje, ne potpuna zaštita od varanja.

## 6. Koraci

1. **Logika i bodovi:** premjestiti RNG; napraviti karte, pravila, bodove, zapis i testove.
   *Gotovo kad* prolaze novi i svi postojeći testovi.
2. **Igriv ekran:** raspored, dodir, prevlačenje, HUD, poništavanje, nastavak partije, registracija.
   *Gotovo kad* se kao gost može odigrati, prekinuti i nastaviti partija.
3. **Kraj i rezultat:** „Završi“, „Nema više poteza“, „Nova igra“, završna kartica i upis.
   *Gotovo kad* svaki kraj pošalje tačno jedan rezultat, a izlazak nijedan.
4. **Dotjerivanje:** logo, konačan izgled karata, animacije, zvuk, vibracija i obje teme.
5. **Provjera i dokumentacija:** §7, migracija u repozitoriju, `README.md` (tabela i verzija),
   `CODEBASE.md`, `CHANGELOG.md` i `npm version minor --no-git-tag-version`.
   Jedan commit na `development`, sa svim provjerama iz hooka.
6. **Izdavanje, samo na zahtjev:** odobrenje → `0021` → kratka provjera upisa → spajanje
   i push na `main` → provjera `/soliter` i rang-liste u produkciji.

## 7. Provjera

**Automatski testovi (Vitest)**

- Podjela: isti seed daje istu podjelu, 52 različite karte, kolone 1–7, špil 24.
- Svaka vrsta poteza: dozvoljeni i nedozvoljeni slučajevi, prazna kolona, dio niza, okretanje
  karte, redoslijed nakon vraćanja u špil.
- Nasumični dozvoljeni potezi kroz više seedova: nijedna karta se ne izgubi ni udvostruči, a
  ulazno stanje ostaje isto.
- Bodovi: svaka stavka, primjer iz §2, donja granica 0, vrijeme oko 1200 s, najveći poraz (615) i
  najmanja pobjeda (1000); baza → kolona → baza ne donosi bodove.
- Poništavanje vraća prethodno stanje i svaki put košta 5, i nakon ponovnog učitavanja.
- „Završi“ pobjeđuje iz više stanja bez zatvorenih karata, uključujući pun špil, bez novih kazni.
- „Nema više poteza“: stvarno blokirano stanje, potez skriven u špilu i potez s baze.
- Zapis: ispravan krug snimanja i čitanja; pokvaren, star, završen i nedozvoljen zapis → `null`.
- Raspored: kolona od 19 karata staje na 320×568 (uz visinu zaglavlja) i na veći ekran.

**U pregledniku**

- `npm test` i `npm run build` prolaze; nema grešaka u konzoli.
- `dev-guest` na 320×568, 375×812, tabletu i desktopu, u obje teme i uz smanjene animacije.
- Dodir, prevlačenje, prekinuto prevlačenje, promjena veličine, izlazak i nastavak usred partije.
- Samo u razvoju: `window.__soliter.debugLoad(...)` otvara stanje pred pobjedu ili bez poteza.
  Rezultati iz tih stanja se nikad ne šalju launcheru.
- Prevlačenje treba isprobati i na pravom telefonu (Android i iPhone), jer ga emulacija ne pokriva potpuno.
- Nakon `0021`, i samo uz odobrenje jer se rezultati iz aplikacije ne mogu brisati: jedna stvarna
  partija prijavljenog igrača. Provjeriti jedan red u `scores`, rekord na početnom
  ekranu i mjesto na rang-listi.

## 8. Nije u prvoj verziji

Otvaranje po tri karte, samo rješive podjele, dnevni izazov, savjet za potez, izbor poleđine,
posebna statistika pobjeda, naknadno slanje rezultata bez interneta i provjera na serveru.
Postotak pobjeda se kasnije može izračunati bez promjene tabele, jer je **`score ≥ 1000` uvijek
pobjeda**. Zato se to pravilo ne smije narušiti kasnijim izmjenama bodovanja.

## 8a. Dodatak: mod „Tri karte“ (2026-12-18)

Otvaranje po tri karte je dodano kao poseban mod (`soliter-tri`, migracija `0046`), sa svojim
rekordom, zapisom partije i rang-listom, kako je i predviđeno u §1.

- Pravila kao Klasični, osim špila: dodir otvara do tri karte (treća je na vrhu), a igra se samo
  gornja otvorena karta. Vraćanje u špil je neograničeno i čuva redoslijed. Podjela za isti seed je
  ista kao u Klasičnom.
- Bodovanje je isto (§2), pa i dalje važi **`score ≥ 1000` ⇔ pobjeda** (najbolji poraz 615).
- Otvorena hrpa: gornje tri karte su lepeza ulijevo, a gornja ostaje na mjestu hrpe.
- „Nema više poteza“ gleda samo karte koje otvaranje može dovesti na vrh hrpe.
- „Završi“: sve otvorene karte ovdje nisu sigurna pobjeda, pa se dugme pokaže samo kad igra sama
  (baze + špil) dođe do kraja.

| Odluka | Prijedlog (urađeno) |
|---|---|
| ID i naziv | `soliter-tri`, „Tri karte“ (u statistici „Soliter – Tri karte“) |
| Bodovi | isti kao Klasični, uključujući −10 za vraćanje u špil dok ima zatvorenih karata |
| Lepeza | uvijek gornje tri karte (ne samo karte zadnjeg otvaranja) |

## 9. Odluke za potvrdu

| Pitanje | Prijedlog |
|---|---|
| Naziv i adresa | **Soliter**, `/soliter` (slug se nakon prvih rezultata ne mijenja) |
| Otvaranje karata | **po jedna** |
| Bodovanje | **§2**: napredak − kazne, uz bonus za pobjedu i brzinu |
| Podjele | **slučajne**, bez garancije da su rješive |
