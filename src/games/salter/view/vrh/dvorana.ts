import * as THREE from 'three';
import { CLANOVI, type ClanId, type Lik, type Pogodak, type Signal, type Stanje, type StanjeSjednice, type TackaScene } from '../../ugovor';
import { PREDSJEDNISTVO, VRH_NATPISI } from '../../tekst';
import { Atlas, Gradnja } from '../gradnja';
import { emajl } from '../natpisi';
import type { Komadi } from '../poslovi';
import { dzezva, M, zastava } from '../predmeti';
import { podloga, zastavaBiH } from '../prostor/ured';
import { SERIF } from '../sto/list';
import { Lutka, type CrtajDio } from '../sto/lutka';
import type { Papir } from '../sto/papir';
import { Instrumenti } from './instrumenti';
import { dovedi, glatko, izmedju, pocisti, type OkoVrha, type ProstorVrha, type SvjetloProstora } from './prostor';

/** Gdje član sjedi i gdje je njegov instrument. */
const CLAN = { x: [-4.65, 0, 4.65], z: -9 } as const;
const PULTIC = { x: [-3.78, 0, 3.78], z: -4.4 } as const;
/** Sredina brojčanika u odnosu na pultić, poluprečnik i koliko je nagnut prema igraču. */
const BROJCANIK = { y: 1.02, z: -0.3, r: 1.62, nagib: -0.28 } as const;
const VRH_BROJCANIKA = [BROJCANIK.y + Math.cos(BROJCANIK.nagib) * 1.78, BROJCANIK.z + Math.sin(BROJCANIK.nagib) * 1.78] as const;
/** Mangala s džezvom na pultiću, i članova šoljica (nju drži on sam). */
const MANGAL = { x: 1.3, y: 0.42, z: 0.5 } as const;
const SOLJA = { x: -1.56, y: 0.75, z: 2.3 } as const;
const ZID_Z = -13;

const ORAH = '#b8917c';
const TAMNO = '#7c5a4a';
const KOZA = '#22365c';

/* ───────────── Pokretni dijelovi (jedan poziv crtanja) ───────────── */

const zvono: CrtajDio = (g) => {
  g.tok('metal', [[0.44, 0], [0.45, 0.05], [0.37, 0.2], [0.3, 0.42], [0.14, 0.56], [0.07, 0.6]], 0, 0, 0, { boja: '#f0c668', tama: 0.1 }, 20, 2);
  g.tok('orah', [[0.06, 0.58], [0.1, 0.72], [0.07, 0.86], [0.12, 1.02], [0, 1.1]], 0, 0, 0, { sara: 6 }, 12, 2);
};
/** Žar pod džezvom: tamni kad je kafa daleko, a užari se kad je gotova. */
const zar: CrtajDio = (g) => g.obruc('svijetli', 0.4, 0.075, 0, 0, 0, { boja: '#ffffff', rx: Math.PI / 2, tama: 0 }, 20, 6);
/** Vrh je u ishodištu. */
const olovka = (boja: string, metal: boolean): CrtajDio => (g) => {
  g.valj('mat', 0.1, 0.015, 0.34, 0, 0.17, 0, { boja: metal ? M.mesing : '#efd6ae', tama: 0 }, 8);
  g.valj(metal ? 'metal' : 'sat', 0.12, 0.1, 2.1, 0, 1.36, 0, { boja, tama: 0 }, 8);
  g.valj('metal', 0.13, 0.13, 0.16, 0, 2.42, 0, { boja: M.mesing, tama: 0 }, 8);
};
const krug: CrtajDio = (g) => g.obruc('svijetli', 0.62, 0.045, 0, 0, 0, { boja: '#d01a10', rx: Math.PI / 2, tama: 0, s: [1.25, 1, 1] }, 26, 4);
const zapeta: CrtajDio = (g) => g.cijev('svijetli', [[0.04, 0, -0.16], [0.1, 0, 0.02], [0.02, 0, 0.2], [-0.1, 0, 0.34]], 0.075, { boja: '#d01a10', tama: 0 }, 8, 5);
/** Tri potpisa, svaki drugačiji i svi nečitki; rastu od lijevog kraja (x = 0). */
const POTPISI: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0], [0.16, -0.34], [0.26, 0.06], [0.44, -0.2], [0.58, 0.05], [0.8, -0.13], [1, 0.03], [1.4, -0.05], [1.85, -0.1]],
  [[0, -0.1], [0.12, 0.1], [0.3, -0.38], [0.4, 0.1], [0.62, -0.16], [0.72, 0.05], [0.95, -0.24], [1.1, 0.06], [1.75, 0.02]],
  [[0, -0.24], [0.22, -0.28], [0.14, 0.1], [0.4, -0.1], [0.55, 0.06], [0.78, -0.3], [0.9, 0.08], [1.2, -0.06], [1.9, -0.18]],
];
const potpis = (n: number): CrtajDio => (g) => g.cijev('sat', POTPISI[n]!.map(([x, z]) => [x, 0, z] as const), 0.024, { boja: '#152f86', tama: 0 }, 40, 4);

