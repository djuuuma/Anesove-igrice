import { NARODI, SALTERI, type Izracun, type NarodId, type SalterId, type Signal, type Stanje, type UlazOkvira } from '../ugovor';
import { KLJUC, NARODI_TEKST, SALTERI_TEKST } from '../tekst';
import { cijena } from './brojevi';
import { cujno } from './cujno';
import { atribut, html, klasa, nadji, pisi, pokreni, vidljivo } from './dom';
import { trzni } from './dugme';

/** Svi ključevi su isti: posao šefa je u sva četiri slučaja potpis. */
export const KLJUCIC = '<svg class="sa-kljucic" viewBox="0 0 40 86" aria-hidden="true"><g fill="none" stroke="url(#sa-gm)" stroke-width="6"><ellipse cx="20" cy="15" rx="12" ry="11"/></g><path d="M16.500 25h7v53a3.500 3.500 0 0 1-7 0z" fill="url(#sa-gm)"/><path d="M14 27h12v5H14z" fill="url(#sa-gm)"/><path d="M23 60h11v6h-4v4h4v6H23z" fill="url(#sa-gm)"/><path d="M18.200 34v42" stroke="#fff3cf" stroke-width="1.300" stroke-opacity=".8" stroke-linecap="round"/><path d="M11 9c3-5 12-6 16-2" fill="none" stroke="#fff3cf" stroke-width="1.600" stroke-linecap="round"/></svg>';
const STOLICA = '<svg class="sa-stolicica" viewBox="0 0 40 52" aria-hidden="true"><path d="M9 3h22l2 24H7z" fill="url(#sa-go)"/><path d="M12 7h16l1 16H11z" fill="url(#sa-gzt)"/><path d="M5 27h30v6H5z" fill="url(#sa-go)"/><path d="M8 33v17M32 33v17" stroke="url(#sa-go)" stroke-width="4"/><path d="M8 33v17M32 33v17" stroke="#4a2a14" stroke-width="3"/></svg>';

/** Svako otvaranje počinje od druge kuke: niko nije uvijek prvi. */
let otvaranja = Math.floor(Math.random() * NARODI.length);

/**
 * Nacionalni ključ (plan §3) kao ormarić na zidu: četiri kuke i četiri ključa. Dodir na praznu kuku
 * okači ključ prvog slobodnog šaltera, tj. upiše mu šefa iz te kvote. Za Ostale prvo treba stolica.
 */
export class Ormaric {
  readonly el: HTMLElement;
  private kuke: { narod: NarodId; el: HTMLElement; kljuc: HTMLElement; privjesak: HTMLElement }[];
  private polica: HTMLElement;
  private red: HTMLElement;
  private stanje: Stanje | null = null;

  constructor(private ulaz: UlazOkvira, zatvori: () => void) {
    const pomak = otvaranja++ % NARODI.length;
    const redom = NARODI.map((_, i) => NARODI[(i + pomak) % NARODI.length]!);
    this.el = html(`<div class="sa-ormaric"><div class="sa-ormaric-krov"><b>${KLJUC.naslov}</b></div><div class="sa-ormaric-unutra">
      <div class="sa-kuke">${redom.map((n) => `<button type="button" class="sa-kuka" data-n="${n}"><b>${NARODI_TEKST[n]}</b><i></i><span class="sa-okacen">${KLJUCIC}<small></small></span>${n === 'ostali' ? `<span class="sa-bez-stolice">${STOLICA}</span>` : ''}</button>`).join('')}</div>
      <div class="sa-polica">${KLJUCIC.repeat(NARODI.length)}</div></div><p class="sa-ormaric-red"></p><span class="sa-vratanca"><i></i></span><button type="button" class="sa-tipka">${KLJUC.zatvori}</button></div>`);
    this.kuke = [...this.el.querySelectorAll<HTMLElement>('.sa-kuka')].map((el) => ({ narod: el.dataset.n as NarodId, el, kljuc: nadji(el, '.sa-okacen'), privjesak: nadji(el, 'small') }));
    this.polica = nadji(this.el, '.sa-polica');
    this.red = nadji(this.el, '.sa-ormaric-red');
    const ostali = this.kuke.find((k) => k.narod === 'ostali')!;
    ostali.el.append(html('<span class="sa-cijena-stolice"></span>'));
    for (const k of this.kuke) k.el.onclick = () => this.dodir(k.narod);
    nadji(this.el, '.sa-tipka').onclick = zatvori;
  }

