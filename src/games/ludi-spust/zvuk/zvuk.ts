import { STRM_DO, STRM_OD } from '../logic/constants';
import { moverX } from '../logic/collisions';
import type { Hit, Level, MoverType, PowerType, WorldId } from '../logic/level';
import { clamp } from '../logic/math';
import type { RideEvent, RideState } from '../logic/ride';
import { SLEDS, type SledId } from '../logic/sleds';
import type { TrackPoint } from '../logic/track';
import { Mjesalica, uJacinu, type Pusti } from './mjesalica';
import type { Kljuc } from './nacrtaj';
import type { Petlja } from './petlje';
import { slojevi, type SlojeviVoznje } from './slojevi';
import { IMENA, KOVANICA_NOTA, oblika, type Ime } from './uzorci';

/**
 * Zvuk Ludog spusta: prevodi vožnju i ekrane u zvukove. Jačine su u dB prema zajedničkoj
 * glasnoći uzoraka (vidi `GLASNOCA`), pa se vidi šta je u igri glasno, a šta tiho.
 */

/** U šta je udario → čime zvuči. */
const MATERIJAL: Record<Hit['type'], Ime> = {
  snjesko: 'pad-snijeg', sanduk: 'pad-drvo', sanduk2: 'pad-drvo', kiosk: 'pad-drvo', kamen: 'pad-kamen', jelka: 'pad-grane', bala: 'pad-slama',
  golf: 'pad-lim', fico: 'pad-lim', jugo: 'pad-lim', stojadin: 'pad-lim', mercedes: 'pad-lim', niva: 'pad-lim', karavan: 'pad-lim', kombi: 'pad-lim',
  traktor: 'pad-lim', autobus: 'pad-lim', auto: 'pad-lim', tramvaj: 'pad-lim', ralica: 'pad-lim', skijas: 'pad-snijeg',
};
/** Parkirana auta kojima se upali alarm. */
const S_ALARMOM = new Set<Hit['type']>(['golf', 'jugo', 'mercedes', 'karavan', 'kombi']);
const POJACANJE: Record<PowerType, readonly [Ime, number]> = {
  magnet: ['poj-magnet', 2], stit: ['poj-stit', 2], raketa: ['poj-raketa', 6], duplo: ['poj-duplo', 2], cilim: ['poj-cilim', 3],
};
/** Čime se javi vozilo koje prelazi stazu. */
const NAJAVA: Record<MoverType, readonly [Ime, number]> = {
  auto: ['sirena-auto', 1], tramvaj: ['tramvaj', 4], autobus: ['sirena-autobus', 3], traktor: ['traktor', 3], ralica: ['ralica', 2], skijas: ['skijas', 3],
};
/** Vozilo se javi kad je do njega ovoliko sekundi vožnje: dovoljno da se skrene. */
const NAJAVA_S = 1.9;

/** Kovanice zaredom (razmak do ovoliko s) penju se po notama; s magnetom ih stigne više odjednom, pa se rasporede. */
const KOV_NIZ = 1.1;
const KOV_RAZMAK = 0.052;
const KOV_KASNI = 0.4;

/** Pored prepreke se čuje prolaz ako je bliže od ovoga (m od ivice). */
const PROLAZ_M = 1.7;
/** Petlje se podešavaju ovoliko puta u sekundi. */
const TAKT = 1 / 30;
const OKOLINA_START = uJacinu(-8);
const OKOLINA_VOZNJA = uJacinu(-17);
const OKOLINA_MAPA = uJacinu(-13);
/** Uzlet pred strminom traje do vrhunca ovoliko (s). */
const UZLET_S = 1.13;

/** Nešto preko staze na mjestu `s`: most se čuje jako (`db` = 0), zastavice jedva. */
export interface Iznad {
  s: number;
  db: number;
}

const nasumce = (od: number, do_: number): number => od + Math.random() * (do_ - od);

