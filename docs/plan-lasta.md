# Plan: nova igra „Lasta“ (`lasta`)

Skokovi sa Starog mosta u Neretvu, jednim prstom. Držiš da se odraziš, u zraku držiš da se skupiš i okrećeš, pustiš da
raširiš ruke, a pet sudija diže tablice. Jedno takmičenje je pet skokova i traje oko minutu.

![Lasta: odraz s mosta, let i ocjene sudija](../mockups/lasta.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta): [`mockups/lasta.html`](../mockups/lasta.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje sa ostala četiri prijedloga i
zajednički način mjerenja: [`plan-nove-igre.md`](plan-nove-igre.md).

## 1. Ideja i šta je naše

- Igre na jedan prst se nauče za deset sekundi i igraju „samo još jednom“. Takve u aplikaciji još nema: Ludi spust je
  3D i traži vođenje, a sve ostalo su slagalice, karte i strategija.
- Umjesto skakanja kroz prepreke, ovdje je **jedan skok koji traje 4 sekunde** i ima tri odluke: koliko se odraziti,
  koliko se okretati i kad se ispružiti.
- Dvije discipline su stvarne: „na noge“ (cilj je što manje vode) i „lasta“ (skok na glavu s raširenim rukama), kao i
  pet sudija. Visina od 24 m je približna, jer nivo rijeke raste i pada. Izvori:
  [Skokovi sa Starog mosta](https://hr.wikipedia.org/wiki/Skokovi_sa_Starog_mosta),
  [Slobodna Evropa](https://www.slobodnaevropa.org/a/mostar-tradicionalni-skokovi-sa-starog-mosta/27891332.html).
- Most, svjetlo i skakač su nacrtani za ovu igru, u stilu ljetnog plakata. Nema tuđih crteža, fotografija ni zvuka.

## 2. Pravila

1. Izabereš disciplinu: **Na noge** ili **Lasta**.
2. **Odraz:** držiš prst, luk se puni 0,95 s. Pustiš u zelenom dijelu (zadnjih 16 %) za najjači odraz. Ko drži
   predugo, snaga polako pada do 35 %.
3. **Let:** držiš = skakač se skupi i okreće 5,4 rad/s. Pustiš = raširi ruke i skoro stane (lasta 0,55, na noge 0
   rad/s). U zadnjih 5 m tijelo se samo malo ispravi, pa se greška do 26° prepolovi.
4. **Ulaz:** mjeri se ugao tijela prema vodi. Do 4° je čisto, poslije toga svakih 6,5° skida jedan bod.
5. **Ocjena:** pet sudija daje 0–10 po pola boda. Najviša i najniža otpadaju, zbir ostale tri množi se **težinom**.

Težina = 1,6 + 0,55 po saltu + 0,3 za lastu, na jednu decimalu:

| Skok | Prst se drži | Težina | Najviše |
|---|---:|---:|---:|
| Na noge, bez salta | 0 s | 1,6 | 48 |
| Lasta, ½ salta | 0,22 s | 2,2 | 66 |
| Na noge, 1 salto | 1,17 s | 2,2 | 66 |
| Lasta, 1½ salta | 1,50 s | 2,7 | 81 |
| Na noge, 2 salta | 2,33 s | 2,7 | 81 |
| Lasta, 2½ salta | 2,80 s | 3,3 | 99 |
| Na noge, 3 salta | 3,50 s | 3,3 | 99 |

Vremena su iz računa prijedloga (24 m, let 3,86 s). Prozor za čist ulaz (greška do 10°) je **83–150 ms**, zavisno od
skoka. To je teško, ali se nauči za nekoliko pokušaja.

**Novo u odnosu na prijedlog:** isti skok drugi put u takmičenju ima težinu manju za 0,3, treći put za 0,6. Bez toga
bi najbolja taktika bila pet puta isti skok. Najviše što se može dobiti je tada 459,0 bodova.

Loš skok je smiješan, a ne strašan: velik pljusak, sudije dignu nizak broj, skakač ispliva i mahne. Nema povreda.

## 3. Sadržaj

- **Takmičenje** (`lasta`): pet skokova, zbir bodova, rang-lista. Svaki skok je malo kasnije u danu, od zlatnog
  popodneva do prvih svjetala na prozorima, pa se slika mijenja a pravila ostaju ista.
- **Zadaci** (`lasta-zadaci`): 24 zadatka u četiri grupe po šest, s 1–3 zvjezdice. Otvaraju se redom, a zadatak na
  kojem si zapeo možeš preskočiti kad riješiš prethodna tri.

| Grupa | Šta uči | Primjer |
|---|---|---|
| Plivačica | pustiti na vrijeme | na noge, ulaz ispod 12° |
| Obala | odraz i salto | 1 salto, odraz u zelenom |
| Most | lasta i dva salta | lasta 1½, ruke raširene bar 1,2 s |
| Finale | vjetar i niz | tri različita skoka, svaki bar 60 bodova |

Vjetar postoji samo u Finalu: strelica prije odraza pokaže smjer, a tijelo se zato okreće do 8 % brže ili sporije.

## 4. Bodovi i rang-lista

- Rekord je zbir takmičenja. Baza čuva cijele brojeve, pa se šalje ×10 (459,0 → 4590); igra i lista prikazuju
  jednu decimalu.
- Server odbija više od 4590.
- `lasta-zadaci` ima svoju rang-listu: broj zvjezdica, pa najkraće vrijeme.

## 5. Ekrani

1. **Početak:** most i prekidač „Na noge / Lasta“, dva dugmeta: Takmičenje i Zadaci. Bez uputstva u prozoru: na prvom
   skoku pored prsta piše „Drži“, „Pusti“, „Drži za salto“, „Raširi ruke“, i više se ne pokaže.
2. **Skok:** gore zbir i visina do vode, dole poruka. Dodir važi bilo gdje na ekranu.
3. **Ocjene:** pet tablica, zbir, ime skoka i težina, dugme „Sljedeći skok“. Dvije ocjene koje otpadaju su zelene.
4. **Kraj:** svih pet skokova u listi, najbolji označen, „Ponovo“.
5. **Zadaci:** četiri grupe sa po šest polja i zvjezdicama.

## 6. Izgled

- **Stil:** ljetni plakat, pune boje, bez obrisa. Nebo od `#CF4238` do `#F8A254`, sunce `#FFF1CF`, most
  `#F6D6A6`, kuće `#5A2340`, voda `#12806F`, dugme `#FFCF5C`.
- **Slova:** Jost (šiljata, plakatska), podskup s našim slovima, 17,7 KB.
- **Šta se pomjera:** skakač, 16 odsjaja sunca na vodi, kapi pri ulazu i kamera koja ga blago prati. Most, nebo i kuće
  su jedna gotova slika.
- **Smanjeno kretanje:** kamera ne prati, odsjaji stoje, kapi je upola manje.

## 7. Brzina i grijanje

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 18 KB | 9,7 KB cijeli fajl |
| Skripta po kadru, let | ≤ 5 ms (95 %) | 2,0 ms sredina, 3,8 ms 95 % |
| Kadrova dok se čeka | ≤ 15/s | 12/s |
| Kadrova kad je aplikacija sakrivena | 0 | 0 |
| Spremno za igru | ≤ 700 ms | 590 ms |
| Platna u memoriji | ≤ 12 MB | 4,7 MB na ekranu + slika scene |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Vrijeme grafičkog čipa i grijanje pravog telefona **nisu
mjereni**.

Kako se to postiže:

- Scena se crta jednom u sliku (1,25 × veličina ekrana), a kadar je jedan `drawImage` te slike, 16 crta i skakač.
- Sljedeće doba dana se sprema u komadima do 4 ms dok sudije dižu tablice, pa između skokova nema zastoja.
- Fizika ide stalnim korakom 1/120 s i ne zavisi od osvježavanja ekrana: isti prst daje isti skok na 60 i 120 Hz.
- Kapi i trag su unaprijed zauzeti nizovi (najviše 48 kapi), pa u letu nema čišćenja memorije.
- Gustina piksela najviše 2. Bez `filter`, `shadowBlur` i zamućenja u toku igre.

## 8. Zvuk i vibracija

Web Audio, bez fajlova: vjetar raste s brzinom pada, čist ulaz je kratak dubok „pljup“, loš je širok šum. Aplauz je
sloj kratkih pljesaka i jači je što je ocjena veća. Vibracija: 10 ms u zelenom dijelu luka i 20 ms na ulazu.

## 9. Baza i značke

Migracija (sljedeći slobodan broj): redovi `lasta` i `lasta-zadaci` u `public.games`, granica 4590 za takmičenje,
`lasta_zadaci_progress(user_id, zadatak, zvjezdice, ms)` s RPC-om za sinhronizaciju po uzoru na `sudoku_sync`, i značke:

| ID | Broji | Pragovi |
|---|---|---|
| `lasta.zvjezdice` | zvjezdice u zadacima | 20 / 45 / 72 |
| `lasta.takmicenje` | najviše bodova u takmičenju | 250 / 330 / 400 |
| `lasta.desetka` | podvig: sve tri ocjene koje se broje su 10 | 1 |

Prva dva broji baza, treću javlja igra (izvor `igra`). Pragove provjeriti poslije prve sedmice.

## 10. Struktura koda

```
src/games/lasta/
  index.ts        GameModule; mount učita LastaApp dinamičkim import()
  LastaApp.ts     ekrani i tok takmičenja
  logic/skok.ts   fizika skoka, čista funkcija (stanje, prst, dt) → stanje
  logic/ocjene.ts sudije, težina, ponovljen skok
  logic/zadaci.ts 24 zadatka i zvjezdice
  view/scena.ts   most i nebo u sliku; view/skakac.ts zglobovi i poze; view/voda.ts
  net/napredak.ts zadaci na nalogu; lokalna kopija po igraču
  zvuk.ts, lasta.css, font/, logo.svg, CODEBASE.md
```

## 11. Provjera

- **Vitest:** za svih sedam skokova iz tabele postoji trenutak puštanja s ulazom ispod 4°; prozor do 10° je bar 80 ms;
  isti prst na 60 i 120 Hz daje isti ugao; najveći zbir je 459,0; zadaci su svi rješivi (automatski skakač).
- **SQL (PGlite):** granica bodova, sinhronizacija, skriveni nalozi, rang-lista zadataka.
- **Chromium:** cijelo takmičenje dodirom na 360 × 640, 390 × 844 i 430 × 932; bez interneta; gost.
- **iPhone:** 10 minuta igre, telefon ne smije biti vruć; ovo prijedlog nije mogao pokazati.

## 12. Koraci

1. `igra/lasta-osnova`: logika s testovima, scena, takmičenje, rekord.
2. `igra/lasta-zadaci`: 24 zadatka, napredak, migracija i značke.
3. `igra/zajednicko-lasta-pocetna`: mala scena i uvod na početnoj (odvojeno, zajednički kod).
4. Dotjerivanje na telefonu, pa izdavanje.

## 13. Rizici

- **Preteško na početku.** Prvi zadaci i ispravljanje u zadnjih 5 m su zato tu; prozori su u jednom fajlu, pa se lako šire.
- **Kratka igra.** Takmičenje traje oko minutu. Zadaci i ponovljen skok s manjom težinom drže je zanimljivom duže, ali
  to je najmanja od pet igara po sadržaju.
- **Stvarni skokovi su opasni.** Bez teksta koji poziva da se to proba i bez prikaza povreda.

## 14. Pitanja za tebe

1. Ime: **Lasta** ili nešto drugo (Skok, Stari most)?
2. Hoćeš li da skakač može birati boju gaćica, kao mala nagrada za zvjezdice?
3. Treba li dvoboj na istom telefonu (skok ti, skok ja)? Lako se doda, ali nije u prvoj verziji.

**Nije u prvoj verziji:** dvoboj, drugi mostovi, publika koja se vidi, snimak skoka za dijeljenje.
