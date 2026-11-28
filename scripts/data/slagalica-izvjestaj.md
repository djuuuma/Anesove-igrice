# Slagalica — izvještaj čišćenja rječnika

Generisano skriptom `scripts/build_slagalica_words.py`.

- Ukupno riječi za igrače: **281278** (osnovni oblici + oblici iz hunspella)
- Smije dati računar (osnovni oblik, potvrđen): **19677**
- Oblici iz hunspella (samo igrači): 239266

Osnovni oblici iz rječnika:
  - potvrđeno hunspellom: 19582
  - popravljeno OCR greškom: 95
  - nepotvrđeno (nije u hunspellu, ali izgleda ispravno): 22335
- Fraze / znakovi izvan abecede (preskočeno): 2041

## Dužine (u slovima, dž/lj/nj = 1)

3: 731 · 4: 3663 · 5: 11441 · 6: 24921 · 7: 38367 · 8: 49436 · 9: 51234 · 10: 44576 · 11: 34276 · 12: 22633

## Izbačeno

### dužina izvan 3–12 slova — 2640

akvarelistkinja, audiovizuelan, ca, eksteritorijalan, krivotvorilac, larpurlartizam, nacionalizirati, neprihvaćenost, nerazrađenost, om, organizatorski, popisivačicln, potcjenjivačkl, predestinirati, predusretljivost, prethistorija, pređriblovati, prijateljovanje, prisvijetliti, protivstaviti, rasprostrijeti, samozadovoljavati, streličarstvo, vegetarijanstvo, zvjezdoznanac

### nepoznata kombinacija slova — 660

boemština, delfin, dvodfhalice, ekranizfrati, fagfurija, fikh, frfljati, hazardfrati, jerišnlprid, kopaćl, livrlran, morfmista, neglazlran, perolahkl, pletaćl, prekrmljrvanje, presvfnuti, prikučfvanje, purećl, rasohast, razvijenčst, tdbož, tevhid, zarobljenfkov, šmfcavo

### OCR: kraj tipičan za OCR (i→l) — 659

ismailljskl, milionerskl, ortoepskl, parkovskl, pbrtugalskl, pecačkl, penjačkl, podgrlačnl, pokućarskl, pomoćničkl, portiigalskl, povaljenlk, povjerilačkl, poštenjačkl, prastarinskl, pređžetvenl, prijedložnl, prilježnl, protuatomskl, samačkl, unionističkl, vanstranačkl, velarnl, đaščanl, županskl

### OCR: dvostruki samoglasnik — 434

biitrast, ciiričica, dezaviiisanje, eerebralnost, iigalj, iitva, iiveliko, iizbrdo, kiimrija, kiisav, kiistosica, kooptirati, pii, piickanje, piinoglasan, piinomoćje, riitav, siisak, sliičaj, stiiha, viinica, zgiireno, čiidan, điiture, šiiga

### OCR: đ ispred suglasnika — 86

bijđča, centuđlnosti, odsjeđjeti, opsjednđtost, ođbijenica, ođjeljiv, penđrečić, podgrađlvanje, pogđjegod, pohođnica, pojeđnačiti, polđri, posjeđnlkov, pođražljiv, pravđši, presjeđnuti, pređstražni, pređsuton, pređturnlr, prigrađlvanje, pripovjeđni, prođreždati, đresiranje, đrkusantkinja, žđrijebljenje

### OCR: 5+ suglasnika zaredom — 62

dezmftkovati, disidentstvo, kaldfmdžija, maćehlnski, neradnlštvo, niskčst, oružnlstvo, paradoksndst, perfidnčst, pirinčlšte, plačljlvko, požarnlštvo, preljubnlštvo, previtljtvka, pricrkvlste, raspllhutost, upravnlčki, vizantlnka, zakupnlstvo, začetnlstvo, zlbslutnica, zlbslutnost, zloglasnlčki, zvfndalo, ćiftmski

### OCR: udvojen suglasnik — 45

ddaja, ddljubaca, dirmččnje, mmulost, nahdditi, neddkuhan, oddvuda, oftt, paratifussr, pauččnje, pdbbjedo, pizzeria, plammjati, polukassč, pplugrađinka, prammjati, predittost, prejevttno, premmiti, priddlazak, prismmjeti, pritajensst, prožddjivka, roddplsaca, sunneti

### blokirana (vulgarna) riječ — 8

drolja, kurva, kurvaluk, kurvanje, kurvati, kurveštija, peder, pederast

### OCR: nema samoglasnika — 7

bns, dlnlm, nkvd, tfn, tllm, vfv, zvfckčt

## Popravljeno (uzorak 60)

