# Plan: nova igra „Jamb“ (`jamb`)

Pet kockica, tri bacanja, listić s četiri kolone. Jamb kakav se igra za stolom, s pravilima koja aplikacija računa
umjesto tebe, pa ostane samo ono zabavno: baciti i odlučiti gdje upisati.

![Jamb: bacanje, izbor polja i kraj partije](../mockups/jamb.jpg)

Igrivi prijedlog, cijela partija od 48 upisa (jedan fajl, radi na telefonu i bez interneta):
[`mockups/jamb.html`](../mockups/jamb.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje sa ostala četiri prijedloga i
zajednički način mjerenja: [`plan-nove-igre.md`](plan-nove-igre.md).

## 1. Ideja i šta je naše

- Igra koju svi već znaju: ne treba je objašnjavati i igra se godinama. Pravila su narodna, ne pripadaju nikome.
- Većina jamb aplikacija izgleda kao tabela iz Excela. Ovdje je listić velik i čitljiv, a kockice su glavne.
- **Svako slobodno polje odmah pokaže koliko bi dobio.** Ne računa se napamet, a odluka ostane tvoja.
- Nijedan upis nije slučajan: prvi dodir izabere polje, drugi („Upiši 58“) ga upiše.

## 2. Pravila

- Pet kockica, do tri bacanja po upisu. Dodir na kockicu je čuva (pocrni), ponovni dodir je pušta.
- **Kolone:** Nadolje (redom od jedinica), Slobodna (bilo gdje), Nagore (redom od jamba), Najava (polje se kaže poslije
  prvog bacanja i mora se upisati tu).

| Red | Vrijednost |
|---|---|
| 1–6 | zbir tog broja; 60 ili više u šest polja daje **+30** |
| Maks, Min | zbir svih pet kockica |
| Razlika | (Maks − Min) × koliko ima jedinica u koloni |
| Kenta | iz prvog bacanja 66, iz drugog 56, iz trećeg 46 |
| Ful | zbir + 30 |
| Poker | četiri iste + 40 |
| Jamb | pet istih + 50 |

- Razlika se ne računa u minus.
- Nula se smije upisati u svako polje koje je na redu, uz jasnu poruku „Precrtaj“.
- Najviše što listić može dati je 528 po koloni, 2.112 ukupno.

**Kućna pravila** su prekidači na početku partije, a rang-lista prima samo osnovna: šest kockica (računa se najboljih
pet), triling (zbir + 20) i bonus od 50 umjesto 30. Osnovna pravila su potvrđena na
[jednom izvoru](https://en.everybodywiki.com/Yamb_(game)); tvoja mogu biti drugačija, zato §14.

## 3. Modovi

| Mod | ID | Šta je |
|---|---|---|
| **Klasični** | `jamb` | četiri kolone, 48 upisa, 12–20 minuta, čuva se sam |
| **Brzi** | `jamb-brzi` | dvije kolone (Slobodna i Najava), 24 upisa, 5–8 minuta |
| **Za stolom** | ne ide na listu | 2–4 igrača na jednom telefonu, telefon ide iz ruke u ruku |

Za stolom poslije svakog upisa pokaže ime sljedećeg i zbir svih, pa se telefon doda dalje.

## 4. Bodovi i rang-lista

- Bod je zbir listića. Rekordi su odvojeni za Klasični i Brzi.
- Automatski igrač koji uvijek uzme najbolje polje, bez planiranja, u 300 partija dobio je:

| Najmanje | 10 % | Sredina | 90 % | Najviše |
|---:|---:|---:|---:|---:|
| 532 | 661 | **801** | 926 | 1.067 |

  Dobar igrač bi trebao prelaziti 900. Pragovi znački su iz ovoga.
- Server odbija više od 2.112 (Klasični) i 1.056 (Brzi).
- Kockice dolaze iz `src/lib/rng.ts`, a partija čuva broj iz kojeg su nastale. Sve kockice imaju istu šansu; to
  provjerava test.

## 5. Ekrani

1. **Početak:** Klasični, Brzi, Za stolom, i mali red „Kućna pravila“. Započeta partija ima „Nastavi“.
2. **Partija:** gore broj bacanja i ukupno, u sredini cijeli listić bez pomjeranja, ispod kockice, na dnu jedno dugme.
   Na 360 × 640 listić staje cijeli; polje je tada 66 × 23 px, pa dodir hvata najbliže slobodno.
3. **Izabrano polje** je crveno i dugme se pretvori u „Baci opet“ i „Upiši 58“.
4. **Kraj:** ukupno, koliko je više od rekorda, četiri stupca po kolonama, bonusi i jambovi.

Uputstvo je jedan ekran s tabelom iz §2, iza dugmeta sa znakom pitanja.

## 6. Izgled

- **Stil:** štampan listić i velika kocka. Žuta `#FFC62B`, crna `#191714`, bijela, i crvena `#D92D20` samo za ono što
  je izabrano ili važno.
- **Slova:** Archivo (široka i debela za brojeve), podskup 24,7 KB. Brojevi su iste širine, pa kolone stoje mirno.
- **Kockice:** prave se od šest stranica u 3D-u, bacanje traje 0,9 s i svaka padne malo kasnije.
- **Smanjeno kretanje:** kockice se samo zamijene.
- **Tamna tema:** žuta ostaje; za večer postoji tamnija verzija podloge `#D9A21B`, da ekran ne bliješti.

## 7. Brzina i grijanje

Najlakša igra od pet: nema platna ni petlje.

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 14 KB | 5,7 KB cijeli fajl |
| Kadrova dok se razmišlja | **0** | 0 |
| Elemenata na stranici | ≤ 300 | 264 |
| Spremno za igru | ≤ 300 ms | 271 ms |
| Platna u memoriji | 0 | 0 |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Pravi telefon **nije mjeren**.

Kako se to postiže:

- Ishod se zna prije animacije. Kockice pomjera pregledač sam (`transform`), bez JavaScripta po kadru.
- Poslije dodira se mijenjaju samo polja koja su se promijenila, a ne cijeli listić.
- Bez sjena koje se računaju u pokretu: sjena kockice je gotova mrlja koja se skalira.
- Moguće vrijednosti za 48 polja računaju se jednom po bacanju, ispod 1 ms.

## 8. Zvuk i vibracija

Web Audio, bez fajlova. Kockice: 6–9 kratkih drvenih udaraca po bacanju, nikad isti raspored. Upis: olovka po papiru
(kratak šum). Jamb: tri tona naviše. Vibracija 10 ms kad kockice stanu, 30 ms za jamb.

## 9. Baza i značke

Migracija (sljedeći slobodan broj): redovi `jamb` i `jamb-brzi` u `public.games`, granice bodova, značke. Partija u
toku se čuva samo na telefonu, po igraču.

| ID | Broji | Pragovi |
|---|---|---|
| `jamb.rekord` | najviše u Klasičnom | 800 / 950 / 1.100 |
| `jamb.jambovi` | upisani jambovi ukupno | 5 / 25 / 100 |
| `jamb.iz-ruke` | podvig: jamb iz prvog bacanja u Najavi | 1 |

Prvu broji baza, druge dvije javlja igra (izvor `igra`).

## 10. Struktura koda

```
src/games/jamb/
  index.ts           GameModule s dva moda; mount učita JambApp dinamičkim import()
  JambApp.ts         ekrani, čuvanje, Za stolom
  logic/bodovi.ts    vrijednost svakog reda, bonus, razlika
  logic/partija.ts   koje polje je dozvoljeno, najava, kraj (čisto, iz broja partije)
  logic/pravila.ts   osnovna i kućna pravila
  view/listic.ts, view/kockice.ts, view/kraj.ts
  sacuvano.ts, zvuk.ts, jamb.css, font/, logo.svg, CODEBASE.md
```

## 11. Provjera

- **Vitest:** svaki red s primjerima i graničnim slučajevima (jamb kao poker, kenta iz svakog bacanja, bonus na 59 i
  60, razlika u minusu); redoslijed kolona; najava samo poslije prvog bacanja; 60.000 bacanja ima ravnomjerne brojeve;
  nastavak partije je isti; najveći zbir 2.112.
- **Automatski igrač** iz prijedloga postaje test da se ukupna težina ne pomjeri slučajno.
- **SQL (PGlite):** granice, značke, skriveni nalozi.
- **Chromium:** cijela partija dodirom na 360 × 640 i 430 × 932; veća slova u sistemu; čitač ekrana čita „Ful,
  slobodna, 58“.

## 12. Koraci

1. `igra/jamb-klasicni`: logika s testovima, listić, kockice, Klasični i Brzi, čuvanje.
2. `igra/jamb-za-stolom`: 2–4 igrača, kućna pravila, uputstvo, zvuk, migracija i značke.
3. `igra/zajednicko-jamb-pocetna`: mala scena i uvod na početnoj.

Najmanji rizik i najmanji posao od pet, pa je dobar prvi izbor.

## 13. Rizici

- **Kućna pravila.** Ko igra drugačije, smetaće mu naša; zato prekidači i pitanja ispod.
- **Mali ekran.** Listić ima 15 redova i četiri kolone; provjereno na 360 × 640, ali s vrlo krupnim slovima u telefonu
  mora se malo pomjerati.
- **„Kockice su namještene.“** Uputstvo kaže kako se biraju, a statistika pokaže koliko je puta pao koji broj.

## 14. Pitanja za tebe

1. Igraš li s pet ili šest kockica? Ima li kod tebe triling?
2. Je li bonus 30 za 60 i više, i vrijedi li kenta 66 / 56 / 46?
3. Hoćeš li kasnije jamb preko interneta, kao grupe u Šestoboju? Plan ga ostavlja za drugu fazu.

**Nije u prvoj verziji:** igra preko interneta, više od četiri kolone, savjet šta upisati.
