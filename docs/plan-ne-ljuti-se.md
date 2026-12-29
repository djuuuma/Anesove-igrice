# Plan: nova igra „Ne ljuti se“ (`ne-ljuti-se`)

„Čovječe, ne ljuti se“ s figurama koje se stvarno ljute. Klasična pravila, četiri strane u punim bojama do ruba ekrana, i
jedna naša novost: kad te vraćaju kući raste ti živac, a kad se napuni smiješ udariti o sto i baciti ponovo.

![Ne ljuti se: izbor figure, naljućen komšija i pobjednik](../mockups/ne-ljuti-se.jpg)

Igrivi prijedlog (jedan fajl, radi na telefonu i bez interneta):
[`mockups/ne-ljuti-se.html`](../mockups/ne-ljuti-se.html).

**Status (2026-12-29):** prijedlog na uvid. U aplikaciji nije napravljeno ništa. Poređenje s ostala tri prijedloga i način
mjerenja: [`plan-nove-igre-2.md`](plan-nove-igre-2.md).

## 1. Ideja i šta je naše

- Pravila zna svako, od djeteta do dede, i to je jedina igra na spisku koju cijela porodica može igrati bez objašnjenja.
- **Figure imaju lica.** Mirna je dok je sigurna, prestravljena kad je protivnik na šest polja iza nje, sretna u kući, a
  kad je vrate crvena, s parom iz ušiju. Lice je i pomoć: vidiš koja je figura u opasnosti bez brojanja polja.
- **Živci** su nova mehanika (§2). U klasičnoj igri onaj koga stalno vraćaju samo gubi; ovdje iz toga nešto dobije.
- **Tabla je uspravna** (9 × 13 polja), a ne kvadrat u sredini ekrana. Broj polja i razmaci su isti kao na klasičnoj
  tabli: 40 polja, 10 između dva starta. Zato je polje široko oko 43 px na ekranu od 390 px.