const D = { zvono: 0, dzezva: 1, zar: 4, olovka: 7, krug: 8, zapeta: 9, pero: 10, potpis: 13 } as const;
const DIJELOVI: readonly CrtajDio[] = [
  zvono, dzezva, dzezva, dzezva, zar, zar, zar, olovka('#c0261c', false), krug, zapeta,
  olovka('#1a1716', true), olovka('#1a1716', true), olovka('#1a1716', true), potpis(0), potpis(1), potpis(2),
];
/** Gdje na papiru počinje koji potpis (koordinate lista) i gdje je zapeta koju svi ispravljaju. */
const RED_POTPISA = [[-1.9, 1.42], [-1.9, 1.9], [-1.9, 2.38]] as const;
const ZAPETA = [0.62, -0.25] as const;

/** Sjednica bez pečata: list ode članu na ispravku i vrati se. */
interface Ispravka { sta: 'zapeta'; n: number; t: number; T: number; p: Papir | null }
/** Tri potpisa, pa svečani pečat. */
interface Potpisivanje { sta: 'potpis'; t: number; p: Papir | null; udareno: boolean }

const KRAJ_POTPISA = 2.75;
/** Koliko novom listu treba da legne poslije pečata (s). */
const CEKA_LIST = 0.7;

/** Dvorana Predsjedništva: tri člana, tri igle i jedan papir. */
export class Dvorana implements ProstorVrha {
  readonly faza = 'sjednica';
  readonly kancelarija = false;
  readonly sto = true;
  readonly grupa = new THREE.Group();
  readonly kadar = { p: new THREE.Vector3(0, 9, 14.6), c: new THREE.Vector3(0, 2.45, -1.2), fov: 41 };
  readonly svjetlo: SvjetloProstora = {
    kljucno: { boja: '#ffe6c4', jacina: 1.25, smjer: [-0.4, 0.85, 0.5] },
    nebo: { gore: '#d8c4a8', dolje: '#3a2016', jacina: 0.62 },
    lampa: { p: [-3.4, 9.5, 4.2], c: [-0.4, 0, 2.4], boja: '#ffdcaa', jacina: 210, ugao: 0.66 },
    lice: { p: new THREE.Vector3(0, 11, 4), c: new THREE.Vector3(0, 3.7, CLAN.z), boja: '#ffe4c0', jacina: 420, ugao: 0.62 },
    odrazi: 0.35,
  };
  private atlas = new Atlas(1024, 640, 1);
  private likovi: Lik[] = [];
  private instrumenti: Instrumenti;
  private lutka!: Lutka;
  private pauza!: THREE.Group;
  private s: StanjeSjednice | null = null;
  /** Igla na ekranu: predviđa kretanje između dva koraka jezgra (100 ms), pa ne kasni. */
  private igle = CLANOVI.map(() => ({ x: 0.5, zadnja: 0.5, v: 0, od: 0, dobro: 1, sad: 0, siri: [0.36, 0.64], predsjedava: 0, zastoj: 0 }));
  private gdjeZvono = 0;
  private odakleZvono = 0;
  private skokZvona = 1;
  private zvoni = 0;
  /** Vrijeme u predstavi s kafom; ≥ 1 = džezva je na mangalu. */
  private pije = [9, 9, 9];
  private puna = [1, 1, 1];
  private poskok = [0, 0, 0];
  private odPare = 0;
  private odVolje = 0;
  private predstava: Ispravka | Potpisivanje | null = null;
  private potpisano = false;
  /** List s crvenom ispravkom; nosi je dok ne ode na hrpu. */
  private ispravljen: { p: Papir; broj: number } | null = null;
  private pauzaV = 0;
  /** Krug je upravo gotov, a zapeta koja stiže s njim je na novom listu: prvo neka on dođe. */
  private novKrug = false;
  /** Saglasnost je već od prije: pečat padne tek kad se igrač snađe. */
  private pecatZa = 0;

  constructor(private o: OkoVrha) {
    this.instrumenti = new Instrumenti(PULTIC.x.map((x) => MAT.clone().compose(
      V.set(x, BROJCANIK.y, PULTIC.z + BROJCANIK.z + 0.02), Q.setFromEuler(E.set(BROJCANIK.nagib, 0, 0)), V2.setScalar(BROJCANIK.r),
    ).clone()));
  }

  *gradi(): Komadi {
    const { mat, grijanje } = this.o;
    const g = new Gradnja(mat, this.atlas);
    yield* prostorija(g);
    PULTIC.x.forEach((x, n) => g.na(x, 0, PULTIC.z, 0, () => pultic(g, PREDSJEDNISTVO[CLANOVI[n]!].ime)));
    yield;
    this.grupa.add(yield* g.slozi());
    this.lutka = yield* Lutka.napravi(mat, DIJELOVI);
    for (let n = 0; n < CLANOVI.length; n++) this.lutka.boja(D.dzezva + n, BOJA.setRGB(2.1, 1.9, 1.7));
    const z = new Gradnja(mat, this.atlas);
    tablicaPauze(z);
    this.pauza = yield* z.slozi(false);
    this.pauza.visible = false;
    this.grupa.add(this.instrumenti.mreza, this.lutka.mreza, this.pauza);
    yield* grijanje.zagrij(this.grupa);
    yield* this.o.pecat.pripremiSvecani(grijanje);
    for (let n = 0; n < CLANOVI.length; n++) {
      const lik = yield* dovedi(this.o, `clan-${CLANOVI[n]!}`, n, true);
      this.likovi.push(lik);
      lik.grupa.position.set(CLAN.x[n]!, 0, CLAN.z);
      lik.grupa.rotation.y = -CLAN.x[n]! * 0.045;
      lik.gledaj(this.o.otisak);
      this.grupa.add(lik.grupa);
      yield true;
    }
  }

