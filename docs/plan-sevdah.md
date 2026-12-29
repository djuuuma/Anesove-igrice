# Plan: nova igra „Sevdah“ (`sevdah`)

Pjevaš prstom. Melodija teče niz ekran kao svilena traka, a gdje držiš prst, tamo je tvoj glas. Pratiš li je dobro, traka
procvjeta u vez od ruža; skreneš li, glas falša i komšije zatvaraju prozore.

![Sevdah: početak pjesme, pjevanje i izvezena pjesma](../mockups/sevdah.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta, **uključi zvuk**):
[`mockups/sevdah.html`](../mockups/sevdah.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje s ostala tri prijedloga i način
mjerenja: [`plan-nove-igre-2.md`](plan-nove-igre-2.md).

> **Pjesma u prijedlogu nije sevdalinka.** Tekst i napjev („Niz Miljacku“) su napisani za ovu probu, u istom tonskom rodu. Za
> stvarne sevdalinke nisam uspio doći do provjerenih nota, a po sjećanju ih ne želim pisati. To je prvi korak plana (§3).

## 1. Ideja i šta je naše

- Muzičke igre su obično udaranje po dugmadima u ritmu. Sevdalinka se tako ne može igrati: ona je **razvučena, klizi i
  treperi**. Zato se ovdje ne udara, nego se glas vodi.
- **Ti si pjevač, a ne publika.** Glas pravi telefon, ali visinu određuje tvoj prst. Greška se čuje, a ne samo piše.
- **Ukras je dio pjesme.** Treperenje je na traci talas; ko ga isprati, dobije ružu na tom mjestu.
- Na kraju ostane slika: cijela pjesma kao četiri izvezena reda, s rupama tamo gdje si promašio.
- Sevdalinka je od 4. decembra 2024. na
  [UNESCO-voj listi nematerijalne baštine](https://ich.unesco.org/en/RL/sevdalinka-traditional-urban-folk-song-01872?RL=01872).

## 2. Pravila

1. „Zapjevaj“ pokrene pratnju: četiri dobe uvoda, pa prvi stih.
2. Traka teče odozgo. Na isprekidanoj crti držiš prst i pomjeraš ga lijevo (niže) i desno (više). Prst može biti bilo gdje po
   visini ekrana, važan je samo pravac lijevo–desno.
3. Do 20 px od sredine trake glas je potpuno čist. Dalje sve više falša, a na 52 px ne vrijedi ništa.
4. Između stihova je **dah**: digneš prst. Ko ga ne digne, ne gubi ništa: glas svejedno utihne.
5. **Merak** je prosjek tačnosti kroz cijelu pjesmu, u postocima.

| Merak | Šta piše na kraju |
|---:|---|
| 90 i više | Cijela mahala otvorila prozore. |
| 75–89 | Kafana traži još jednu. |
| 50–74 | Može za svadbu, poslije ponoći. |
| ispod 50 | Komšije zatvaraju prozore. |

„Poslušaj prvo“ otpjeva pjesmu umjesto tebe, dok prst sam ide po traci.

## 3. Pjesme i prava

**Osam pjesama** u prvoj verziji, svaka 40–70 sekundi (jedna do dvije strofe), od laganih s malo tonova do onih s dugim
ukrasima.

Za svaku pjesmu moraju biti provjerene **tri stvari, s izvorom upisanim uz pjesmu**: napjev, tekst i prava.

- **Kandidati:** „Kad ja pođoh na Bembašu“ i „Moj dilbere“ (vode se kao narodne, autor nepoznat). „Kraj tanana šadrvana“ ima
  književni izvor (Heine, prevod), pa traži posebnu provjeru. Nijedna još nije provjerena do kraja.
- **Moguć izvor nota:** zbirka Ludvíka Kube „Pjesme i napjevi iz Bosne i Hercegovine“, prvi put objavljena u Glasniku
  Zemaljskog muzeja 1906–1910, a dopunjena
  [1984.](https://cambridge.org/core/journals/yearbook-for-traditional-music/article/ludvik-kuba-pjesme-i-napjevi-iz-bosne-i-hercegovine-drugo-izdanje-pripremio-dopunio-neobjavljenim-pjesmama-i-dodao-indekse-cvjetko-rihtman-uz-saradnju-ljube-simic-miroslave-fulanovicsosic-i-dunje-rihtmansotric-sarajevo-svjetlost-oour-izdavacka-djelatnost-1984-623-pp-cloth-4-500-copies-printed/B4D9AA595298974DA07480576544F53F)
  Kuba je umro 1956, pa bi uz rok od 70 godina njegovi zapisi bili slobodni od 1. januara 2027. Izdanje iz 1984. ima svoja
  prava, pa se koristi samo prvo. **Ovo su podaci iz rezultata pretrage:** same stranice odavde nisam mogao otvoriti, a račun
  roka nije pravno mišljenje. Oboje se potvrđuje u prvom koraku.
- **Tuđi snimci i aranžmani se ne koriste.** Pratnju svaki put svira telefon.
- **Neko ko zna sevdah mora preslušati svaku pjesmu** prije izdavanja. Strojni glas i pogrešan ukras bi bili gori nego da
  igre nema.

## 4. Bodovi i rang-lista

- Rekord igre je **zbir meraka svih pjesama** (u desetinkama postotka, najviše 8 × 1000). Tako se isplati naučiti i težu.
- Svaka pjesma na izboru pokazuje tvoj najbolji merak.
- Server odbija više od 1000 po pjesmi. Da li je pjesma stvarno otpjevana ne može znati, kao ni kod ostalih igara za jednog.

## 5. Ekrani

1. **Pjesme:** osam peškira jedan ispod drugog. Neotpjevana ima samo nacrt veza, otpjevana je izvezena onako kako si je
   otpjevao.
2. **Prije pjesme:** traka se već vidi, ispod ime, jedna rečenica, „Zapjevaj“ i „Poslušaj prvo“.
3. **Pjevanje:** gore ime i merak, uz traku veliki slogovi. Trenutni slog je žut.
4. **Kraj:** merak, presuda, izvezena pjesma sa stihovima, „Još jednom“ i „Pjesma“.

## 6. Izgled

- **Stil:** damast i vez. Podloga je tamnocrvena `#8C1535` s krupnim ružama u dva bliska tona, traka boje kajsije i krema,
  vez zelen `#22806D`, ruže roze, bijele i žute `#FFB02E`.
- **Slova:** Yeseva One za stihove i naslove, Alegreya Sans za ostalo (obje OFL), podskup 32,3 KB.
- **Šta se pomjera:** traka teče, listići i ruže niknu iza prsta. Pozadina stoji.
- **Smanjeno kretanje:** ruže se pojave bez odskoka i nema prstena oko prsta; traka mora teći, jer je to igra.
- **Bez boje:** tačnost se čuje i vidi po cvjetanju, pa boja nije jedini znak.

## 7. Brzina i grijanje

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 18 KB | 9,2 KB cijeli fajl |
| Slova | ≤ 33 KB | 32,3 KB |
| Pjesma (podaci) | ≤ 1 KB | oko 1 KB |
| Skripta po kadru, pjevanje | ≤ 5 ms (95 %) | 2,9 ms sredina, 4,9 ms 95 % |
| Kadrova na ekranima bez pjevanja | 0 | 0 |
| Spremno za igru | ≤ 600 ms | 509 ms |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Tako usporen je stizao **oko 27 kadrova u sekundi**, jer
široke linije crta procesor, a ne grafički čip. Pravi telefon i grijanje **nisu mjereni**.

- Ovo je jedina od četiri igre koja crta stalno, ali samo dok pjesma traje.
- U igri se traka unaprijed nacrta u komade visine pola ekrana. Kadar tada samo pomjeri dvije ili tri slike i docrta vez oko
  prsta. To je prvi zadatak, prije drugih pjesama.
- **Slika prati zvuk, a ne obrnuto:** položaj se čita sa sata zvučnog sistema, pa se ne može razići.
- Žice se izračunaju jednom po tonu; glas su dva oscilatora i tri filtera.

## 8. Zvuk

Sve pravi Web Audio, bez fajlova: saz (trzana žica, algoritam Karplus-Strong), bas na prvoj i trećoj dobi, glas s tri
formanta i blagim treperenjem, i kratka jeka.

Izmjereno na prijedlogu dok se pjesma sama pjeva: na dugim tonovima glas odstupa **najviše 8 centi** (cent je
stoti dio polutona), što se praktično ne čuje. Najglasniji trenutak je 0,81 od 1, pa nema krčanja. **Kako zvuči uhu nisam
mogao provjeriti:** to
moraš poslušati ti.

Bez zvuka igra nema smisla, pa ako su efekti isključeni u Postavkama, na početku stoji „Uključi zvuk“. Isto važi za
prekidač na
iPhoneu, koji zna utišati Web Audio.

## 9. Baza i značke

Sljedeći slobodan broj migracije (sad je to 0055): red `sevdah` u `public.games`, tabela
`sevdah_napredak(user_id, pjesma, merak)` i RPC `sevdah_sync` po uzoru na `klikeri_sync`.

| ID | Broji | Pragovi |
|---|---|---|
| `sevdah.pjesme` | pjesme s merakom 75 i više | 2 / 5 / 8 |
| `sevdah.merak` | zbir meraka u postocima | 300 / 560 / 720 |
| `sevdah.bez-daha` | podvig: 98 % meraka u jednoj pjesmi | 1 |

## 10. Struktura koda

```
src/games/sevdah/
  index.ts         GameModule; mount: lijeno(() => import('./igra'))
  igra.ts          stilovi i pokreni(); SevdahApp.ts ekrani i tok
  logic/pjesma.ts  slogovi, dobe i visine u krivu glasa (čisto)
  logic/merak.ts   tačnost po trenutku, zbir, presuda
  pjesme/*.ts      jedna pjesma po fajlu: note, tekst, akordi, izvor i prava
  zvuk/glas.ts, zvuk/saz.ts, zvuk/pratnja.ts
  view/traka.ts, view/vez.ts, view/podloga.ts
  net/napredak.ts, sevdah.css, font/, logo.svg, CODEBASE.md
```

## 11. Provjera

- **Vitest:** zbir doba u svakoj pjesmi je cio broj taktova, slogovi se poklapaju s tekstom, svaka pjesma ima izvor, visine
  stanu u širinu ekrana, tačan prst daje 100 %, a pomak od 40 px ispod 50 %.
- **Zvuk (skripta):** odstupanje tona ispod 15 centi i najglasniji trenutak ispod 0,95 za svaku pjesmu.
- **SQL (PGlite):** granice, spajanje napretka, skriveni nalozi.
- **Chromium:** cijela pjesma dodirom na 360 × 640, 390 × 844 i 430 × 932; izlazak iz aplikacije usred stiha.
- **Telefon:** kašnjenje zvuka iza prsta, posebno s Bluetooth slušalicama; 60 kadrova; pet pjesama zaredom bez grijanja.

Urađeno na prijedlogu: skripta je otpjevala cijelu pjesmu u stvarnom vremenu. Tačan prst je dobio 100 %, a pomaknut za 40 px
37 %, bez greške.

## 12. Koraci

Svaka stavka je jedan commit.

1. **Bez koda:** note, tekst i prava za osam pjesama, tebi na uvid. Bez toga se dalje ne ide.
2. `igra/sevdah-osnova`: kriva glasa s testovima · saz i glas · traka u komadima · vez · ocjena i kraj, sve s jednom
   provjerenom pjesmom. **Ovdje stati i poslušati.**
3. `igra/sevdah-pjesme`: ostalih sedam pjesama · ekran s peškirima · čuvanje na uređaju.
4. `igra/sevdah-napredak`: migracija s testom · rang-lista i značke.
5. `igra/zajednicko-sevdah-pocetna`: sličica i uvod na početnoj (odvojeno, zajednički kod).

## 13. Rizici

- **Glas.** Ako strojni glas ne bude lijep, melodiju preuzima violina ili klarinet, koje je lakše napraviti. Pravila
  ostaju ista.
- **Prava i tačnost pjesama** (§3). Ovo je jedina od četiri igre koja može zapeti na nečemu što nije kod.
- **Kašnjenje na slušalicama.** Glas zaostaje za prstom; ocjena zato gleda prst, a ne zvuk.
- **Šala i poštovanje.** Šali se s pjevačem, nikad s pjesmom.

## 14. Pitanja za tebe

1. Poslušaj prijedlog. Da li ti glas prija, ili da melodiju svira violina?
2. Koje pjesme su ti obavezne?
3. Znaš li nekoga ko pjeva ili svira sevdah, da presluša prije izdavanja?

**Nije u prvoj verziji:** pjevanje u mikrofon, duet, snimak za dijeljenje, druge vrste pjesama.