  /** Vratanca se otvore kad ormarić stigne. */
  otvoriVrata(): void {
    cujno('vrata');
    const v = nadji(this.el, '.sa-vratanca');
    pokreni(v, [{ transform: 'perspective(900px) rotateY(0)', opacity: 1 }, { transform: 'perspective(900px) rotateY(-104deg)', opacity: 1, offset: 0.92 }, { transform: 'perspective(900px) rotateY(-108deg)', opacity: 0 }], { duration: 620, delay: 180, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
  }

  /** Otvoren šalter čiji ključ još nije potreban nijednoj drugoj kuki. */
  private slobodan(s: Stanje): SalterId | null {
    const otvoreni = SALTERI.filter((id) => s.salteri[id].zaposleni > 0);
    return (
      otvoreni.find((id) => s.salteri[id].sef === null) ??
      otvoreni.find((id) => otvoreni.some((x) => x !== id && s.salteri[x].sef === s.salteri[id].sef)) ??
      null
    );
  }

  private dodir(narod: NarodId): void {
    const s = this.stanje;
    const k = this.kuke.find((x) => x.narod === narod)!;
    if (!s) return;
    if (narod === 'ostali' && !s.stolicaZaOstale) {
      if (!this.ulaz.izvrsi({ tip: 'stolica' })) trzni(k.el);
      return;
    }
    if (SALTERI.some((id) => s.salteri[id].sef === narod)) {
      this.zazvoni(k.kljuc);
      return;
    }
    const salter = this.slobodan(s);
    const od = this.polica.querySelector('.sa-kljucic:not([hidden])')?.getBoundingClientRect();
    if (!salter || !this.ulaz.izvrsi({ tip: 'sef', salter, narod })) {
      trzni(k.el);
      return;
    }
    const na = k.kljuc.getBoundingClientRect();
    if (od) pokreni(k.kljuc, [{ transform: `translate(${od.left - na.left}px,${od.top - na.top}px) rotate(80deg)`, easing: 'cubic-bezier(.3,.6,.4,1)' }, { transform: 'translateY(-14px) rotate(-8deg)', offset: 0.75, easing: 'ease-in' }, { transform: 'none' }], { duration: 330 });
    this.zazvoni(k.kljuc, 330);
  }

  private zazvoni(e: HTMLElement, poslije = 0): void {
    cujno('kljuc');
    pokreni(e, [0, 17, -13, 9, -6, 3, 0].map((r) => ({ transform: `rotate(${r}deg)`, easing: 'ease-in-out' })), { duration: 950, delay: poslije, composite: poslije ? 'add' : 'replace' });
  }

  primijeni(s: Stanje, i: Izracun): void {
    this.stanje = s;
    let prazne = 0;
    for (const k of this.kuke) {
      const salter = SALTERI.find((id) => s.salteri[id].sef === k.narod);
      const nemaStolice = k.narod === 'ostali' && !s.stolicaZaOstale;
      if (!salter) prazne++;
      klasa(k.el, 'sa-visi', !!salter);
      klasa(k.el, 'sa-nema-stolice', nemaStolice);
      vidljivo(k.kljuc, !!salter);
      if (salter) pisi(k.privjesak, SALTERI_TEKST[salter].kratko);
      atribut(k.el, 'aria-label', `${NARODI_TEKST[k.narod]}: ${salter ? `ključ je okačen, ${SALTERI_TEKST[salter].ime}` : nemaStolice ? `${KLJUC.stolicaDugme} za ${cijena(i.stolicaCijena)} KM` : 'okači ključ'}`);
      if (k.narod === 'ostali') {
        const c = nadji(k.el, '.sa-cijena-stolice');
        pisi(c, cijena(i.stolicaCijena));
        klasa(c, 'sa-moze', s.km >= i.stolicaCijena);
      }
    }
    const slobodnih = Math.min(prazne, SALTERI.filter((id) => s.salteri[id].zaposleni > 0).length - (NARODI.length - prazne));
    [...this.polica.children].forEach((e, n) => e.toggleAttribute('hidden', n >= slobodnih));
    klasa(this.el, 'sa-ispunjen', i.kljuc);
    pisi(this.red, i.kljuc ? KLJUC.ispunjen : slobodnih <= 0 ? KLJUC.nemaKljuca : prazne === 1 && !s.stolicaZaOstale ? KLJUC.stolica : KLJUC.uvod);
  }

  signal(s: Signal): void {
    if (s.tip !== 'stolica') return;
    const e = nadji(this.el, '.sa-bez-stolice');
    pokreni(e, [{ transform: 'translateY(-90px) rotate(-12deg)' }, { transform: 'none', offset: 0.55 }, { transform: 'translateY(-10px)', offset: 0.75 }, { transform: 'none' }], { duration: 480, easing: 'ease-in' });
  }
}
