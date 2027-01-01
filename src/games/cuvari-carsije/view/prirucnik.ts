/**
 * Priručnik: svi tornjevi s nadogradnjama i sposobnostima, svi protivnici s osobinama i savjetom,
 * i kratka pravila igre. Sve brojke se čitaju iz podataka (`data/`), pa su uvijek tačne. Protivnici i
 * talasi do kojih igrač još nije došao se ne otkrivaju (`logic/susreti.ts`).
 * Otvara se iz menija i iz pauze. Sličice modela se crtaju malo-pomalo poslije otvaranja
 * (tekst je odmah tu) i pamte se dok je igra otvorena.
 */
import type * as THREE from 'three';
import { NADOGRADNJE, SPOSOBNOSTI, type Sposobnost } from '../data/nadogradnje';
import { CIJENA_PARKINGA, OBNOVA_TERMOSICE, PROTIVNICI, ukupno } from '../data/protivnici';
import { prviTalasi, sastavTalasa, talas } from '../data/talasi';
import { PRODAJA, TEZINE_PODACI, TORNJEVI, cijena } from '../data/tornjevi';
import { type Napredak, POCETNI_TORNJEVI, ZA_NOVU_CETVRT, trebaZaToranj } from '../logic/napredak';
import { statistika } from '../logic/statistika';
import { otvoreneCetvrti, sreo, sreoDodatke, vidjenTalas } from '../logic/susreti';
import { POPIS } from '../maps';
import { CETVRTI, type Cetvrt, nazivCetvrti } from '../maps/cetvrti';
import { TEZINE, VRSTE_PROTIVNIKA, VRSTE_TORNJEVA, type Tezina, type VrstaProtivnika, type VrstaTornja } from '../logic/types';
import { trenutniNapredak } from './cuvanje';
import { type Lik, napraviProtivnike } from './likovi';
import { Slikar } from './slicice';
import { kaoGrupa } from './spoji';
import {
  DODATAK, gdjeSeOtkljucava, IKONE, NAZIV_TEZINE, OPIS_PROTIVNIKA, OPIS_TEME, PRAVILA_MAPA, SAVJET_PROTIVNIKA, ULOGA_TORNJA, nabroj, nizSlojeva, saDodacima, znakDodataka,
} from './tekst';
import { toranjKaoGrupa } from './tornjevi';

export interface PrirucnikOpcije {
  /** Cijene se pokazuju za ovu težinu. */
  tezina: Tezina;
  /** Protivnici i talasi se prvo pokažu za ovu četvrt; kad ih je otvoreno više, igrač bira. */
  cetvrt: Cetvrt;
  /** Otključani tornjevi; ostali dobiju napomenu gdje se otključavaju. */
  dostupni?: VrstaTornja[];
  zatvori(): void;
}

type Tab = 'majstori' | 'policija' | 'pravila';

