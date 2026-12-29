# Plan: nova igra „Fenjeri“ (`fenjeri`)

Noć u staroj tvrđavi. Noćobdija drži lampu, a ti po podu ređaš ogledala dok zraka ne upali svaki fenjer. Kad upališ zadnji,
nad tvrđavom svane.

![Fenjeri: mrak, zraka preko ogledala i zora](../mockups/fenjeri.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta): [`mockups/fenjeri.html`](../mockups/fenjeri.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje s ostala tri prijedloga i način
mjerenja: [`plan-nove-igre-2.md`](plan-nove-igre-2.md).

## 1. Ideja i šta je naše

- Igre sa zrakom i ogledalima obično su crne table s tankim laserom. Ovdje je **svjetlo stvarno mjesto**: zidovi bacaju
  sjenu,
  fenjer otkrije ćilim, burad ili drvo, i mrak se povlači sobu po sobu.
- **Ogledala biraš i ređaš sam**, a ne okrećeš već postavljena. Zato je igra drugačija od Vodovoda: tamo se rješava komad po
  komad, a ovdje jedan potez promijeni cijeli put.
- Tvrđave nose imena stvarnih mjesta: Vranduk, Travnik, Jajce, Počitelj. **Rasporedi zidova su izmišljeni**, i to u igri
  piše.

## 2. Pravila

1. Zraka ide pravo dok ne udari u zid, burad ili drvo. Ogledalo je skrene za 90°.
2. Dodir na prazno polje **postavi** ogledalo, drugi ga **okrene**, treći **skloni**. Može se i prevući prstom, a zraka se
   mijenja dok vučeš.
3. Fenjer se upali kad zraka prođe preko njega i ne zaustavlja je. Nivo je gotov kad svi gore u isto vrijeme.
4. Dobiješ **jedno ogledalo više** od najmanjeg potrebnog broja.
5. **Tri fenjerčića:** najmanji broj ogledala. Dva: jedno više. **Savjet** postavi jedno ogledalo na pravo mjesto, i tada
   nivo
   nosi najviše jedan.

| Element | Od | Šta radi |
|---|---|---|
| Ogledalo | Vranduk | skreće zraku |
| **Staklo** | Jajce | podijeli zraku na dvije |
| **Crveni fenjer i kapija** | Počitelj | kad gori, kapija je otvorena; ugasiš li ga, zatvori se |
| Ogledalo na zidu | zadnji nivoi | već stoji i ne može se pomjeriti |

Zadnji red nije u prijedlogu; ostalo jeste.

## 3. Sadržaj

**48 nivoa u četiri tvrđave po 12**, od dva do pet ogledala. Otvorena su tri neriješena nivoa.

| Tvrđava | Novo | Ogledala |
|---|---|---:|
| Vranduk | osnova, pa prevlačenje | 2–3 |
| Travnik | duži put, hodnici | 3–4 |
| Jajce | staklo | 3–4 |
| Počitelj | crveni fenjer i kapija | 3–5 |

- **Zidove crta ruka, a [skripta](../scripts/build_fenjeri.mjs) traži zadatak** (zasad proba): gdje stoji noćobdija i gdje su fenjeri, tako da postoji tačno jedno najmanje
  rješenje i da prije prvog ogledala ne gori nijedan fenjer. Četiri nivoa iz prijedloga su tako napravljena.
- Ista skripta je za probu našla i zadatke **s četiri ogledala** na mapama Travnika, Jajca i Počitelja, a na Vranduku s
  tri. Za
  pet ogledala nije isprobana.
- Po tvrđavi su tri rasporeda zidova (12 ukupno), svaki se koristi za četiri nivoa. Tako tvrđava postane poznato mjesto, a ne
  novi lavirint svaki put.

## 4. Bodovi i rang-lista

- Rekord je **zbir fenjerčića** (najviše 144). Kod istog zbira bolji je onaj ko ga je prvi dostigao.
- Najmanji broj ogledala po nivou stoji i u bazi, pa server odbija nemoguć rezultat.

## 5. Ekrani

1. **Tvrđave:** karta u mraku s četiri tvrđave. Svaki riješen nivo upali jedan prozor.
2. **Igra:** gore ime i „Gori 3 od 5“, u sredini tvrđava, dole ladica s ogledalima, Savjet i „Skloni“. Bez uputstva u
   prozoru:
   na prvom nivou polje koje treba dodirnuti blago svijetli.
3. **Zora:** mrak se podigne od fenjera ka rubovima, ptice polete s bedema, dole su fenjerčići i „Dalje na Jajce“.

## 6. Izgled

- **Stil:** tvrđava odozgo, ručno crtan kamen, daske i trava. Noć je tamno plavozelena, svjetlo žuto `#FFE3AB`, a crveni
  fenjer `#FF6A4A`. Zora sve vrati u pune boje: to je nagrada.
- **Slova:** Grenze (OFL), oštra i malo gotička, dvije debljine, podskup 19,5 KB.
- **Šta se pomjera:** zraka i sjene dok se ogledalo mijenja, plamen se zanjiše kad se fenjer upali, zora na kraju. Inače
  ništa.
- **Smanjeno kretanje:** svjetlo se samo upali, zora dođe bez prelaza.

## 7. Brzina i grijanje

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 18 KB | 11,3 KB cijeli fajl |
| Skripta po kadru dok se vuče | ≤ 6 ms (95 %) | 3,0 ms sredina, 5,4 ms 95 % |
| Kadrova kad se ništa ne kreće | 0 | 0 |
| Spremno za igru | ≤ 600 ms | 803 ms |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2, nivo Jajce dok prst vuče ogledalo. Grafički čip, pravi telefon
i grijanje **nisu mjereni**.

Kako se to postiže:

- Tvrđava na punom svjetlu se nacrta **jednom** po nivou. Mrak je mala slika, trećina veličine ekrana, koja se pomnoži preko.
- Sjena svakog fenjera (poligon vidljivosti) se izračuna jednom pri otvaranju nivoa; pri igri se samo pali i gasi.
- Fenjeri u igri ne trepere stalno, jer bi to značilo crtanje dok igrač razmišlja.
- Do 600 ms: prvo se nacrta samo osvijetljeni dio, a ostatak tvrđave u sljedećem kadru.

## 8. Zvuk i vibracija

Web Audio, bez fajlova: tih zrikavac u pozadini dok ima mraka, stakleni zvuk ogledala, kratko „puf“ plamena za svaki fenjer i
škripa kapije. U zoru zrikavac stane i javi se ptica. Vibracija 8 ms kad se ogledalo zakači.

## 9. Baza i značke

Sljedeći slobodan broj migracije (sad je to 0055): red `fenjeri` u `public.games`, tabela
`fenjeri_napredak(user_id, nivo, fenjercici, ogledala)` i RPC `fenjeri_sync` po uzoru na `klikeri_sync`.

| ID | Broji | Pragovi |
|---|---|---|
| `fenjeri.fenjercici` | ukupno fenjerčića | 40 / 95 / 144 |
| `fenjeri.tvrdjave` | tvrđave u kojima je svanulo na svih 12 nivoa | 1 / 2 / 4 |
| `fenjeri.nocobdija` | podvig: cijela tvrđava s tri fenjerčića, bez savjeta | 1 |

## 10. Struktura koda

```
src/games/fenjeri/
  index.ts          GameModule; mount: lijeno(() => import('./igra'))
  igra.ts           stilovi i pokreni(); FenjeriApp.ts ekrani i tok
  logic/zraka.ts    put zrake, staklo, kapija, šta gori (čisto)
  logic/potezi.ts   ladica, postavljanje, fenjerčići, savjet
  data/nivoi.ts     pravi ga scripts/build_fenjeri.mjs iz rasporeda zidova
  view/tvrdjava.ts  kamen, trava, ćilimi u jednu sliku
  view/svjetlo.ts   poligoni sjene i mapa svjetla; view/kadar.ts
  net/napredak.ts, zvuk.ts, fenjeri.css, font/, logo.svg, CODEBASE.md
```

## 11. Provjera

- **Vitest:** za svaki nivo najmanji broj ogledala je tačan i rješenje je jedno; prije prvog ogledala ništa ne gori; zraka se
  ne može beskonačno vrtjeti; kapija se zatvori kad se crveni fenjer ugasi.
- **SQL (PGlite):** granice po nivou, spajanje napretka, skriveni nalozi.
- **Chromium:** svih 48 nivoa dodirom na 390 × 844, po jedan iz svake tvrđave prevlačenjem na 360 × 640 i 430 × 932.
- **Telefon:** vidi li se mrak na suncu, i drži li vučenje 60 kadrova. Prijedlog to nije mogao pokazati.

Urađeno na prijedlogu: sva četiri nivoa riješena dodirom i prevlačenjem na te tri veličine ekrana, bez greške.

## 12. Koraci

Svaka stavka je jedan commit.

1. `igra/fenjeri-osnova`: pravila s testovima · skripta i nivoi za Vranduk i Travnik · tvrđava i svjetlo · ladica i
   prevlačenje · zora · zvuk.
2. `igra/fenjeri-elementi`: staklo i Jajce · kapija i Počitelj · ekran tvrđava.
3. `igra/fenjeri-napredak`: čuvanje na uređaju · migracija s testom · rang-lista i značke.
4. `igra/zajednicko-fenjeri-pocetna`: sličica i uvod na početnoj (odvojeno, zajednički kod).

## 13. Rizici

- **Mrak na jakom suncu.** Osnovno svjetlo je već podignuto da se polja vide i neosvijetljena; ako na telefonu nije
  dovoljno, u
  Postavkama igre dolazi „Svjetlija noć“.
- **Skok u težini.** Četiri ogledala su mnogo teža od tri. Zato je redoslijed po broju mogućih puteva, a ne samo po broju
  ogledala.
- **Dvije slagalice s nivoima.** Vodovod i Fenjeri su iste vrste, pa ih ne treba izdati jednu za drugom.

## 14. Pitanja za tebe

1. Jesu li ovo prave četiri tvrđave, ili želiš druge (Tešanj, Srebrenik, Blagaj, Bijela tabija)?
2. Treba li zora doći poslije svakog nivoa, ili tek kad riješiš cijelu tvrđavu?
3. Ime: **Fenjeri** ili **Noćobdija**?

**Nije u prvoj verziji:** nivo dana, pravljenje svojih tvrđava, zraka u boji.
