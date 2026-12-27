# Plan: Šalter, napredak na nalogu i značke

Zahtjev vlasnika od 2026-12-27. Zamjenjuje dio o bazi iz [`plan-salter.md`](plan-salter.md) §13.
Status: napravljeno 2026-12-27, spojeno u `development` kao 1.0.1 (baza) i 1.1.0 (igra).
Migracija 0051 mora biti na živoj bazi prije objave na `main`.

**Cilj:** Karijera se nastavlja na bilo kojem uređaju na kojem je igrač prijavljen, a ono što je već
osvojeno od verzije 1.0.0 se ne gubi i odmah donosi značke.

## 1. Šta igrač vidi

- **Uglavnom ništa.** Otvori igru na drugom telefonu i nastavi gdje je stao. Bez interneta igra radi kao i
  danas, a zapis se pošalje kad se veza vrati.
- **U Albumu, na dnu,** jedan red: „Zavedeno na nalog danas u 14:32“ ili „Nije zavedeno, čeka internet“.
- **Kad se napredak na nalogu nastavi usred igre** (telefon je ostao otvoren, a igralo se na drugom): „Spis je
  stigao s drugog uređaja.“ i kancelarija se ponovo otvori s novim stanjem.
- **„Dva spisa“, samo kad je stvarno igrano na dva mjesta odvojeno.** Na stolu su dvije fascikle, *Ovaj uređaj* i
  *Nalog*, i na svakoj: mjesto s grbom, mandat, broj pečata za uspjeh i kad je zadnji put igrano. Tekst: „Na Vaše
  ime vode se dva spisa. Zakon dozvoljava jedan.“ Prvi dodir izabere fasciklu, a tek dugme „Nastavi s ovim“
  odlučuje, uz napomenu „Drugi spis se briše.“ Tako jedan pogrešan dodir ne obriše sate igre.
- **Gost** (aplikacija bez baze) ostaje samo na uređaju.

## 2. Ko pobjeđuje kad se zapisi razlikuju

Stari plan je htio „važi zapis s većim napretkom“. To nije pouzdano: poslije premještaja KM kreću od nule, a broj
pečata može biti veći na telefonu koji je u karijeri iza. Zato se prati **iz kojeg izdanja je zapis nastao**.
Nalog pri svakom čuvanju dobije sljedeći broj izdanja, a uređaj pamti od kojeg je krenuo (`osnova`) i koliko je
od tada igrano, a nije poslano.

| Uređaj | Nalog | Šta se desi |
|---|---|---|
| nema zapisa | nema | nova igra |
| nema zapisa | ima | uzme se s naloga |
| ima | nema | pošalje se na nalog (svi koji već igraju 1.0.0) |
| `osnova` = izdanje na nalogu | isto | nastavi se s uređaja, neposlano se pošalje |
| zaostaje | noviji, a upisao ga je ovaj isti uređaj | nastavi se s uređaja (samo se izgubio odgovor) |
| zaostaje, neposlano do 3 minute igre i ništa važno | noviji | uzme se s naloga, bez pitanja |
| zaostaje, neposlano više ili nešto važno | noviji | **„Dva spisa“** |
| igrano na 1.0.0, još bez `osnove` | ima (stigao s drugog uređaja) | **„Dva spisa“**, osim ako je lokalno igrano manje od 3 minute |
| bilo šta | zapis novije verzije igre | igra se s uređaja, ne šalje se ništa: „Osvježi aplikaciju“ |

„Važno“ je pečat za uspjeh, štela, premještaj, saglasnost, novi mandat i penzija. Tri minute su tu zato što iPhone
može prekinuti zadnje slanje pri zatvaranju; bez toga bi pitanje iskakalo zbog pola minute igre.

## 3. Kad se šalje i čita

- **Čita se pri otvaranju**, istovremeno s učitavanjem 3D prikaza i ispod uvoda, pa se ne čeka dodatno. Ako nalog
  ne odgovori za 2,5 s, igra krene s uređaja, a odgovor se obradi kad stigne.