  udji(s: Stanje) {
    const v = s.vrh as StanjeSjednice;
    const { hrpe } = this.o;
    hrpe.postavi(3 + v.pecata);
    hrpe.hrpa(0);
    this.o.pecat.svecani(true);
    this.s = null;
    this.primijeni(s);
    CLANOVI.forEach((c, n) => {
      const x = v.clanovi[c];
      Object.assign(this.igle[n]!, { x: x.igla, zadnja: x.igla, v: 0, siri: [x.od, x.do], predsjedava: c === v.predsjedava ? 1 : 0 });
      this.puna[n] = x.kafa;
    });
    this.gdjeZvono = this.odakleZvono = CLANOVI.indexOf(v.predsjedava);
    this.potpisano = v.saglasni;
    this.pecatZa = v.saglasni ? 0.9 : 0;
  }

  izadji() {
    this.o.pecat.svecani(false);
    const p = this.predstava?.p;
    if (p) this.o.papiri.vrati(p);
    this.predstava = this.ispravljen = null;
  }

  primijeni(st: Stanje) {
    if (st.vrh?.faza !== 'sjednica') return;
    const s = st.vrh;
    const prije = this.s;
    this.s = s;
    if (prije?.clanovi === s.clanovi) return;
    CLANOVI.forEach((c, n) => {
      const q = this.igle[n]!;
      const x = s.clanovi[c].igla;
      const d = x - q.zadnja;
      // Skok (kafa) nije brzina.
      q.v = q.od > 0.02 && Math.abs(d) < 0.15 ? d / Math.max(0.05, q.od) : 0;
      q.zadnja = x;
      q.od = 0;
      if (prije && s.clanovi[c].kafa >= 1 && prije.clanovi[c].kafa < 1) this.poskok[n] = 1;
    });
  }

  signal(s: Signal) {
    for (const l of this.likovi) l.signal(s);
    if (s.tip !== 'sjednica') return;
    const n = s.clan ? CLANOVI.indexOf(s.clan) : -1;
    if (s.sta === 'rotacija') {
      this.odakleZvono = this.gdjeZvono;
      this.gdjeZvono = CLANOVI.indexOf(this.s?.predsjedava ?? CLANOVI[0]);
      this.skokZvona = 0;
    } else if (s.sta === 'krug' || s.sta === 'pocetak') {
      this.zvoni = 1;
      this.novKrug = s.sta === 'krug';
      // Gotov krug se odnese, da hrpa ne sakrije pločice.
      if (this.novKrug) this.o.hrpe.postavi(3);
    }
    else if (s.sta === 'kafa' && n >= 0) this.pije[n] = 0;
    else if (s.sta === 'zapeta' && n >= 0) {
      const T = (this.s?.zastoj?.ukupnoMs ?? 1200) / 1000;
      const stize = this.novKrug ? CEKA_LIST : 0;
      // Pečat ipak padne, ali papira pod njim više nema.
      if (!stize) this.o.pecat.udari();
      this.predstava = { sta: 'zapeta', n, t: -stize, T: T - stize - 0.08, p: stize ? null : this.o.papiri.posudi() };
    } else if (s.sta === 'saglasni') {
      this.zvoni = 1;
      this.predstava = { sta: 'potpis', t: -0.5, p: null, udareno: false };
    }
  }

  get miceSe(): boolean {
    return this.predstava !== null || this.skokZvona < 1 || this.pije.some((t) => t < 1) || this.poskok.some((x) => x > 0) || (this.pauzaV > 0.01 && this.pauzaV < 0.99);
  }

