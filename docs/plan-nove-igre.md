# Pet novih igara: pregled i poređenje

Zahtjev vlasnika: pet novih igara, svaka s detaljnim planom i slikom dizajna; moraju biti brze i lijepe.

**Status (2026-12-29):** vlasnik je izabrao **Klikere** i ta igra je napravljena ([plan](plan-klikeri.md)). Ostala četiri
prijedloga ostaju ideje: svaki ima plan, sliku i igrivi prijedlog u jednom fajlu, a u aplikaciji ih nema.
Još četiri prijedloga (Ne ljuti se, Vodovod, Fenjeri, Sevdah) su u [`plan-nove-igre-2.md`](plan-nove-igre-2.md).

## 1. Poređenje

| | Lasta | Ćiro | Klikeri | Jamb | Udica |
|---|---|---|---|---|---|
| Plan | [plan](plan-lasta.md) | [plan](plan-ciro.md) | [plan](plan-klikeri.md) | [plan](plan-jamb.md) | [plan](plan-udica.md) |
| Probaj | [prijedlog](../mockups/lasta.html) | [prijedlog](../mockups/ciro.html) | [prijedlog](../mockups/klikeri.html) | [prijedlog](../mockups/jamb.html) | [prijedlog](../mockups/udica.html) |
| Šta je | skok s mosta | mreža pruga | izbijanje iz kruga | kockice i listić | pecanje i album |
| Osjećaj | uzbudljivo | zamišljeno | nadigravanje | poznato | smirujuće |
| Partija | 1 min | 6–15 min | 3–5 min | 5–20 min | bez kraja |
| Zašto se vraćaš | bolji zbir | nova dolina | izazovi, kesa | rekord, društvo | nove vrste |
| Crtanje | Canvas 2D | Canvas 2D | WebGL2 | HTML i CSS | Canvas 2D |
| Posao | mali | najveći | srednji | najmanji | srednji do velik |
| Glavni rizik | malo sadržaja | balans težine | grafički čip | kućna pravila | mnogo crteža |

Nijedna ne ponavlja postojeće igre: slagalice, karte, riječi, odbrana, vožnja i pregled dokumenata su već tu.

## 2. Preporučen redoslijed

1. **Jamb.** Najmanji posao i rizik, svi znaju pravila, igra se i za stolom.
2. **Klikeri.** Najviše se razlikuje od svega u aplikaciji. Prvi korak odmah odgovori na jedino veliko pitanje: drži li
   pravi telefon 60 kadrova.
3. **Lasta.** Mala i efektna, dobra između dvije veće.
4. **Udica.** Može izaći s dvije vode, pa rasti.
5. **Ćiro.** Najdublja igra, ali traži najviše probe balansa.

## 3. Kako je mjereno

Svih pet prijedloga je mjereno isto: Chromium bez prozora, ekran 390 × 844 uz dvostruku gustinu, **procesor usporen 6
puta**. Vrijeme skripte je uzeto iz stvarnih kadrova dok skripta igra igru dodirom.

| | Lasta | Ćiro | Klikeri | Jamb | Udica |
|---|---:|---:|---:|---:|---:|
| Fajl bez slova, gzip | 9,7 KB | 9,9 KB | 10,2 KB | 5,7 KB | 9,1 KB |
| Slova (podskup) | 17,7 KB | 36,8 KB | 21,9 KB | 24,7 KB | 65,3 KB |
| Spremno | 590 ms | 1.240 ms | 1.298 ms | 271 ms | 495 ms |
| Skripta po kadru, sredina | 2,0 ms | 3,7 ms | 1,6 ms | nema petlje | 3,1 ms |
| Skripta po kadru, 95 % | 3,8 ms | 5,5 ms | 3,3 ms | nema petlje | 4,9 ms |
| Kadrova u sekundi dok igrač miruje | 12 | 36 | 0 | 0 | 18 |

Za 60 kadrova u sekundi jedan kadar smije trajati 16,7 ms. **Nije mjereno:** pravi telefon, grafički čip, grijanje i
baterija. To se provjerava u prvom koraku svake igre, prije ulaganja u sadržaj.

## 4. Pravila brzine za sve nove igre

- Kod igre se učita tek kad se otvori (`import()` u `mount`). Glavni paket aplikacije (308 KB gzip) smije narasti
  najviše 2 KB po igri.
- Kad se ništa ne kreće, ne crta se ništa. Kad je aplikacija sakrivena, sve stoji.
- Što se ne mijenja, nacrta se jednom u sliku.
- Logika ide stalnim korakom, odvojeno od crtanja, pa je igra ista na 60 i 120 Hz.
- Gustina piksela najviše 2; bez zamućenja i sjena koje se računaju u pokretu.
- Bez slika i zvukova iz fajlova. Slova su podskup s našim slovima, a ime fajla sadrži `latin`, inače ih aplikacija ne
  sačuva za rad bez interneta.

## 5. Zajedničko za svaku igru

- Radi bez interneta i kao gost, uspravno, od 360 × 640 naviše, uz `prefers-reduced-motion`.
- Traka aplikacije od 52 px ostaje iznad igre, kao kod svih ostalih; na slikama se vidi.
- Migracija uzima sljedeći slobodan broj u trenutku pripreme (zadnja zauzeta je `0054`). Skriveni nalozi se preskaču u
  svakoj novoj rang-listi.
- Mala scena na početnoj i uvod pri ulasku su odvojena mala promjena `igra/zajednicko-<igra>-pocetna`, jer diraju
  `src/launcher/`.
- Bez emotikona, bez tuđih crteža, muzike i imena.

## 6. Odbačeno

- **Sarajevski tramvaj** (slaganje putnika i linija): odbačeno zbog teške nesreće tramvaja u Sarajevu u februaru 2026.
- **Još jedna slagalica s poljima, kartaška igra ili igra riječi:** te vrste su već pokrivene.
