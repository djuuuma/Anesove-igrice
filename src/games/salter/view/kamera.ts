import * as THREE from 'three';
import { RASPORED, SALTERI, type Pogled, type Rub } from '../ugovor';
import type { Vidljiv } from './gradnja';

const K = RASPORED.KORAK_SALTERA;
/** Pola širine otvora u pregradi stola. */
const OTVOR = 4.6;
/** Kadar stola i kadar jednog šaltera (pomak od njegovog x). */
const STO = { p: new THREE.Vector3(0, 8.7, 14.4), c: new THREE.Vector3(0, 2.15, -1.2), fov: 39 };
/** Isti sto kad je otvorena fascikla: malo mjesta, pa se kamera spusti na papir i pečat. */
const STO_NISKO = { c: new THREE.Vector3(0.05, 1.35, -1.2), fov: 32 };
const SALTER = { p: new THREE.Vector3(0, 6.9, 15.2), c: new THREE.Vector3(0, 3.6, -2.4), fov: 38 };
/** Kadar je složen za ovaj odnos širine i visine; na užem se kamera otvori. */
const ODNOS = 0.8;

/** Kadar prostora koji nije kancelarija; na užem ekranu se otvori kao i ostali. */
export interface Kadar {
  p: THREE.Vector3;
  c: THREE.Vector3;
  fov: number;
  /** Najmanja pola-visina kadra (tangens): na niskom ekranu se radije odmakne nego da nekoga odsiječe. */
  visina?: number;
}

const glatko = (t: number) => t * t * (3 - 2 * t);

/** Od ove udaljenosti se susjedni kadar crta samo djelimično, i to dok kadar nije širi od `POLA_NAJVISE`. */
const SUSJED = 12.5;
const POLA_NAJVISE = 14.5;

/**
 * Šta se u nekoj prostoriji vidi iz susjednog kadra: ono što nije van ekrana i što ne krije bliži stub.
 * @param strana 1 = kamera je desno, -1 = lijevo; otvor je širok 2 × `pola` na dubini `z`.
 */
export const izSusjeda = (strana: 1 | -1, pola: number, z: number): Vidljiv => (x0, x1, z0, z1) => {
  const dalje = strana > 0 ? x1 : -x0;
  const blize = strana > 0 ? x0 : -x1;
  if (dalje < SUSJED - (POLA_NAJVISE / 18.4) * (SALTER.p.z - z0 + 2.5) - 0.5) return false;
  return z1 >= z || blize < SUSJED - ((SUSJED - pola) * (SALTER.p.z - z1)) / (SALTER.p.z - z) + 0.3;
};

/** Kamera klizi duž šaltera i uvijek sjedne na jedan od devet kadrova. */
export class Kamera {
  readonly kam = new THREE.PerspectiveCamera(39, 0.5, 0.5, 170);
  /** Trenutni i ciljni položaj duž šaltera. */
  x = 0;
  private v = 0;
  private cilj = 0;
  private vuce = false;
  private x0 = 0;
  private zadnjiX = 0;
  private trzaj = 0;
  private w = 390;
  private h = 844;
  /** Slobodna visina i gornji rub (px): meko prate cilj, jer se fascikla otvara i zatvara. */
  private s = 0;
  private gore = 0;
  private sCilj = 844;
  private goreCilj = 0;
  private naPiksel = 0.02;
  private c = new THREE.Vector3();
  private drugi: Kadar | null = null;

  /** Dvorana ili dugi sto umjesto kancelarije; `null` vraća na sto. Bez klizanja. */
  postaviKadar(k: Kadar | null) {
    this.drugi = k;
    this.skoci('sto');
    this.projekcija();
  }

  get pogled(): Pogled {
    const n = this.naIzletu ? 0 : Math.round(this.cilj / K);
    return n <= 0 ? 'sto' : SALTERI[Math.min(SALTERI.length, n) - 1]!;
  }

  /** Miruje li kamera na stolu (samo tada se pečatira). */
  get naStolu(): boolean {
    return this.cilj === 0 && Math.abs(this.x) < K * 0.3;
  }

