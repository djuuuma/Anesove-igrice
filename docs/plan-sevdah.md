# Plan: igra „Sevdah“ (`sevdah`)

Pjevaš u mikrofon. Melodija teče niz ekran kao svilena traka, a loptica je tvoj glas: ulijevo je dublje, udesno više. Pogodiš
li visinu, traka procvjeta u vez od ruža; falšaš li, komšije zatvaraju prozore.

**Status (2026-12-29):** verzija 1.7.0 je izašla s pjevanjem **prstom** i s jedanaest starih pjesama. Vlasnik je htio pravo
pjevanje i pjesme koje se znaju, pa je oboje zamijenjeno: igra sluša glas, a pjesama je 16, po žanrovima. Ostalo je da se proba
na telefonu (§11). Bilješke o kodu: [`src/games/sevdah/CODEBASE.md`](../src/games/sevdah/CODEBASE.md).

Prvi igrivi prijedlog ([`mockups/sevdah.html`](../mockups/sevdah.html), [slika](../mockups/sevdah.jpg)) je stariji od igre: u
njemu se još vodi prstom.

## 1. Ideja i šta je naše

- **Ti si pjevač.** Igra ne traži brze prste, nego glas. Ne traži ni školovan glas: pjesma se pomjeri prema tebi.
- **Greška se vidi odmah:** loptica skrene s trake, a vez na tom mjestu izostane.
- Na kraju ostane slika: cijela pjesma kao izvezeni redovi, po jedan za svaki stih, s rupama tamo gdje si promašio.

## 2. Pravila

1. Prvi put igra traži da zapjevaš „aaa“ onako kako ti je najlakše. Prema tom tonu pomjeri svaku pjesmu, najviše za pola oktave.
   Može se ponoviti pred svakom pjesmom.
2. „Zapjevaj“ pokrene saz. U uvodu čuješ prvi ton, pa kreneš s trakom. Riječi stoje uz nju.
3. Do 0,7 polutonova od melodije glas je potpuno čist. Dalje vrijedi sve manje, a na 2,2 polutona ništa.
4. **Oktava se ne gleda:** dubok i visok glas pjevaju istu pjesmu.
5. Između stihova je **dah**. Tu se ništa ne ocjenjuje.
6. **Merak** je prosjek tačnosti kroz cijelu pjesmu, u postocima. Gdje se ne pjeva, vrijedi nulu.

| Merak | Šta piše na kraju |
|---:|---|
| 90 i više | Cijela mahala otvorila prozore. |
| 75–89 | Kafana traži još jednu. |
| 50–74 | Može za svadbu, poslije ponoći. |
| ispod 50 | Komšije zatvaraju prozore. |

„Poslušaj prvo“ otpjeva pjesmu umjesto tebe. Igra ocjenjuje samo visinu, a riječi ne prepoznaje.

## 3. Mikrofon

- **Snimak ne ide nikud.** Zadnjih 40 ms stoji u memoriji samo dok se iz njih ne izračuna visina. Ništa se ne čuva ni ne šalje.
- U pauzi je mikrofon utišan, a na spisku pjesama i kad se aplikacija sakrije je zatvoren.
- **Preko zvučnika** uz tebe svira samo saz. Melodija se ne čuje, jer bi je mikrofon ocijenio umjesto tebe.
- **U slušalicama** se tiho čuje i melodija, pa je lakše.
- **Kašnjenje** (od 30 do 380 ms, zavisno od telefona i slušalica) igra nalazi sama dok pjevaš.
- Koliko je soba bučna mjeri se u uvodu. Ako te 4 sekunde ne čuje, igra to kaže.
- Bez dozvole za mikrofon pjesme se mogu samo slušati, a na ekranu piše kako da se dozvoli.

## 4. Pjesme i prava

| Žanr | Pjesme |
|---|---|
| Naše i komšijske | Kad ja pođoh na Bembašu, Šano dušo, Ajde Jano |
| Za slavlje | Sretan rođendan, Jingle Bells, Oda radosti, Auld Lang Syne |
| Znaju ih svi | Bella ciao, Kalinka, Oči čornije, My Bonnie, La Cucaracha, Korobuška |
| Za najmlađe | Twinkle, Twinkle, Little Star; Frère Jacques; Row, Row, Row Your Boat |

- **Zašto nema današnjih hitova.** Njihove note i riječi su zaštićene, a igra i njen kod su javni. Trebala bi dozvola autora ili
  izdavača. Zato su ovdje narodne pjesme i one kojima je autorsko pravo davno isteklo. To je moja procjena, a ne pravno mišljenje.