/** Šta igrač čuje prvo, to se prvo i nacrta. */
const PRVO: readonly Ime[] = ['dugme', 'nivo', 'zakljucano', 'panel', 'skripa', 'spremno', 'izbaci', 'savrseno', 'popusti', 'prazno', 'kovanica'];
const svi = (imena: readonly Ime[]): Kljuc[] => imena.flatMap((i) => Array.from({ length: oblika(i) }, (_, n) => `${i}:${n}` as const));
const VOZNJA: readonly Petlja[] = ['led-sporo', 'led-brzo', 'tutanj', 'rez', 'vjetar', 'zvizduk', 'nasip', 'zategnuto'];
const RIJETKO: readonly Petlja[] = ['turbo', 'raketa', 'magnet', 'cilim'];

export class Zvuk {
  private m: Mjesalica | null = null;
  private svijet: WorldId | 0 = 0;
  private sanke: SledId | null = null;
  private ekran: 'mapa' | 'garaza' | 'nivo' = 'mapa';
  private doTakta = 0;

  // stanje jedne vožnje
  private kovN = -1;
  private kovKad = -9;
  private zatezanje = 0;
  private spremno = false;
  private najavljeni = new Set<number>();
  private prepreka = 0;
  private kapija = 0;
  private otkucaja = { magnet: 0, duplo: 0, cilim: 0 };
  private rampa = -1;
  private sRampe = false;
  private strminaKad = -9;
  /** Udarac je upravo potrošio štit, pa se ne čuje guma. */
  private stitPukao = false;

  /** `proba` = OfflineAudioContext, za snimanje vožnje bez zvučnika. */
  constructor(ukljucen: boolean, proba?: BaseAudioContext) {
    if (!ukljucen) return;
    try {
      this.m = new Mjesalica(proba ?? new AudioContext({ latencyHint: 'interactive' }), !proba);
    } catch {
      // preglednik bez Web Audija: igra radi bez zvuka
      return;
    }
    this.m.spremi(svi(PRVO));
    this.m.spremi(VOZNJA);
    this.m.spremi(svi(IMENA.filter((i) => !PRVO.includes(i))));
    this.m.spremi(RIJETKO);
  }

  /** Na svaki dodir: preglednik tek tada smije pustiti zvuk. */
  probudi(): void {
    this.m?.probudi();
  }

  pauza(da: boolean): void {
    this.m?.pauza(da);
  }

  ugasi(): void {
    this.m?.ugasi();
    this.m = null;
  }

  pusti(ime: Ime, o?: Pusti): void {
    this.m?.pusti(ime, o);
  }

  // ---------- ekrani ----------

  naEkran(e: 'mapa' | 'garaza' | 'nivo'): void {
    this.ekran = e;
    if (e !== 'nivo') this.m?.prekini();
  }

  /** Okolina svijeta u kojem je nivo; ona prethodnog se pretopi i oslobodi memoriju. */
  naSvijet(w: WorldId): void {
    if (!this.m || w === this.svijet) return;
    if (this.svijet) this.m.zaboravi(`svijet-${this.svijet}`);
    this.svijet = w;
    this.m.spremi([`svijet-${w}`]);
  }

  naSanke(id: SledId): void {
    if (!this.m || id === this.sanke) return;
    if (this.sanke) this.m.zaboravi(`sanke-${this.sanke}`);
    this.sanke = id;
    this.m.spremi([`sanke-${id}`]);
  }

  /** Garaža: kucne po sanjkalu koje se gleda. */
  kucni(id: SledId): void {
    this.pusti('sanke', { n: SLEDS.findIndex((s) => s.id === id), db: -2 });
  }

  /** Panel na kraju: zvjezdice padaju kad se na ekranu pojave (`ls-zv` u ludi-spust.css), pa rekord. */
  panel(zvjezdica: number, rekord: boolean): void {
    this.pusti('panel', { db: -6 });
    for (let i = 0; i < zvjezdica; i++) this.pusti('zvjezdica', { n: i, db: i, kasni: 0.1 + i * 0.25 });
    if (rekord) this.pusti('rekord', { db: 1, kasni: 0.35 + zvjezdica * 0.25 });
  }

  // ---------- vožnja ----------

