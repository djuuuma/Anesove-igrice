# Plan: nova igra „Šalter“ (`salter`)

Incremental igra o bosanskoj birokratiji, u detaljnom 3D-u. Igrač je referent koji počinje u podrumu
s jednim pečatom i jednom sijalicom. Udara pečate, zapošljava rodbinu, otvara šaltere i skuplja
**štele**. Kad ispuni cilj, dobije premještaj u sljedeće mjesto. Mjesta, grbovi, političari i narodi
su stvarni, a događaji i izjave izmišljeni.

**Status (2026-12-27, sva tri vala su spojena na `igra/salter-igra`):** igra ide od Vareša do odbijene penzije u drugom
mandatu. Vlasnik je pregledao šale i grbove prva dva vala („dobri su grbovi i šale“); rečenice trećeg vala
(`tekst/vrh.ts`) još nije. Objavljeno u 1.0.0 na vlasnikovu riječ, bez baze i
znački (§13): napredak je samo na uređaju. Proba na telefonu, posebno grijanje, još nije javljena.

Ukratko:

- **Samo Karijera.** Nema rang-liste, drugih modova ni utrke s drugima.
- **12 mjesta**, od Vareša do Sarajeva; prva verzija ima 6. Svako mijenja način igre, ne samo sliku.
- **Stvarni načelnici i gradonačelnici** sjede u Kabinetu, a na kraju mandata čeka Predsjedništvo.
- **Izgled je glavni adut:** puna 3D kancelarija koja se pred igračem renovira od podruma do palate.

## 1. Odluke vlasnika (2026-12-24 i 25)

| # | Odluka |
|---|---|
| V1 | Nema rang-liste. Jedini način igre je Karijera |
| V2 | Stvarna mjesta, stvarni političari, stvarni narodi i stvarni grbovi |
| V3 | Prva verzija: Vareš, Visoko, Neum, Trebinje, Banja Luka, Sarajevo |
| V4 | Dok igrača nema, čeka ga hrpa predmeta **i** nešto zarade u pozadini |
| V5 | Izgled mora biti vrhunski i detaljan |
| V6 | Bez nepotrebnih testova |
| V7 | Igra je u 3D-u (izabrano poslije poređenja iste scene u 3D i 2D) |
| V8 | Posao se dijeli na četiri subagenta (§14) |
| V9 | Svi ekrani i okviri su u stilu igre, „wow“ i zanimljivi, a nikad pretrpani informacijama |
| V11 | Vlasnik ima zvanične dozvole za grbove (2026-12-27), a igra je za privatnu, nekomercijalnu upotrebu: grbovi su uključeni i u objavi |
| V10 | Šale o stvarnim ljudima i grbovi iz prva dva vala ostaju (2026-12-27). Nove šale vlasnik čita prije objave |

## 2. Satira: šta smije, a šta ne

Meta je sistem: papiri, nadležnosti, sastanci i štele.

- **Političari** su karikature u 3D-u s pravim imenom i funkcijom. Šala je o funkciji i javnom nastupu
  (presijecanje vrpce, sastanci, saopćenja). Ne izmišljamo krivična djela i ne diramo porodicu,
  zdravlje ni vjeru.
- **Izmišljena izjava mora biti očito apsurdna.** Pri prvom ulasku piše: „Ovo je satira. Ljudi i mjesta su
  stvarni, a događaji i izjave izmišljeni.“
- **Svi su jednako jaki i jednako smiješni.** Nijedna stranka, narod ni mjesto nema bolju brojku ni goru
  šalu. Broj kartica po strani mora biti ujednačen.
- **Narodi:** Bošnjaci, Srbi, Hrvati i Ostali. Šala je o nacionalnom ključu i tri ista obrasca, nikad o
  osobinama naroda.
- **Nema** rata, žrtava, spomen-mjesta ni osuđenih za ratne zločine.
- **Koverte nema.** Na šalter dolaze kafa, čokolada, pita, sir i vino.
- **Stranke pred šalterom su izmišljeni ljudi**, s imenom i inicijalom („Fata M.“).

### Grbovi

- Koristi se stvaran grb svakog mjesta i grb BiH: na fasadi, zidu, tabli, dokumentu i otisku pečata.
  Crta se kao SVG prema zvaničnom izvoru, u tačnim bojama i bez izmjena. Grb se ne izvrgava šali.
- **Otisak ne smije biti upotrebljiv kao pravi pečat.** Oko grba piše „ŠALTER · ANESOVE IGRICE“ i ime
  mjesta, a nikad tekst stvarnog službenog pečata.
