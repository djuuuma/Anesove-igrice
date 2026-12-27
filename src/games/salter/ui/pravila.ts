import { NIVOI, type Izracun, type MjestoPravila, type PraviloSarajevo, type Signal, type Stanje, type UlazOkvira } from '../ugovor';
import { KOALICIONO_PRAVILO } from '../data/koalicija';
import { ISKOP, koalicijaUvod, LADICA, NADLEZNOST, NALAZ_BROJ, nalazDaje, nalazIme, nalazRijec, NIVO_IME, NIVO_U, OPCINA_IME, PRAVILO_UVOD, SEZONA, VESLO } from '../tekst';
import { novac } from './brojevi';
import { cujno } from './cujno';
import { atribut, html, klasa, mirno, nadji, pisi, pokreni, pomak, traka, vidljivo, type Satovi } from './dom';
import { trzni } from './dugme';
import type { Listovi } from './listovi';
import { KUCICA, nalazCrtez } from './nalazi';
import { PORTRET_POZNANIKA } from './poznanici';
import type { Poruke } from './poruke';
import type { Stvar } from './stvar';

/** Prvi dolazak: dokle nakon početka mjesta poznanik smije objasniti pravilo, i koliko poruka stoji. */
const UVOD_DO_MS = 150_000;
const UVOD_STOJI_MS = 13_000;
/** Koliko otkucaja poslije zadnjeg pečata talas još ide. */
const TALAS_JOS = 6;
const ZASTITA_MS = 700;

interface Dio {
  primijeni(s: Stanje, i: Izracun): void;
  signal?(s: Signal): void;
}

const mnozi = (v: number): string => `×${String(Math.round(v * 10) / 10).replace('.', ',')}`;

/**
 * Kontrole pravila mjesta (plan §5). Svako pravilo je jedan predmet: sanduk s nalazima, vremenska kućica,
 * privjesci na ladicama, talas i veslo oko otiska, otpravnica velikog predmeta. Prikazuje se ono što ima
 * polje u `Stanje.pravilo`, a ne ono što piše koje je mjesto: poznanici pravila nose sa sobom.
 */
export class Pravila {
  /** Preko scene: ono što stoji na tačkama scene (ladice, otisak). */
  readonly sloj = html('<div class="sa-pravila-sloj"></div>');
  /** U polju između table i fascikli: kućica gore lijevo, otpravnica dolje. */
  readonly ugao = html('<div class="sa-pravila"></div>');
  private dijelovi: Partial<Record<MjestoPravila, Dio>> = {};
  private uvod: { mjesto: string; stoji: object | null } = { mjesto: '', stoji: null };

  constructor(private ulaz: UlazOkvira, private satovi: Satovi, private stvar: Stvar, private listovi: Listovi, private poruke: Poruke) {}

  /** `sto` = nema događaja ni papira preko ekrana; `prazno` = uz to je i sto prazan, pa sanduk smije stići. */
  primijeni(s: Stanje, i: Izracun, sto: boolean, prazno: boolean): void {
    // Prvo se objasni pravilo mjesta, pa tek onda stigne sanduk: nikad dvije nove stvari odjednom.
    const objasnjava = this.objasni(s, sto);
    this.iskop(s, sto && prazno && !objasnjava);
    const p = s.pravilo;
    if (p.neum) (this.dijelovi.neum ??= new Kucica(this.ugao, this.poruke)).primijeni(s, i);
    if (p.trebinje) (this.dijelovi.trebinje ??= new Ladice(this.sloj, this.ulaz)).primijeni(s, i);
    if (p['banja-luka']) (this.dijelovi['banja-luka'] ??= new Takt(this.sloj, this.ulaz)).primijeni(s, i);
    if (p.sarajevo) (this.dijelovi.sarajevo ??= new Otpravnica(this.ugao, this.ulaz, this.poruke, this.satovi)).primijeni(s, i);
  }

  signal(s: Signal): void {
    if (s.tip === 'premjestaj') {
      // Novo mjesto ima druga pravila; stari predmeti ostaju za stolom koji je ostao iza igrača.
      this.sloj.replaceChildren();
      this.ugao.replaceChildren();
      this.dijelovi = {};
      return;
    }
    for (const d of Object.values(this.dijelovi)) d.signal?.(s);
    if (s.tip === 'pravilo' && s.mjesto === 'visoko' && s.sta === 'uzeto') this.poruke.javi(nalazRijec(s.nalaz));
  }

