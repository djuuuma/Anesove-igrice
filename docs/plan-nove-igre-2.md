# Još četiri nove igre: pregled i poređenje

Zahtjev vlasnika: od sto ideja izabrane su četiri, svaka s planom i prijedlogom dizajna.

**Status (2026-12-29):** prijedlozi na uvid. Svaka igra ima plan, sliku i igrivi prijedlog u jednom fajlu. U aplikaciji
je napravljen samo Sevdah ([stanje](plan-sevdah.md)); mjere ispod su s prijedloga. Prvih pet prijedloga je u [`plan-nove-igre.md`](plan-nove-igre.md).

## 1. Poređenje

| | Ne ljuti se | Vodovod | Fenjeri | Sevdah |
|---|---|---|---|---|
| Plan | [plan](plan-ne-ljuti-se.md) | [plan](plan-vodovod.md) | [plan](plan-fenjeri.md) | [plan](plan-sevdah.md) |
| Probaj | [prijedlog](../mockups/ne-ljuti-se.html) | [prijedlog](../mockups/vodovod.html) | [prijedlog](../mockups/fenjeri.html) | [prijedlog](../mockups/sevdah.html) |
| Šta je | društvena igra | okretanje kanala | zraka i ogledala | pjevanje prstom |
| Naše | četiri table, kutije s moćima, figure se ljute | mahala ozeleni, topla voda | stvarno svjetlo i zora | glas prati prst, vez |
| Osjećaj | smijeh i inat | smirujuće | tiho i napeto | merak |
| Partija | 7 ili 17 min | 1–3 min po nivou | 1–4 min po nivou | oko 1 min |
| Zašto se vraćaš | društvo | nova mahala | nova tvrđava | bolji merak, nova pjesma |
| Crtanje | HTML, CSS i SVG | Canvas 2D | Canvas 2D | Canvas 2D i zvuk |
| Posao | srednji, uživo je veći dio | najmanji | srednji | srednji, pjesme posebno |
| Glavni rizik | igra uživo | jednoličnost | mrak na suncu | prava i glas |

Trajanje za Ne ljuti se je izmjereno na prijedlogu, za ostale je procjena.

## 2. Preporučen redoslijed

1. **Ne ljuti se.** Zna je svako, a dio protiv računara i za istim telefonom može izaći prije igre uživo.
2. **Vodovod.** Najmanji posao i najmanji rizik; nivoe već pravi skripta.
3. **Sevdah.** Najviše se razlikuje od svega što postoji. Skupljanje pjesama i provjera prava su posao bez koda, pa mogu
   početi odmah, uz prve dvije igre.
4. **Fenjeri.** Lijepa, ali iste vrste kao Vodovod (nivoi i zvjezdice), pa je bolje da između njih bude Sevdah.

## 3. Kako je mjereno

Isto kao za prvih pet: Chromium bez prozora, ekran 390 × 844 uz dvostruku gustinu, **procesor usporen 6 puta**. Vrijeme
skripte je uzeto iz stvarnih kadrova dok se igra.

| | Ne ljuti se | Vodovod | Fenjeri | Sevdah |
|---|---:|---:|---:|---:|
| Fajl bez slova, gzip | 23,2 KB | 9,8 KB | 11,3 KB | 9,2 KB |
| Slova (podskup) | 29,8 KB | 13,4 KB | 19,5 KB | 32,3 KB |
| Spremno | 390 ms | 646 ms | 803 ms | 509 ms |
| Skripta po kadru, sredina | nema petlje | 4,0 ms | 3,0 ms | 2,9 ms |
| Skripta po kadru, 95 % | nema petlje | 7,4 ms | 5,4 ms | 4,9 ms |
| Kadrova u sekundi dok igrač miruje | 0 | 0 | 0 | 0 |

Za 60 kadrova u sekundi jedan kadar smije trajati 16,7 ms. Sevdah je u ovom usporenom Chromiumu stizao oko 27 kadrova u
sekundi iako je skripta kratka, jer široku traku crta procesor; u planu je zato prvi zadatak da se traka crta u komadima.

**Nije mjereno:** pravi telefon, grafički čip, grijanje i baterija. To se provjerava u prvom koraku svake igre. Kako Sevdah
zvuči provjereno je samo mjerenjem, ne sluhom.

**Šta je isprobano skriptom:**

- Ne ljuti se (druga verzija, 2026-12-30): cijela partija dodirima na svakoj od četiri table, i 192.000 partija samo po pravilima.
- Vodovod: svih pet nivoa za tri kapi, na 360 × 640 i 390 × 844.
- Fenjeri: sva četiri nivoa dodirom i prevlačenjem, na 360 × 640, 390 × 844 i 430 × 932.
- Sevdah: cijela pjesma u stvarnom vremenu, jednom tačno i jednom pomaknuto.

Ni u jednoj nije bilo greške u pregledniku.

## 4. Zajednička pravila

Važe pravila brzine i zajednički zahtjevi iz [`plan-nove-igre.md`](plan-nove-igre.md) §4–5, uz dvije novosti od tada:

- Kod i stilovi igre se učitavaju preko `lijeno(() => import('./igra'))` iz `src/lib/lijeno.ts`.
- Zadnja zauzeta migracija je `0055`, pa je sljedeća slobodna `0056`. Broj se uzima tek kad se migracija priprema.

Slova u prijedlozima su pod licencom OFL. Crteži, zvukovi, tekst i napjev su napravljeni za ove prijedloge.