  crtaj(dt: number, t: number) {
    const s = this.s;
    if (!s) return;
    this.novKrug = false;
    if (this.pecatZa > 0 && (this.pecatZa -= dt) <= 0) this.o.svecaniPecat();
    const sad = !s.zastoj && !s.saglasni && CLANOVI.every((c) => s.clanovi[c].uZelenom);
    const meko = (k: number) => 1 - Math.exp(-dt * k);
    this.odVolje += dt;
    CLANOVI.forEach((c, n) => {
      const q = this.igle[n]!;
      const x = s.clanovi[c];
      q.od += dt;
      const cilj = Math.min(1, Math.max(0, q.zadnja + q.v * Math.min(0.12, q.od)));
      q.x += (cilj - q.x) * meko(22);
      q.dobro += ((x.uZelenom ? 1 : 0) - q.dobro) * meko(40);
      q.sad += ((sad ? 1 : 0) - q.sad) * meko(14);
      q.predsjedava += ((c === s.predsjedava ? 1 : 0) - q.predsjedava) * meko(6);
      q.zastoj += ((s.zastoj?.clan === c ? 1 : 0) - q.zastoj) * meko(12);
      q.siri[0]! += (x.od - q.siri[0]!) * meko(6);
      q.siri[1]! += (x.do - q.siri[1]!) * meko(6);
      this.instrumenti.postavi(n, {
        igla: q.x + Math.sin(t * 31 + n * 2) * 0.0025, od: q.siri[0]!, do: q.siri[1]!, dobro: q.dobro, predsjedava: q.predsjedava,
        zastoj: q.zastoj, sad: q.sad * (0.8 + 0.2 * Math.sin(t * 9)),
      });
      const lik = this.likovi[n];
      if (!lik) return;
      if (this.odVolje > 0.25) {
        const van = Math.max(0, x.od - x.igla, x.igla - x.do);
        lik.raspolozenje(s.saglasni || x.uZelenom ? 1 : Math.max(0, 0.6 - van * 2));
      }
      lik.zivi(dt);
    });
    if (this.odVolje > 0.25) this.odVolje = 0;
    this.zvonce(dt, t);
    this.kafe(dt, s);
    this.tablica(dt, s);
    this.odigraj(dt, t);
  }

  /** Zvonce stoji na instrumentu predsjedavajućeg, a pri smjeni preskoči do sljedećeg. */
  private zvonce(dt: number, t: number) {
    this.zvoni = Math.max(0, this.zvoni - dt * 0.9);
    if (this.skokZvona < 1) {
      this.skokZvona = Math.min(1, this.skokZvona + dt / 0.62);
      if (this.skokZvona === 1) this.zvoni = 1;
    }
    const e = glatko(this.skokZvona);
    const x = PULTIC.x[this.odakleZvono]! + (PULTIC.x[this.gdjeZvono]! - PULTIC.x[this.odakleZvono]!) * e;
    const luk = Math.sin(e * Math.PI);
    this.lutka.postavi(D.zvono, x, VRH_BROJCANIKA[0] + luk * 1.5, PULTIC.z + VRH_BROJCANIKA[1] - 0.06, luk * 0.3, 0, Math.sin(t * 34) * 0.32 * this.zvoni + luk * 0.4, 0.86);
  }

  /** Kafa se grije na mangalu; na dodir džezva skoči do članove šoljice, nalije i vrati se na žar. */
  private kafe(dt: number, s: StanjeSjednice) {
    this.odPare += dt;
    const para = this.odPare > 0.2;
    if (para) this.odPare = 0;
    CLANOVI.forEach((c, n) => {
      const k = s.clanovi[c].kafa;
      const f = (this.pije[n] = Math.min(9, this.pije[n]! + dt / 0.95));
      const q = (this.poskok[n] = Math.max(0, this.poskok[n]! - dt * 1.8));
      this.puna[n]! += ((f < 1 ? 0 : k) - this.puna[n]!) * Math.min(1, dt * 7);
      const zar = this.puna[n]!;
      const x0 = PULTIC.x[n]! + MANGAL.x;
      const y0 = MANGAL.y + 0.3;
      const z0 = PULTIC.z + MANGAL.z;
      const e = f < 0.34 ? glatko(f / 0.34) : f < 0.66 ? 1 : 1 - glatko((f - 0.66) / 0.34);
      const lije = glatko(izmedju(f, 0.3, 0.42)) * (1 - glatko(izmedju(f, 0.58, 0.7)));
      const x = x0 + (CLAN.x[n]! + SOLJA.x + 0.55 - x0) * e;
      const y = y0 + (2.05 - y0) * e + Math.sin(Math.min(1, f) * Math.PI) * 1.3 + Math.abs(Math.sin(q * 11)) * q * 0.45;
      const z = z0 + (CLAN.z + SOLJA.z - z0) * e;
      // Kad provri, zaigra na žaru.
      const vri = k >= 1 && f >= 1 ? Math.sin(this.odVolje * 60 + n) * 0.02 : 0;
      this.lutka.postavi(D.dzezva + n, x, y, z, 0, -0.35, lije * 1.05 + vri + Math.sin(q * 22) * q * 0.2, 0.62);
      this.lutka.postavi(D.zar + n, x0, MANGAL.y + 0.24, z0, 0, 0, 0, 1);
      this.lutka.boja(D.zar + n, BOJA.copy(HLADAN).lerp(VREO, zar * zar).multiplyScalar(0.7 + zar * 0.8));
      if (para && (k >= 1 || lije > 0.2) && !s.saglasni) for (let i = 0; i < 2; i++) this.o.cestice.dodaj({
        x: x + (Math.random() - 0.5) * 0.3, y: y + 0.8, z, vx: (Math.random() - 0.5) * 0.2, vy: 0.95, vz: 0.3,
        boja: PARA, a: 0.4, v0: 0.26, v1: 1.1, zivot: 1.6, tezina: -0.06, mirno: true,
      });
      if (lije > 0.4) this.o.cestice.dodaj({
        x: x - 0.38, y: y + 0.55, z: z + 0.1, vx: -0.3, vy: -0.4, vz: 0, boja: KAFA, a: 1, v0: 0.14, v1: 0.1, zivot: 0.3, tezina: 12,
      });
    });
  }