  novaVoznja(): void {
    this.kovN = -1;
    this.kovKad = -9;
    this.zatezanje = 0;
    this.spremno = false;
    this.najavljeni.clear();
    this.prepreka = 0;
    this.kapija = 0;
    this.otkucaja = { magnet: 0, duplo: 0, cilim: 0 };
    this.rampa = -1;
    this.sRampe = false;
    this.strminaKad = -9;
    this.stitPukao = false;
    this.m?.prekini();
    this.m?.stisaj(0, 0);
  }

  dogadjaj(e: RideEvent, c: RideState): void {
    const m = this.m;
    if (!m) return;
    switch (e.type) {
      case 'start':
        m.pusti('izbaci', { db: -3 + 8 * c.launchPull, visina: 0.86 + 0.18 * c.launchPull });
        if (e.perfect) {
          m.pusti('savrseno', { db: 1, kasni: 0.04 });
          m.pusti('hop', { db: -5, kasni: 0.14 });
        }
        if (c.sled.rocket > 0) m.pusti('poj-raketa', { db: 1, kasni: 0.08 });
        break;
      case 'uze':
        m.pusti('popusti', { db: 1 });
        break;
      case 'skok':
        m.pusti('skok', { db: this.sRampe ? 3 : 0, visina: nasumce(0.95, 1.06) });
        // niz strminu već viče „Ijuuu“
        if (this.sRampe && Math.random() < 0.6 && m.sada - this.strminaKad > 2.5) m.pusti('hop', { db: -4, kasni: 0.03 });
        break;
      case 'doskok': {
        const jako = clamp(e.impact / 13, 0.15, 1.2);
        if (e.impact > 9) m.pusti('tresak', { db: 3 + 4 * jako, visina: nasumce(0.95, 1.06) });
        else m.pusti('doskok', { db: -6 + 10 * jako, visina: nasumce(0.94, 1.08) });
        m.stisaj(-5 * jako, 0.05, 0.12);
        break;
      }
      case 'kesten':
        if (e.golden) {
          m.pusti('zlatna', { n: c.gold - 1, db: 4 });
          m.stisaj(-5, 0.3);
        } else this.kovanica(m, c.duplo > 0);
        break;
      case 'ubrzanje':
        m.pusti('ubrzanje', { db: 7, visina: nasumce(0.97, 1.04) });
        m.stisaj(-6, 0.18);
        break;
      case 'odbijanje':
        m.pusti(MATERIJAL[e.obstacle.type], { db: -3, visina: 1.1 });
        if (!this.stitPukao) m.pusti('boing', { db: 4 });
        this.stitPukao = false;
        m.stisaj(-8, 0.2);
        break;
      case 'pojacanje': {
        const [ime, db] = POJACANJE[e.power];
        m.pusti(ime, { db });
        m.stisaj(-5, 0.35);
        break;
      }
      case 'pojacanje-kraj':
        if (e.power === 'stit') {
          this.stitPukao = true;
          m.pusti('stit-puk', { db: 5 });
        } else m.pusti('poj-kraj', { db: -1, visina: e.power === 'raketa' ? 0.75 : 1 });
        break;
      case 'pad':
        this.pad(m, e.obstacle);
        break;
      case 'cilj':
        m.pusti('konfete', { db: 5 });
        m.pusti('kocenje', { db: -3 });
        m.pusti('fanfara', { db: 5, kasni: 0.04 });
        m.pusti('raja', { db: -5, kasni: 0.1 });
        m.pusti('ijuhu', { db: -3, kasni: 1.25 });
        break;
    }
  }

  private kovanica(m: Mjesalica, duplo: boolean): void {
    const sada = m.sada;
    this.kovN = sada - this.kovKad > KOV_NIZ ? 0 : this.kovN + 1;
    const kad = Math.max(sada, this.kovKad + KOV_RAZMAK);
    if (kad - sada > KOV_KASNI) return;
    this.kovKad = kad;
    // na vrhu ljestvice niz se njiše oko zadnjih nota, da dug niz ne zvuči kao alarm
    const vrh = KOVANICA_NOTA - 1, preko = this.kovN - vrh;
    const n = preko <= 0 ? this.kovN : vrh - [0, 2, 1, 3][preko % 4];
    const strana = this.kovN % 2 ? 0.2 : -0.2;
    m.pusti('kovanica', { n, db: (preko > 0 ? -9 : -7) - n * 0.3, kasni: kad - sada, strana });
    if (duplo) m.pusti('kovanica', { n: Math.min(vrh, n + 2), db: -13, kasni: kad - sada + 0.045, strana: -strana });
  }

