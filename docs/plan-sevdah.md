# Plan: nova igra „Sevdah“ (`sevdah`)

Pjevaš prstom. Melodija teče niz ekran kao svilena traka, a gdje držiš prst, tamo je tvoj glas. Pratiš li je dobro, traka
procvjeta u vez od ruža; skreneš li, glas falša i komšije zatvaraju prozore.

![Sevdah: početak pjesme, pjevanje i izvezena pjesma](../mockups/sevdah.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta, **uključi zvuk**):
[`mockups/sevdah.html`](../mockups/sevdah.html).

**Status (2026-12-29):** igra je napravljena na grani `claude/festive-rubin-cblvad`: jedanaest pjesama, rang-lista i značke.
Ostalo je da je neko posluša (§12), da se pokrene migracija `0055_sevdah.sql` i da se grana spoji. Bilješke o kodu:
[`src/games/sevdah/CODEBASE.md`](../src/games/sevdah/CODEBASE.md). Slika i prijedlog iznad su stariji od igre: u njima je samo
„Niz Miljacku“.

## 1. Ideja i šta je naše

- Muzičke igre su obično udaranje po dugmadima u ritmu. Sevdalinka se tako ne može igrati: ona je **razvučena, klizi i
  treperi**. Zato se ovdje ne udara, nego se glas vodi.
