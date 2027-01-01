/**
 * Ljuska igre: karta Sarajeva s mapama (medalje, katanci), izbor težine, „Nastavi“ za
 * nedovršenu partiju, pa ekran partije. Napredak i partije se čuvaju na uređaju (`cuvanje.ts`),
 * a napredak i na nalogu (`net/nalog.ts`): pri otvaranju, poslije pobjede, pri povratku u meni i
 * kad se vrati internet.
 * Učitava se tek kad se igra otvori (u njoj je three.js), vidi `index.ts`.
 */
import '../cuvari-carsije.css';
import { supabase } from '../../../lib/supabase';
import type { GameContext } from '../../types';
import { TEZINE_PODACI, TORNJEVI } from '../data/tornjevi';
import { zadaciMape } from '../data/zadaci';
import {
  type Napredak, OTKLJUCAVA, bodovi, brava, dostupniTornjevi, imaPecat, mapaOtkljucana, medaljeCetvrti, pecatiCetvrti, pobijedjena, spojiNapredak,
  upisiPecat, upisiPobjedu, upisiTalas, zadaciOtkljucani,
} from '../logic/napredak';
import { TEZINE, type Tezina } from '../logic/types';
import { type Zadatak, brojTalasaZadatka } from '../logic/zadaci';
import { POPIS, opisMape, ucitajMapu } from '../maps';
import { CETVRTI, type Cetvrt, nazivCetvrti } from '../maps/cetvrti';
import type { Mapa, OpisMape } from '../maps/types';
import { uskladiNapredak } from '../net/nalog';
import {
  citajGrafiku, citajNapredak, citajPartiju, citajTempo, pisiGrafiku, pisiNapredak, pisiPartiju, pisiTempo, type SacuvanaPartija,
} from './cuvanje';
import { pripremiTeksture } from './kit';
import { Partija } from './partija';
import { gotovaSlicica, slicicaMape } from './podloga';
import { Prirucnik } from './prirucnik';
import { IKONE, NAZIV_TEZINE, fildzanRijec, fmt, nabroj, opisPravila } from './tekst';
import { CcZvuk } from './zvuk';

/** Mjesta četvrti na stilizovanoj karti (viewBox 320 × 150); mape izabrane četvrti su u spisku ispod nje. */
const CETVRTI_NA_KARTI: Record<Cetvrt, [number, number]> = { carsija: [178, 72], 'stari-grad': [262, 60] };

const mapeCetvrti = (id: Cetvrt) => POPIS.filter((m) => m.cetvrt === id);

interface Tacka { id: Cetvrt; mjesto: [number, number]; naziv: string; otvorena: boolean; izabrana: boolean; trofeji: string }

/** Karta grada s četvrtima spojenim redom otključavanja. */
function karta(tacke: Tacka[]): string {
  return `
    <svg class="cc-grad" viewBox="0 0 320 150" role="group" aria-label="Karta grada">
      <path class="cc-grad-rijeka" d="M-5 128 C 60 120, 90 112, 140 112 S 230 104, 325 96"/>
      <text class="cc-grad-natpis" x="292" y="118">Miljacka</text>
      <polyline class="cc-grad-ruta" points="${tacke.map((t) => t.mjesto.join(',')).join(' ')}"/>
      ${tacke.map((t, i) => `
        <g class="cc-grad-tacka${t.otvorena ? '' : ' cc-zakljucana'}${t.izabrana ? ' cc-izabrana' : ''}" data-tacka="${t.id}" transform="translate(${t.mjesto.join(' ')})"
          role="button" tabindex="0" aria-pressed="${t.izabrana}" aria-label="${t.naziv}, trofeji ${t.trofeji}${t.otvorena ? '' : ', zaključano'}">
          <circle class="cc-grad-dodir" r="22"/><circle r="13"/>${t.otvorena ? `<text y="5">${i + 1}</text>` : `<g transform="translate(-7 -8) scale(0.7)">${IKONE.brava.replace(/<\/?svg[^>]*>/g, '')}</g>`}
          <text class="cc-grad-ime" y="-19">${t.naziv}</text><text class="cc-grad-ime" y="25">${t.trofeji}</text></g>`).join('')}
    </svg>`;
}