ćčf → ćef, sportlst → sportist, šaljivđžija → šaljivdžija, jurističkl → juristički, regulacionl → regulacioni, operacionl → operacioni, pređ → pred, prflježnost → prilježnost, pfskati → piskati, pojlšte → pojište, hadžijskl → hadžijski, autobuskl → autobuski, zanesenjačkl → zanesenjački, pređnjačenje → prednjačenje, generlranje → generiranje, šiift → šift, azbestnl → azbestni, raskolničkl → raskolnički, brijačkl → brijački, štrajkačkl → štrajkački, čiist → čist, padežnl → padežni, pljevaljskl → pljevaljski, kandlt → kandit, piima → plima, novđst → novost, šerijatskl → šerijatski, đeformisanje → deformisanje, iizlet → izlet, neznabožačkl → neznabožački, kabinetskl → kabinetski, naprednjačkl → naprednjački, mlađ → mlad, sučelicč → sučelice, varijabfla → varijabila, prčvariti → prevariti, podlačkl → podlački, pijčnje → pijenje, postiđjeti → postidjeti, poslijepodnč → poslijepodne, đovoljnost → dovoljnost, lastavičijl → lastavičiji, štfćenje → štićenje, ponajvišl → ponajviši, predajnl → predajni, vjernlk → vjernik, zasmrđjeti → zasmrdjeti, poluotočnl → poluotočni, manipullrati → manipulirati, uslfšiti → uslišiti, osmanlljski → osmanlijski, žarlšni → žarišni, nazadnjačkl → nazadnjački, žiičan → žičan, neđostižnost → nedostižnost, diio → dio, ćirilskl → ćirilski, safarl → safari, proffl → profil, zehra → zebra

## Nepotvrđeno, zadržano (uzorak 200 — provjeri ima li smeća)

anestezirati, apoteoza, arhivarka, bagaža, ben, biserje, bjelutak, bogaza, brakolomstvo, branjenica, brestov, brodariti, bubuljica, defektolog, dekabrist, designirati, destilat, dizgin, drobljivost, faks, fiksir, gladovanje, gledatelj, gonetati, gorgonzola, graničnik, grivnjaš, grofovija, gušavost, ilirstvo, impregniranje, intedant, ispaštati, ispotiti, istražni, jagma, jarčina, kahvenisati, kavurma, kašun, kojnicima, koleda, koljence, korpica, kremacija, krstaš, kuburenje, lastika, ljutika, longeta, mamljenosti, maskirano, menosti, meteorski, ministriranje, mjaukanje, muhamedanac, nadlijetanje, naftni, nakašljati, nakrasti, napinjanje, nateknuće, navijačica, nemesis, nenadležan, neologizam, neponovljivo, nesavladljiv, neuljudnost, nezakopčan, novosađanin, nukleotidi, obijesnički, ograšje, okta, okulista, orahov, ortoepičar, osjetilno, otkazni, otpravljati, otprašiti, očajnica, pag, pandemija, panteon, paromlin, peraljka, petokrak, pečalbariti, pijanino, pjevačev, plaminjinje, plosnoglav, pobjediv, pobugariti, pocikuša, podgušnjak, poditi, podlokavati, podnositeljka, podnoška, pogromaški, pokatkada, pokondirim, polietilen, polukolonija, polulegalno, polumajmuni, poluvaljak, pomazati, ponalijevati, posavčica, poteško, potkititi, potkrajski, potočara, povijarac, pozavađati, prebjeg, prebrinuti, precijepiti, predubok, pregibotina, prejecati, prekrštavati, premisliti, preobrnuto, prepozicija, pretkućnica, prevarant, preveslati, prevjesiti, pribijeno, pridržak, primateljka, prinoviti, prisvojilac, pritajivati, priuška, prnjav, probeknjam, procvetavati, prognostičar, proigravati, promrsiti, promutiti, pronići, prostata, ptičarkui, puc, raportirati, račve, raščupavati, reosigurati, rezistentan, ružin, sahara, samotnik, savremenica, sirotovati, sklizak, spreča, strahoba, tankovit, tečenje, titularan, trzati, tugaljiv, tulum, tupkati, tužujem, unca, upucati, utemeljivač, vajarica, vazdan, vinjaga, vizualan, vlasnički, volej, zablistati, zagorčavanje, zagrijanje, zajažljiv, zakoturati, zametanje, zapinjač, zaplamsati, zapričati, zasvođivanje, zavitlavanje, zloćudnik, ćumurija, čedoubistvo, čobanija, štapin, ženskast, žovijalnost

## Oblici iz hunspella (uzorak 100)

atestirani, divova, dojurimo, dostupnima, glavnicu, hramljemo, identičnom, igranja, indikatora, iskrsni, ispucanima, ispunjavaćemo, izmijenjaću, jedre, jeftinijima, konačilo, konsultaciju, krajiškome, ljepušnu, ljudstva, mirovat, nadarenošću, najupornijom, nakosićeš, naložim, neboderi, nedruštvenom, nesebični, nizozemskih, obaraćeš, obračunaj, obustavljeni, odgađa, odgovarajuću, odjedrim, odmakne, odmetništvu, odolile, određivaću, odsjednite, ohrabrujućih, olimpijskoj, oponašali, oporučivaće, opravdaj, oraščiće, osrednjem, otežavajućeg, otpečatim, ovisna, patvorio, pećinska, plutaču, pogrdnoga, pokažeš, porazu, povjesnih, pozitivizama, pozljedu, pravovaljana, preklinje, primjesom, pristajaćeš, procesiju, prostrani, putnike, raspisat, ravnomjernih, razboljeli, razgrabila, razlijevala, razumnoga, recesiju, rekorde, retoru, rezervisale, rezonovalo, rječitima, rješavajte, sablažnjivoga, salivaćete, slikanoj, služenjem, sprtljaćemo, titogradskih, tražnjem, tutnjićemo, ujedinili, umanjiću, umanjujete, uvrijedim, verifikaciju, vučenom, zakonodavce, zastarimo, zaudaraće, ćati, čistilištu, čistićeš, žalostivu