  private pad(m: Mjesalica, o: Hit): void {
    const ime = MATERIJAL[o.type], tezak = o.type === 'tramvaj' || o.type === 'autobus' || o.type === 'ralica';
    m.stisaj(-30, 0.5, 0.5);
    m.pusti(ime, { db: 7, visina: tezak ? 0.82 : nasumce(0.95, 1.06) });
    m.pusti('joj', { db: 0, kasni: 0.1 });
    if (ime !== 'pad-lim') m.pusti('kotrljanje', { db: -1, kasni: 0.26 });
    if (o.type === 'tramvaj') m.pusti('tramvaj', { db: -3, kasni: 0.3 });
    if (S_ALARMOM.has(o.type) && Math.random() < 0.6) m.pusti('alarm', { db: -10, kasni: 0.8 });
    else m.pusti('pao', { db: -3, kasni: 1.05 });
  }

  /** Velika strmina počinje za `zaS` sekundi: zvuk se penje tačno do preloma, pa propadne. */
  strmina(zaS: number): void {
    const m = this.m;
    if (!m) return;
    const t = clamp(zaS, 0, 2);
    this.strminaKad = m.sada + t;
    if (t > 0.25) m.pusti('uzlet', { db: 3, kasni: Math.max(0, t - UZLET_S), od: Math.max(0, UZLET_S - t) });
    m.pusti('propast', { db: 8, kasni: t });
    m.pusti('iju', { db: -2, kasni: t + 0.1, visina: nasumce(0.96, 1.05) });
  }

  /** Jedan kadar vožnje. `iznad` = redom po `s` sve što prelazi preko staze. */
  kadar(dt: number, c: RideState, level: Level, f: TrackPoint, iznad: readonly Iznad[]): void {
    const m = this.m;
    if (!m) return;
    if (c.phase === 'start') this.pracka(m, c);
    else if (c.phase === 'voznja') {
      this.prolazi(m, c, level, iznad);
      this.najave(m, c, level);
      for (const p of ['magnet', 'duplo', 'cilim'] as const) {
        // pojačanje ističe: tri otkucaja, zajedno s ikonom koja treperi
        const n = c[p] > 0 && c[p] < 1.5 ? Math.ceil(c[p] / 0.5) : 0;
        if (n && n !== this.otkucaja[p]) m.pusti('otkucaj', { db: -7, visina: 1 + (3 - n) * 0.12 });
        this.otkucaja[p] = n;
      }
      if (c.ramp >= 0 && c.ramp !== this.rampa) m.pusti('rampa', { db: 0, visina: clamp(c.v / 28, 0.8, 1.25) });
      if (c.ramp >= 0) this.sRampe = true;
      else if (!c.air) this.sRampe = false;
      this.rampa = c.ramp;
    }

    this.doTakta -= dt;
    if (this.doTakta > 0) return;
    this.doTakta = TAKT;
    const zrak = c.air || c.cilim > 0 || c.ramp >= 0;
    const s: SlojeviVoznje = slojevi({
      faza: c.phase, v: c.v, strmina: clamp((f.grade - STRM_OD) / (STRM_DO - STRM_OD), 0, 1), zrak,
      rez: clamp(-c.xv / 7 - f.curvature * c.v * 1.6, -1.3, 1.3), nasip: c.wall ? Math.sign(c.x) : 0,
      ubrzanje: c.boost > 0, raketa: c.raketa > 0 || (c.sled.rocket > 0 && c.time < c.sled.rocket && c.boost > 0),
      magnet: c.magnet > 0, cilim: c.cilim > 0, pracka: c.pull,
    }, c.sled.id);
    // led u zraku nestane odmah; ostalo se pretapa
    for (const [ime, sloj] of Object.entries(s) as [Petlja, NonNullable<SlojeviVoznje[Petlja]>][]) m.petlja(ime, sloj, zrak || c.phase === 'pad' ? 0.025 : 0.06);
    if (this.svijet) m.petlja(`svijet-${this.svijet}`, { a: c.phase === 'voznja' ? OKOLINA_VOZNJA : OKOLINA_START }, 0.5);
  }