/** 0,95 umjesto 0.95; bez suvišnih decimala. */
const broj = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const km = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} KM`;

function brzinaRijecima(b: number): string {
  if (b >= 11) return 'vrlo brz';
  if (b >= 9) return 'brz';
  if (b >= 7) return 'srednji';
  if (b >= 5) return 'spor';
  return 'vrlo spor';
}

/** Tačan opis sposobnosti iz brojki (uz opis koraka). */
function opisSposobnosti(sp: Sposobnost): string {
  const S = SPOSOBNOSTI;
  switch (sp.kod) {
    case 'kisa-cevapa': return `${broj(S['kisa-cevapa'].trajanje)} s ćevapi padaju po svima u dometu: ${broj(S['kisa-cevapa'].steta)} štete svakih ${broj(S['kisa-cevapa'].svakih)} s.`;
    case 'nana-ljuta': return `${broj(S['nana-ljuta'].trajanje)} s vrtlog oklagijom u ${S['nana-ljuta'].r} m: ${broj(S['nana-ljuta'].steta)} štete svakih ${broj(S['nana-ljuta'].svakih)} s, bossovima ${S['nana-ljuta'].bossovima} puta više.`;
    case 'sofra': return `Sofra stoji ${S.sofra.trajanje} s na najbližem dijelu puta. Obični protivnici stanu jesti ${S.sofra.jede} s, svaki samo jednom.`;
    case 'zima': return `Svi protivnici na mapi zaleđeni ${S.zima.trajanje} s; bossovi samo usporeni.`;
    case 'poplava': return `Obične protivnike na zemlji vrati ${S.poplava.sekundi} s hoda unazad.`;
    case 'jato': return `Golubovi svih Golubara na najjačeg protivnika: ${S.jato.steta} štete i još ${S.jato.poGolubaru} za svakog sljedećeg Golubara.`;
    case 'pazar': return `Odmah ${km(S.pazar.iznos)}.`;
    case 'kazan': return `Kazan pada na najjačeg protivnika: ${S.kazan.steta} štete njemu i ${S.kazan.okolo} svima u ${S.kazan.r} m oko njega. Skida i oklop.`;
    case 'sevdalinka': return `Svi protivnici na mapi, i bossovi, idu ${Math.round(S.sevdalinka.sporije * 100)} % sporije ${S.sevdalinka.trajanje} s.`;
    case 'sah-mat': return `Najjači običan protivnik na zemlji pada, i svi koji bi iz njega izašli. Bossovi na zemlji gube ${Math.round(S['sah-mat'].boss * 100)} % punog zdravlja.`;
    case 'koncert': return `Udarni val u ${S.koncert.r} m: ${S.koncert.steta} štete zvukom, obični protivnici stanu ${S.koncert.omama} s, a Specijalci ${S.koncert.bezStita} s ostanu bez štita.`;
  }
}

/** Osobine protivnika iz podataka, jednom rečenicom svaka. */
function osobine(v: VrstaProtivnika): string[] {
  const p = PROTIVNICI[v], o: string[] = [];
  const naziv = (x: VrstaProtivnika) => PROTIVNICI[x].naziv;
  if (p.boss) o.push('Boss: ne može se omamiti ni vratiti unazad, a led ga samo uspori.');
  if (p.leti) o.push('Leti: gađaju ga samo tornjevi koji gađaju zrak.');
  if (p.nevidljiv) o.push('Nevidljiv: gađaju ga samo tornjevi koji ga vide.');
  if (p.oklop) o.push(`Oklop: svaki pogodak slabiji za ${p.oklop}.`);
  if (p.steta?.udarac === 0) o.push('Ne prima udarce: bačene stvari se odbiju od štita.');
  for (const [tip, k] of Object.entries(p.steta ?? {})) if (k && k > 1) o.push(`${tip === 'voda' ? 'Voda' : tip === 'vatra' ? 'Vatra' : 'Zvuk'} ga pogađa ${broj(k)} puta jače.`);
  if (p.obnova) o.push(`Obnavlja se: ${broj(p.obnova)} zdravlja u sekundi.`);
  if (p.ubrzanjeNaPogodak) o.push(`Kad ga prvi put pogodiš, ubrza ${Math.round((p.ubrzanjeNaPogodak - 1) * 100)} %.`);
  if (p.lijeci) o.push(`Liječi protivnike u ${p.lijeci.r} m oko sebe.`);
  if (p.izbacuje) o.push(`Usput izbacuje: ${naziv(p.izbacuje.vrsta)} svake ${broj(p.izbacuje.svakih)} s.`);
  if (p.omamljuje) o.push(`Svakih ${p.omamljuje.svakih} s omami tornjeve u ${p.omamljuje.r} m na ${p.omamljuje.trajanje} s.`);
  if (p.odnosi) o.push(`Svakih ${p.odnosi.svakih} s odnese na parking najbliži toranj u ${p.odnosi.r} m, najviše ${p.odnosi.najvise} odjednom i nikad više od pola tvojih. Toranj se vrati kad platiš ${km(CIJENA_PARKINGA)} ili na kraju talasa.`);
  return o;
}

/** Pravila koja ima bar jedna mapa. */
const PRAVILA = [...new Set(POPIS.flatMap((m) => m.pravila))];
/** Toranj koji otključava pobjeda na mapi. */
const trebaZaToranjNaMapi = (mapa: string) => VRSTE_TORNJEVA.find((v) => trebaZaToranj(v) === mapa);

// ---------------- sličice ----------------

const SLIKE = new Map<string, string>();
let likovi: Map<string, Lik> | null = null;

/** Protivnik u punom detalju, kao obične mreže. */
const modelProtivnika = (v: VrstaProtivnika): THREE.Object3D =>
  kaoGrupa((likovi ??= napraviProtivnike(1)).get(v === 'patrola' ? 'patrola-KS' : v)!.model);

const kljucT = (v: VrstaTornja, a: number, b: number) => `t:${v}:${a}:${b}`;
const kljucP = (v: VrstaProtivnika) => `p:${v}`;

export class Prirucnik {
  readonly el: HTMLDivElement;
  private ugasen = false;
  private readonly napredak: Napredak = trenutniNapredak();
  private cetvrt: Cetvrt;

  constructor(roditelj: HTMLElement, private o: PrirucnikOpcije) {
    this.cetvrt = o.cetvrt;
    this.el = document.createElement('div');
    this.el.className = 'cc-pk';
    this.el.innerHTML = `
      <header class="cc-pk-vrh"><button class="cc-ikona" data-nazad aria-label="Nazad">${IKONE.nazad}</button><h2>Priručnik</h2></header>
      <nav class="cc-pk-tabovi" role="tablist">
        <button role="tab" data-tab="majstori">Majstori</button><button role="tab" data-tab="policija">Policija</button><button role="tab" data-tab="pravila">Kako se igra</button>
      </nav>
      <div class="cc-pk-sadrzaj" data-sadrzaj></div>`;
    roditelj.append(this.el);
    this.el.querySelector('[data-nazad]')!.addEventListener('click', () => this.o.zatvori());
    this.el.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => this.pokazi(b.dataset.tab as Tab)));
    this.pokazi('majstori');
    this.crtajSlike();
  }

  private pokazi(tab: Tab): void {
    this.el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String((b as HTMLElement).dataset.tab === tab)));
    const s = this.el.querySelector<HTMLElement>('[data-sadrzaj]')!;
    s.innerHTML = tab === 'majstori' ? this.majstori() : tab === 'policija' ? this.policija() : this.pravila();
    s.scrollTop = 0;
    s.querySelectorAll<HTMLButtonElement>('[data-cetvrt]').forEach((b) => b.addEventListener('click', () => {
      this.cetvrt = b.dataset.cetvrt as Cetvrt;
      this.pokazi('policija');
      this.el.querySelector<HTMLElement>(`[data-cetvrt="${this.cetvrt}"]`)?.focus({ preventScroll: true });
    }));
    // spisak talasa je dug, pa se napravi tek kad se otvori
    s.querySelector<HTMLDetailsElement>('[data-talasi]')?.addEventListener('toggle', (e) => {
      const l = (e.currentTarget as HTMLElement).querySelector('ol')!;
      if (!l.childElementCount) l.innerHTML = this.talasi();
    });
  }

  private slika(kljuc: string, klasa = '', opis = ''): string {
    const u = SLIKE.get(kljuc);
    return `<img class="${klasa}" data-slika="${kljuc}" alt="${opis}" ${u ? `src="${u}"` : ''}>`;
  }

  private majstori(): string {
    const tz = this.o.tezina;
    const uvod = `<p class="cc-pk-napomena">Cijene su za težinu <b>${NAZIV_TEZINE[tz]}</b>. Svaki toranj ima dvije grane po 4 nadogradnje: obje grane mogu do 2, a 3. i 4. korak samo jedna (najviše 4/2 ili 2/4). Prodaja vraća ${Math.round(PRODAJA * 100)} % uloženog.</p>`;
    return uvod + VRSTE_TORNJEVA.map((v) => {
      const t = TORNJEVI[v], s = statistika(v, [0, 0]);
      const stat = s.meta > 0
        ? [['Cijena', km(cijena(t.cijena, tz))], ['Domet', `${s.domet} m`], [s.takt ? 'Svira' : 'Napada', `svakih ${broj(s.interval)} s`], ['Šteta', `${broj(s.udar.steta)}${s.takt ? ' svima u krugu' : s.meta > 1 ? ` × ${s.meta} mete` : ''}`]]
        : s.figure ? [['Cijena', km(cijena(t.cijena, tz))], ['Domet', `${s.domet} m`], ['Iznosi figuru', `svakih ${broj(s.interval)} s`], ['Na putu', `najviše ${s.figure.najvise}`], ['Šteta', `${broj(s.udar.steta)} po figuri`]]
        : [['Cijena', km(cijena(t.cijena, tz))], ['Zarada', `${km(s.zarada)} po talasu`]];
      const grane = NADOGRADNJE[v].map((g, i) => `
        <div class="cc-pk-grana">
          <div class="cc-pk-gh">${this.slika(kljucT(v, i ? 0 : 4, i ? 4 : 0))}<div><small>Grana ${i ? 'B' : 'A'}</small><b>${g.naziv}</b></div></div>
          <ol>${g.koraci.map((k, j) => {
            const sp = k.izmjene.sposobnost;
            const dugme = sp ? `<em class="cc-pk-dugme">Dugme · puni se ${sp.uTalasima ? `${sp.punjenje} talasa` : `${sp.punjenje} s`}</em><p>${opisSposobnosti(sp)}</p>` : '';
            return `<li><div class="cc-pk-korak"><b>${j + 1}. ${k.naziv}</b><span>${km(cijena(k.cijena, tz))}</span></div><p>${k.opis}</p>${dugme}</li>`;
          }).join('')}</ol>
        </div>`).join('');
      const gdje = this.o.dostupni && !this.o.dostupni.includes(v) ? gdjeSeOtkljucava(v) : null;
      const brava = gdje ? `<p class="cc-pk-zakljucan">${IKONE.brava}${gdje}</p>` : '';
      return `
        <section class="cc-pk-kartica">
          <header>${this.slika(kljucT(v, 0, 0), 'cc-pk-velika')}<div><h3>${t.naziv}</h3><p>${ULOGA_TORNJA[v]}</p></div></header>${brava}
          <dl class="cc-pk-stat">${stat.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
          <div class="cc-pk-grane">${grane}</div>
        </section>`;
    }).join('');
  }

  private policija(): string {
    const n = this.napredak, prvi = prviTalasi(this.cetvrt), poznati = sreo(n), dokle = vidjenTalas(n, this.cetvrt, POPIS);
    // samo oni koji u ovoj četvrti dolaze i koje je igrač sreo, redom kojim se pojavljuju
    const svi = VRSTE_PROTIVNIKA.filter((v) => prvi[v]);
    const redom = svi.filter((v) => poznati.has(v)).sort((a, b) => prvi[a]! - prvi[b]! || (a === 'dzip' ? 1 : b === 'dzip' ? -1 : 0));
    const otvorene = CETVRTI.filter((c) => c.id === this.o.cetvrt || otvoreneCetvrti(n, POPIS).includes(c.id)), vise = otvorene.length > 1;
    const filter = vise ? `<div class="cc-pk-filter" role="group" aria-label="Četvrt">${otvorene.map((c) => `<button data-cetvrt="${c.id}" aria-pressed="${c.id === this.cetvrt}">${c.naziv}</button>`).join('')}</div>` : '';
    const uvod = '<p class="cc-pk-napomena">Zdravlje i nagrada su za sve slojeve zajedno. U kasnijim talasima dolaze i protivnici <b>u punoj opremi</b>: čelični oklop s plavim svjetlom je još jedan sloj, a nagrada je dvostruka.</p>';
    const talasi = `<details class="cc-pk-kartica cc-pk-talasi" data-talasi><summary>Ko dolazi u kojem talasu${vise ? `: ${nazivCetvrti(this.cetvrt)}` : ''}${dokle > 1 ? ` (1–${dokle})` : ''}</summary><ol></ol></details>`;
    const jos = svi.length - redom.length;
    const skriveni = jos ? `<p class="cc-pk-jos"><b>?</b>${jos === 1 ? 'U kasnijim talasima se krije još jedan protivnik. Pojaviće se ovdje kad dođeš do njega.' : `U kasnijim talasima se krije još ${jos} protivnika. Pojaviće se ovdje kad dođeš do njih.`}</p>` : '';
    return filter + uvod + this.slojevi(poznati) + this.dodaci() + talasi + redom.map((v) => {
      const p = PROTIVNICI[v], u = ukupno(v);
      const stat = [
        ['Zdravlje', broj(u.hp)], ['Slojeva', String(u.slojeva)], ['Brzina', brzinaRijecima(p.brzina)], ['Nagrada', km(u.km)],
        ['Fildžani', p.zivoti === 'sve' ? 'svi' : String(p.zivoti)], ['Dolazi od', v === 'dzip' ? 'iz kolone' : `${prvi[v]}. talasa`],
      ];
      const os = osobine(v);
      return `
        <section class="cc-pk-kartica${p.boss ? ' cc-pk-boss' : ''}">
          <header>${this.slika(kljucP(v), 'cc-pk-velika')}<div><h3>${p.naziv}</h3><p>${OPIS_PROTIVNIKA[v]}</p></div></header>
          <dl class="cc-pk-stat">${stat.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
          ${u.slojeva > 1 ? `<p class="cc-lanac"><small>Kad padne, izađe:</small>${this.niz(v)}</p>` : ''}
          ${os.length ? `<ul class="cc-pk-osobine">${os.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
          <p class="cc-pk-savjet"><b>Savjet:</b> ${SAVJET_PROTIVNIKA[v]}</p>
        </section>`;
    }).join('') + skriveni;
  }

  /** Sličice onih koji izađu iz protivnika. */
  private niz(v: VrstaProtivnika): string { return nizSlojeva(v, {}, (x, opis) => this.slika(kljucP(x), '', opis)); }

  /** Glavni lanac od najjačeg kojeg je igrač sreo. */
  private slojevi(poznati: ReadonlySet<VrstaProtivnika> = new Set()): string {
    const od = (['specijalci', 'dezurni'] as const).find((v) => poznati.has(v)) ?? 'saobracajac';
    return `
      <section class="cc-pk-kartica cc-pk-slojevi"><h3>Slojevi</h3><p>Svaki jači protivnik krije slabijeg. Kad ga oboriš, kapa odleti, a na istom mjestu izađe sljedeći, sve do Parking kontrolora.</p>
        <p class="cc-lanac"><span>${this.slika(kljucP(od), '', PROTIVNICI[od].naziv)}</span>${this.niz(od)}</p>
        <p>Šteta koja preostane pređe na sljedećeg, pa jak pogodak skine i više slojeva odjednom. Slabiji razbije manje fildžana, pa se isplati skinuti i samo dio slojeva.</p></section>`;
  }

  /** „U civilu“ i „S termosicom“, kad ih je igrač sreo. */
  private dodaci(): string {
    const poznati = sreoDodatke(this.napredak), d = (['civil', 'termosica'] as const).filter((k) => poznati.has(k));
    if (!d.length) return '';
    const opis: Record<(typeof d)[number], string> = {
      civil: `Nosi sunčane naočale i proziran je. ${DODATAK.civil.opis}`,
      termosica: `Nosi termosicu i svake sekunde vrati ${broj(OBNOVA_TERMOSICE * 100)} % svog zdravlja. Vatra i papuča to prekidaju na 3 s.`,
    };
    return `
      <section class="cc-pk-kartica cc-pk-dodaci"><h3>Dodaci</h3><p>U Starom gradu svaki protivnik može imati i dodatak. Znak vidiš u najavi talasa i na protivniku.</p>
        ${d.map((k) => `<div><i class="cc-novi-znak">${DODATAK[k].ikona}</i><p><b>${DODATAK[k].naziv.replace(/^./, (x) => x.toUpperCase())}</b>${opis[k]}</p></div>`).join('')}
      </section>`;
  }

  /** Sastav svih viđenih talasa izabrane četvrti, od posljednjeg ka prvom. */
  private talasi(): string {
    const redovi: string[] = [];
    for (let t = vidjenTalas(this.napredak, this.cetvrt, POPIS); t >= 1; t--) {
      const dijelovi = sastavTalasa(this.cetvrt, t).map((d) => {
        const ime = saDodacima(PROTIVNICI[d.vrsta].naziv, d);
        return `<span class="${d.boss ? 'cc-n-boss' : d.oprema ? 'cc-n-oprema' : ''}" title="${ime}">${this.slika(kljucP(d.vrsta), '', ime)}${znakDodataka(d)}<b>${d.broj}</b></span>`;
      });
      const tema = talas(this.cetvrt, t).naziv;
      redovi.push(`<li><b>${t}.</b><div>${tema ? `<p><b>${tema}</b>: ${OPIS_TEME[tema]}</p>` : ''}${dijelovi.join('')}</div></li>`);
    }
    return redovi.join('');
  }

  private pravila(): string {
    const dio = (naslov: string, tekst: string) => `<section class="cc-pk-kartica cc-pk-pravilo"><h3>${naslov}</h3>${tekst}</section>`;
    return [
      dio('Cilj', '<p>Policija ide putem kroz čaršiju. Postavi majstore uz put i ne daj nikome da prođe. Svaki protivnik koji prođe razbije nekoliko fildžana (životi). Kad se razbiju svi, partija je gotova.</p>'),
      dio('Tornjevi', '<p>Izaberi toranj u traci dole pa dodirni mjesto na mapi, ili ga prevuci na mapu. Zelena polja pokazuju gdje može stati. Dodirni postavljeni toranj da biraš koga gađa (Prvi, Zadnji, Najjači, Najbliži), da ga nadogradiš ili prodaš.</p>'),
      this.slojevi(sreo(this.napredak)),
      dio('Talasi', '<p>„Pusti ih!“ pokreće sljedeći talas. Između talasa gradiš i nadograđuješ na miru, a možeš i dok talas traje. Iznad tornjeva piše ko dolazi u sljedećem talasu; plava ivica znači punu opremu, a dodir na sličicu pokaže ko sve izađe iz protivnika. Neki talasi u Starom gradu imaju temu i ime, npr. „Smjena“.</p><p>×2 i ×3 ubrzavaju igru. Dugme s kružnom strelicom pušta talase samo, a stane pred bossom i kad neko prođe. Talasi su sve jači, a poslije posljednjeg slijedi slobodna igra bez kraja.</p>'),
      dio('Zum', '<p>Raširi dva prsta (ili okreni točkić miša) da približiš mapu, a jednim prstom je povuci. Dugmad + i − su dolje lijevo na mapi. Na tastaturi: +, −, strelice i 0 za cijelu mapu.</p>'),
      dio('Trake zdravlja', '<p>Traka iznad protivnika pokazuje koliko je zdravlja ostalo sloju koji je na putu, a bijeli dio koliko je skinuo posljednji pogodak. Obični protivnici je dobiju kad ih pogodiš, jaki je imaju uvijek. Plava ivica (i čelični oklop na protivniku) znači punu opremu, a zlatna bossa.</p>'),
      dio('KM (novac)', '<p>KM dobiješ za svakog oborenog protivnika, kao bonus na kraju talasa (50 KM + broj talasa) i od Suvenirnica. Kad kasu imaju bar dvije Suvenirnice, zlatno dugme lijevo na mapi pokupi KM iz svih.</p>'),
      dio('Nadogradnje', '<p>Svaki toranj ima dvije grane po 4 koraka. Obje grane mogu do 2, a 3. i 4. korak samo jedna grana (4/2 ili 2/4). Svaka nadogradnja se vidi i na tornju.</p>'),
      dio('Sposobnosti (dugmad)', '<p>Neki 4. koraci daju dugme gore desno na mapi. Dugme svijetli kad je spremno. Puni se samo dok traje talas, a radi dok ima protivnika. Pazarni dan se puni 5 talasa i radi bilo kad. Ako ih je više od šest, ostale otvara dugme +. Na tastaturi su tipke 1–9.</p>'),
      dio('Vrste štete', '<p>Tornjevi udaraju bačenim stvarima, vatrom, vodom ili zvukom. Neki protivnici su otporni na jednu vrstu, npr. Specijalci ne primaju udarce, pa miješaj tornjeve. Harmonikašev zvuk pogodi sve u krugu odjednom.</p>'),
      dio('Težine', `<dl class="cc-pk-stat">${TEZINE.map((t) => {
        const p = TEZINE_PODACI[t], c = Math.round((p.cijene - 1) * 100);
        return `<div><dt>${NAZIV_TEZINE[t]}</dt><dd>${p.talasa} talasa · ${p.zivoti} fildžana${c ? ` · cijene ${c > 0 ? '+' : ''}${c} %` : ''}</dd></div>`;
      }).join('')}</dl>`),
      dio('Medalje i otključavanje', `<p>Za pobjedu dobiješ medalju mape za tu težinu: bronzanu za Lako, srebrnu za Srednje i zlatnu za Teško. ${CETVRTI.length > 1 ? `U četvrti ${CETVRTI[0].naziv} pobjeda na mapi (bilo koja težina) otvara sljedeću mapu, a svaka nova četvrt se otvori kad u prethodnoj pobijediš na ${ZA_NOVU_CETVRT} mape.` : 'Pobjeda na mapi (bilo koja težina) otvara sljedeću mapu.'}</p><p>Od početka su tu ${nabroj(POCETNI_TORNJEVI.map((v) => TORNJEVI[v].naziv))}. Ostale otključava prva pobjeda na mapi:</p><dl class="cc-pk-stat">${POPIS.filter((m) => trebaZaToranjNaMapi(m.id)).map((m) => `<div><dt>${m.naziv}</dt><dd>${TORNJEVI[trebaZaToranjNaMapi(m.id)!].naziv}</dd></div>`).join('')}</dl><p>Otključan toranj ima odmah sve nadogradnje.</p>`),
      dio('Posebna pravila mapa', PRAVILA.map((p) => `<p><b>${PRAVILA_MAPA[p].naziv}</b> (${POPIS.filter((m) => m.pravila.includes(p)).map((m) => m.naziv).join(', ')}): ${PRAVILA_MAPA[p].opis}</p>`).join('')),
      dio('Ako izgubiš ili izađeš', '<p>Igra se sama sačuva na početku svakog talasa. Ako izađeš, u meniju te čeka „Nastavi“. Poslije poraza jednom u partiji možeš nastaviti od posljednjeg talasa.</p>'),
    ].join('');
  }

  /** Sličice svih modela, nekoliko po koraku, da stranica ostane živa. */
  private crtajSlike(): void {
    const posao: [string, () => THREE.Object3D][] = [];
    for (const v of VRSTE_TORNJEVA) for (const [a, b] of [[0, 0], [4, 0], [0, 4]]) {
      posao.push([kljucT(v, a, b), () => toranjKaoGrupa(v, [a, b], 1, true)]);
    }
    for (const v of VRSTE_PROTIVNIKA) posao.push([kljucP(v), () => modelProtivnika(v)]);
    const ostalo = posao.filter(([k]) => !SLIKE.has(k));
    if (!ostalo.length) return;
    let r: Slikar;
    try { r = new Slikar(200, 175); } catch { return; }
    const korak = () => {
      if (this.ugasen) { r.dispose(); return; }
      const kraj = performance.now() + 24;
      while (ostalo.length && performance.now() < kraj) {
        const [k, napravi] = ostalo.shift()!;
        const u = r.slikaj(napravi());
        SLIKE.set(k, u);
        this.el.querySelectorAll<HTMLImageElement>(`img[data-slika="${k}"]`).forEach((i) => { i.src = u; });
      }
      if (ostalo.length) setTimeout(korak, 0);
      else r.dispose();
    };
    setTimeout(korak, 30);
  }

  destroy(): void {
    this.ugasen = true;
    this.el.remove();
  }
}