- **Čita se i pri povratku u aplikaciju** koja je bila skrivena duže od minute. Igra pritom ne čeka.
- **Šalje se** svakih 60 s igre ako se nešto promijenilo, 2 s poslije svega „važnog“, te pri skrivanju i izlasku.
  Uvijek jedan zahtjev u isto vrijeme; neuspjeh se ponovi za minutu ili kad se veza vrati.
- **Grijanje:** jedan zahtjev u minuti s nekoliko KB. Zapis se i danas pravi svakih 10 s, pa kadar nije skuplji.
- **Zarada u pozadini** se računa od vremena u zapisu, pa se isti sati ne plate dva puta.

## 4. Baza: `0051_salter.sql`

Broj je sljedeći slobodan na dan pisanja; prije izrade se provjeri ponovo.

```
salter_karijera
  user_id     uuid  PK → profiles, on delete cascade
  izdanje     integer      broj čuvanja, od 1
  verzija     smallint     verzija zapisa (`v`)
  uredjaj     text         slučajna oznaka uređaja koji je zadnji upisao
  zapis       jsonb        najviše 32 KB (izmjeren zapis iz Vareša: 1,3 KB)
  updated_at  timestamptz
```

- **Čitanje:** igrač vidi samo svoj red (RLS). **Upis** samo kroz funkciju.
- **`salter_sacuvaj(p_osnova, p_uredjaj, p_zapis)`** vraća `{sacuvano, izdanje, updated_at}`, a kad odbije, i zapis
  s naloga, da ne treba drugi zahtjev.
  - Prihvata kad reda nema, kad je `p_osnova` = `izdanje`, ili kad je zadnji upisao **isti uređaj**. Ovo treće
    pokriva izgubljen odgovor: bez toga bi se telefon posvađao sam sa sobom.
  - Odbija zapis starije verzije od one na nalogu, prevelik zapis i zapis bez `pocela` i `v`.
  - Pozivi istog igrača idu jedan po jedan. Funkciju smije zvati samo prijavljen igrač.
- **Sadržaj se ne provjerava u bazi.** Igra ga pri čitanju pušta kroz `ocistiZapis`, kao i zapis s uređaja.
  Karijera nema rang-listu, pa se varanjem ne uzima ništa drugom.
- **Red u `games` ne treba**, jer igra ne upisuje u `scores`.
- **Značke** su pet redova u `dostignuca_spisak`, svih pet s izvorom `igra`. Nijedna postojeća funkcija se ne mijenja.
- Starim verzijama aplikacije migracija ne smeta i može se pokrenuti ponovo.

## 5. Značke

| ID | Ime | Uslov | Stepeni | Ikonica |
|---|---|---|---|---|
| `salter.mjesta` | Premještaj | različitih završenih mjesta | 1 / 3 / 6 | `mapa` |
| `salter.pecati` | Sve uredno | pečata za uspjeh, oba mandata zajedno | 6 / 12 / 18 | `pecat` (nova) |
| `salter.konsenzus` | Konsenzus | Predsjedništvo saglasno | podvig | `ljudi` |
| `salter.penzija` | Penzija | rješenje o penziji poslije drugog mandata | podvig | `fildzan` |
| `salter.garaza` | Legalizovano | tajna: ispraćena cijela priča strica Milana | tajna | `garaza` |

- **„Penzija“ je nova** u odnosu na stari plan: kraj cijele igre nije imao značku, a s njom je red od četiri pun.
- **Stari napredak se priznaje**, kao kod Block Escapea: pri prvom otvaranju igra javi sve što je već osvojeno.
- Igra vrijednosti računa iz `karijera` i javlja ih pri otvaranju i poslije svega „važnog“. Launcher sam čuva red bez
  interneta i šalje samo veće vrijednosti, pa promjena telefona ništa ne kvari.