  /** „Pauza“ iskoči ispred instrumenta onoga ko ju je zatražio. */
  private tablica(dt: number, s: StanjeSjednice) {
    const z = s.zastoj;
    const da = z?.zbog === 'pauza';
    this.pauzaV = Math.min(1, Math.max(0, this.pauzaV + (da ? dt / 0.22 : -dt / 0.16)));
    this.pauza.visible = this.pauzaV > 0.01;
    if (!this.pauza.visible) return;
    if (da) this.pauza.position.set(PULTIC.x[CLANOVI.indexOf(z.clan)]!, 1.92, PULTIC.z + 0.1);
    const q = this.pauzaV;
    const e = da ? 1 + 2.4 * (q - 1) ** 3 + 1.4 * (q - 1) ** 2 : q * q;
    this.pauza.rotation.x = BROJCANIK.nagib - (1 - e) * 1.4;
    this.pauza.scale.setScalar(Math.max(0.01, 0.4 + 0.6 * e));
  }

  /* ───────────── Predstave s papirom ───────────── */

  private odigraj(dt: number, t: number) {
    const o = this.predstava;
    const { lutka } = this;
    if (o?.sta === 'zapeta') {
      o.t += dt;
      const f = o.t / o.T;
      if (f >= 0) o.p ??= this.o.papiri.posudi();
      const p = o.p;
      if (f >= 0 && p?.faza !== 'gost') this.predstava = null;
      else if (p) {
        const e = f < 0.24 ? 1 - (1 - f / 0.24) ** 3 : f < 0.76 ? 1 : 1 - glatko((f - 0.76) / 0.24);
        const nazad = f > 0.5;
        const m = p.mesh;
        const od = nazad ? this.stol.p : p.od.p;
        m.position.lerpVectors(od, V.set(CLAN.x[o.n]! * 0.92, 2.85, CLAN.z + 3.4), e);
        m.position.y += Math.sin(e * Math.PI) * 0.9;
        Q.setFromEuler(E.set(1.16, -CLAN.x[o.n]! * 0.03, Math.sin(t * 40) * 0.03 * izmedju(f, 0.3, 0.34) * (1 - izmedju(f, 0.66, 0.7)), 'YXZ'));
        m.quaternion.slerpQuaternions(nazad ? this.stol.q : p.od.q, Q, e);
        m.scale.setScalar(1 - 0.42 * e);
        p.u.uSavij.value.set(Math.sin(e * Math.PI) * 0.7, t * 7, p.u.uSavij.value.z, 0.2);
        const pise = glatko(izmedju(f, 0.28, 0.56));
        const a = -1.9 + pise * 6.6;
        this.naListu(D.olovka, p, ZAPETA[0] + Math.cos(a) * 0.78, 0.06, ZAPETA[1] + Math.sin(a) * 0.62, f > 0.2 && f < 0.72 ? 1.15 : 0, 0.5, -0.45);
        this.naListu(D.krug, p, ZAPETA[0], 0.05, ZAPETA[1], pise < 0.1 ? 0 : 0.3 + 0.7 * pise);
        this.naListu(D.zapeta, p, ZAPETA[0], 0.07, ZAPETA[1], f > 0.5 ? 1 + Math.max(0, 1 - (f - 0.5) * 9) * 1.4 : 0);
        this.ispravljen = { p, broj: p.podaci?.broj ?? -1 };
        if (f < 1) return;
        this.o.papiri.vrati(p);
        this.predstava = null;
      }
    }
    if (this.predstava?.sta === 'zapeta' && this.predstava.p) return;
    const i = this.ispravljen;
    // Isti komad papira se poslije koristi za novi list.
    if (i && (i.p.podaci?.broj !== i.broj || (i.p.faza !== 'lezi' && i.p.faza !== 'ceka' && i.p.faza !== 'leti'))) this.ispravljen = null;
    for (const [d, y] of [[D.krug, 0.04], [D.zapeta, 0.05]] as const) {
      if (this.ispravljen) this.naListu(d, this.ispravljen.p, ZAPETA[0], y, ZAPETA[1], 1);
      else lutka.postavi(d, 0, 0, 0, 0, 0, 0, 0);
    }
    lutka.postavi(D.olovka, 0, 0, 0, 0, 0, 0, 0);
    if (o?.sta === 'potpis') this.potpisuje(o, dt, t);
    if (this.predstava) return;
    // List koji leži nosi potpise dok se ne ode iz dvorane.
    const lezi = this.potpisano ? this.o.papiri.podRukom : null;
    for (const d of [D.pero, D.pero + 1, D.pero + 2]) lutka.postavi(d, 0, 0, 0, 0, 0, 0, 0);
    RED_POTPISA.forEach(([x, z], n) => (lezi ? this.naListu(D.potpis + n, lezi, x, 0.045, z, 1) : lutka.postavi(D.potpis + n, 0, 0, 0, 0, 0, 0, 0)));
  }