- **Ime.** „Mensch ärgere Dich nicht“ je zaštićen žig firme Schmidt Spiele
  ([registar DPMA](https://register.dpma.de/DPMAregister/marke/register/293721/DE?lang=en)). Za naš prevod nisam našao zapis,
  ali to nije pravna provjera. Zato predlažem kraće **„Ne ljuti se“**, a tabla, figure i kocka su nacrtane za ovu igru.

## 2. Pravila

1. Svako ima četiri figure. Prva je već na startu, da igra odmah krene.
2. Šestica izvodi figuru i daje novo bacanje. Ko nema čime pomaći, ima tri pokušaja.
3. Staneš li na tuđu figuru, ona ide kući. Na svoju ne možeš stati.
4. U kuću se ulazi tačnim brojem. Figure se u kući ne preskaču na isto polje, ali se smiju pomjerati naprijed.
5. **Živci** (0–3): raste za 1 kad te vrate i kad promašiš sva tri pokušaja. Kad je pun, uz svoje bacanje dobiješ dugme
   **„Udri o sto“**: sto se zatrese, figure poskoče, kocka se baci ponovo, a živac padne na 0.
6. Ako je moguć samo jedan potez, odigra se sam.

**Novo u odnosu na prijedlog:**

- **Brza partija:** pobjeđuje ko prvi uvede **dvije** figure. **Puna:** sve četiri, kao u prijedlogu.
- **Oznaka na postolju:** krug, kvadrat, trougao i romb, da se strane razlikuju i bez boje.

### Šta kaže simulacija

Skripta je odigrala hiljade partija pravilima iz prijedloga (računar na svim stranama, 3.000–4.000 partija po redu):

| Varijanta | Bacanja u partiji | Vraćenih figura | Udaraca o sto | Dobije onaj ko počinje |
|---|---:|---:|---:|---:|
| Puna, 4 igrača | 426 | 31,9 | 14,6 | 26,5 % |
| Puna, 4 igrača, bez živaca | 414 | 30,6 | 0 | 26,2 % |
| Puna, 2 igrača | 139 | 4,7 | 1,6 | 50,8 % |
| Brza, 4 igrača | 193 | 15,9 | 6,2 | 25,9 % |
| Brza, 2 igrača | 70 | 2,9 | 0,6 | 52,8 % |

- **Redoslijed je pošten** (očekivano je 25 % i 50 %), a živci ne produže partiju: 3 % više bacanja.
- **Nije sve do sreće.** Igrač ima izbor između bar dva poteza u 42–53 % bacanja. Ko igra kao naš računar protiv trojice koji
  biraju nasumice dobije 41 % punih partija, umjesto 25 %.
- **Trajanje:** u prijedlogu padne oko 32 bacanja u minuti kad igrač odgovara za pola sekunde. Brza partija protiv tri
  računara je tako oko 6 minuta, puna oko 13. Zato je Brza prva ponuđena, a partija se čuva i nastavlja.

## 3. Sadržaj

| Način | Ko igra | Internet |
|---|---|---|
| **Protiv računara** | ti i jedan, dva ili tri računara | ne treba |
| **Za istim telefonom** | 2–4 igrača, telefon leži na stolu | ne treba |
| **Uživo** | 2–4 igrača, kod od četiri znaka | treba |

- **Računari su likovi:** Amra igra na sigurno, Dedo juri u kuću, Komšija vraća koga god stigne. To su tri težinska faktora u
  istom računu, bez varanja: kocka je svima ista. U prijedlogu još svi igraju isto.
- **Za istim telefonom:** donja ploča i dugme se okrenu prema onome ko je na redu.
- **Reakcije uživo:** četiri izraza lica figure umjesto poruka, pa nema šta da se moderira.

## 4. Pobjede i rang-lista

- Kocka je sreća, pa rekord jedne partije ne znači ništa. Broje se **pobjede uživo**, kao u Šestoboju, i to ih broji server.
- Pobjeda se računa ako su bar dva prava igrača ostala do kraja.
- Pobjede protiv računara se vide samo na tvom ekranu igre, jer ih server ne može provjeriti.

## 5. Ekrani

1. **Početak:** četiri ugla u bojama, u svakom figura. Dodirom ugla biraš ko sjedi: ja, prijatelj, računar ili niko. Ispod
   Brza / Puna i veliko „Igraj“, pa „Uživo“ s kodom.
2. **Igra:** tabla preko cijele širine, dole ploča u boji igrača na redu s kockom i jednim dugmetom. Figure koje smiju
   ići poskakuju i imaju prsten; dodirneš figuru.
3. **Vraćanje:** figura odleti kući, pocrveni i pusti oblačić „#@%&!“.
4. **Kraj:** postolje u četiri boje, pobjednik se smije, zadnji se još puši. „Komšija, ne ljuti se.“

## 6. Izgled

- **Stil:** štampana društvena igra, čiste pune boje bez obrisa na tabli. Crvena `#E8352B`, plava `#2467E8`, žuta
  `#FFBE1A`, zelena `#1C9C58`, tinta `#1D1A2F`, bijeli put.
- **Slova:** Grandstander (OFL), debela i zaobljena, podskup s našim slovima, 29,8 KB.
- **Šta se pomjera:** figura skače polje po polje, kocka se kotrlja u 3D (CSS), ugao igrača na redu posvijetli.
- **Smanjeno kretanje:** figura klizne na cilj, kocka samo pokaže broj, sto se ne trese.

## 7. Brzina i grijanje

| | Cilj u igri | Izmjereno u prijedlogu* |
|---|---:|---:|
| Kod igre (gzip, bez slova) | ≤ 20 KB s igrom uživo | 9,6 KB cijeli fajl |
| Slova | ≤ 30 KB | 29,8 KB |
| Petlja crtanja | nema je | nema je |
| Kadrova dok čeka igrača | 0 iz skripte | 0 |
| Spremno za igru | ≤ 500 ms | 392 ms |

\* Chromium na procesoru usporenom 6 puta, ekran 390 × 844 @2. Pravi telefon i grijanje **nisu mjereni**.

- Tabla je jedan SVG nacrtan jednom. Figure su 16 elemenata koji se pomjeraju samo s `transform`.
- Prsten i poskakivanje su CSS animacije. Pošto rade i dok igrač razmišlja, staju poslije 6 sekundi.
- Računar bira potez bez pretrage unaprijed (najviše četiri mogućnosti), pa odgovori odmah.

## 8. Zvuk i vibracija

Web Audio, bez fajlova: kotrljanje kocke po drvetu, tup korak figure (svaka strana svoj ton), kratko „pff“ kad se figura
naljuti, dubok udarac o sto. Vibracija: 8 ms na padu kocke, 30 ms na udarcu o sto.

## 9. Baza, igra uživo i značke

Sljedeći slobodan broj migracije (sad je to 0055). Obrazac je isti kao za grupu u Šestoboju, ali su tabele i kod svoji: igra
ne uvozi tuđi kod.

- `nlj_partije(id, kod, stanje, verzija, na_redu, rok, status)`. `stanje` je JSON s položajem svih figura i živcima.
- **Kocku baca server.** Klijent pošalje „bacam“, „pomjeri figuru 2“ ili „udri o sto“ i broj verzije koju vidi. Zastario ili
  nemoguć potez se odbija, a svaka promjena je jedan `UPDATE`.
- **Rok od 20 s** po odluci. Kad istekne, prvi klijent koji pita (`nlj_sync`) pokrene potez računara za odsutnog.
- **Ko izađe,** mjesto mu preuzme računar, a može se vratiti dok partija traje. Ostali ne čekaju.
- Realtime javlja promjene, a svakih 5 s ide provjera za slučaj da se poruka izgubi.
- **Ista pravila su na dva mjesta** (TypeScript i SQL). Test odigra 500 partija s istim bacanjima u oba i poredi svaki
  položaj.

| ID | Broji | Pragovi |
|---|---|---|
| `ne-ljuti-se.pobjede` | pobjede uživo | 5 / 25 / 100 |
| `ne-ljuti-se.vracene` | figure koje si vratio kući, uživo | 25 / 150 / 600 |
| `ne-ljuti-se.mirna` | podvig: puna partija uživo dobijena a da te niko nije vratio | 1 |

## 10. Struktura koda

```
src/games/ne-ljuti-se/
  index.ts           GameModule; mount: lijeno(() => import('./igra'))
  igra.ts            stilovi i pokreni(); NljApp.ts ekrani i tok
  logic/pravila.ts   mogući potezi, vraćanje, živci (čisto, bacanje ulazi spolja)
  logic/racunar.ts   tri lika kao tri skupa faktora
  view/tabla.ts, view/figura.ts (lica), view/kocka.ts
  net/partijaApi.ts  pozivi baze i Realtime; net/lokalno.ts sačuvana partija po igraču
  zvuk.ts, ne-ljuti-se.css, font/, logo.svg, CODEBASE.md
```

## 11. Provjera

- **Vitest:** tačan ulaz u kuću, tri pokušaja, vraćanje na startu, živci; 2.000 partija računara se završi, a onaj ko počinje
  dobije 23–27 %.
- **SQL (PGlite):** cijela partija u četvero, istekao rok, izlazak i povratak, dvostruko slanje istog poteza, tuđi potez, 500
  partija jednakih kao u TypeScriptu, skriveni nalozi.
- **Chromium:** cijela partija dodirom na 360 × 640, 390 × 844 i 430 × 932; dva preglednika uživo; prekid mreže.
- **Telefon:** četvero ljudi za stolom i četvero uživo. Prijedlog to nije mogao pokazati.

Urađeno na prijedlogu: skripta je dodirima odigrala cijelu punu partiju bez greške.

## 12. Koraci

Svaka stavka je jedan commit.

1. `igra/ne-ljuti-se-osnova`: pravila s testovima · tabla i figure s licima · kocka · tri lika · početak i kraj · čuvanje
   partije · zvuk.
2. `igra/ne-ljuti-se-uzivo`: migracija s testom · veza i sobe · ekran uživo i odsutni igrači · rang-lista i značke.
3. `igra/zajednicko-ne-ljuti-se-pocetna`: sličica i uvod na početnoj (odvojeno, zajednički kod).

Poslije prvog koraka igra se već može izdati, bez rang-liste.

## 13. Rizici

- **Igra uživo je veći dio posla.** Zato je odvojena: igra protiv računara i za istim telefonom vrijedi i bez nje.
- **Duga puna partija.** Brza je prva ponuđena, računari bacaju brzo, a partija se čuva.
- **Pravila po kućama.** Neko mora vratiti figuru ako može, negdje se u kući ne pomjera. Prva verzija ima jedna pravila;
  prekidač dolazi samo ako ga igrači traže.

## 14. Pitanja za tebe

1. Ime: **Ne ljuti se**, puno „Čovječe, ne ljuti se“ ili nešto treće?
2. Mora li se kod tebe figura vratiti kad može (ko zaboravi, gubi svoju)?
3. Da li prvo izdati igru protiv računara i za istim telefonom, ili čekati i igru uživo?

**Nije u prvoj verziji:** pet i šest igrača, birani izgled figura, poruke, turniri.