- **Izvori.** Deset pjesama je iz notnih zapisa u člancima engleske Wikipedije (`pjesme/poznate.ts`). Šest je iz
  [zbirke Johna Chambersa](https://trillian.mit.edu/~jc/music/abc/) (`pjesme/zbirka.ts`). Izvor piše i pred svakom pjesmom.
- **Provjera.** Skripta je visinu i početak svakog tona uporedila sa zapisom. Sva odstupanja su navedena na vrhu ta dva fajla.
- **Note i riječi po sjećanju se ne pišu.** Zapis ipak može biti drugačiji od verzije koju neko zna.
- Izostavljene su „Hava nagila“ (riječi iz 1918. s političkom pozadinom), „Drunken Sailor“ (zapis nije pjevana melodija),
  „Amazing Grace“ (crkvena) i „If You're Happy and You Know It“ (nejasna prava).
- **Jedanaest starih pjesama** (Kuhačeva zbirka i „Niz Miljacku“) je izbačeno, jer ih niko ne zna. Ostale su u historiji gita.

## 5. Bodovi i rang-lista

- Rekord igre je **zbir meraka svih pjesama** (u desetinkama postotka, najviše 16 × 1000). Tako se isplati naučiti i težu.
- Server odbija više od 1000 po pjesmi. Da li je pjesma stvarno otpjevana ne može znati, kao ni kod ostalih igara za jednog.
- Rezultati iz 1.7.0 su pjevani prstom i na izbačenim pjesmama. Nisu brisani.

## 6. Ekrani

1. **Pjesme:** peškiri po žanrovima. Neotpjevana ima samo nacrt veza, a otpjevana je izvezena onako kako si je otpjevao.
2. **Prije pjesme:** ime, jedna rečenica, izbor „Preko zvučnika“ ili „Imam slušalice“, „Zapjevaj“, „Poslušaj prvo“ i izvor pjesme.
3. **„Aaa“:** crta se puni dok držiš ton.
4. **Pjevanje:** gore ime i merak, uz traku veliki slogovi. Trenutni slog je žut.
5. **Kraj:** merak, presuda, izvezena pjesma sa stihovima, „Još jednom“ i „Pjesme“.

## 7. Izgled

- **Stil:** damast i vez. Podloga je tamnocrvena `#8C1535` s krupnim ružama u dva bliska tona, traka boje kajsije i krema,
  vez zelen `#22806D`, ruže roze, bijele i žute `#FFB02E`.
- **Slova:** Yeseva One za stihove i naslove, Alegreya Sans za ostalo (obje OFL), podskup 24,4 KB.
- **Šta se pomjera:** traka teče, listići i ruže niknu iza glasa. Pozadina stoji.
- **Smanjeno kretanje:** ruže se pojave bez odskoka i nema prstena oko loptice; traka mora teći, jer je to igra.
- **Bez boje:** tačnost se vidi po položaju loptice i cvjetanju, pa boja nije jedini znak.

## 8. Brzina i zvuk

| | Izmjereno* |
|---|---:|
| Kod igre sa svim pjesmama (gzip, bez slova) | 22,5 KB |
| Skripta po kadru dok sluša i crta | 2,5 ms sredina, 4,9 ms 95 % |
| Kadrova na ekranima bez pjevanja | 0 |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Pravi telefon i grijanje **nisu mjereni**.

- Sve je pravi Web Audio, bez fajlova: saz (trzana žica, Karplus-Strong), bas, glas s tri formanta, violina i kratka jeka.
- Melodiju, kad se čuje, nose **glas i violina naizmjenično**, stih po stih (odluka vlasnika).
- U svih 16 pjesama na mirnim tonovima oboje odstupaju najviše 2 centa, a najglasniji trenutak je 0,88 od 1.
- **Slika prati zvuk, a ne obrnuto:** položaj se čita sa sata zvučnog sistema, pa se ne može razići.

## 9. Baza i značke

Migracija `0055_sevdah.sql` (na živoj bazi od 2026-12-29): red `sevdah` u `public.games`, tabela
`sevdah_napredak(user_id, pjesma, merak)` i RPC `sevdah_sync` po uzoru na `klikeri_sync`. Nova pjesma ne traži migraciju.

| ID | Broji | Pragovi |
|---|---|---|
| `sevdah.pjesme` | pjesme s merakom 75 i više | 3 / 7 / 11 |
| `sevdah.merak` | bodovi sa svih pjesama | 3000 / 6500 / 9500 |
| `sevdah.bez-daha` | podvig: 98 % meraka u jednoj pjesmi | 1 |

## 10. Provjera

- **Vitest:** puni taktovi, slogovi se poklapaju s tekstom, svaka pjesma ima izvor i žanr, visina glasa iz uzorka, oktave,
  kašnjenje i ocjena.
- **SQL (PGlite):** granice, spajanje napretka, skriveni nalozi.
- **Umjetni pjevači u Chromiumu**, cijela pjesma u stvarnom vremenu. „Kalinka“: tačan 99 %, običan (malo luta i kasni) 97 %,
  slab 76 %, jedan ton cijelu pjesmu 10 %, tišina 0 %. Običan je na još devet pjesama dobio 95–98 %.
- **Ostalo u Chromiumu:** zabranjen i zauzet mikrofon, stari preglednik, pauza, sakrivena aplikacija (i dok se čeka dozvola),
  slušalice, ekrani 360 × 640, 390 × 844, 430 × 932, 844 × 390 i 1280 × 800.

**Nije urađeno:** pravi glas, pravi telefon i slušanje uhom.

## 11. Koraci

1. ~~Igra s pjevanjem prstom, migracija 0055, izdanje 1.7.0.~~
2. ~~Pjevanje u mikrofon i poznate pjesme po žanrovima.~~ Na grani.
3. Probati na iPhoneu i Androidu: da li te čuje preko zvučnika, kako radi s Bluetooth slušalicama, da li je ocjena pravedna.
4. Prema tome namjestiti pragove iz §2 (`CIST_GLAS`, `FALS` u `logic/sluh.ts`).
5. Kasnije: još pjesama, duet, snimak za dijeljenje.

## 12. Rizici

- **Zvučnik i mikrofon zajedno.** Telefon oduzima saz iz snimka, ali ne svaki jednako dobro. Ako smeta, slušalice pomažu.
- **Bluetooth slušalice** često same pređu u lošiji zvuk čim se uključi mikrofon.
- **Glasan prostor.** Muzika ili drugi glasovi u sobi se ocjenjuju kao tvoji.
- **Ime igre.** Sevdalinka je sada samo jedna od 16 pjesama. Ime se može promijeniti, a slug `sevdah` ostaje.
- **Šala i poštovanje.** Šali se s pjevačem, nikad s pjesmom.