  private potpisuje(o: Potpisivanje, dt: number, t: number) {
    o.t += dt;
    // Prvo se završi zadnji pečat i stigne čist list.
    if (o.t < 0) return;
    o.p ??= this.o.papiri.posudi();
    const p = o.p;
    if (!p) {
      this.predstava = null;
      return;
    }
    this.potpisano = true;
    const dolje = glatko(izmedju(o.t, 2.3, KRAJ_POTPISA));
    if (p.faza === 'gost') {
      const gore = glatko(izmedju(o.t, 0, 0.45)) * (1 - dolje);
      const m = p.mesh;
      m.position.lerpVectors(dolje > 0 ? this.stol.p : p.od.p, V.set(-0.35, 3.5, 1.6), gore);
      m.position.y += Math.sin(t * 2.2) * 0.05 * gore;
      m.quaternion.slerpQuaternions(dolje > 0 ? this.stol.q : p.od.q, Q.setFromEuler(E.set(1.05, 0, 0, 'YXZ')), gore);
      m.scale.setScalar(1);
      p.u.uSavij.value.set(0.12 * gore, t * 3, 0, 0.15);
    }
    RED_POTPISA.forEach(([x, z], n) => {
      const od = 0.55 + n * 0.55;
      const pise = izmedju(o.t, od, od + 0.42);
      const [duz] = POTPISI[n]!.at(-1)!;
      this.naListu(D.potpis + n, p, x, 0.045, z, pise <= 0 ? 0 : [Math.max(0.02, pise), 1, 1]);
      // Pero doleti od svog člana, potpiše i vrati se.
      const dodje = glatko(izmedju(o.t, od - 0.32, od)) * (1 - glatko(izmedju(o.t, od + 0.46, od + 0.8)));
      if (dodje <= 0.001) this.lutka.postavi(D.pero + n, 0, 0, 0, 0, 0, 0, 0);
      else {
        V.set(x + duz * pise, 0.06, z - 0.1 + Math.sin(pise * 26) * 0.1).applyMatrix4(p.mesh.matrix);
        V2.set(CLAN.x[n]!, 3, CLAN.z + 1.6).lerp(V, dodje);
        this.lutka.postavi(D.pero + n, V2.x, V2.y + Math.sin(dodje * Math.PI) * 0.7, V2.z, 0.75, 0, -0.55 + (1 - dodje) * 3, 0.55 + 0.45 * dodje);
      }
    });
    if (o.t < KRAJ_POTPISA) return;
    if (p.faza === 'gost') this.o.papiri.vrati(p);
    if (!o.udareno) {
      o.udareno = true;
      this.o.svecaniPecat();
    }
    if (o.t < KRAJ_POTPISA + 0.08) return;
    this.predstava = null;
    this.zvoni = 1;
    const { x, y, z } = this.o.otisak;
    for (let i = 0; i < 54; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 6;
      this.o.cestice.dodaj({
        x, y: y + 0.3, z, vx: Math.cos(a) * v, vy: 6 + Math.random() * 7, vz: Math.sin(a) * v * 0.7 - 1, boja: KONFETE[i % KONFETE.length]!, a: 1,
        v0: 0.3, v1: 0.24, zivot: 1.6 + Math.random() * 0.9, tezina: 11, otpor: 0.9, oblik: 1,
      });
    }
  }

  private get stol() {
    return this.o.papiri.mjestoLista;
  }

  /** Dio lutke na listu: `x, z` su koordinate lista, `y` visina iznad njega. */
  private naListu(d: number, p: Papir, x: number, y: number, z: number, s: number | readonly [number, number, number], rx = 0, rz = 0) {
    const m = p.mesh;
    m.updateMatrix();
    V.set(x, y, z).applyMatrix4(m.matrix);
    E.setFromQuaternion(Q2.copy(m.quaternion).multiply(Q3.setFromEuler(E.set(rx, 0, rz, 'YXZ'))), 'YXZ');
    const v = m.scale.x;
    this.lutka.postavi(d, V.x, V.y, V.z, E.x, E.y, E.z, typeof s === 'number' ? s * v : [s[0] * v, s[1] * v, s[2] * v]);
  }

  /** Član je cijeli stub iznad stola: lik, instrument i šoljica. */
  pogodak(r: THREE.Ray): Pogodak | null {
    const k = (PULTIC.z - r.origin.z) / r.direction.z;
    const x = r.origin.x + r.direction.x * k;
    const y = r.origin.y + r.direction.y * k;
    if (y < 0.1 || y > 7.2 || Math.abs(x) > PULTIC.x[2] + 2.1) return null;
    return { sta: 'clan', clan: CLANOVI[Math.min(2, Math.max(0, Math.round(x / PULTIC.x[2]) + 1))]! };
  }

  tacka(sta: TackaScene, v: THREE.Vector3): boolean {
    const n = sta.startsWith('clan-') ? CLANOVI.indexOf(sta.slice(5) as ClanId) : -1;
    if (n < 0) return false;
    v.set(CLAN.x[n]!, 6.5, CLAN.z);
    return true;
  }

  unisti() {
    for (const l of this.likovi) l.unisti();
    this.instrumenti.unisti();
    pocisti(this.o.mat, this.grupa, [this.atlas]);
  }
}

/* ───────────── Nepomični dio ───────────── */