  static xOd(p: Pogled): number {
    return p === 'sto' ? 0 : (SALTERI.indexOf(p) + 1) * K;
  }

  velicina(w: number, h: number, rub: Rub) {
    this.sCilj = Math.max(120, h - rub.gore - rub.dolje);
    this.goreCilj = rub.gore;
    // Prvi prikaz i promjena ekrana su odmah; samo rub okvira se pomjera meko.
    if (!this.s || w !== this.w || h !== this.h) {
      this.s = this.sCilj;
      this.gore = this.goreCilj;
    }
    this.w = w;
    this.h = h;
    this.projekcija();
  }

  /** 0 = kadar je visok, 1 = okvir pokriva skoro pola ekrana. */
  private get nisko(): number {
    return glatko(Math.min(1, Math.max(0, (0.7 - this.s / this.h) / 0.17)));
  }

  /** Slobodni dio platna u pikselima (za tamne rubove). */
  get slobodno(): { gore: number; visina: number } {
    return { gore: this.gore, visina: this.s };
  }

  /** Pola širine kadra na dubini pregrade: po tome se zna koji se šalteri vide. */
  get pola(): number {
    return (this.naPiksel * this.w) / 2;
  }

  /** Ulazi li u kadar nešto što se na dubini `z` pruža od `x0` do `x1` (uz malu rezervu). */
  vidi(x0: number, x1: number, z: number): boolean {
    const h = (this.pola / 18.4) * (this.kam.position.z - z + 2.5) + 0.5;
    return x1 > this.x - h && x0 < this.x + h;
  }

  /** Isto, ali za ono iza pregrade: vidi se samo kroz njen otvor. */
  krozOtvor(x0: number, x1: number, z: number): boolean {
    const p = this.kam.position;
    const k = (p.z - z) / (p.z - RASPORED.PULT_Z);
    return this.vidi(x0, x1, z) && x1 > p.x + (-OTVOR - p.x) * k && x0 < p.x + (OTVOR - p.x) * k;
  }

  /** S koje strane se gleda prostorija čija je sredina na `x`: 1 desno, -1 lijevo, 0 = crtaj cijelu. */
  strana(x: number): 1 | -1 | 0 {
    const d = this.x - x;
    return this.pola > POLA_NAJVISE || Math.abs(d) < SUSJED ? 0 : d > 0 ? 1 : -1;
  }

  /** Klizi li kamera: tada se smije mijenjati ono što bi se u mirnom kadru primijetilo. */
  get klizi(): boolean {
    return this.vuce || Math.abs(this.v) > 1.5;
  }

  /** Pomjera li se kadar (klizanje, udarac, otvaranje fascikle); lagano disanje se ne računa. */
  get miceSe(): boolean {
    return this.vuce || this.v !== 0 || this.trzaj > 0.02 || this.s !== this.sCilj || Math.abs(this.gore - this.goreCilj) > 0.4;
  }

  /** Koliko brzo klizi (jedinice u sekundi). */
  get brzina(): number {
    return Math.abs(this.v);
  }

  private projekcija() {
    const o = this.w / this.s;
    const t = glatko(Math.min(1, Math.max(0, this.x / K)));
    const sto = STO.fov + (STO_NISKO.fov - STO.fov) * this.nisko;
    const osn = this.drugi?.fov ?? sto + (SALTER.fov - sto) * t;
    const tg = Math.max(this.drugi?.visina ?? 0, Math.tan((osn * Math.PI) / 360) * Math.max(1, ODNOS / o));
    this.kam.fov = (Math.atan(tg) * 360) / Math.PI;
    this.kam.aspect = o;
    // Slobodni dio ekrana (između gornjeg i donjeg okvira) je cijeli kadar; ostatak platna ga produži.
    this.kam.setViewOffset(this.w, this.s, 0, -this.gore, this.w, this.h);
    this.naPiksel = (2 * 18.4 * tg) / this.s;
  }

  idiNa(p: Pogled) {
    this.naIzletu = false;
    this.cilj = Kamera.xOd(p);
    this.vuce = false;
  }