- **Ti si pjevač, a ne publika.** Glas pravi telefon, ali visinu određuje tvoj prst. Greška se čuje, a ne samo piše.
- **Ukras je dio pjesme.** Treperenje je na traci talas; ko ga isprati, dobije ružu na tom mjestu.
- Na kraju ostane slika: cijela pjesma kao izvezeni redovi, po jedan za svaki stih, s rupama tamo gdje si promašio.
- Sevdalinka je od 4. decembra 2024. na
  [UNESCO-voj listi nematerijalne baštine](https://ich.unesco.org/en/RL/sevdalinka-traditional-urban-folk-song-01872?RL=01872).

## 2. Pravila

1. „Zapjevaj“ pokrene pratnju: jedan ili više taktova uvoda, pa prvi stih.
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

Jedanaest pjesama, od 25 do 64 sekunde. Deset je pravih, sve iz jedne zbirke: **Franjo Š. Kuhač, „Južno-slovjenske narodne
popievke“** (Zagreb 1879–1881). Kuhač je umro 1911, pa je zbirka zbog starosti slobodna. Slike stranica su na
[archive.org](https://archive.org/details/junoslovjenskena00kuha).

| Pjesma na ekranu, od lakše | Odakle je | Knjiga i broj |
|---|---|---|
| Djevojčica ružu brala | Hercegovina | III, 844 |
| Sarajevo rano zatvoreno | Bosna | II, 764 |
| Kolika je Jahorina planina | Sarajevo | III, 820 |
| U Omera više Sarajeva | Sarajevo | IV, 1508 |
| Bolan mi leži Kara Mustafa | Bihać | III, 864 |
| Kiša ide i pomalo snijega | Kozarac | III, 811 |
| Nema takve lule | Banja Luka | III, 861 |
| Niz Miljacku | **nova**, napisana za igru | — |
| Majka Maru preko gore zvala | Kreševo | III, 830 |
| Dva su cvijeta | Travnik | II, 729 |
| Udaralo u tamburu đače | Bosna | II, 619 |

- **Sevdalinka ili narodna.** U zbirci uz pjesmu stoji samo odakle je. Potvrdu da je sevdalinka našao sam samo za
  [„Kolika je Jahorina planina“](https://en.wikipedia.org/wiki/List_of_Bosnia_and_Herzegovina_folk_songs), pa jedino uz nju
  tako i piše. Uz ostale piše „narodna iz …“.
- **Kako su note provjerene.** Prepisane su sa slika stranica, pa upoređene dvaput: program je na slikama sam tražio glave
  nota, a sve redove sa sumnjivim mjestima pregledao sam uvećane, s ucrtanim tonovima. Nijedna visina tona nije bila
  pogrešna. Trajanja, predznake i tekst je provjerilo samo čitanje, i test da svaka pjesma ima pune taktove.
- **Šta je drugačije od zapisa** piše na vrhu `pjesme/kuhac.ts`: dah uzet od zadnjeg tona, visina prilagođena glasu, sporiji
  „Udaralo u tamburu“, današnji pravopis i pojednostavljena pratnja.
- **Najpoznatijih nema** („Kad ja pođoh na Bembašu“, „Moj dilbere“, „Kraj tanana šadrvana“): nisu u ovoj zbirci, a note po
  sjećanju ne pišem. Moguć sljedeći izvor je Ludvík Kuba, „Pjesme i napjevi iz Bosne i Hercegovine“ (Glasnik Zemaljskog muzeja,
  1906–1910). Kuba je umro 1956, pa bi uz rok od 70 godina njegovi zapisi bili slobodni od 1. januara 2027. To su podaci iz
  pretrage i nisu pravno mišljenje; prije korištenja ih treba potvrditi.
- **Tuđi snimci i aranžmani se ne koriste.** Pratnju svaki put svira telefon.
- **Neko ko zna sevdah mora preslušati svaku pjesmu** prije izdavanja.

## 4. Bodovi i rang-lista

- Rekord igre je **zbir meraka svih pjesama** (u desetinkama postotka, najviše 11 × 1000). Tako se isplati naučiti i težu.
- Svaka pjesma na izboru pokazuje tvoj najbolji merak.
- Server odbija više od 1000 po pjesmi. Da li je pjesma stvarno otpjevana ne može znati, kao ni kod ostalih igara za jednog.

## 5. Ekrani

1. **Pjesme:** jedanaest peškira jedan ispod drugog, od lakše pjesme. Neotpjevana ima samo nacrt veza, a
   otpjevana je izvezena onako kako si je otpjevao.
2. **Prije pjesme:** traka se već vidi, ispod ime, jedna rečenica, izbor „Glas i violina“, „Glas“ ili „Violina“, „Zapjevaj“, „Poslušaj prvo“ i
   izvor pjesme.
3. **Pjevanje:** gore ime i merak, uz traku veliki slogovi. Trenutni slog je žut.
4. **Kraj:** merak, presuda, izvezena pjesma sa stihovima, „Još jednom“ i „Pjesme“.

## 6. Izgled

- **Stil:** damast i vez. Podloga je tamnocrvena `#8C1535` s krupnim ružama u dva bliska tona, traka boje kajsije i krema,
  vez zelen `#22806D`, ruže roze, bijele i žute `#FFB02E`.
- **Slova:** Yeseva One za stihove i naslove, Alegreya Sans za ostalo (obje OFL), podskup 32,3 KB.
- **Šta se pomjera:** traka teče, listići i ruže niknu iza prsta. Pozadina stoji.
- **Smanjeno kretanje:** ruže se pojave bez odskoka i nema prstena oko prsta; traka mora teći, jer je to igra.
- **Bez boje:** tačnost se čuje i vidi po cvjetanju, pa boja nije jedini znak.

## 7. Brzina i grijanje

| | Cilj | Izmjereno u igri* |
|---|---:|---:|
| Kod igre sa svim pjesmama (gzip, bez slova) | ≤ 18 KB | 17,1 KB |
| Slova | ≤ 33 KB | 32,3 KB |
| Skripta po kadru, pjevanje | ≤ 5 ms (95 %) | 2,2 ms sredina, 4,0 ms 95 % |
| Kadrova na ekranima bez pjevanja | 0 | 0 |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2: 37–41 kadar u sekundi, a u prijedlogu oko 27. Bez usporavanja je
60. Pravi telefon i grijanje **nisu mjereni**.

- Ovo je jedina od četiri igre koja crta stalno, ali samo dok pjesma traje.
- Traka se unaprijed nacrta u komade visine pola ekrana. Kadar samo pomjeri nekoliko slika i docrta vez oko prsta.
- U pauzi i na spisku zvučni sistem spava.
- **Slika prati zvuk, a ne obrnuto:** položaj se čita sa sata zvučnog sistema, pa se ne može razići.
- Žice se izračunaju jednom po tonu; glas su dva oscilatora i tri filtera.

## 8. Zvuk

Sve pravi Web Audio, bez fajlova: saz (trzana žica, algoritam Karplus-Strong), bas na prvoj i trećoj dobi, glas s tri
formanta i blagim treperenjem, i kratka jeka.

**Melodiju nose glas i violina naizmjenično**, stih po stih (odluka vlasnika, 2026-12-29). Smjena je uvijek na dahu, pa stihovi
otpjevani u jednom dahu ostaju kod istog. Pred pjesmom se može izabrati i samo jedno.

Izmjereno za svaku od 11 pjesama: na mirnim tonovima i glas i violina odstupaju **najviše 2 centa** (cent je stoti dio
polutona), a najglasniji trenutak je 0,87 od 1, pa nema krčanja. Glas i violina su jednako glasni (razlika
do 2 dB), a smjena ne pucketa. **Kako zvuči uhu nisam mogao provjeriti:** to moraš poslušati
ti.

Ako su efekti isključeni u Postavkama, pred pjesmom stoji „Zvuk je isključen. Uključi ga“. Igra radi i bez zvuka.

## 9. Baza i značke

Migracija `0055_sevdah.sql` (**još nije pokrenuta na živoj bazi**): red `sevdah` u `public.games`, tabela
`sevdah_napredak(user_id, pjesma, merak)` i RPC `sevdah_sync` po uzoru na `klikeri_sync`. Nova pjesma ne traži migraciju.

| ID | Broji | Pragovi |
|---|---|---|
| `sevdah.pjesme` | pjesme s merakom 75 i više | 3 / 7 / 11 |
| `sevdah.merak` | bodovi sa svih pjesama | 3000 / 6500 / 9500 |
| `sevdah.bez-daha` | podvig: 98 % meraka u jednoj pjesmi | 1 |

## 10. Struktura koda

Opis fajlova je u [`src/games/sevdah/CODEBASE.md`](../src/games/sevdah/CODEBASE.md).

## 11. Provjera

- **Vitest:** zbir doba u svakoj pjesmi je cio broj taktova, slogovi se poklapaju s tekstom, svaka pjesma ima izvor, visine
  stanu u širinu ekrana, tačan prst daje 100 %, a pomak od 40 px ispod 50 %.
- **Zvuk (skripta):** odstupanje tona ispod 15 centi i najglasniji trenutak ispod 0,95 za svaku pjesmu.
- **SQL (PGlite):** granice, spajanje napretka, skriveni nalozi.
- **Chromium:** cijela pjesma dodirom na 360 × 640, 390 × 844 i 430 × 932; izlazak iz aplikacije usred stiha.
- **Telefon:** kašnjenje zvuka iza prsta, posebno s Bluetooth slušalicama; 60 kadrova; pet pjesama zaredom bez grijanja.

**Urađeno na igri (2026-12-29):** Vitest i PGlite prolaze. Skripta je u stvarnom vremenu, dodirom, otpjevala tri cijele pjesme
(najbržu, najsporiju i onu s promjenom takta): tačan prst 100 % na sve tri veličine, pomaknut za 40 px 38 %. Provjereni su i
izlazak iz aplikacije, strelica nazad, isključen zvuk, smanjeno kretanje, rad bez interneta i zvuk svih pjesama.
**Nije urađeno:** ništa na pravom telefonu, ni slušanje.

## 12. Koraci

1. ~~Pjesme, logika, zvuk, izgled, čuvanje, migracija s testom, početna.~~ Napravljeno.
2. Poslušati na telefonu, zatim ispraviti šta smeta.
3. Pokrenuti migraciju 0055, spojiti u `development` i izdati.
4. Kasnije: još pjesama, prvo one najpoznatije (§3).

## 13. Rizici

- **Glas.** Strojni glas se možda neće svidjeti svakome, pa igrač može izabrati samo violinu. Pravila ostaju ista.
- **Prava i tačnost pjesama** (§3). Napjev je tačan prema zapisu iz 1879–1881, ali se danas možda pjeva drugačije.
- **Kašnjenje na slušalicama.** Glas zaostaje za prstom; ocjena zato gleda prst, a ne zvuk.
- **Šala i poštovanje.** Šali se s pjevačem, nikad s pjesmom.

## 14. Odgovori i otvoreno

- Glas ili violina: malo jedno, malo drugo (§8).
- Obaveznih pjesama nema.
- Otvoreno: znaš li nekoga ko pjeva ili svira sevdah, da presluša prije izdavanja?

**Nije u prvoj verziji:** pjevanje u mikrofon, duet, snimak za dijeljenje, druge vrste pjesama.
