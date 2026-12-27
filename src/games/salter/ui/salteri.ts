import { NARODI, RADNIK_SALTERA, SALTERI, type Izracun, type Pogled, type SalterId, type Signal, type Stanje, type UlazOkvira } from '../ugovor';
import { KLJUC, LIDER, NARODI_TEKST, SALTERI_TEKST } from '../tekst';
import { cijena, novac } from './brojevi';
import { atribut, html, klasa, nadji, pisi, pokreni, traka, vidljivo, type Satovi } from './dom';
import { drzi, marka, trzni } from './dugme';
import { ZNAK } from './ikone';
import { KLJUCIC } from './kljuc';
import { PORTRET } from './portreti';

export type Koliko = 'x1' | 'prag' | 'najvise';

/** Prethodni prag, da traka krene od njega, a ne od nule. */
const PRAGOVI = [0, 10, 25, 50, 100, 150, 200, 250, 300];
/** Ormarić s ključevima stigne kad se zna da će ključ uskoro trebati. */
const KLJUC_OD = 3;

interface Red {
  id: SalterId;
  el: HTMLElement;
  krug: HTMLElement;
  popuna: HTMLElement;
  prihod: HTMLElement;
  prag: HTMLElement;
  kvota: HTMLElement;
  vise: HTMLElement;
  otvori: HTMLElement;
  duplo: HTMLElement;
  uticaj: HTMLElement;
  /** Resor koalicionog partnera: njegova stranka. */
  resor: HTMLElement;
  roletna: HTMLElement;
  kupi: ReturnType<typeof marka>;
  /** Brojke koje su već na listiću: dok se ne promijene, ništa se ne računa ni ne piše. */
  prije: string;
}

/** Fascikla „Šalteri“: najnoviji listić je na vrhu, a iznad njega samo prvi sljedeći šalter, pod roletnom. */
export class FasciklaSaltera {
  readonly el = html('<div class="sa-listici"></div>');
  private redovi: Red[];
  private kljuc: HTMLElement;
  private koliko: Koliko = 'x1';
  private rasklopljen: SalterId | null = null;
  private zadnje: { s: Stanje; i: Izracun } | null = null;
  private kljucici: HTMLElement[];
  private listano = false;

  constructor(private ulaz: UlazOkvira, satovi: Satovi, private o: { kljuc: () => void; idi: (p: SalterId | null) => void }) {
    this.kljuc = html(`<button type="button" class="sa-listic-kljuc" hidden><span>${KLJUC.naslov}</span><span class="sa-mali-kljucevi">${NARODI.map((n) => `<i data-n="${n}">${KLJUCIC}</i>`).join('')}</span></button>`);
    this.kljuc.onclick = o.kljuc;
    this.kljucici = [...this.kljuc.querySelectorAll<HTMLElement>('i')];
    this.el.addEventListener('scroll', () => (this.listano = this.el.scrollTop > 0), { passive: true });
    this.redovi = SALTERI.map((id, n) => {
      const t = SALTERI_TEKST[id];
      const kupi = marka();
      const el = html(`<article class="sa-listic" style="order:${10 - n}">
        <button type="button" class="sa-listic-otvori" aria-expanded="false" aria-label="${t.ime}: ${t.radnik}"></button>
        <span class="sa-slika">${PORTRET[RADNIK_SALTERA[id]]}${ZNAK.spajalica}</span>
        <div class="sa-listic-tekst"><h3>${t.kratko}<span class="sa-oznake"><em class="sa-uticaj" hidden></em><em class="sa-resor" hidden></em></span></h3><span class="sa-prag"><i></i></span></div>
        <span class="sa-krug"><b></b></span><span class="sa-duplo">×2</span>
        <div class="sa-listic-vise" hidden><p><b>${t.radnik}.</b> ${t.opis}</p><p class="sa-listic-brojke"><b></b><span></span><span></span></p></div>
        <span class="sa-roletna"></span></article>`);
      nadji(el, '.sa-krug').after(kupi.el);
      const otvori = nadji(el, '.sa-listic-otvori');
      otvori.onclick = () => this.rasklopi(this.rasklopljen === id ? null : id);
      drzi(kupi.el, () => this.ulaz.izvrsi({ tip: 'zaposli', salter: id, koliko: this.koliko }), satovi);
      this.el.append(el);
      const [prag, kvota] = el.querySelectorAll<HTMLElement>('.sa-listic-brojke span');
      return {
        id, el, kupi, otvori, krug: nadji(el, '.sa-krug b'), popuna: nadji(el, '.sa-prag i'), vise: nadji(el, '.sa-listic-vise'),
        prihod: nadji(el, '.sa-listic-brojke b'), prag: prag!, kvota: kvota!, duplo: nadji(el, '.sa-duplo'), uticaj: nadji(el, '.sa-uticaj'), resor: nadji(el, '.sa-resor'), roletna: nadji(el, '.sa-roletna'), prije: '',
      };
    });
    this.el.append(this.kljuc);
  }

