import { RADNIK_SALTERA, type Pogled, type SalterId, type Signal, type Stanje, type TackaScene, type UlazOkvira } from '../ugovor';
import { izaberi, JEZIK_IME, RADNICI_REPLIKE, rijecNestrpljive } from '../tekst';
import { novac } from './brojevi';
import { Bazen, html, klasa, mirno, nadji, pisi, pokreni, pomak, vidljivo, type Satovi } from './dom';
import { Price } from './price';

const OBLACIC_MS = 2600;
/** Između dva oblačića prođe bar ovoliko, i kad se stranke smjenjuju svake sekunde. */
const PREDAH_MS = 5200;
/** Pečati bliži od ovoga idu u isti iznos, a on se otkine najkasnije poslije `SERIJA_MS`. */
const SPOJI_MS = 260;
const SERIJA_MS = 1100;

/** Što leti preko same scene: iznosi s otiska, oblačić onoga ko govori i tri primjerka istog obrasca. */
export class Povratna {
  /** Sloj preko cijele igre, bez dodira. */
  readonly sloj = html('<div class="sa-sloj" aria-hidden="true"></div>');
  readonly verzije: HTMLElement;
  private iznosi: Bazen;
  private serija = { e: null as HTMLElement | null, zbir: 0, od: 0, zadnji: 0, x: 0, y: 0 };
  private oblacic: HTMLElement;
  private oblacicTekst: HTMLElement;
  private repic: HTMLElement;
  private uOblacicu: 'stranka' | SalterId | null = null;
  /** Mjere oblačića javi posmatrač poslije rasporeda, pa se u koraku nikad ne mjeri. */
  private oblacicW = 0;
  private oblacicH = 0;
  private posmatrac = new ResizeObserver(([z]) => {
    const m = z!.borderBoxSize[0];
    this.oblacicW = m?.inlineSize ?? 0;
    this.oblacicH = m?.blockSize ?? 0;
    if (this.uOblacicu) this.namjesti();
  });
  private satOblacica = 0;
  private prosliOblacic = -1e6;
  private uzdahnula = 0;
  private price = new Price();
  private sirina = 390;
  private gore = 100;
  private replika = 0;
  private stanje: Stanje | null = null;
  private cuti = false;

  constructor(private ulaz: UlazOkvira, private satovi: Satovi) {
    this.oblacic = html('<div class="sa-oblacic" hidden><p></p><i></i></div>');
    this.oblacicTekst = nadji(this.oblacic, 'p');
    this.repic = nadji(this.oblacic, 'i');
    this.posmatrac.observe(this.oblacic);
    this.sloj.append(this.oblacic);
    this.iznosi = new Bazen(this.sloj, 8, 'sa-iznos');
    this.verzije = html(`<div class="sa-verzije" hidden>${(['bs', 'hr', 'sr'] as const).map((j) => `<span><b>${JEZIK_IME[j]}</b><i>×5</i></span>`).join('')}</div>`);
  }

  velicina(sirina: number, gore: number): void {
    this.sirina = sirina;
    this.gore = gore;
  }

  primijeni(s: Stanje): void {
    this.stanje = s;
    vidljivo(this.verzije, s.triVerzije > 0);
    if (s.triVerzije > 0) [...this.verzije.children].forEach((e, n) => {
      klasa(e, 'sa-ovjeren', n < 3 - s.triVerzije);
      klasa(e, 'sa-na-redu', n === 3 - s.triVerzije);
    });
    if (this.uOblacicu) this.namjesti();
    // Stranka uzdahne jednom, kad joj je strpljenje pri kraju.
    else if (!this.cuti && s.stranka.strpljenje < 0.25 && this.uzdahnula !== s.stranka.broj) {
      this.uzdahnula = s.stranka.broj;
      this.reci('stranka', rijecNestrpljive(s.stranka));
    }
  }

  /** Dok je na ekranu bilo koja druga poruka, niko ne govori preko nje. */
  tiho(da: boolean): void {
    this.cuti = da;
    if (da) this.skloni();
  }

  /** Kad kamera stane pred šalter, radnik nešto kaže. */
  pogled(p: Pogled): void {
    this.skloni();
    if (p === 'sto' || !this.stanje?.salteri[p].zaposleni) return;
    // Kamera prvo dođe do šaltera.
    this.satovi.za(550, () => {
      if (!this.cuti && this.uOblacicu === null) this.reci(p, izaberi(RADNICI_REPLIKE[RADNIK_SALTERA[p]], ++this.replika, 3));
    });
  }