function* prostorija(g: Gradnja): Generator<void> {
  const z = ZID_Z;
  // Sto: jedan komad oraha, s mesinganom crtom ispred članova.
  g.kut('orah', 19.5, 0.5, 18.5, 0, -0.25, 0.95, { boja: ORAH, ivica: 0.12, sara: 0.7, tama: 0 });
  g.kut('metal', 18.6, 0.02, 0.07, 0, 0.005, -7.95, { boja: M.mesing, tama: 0, ivica: 0.005, baca: false });
  g.kut('metal', 18.6, 0.02, 0.07, 0, 0.005, -2.62, { boja: M.mesing, tama: 0, ivica: 0.005, baca: false });
  podloga(g, { letva: ['orah', '#c8a088'], podloga: KOZA }, false);
  g.sjena(-4.7, 0, -0.5, 4.1, 4.7);
  g.sjena(4.55, 0, -0.45, 4, 4.6);
  yield;
  // Kožne stolice visokih naslona.
  for (const x of CLAN.x) g.na(x, 0, CLAN.z - 1.15, 0, () => {
    g.kut('orah', 3.7, 9, 0.4, 0, 1.4, -0.16, { boja: TAMNO, ivica: 0.16, baca: false });
    g.kut('sat', 3.2, 8.4, 0.5, 0, 1.3, 0, { boja: KOZA, ivica: 0.22, tama: 0.4, baca: false });
    for (const s of [-1, 1]) g.kugla('metal', 0.17, s * 1.72, 5.95, -0.1, { boja: M.mesing, tama: 0 }, 10);
  });
  yield;
  // Zid u oraju: polja s mesinganim okvirom, stubovi i vijenac.
  g.kut('orah', 48, 19, 0.6, 0, 1.5, z - 0.3, { boja: TAMNO, sara: 0.5, tama: 0.25, baca: false });
  for (let i = -4; i <= 4; i++) {
    const x = i * 4.9;
    g.kut('orah', 0.95, 19, 0.5, x + 2.45, 1.5, z + 0.12, { boja: ORAH, ivica: 0.1, tama: 0.25, baca: false });
    for (const [y, h] of [[2.6, 6.4], [-3.4, 4.2]] as const) {
      g.kut('metal', 3.3, h, 0.06, x, y, z + 0.02, { boja: '#a67f3c', tama: 0, ivica: 0.03, baca: false });
      g.kut('orah', 3.16, h - 0.14, 0.16, x, y, z + 0.03, { boja: '#94705e', ivica: 0.07, tama: 0.2, sara: 0.8, baca: false });
    }
  }
  yield;
  g.kut('orah', 48, 0.5, 1, 0, 6.55, z + 0.2, { boja: ORAH, ivica: 0.12, tama: 0, baca: false });
  g.kut('metal', 48, 0.09, 1.04, 0, 6.24, z + 0.2, { boja: M.mesing, tama: 0, ivica: 0.03, baca: false });
  // Iznad vijenca je svijetao zid, obasjan odozdo.
  g.kut('mat', 48, 8, 0.4, 0, 14.4, z - 0.1, { boja: '#cbb894', tama: 0, baca: false });
  g.kut('orah', 48, 0.7, 1.2, 0, 10.75, z + 0.2, { boja: ORAH, ivica: 0.14, tama: 0, baca: false });
  g.kut('metal', 48, 0.1, 1.24, 0, 10.36, z + 0.2, { boja: M.mesing, tama: 0, ivica: 0.03, baca: false });
  // Natpis.
  g.na(0, 8.6, z + 0.55, 0, () => {
    g.kut('metal', 10.5, 2.5, 0.16, 0, 0, 0, { boja: M.mesing, tama: 0, ivica: 0.05, baca: false });
    g.slika('natpis-dvorane', 900, 205, natpis(VRH_NATPISI.dvorana), 10.2, 2.26, 0, 0, 0.1, { tama: 0 });
    g.ravan('sjaji', 15, 5.4, 0, 0.6, 0.6, { boja: '#6b4a22' });
  });
  yield;
  // Zidne lampe između stolica: glave se vide na svjetlu.
  for (const x of [-2.45, 2.45, -7.35, 7.35, -12.25, 12.25]) {
    g.na(x, 4.6, z + 0.5, 0, () => {
      g.tok('metal', [[0.06, -0.9], [0.2, -0.6], [0.1, -0.2], [0.32, 0]], 0, 0, 0, { boja: M.mesing, tama: 0 }, 10, 2);
      g.tok('svijetli', [[0.3, 0], [0.46, 0.45], [0.38, 1], [0, 1.1]], 0, 0, 0, { boja: SIJALICA }, 12, 2);
      g.ravan('sjaji', 5.4, 6.6, 0, 0.7, -0.22, { boja: '#7a4c1e' });
    });
  }
  // Zastave uz krajnje članove.
  for (const s of [-1, 1] as const) g.na(s * 6.6, 3.6, z + 1.9, 0, () => zastava(g, 'bih', zastavaBiH, 2.9, 5.2, s === 1 ? -1 : 1));
  yield;
  // Tepih i strane, za široke ekrane.
  g.kut('tkanina', 60, 0.3, 40, 0, -8.15, 0, { boja: '#4a1d1c', tama: 0, baca: false });
  for (const s of [-1, 1]) g.na(s * 15.5, 0, -6, 0, () => {
    g.kut('orah', 0.6, 19, 20, s * 1.4, 1.5, 0, { boja: TAMNO, tama: 0.25, baca: false });
  });
}