  /**
   * Prvi put u mjestu njegov poznanik jednom rečenicom kaže u čemu je stvar. U drugom mandatu je to pravilo koje dodaje
   * koalicija, jer svoje pravilo mjesta igrač već zna. true = govori ili tek treba.
   */
  private objasni(s: Stanje, sto: boolean): boolean {
    const drugi = s.mandat > 1;
    const m = drugi ? KOALICIONO_PRAVILO[s.mjesto] : (s.mjesto as MjestoPravila);
    if (this.uvod.mjesto === s.mjesto) return this.uvod.stoji !== null;
    if (!(m in PRAVILO_UVOD) || !s.pravilo[m]) return false;
    if (s.karijera.pecati[s.mjesto] || s.igranoMs > UVOD_DO_MS) {
      this.uvod = { mjesto: s.mjesto, stoji: null };
      return false;
    }
    // Sarajevo se objašnjava kad ima šta: uz prvi predmet.
    if (m === 'sarajevo' && !s.pravilo.sarajevo?.predmet) return false;
    if (!sto || !this.poruke.slobodno || s.igranoMs < 1200) return true;
    const skini = () => {
      if (this.uvod.stoji !== p) return;
      this.uvod.stoji = null;
      this.poruke.pusti(p);
    };
    const p = { tekst: drugi ? koalicijaUvod(m) : PRAVILO_UVOD[m], foto: PORTRET_POZNANIKA[s.mjesto], dodir: skini };
    this.uvod = { mjesto: s.mjesto, stoji: p };
    this.poruke.drzi(p);
    this.satovi.za(UVOD_STOJI_MS, skini);
    return true;
  }

  /* ───────────── Visoko: sanduk i tri kartice ───────────── */

  private iskop(s: Stanje, sto: boolean): void {
    const v = s.pravilo.visoko;
    const ima = !!v?.ponuda && sto;
    if (ima && this.stvar.id === null) this.stvar.stigla('sanduk', v.treba ? ISKOP.ponuda : ISKOP.vodic, () => this.kartice(v.ponuda!));
    else if (this.stvar.id === 'sanduk' && !ima) this.stvar.skloni();
  }