/** Tri medalje mape (Lako, Srednje, Teško); prazne su samo obris. */
const medalje = (n: Napredak, mapa: string) =>
  `<span class="cc-medalje" aria-label="Medalje: ${(n.medalje[mapa] ?? []).map((t) => NAZIV_TEZINE[t]).join(', ') || 'nijedna'}">${TEZINE.map((t) =>
    `<i class="cc-m-${t}${n.medalje[mapa]?.includes(t) ? ' cc-ima' : ''}"></i>`).join('')}</span>`;

/** Pečati mape, po jedan za svaki zadatak; prazni su samo obris. */
const pecati = (n: Napredak, mapa: string) => {
  const z = zadaciMape(mapa);
  return `<span class="cc-pecati" aria-label="Pečati: ${z.filter((x) => imaPecat(n, mapa, x.id)).length} od ${z.length}">${z.map((x) => `<i class="${imaPecat(n, mapa, x.id) ? 'cc-ima' : ''}"></i>`).join('')}</span>`;
};

export class CuvariApp {
  private readonly root: HTMLDivElement;
  private partija: Partija | null = null;
  private prirucnik: Prirucnik | null = null;
  private napredak: Napredak;
  private mapa: OpisMape;
  /** Četvrt čije su mape na ekranu; može biti i zaključana (tada se vidi šta je otvara). */
  private cetvrt: Cetvrt;
  private tezina: Tezina = 'lako';
  /** Meni je na ekranu (ne partija ni učitavanje), pa ga usklađivanje s nalogom smije osvježiti. */
  private uMeniju = false;
  private ugasena = false;
  private uskladjujem = false;
  private uskladiPonovo = false;
  /** Najveći bodovi javljeni launcheru (lični rekord); javlja se samo veći. */
  private javljeno: number;
  private pocetakPartije = 0;
  /** Posljednja partija je bila zadatak: meni se otvori kod zadataka. */
  private kodZadataka = false;
  private readonly zvuk: CcZvuk;

  constructor(container: HTMLElement, private readonly ctx: GameContext) {
    this.root = document.createElement('div');
    this.root.className = 'cc';
    container.append(this.root);
    this.napredak = citajNapredak(ctx.playerId);
    this.javljeno = ctx.bestScore ?? 0;
    this.zvuk = new CcZvuk(ctx.soundOn);
    this.root.addEventListener('pointerdown', () => this.zvuk.otkljucaj(), { capture: true });
    this.mapa = this.pocetna(POPIS);
    this.cetvrt = this.mapa.cetvrt;
    pripremiTeksture();
    this.meni();
    window.addEventListener('online', this.naMrezi);
    void this.uskladi();
  }

  private naMrezi = () => { void this.uskladi(); };

  /** Pošalji napredak na nalog i spoji ga s onim s drugih uređaja. Greška se samo zapiše. */
  private async uskladi(): Promise<void> {
    if (!this.ctx.playerId || !supabase || this.ugasena) return;
    if (this.uskladjujem) { this.uskladiPonovo = true; return; }
    this.uskladjujem = true;
    try {
      const server = await uskladiNapredak(supabase, this.napredak);
      if (this.ugasena) return;
      // spoji s trenutnim: tokom zahtjeva je možda pao još jedan talas
      const n = spojiNapredak(this.napredak, server);
      if (JSON.stringify(n) !== JSON.stringify(this.napredak)) {
        this.promijeni(n);
        // osvježi meni samo ako na njemu nije otvoren prozor ili Priručnik
        const prozor = this.root.querySelector<HTMLElement>('[data-prozor]');
        if (this.uMeniju && !this.prirucnik && (!prozor || prozor.hidden)) this.meni();
      }
      this.javi();
      // napredak je sad na nalogu: launcher provjeri značke (medalje, talas, Teško)
      this.ctx.onProgressSaved();
    } catch (e) {
      console.warn('Čuvari čaršije: napredak nije usklađen s nalogom', e);
    } finally {
      this.uskladjujem = false;
      if (this.uskladiPonovo && !this.ugasena) { this.uskladiPonovo = false; void this.uskladi(); }
    }
  }

  /** Lični rekord (trofeji × 1000 + najveći talas): javi launcheru samo kad je veći. */
  private javi(): void {
    const b = bodovi(this.napredak);
    if (!this.ctx.playerId || b <= this.javljeno) return;
    this.javljeno = b;
    this.ctx.onGameOver({ score: b, durationMs: this.pocetakPartije ? Math.round(performance.now() - this.pocetakPartije) : 0 });
  }