  /** Mapa i garaža: samo tiha okolina, sve iz vožnje utihne. */
  mirno(dt: number): void {
    const m = this.m;
    if (!m) return;
    this.doTakta -= dt;
    if (this.doTakta > 0) return;
    this.doTakta = 0.2;
    for (const p of [...VOZNJA, ...RIJETKO]) m.petlja(p, { a: 0 });
    if (this.sanke) m.petlja(`sanke-${this.sanke}`, { a: 0 });
    if (this.svijet) m.petlja(`svijet-${this.svijet}`, { a: this.ekran === 'mapa' ? OKOLINA_MAPA : OKOLINA_MAPA * 0.4 }, 0.6);
  }

  /** Guma škripi dok se zateže, a na 90 % zazvoni: savršen start se čuje i bez gledanja u brojku. */
  private pracka(m: Mjesalica, c: RideState): void {
    const p = c.pull;
    if (p === 0 && this.zatezanje > 0.02) m.pusti('prazno', { db: -5 });
    if (Math.abs(p - this.zatezanje) > 0.07 || p === 0) {
      if (p > this.zatezanje) m.pusti('skripa', { n: Math.floor(p * 3.99), db: -13 + 7 * p, visina: nasumce(0.92, 1.08) });
      this.zatezanje = p;
    }
    const spremno = p >= 0.9 && !c.slipped;
    if (spremno && !this.spremno) m.pusti('spremno', { db: -4 });
    this.spremno = spremno;
  }

  /** Prepreke koje promaknu pored uha i lukovi iznad glave. */
  private prolazi(m: Mjesalica, c: RideState, level: Level, iznad: readonly Iznad[]): void {
    const brz = clamp((c.v - 9) / 24, 0, 1.2);
    let blizu = PROLAZ_M, strana = 0;
    const list = level.obstacles;
    for (; this.prepreka < list.length && list[this.prepreka].s < c.s; this.prepreka++) {
      const o = list[this.prepreka], d = Math.abs(o.x - c.x) - o.hw;
      if (c.h > o.h + 1.4 || d >= blizu) continue;
      blizu = Math.max(0, d);
      strana = Math.sign(o.x - c.x) || 1;
    }
    if (strana) {
      const k = 1 - blizu / PROLAZ_M;
      m.pusti('vus', { db: -13 + 9 * k + 5 * brz, visina: 0.78 + 0.35 * brz + 0.12 * k, strana: strana * 0.75 });
    }
    // zvuk je najjači 0,12 s poslije početka, pa krene malo prije prolaza
    let ispod: Iznad | null = null;
    for (; this.kapija < iznad.length && iznad[this.kapija].s < c.s + c.v * 0.12; this.kapija++) if (iznad[this.kapija].s > c.s - 4) ispod = iznad[this.kapija];
    if (ispod) m.pusti('kapija', { db: -8 + 8 * brz + ispod.db, visina: 0.8 + 0.35 * brz });
  }

  /** Vozila i skijaši koji prelaze stazu jave se prije nego što Pahuljko stigne. */
  private najave(m: Mjesalica, c: RideState, level: Level): void {
    level.movers.forEach((o, i) => {
      const d = o.s - c.s;
      if (d < 4 || d > Math.max(30, c.v * NAJAVA_S) || this.najavljeni.has(i)) return;
      this.najavljeni.add(i);
      const [ime, db] = NAJAVA[o.type];
      m.pusti(ime, { db, strana: clamp(moverX(o, c.clock) / 14, -0.8, 0.8), visina: nasumce(0.97, 1.03) });
    });
  }
}

