/** Početak: klikeri u krugu na asfaltu i ispod šta se može igrati. */
import { BROJ_NIVOA, NAJVISE_ZVJEZDICA, pobjedaTekst, ukupnoZvjezdica, type Napredak } from '../logic/napredak';
import type { Tezina } from '../logic/protivnik';
import type { Postavke } from '../sacuvano';
import { uKesi, VRSTE } from '../vrste';
import { kotrljaj, okret, type Crtani } from './crtac';
import { broj, mirno } from './izgled';
import { tloPrazno } from './nacrtaj';
import type { Mjere, Platno, Prizor } from './Platno';

export type Izbor = 'nastavi' | 'nova' | 'izazovi' | 'dva' | 'kesa';

const TEZINE: readonly (readonly [Tezina, string])[] = [['lako', 'Lako'], ['srednje', 'Srednje'], ['tesko', 'Teško']];
/** Mjesto (u poluprečnicima kruga), veličina i odakle se dokotrlja. */
const RASPORED = [[-0.42, -0.4, 0.27], [0.34, -0.5, 0.2], [0.5, 0.12, 0.24], [-0.56, 0.3, 0.19], [-0.02, 0.18, 0.36]] as const;
const DOLAZAK_S = 0.8;

export class Meni implements Prizor {
  readonly el = document.createElement('div');
  readonly naEkranu = true;
  private likovi: Crtani[] = [];
  private vrste: number[] = [];
  private proslo = mirno() ? DOLAZAK_S : 0;

  constructor(private readonly platno: Platno, private readonly izaberi: (sta: Izbor) => void, private readonly tezina: (t: Tezina) => void) {
    this.el.className = 'kl-ekran kl-meni';
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (b?.dataset.tezina) this.tezina(b.dataset.tezina as Tezina);
      else if (b?.dataset.sta) this.izaberi(b.dataset.sta as Izbor);
    });
  }

  /** `rezultat` je rezultat započete partije, ako je ima. */
  prikazi(p: Postavke, n: Napredak, rezultat: readonly [number, number] | null) {
    const zv = ukupnoZvjezdica(n), kesa = uKesi(n.pobjede, zv).length, rijeseno = Object.keys(n.nivoi).length;
    const fokus = (document.activeElement as HTMLElement | null)?.dataset?.tezina;
    this.el.innerHTML = `<div class="kl-lista">
<button class="kl-glavno" data-sta="${rezultat ? 'nastavi' : 'nova'}">${rezultat ? `Nastavi partiju <small>${rezultat[0]} : ${rezultat[1]}</small>` : 'Igraj protiv komšije'}</button>
<div class="kl-tezine" role="group" aria-label="Težina">${TEZINE.map(([t, ime]) => `<button data-tezina="${t}" aria-pressed="${t === p.tezina}">${ime}</button>`).join('')}</div>
<p class="kl-serija">${p.serija.pobjeda ? `Niz: ${pobjedaTekst(p.serija.pobjeda)}, ${broj(p.serija.bodovi)} bodova` : ''}</p>
<button class="kl-red" data-sta="izazovi"><b>Izazovi</b><span>${rijeseno === BROJ_NIVOA ? `${zv} od ${NAJVISE_ZVJEZDICA} zvjezdica` : `${rijeseno} od ${BROJ_NIVOA}`}</span></button>
<button class="kl-red" data-sta="dva"><b>Dva igrača</b><span>na istom telefonu</span></button>
<button class="kl-red" data-sta="kesa"><b>Kesa</b><span>${kesa} od ${VRSTE.length} klikera</span></button></div>`;
    if (fokus) this.el.querySelector<HTMLElement>(`[data-tezina="${fokus}"]`)?.focus();
    const imam = uKesi(n.pobjede, zv);
    // u sredini je onaj kojim se gađa, oko njega zadnji osvojeni
    this.vrste = [...imam.filter((v) => v !== p.izabran).slice(-4), p.izabran];
    this.likovi = this.vrste.map((v, i) => ({ x: 0, y: 0, r: 1, vrsta: VRSTE[v] ?? VRSTE[0]!, o: okret(i * 1.9 + 0.4, i * 2.3 + 0.9, i * 0.9) }));
    this.platno.prikazi(this);
  }

  /** Krug zauzme ono što iznad spiska ostane slobodno. */
  private krug(m: Mjere): [number, number, number] {
    const gore = (this.el.firstElementChild as HTMLElement | null)?.offsetTop ?? m.h * 0.45, r = Math.min(gore * 0.44, m.w * 0.42, 210);
    return [m.w / 2, gore * 0.52, Math.max(40, r)];
  }

  tlo(g: CanvasRenderingContext2D, m: Mjere) { tloPrazno(g, m, [this.krug(m)]); }

  kadar(dt: number): boolean {
    this.proslo = Math.min(DOLAZAK_S, this.proslo + dt);
    return this.proslo < DOLAZAK_S;
  }

  klikeri(m: Mjere) {
    const [x, y, r] = this.krug(m), jos = (1 - this.proslo / DOLAZAK_S) ** 3;
    this.likovi.forEach((l, i) => {
      const [dx, dy, dr] = RASPORED[RASPORED.length - this.likovi.length + i]!, strana = i % 2 ? 1 : -1;
      const X = x + dx * r + strana * jos * m.w * 0.9, Y = y + dy * r + jos * 60;
      l.r = dr * r;
      if (l.x) kotrljaj(l, X - l.x, Y - l.y);
      l.x = X; l.y = Y;
    });
    return this.likovi;
  }

  unisti() { this.el.remove(); }
}