  signal(s: Signal): void {
    if (s.tip === 'pecat') this.iznos(s.vrijednost, s.triVerzije ? 'sa-iznos-tri' : s.tinta ? 'sa-iznos-tinta' : '');
    else if (s.tip === 'dogadjaj' && s.nagradaKm) this.iznos(s.nagradaKm, 'sa-iznos-veliki');
    else if (s.tip === 'celnik' && s.nagradaKm) this.iznos(s.nagradaKm, 'sa-iznos-veliki');
    else if (s.tip === 'pravilo' && 'nagradaKm' in s && s.nagradaKm) this.iznos(s.nagradaKm, 'sa-iznos-veliki', s.mjesto === 'trebinje' ? `pravilo-${s.ladica}` : 'otisak');
    else if (s.tip === 'stranka' && !this.cuti && performance.now() - this.prosliOblacic > PREDAH_MS) this.reci('stranka', this.price.sljedeca(s.stranka));
  }

  /** Iznos poleti s otiska. */
  private iznos(v: number, klase: string, odakle: TackaScene = 'otisak'): void {
    const t = this.ulaz.tacka(odakle) ?? this.ulaz.tacka('otisak');
    if (!t) return;
    // Brzo pečatiranje: jedan broj raste na mjestu, umjesto gomile brojeva jedan preko drugog.
    const sitan = klase === '' || klase === 'sa-iznos-tinta';
    const sada = performance.now();
    const n = this.serija;
    const nastavak = sitan && n.e !== null && sada - n.zadnji < SPOJI_MS && sada - n.od < SERIJA_MS;
    const e = nastavak ? n.e! : this.iznosi.sljedeci();
    if (nastavak) this.iznosi.stani(e);
    const x = nastavak ? n.x : Math.max(36, Math.min(this.sirina - 36, t.x + (Math.random() - 0.5) * 46));
    const y = nastavak ? n.y : t.y - 10 - Math.random() * 14;
    if (sitan) this.serija = { e, zbir: nastavak ? n.zbir + v : v, od: nastavak ? n.od : sada, zadnji: sada, x, y };
    e.className = `sa-iznos ${klase}`;
    e.textContent = `+${novac(sitan ? this.serija.zbir : v)}`;
    const na = (dy: number, m: number) => `translate(${x.toFixed(1)}px,${(y + dy).toFixed(1)}px) translate(-50%,-50%) scale(${m})`;
    if (mirno()) {
      this.iznosi.pokreni(e, [{ transform: na(-24, 1), opacity: 1 }, { transform: na(-24, 1), opacity: 1, offset: 0.7 }, { transform: na(-24, 1), opacity: 0 }], { duration: 600 });
      return;
    }
    const veliki = klase === 'sa-iznos-veliki';
    this.iznosi.pokreni(
      e,
      [
        nastavak ? { transform: na(-16, 1.05), opacity: 1 } : { transform: na(6, 0.7), opacity: 0, easing: 'cubic-bezier(.2,.9,.3,1)' },
        { transform: na(-16, nastavak ? 1.2 : 1.14), opacity: 1, offset: 0.14 },
        { transform: na(-50, 1), opacity: 1, offset: 0.6, easing: 'ease-in' },
        { transform: na(-86, 0.94), opacity: 0 },
      ],
      { duration: veliki ? 1700 : klase ? 900 : 760 },
    );
  }

  private reci(ko: 'stranka' | SalterId, tekst: string): void {
    this.uOblacicu = ko;
    pisi(this.oblacicTekst, tekst);
    vidljivo(this.oblacic, true);
    if (!this.namjesti()) return;
    this.prosliOblacic = performance.now();
    pokreni(this.oblacicTekst, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    this.satovi.stani(this.satOblacica);
    this.satOblacica = this.satovi.za(OBLACIC_MS + tekst.length * 40, () => this.skloni());
  }

  /** Oblačić stoji iznad glave; vraća false ako onaj ko govori nije u kadru ili iznad njega nema mjesta. */
  private namjesti(): boolean {
    const t = this.ulaz.tacka(this.uOblacicu!);
    const [w, h] = [this.oblacicW, this.oblacicH];
    if (!t || t.x < 20 || t.x > this.sirina - 20 || t.y - h - 12 < this.gore) {
      this.skloni();
      return false;
    }
    // Još nije izmjeren: posmatrač ga namjesti prije nego što se nacrta.
    if (!w) return true;
    const x = Math.max(8, Math.min(this.sirina - w - 8, t.x - w * 0.42));
    pomak(this.oblacic, `translate(${Math.round(x)}px,${Math.round(t.y - h - 9)}px)`);
    pomak(this.repic, `translateX(${Math.round(Math.max(18, Math.min(w - 18, t.x - x)))}px) rotate(45deg)`);
    return true;
  }

  skloni(): void {
    if (!this.uOblacicu) return;
    this.satovi.stani(this.satOblacica);
    this.uOblacicu = null;
    vidljivo(this.oblacic, false);
  }

  unisti(): void {
    this.posmatrac.disconnect();
  }
}