  postaviKoliko(k: Koliko): void {
    this.koliko = k;
  }

  /** Rasklopljen listić: ko tu radi i koliko donosi. Kamera ode do njega, a sa zatvaranjem se vrati. */
  private rasklopi(id: SalterId | null): void {
    this.otvoriRed(id);
    this.o.idi(id);
  }

  private otvoriRed(id: SalterId | null): void {
    if (id === this.rasklopljen) return;
    const prije = new Map(this.redovi.map((r) => [r, r.el.offsetTop] as const));
    this.rasklopljen = id;
    for (const r of this.redovi) {
      const da = r.id === id;
      klasa(r.el, 'sa-rasklopljen', da);
      vidljivo(r.vise, da);
      atribut(r.otvori, 'aria-expanded', String(da));
      if (da) pokreni(r.vise, [{ transform: 'translateY(-12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'ease-out' });
    }
    // Brojke rasklopljenog listića: tek s njima ima svoju visinu.
    if (this.zadnje) this.primijeni(this.zadnje.s, this.zadnje.i);
    // Ostali listići kliznu na novo mjesto umjesto da skoče.
    for (const [r, y] of prije) {
      const d = y - r.el.offsetTop;
      if (d) pokreni(r.el, [{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 210, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
    const r = this.redovi.find((x) => x.id === id);
    if (r && r.el.offsetTop + r.el.offsetHeight > this.el.scrollTop + this.el.clientHeight) r.el.scrollIntoView({ block: 'nearest' });
  }

  sklopi(): void {
    this.otvoriRed(null);
    this.naVrh();
  }

  private naVrh(): void {
    if (this.listano) this.el.scrollTop = 0;
  }

  primijeni(s: Stanje, i: Izracun): void {
    this.zadnje = { s, i };
    for (const r of this.redovi) {
      const st = s.salteri[r.id];
      const iz = i.salteri[r.id];
      vidljivo(r.el, iz.dostupan);
      if (!iz.dostupan) continue;
      const p = iz[st.zaposleni > 0 ? this.koliko : 'x1'];
      const sada = `${st.zaposleni} ${p.broj} ${p.cijena} ${p.moze} ${iz.uticaj} ${iz.resor}${r.id === this.rasklopljen ? ` ${iz.prihod} ${st.sef}` : ''}`;
      if (sada === r.prije) continue;
      r.prije = sada;
      const t = SALTERI_TEKST[r.id];
      const otvoren = st.zaposleni > 0;
      klasa(r.el, 'sa-zatvoren', !otvoren);
      vidljivo(r.uticaj, iz.uticaj !== 1 && otvoren);
      if (iz.uticaj !== 1) {
        pisi(r.uticaj, `×${String(Math.round(iz.uticaj * 10) / 10).replace('.', ',')}`);
        klasa(r.uticaj, 'sa-dolje', iz.uticaj < 1);
      }
      vidljivo(r.resor, iz.resor !== null);
      if (iz.resor) pisi(r.resor, LIDER[iz.resor].stranka!);
      pisi(r.krug, String(st.zaposleni));
      klasa(r.krug, 'sa-tri', st.zaposleni > 99);
      const cilj = iz.sljedeciPrag;
      const od = cilj === null ? 0 : Math.max(...PRAGOVI.filter((p) => p < cilj));
      traka(r.popuna, cilj === null ? 1 : (st.zaposleni - od) / (cilj - od));
      if (r.id === this.rasklopljen) {
        pisi(r.prihod, otvoren ? `${novac(iz.prihod)} KM/s` : t.zatvoren);
        pisi(r.prag, !otvoren ? '' : cilj === null ? 'svi pragovi pređeni' : `na ${cilj} radi ×2`);
        pisi(r.kvota, st.sef ? `šef: ${NARODI_TEKST[st.sef]}` : '');
      }
      pisi(r.kupi.gore, !otvoren ? 'otvori' : p.broj > 1 ? `+${novac(p.broj)}` : '');
      pisi(r.kupi.dolje, cijena(p.cijena));
      klasa(r.kupi.el, 'sa-moze', p.moze);
      atribut(r.kupi.el, 'aria-label', `${t.ime}: ${otvoren ? `zaposli još ${p.broj}` : 'otvori šalter'} za ${cijena(p.cijena)} KM`);
    }
    vidljivo(this.kljuc, i.otvorenih >= KLJUC_OD);
    klasa(this.kljuc, 'sa-ispunjen', i.kljuc);
    const ima = new Set(SALTERI.map((id) => s.salteri[id].sef));
    // Na vrhu je samo dok se u ormariću ima šta uraditi; inače čeka na dnu spiska.
    const slobodan = SALTERI.some((id) => s.salteri[id].zaposleni > 0 && !s.salteri[id].sef);
    const fali = NARODI.some((n) => !ima.has(n) && (n !== 'ostali' || s.stolicaZaOstale || s.km >= i.stolicaCijena));
    klasa(this.kljuc, 'sa-na-redu', !i.kljuc && slobodan && fali);
    for (const e of this.kljucici) klasa(e, 'sa-visi', ima.has(e.dataset.n as (typeof NARODI)[number]));
    atribut(this.kljuc, 'aria-label', `Nacionalni ključ: ${i.kljuc ? 'ispunjen' : 'otvori ormarić'}`);
  }

  /** Kamera je stala pred šalter (i kad je igrač samo prevukao scenu). */
  pogled(p: Pogled): void {
    if (this.rasklopljen !== null && p !== this.rasklopljen) this.otvoriRed(p !== 'sto' && !this.redovi.find((r) => r.id === p)!.el.hidden ? p : null);
  }

  signal(s: Signal): void {
    const red = (id: SalterId) => this.redovi.find((x) => x.id === id)!;
    if (s.tip === 'zaposlen') {
      const r = red(s.salter);
      pokreni(r.krug.parentElement!, [{ transform: 'rotate(-9deg) scale(1.5)' }, { transform: 'rotate(-9deg) scale(.92)', offset: 0.55 }, { transform: 'rotate(-9deg)' }], { duration: 210, easing: 'ease-out' });
      pokreni(r.kupi.dolje.parentElement!, [{ transform: 'translateY(2.500px)' }, { transform: 'none' }], { duration: 110 });
    } else if (s.tip === 'prag') {
      const r = red(s.salter);
      pokreni(r.duplo, [
        { transform: 'rotate(-40deg) scale(3.400)', opacity: 0, easing: 'ease-in' }, { transform: 'rotate(-13deg) scale(.9)', opacity: 1, offset: 0.14 },
        { transform: 'rotate(-13deg)', opacity: 1, offset: 0.2 }, { transform: 'rotate(-13deg)', opacity: 1, offset: 0.8 }, { transform: 'rotate(-13deg)', opacity: 0 }], { duration: 1500 });
      pokreni(r.el, [{ transform: 'none' }, { transform: 'none', offset: 0.45 }, { transform: 'translateY(4px) rotate(.8deg)', offset: 0.6 }, { transform: 'none' }], { duration: 420 });
    } else if (s.tip === 'otvoren') {
      const r = red(s.salter);
      // Roletna se namota i otkrije listić.
      pokreni(r.roletna, [{ transform: 'none' }, { transform: 'scaleY(0)' }], { duration: 420, easing: 'cubic-bezier(.6,0,.8,.4)' });
      this.naVrh();
    } else if (s.tip === 'odbijeno' && s.akcija === 'zaposli') {
      const a = document.activeElement;
      if (a && this.el.contains(a)) trzni(a);
    }
  }

  static moze(i: Izracun): boolean {
    return SALTERI.some((id) => i.salteri[id].dostupan && i.salteri[id].x1.moze);
  }
}