- **Prije objave na `main` treba provjeriti dozvolu.** Sarajevo za grb izdaje
  [pojedinačna odobrenja](https://gradskovijece.sarajevo.ba/wp-content/uploads/2024/03/Tacka-16.-Nacrt-Odluke-o-izmjenama-i-dopuni-Odluke-o-upotrebi-grba-imena-i-isticanju-zastave.pdf);
  za ostalih pet mjesta pravila još nisu pronađena. Gdje odobrenja nema, jedan prekidač u `opcine.ts`
  umjesto grba pokazuje mesinganu tablu s imenom.

## 3. Osnovna petlja

```
udaraj pečat → takse (KM) → novi šalter / još rodbine / nabavka → kancelarija se renovira
      → cilj mjesta → pečati za uspjeh → štele → premještaj → brži početak
      → Sarajevo → Predsjedništvo → izbori → drugi mandat u koaliciji
```

Postoji jedan novac (**KM**) i jedna trajna valuta (**štele**).

### Pečat

- **Dodir = jedan pečat.** Držanje prsta daje 5 u sekundi, a brže tapkanje se broji do 10.
- **Vrijednost** = osnova × nadogradnje + 3 % prihoda svih šaltera u sekundi, pa tapkanje vrijedi i
  kasnije.
- **Tinta:** jastučić se puni 20 s. Kad ga dodirneš, sljedećih 12 pečata vrijedi ×3.
- **Zamah:** bez pauze duže od 1 s vrijednost raste do +50 %.
- **Tri verzije:** povremeno stignu tri ista obrasca, na bosanskom, hrvatskom i srpskom. Tri pečata
  zaredom vrijede ×5.

### Šalteri

- Otvoren šalter radi sam. Svaki novi zaposleni povećava prihod i poskupljuje sljedećeg za 13 %.
- **Prag:** na 10, 25, 50, 100, 150, 200, 250 i 300 zaposlenih šalter radi dvostruko brže.
- **Prilog** („fali Vam još jedan papir“): 25, 50 i 100 zaposlenih daje sljedećem šalteru po +25 %.
- **Nacionalni ključ:** svaki šalter ima šefa. Kad su među šefovima Bošnjaci, Srbi, Hrvati i Ostali,
  sve radi +20 %. Za Ostale prvo treba otvoriti stolicu koju je neko „zaboravio“ predvidjeti.

### Dok igrača nema

| Šta | Koliko |
|---|---|
| **Zarada u pozadini** | 5 % prihoda šaltera, najviše 8 sati, najviše 10 % cilja mjesta i najviše koliko je u mjestu već zarađeno |
| **Hrpa predmeta** | 30 na sat, najviše 240; svaki pečat skine jedan i donese još 1 s prihoda |

Pri povratku tetka Ruža kratko izvijesti: „Radili smo osam sati. Od toga sedam i po pauza.“ Obje
granice su važne: bez njih bi jedna noć završila cijeli cilj. Po simulaciji prvog vala noć u prvim
minutama skrati ležernu igru u Varešu s 11 na 8–9,5 minuta.

## 4. Šalteri i nabavka

| # | Šalter | Ko radi | Papir | Prvi zaposleni (KM) | KM/s |
|---|---|---|---|---:|---:|
| 1 | Pisarnica | Sabina, jedina primljena preko konkursa | ovjera kopije | 15 | 0,5 |
| 2 | Matični ured | tetka Ruža, zna kad si rođen bolje od tebe | izvod iz matične knjige | 150 | 2,8 |
| 3 | Prijemna kancelarija | amidžić Senad, „samo da završim ovo“ | uvjerenje o svemu | 1.800 | 15 |
| 4 | Komunalni odsjek | kum Zoran, bašte mjeri lično, u podne | dozvola za baštu | 21.000 | 80 |
| 5 | Katastar | čika Pero, parcele pamti po kruškama | kopija plana | 250.000 | 430 |
| 6 | Urbanizam | inženjer Adnan, „na terenu“; vidi se samo sako | građevinska dozvola | 3 mil. | 2.300 |
| 7 | Javne nabavke | zet Dario, nabavio 400 heftalica | tender | 36 mil. | 12.500 |
| 8 | Kabinet | sekretarica Mira i **stvarni načelnik** | prijem kod načelnika | 430 mil. | 67.000 |

**Nabavka** su jednokratne kupovine za to mjesto, i svaka se pojavi u prostoriji:

| Stvar | KM | Efekat | Stvar | KM | Efekat |
|---|---:|---|---|---:|---|
| Novi gumeni pečat | 80 | pečat ×2 | Klima (uključena) | 2,2 mil. | svi +50 % |
| Jastučić koji nije suh | 600 | pečat ×2 | Mesingani pečat | 12 mil. | pečat ×2 |
| Drugi printer (radi) | 1.200 | svi +25 % | Skeniranje isprintanog | 30 mil. | svi +50 % |
| Samomastilni pečat | 6.000 | pečat ×2 | Hidraulični pečat | 200 mil. | pečat ×2 |
| Stolice s točkićima | 15.000 | svi +25 % | Nova zgrada, stara fasada | 400 mil. | svi ×2 |
| Pečat s tačnim datumom | 60.000 | pečat ×2 | Projekat iz fondova | 4 mlrd. | svi ×2 |
| Aparat „uzmi broj“ | 180.000 | svi +50 % | E-uprava (kad proradi) | 50 mlrd. | svi ×2 |
| Pečat u svakoj ruci | 900.000 | pečat ×2 | | | |

## 5. Mjesta prve verzije

Svako mjesto ima stvarnu zgradu uprave, grb, pogled kroz prozor, čelnika, jedno pravilo, 6–10 papira i
**poznanika** koji ostaje kao trajna pomoć.

### 1. Vareš — „Prvi radni dan“

- **Prostor:** podrum, gola sijalica, cijev koja kaplje u kantu. Kroz visoki prozorčić se vide
  snijeg, brda i noge prolaznika.
- **Pravilo:** nema ga. Sabina kroz pet kratkih poruka pokaže osnove.
- **Papiri:** potvrda da je rudnik otvoren; potvrda da je zatvoren; zahtjev da se snijeg čisti i s
  one strane ulice; molba da se vrati autobus u 6:15.
- **Poznanik:** *Sabina ide s tobom* – svako mjesto počinje s 3 zaposlena u Pisarnici.

### 2. Visoko — „Iskop“

- **Prostor:** ured pun kartonskih kutija s nalazima; kroz prozor brdo pravilnog trouglastog oblika,
  autobusi i štandovi s kristalima.
- **Pravilo:** svakih 150 pečata iskopa se nalaz. Od tri kartice uzimaš jednu: „Kamena kugla: Katastar
  ×2“, „Energija: tinta se puni duplo brže“, „Turisti: sljedeća 3 zaposlena besplatno“. Najviše 8.
- **Papiri:** dozvola za iskop; dozvola za zatrpavanje iskopa; prijava da je i komšijina šupa piramida;
  građevinska dozvola za objekat star 12.000 godina.
- **Poznanik:** *Vodič* – u svakom mjestu jednom biraš jedan nalaz.

### 3. Neum — „Sezona“

- **Prostor:** svijetla kancelarija s roletnama; more, suncobrani i brod. Zimi isti prozor, prazna
  plaža i jedna mačka.
- **Pravilo:** smjenjuju se ljeto i zima, po 60 s. Ljeti Komunalni i Prijemna rade ×4, a zimi ×0,5.
  Zimi su novi zaposleni 30 % jeftiniji: zimi kupuj, ljeti pečatiraj.
- **Papiri:** dozvola za peškir u prvom redu; prijava peškira bez vlasnika od 6 ujutro; koncesija za
  jedan suncobran; potvrda da je ovo zaista naše more.
- **Poznanik:** *Gazdarica apartmana* – stalnih 10 % popusta na zaposlene.

### 4. Trebinje — „Ladica“

- **Prostor:** kamen, debeli zidovi, hlad; kroz prozor platani i pijaca. Sunce kroz lišće šara po stolu.
- **Pravilo:** predmeti odležavaju kao vino. Četvrtina prihoda ide u ladicu „U proceduri“: ×1 odmah, ×2 za
  60 s, ×4 za 150 s, a poslije 180 s zastari i vrijedi ×1. Ladice su tri.
- **Papiri:** potvrda o godištu (vina, ne stranke); saglasnost platana za klupu; zahtjev da se predmet još
  malo ostavi; žalba da je riješeno prebrzo.
- **Poznanik:** *Podrumar* – jedna ladica u svim mjestima.

### 5. Banja Luka — „Dajak“

- **Prostor:** visoki stropovi, parket, kesten pred prozorom; ispod teče rijeka s dajak čamcem.
- **Pravilo:** dajak se tjera motkom, u ritmu. Pečat u taktu vrijedi sve više (×2 do ×5) i diže množilac šaltera do ×3,
  a promašaj ga spusti za jedan stepen. Ko ne želi ritam, drži prst i ima stalnih ×1,5 na šaltere.
- **Papiri:** registracija dajaka kao drugog vozila; zahtjev da se ćevapi računaju po pločici; dozvola za
  hlad u aleji; prijava komšije koji vesla protiv struje.
- **Poznanik:** *Dajakaš* – zamah raste do +80 %.

### 6. Sarajevo — „Nadležnost“

- **Prostor:** palata s mermernim stepeništem i vitražem; kroz prozor kotlina, žičara, tramvaj i
  jutarnja magla koja se polako diže.
- **Pravilo:** svakih 40 s stigne veliki predmet i ide redom: **Općina** (jedna od četiri, ×1) → **Grad** (×2) →
  **Kanton** (×4) → **Federacija** (×8). Na svakom nivou treba 8 pečata, a onda biraš „Riješi“ ili
  „Nismo nadležni“. Prosljeđivanje ima 15 % šanse da se predmet zagubi. Ko ga vrati s Federacije u
  općinu, dobije ×20.
- **Papiri:** zahtjev da se utvrdi ko je nadležan; dopis da nismo; dopis da ste ipak vi; potvrda da je
  magla opravdan razlog.
- **Poznanik:** *Neko odozgo* – jednom u mjestu odmah završiš jednu nabavku.

### Mjesta druge verzije

| Mjesto | Pravilo | Prozor |
|---|---|---|
| **Jajce** | 25 s mirno, pa 10 s nalet stranaka ×4 | vodopad, orošeno staklo |
| **Livno** | bura raznosi papire; uhvaćen vrijedi 20 pečata | polje i divlji konji |
| **Zenica** | tri smjene: izabrana radi ×3, ostale miruju | željezara, noću narandžasto nebo |
| **Tuzla** | ravnoteža: šalteri bliski prosjeku daju +15 % | slana jezera i kupači |
| **Mostar** | tapkanje grije ured; toplije vrijedi do ×4, na 45° svi idu u hlad | most i skakač |
| **Brčko** | sam biraš jedno već viđeno pravilo | luka na Savi |

U Tuzli se kuće koje tonu ne crtaju: slijeganje zbog vađenja soli stvarno je
[srušilo dio grada](https://link.springer.com/article/10.1007/s00254-008-1597-1).

## 6. Političari

Stanje je provjereno 2026-12-24 u medijima i na Wikipediji. Podaci su u jednom fajlu
(`tekst/politicari.ts`: ime, funkcija, stranka, izvor, datum provjere), jer se funkcije mijenjaju.
Šale su vezane uz **funkciju**, pa nova osoba ne traži nov kod. Provjera se ponavlja prije svake objave.

### Čelnik u Kabinetu

Kad se otvori osmi šalter, čelnik dolazi u ured s pratnjom i fotografom. Njegovo dugme se puni 3 minute, a sva
dugmad vrijede jednako, oko 60 s prihoda.

| Mjesto | Ko je sada | Dugme |
|---|---|---|
| Vareš | [Malik Rizvanović](https://raport.ba/cik-bih-potvrdio-rezultate-prijevremenih-izbora-za-nacelnika-opstine-vares-malik-rizvanovic-sda-novi-nacelnik) (SDA) | *Sanacija budžeta*: popust na sljedeće kupovine |
| Visoko | [Almir Ljeskovica](https://visoko.ba/almir-ljeskovica-preuzeo-funkciju-v-d-gradonacelnika-visokog/), v. d.; slijede prijevremeni izbori | *Privremeno rješenje*: sve brže, „do daljnjeg“ |
| Neum | [Dragan Jurković](https://neum.ba/opcinski-nacelnik/) (stranku provjeriti) | *Turistička taksa*: svaka stranka plaća dodatno |
| Trebinje | [Mirko Ćurić](https://trebinjelive.info/2026/04/18/gradonacelnik-curic-najavio-veliki-projekat-na-konferenciji-gradimo-region/) (SNSD) | *Novo Trebinje*: besplatni zaposleni u Urbanizmu |
| Banja Luka | [Draško Stanivuković](https://www.banjaluka.rs.ba/gradonacelnik-banja-luka-je-finansijs/) (PSS, naziv provjeriti) | *Uživo na mreži*: srca lete, pečati vrijede više |
| Sarajevo | [Samir Avdić](https://bs.wikipedia.org/wiki/Spisak_gradona%C4%8Delnika_i_na%C4%8Delnika_op%C4%87ina_u_Bosni_i_Hercegovini) (NiP) | *Svečana sjednica*: veliki predmet odmah stiže |

U Sarajevu predmet na nivou općine dočeka jedan od četiri načelnika: Irfan Čengić (Stari Grad), Srđan Mandić
(Centar), Benjamina Karić (Novo Sarajevo) ili Semir Efendić (Novi Grad). Na nivou Federacije
je premijer: u decembru 2026. to je Nermin Nikšić, a nova vlada se još formira. Premijera Kantona treba provjeriti.

### Predsjedništvo: završnica mandata

Poslije Sarajeva jedan papir traži saglasnost **Denisa Bećirovića, Željke Cvijanović i Darijane Filipović**
([rezultati izbora](https://izbori.klix.ba/opci-izbori-2026)). Sjede za istim stolom, slijeva nadesno po prezimenu.

- **Igle:** pred svakim je mesingani instrument s iglom raspoloženja koja se stalno pomjera. Pečat važi samo kad su
  sve tri u zelenom.
- **Kafa:** dodir na člana mu donese kafu, pa se igla vrati u zeleno i kratko smiri. Kafa se puni oko 12 s.
- **Predsjedavanje** se rotira svakih 30 s, a predsjedavajućem je zeleno polje šire.
- **Tri kruga:** isti papir ide na tri jezika. Na kraju svakog kruga neko zatraži ispravku iste zapete.
- **Pečat u pogrešnom času** vrati papir na ispravku zapete, oko sekundu. Druge kazne nema i ne može se izgubiti.
- **Pauza:** povremeno je neko zatraži, uvijek slučajno izabran.

Cilj je 2–4 minute. Držanje prsta ovdje ne pečatira. Svima su skala, šanse i tekstovi isti.

### Lideri

- **Sastanak lidera** (događaj): Milorad Dodik, Dragan Čović, Bakir Izetbegović, Nermin Nikšić, Elmedin Konaković
  i Draško Stanivuković, uvijek slučajna trojka. Dug sto, kafa i mineralna. Poslije 30 s
  „Razgovor je bio konstruktivan“: jednom u deset puta dogovor (sve ×10 na 20 s), inače „nastavak u
  utorak“ i mala nagrada.
- **Kolona** (događaj): crni automobili prolaze ispod prozora, svi ustanu, a papiri polete. Uhvati ih.
- **Vrpca** (događaj): čelnik otvara isti printer treći put. Prevuci prstom da presiječeš vrpcu.
- **Savo Minić**, predsjednik Republike Srpske, pojavljuje se u Trebinju i Banjoj Luci, a federalni
  premijer u ostalim mjestima, s istom ulogom i nagradom.

## 7. Događaji, stranke i papiri

Događaj se javi svakih 60–90 s i stoji 15 s. Propušten događaj nema kaznu.

| Događaj | Šta se dešava |
|---|---|
| Kafa | 8 s ništa, pa 40 s sve ×2 |
| Pao sistem | 20 s šalteri stoje, a pečat vrijedi ×6 |
| Nestalo papira | pečatira se po starim kalendarima; popust na nabavku |
| Inspekcija | tapkaj 10 s da izgleda kao da se radi |
| Fali Vam papir | izaberi koji; tačan je uvijek onaj koji stranka nema |
| Rođendan u kancelariji | torta; 30 s zaposleni −25 % |
| Došao pravi stručnjak | predloži da se posao ubrza; svi se nasmiju; pečat ×2 na 20 s |

**Stranke s pričom** se vraćaju kroz mjesta: **nana Šefika** (uvijek pita, uvijek pogrešan šalter), **stric
Milan** (garažu legalizuje od 1998; na kraju dobije papir, ali je u međuvremenu sagradio sprat),
**Zvonko iz Stuttgarta** (sve do petka), **student Dino** (14 papira za dom), **profesorica Vesna**
(ispravlja obrasce crvenom olovkom) i **komšija Ćamil** (prijavljuje komšiju, a komšija njega).

**Papiri:** 60 zajedničkih zahtjeva, 6–10 po mjestu i 40 napomena. Primjeri:

- potvrda da je potvrda potvrđena · uvjerenje da stranka nije neko drugi · izvod ne stariji od sutra ·
  saglasnost komšije da ima komšiju · izjava pod punom odgovornošću drugog lica;
- „Fali Vam još jedan papir.“ · „To Vam je sprat iznad.“ · „To Vam je bio sprat ispod.“ · „Dođite u
  ponedjeljak. Ne ovaj.“ · „Popunite sva tri. Ista su, ali popunite sva tri.“

## 8. Karijera

Svako mjesto ima tri **pečata za uspjeh**. Premještaj briše KM, šaltere i nabavku, a ostavlja štele i
poznanike. Prođeno mjesto se može ponoviti za pečat koji nedostaje.

| Pečat | Uslov | Štele |
|---|---|---:|
| Zeleni | ispunjen cilj | 4 |
| Plavi | cilj ispunjen u zadatom vremenu aktivne igre | 2 |
| Crveni | poseban zadatak, npr. „bez printera“ ili „Pisarnica na 100“ | 2 |

| Mjesto | Cilj (KM) | Aktivna igra | Ležerna igra | Rok za Plavi |
|---|---:|---:|---:|---:|
| Vareš | 1 mil. | 8 min | 12 min | 10 min |
| Visoko | 100 mil. | 8 min | 14 min | 10 min |
| Neum | 2 mlrd. | 11 min | 18 min | 15 min |
| Trebinje | 8 mlrd. | 15 min | 26 min | 18 min |
| Banja Luka | 500 mlrd. | 7 min | 21 min | 10 min |
| Sarajevo | 2 bil. | 12 min | 27 min | 15 min |
| **Prvi mandat** | | **oko 1 sat** | **oko 2 sata** | |

Vremena su iz simulacije drugog vala, s pravilima mjesta, poznanicima, štelama i događajima, a bez zarade u pozadini.

### Štele

Četiri grane po četiri koraka. Koraci koštaju 2, 4, 7 i 12. Prvi mandat daje najviše 48 štela, dovoljno za
jednu punu granu i dio druge. Između dva mjesta se mogu besplatno preraspodijeliti.

| Korak | Rodbina (prihod) | Ruka (pečat) | Kafa (događaji) | Papirologija (početak) |
|---|---|---|---|---|
| 1 | Rođak u pisarnici: svi +25 % | Čvršća ruka: ×1,5 | Termos: događaji 20 % češći | Zaboravljena olovka: +5 u Pisarnici |
| 2 | Rođak u kadrovskoj: svi +25 % | Puna bočica: tinta za 36 pečata | Strpljive stranke: nagrade +50 % | Naslijeđen printer: prvi besplatan |
| 3 | Kum u kantonu: svi +50 % | Obje ruke: držanje daje 8/s, pečat ×2 | Pita za komisiju: druga ponuda | Noćni čuvar: pozadina 8 % umjesto 5 % |
| 4 | Tetka u komisiji: svi ×2 | Majstor pečata: ×6 | Produžena pauza: kafa ×3 | Prenosivi arhiv: +10 u prva tri šaltera |

### Izbori i drugi mandat

**Tok:** pečati u Sarajevu → sjednica Predsjedništva → izborna noć → pregovori → novi mandat u Varešu. Do potpisa koalicije
igrač se u svakom času može vratiti u mjesto i dovršiti pečate koji mu nedostaju. Saglasnost ostaje.

- **Izborna noć** (oko 25 s): kancelarija noću, TV, plakati preko plakata i hrpa listića. Ide sama, a svaki pečat na
  listić je ubrza. Na TV-u se takmiče **stolice**, a ne stranke: stvarni rezultati, procenti stranaka i šale o krađi
  glasova ne postoje. Na kraju: „nova vlast, stara stolica“.
- **Pregovori:** šest lidera za dugim stolom, kafa i mineralna. Biraju se dva. Svaki traži jedan resor (šalter), koji se
  svaki put izvlači slučajno. Svaka kombinacija je dozvoljena i jednako dobra.

Drugi mandat donosi:

- **fotelju:** trajno ×3, uz sačuvane štele i poznanike; pečati za uspjeh se osvajaju ponovo i opet nose štele;
- **koaliciju:** svaki partner nosi ×1,5 na šaltere, a u njegovom resoru su zaposleni 50 % skuplji, jer dovodi svoje;
- **koaliciono pravilo:** mjesto uz svoje dobija i pravilo drugog mjesta:

| Mjesto | Drugo pravilo | Mjesto | Drugo pravilo |
|---|---|---|---|
| Vareš | Dajak | Trebinje | Iskop |
| Visoko | Sezona | Banja Luka | Iskop |
| Neum | Ladica | Sarajevo | Dajak |

- **nove ciljeve i cijene:** sve što se kupuje je deset puta skuplje, a svako mjesto ima svoj cilj. Prvobitnih „×30“ nije
  valjalo: sa štelama iz prvog mandata bi mjesto trajalo oko minute.

| Mjesto | Cilj (KM) | Aktivna igra | Ležerna igra | Rok za Plavi |
|---|---:|---:|---:|---:|
| Vareš | 100 mlrd. | 7 min | 18 min | 9 min |
| Visoko | 500 mlrd. | 7 min | 14 min | 9 min |
| Neum | 300 mlrd. | 5 min | 24 min | 7 min |
| Trebinje | 10 bil. | 5 min | 18 min | 7 min |
| Banja Luka | 100 bil. | 8 min | 22 min | 9 min |
| Sarajevo | 100 bil. | 9 min | 24 min | 14 min |
| **Drugi mandat** | | **oko 40 min** | **oko 2 sata** | |

Vremena su iz simulacije. Ko samo drži prst, treba oko 2,5 sata. Sjednica traje 1,5–3,5 minute u prvom, a do 4 u drugom mandatu.

Poslije drugog Sarajeva opet je sjednica, a zatim **rješenje o penziji** sa brojkama cijele karijere. Penzija se ne može
odobriti jer fali jedan papir, pa se igra može nastaviti. Prva verzija tu staje: za dalje trebaju novi šalteri, jer bi samo
veći ciljevi Sarajevo razvukli na oko 2 sata.

## 9. Izgled

**Mjerilo:** kad neko prvi put vidi snimak ekrana, treba pomisliti da je igra iz prodavnice, a ne iz
preglednika. Svaki predmet ima debljinu, materijal, trag upotrebe i sjenku.

### Kadar

Kamera sjedi iza stola, u visini očiju referenta. Naprijed je **sto s papirom i pečatom**, u
sredini **šalter sa staklom i strankom**, iza je **hodnik s redom**, a sa strane **prozor s mjestom**. Prevlačenjem
kamera klizi duž šaltera, od Pisarnice do Kabineta, i svaki je posebna mala scena sa svojim radnikom.

### Pečat, papir i tinta

- **Pečat** je pravi predmet: tokarena drška od oraha, mesingani prsten i gumena ploča s grbom u
  ogledalu. Svaka nadogradnja je drugi model, do hidrauličnog s manometrom i crijevima.
- **Udarac:** pečat padne za 60 ms, papir se utisne i uvije na uglovima, sto zadrhti, kafa u šoljici
  se zatalasa, a prašina odskoči. Novi dodir uvijek prekida stari.
- **Otisak** ima nejednaku tintu, razmazan rub i mali nagib. Svježa tinta se sjaji, pa se osuši.
- **Papir** se savija dok klizi, ima vlakna, vodeni žig, pregibe, spajalicu i mrlju od kafe. Tekst je
  oštar i čitljiv. Gotovi papiri rastu u stvarnu hrpu, koja se na 100 nagne.

### Prostorija se renovira

Svaki otvoren šalter je mala predstava: folija, skela, prašina, pa vrpca. Prostor raste kroz osam stanja:

| Šalteri | Kako izgleda |
|---|---|
| 1 | jedna sijalica, vlažan zid, stolica s podmetnutim papirom |
| 2–3 | lamperija, linoleum, neonka koja treperi, ficus, zidni kalendar, termosica |
| 4–5 | arhiv do stropa, stakleni šalteri, aparat za brojeve, displej s pogrešnim brojem |
| 6–7 | makete, tepih, klima, čuvar, vitrina s poklonima, projektor |
| 8 | Kabinet: kožna fotelja, zastave, grb, orman s pehrima i slika načelnika kako presijeca vrpcu |

**Sitnice koje se nađu tek drugi put** (najmanje 40): muha na neonki, heftalica na lancu, sat koji kasni,
tabla „Pauza 10–10:30“ koja visi i u 14 h, tegla s domaćim ajvarom, printer s porukom „PC LOAD PAPIR“,
kaktus koji raste kroz cijelu karijeru, mačka koja u svakom mjestu spava na važnom predmetu.

### Svjetlo i vrijeme

- Svjetlo dolazi kroz prozor mjesta i ima svoj karakter: hladno zimsko u Varešu, bijelo i oštro u Neumu,
  pjegavo kroz platane u Trebinju, zlatno nad rijekom u Banjoj Luci, magla pa sunce u Sarajevu.
- Kroz zrak sunca se vidi prašina, staklo ima otiske prstiju i odraz, a parket sjaj.
- Doba dana prati telefon: ujutro dugačke sjene, noću stona lampa i prozori grada.
- Vrijeme se mijenja: kiša se slijeva niz staklo, snijeg se skuplja na dasci, bura trese okno.

### Dolazak u mjesto

Autobus stigne pred **stvarnu zgradu uprave** (maketa po fotografijama), s grbom, zastavama, parkom i
prolaznicima. Kamera kroz ulaz uđe u kancelariju. Traje oko 4 s i preskače se dodirom. Mapa je
reljef BiH s planinama, rijekama i maketama prošlih mjesta koje svijetle.

### Likovi

- Isti stil za sve: krupnija glava, prava odjeća, nabori, naočale, brkovi, nokti, vesta, badž.
- Radnici žive: kucaju jednim prstom, mute kafu, ogovaraju, zaspe i probude se kad naiđe čelnik.
- Stranke pokazuju strpljenje licem i držanjem: pogledaju na sat, uzdahnu, sjednu na stepenik.
- **Političari** se prepoznaju po frizuri, naočalama, držanju i odijelu. To su crtane karikature, bez
  fotografija na modelu i bez kloniranog glasa. Izgled se provjeri uz javne fotografije.

### Okvir (UI)

Emajlirane pločice, mesing, kartonske fascikle i uložni listići, a ne obična web dugmad. Šalteri su
fascikle s jezičcima, nabavka je katalog, štele porodično stablo s uramljenim slikama. Cifre se okreću kao na
starom brojaču. Glavne boje: orah `#4a3022`, lamperija `#8a5a34`, uredska zelena `#5f7a68`, papir `#f1e7cf`,
tinta `#4b3a8c`, crveni pečat `#b3261e`, mesing `#c39a4a`. Bez bombona i pastela.

**Svaki ekran je predmet iz kancelarije, a ne prozor aplikacije:**

| Ekran | Predmet |
|---|---|
| Šalteri | fascikla koja se otvori, iz nje kliznu listići s fotografijom radnika |
| Nabavka | izlizan katalog sa slikama; kupljeno se precrta i nestane |
| Nacionalni ključ | ormarić s ključevima: četiri kuke, četiri ključa |
| Događaj | stvar koja stigne na sto: šoljica, telegram, telefon koji zvoni |
| Povratak | cedulja tetke Ruže ispod fildžana |
| Kraj mjesta | rješenje na koje padnu tri pečata, jedan po jedan |
| Satira na početku | izjava koju igrač sam ovjeri prvim pečatom |

**Malo informacija odjednom:**

- Stalno se vide samo **KM i put do cilja**. Prihod je sitniji. Sve drugo se pojavi kad zatreba.
- Što može pokazati predmet, ne piše se: tinta se vidi na jastučiću, zamah na pečatu, strpljenje na licu.
- Red u spisku ima sliku, ime, broj i **jedno** dugme. Ostalo je na dodir. Količina se bira jednom za cijeli spisak.
- Vide se samo otvoreni šalteri i prvi sljedeći, a u katalogu najviše tri stvari.
- Jedna poruka u isto vrijeme, najviše dva kratka reda. Ostale čekaju.
- Igra se otkriva postepeno: na početku postoje samo papir, pečat i KM. Fascikle dolaze jedna po jedna.
- Zatvorena fascikla ostavlja sceni bar dvije trećine ekrana.

**Mjerilo:** ko prvi put vidi ekran, za dvije sekunde zna šta da dodirne, i poželi da ga dodirne.

### Pravilo kvaliteta

Polazna tačka je 3D strana probe `mockups/salter-izgled.html`: kadar, topla lampa naspram zimskog prozora,
sjaj drveta i mesinga. Igra mora izgledati bolje od nje. Iz probe se popravlja:

- papir je više okrenut prema igraču, pa se tekst čita bez naprezanja;
- likovi dobiju bolje ruke, odjeću, kosu i izraze lica;
- grb, zgrada i pogled na Vareš su stvarni, a ne zamjenski;
- brzina se izmjeri na pravom telefonu.

Poslije prvog vala (§14) vlasnik gleda Vareš na telefonu. **Ostala mjesta se ne grade dok ga ne potvrdi.**

## 10. Zvuk i vibracija

Web Audio, bez fajlova: pečat u 5 varijanti (po podlozi i težini), tinta, papir, kasa, aparat za brojeve, neonka,
kucanje, žamor reda koji raste s brojem ljudi i pozadina mjesta (more, rijeka, tramvaj, pijaca). Vibracija je 8 ms po
pečatu, a jača na pragu. Poštuju se postavke launchera.

## 11. Ekrani

1. **Kancelarija** (glavni ekran): gore mjesto s grbom, KM i traka cilja; scena zauzima najveći dio, a
   cijeli papir je zona pečata; dolje vire tri fascikle, Šalteri / Nabavka / Štele, koje se otvore na
   dodir. Količina (×1, „do praga“, „najviše“) se bira jednom za cijeli spisak. Uz papir stoji kontrola
   pravila mjesta. Šta se smije vidjeti odjednom piše u §9.
2. **Mapa BiH** s mjestima, pečatima i poznanicima.
3. **Štele:** porodično stablo.
4. **Kraj mjesta:** otpremnica s grbom, tri pečata koja padnu jedan po jedan, štele i premještaj.
5. **Izborna noć** i izbor koalicije.
6. **Album:** upoznati političari i stranke, s jednom rečenicom i pričom do sada.

## 12. Tehnika

three.js, učitan s `import()` unutar `mount`, kao kod druge dvije 3D igre. Tekst i dugmad su DOM.

```
src/games/salter/
  index.ts  CODEBASE.md  ugovor.ts  SalterApp.ts
  logic/    ekonomija.ts  stanje.ts  korak.ts  pecat.ts  dogadjaji.ts  odsutnost.ts  karijera.ts  zapis.ts
            pravila/<mjesto>.ts  predsjednistvo.ts
  data/     salteri.ts  nabavka.ts  stele.ts  opcine.ts
  net/      sync.ts
  view/     scena.ts  kamera.ts  svjetlo.ts  kvalitet.ts  papir.ts  pecat.ts  predmeti/  prostor/<stanje>.ts
    alat/   materijali.ts  teksture.ts  geometrija.ts
    likovi/ lik.ts  radnici.ts  stranke.ts  politicari.ts  zivot.ts
    mjesta/ <mjesto>.ts (prozor, zgrada, vrijeme)  dolazak.ts  mapa.ts  grbovi/*.svg
  ui/       okvir.ts  salteri.ts  nabavka.ts  stele.ts  mapa.ts  kraj.ts  izbori.ts  album.ts  salter.css
  tekst/    dogadjaji.ts  papiri.ts  politicari.ts  opcine.ts  stranke.ts
  zvuk.ts   logo.svg
```

- **Logika je čista**, korak je 100 ms, a prikaz crta između koraka. Pravilo mjesta je dodatak sa stalnim
  oblikom (`pocetak`, `korak`, `mnozilacSaltera`, `mnozilacPecata`, `cijena`, `naPecat`, `akcija`), pa
  koalicija samo uključi dva.
- **Kako do detalja bez usporavanja:** nepomični dio sobe spojen po materijalu, meke sjene upečene u boje
  tačaka, jedno pravo svjetlo sa sjenkom, ponovljeni predmeti kao `InstancedMesh`, a susjedni šalteri
  pojednostavljeni dok nisu u kadru. Papir se savija u shaderu.
- **Granice:** oko 100 poziva crtanja i 150.000 trouglova u kadru, slično Ludom spustu. Cilj je 60 fps, a tri
  nivoa kvaliteta se spuštaju sama. Najniži gubi sjene i oštrinu, ne i predmete.
- **Bez zastajkivanja** (vlasnik je to primijetio na telefonu poslije prvog vala): najgori kadar je važniji od
  prosjeka. Usred igre se ništa veliko ne pravi u jednom kadru: papir se crta u radniku (Web Worker), sljedeći
  šalter i sve stranke se naprave unaprijed, soba se pri kupovini dopuni umjesto da se gradi iznova, a svi
  shaderi se prevedu tokom dolaska. Mjeri se robotom iz `scripts/salter-mjeri.js`: na računaru za razvoj
  nijedan kadar preko 8 ms, a kadar s pečatom ispod 4 ms.
- **Telefon se ne smije grijati** (vlasnik, 2026-12-25: iPhone 14 Pro Max se „užasno ugrije“). Igra se pretežno
  na telefonima, pa se potrošnja mjeri jednako kao i izgled. Grije ukupan posao u sekundi, tj. cijena kadra puta broj
  kadrova:
  - **Kadrova samo koliko treba:** 60 dok pada pečat, leti papir ili klizi kamera; 30 dok ljudi samo dišu; najviše 10
    kad papir ili mapa pokriva scenu; ništa dok je aplikacija skrivena. Nikad preko 60, ni na ekranu od 120 Hz.
  - **Sjenke se crtaju samo kad se nešto pomjeri.** Soba i šalteri miruju, pa njihova sjenka ostaje zapamćena.
  - **Jeftin piksel:** najviše oko 1,7 piksela po tački ekrana, bez skupog laka tamo gdje se ne vidi, i bez providnih
    površina preko cijelog ekrana jedne preko druge.
  - **Okvir i zvuk miruju** kad miruje i igra: nema beskonačnih CSS animacija ni zvučnih čvorova koji rade u tišini.
  - **Mjerilo** na računaru za razvoj, 430×932 uz 3 piksela po tački (iPhone 14 Pro Max): grafika u mirovanju radi
    najviše petinu, a uz pečatanje najviše polovinu onoga što je trošila u prvom valu (oko 125 ms u svakoj sekundi
    na 390×844). Konačan sud daje telefon: 15 minuta igre, a da ostane samo mlak.
  - **Stanje poslije drugog vala** (isti računar, 430×932 uz 3 piksela po tački): u mirovanju 21–26 ms grafike u
    sekundi (prije 108–118), uz 6 pečata u sekundi 47–49 (prije 204–234), u svih šest mjesta. Kadar s pečatom u
    95 % slučajeva traje do 3,6 ms (prije oko 17). Na telefonu još nije izmjereno.
- **Bez treperenja:** dvije površine nikad ne stoje jedna centimetar iznad druge (iskustvo iz Ludog spusta).
- **Papir** traži slova pisaće mašine s č, ć, ž, š, đ i ćirilicom. Novi font je zajednička promjena
  (`package.json`), pa ide odvojeno.
- **Zapis:** `igrice.salter.v1.<igrač|gost>`, svakih 10 s, pri kupovini i pri skrivanju aplikacije.
- **`hasSavedRun`** vraća true čim je Karijera počela, pa pločica na početnoj piše „Nastavi ▶“.

## 13. Launcher i baza

**Launcher danas ne poznaje igru bez rang-liste.** Mali zajednički zadatak prije objave
(`igra/zajednicko-bez-rang-liste`): `leaderboard: 'nema'` u `games/types.ts`, bez trofeja u `Play.tsx` i na pločici
(`Polica.tsx`), a `/salter/rang-lista` vraća na igru. Uz to idu slika na polici i uvod
(`launcher/scene`, `launcher/uvod`).

**Baza** (jedna migracija, sljedeći slobodan broj; danas 0051):

- `salter_karijera(user_id, stanje jsonb, napredak double precision, updated_at)`, igrač čita samo svoj red;
- `salter_sacuvaj(p_stanje, p_napredak)`: najviše 32 KB. Važi zapis s većim ukupnim napretkom, pa stariji
  telefon ne pregazi noviji;
- igra ne upisuje u `scores`, pa ne ulazi u rekorde, rang-liste ni dnevni izazov;
- značke u `dostignuca_spisak`, sve ih javlja igra:

| ID | Ime | Uslov |
|---|---|---|
| `salter.mjesta` | Premještaj | 1 / 3 / 6 završenih mjesta |
| `salter.pecati` | Sve uredno | 6 / 12 / 18 pečata za uspjeh |
| `salter.konsenzus` | Konsenzus | podvig: Predsjedništvo saglasno |
| `salter.garaza` | Legalizovano | tajna: ispraćena priča strica Milana |

## 14. Izrada: četiri subagenta

Glavna sesija priprema, spaja i provjerava. Četiri subagenta rade istovremeno, svaki u svojim fajlovima.
Dijeli ih `ugovor.ts`, pa niko ne čeka tuđi kod.

| Subagent | Zadatak | Samo njegovi fajlovi |
|---|---|---|
| **A · Jezgro** | ekonomija, pečat, odsutnost, karijera, pravila mjesta, Predsjedništvo, zapis | `logic/`, `data/`, `net/` |
| **B · Kancelarija** | scena, kamera, svjetlo, kvalitet, papir, pečat, predmeti i osam stanja prostorije | `view/` osim `likovi/`, `mjesta/` i `alat/` |
| **C · Ljudi i mjesta** | radnici, stranke, političari, prozori, zgrade, grbovi, dolazak i reljef mape | `view/likovi/`, `view/mjesta/` |
| **D · Okvir, tekst i zvuk** | svi ekrani iz §11, događaji, papiri, šale, zvuk i vibracija | `ui/`, `tekst/`, `zvuk.ts`, `logo.svg` |

Samo glavna sesija mijenja `ugovor.ts`, `view/alat/`, `SalterApp.ts`, `index.ts` i `CODEBASE.md`, a i sve
izvan foldera igre (`registry.ts`, launcher, migracija, `README.md`).

### Priprema (glavna sesija, prije subagenata)

1. Commit plana i probe, pa grana za spajanje `igra/salter-igra` iz najnovijeg `development`.
2. `ugovor.ts`, dogovor između dijelova:

| Dio | Ko pravi | Ko koristi |
|---|---|---|
| `Stanje`, `Izracun`, `Akcija` i `Signal` (šta se upravo desilo: udarac, prag, kupovina, nova stranka) | A | B, C, D |
| `Scena` (`primijeni`, `signal`, `crtaj`, `pogodak`, `dolazak`, `unisti`) | B | `SalterApp` |
| `Lik`, `MjestoScena` i `Dolazak` (3D grupa, `zivi`, `signal`, `unisti`) | C | B ih samo postavi u scenu |
| `Okvir` i `Zvuk` | D | `SalterApp` |
| tekstovi po ID-u šaltera, mjesta, političara i događaja | D | A zna samo ID, C ime na tabli |

3. `view/alat/`: materijali, teksture i oblici izvučeni iz probe, da B i C imaju isto drvo, mesing i kožu.
4. Radna zamjena za svaki dio na njegovom pravom mjestu, pa se igra otvara i `npm run build` prolazi od prvog
   dana. Subagent svoju zamjenu prepiše pravim kodom.
5. Četiri worktreea iz `igra/salter-igra`:

| Subagent | Grana | Port |
|---|---|---:|
| A | `igra/salter-jezgro` | nema, dovoljni su testovi |
| B | `igra/salter-kancelarija` | 5182 |
| C | `igra/salter-ljudi` | 5183 |
| D | `igra/salter-okvir` | 5184 |

Glavna sesija koristi 5185. Bez `.env.local` se ulazi kao gost, pa niko ne dira bazu.

### Tri vala

| | Val 1: cijeli Vareš | Val 2: karijera | Val 3: vrh |
|---|---|---|---|
| **A** | §3 i §4, odsutnost, zapis, pravilo i cilj Vareša | štele, pečati za uspjeh i pravila ostalih pet mjesta | Predsjedništvo, izbori, koalicija, drugi mandat |
| **B** | sto, pečati, papir, osam stanja prostorije, tri nivoa kvaliteta | posebni predmeti mjesta, doba dana i vrijeme u sobi | dvorana Predsjedništva i izborna noć |
| **C** | osam radnika, šest stranaka, načelnik, prozor, zgrada i grb Vareša, dolazak | pet mjesta s čelnicima i grbovima, reljef mape | tri člana Predsjedništva i lideri |
| **D** | glavni ekran, šalteri, nabavka, kraj mjesta, događaji Vareša, zvuk | mapa, porodično stablo, album, tekstovi i zvuk pet mjesta | ekrani izbora i koalicije, tekstovi završnice |
| **Na kraju** | **vlasnik igra Vareš na telefonu** | vlasnik igra cijeli prvi mandat | vlasnik čita sve šale o stvarnim ljudima |

Prvi val je vlasnik potvrdio na telefonu 2026-12-25 („predobro izgleda, samo malo stopa“), pa drugi val počinje
popravkom brzine. Sljedeći val počinje tek kad je prethodni spojen i potvrđen. Isti subagenti nastavljaju, jer već znaju
svoj dio.

### Treći val, podjela (2026-12-27)

Dogovor je u `ugovor.ts` („vrh mandata“): `Stanje.vrh` stoji preko mjesta, koje ispod miruje. Radna zamjena već prolazi kroz
sve faze, a `scripts/salter-mjeri.js` ima prečicu `vrh('sjednica' | 'izbori' | 'koalicija' | 'kraj')`.

| | Posao |
|---|---|
| **A** | `logic/vrh.ts` (igle, kafa, rotacija, pauze, krugovi), drugi mandat (`data/koalicija.ts`), provjera zapisa, rokovi i balans |
| **B** | dvorana s tri instrumenta, izborna noć u kancelariji, dugi sto, `pripremi`, dva pravila istovremeno na stolu |
| **C** | tri člana i šest lidera, izrazi i pokreti za sjednicu i pregovore |
| **D** | ekrani sjednice, izborne noći, pregovora i penzije, album, tekst i zvuk |

### Pravila za svakog subagenta

- Pročita `CLAUDE.md`, `CODEBASE.md`, ovaj plan i `ugovor.ts`. B, C i D pogledaju i probu.
- Mijenja samo svoje fajlove. Ako mu treba izmjena ugovora, alata ili tuđeg dijela, to napiše u izvještaju,
  a do tada radi s postojećim oblikom.
- Ne dira bazu, pakete, verziju, `CHANGELOG.md` ni zajednički kod. Ne spaja grane i ne radi push.
- Imena, funkcije, grbove i zgrade uzima iz izvora i navede link. Šta ne nađe, označi kao neprovjereno i ne
  izmišlja. Za šale važi §2.
- **Granica crtanja** iz §12 dijeli se: B 45 poziva i 70.000 trouglova, C isto, a ostatak je rezerva.
- Prije kraja: `npm test` i `npm run build` prolaze, a B, C i D pogledaju svoj dio na 390 × 844.
- Commit na svojoj grani i kratak izvještaj: šta je gotovo, šta nije, šta je neprovjereno, slika ekrana.

### Spajanje vala (glavna sesija)

1. Spaja u `igra/salter-igra` redom **A → B → C → D** i poslije svakog pokrene testove i build.
2. Provjeri da nigdje nije ostala oznaka `ZAMJENA`, pa odigra val od početka do kraja.
3. Provjeri pozive crtanja, trouglove i fps, i da se poslije izlaska iz igre 3D memorija oslobodi.
4. Popravku vrati onom subagentu čiji je dio. Na kraju vala svi preuzmu novu `igra/salter-igra`.
5. U `development` ide samo kad vlasnik to traži, kao jedan `--squash` commit.

### Objava i dalje (glavna sesija, bez subagenata)

1. Dozvole za grbove i ponovna provjera ko je na kojoj funkciji.
2. Zajednički zadatak iz §13, zatim migracija i značke.
3. **Druga verzija:** Jajce, Livno, Zenica, Tuzla, Mostar i Brčko, istom podjelom.

**Testovi, samo gdje greška košta igrača napretka ili pokvari brojke:** ekonomija i odsutnost, čuvanje i
spajanje zapisa, i po jedan za pravilo svakog mjesta. Izgled se gleda na telefonu, a balans provjerava
kratkom skriptom po potrebi.

## 15. Rizici i šta još nije provjereno

| Rizik | Šta radimo |
|---|---|
| 3D detalji uspore slabiji telefon | granice iz §12, podijeljene između B i C, i proba na telefonu poslije vala 1 |
| Telefon se grije i troši bateriju | broj kadrova po potrebi, zapamćene sjenke i jeftiniji piksel (§12); vlasnik poslije svakog vala igra 15 minuta |
| Političar promijeni funkciju | jedan fajl, šala vezana uz funkciju, provjera prije objave |
| Šala o stvarnoj osobi pređe granicu | pravila iz §2, vlasnik čita sve tekstove |
| Grb bez odobrenja | riješeno: vlasnik ima dozvole (2026-12-27); prekidač po mjestu ostaje |
| Repozitorij na GitHubu je javan (provjereno 2026-12-27), pa bi se kod, tekstovi i grbovi vidjeli čim se pošalju | nijedna Šalter grana se ne šalje dok vlasnik ne odluči hoće li repozitorij biti privatan |
| Previše posla odjednom | poslije vala 1 već postoji cijela igriva igra s jednim mjestom |
| Dijelovi četiri subagenta se ne uklope | `ugovor.ts` prije početka, build prolazi od prvog dana, spajanje poslije svakog vala |
| B i C naprave dva različita stila | isti `view/alat/` i ista proba kao mjerilo |

**Nije provjereno:** zvanični nazivi (općina, opština, grad), izgled zgrada i grbova, stranke označene u §6 i
lokalni detalji koji nemaju izvor. Visoko je grad od 2019. samo prema
[Wikipediji](https://www.wikiwand.com/bs/articles/Visoko).

**Provjereno:** [dajak u Banjoj Luci](https://naslovi.net/rd/26096468),
[vino i platani u Trebinju](https://www.tourismbih.com/location/trebinje/?cat=wine),
[četiri općine Grada Sarajeva](https://www.paragraf.ba/propisi/kantona-sarajevo/ustav-kantona-sarajevo.html),
[Savo Minić kao predsjednik RS](https://lat.rtrs.tv/vijesti/vijest.php?id=665324).