- Donose 245 bodova. Sve značke zajedno su tada 2.075 umjesto 1.830, tj. nivo 19 umjesto 18.
- **Ne mijenja se:** „Svestrani“ i dalje ne traži Šalter, a dan u kojem je igran samo Šalter ne ulazi u niz dana,
  jer se obje računaju iz upisanih rezultata, kojih Šalter nema.

## 6. Izrada

Dva agenta rade istovremeno, svaki u svom worktreeu. Glavna sesija spaja, provjerava i objavljuje.
Između njih stoje dva dogovorena oblika, `logic/znacke.ts` i `ui/dvaspisa.ts`, pa niko ne čeka tuđi kod.

**Agent A · baza, značke i „Dva spisa“**

1. Zajednički dio, grana `igra/zajednicko-salter-znacke` iz `development`:
   migracija `0051_salter.sql` i `scripts/sql-tests/salter.mjs`; ikonica `pecat` u `src/lib/icons.ts`; „Legalizovano“
   među tajnama u `src/lib/dostignuca.ts`; `dostignuca.test.ts` čita spisak iz obje migracije (35 znački, 2.075
   bodova); novi redovi u `docs/plan-dostignuca.md` §6 i §7.
2. Grana `igra/salter-dva-spisa` iz `igra/salter-nalog`: `znacke.ts` (spisak za launcher), `logic/znacke.ts` s
   testom, `ui/dvaspisa.ts` i `tekst/nalog.ts`.

**Agent B · čuvanje i preuzimanje**, grana `igra/salter-nalog`

| Fajl | Šta |
|---|---|
| `logic/spoj.ts` | tabela iz §2 kao čista funkcija, s testom |
| `net/nalog.ts` | čitanje, slanje, jedan zahtjev u isto vrijeme, ponavljanje |
| `logic/zapis.ts` | `osnova`, oznaka uređaja i neposlano igranje, u odvojenom ključu |
| `pokretanje.ts` | čita nalog uporedo s 3D prikazom; igru može ugasiti i pokrenuti s drugim zapisom |
| `SalterApp.ts`, `ui/album.ts`, `ugovor.ts` | kad se šalje, javljanje znački i red o zavođenju |

Zamka: gašenje igre samo čuva zapis. Kad se uzima spis s naloga, igra se prvo ugasi, pa se tek onda upiše novi
zapis; obrnuto bi stari pregazio novi.

**Objava** (glavna sesija)

1. Migracija na živu bazu, **tek kad vlasnik to izričito odobri**, i kad niko drugi ne radi na migraciji.
2. Spajanje oba dijela u `development`: zajednički dio je sitna promjena (1.0.1), igra je nova mogućnost (1.1.0).
   Iz „Šta je novo“ se skida rečenica da se napredak čuva samo na telefonu.
3. Push na `main` kad vlasnik kaže. Obrnut redoslijed ne valja: bez migracije bi baza odbila značke.

Ako nešto krene naopako, igra radi dalje sa zapisom na uređaju, kao danas.

## 7. Provjera

- **Baza (PGlite):** prvi upis, redovan nastavak, odbijen stariji uređaj, ponovljeno slanje istog uređaja, starija
  verzija, prevelik zapis, tuđi red, neprijavljen, migracija dva puta.
- **Vitest:** svaki red tabele iz §2 i vrijednosti znački za prazan, srednji i završen zapis.
- **Preglednik, jednom:** lažni nalog, dva odvojena „uređaja“: preuzimanje, „Dva spisa“ s oba izbora, prekid veze.
- **Vlasnik, na iPhoneu i računaru:** 1) otvori igru na telefonu, sačekaj minutu; 2) otvori je na računaru i nastavi;
  3) vrati se na telefon, treba da pređe na novo stanje; 4) pogledaj značke na profilu.

## 8. Namjerno ne

- Nagađanje boljeg zapisa i spajanje dva zapisa u jedan: iz dvije karijere bi nastala treća koju niko nije igrao.
- Historija starih zapisa u bazi.
- „Nastavi ▶“ na početnoj prije prvog otvaranja na novom telefonu: pločica gleda samo uređaj.
- Prikaz tuđe karijere na profilu.