  /** Bez klizanja (pri prvom prikazu). */
  skoci(p: Pogled) {
    this.idiNa(p);
    this.x = this.cilj;
    this.v = 0;
  }

  prevuci(dx: number, faza: 'pocetak' | 'pomak' | 'kraj') {
    if (faza === 'pocetak') {
      this.naIzletu = false;
      this.vuce = true;
      this.x0 = this.x + dx * this.naPiksel;
      this.zadnjiX = this.x;
      return;
    }
    let x = this.x0 - dx * this.naPiksel;
    // Na krajevima se opire.
    const kraj = SALTERI.length * K;
    if (x < 0) x = -Math.sqrt(-x) * 1.1;
    else if (x > kraj) x = kraj + Math.sqrt(x - kraj) * 1.1;
    this.x = x;
    if (faza === 'kraj') {
      this.vuce = false;
      const od = Math.round(this.cilj / K);
      let n = Math.round((this.x + this.v * 0.2) / K);
      // Kratak odlučan potez uvijek pređe bar jedan šalter.
      if (n === od && Math.abs(this.v) > 14) n += Math.sign(this.v);
      this.cilj = Math.min(SALTERI.length, Math.max(0, n)) * K;
    }
  }

  /** Kratak izlet do šaltera koji se otvara; `pogled` ostaje „sto“ jer igrač nije otišao. */
  izlet(p: Pogled | null) {
    this.naIzletu = p !== null;
    this.cilj = p ? Kamera.xOd(p) : 0;
  }
  naIzletu = false;

  /** Podrhtavanje (0–1). */
  udarac(j: number) {
    this.trzaj = Math.min(1.4, Math.max(this.trzaj, j));
  }

  crtaj(dt: number, t: number) {
    if (dt > 0) {
      if (this.vuce) {
        const v = (this.x - this.zadnjiX) / dt;
        this.v += (v - this.v) * Math.min(1, dt * 18);
        this.zadnjiX = this.x;
      } else {
        // Opruga s brzinom iz prsta, pa se klizanje može prekinuti u svakom trenutku.
        const koraka = Math.max(1, Math.ceil(dt / 0.012));
        const h = dt / koraka;
        for (let i = 0; i < koraka; i++) {
          this.v += ((this.cilj - this.x) * 78 - this.v * 16.5) * h;
          this.x += this.v * h;
        }
        if (Math.abs(this.cilj - this.x) < 0.002 && Math.abs(this.v) < 0.01) {
          this.x = this.cilj;
          this.v = 0;
        }
      }
    }
    const q = 1 - Math.exp(-dt * 11);
    this.s += (this.sCilj - this.s) * q;
    this.gore += (this.goreCilj - this.gore) * q;
    if (Math.abs(this.sCilj - this.s) < 0.4) this.s = this.sCilj;
    this.trzaj = Math.max(0, this.trzaj - dt * 5.5);
    const s = glatko(Math.min(1, Math.max(0, this.x / K)));
    const tr = this.trzaj * this.trzaj * 0.085;
    const dise = Math.sin(t * 0.42) * 0.07;
    const p = this.kam.position;
    p.lerpVectors(STO.p, SALTER.p, s);
    p.x = this.x;
    if (this.drugi) p.copy(this.drugi.p);
    p.x += dise + Math.sin(t * 71) * tr;
    p.y += Math.sin(t * 0.63) * 0.05 + Math.sin(t * 83 + 1) * tr * 1.5;
    // Dok kamera klizi, malo se odmakne i nagne u smjeru kretanja.
    const brz = Math.min(1, Math.abs(this.v) / 60);
    p.z += brz * 1.1;
    this.c.lerpVectors(STO.c, STO_NISKO.c, this.nisko).lerp(SALTER.c, s);
    this.c.x = this.x;
    if (this.drugi) this.c.copy(this.drugi.c);
    this.c.x += dise * 0.3 + Math.max(-1.2, Math.min(1.2, this.v * 0.02));
    this.c.y += tr * Math.sin(t * 64) * 0.8;
    this.kam.lookAt(this.c);
    this.projekcija();
    this.kam.updateMatrixWorld();
  }
}