  /** Mapa koja se sama izabere: s nedovršenom partijom, pa prva još nepobijeđena, pa posljednja otvorena. */
  private pocetna(mape: readonly OpisMape[]): OpisMape {
    const n = this.napredak, otvorene = mape.filter((m) => mapaOtkljucana(n, m.id));
    return [...otvorene].reverse().find((m) => citajPartiju(this.ctx.playerId, m.id)) ?? otvorene.find((m) => !pobijedjena(n, m.id)) ?? otvorene.at(-1) ?? POPIS[0];
  }

  private meni(): void {
    if (this.partija) {
      // kraj partije (ili izlazak iz nje): javi rekord i pošalji napredak
      this.javi();
      void this.uskladi();
    }
    this.partija?.destroy();
    this.partija = null;
    this.pocetakPartije = 0;
    this.uMeniju = true;
    const n = this.napredak, mape = mapeCetvrti(this.cetvrt);
    if (!mapaOtkljucana(n, this.mapa.id)) this.mapa = this.pocetna(mape);
    const otvorena = (c: Cetvrt) => mapeCetvrti(c).some((m) => mapaOtkljucana(n, m.id));
    const zbir = (c: Cetvrt) => { const m = medaljeCetvrti(n, c), p = pecatiCetvrti(n, c); return { medalje: `${m.ima}/${m.ukupno}`, pecati: `${p.ima}/${p.ukupno}`, trofeji: `${m.ima + p.ima}/${m.ukupno + p.ukupno}` }; };
    const ovdje = zbir(this.cetvrt);
    const tacke = CETVRTI.map((c): Tacka => ({ id: c.id, mjesto: CETVRTI_NA_KARTI[c.id], naziv: c.naziv, otvorena: otvorena(c.id), izabrana: c.id === this.cetvrt, trofeji: zbir(c.id).trofeji }));
    this.root.innerHTML = `
      <div class="cc-meni">
        <h1>Čuvari čaršije</h1>
        <p class="cc-uvod">Policija je krenula na čaršiju. Postavi majstore uz put i ne daj nikome da prođe.</p>
        ${karta(tacke)}
        <h2>${nazivCetvrti(this.cetvrt)}<small>${ovdje.medalje} medalja · ${ovdje.pecati} pečata</small></h2>
        <div class="cc-mape">${mape.map((m) => this.karticaMape(m)).join('')}</div>
        ${otvorena(this.cetvrt) ? this.izborPartije() + this.izborZadatka() : ''}
        <button class="cc-sporedno" data-prirucnik>Priručnik: majstori, policija i pravila</button>
        <button class="cc-sporedno cc-grafika" data-grafika>${this.natpisGrafike()}</button>
        <p class="cc-izvor">Ulice i zgrade: © OpenStreetMap contributors (ODbL)</p>
      </div>
      <div class="cc-prozor" data-prozor hidden></div>`;
    const izaberiMapu = (id: string) => { if (mapaOtkljucana(n, id)) { this.mapa = opisMape(id)!; this.ponovo(); } };
    const izaberiCetvrt = (id: Cetvrt) => {
      if (id === this.cetvrt) return;
      this.cetvrt = id;
      if (otvorena(id)) this.mapa = this.pocetna(mapeCetvrti(id));
      this.ponovo();
    };
    this.root.querySelectorAll<HTMLButtonElement>('[data-mapa]').forEach((b) => b.addEventListener('click', () => izaberiMapu(b.dataset.mapa!)));
    this.root.querySelectorAll<SVGGElement>('[data-tacka]').forEach((g) => {
      const bira = () => izaberiCetvrt(g.dataset.tacka as Cetvrt);
      g.addEventListener('click', bira);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bira(); } });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-tezina]').forEach((b) => b.addEventListener('click', () => {
      this.tezina = b.dataset.tezina as Tezina;
      this.root.querySelectorAll('[data-tezina]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    const sac = this.sacuvana();
    this.root.querySelector('[data-nastavi]')?.addEventListener('click', () => void this.igraj(sac));
    this.root.querySelector('[data-igraj]')?.addEventListener('click', () => { if (sac) this.potvrdiNovu(sac); else void this.igraj(null); });
    const grafika = this.root.querySelector<HTMLButtonElement>('[data-grafika]')!;
    grafika.addEventListener('click', () => {
      pisiGrafiku(citajGrafiku() === 'niska' ? 'visoka' : 'niska');
      grafika.innerHTML = this.natpisGrafike();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-zadatak]').forEach((b) => b.addEventListener('click', () => this.pitajZadatak(zadaciMape(this.mapa.id).find((z) => z.id === b.dataset.zadatak)!)));
    if (this.kodZadataka) { this.kodZadataka = false; this.root.querySelector('.cc-zadaci')?.scrollIntoView({ block: 'center' }); }
    void this.slicice();
    this.root.querySelector('[data-prirucnik]')!.addEventListener('click', () => {
      this.prirucnik = new Prirucnik(this.root, {
        tezina: this.tezina, cetvrt: this.cetvrt, dostupni: dostupniTornjevi(n),
        zatvori: () => { this.prirucnik?.destroy(); this.prirucnik = null; },
      });
    });
  }

  /** Nacrtaj meni iznova poslije izbora, bez skoka: isti pomak stranice i isti element pod tastaturom. */
  private ponovo(): void {
    const pomak = this.root.querySelector('.cc-meni')?.scrollTop ?? 0;
    const a = document.activeElement as HTMLElement | null, d = a && this.root.contains(a) ? a.dataset : {};
    this.meni();
    this.root.querySelector('.cc-meni')!.scrollTop = pomak;
    const nov = d.mapa ? `[data-mapa="${d.mapa}"]` : d.tacka ? `[data-tacka="${d.tacka}"]` : '';
    if (nov) this.root.querySelector<HTMLElement>(nov)?.focus({ preventScroll: true });
  }

  private sacuvana(): SacuvanaPartija | null { return citajPartiju(this.ctx.playerId, this.mapa.id); }

  private karticaMape(m: OpisMape): string {
    const n = this.napredak, b = brava(n, m.id), toranj = OTKLJUCAVA[m.id], sac = b ? null : citajPartiju(this.ctx.playerId, m.id), slika = gotovaSlicica(m.id);
    const opis = !b
      ? `${sac ? `<strong>Započeto: talas ${sac.snimak.talas + 1}</strong> · ` : ''}${opisPravila(m.pravila)}${toranj && !dostupniTornjevi(n).includes(toranj) ? ` · pobjeda otključava: ${TORNJEVI[toranj].naziv}` : ''}`
      : 'mapa' in b ? `Zaključano: prvo pobijedi na mapi ${opisMape(b.mapa)!.naziv} (bilo koja težina)`
        : `Zaključano: pobijedi na ${b.treba} mape u četvrti ${nazivCetvrti(b.cetvrt)} (imaš ${b.ima})`;
    return `<button class="cc-izbor cc-mapa-izbor" data-mapa="${m.id}" aria-pressed="${m.id === this.mapa.id}" ${b ? 'disabled' : ''}>
      <img data-slicica="${m.id}" ${slika ? `src="${slika}"` : ''} alt="" width="104" height="65"><span class="cc-mapa-tekst"><span class="cc-mapa-red"><b>${b ? IKONE.brava : ''}${m.naziv}</b><span class="cc-trofeji">${medalje(n, m.id)}${pecati(n, m.id)}</span></span><small>${opis}</small></span></button>`;
  }

  /** Težina i dugmad za početak ili nastavak na izabranoj mapi. */
  private izborPartije(): string {
    const sac = this.sacuvana();
    return `
        <h2>Težina</h2>
        <div class="cc-tezine">${TEZINE.map((t) => `<button class="cc-izbor" data-tezina="${t}" aria-pressed="${t === this.tezina}"><b>${NAZIV_TEZINE[t]}</b><small>${TEZINE_PODACI[t].talasa} talasa · ${TEZINE_PODACI[t].zivoti} fildžana</small></button>`).join('')}</div>
        ${sac ? `<button class="cc-igraj" data-nastavi>Nastavi<small>${NAZIV_TEZINE[sac.snimak.tezina]} · prije talasa ${sac.snimak.talas + 1}${sac.poraz ? ' (poslije poraza)' : ''}</small></button>` : ''}
        <button class="${sac ? 'cc-sporedno' : 'cc-igraj'}" data-igraj>${sac ? 'Nova partija' : 'Igraj'}</button>`;
  }

  /** Zadaci izabrane mape; prije prve pobjede samo red koji kaže kako se otvore. */
  private izborZadatka(): string {
    const zadaci = zadaciMape(this.mapa.id), n = this.napredak, id = this.mapa.id;
    if (!zadaci.length) return '';
    if (!zadaciOtkljucani(n, id)) return `<p class="cc-zadaci-brava">${IKONE.brava}<span><b>${zadaci.length} zadatka</b> se otvore poslije prve pobjede na ovoj mapi.</span></p>`;
    return `
        <h2>Zadaci<small>${zadaci.filter((z) => imaPecat(n, id, z.id)).length}/${zadaci.length} pečata</small></h2>
        <div class="cc-zadaci">${zadaci.map((z) => `<button class="cc-izbor cc-zadatak${imaPecat(n, id, z.id) ? ' cc-ima' : ''}" data-zadatak="${z.id}"><i class="cc-pecat" aria-hidden="true">${IKONE.pecat}</i><span><b>${z.naziv}</b><small>${z.opis}</small></span></button>`).join('')}</div>`;
  }

  /** Prije početka zadatka: šta se dobije i šta se traži. */
  private pitajZadatak(z: Zadatak): void {
    const p = this.root.querySelector<HTMLElement>('[data-prozor]')!, imam = dostupniTornjevi(this.napredak);
    const posudjeni = z.tornjevi.filter((v) => !imam.includes(v)).map((v) => TORNJEVI[v].naziv);
    const samo = z.tornjevi.length < 5 ? `Majstori: ${nabroj(z.tornjevi.map((v) => TORNJEVI[v].naziv))}.` : '';
    p.innerHTML = `<div class="cc-karta" role="dialog" aria-modal="true" aria-label="${z.naziv}"><h3>${z.naziv}</h3><p>${z.opis}</p>
      <ul class="cc-zadatak-brojke"><li><b>${brojTalasaZadatka(z)}</b>talasa</li><li><b>${fmt(z.novac)}</b>KM</li><li><b>${z.zivoti}</b>${fildzanRijec(z.zivoti).split(' ')[1]}</li></ul>
      ${samo ? `<p class="cc-opis">${samo}</p>` : ''}${posudjeni.length ? `<p class="cc-opis">Za ovaj zadatak dobiješ i: <b>${nabroj(posudjeni)}</b>.</p>` : ''}
      ${imaPecat(this.napredak, z.mapa, z.id) ? '<p class="cc-novo">Ovaj pečat već imaš.</p>' : ''}
      <div class="cc-dugmad"><button class="cc-glavno" data-a="kreni">Kreni</button><button data-a="ne">Nazad</button></div></div>`;
    p.hidden = false;
    p.querySelector('[data-a="kreni"]')!.addEventListener('click', () => void this.igraj(null, z));
    p.querySelector('[data-a="ne"]')!.addEventListener('click', () => { p.hidden = true; this.root.querySelector<HTMLElement>(`[data-zadatak="${z.id}"]`)?.focus({ preventScroll: true }); });
    p.querySelector<HTMLButtonElement>('[data-a="kreni"]')!.focus();
  }

  /** Natpis dugmeta za kvalitet; bez izbora igra počne s visokom (i sama je spusti ako je sporo). */
  private natpisGrafike(): string {
    const nisko = citajGrafiku() === 'niska';
    return `Grafika: ${nisko ? 'Niska' : 'Visoka'}<small>${nisko ? 'jednostavne sjenke i manje efekata, za slabije telefone' : 'prave sjenke i svi efekti'}</small>`;
  }

  /** Nova partija preko nedovršene: pitaj prije nego što se ona izbriše. */
  private potvrdiNovu(sac: SacuvanaPartija): void {
    const p = this.root.querySelector<HTMLElement>('[data-prozor]')!;
    p.innerHTML = `<div class="cc-karta" role="dialog" aria-modal="true"><h3>Nova partija?</h3>
      <p>Započeta partija na mapi ${this.mapa.naziv} (${NAZIV_TEZINE[sac.snimak.tezina]}, talas ${sac.snimak.talas + 1}) će se izbrisati.</p>
      <div class="cc-dugmad"><button class="cc-glavno" data-a="nova">Počni novu (${NAZIV_TEZINE[this.tezina]})</button><button data-a="ne">Odustani</button></div></div>`;
    p.hidden = false;
    p.querySelector('[data-a="nova"]')!.addEventListener('click', () => { pisiPartiju(this.ctx.playerId, this.mapa.id, null); void this.igraj(null); });
    p.querySelector('[data-a="ne"]')!.addEventListener('click', () => { p.hidden = true; });
    p.querySelector<HTMLButtonElement>('[data-a="ne"]')!.focus();
  }

  /** Učitaj mape s menija i nacrtaj im sličice; usput su spremne za igru (i bez interneta). */
  private async slicice(): Promise<void> {
    const cekaju = [...this.root.querySelectorAll<HTMLImageElement>('[data-slicica]:not([src])')].map((i) => i.dataset.slicica!);
    await Promise.all(cekaju.map(async (id) => {
      try {
        const url = slicicaMape(await ucitajMapu(id));
        // meni je za to vrijeme možda ponovo nacrtan
        this.root.querySelectorAll<HTMLImageElement>(`[data-slicica="${id}"]`).forEach((i) => { i.src = url; });
      } catch (e) {
        console.warn(`Čuvari čaršije: mapa ${id} se nije učitala`, e);
      }
    }));
  }

  /** Poruka umjesto partije, s povratkom u meni. */
  private nijeUspjelo(tekst: string): void {
    this.root.innerHTML = `<div class="cc-meni"><p class="cc-uvod">${tekst}</p><button class="cc-igraj" data-nazad>Nazad</button></div>`;
    this.root.querySelector('[data-nazad]')!.addEventListener('click', () => this.meni());
  }

  private async igraj(sac: SacuvanaPartija | null, zadatak?: Zadatak): Promise<void> {
    this.uMeniju = false;
    this.kodZadataka = !!zadatak;
    this.root.innerHTML = '<p class="cc-ucitavam">Gradim čaršiju…</p>';
    let mapa: Mapa;
    try {
      // i kad je mapa već tu, poruka se mora nacrtati prije teškog posla
      [mapa] = await Promise.all([ucitajMapu(this.mapa.id), new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)))]);
    } catch (e) {
      console.error(e);
      if (!this.ugasena) this.nijeUspjelo('Mapa se nije učitala. Provjeri internet i pokušaj ponovo.');
      return;
    }
    if (this.ugasena) return;
    const id = this.ctx.playerId;
    this.pocetakPartije = performance.now();
    this.root.textContent = '';
    try {
      this.partija = new Partija(this.root, {
        mapa, tezina: zadatak ? 'srednje' : sac?.snimak.tezina ?? this.tezina, dostupni: dostupniTornjevi(this.napredak), sacuvana: sac, zadatak,
        // zadatak ne dira sačuvanu partiju ove mape ni najveći talas
        sacuvaj: (p) => { if (!zadatak) pisiPartiju(id, mapa.id, p); },
        talas: (t) => { if (!zadatak) this.promijeni(upisiTalas(this.napredak, mapa.id, t)); },
        pecat: () => {
          const r = upisiPecat(this.napredak, mapa.id, zadatak!.id);
          this.promijeni(r.napredak);
          this.javi();
          void this.uskladi();
          return r.nov;
        },
        pobjeda: (tz) => {
          const r = upisiPobjedu(this.napredak, mapa.id, tz);
          this.promijeni(r.napredak);
          this.javi();
          void this.uskladi();
          return r.novo;
        },
        uMeni: () => this.meni(),
        izadji: () => { this.javi(); this.ctx.onExit(); },
        zvuk: this.zvuk,
        grafika: citajGrafiku(),
        sacuvajGrafiku: pisiGrafiku,
        tempo: citajTempo(),
        sacuvajTempo: pisiTempo,
      });
    } catch (e) {
      console.error(e);
      this.nijeUspjelo('3D prikaz se nije mogao pokrenuti na ovom uređaju.');
    }
  }

  private promijeni(n: Napredak): void {
    if (n === this.napredak) return;
    this.napredak = n;
    pisiNapredak(this.ctx.playerId, n);
  }

  destroy(): void {
    // rekord iz prekinute partije se javi pri sljedećem otvaranju (napredak je na uređaju)
    this.ugasena = true;
    window.removeEventListener('online', this.naMrezi);
    this.zvuk.destroy();
    this.prirucnik?.destroy();
    this.partija?.destroy();
    this.root.remove();
  }
}