  private kartice(ponuda: NonNullable<NonNullable<Stanje['pravilo']['visoko']>['ponuda']>): void {
    const e = html(`<div class="sa-iskop"><h2>${ISKOP.naslov}</h2><div class="sa-kartice">${ponuda.map((id, n) => `<button type="button" class="sa-kartica" style="--n:${n}"><small>${NALAZ_BROJ(id)}</small><span class="sa-kartica-slika">${nalazCrtez(id)}</span><b>${nalazIme(id)}</b><span>${nalazDaje(id)}</span></button>`).join('')}</div><p>${ISKOP.ostalo}</p></div>`);
    const sve = [...e.querySelectorAll<HTMLButtonElement>('.sa-kartica')];
    sve.forEach((k, n) => {
      k.onclick = () => {
        if (!this.ulaz.izvrsi({ tip: 'pravilo', mjesto: 'visoko', izbor: n })) return;
        e.inert = true;
        const ms = mirno() ? 120 : 420;
        sve.forEach((x, i) =>
          i === n
            ? pokreni(x, [{ transform: 'none' }, { transform: 'translateY(-26px) scale(1.12)', offset: 0.5 }, { transform: 'translateY(-26px) scale(1.12)' }], { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' })
            : pokreni(x, [{ transform: 'none', opacity: 1 }, { transform: `translateY(150px) rotate(${i < n ? -14 : 14}deg)`, opacity: 0 }], { duration: ms * 0.7, easing: 'ease-in', fill: 'forwards' }));
        this.satovi.za(ms + 160, () => this.listovi.zatvori());
      };
    });
    this.listovi.otvori({
      ime: 'nalazi', naziv: ISKOP.naslov, sadrzaj: e,
      otvoren: () => sve.forEach((k, n) => pokreni(k, [{ transform: 'translateY(120px) rotate(-10deg) scale(.7)', opacity: 0 }, { transform: 'translateY(-8px) rotate(2deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 120 + n * 90, easing: 'cubic-bezier(.25,.8,.35,1)', fill: 'backwards' })),
    });
  }
}

/** Neum: vremenska kućica. Ko je ispred vrata, tog je sezona; broj kaže koliko još. */
class Kucica implements Dio {
  private el = html<HTMLButtonElement>(`<button type="button" class="sa-kucica">${KUCICA}<b></b></button>`);
  private broj = nadji(this.el, 'b');
  private opis = '';

  constructor(roditelj: HTMLElement, private poruke: Poruke) {
    roditelj.append(this.el);
    this.el.onclick = () => poruke.javi(this.opis);
  }

  primijeni(s: Stanje): void {
    const p = s.pravilo.neum!;
    klasa(this.el, 'sa-zimi', p.sezona === 'zima');
    klasa(this.el, 'sa-kraj', p.preostaloMs < 6000);
    this.opis = SEZONA[p.sezona].opis;
    const jos = `${Math.ceil(p.preostaloMs / 1000)} s`;
    pisi(this.broj, jos);
    atribut(this.el, 'aria-label', SEZONA[p.sezona].ime);
  }

  signal(s: Signal): void {
    if (s.tip === 'pravilo' && s.mjesto === 'neum') this.poruke.javi(SEZONA[s.sezona].stigla);
  }
}

/** Trebinje: na svakoj ladici visi privjesak s iznosom i množiocem. Dodir na njega otvori ladicu. */
class Ladice implements Dio {
  private priv: { el: HTMLButtonElement; km: HTMLElement; puta: HTMLElement }[] = [];

  constructor(private roditelj: HTMLElement, private ulaz: UlazOkvira) {}

  primijeni(s: Stanje, i: Izracun): void {
    s.pravilo.trebinje!.ladice.forEach((l, n) => {
      const p = (this.priv[n] ??= this.nova(n));
      const t = l.puni || l.km > 0 ? this.ulaz.tacka(`pravilo-${n}`) : null;
      vidljivo(p.el, !!t);
      if (!t) return;
      pomak(p.el, `translate(${Math.round(t.x)}px,${Math.round(t.y)}px) translate(-50%,-100%)`);
      pisi(p.km, novac(i.pravila.trebinje?.[n] ?? 0));
      pisi(p.puta, l.puni ? LADICA.puni : l.zastarjela ? LADICA.zastarjela : mnozi(l.mnozilac));
      klasa(p.el, 'sa-puni', l.puni);
      klasa(p.el, 'sa-zrela', l.mnozilac > 1);
      klasa(p.el, 'sa-najzrelija', l.mnozilac >= 4);
      klasa(p.el, 'sa-zastarjela', l.zastarjela);
      atribut(p.el, 'aria-label', LADICA.otvori);
    });
  }

  private nova(n: number) {
    const el = html<HTMLButtonElement>('<button type="button" class="sa-ladica" hidden><span><b></b><i></i></span></button>');
    el.onclick = () => this.ulaz.izvrsi({ tip: 'pravilo', mjesto: 'trebinje', izbor: n });
    this.roditelj.append(el);
    return { el, km: nadji(el, 'b'), puta: nadji(el, 'i') };
  }

  signal(s: Signal): void {
    if (s.tip !== 'pravilo' || s.mjesto !== 'trebinje') return;
    const papir = this.priv[s.ladica]?.el.firstElementChild;
    if (papir && s.sta === 'dozrela') pokreni(papir, [{ transform: 'none' }, { transform: 'translateY(-12px) scale(1.22) rotate(-5deg)', offset: 0.35 }, { transform: 'rotate(4deg)', offset: 0.7 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
    else if (papir && s.sta === 'zastarjela') trzni(papir);
  }
}

/** Banja Luka: talas se skuplja oko otiska i stigne tačno na udar motke, a veslo pokazuje množilac šaltera. */
class Takt implements Dio {
  private talas = html('<span class="sa-talas" hidden><i></i></span>');
  private veslo = html(`<span class="sa-veslo" hidden><span><i></i><b></b><small>${VESLO}</small></span></span>`);
  private krug = nadji(this.talas, 'i');
  private lopata = nadji(this.veslo, 'span');
  private broj = nadji(this.veslo, 'b');
  private period = 800;
  private budan = TALAS_JOS * 2;

  constructor(roditelj: HTMLElement, private ulaz: UlazOkvira) {
    roditelj.append(this.talas, this.veslo);
  }

  primijeni(s: Stanje): void {
    const p = s.pravilo['banja-luka']!;
    this.period = p.periodMs;
    const t = this.ulaz.tacka('otisak');
    vidljivo(this.talas, !!t);
    vidljivo(this.veslo, !!t);
    if (!t) return;
    pomak(this.talas, `translate(${Math.round(t.x)}px,${Math.round(t.y)}px)`);
    // U drugom mandatu ispod otiska može stajati i otpravnica, pa se veslo digne da se broj vidi.
    pomak(this.veslo, `translate(${Math.round(t.x - 120)}px,${Math.round(t.y - (s.pravilo.sarajevo?.predmet ? 88 : 46))}px)`);
    pisi(this.broj, mnozi(p.mnozilac));
    for (let n = 1; n <= 4; n++) klasa(this.veslo, `sa-stepen${n}`, p.stepen >= n);
  }

  signal(s: Signal): void {
    // Talas živi dok se pečatira; kad igrač stane, stane i on (telefon se ne smije grijati).
    if (s.tip === 'pecat') this.budan = TALAS_JOS;
    if (s.tip !== 'pravilo' || s.mjesto !== 'banja-luka') return;
    if (s.sta === 'otkucaj') {
      if (this.budan > 0) this.budan--;
      else return;
      pokreni(this.krug, [{ transform: 'scale(2.5)', opacity: 0 }, { transform: 'scale(1.75)', opacity: 0.65, offset: 0.5 }, { transform: 'scale(1)', opacity: 1 }], { duration: this.period, easing: 'linear' });
    } else if (s.sta === 'pogodak') pokreni(this.lopata, [{ transform: 'none' }, { transform: 'translateY(5px) rotate(-9deg)', offset: 0.3 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
    else trzni(this.lopata);
  }
}

/** Sarajevo: otpravnica pokazuje dokle je predmet stigao, a kad je ovjeren, na sto stignu dva pečata. */
class Otpravnica implements Dio {
  private put = html(`<div class="sa-otpravnica" hidden role="img"><ol>${NIVOI.map((n) => `<li><i><u></u></i><span>${NIVO_IME[n]}</span></li>`).join('')}</ol></div>`);
  private odluka = html(`<div class="sa-odluka" hidden><button type="button" class="sa-odluka-da"><b>${NADLEZNOST.rijesi}</b><span></span></button><button type="button" class="sa-odluka-ne"><b>${NADLEZNOST.dalje}</b><span></span></button></div>`);
  private stanice = [...this.put.querySelectorAll('li')].map((el) => ({ el, puno: nadji(el, 'u') }));
  /** Prva stanica nosi ime općine koja je predmet primila. */
  private opcina = nadji(this.put, 'li span');
  private da = nadji(this.odluka, '.sa-odluka-da');
  private ne = nadji(this.odluka, '.sa-odluka-ne');
  private spreman = false;

  constructor(roditelj: HTMLElement, ulaz: UlazOkvira, private poruke: Poruke, private satovi: Satovi) {
    roditelj.append(this.odluka, this.put);
    [this.da, this.ne].forEach((b, izbor) => {
      b.onclick = () => {
        cujno('pecat');
        ulaz.izvrsi({ tip: 'pravilo', mjesto: 'sarajevo', izbor });
      };
    });
  }

  primijeni(s: Stanje, i: Izracun): void {
    const { predmet: v }: PraviloSarajevo = s.pravilo.sarajevo!;
    const vidi = !!v && s.triVerzije === 0;
    if (vidi && this.put.hidden) pokreni(this.put, [{ transform: 'translateX(-110%) rotate(-4deg)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.3,1)' });
    vidljivo(this.put, vidi);
    const spreman = vidi && v.pecata >= v.treba;
    vidljivo(this.odluka, spreman);
    if (spreman && !this.spreman) {
      // Ko brzo pečatira, ne smije slučajno odlučiti: prvi čas dodir prolazi kroz pečate na papir.
      this.odluka.inert = true;
      this.satovi.za(ZASTITA_MS, () => (this.odluka.inert = false));
      [this.da, this.ne].forEach((b, n) => pokreni(b, [{ transform: `translateY(-90px) rotate(${n ? 12 : -12}deg) scale(1.3)`, opacity: 0 }, { transform: 'translateY(4px)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: n * 90, easing: 'ease-in', fill: 'backwards' }));
    }
    this.spreman = spreman;
    if (!v) return;
    const sada = NIVOI.indexOf(v.nivo);
    pisi(this.opcina, OPCINA_IME[v.opcina]);
    this.stanice.forEach(({ el, puno }, n) => {
      klasa(el, 'sa-proslo', n < sada);
      klasa(el, 'sa-tu', n === sada);
      traka(puno, n < sada ? 1 : n > sada ? 0 : v.pecata / Math.max(1, v.treba), 'Y');
    });
    atribut(this.put, 'aria-label', `${NADLEZNOST.put}: ${NIVO_IME[v.nivo]}, ${v.pecata} od ${v.treba}`);
    const km = i.pravila.sarajevo;
    if (!spreman || !km) return;
    pisi(nadji(this.da, 'span'), `+${novac(km.rijesi)} KM`);
    pisi(nadji(this.ne, 'span'), `${NIVO_U[v.nivo]}: ${novac(km.dalje)}`);
  }

  signal(s: Signal): void {
    if (s.tip !== 'pravilo' || s.mjesto !== 'sarajevo') return;
    if (s.sta === 'zagubljen') this.poruke.javi(NADLEZNOST.zagubljen);
    else if (s.sta === 'vracen') this.poruke.javi(NADLEZNOST.vracen, 'slavlje');
  }
}