const SIJALICA = new THREE.Color('#ffdc9c').multiplyScalar(1.5);

/** Postolje, brojčanik bez skale (nju crta `Instrumenti`), pločica s imenom i tanjurić. */
function pultic(g: Gradnja, ime: string) {
  const { y, z, r, nagib } = BROJCANIK;
  g.kut('orah', 3.62, 0.42, 2.3, 0, 0.21, 0, { boja: '#a37c68', ivica: 0.09, tama: 0.15 });
  g.kut('metal', 3.66, 0.06, 2.34, 0, 0.1, 0, { boja: M.mesing, tama: 0, ivica: 0.02, baca: false });
  g.na(0, y, z, 0, () => {
    g.valj('metal', r + 0.08, r + 0.02, 0.62, 0, 0, -0.32, { boja: '#b98a3a', rx: Math.PI / 2, tama: 0 }, 40);
    g.obruc('metal', r + 0.03, 0.12, 0, 0, 0, { boja: '#e2b254', tama: 0 }, 44, 8);
    g.kut('metal', 0.86, 0.12, 0.6, 0, r + 0.13, -0.3, { boja: '#e2b254', tama: 0, ivica: 0.04 });
  }, 1, nagib);
  // Pločica s imenom, okrenuta kameri.
  g.na(-0.5, 0.42, 0.84, 0, () => {
    g.kut('metal', 2.46, 0.88, 0.08, 0, 0.4, 0, { boja: '#c7993f', tama: 0, ivica: 0.03 });
    g.slika(`clan-${ime}`, 300, 104, plocicaClana(ime), 2.36, 0.8, 0, 0.4, 0.052, { tama: 0 });
  }, 1, -0.32);
  g.na(MANGAL.x, MANGAL.y, MANGAL.z, 0, () => {
    g.tok('metal', [[0.44, 0], [0.5, 0.06], [0.4, 0.12], [0.55, 0.2], [0.58, 0.28], [0.52, 0.3]], 0, 0, 0, { boja: M.mesing, tama: 0.1 }, 20, 2);
    g.krug('sat', 0.5, 0, 0.22, 0, { boja: '#1c1210', rx: -Math.PI / 2, tama: 0, baca: false }, 18);
  });
  g.sjena(0, 0, 0.1, 5, 3.6);
}

const plocicaClana = (ime: string): Parameters<Gradnja['slika']>[3] => (c, w, h) => {
  const l = c.createLinearGradient(0, 0, w, h);
  l.addColorStop(0, '#f6e2a8');
  l.addColorStop(0.5, '#d9ae55');
  l.addColorStop(1, '#efd594');
  c.fillStyle = l;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#8a6420';
  c.lineWidth = 2.5;
  c.strokeRect(6, 6, w - 12, h - 12);
  const [prvo, ...ostalo] = ime.split(' ');
  c.fillStyle = '#2a1706';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 25px ${SERIF}`;
  c.fillText(prvo!, w / 2, h * 0.28, w - 30);
  c.font = `700 46px ${SERIF}`;
  c.fillText(ostalo.join(' ').toLocaleUpperCase('bs'), w / 2, h * 0.65, w - 26);
};

/** Prvi red velik, ostatak ispod njega. */
const natpis = (t: string): Parameters<Gradnja['slika']>[3] => (c, w, h) => {
  const l = c.createLinearGradient(0, 0, 0, h);
  l.addColorStop(0, '#152c63');
  l.addColorStop(1, '#0c1b42');
  c.fillStyle = l;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#d9b05c';
  c.lineWidth = 3;
  c.strokeRect(11, 11, w - 22, h - 22);
  const [prva, ...ostalo] = t.split(' ');
  c.fillStyle = '#f4d68c';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.letterSpacing = '5px';
  c.font = `700 88px ${SERIF}`;
  c.fillText(prva!, w / 2, h * 0.38, w - 70);
  c.font = `700 50px ${SERIF}`;
  c.fillText(ostalo.join(' '), w / 2, h * 0.75, w - 90);
};

function tablicaPauze(g: Gradnja) {
  g.kut('metal', 2.9, 1.5, 0.12, 0, 0, 0, { boja: M.mesing, tama: 0, ivica: 0.05 });
  g.slika('pauza', 290, 146, emajl(['PAUZA'], '#a3271e'), 2.74, 1.36, 0, 0, 0.075, { tama: 0 });
}

const KAFA = new THREE.Color('#3a1b0c');
const HLADAN = new THREE.Color('#2c1008');
const VREO = new THREE.Color('#ff4306');
const BOJA = new THREE.Color();
const PARA = new THREE.Color('#fff4e2');
const KONFETE = ['#f0c668', '#fecb00', '#2f5bc4', '#ffffff', '#f0c668'].map((b) => new THREE.Color(b));
const V = new THREE.Vector3();
const V2 = new THREE.Vector3();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const Q3 = new THREE.Quaternion();
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const MAT = new THREE.Matrix4();
