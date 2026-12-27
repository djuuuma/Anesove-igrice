import * as THREE from 'three';
import { RASPORED, type DogadjajId, type Signal, type Stanje } from '../ugovor';
import { platno, ugasiGeometrije } from './alat';
import type { Cestice } from './cestice';
import { Atlas, Gradnja, izGeometrije } from './gradnja';
import type { Grijanje } from './grijanje';
import { pojeftiniSve } from './jeftino';
import type { Materijali } from './materijali';
import type { Komadi } from './poslovi';
import { M } from './predmeti';
import { KIOSK, KLIMA } from './prostor/nabavka';

const { PULT_Z } = RASPORED;
const TORTA = { x: 0.1, y: 0.42, z: PULT_Z + 0.15 } as const;
const BOJE = ['#b3261e', '#d9a520', '#f1eadb', '#27425f', '#3f5f4b'].map((b) => new THREE.Color(b));
const PAPIR = ['#fbf3dc', '#efe3c2', '#fffdf4'].map((b) => new THREE.Color(b));
const PLAMEN = new THREE.Color('#ffc05a');
const PRASINA = new THREE.Color('#d8ccb4');
const ZLATO = new THREE.Color('#ffd36a');

const izl = (t: number) => {
  const p = Math.min(1, Math.max(0, t)) - 1;
  return 1 + 2.6 * p * p * p + 1.6 * p * p;
};

interface Rekvizit {
  grupa: THREE.Group;
  atlas: Atlas;
}

/**
 * Događaji i slavlja oko stola: torta, potres od kolone, vrpca, stručnjakova tabla, inspektorova
 * baterija. Rekviziti se prave tek kad zatrebaju, a sve što traje čita se iz stanja, pa preživi i
 * ponovno otvaranje igre.
 */
export class Predstave {
  readonly grupa = new THREE.Group();
  /** Šta scena prenosi na svjetlo i radnike. */
  readonly utjecaj = { jacina: 1, toplina: 0, baterija: 0, posao: 1, trese: 0, sjena: 0 };
  /** Pečatira se po starim kalendarima. */
  stari = false;
  private napravljeno = new Map<string, Rekvizit>();
  private koji: DogadjajId | null = null;
  private t = 0;
  /** Koliko je vremena prošlo otkako je događaj završen (za izlazak rekvizita). */
  private kraj = 9;
  private zadnji: DogadjajId | null = null;
  private dodira = 0;
  private kafa = false;
  private treperi = 0;
  private slavlje = 0;
  private odKonfeta = 0;
  private odPlamena = 0;

  /** Ekrani dok je sistem pao: siva slika preko displeja, kioska i klime. */
  private ekrani: THREE.Mesh[] = [];
  private ekranMat: THREE.MeshBasicMaterial | null = null;
  private ima = { displej: false, kiosk: false, klima: false };

  constructor(private mat: Materijali, private c: Cestice) {}

  primijeni(s: Stanje) {
    const d = s.dogadjaj?.faza === 'traje' ? s.dogadjaj : null;
    const id = d?.id ?? null;
    if (id !== this.koji) {
      if (this.koji) {
        this.zadnji = this.koji;
        this.kraj = 0;
      }
      this.koji = id;
      this.t = 0;
      this.dodira = d?.dodira ?? 0;
    }
    if (d?.dodira !== undefined && d.dodira > this.dodira) {
      this.dodira = d.dodira;
      this.rasprsi(d.id === 'kolona' ? 9 : 5);
      this.utjecaj.trese = Math.max(this.utjecaj.trese, 0.5);
    }
    this.kafa = s.pojacanja.some((p) => p.izvor === 'kafa');
    this.stari = s.pojacanja.some((p) => p.izvor === 'nestalo-papira');
    const otvorenih = Object.values(s.salteri).filter((q) => q.zaposleni > 0).length;
    this.ima = { displej: otvorenih >= 4, kiosk: s.nabavka.includes('e-uprava'), klima: s.nabavka.includes('klima') };
  }

  signal(s: Signal) {
    if (s.tip === 'dogadjaj') {
      if (s.faza === 'uspjeh' && (s.id === 'vrpca' || s.id === 'inspekcija' || s.id === 'kolona' || s.id === 'fali-papir')) this.slavlje = Math.max(this.slavlje, 0.35);
      if (s.id === 'pao-sistem') this.treperi = 0.9;
    } else if (s.tip === 'uspjeh') this.slavlje = 2.2;
    else if (s.tip === 'prag' || s.tip === 'kljuc') this.slavlje = Math.max(this.slavlje, s.tip === 'prag' ? 0.3 : 0.9);
    else if (s.tip === 'triVerzije' && s.faza === 'uspjeh') this.slavlje = Math.max(this.slavlje, 0.4);
    else if (s.tip === 'stolica') this.puhni(-4.6, 0.8, -9);
    else if (s.tip === 'celnik' && s.faza === 'dugme') this.slavlje = Math.max(this.slavlje, 0.5);
    else if (s.tip === 'kupljeno') {
      const m = MJESTO_KUPLJENOG[s.id];
      if (m) this.puhni(m[0], m[1], m[2]);
      else if (s.id === 'nova-zgrada') for (const x of [-5.1, 0, 5.1]) this.puhni(x, 8, PULT_Z + 1);
    }
  }

  /** Oblačić prašine i nekoliko zlatnih iskri: „ovo je novo“. */
  private puhni(x: number, y: number, z: number) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      this.c.dodaj({ x, y, z, vx: Math.cos(a) * 3, vy: Math.random() * 2, vz: Math.sin(a) * 1.5, boja: PRASINA, a: 0.3, v0: 0.6, v1: 2.6, zivot: 0.9 + Math.random() * 0.5, otpor: 2.4 });
      if (i % 2) this.c.dodaj({ x, y, z: z + 0.6, vx: Math.cos(a) * 5, vy: 3 + Math.random() * 3, vz: 1, boja: ZLATO, a: 0.9, v0: 0.2, v1: 0.05, zivot: 0.7, tezina: 9, sjaj: true });
    }
  }

  /** Papiri polete sa stola. */
  private rasprsi(n: number) {
    for (let i = 0; i < n; i++)
      this.c.dodaj({
        x: (Math.random() - 0.5) * 7, y: 0.8 + Math.random(), z: -1 + Math.random() * 3, vx: 3 + Math.random() * 5, vy: 4 + Math.random() * 6, vz: (Math.random() - 0.4) * 3,
        boja: PAPIR[i % 3]!, a: 1, v0: 0.62, v1: 0.55, zivot: 1.5 + Math.random(), tezina: 7, otpor: 1.3, oblik: 1,
      });
  }

  private rekvizit(ime: ImeRekvizita): THREE.Group {
    let r = this.napravljeno.get(ime);
    if (!r) {
      const { atlas, g } = this.pocni(ime);
      r = { grupa: g.gotovo(false), atlas };
      this.uvedi(ime, r);
    }
    r.grupa.visible = true;
    return r.grupa;
  }

  private pocni(ime: ImeRekvizita) {
    const { atlas: v, gradi } = REKVIZITI[ime];
    const atlas = new Atlas(v[0], v[1], 1);
    const g = new Gradnja(this.mat, atlas);
    gradi(g);
    return { atlas, g };
  }

  private uvedi(ime: ImeRekvizita, r: Rekvizit) {
    pojeftiniSve(r.grupa);
    this.napravljeno.set(ime, r);
    this.grupa.add(r.grupa);
  }

  /** Rekvizite i ekrane pripremi unaprijed, da ni prvi događaj ne zastane. */
  *pripremi(grijanje: Grijanje): Komadi {
    for (const ime of Object.keys(REKVIZITI) as ImeRekvizita[]) {
      if (this.napravljeno.has(ime)) continue;
      const { atlas, g } = this.pocni(ime);
      let grupa: THREE.Group | null = null;
      try {
        yield;
        grupa = yield* g.slozi(false);
        yield* grijanje.zagrij(grupa);
      } finally {
        if (!grupa || this.napravljeno.has(ime)) {
          if (grupa) ugasiGeometrije(grupa);
          this.mat.zaboravi(atlas);
        } else {
          grupa.visible = false;
          this.uvedi(ime, { grupa, atlas });
        }
      }
      yield;
    }
    if (this.ekranMat) return;
    this.napraviEkrane();
    yield;
    const o = new THREE.Group();
    o.add(...this.ekrani);
    try {
      yield* grijanje.zagrij(o);
    } finally {
      this.grupa.add(...this.ekrani);
    }
  }

  /** 1 dok traje; kad završi, u `s` sekundi padne na 0. */
  private udio(id: DogadjajId, s = 0.6): number {
    if (this.koji === id) return 1;
    return this.zadnji === id ? Math.max(0, 1 - this.kraj / s) : 0;
  }

  /** Traje li nešto brzo: slavlje, treperenje, kolona, dolazak ili odlazak rekvizita. */
  get miceSe(): boolean {
    return this.slavlje > 0 || this.treperi > 0 || this.koji === 'kolona' || (this.koji !== null && this.t < 0.7) || this.kraj < 1;
  }

  crtaj(dt: number, t: number, vidi: boolean) {
    this.t += dt;
    this.kraj += dt;
    const u = this.utjecaj;
    u.trese = Math.max(0, u.trese - dt * 2);
    u.sjena = 0;
    u.posao = this.kafa && this.koji === 'kafa' ? 0 : this.koji === 'pao-sistem' ? 0.05 : this.kafa || this.koji === 'inspekcija' ? 1.7 : 1;
    u.toplina += ((this.kafa || this.koji === 'rodjendan' ? 1 : 0) - u.toplina) * Math.min(1, dt * 2);
    u.baterija += ((this.koji === 'inspekcija' ? 1 : 0) - u.baterija) * Math.min(1, dt * 4);

    // Pao sistem: svjetla zatrepere, pa ostane samo prigušena lampa.
    this.treperi = Math.max(0, this.treperi - dt);
    const cilj = this.koji === 'pao-sistem' ? 0.12 : 1;
    u.jacina = this.treperi > 0 ? (Math.sin(t * 47) + Math.sin(t * 31) > 0 ? 1 : 0.12) : u.jacina + (cilj - u.jacina) * Math.min(1, dt * 6);

    if (this.slavlje > 0) {
      this.slavlje -= dt;
      this.odKonfeta += dt;
      while (this.odKonfeta > 0.018) {
        this.odKonfeta -= 0.018;
        const s = Math.random() > 0.5 ? 1 : -1;
        this.c.dodaj({
          x: s * (3.4 + Math.random()), y: 1 + Math.random() * 2, z: 1.5 - Math.random() * 3, vx: -s * (3 + Math.random() * 7), vy: 9 + Math.random() * 8, vz: (Math.random() - 0.3) * 4,
          boja: BOJE[Math.floor(Math.random() * BOJE.length)]!, a: 1, v0: 0.24, v1: 0.2, zivot: 1.9 + Math.random(), tezina: 11, otpor: 0.9, oblik: 1,
        });
      }
    }
    this.grupa.visible = vidi;
    this.crtajEkrane(t);
    for (const r of this.napravljeno.values()) r.grupa.visible = false;
    if (!vidi) return;
    this.torta(dt, t);
    this.kolona();
    this.vrpca();
    this.strucnjak(t);
  }

  private napraviEkrane() {
    const map = new THREE.CanvasTexture(platno(256, 160, (g, w, h, r) => {
      g.fillStyle = '#6f7a80';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = r.n() > 0.5 ? '#aab4b855' : '#2f383d55';
        g.fillRect(r.n() * w, r.n() * h, r.od(3, 16), 1.6);
      }
      g.fillStyle = '#10161a';
      g.textAlign = 'center';
      g.font = '700 46px "Courier New",monospace';
      g.fillText('NEMA', w / 2, 72);
      g.fillText('SISTEMA', w / 2, 118);
    }));
    map.colorSpace = THREE.SRGBColorSpace;
    const mat = (this.ekranMat = new THREE.MeshBasicMaterial({ map }));
    const ploca = (w: number, h: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.rotation.set(rx, ry, 0, 'YXZ');
      m.position.set(x, y, z);
      m.visible = false;
      this.grupa.add(m);
      this.ekrani.push(m);
    };
    ploca(3.35, 1.05, -1.6, 6.9, -9.11);
    ploca(2.45, 1.82, KIOSK.x - 0.09, KIOSK.y + 0.05, KIOSK.z + 0.42, -0.22, -0.12);
    ploca(0.66, 0.32, KLIMA.x + 1.2, KLIMA.y + 0.3, KLIMA.z + 0.5);
  }

  /** Pao sistem: svi ekrani posive i trepere, i danju se vidi izdaleka. */
  private crtajEkrane(t: number) {
    const traje = this.koji === 'pao-sistem';
    if (traje && !this.ekranMat) this.napraviEkrane();
    if (!this.ekranMat) return;
    const [d, k, l] = this.ekrani;
    d!.visible = traje && this.ima.displej;
    k!.visible = traje && this.ima.kiosk;
    l!.visible = traje && this.ima.klima;
    // Sporo diše, a povremeno trzne.
    if (traje) this.ekranMat.color.setScalar(Math.sin(t * 1.9) > 0.86 ? (Math.sin(t * 61) > 0 ? 1.15 : 0.18) : 0.72 + Math.sin(t * 23) * 0.06);
  }

  private torta(dt: number, t: number) {
    const u = this.udio('rodjendan');
    if (!u) return;
    const g = this.rekvizit('torta');
    const e = this.koji === 'rodjendan' ? izl(this.t / 0.45) : u;
    g.scale.setScalar(Math.max(0.001, e));
    g.position.set(0, Math.sin(t * 1.4) * 0.04, 0);
    this.odPlamena += dt;
    if (this.odPlamena > 0.07 && this.koji) {
      this.odPlamena = 0;
      for (const [a, b] of SVIJECE)
        this.c.dodaj({ x: TORTA.x + a, y: TORTA.y + 1.66, z: TORTA.z + b, vy: 0.7, boja: PLAMEN, a: 0.85, v0: 0.3, v1: 0.08, zivot: 0.2, sjaj: true });
    }
  }

  /** Automobile crta mjesto; ovdje samo zadrhti sto, sjene prelete i papiri polete. */
  private kolona() {
    if (this.koji !== 'kolona') return;
    const u = this.utjecaj;
    u.trese = Math.max(u.trese, 0.16);
    u.sjena = Math.max(0, Math.sin(this.t * 5)) * 0.5;
    if (Math.random() < 0.12) this.rasprsi(1);
  }

  /** Crvena vrpca preko šaltera; poslije presijecanja krajevi padnu. Makaze koje prate prst crta okvir. */
  private vrpca() {
    const traje = this.koji === 'vrpca';
    const pala = this.zadnji === 'vrpca' ? this.kraj : 9;
    if (!traje && pala > 1) return;
    const v = traje ? 0 : pala;
    for (const s of [-1, 1]) {
      const g = this.rekvizit(s < 0 ? 'vrpca-l' : 'vrpca-d');
      g.position.set(s * v * v * 4, 2.6 - v * v * 9 + (traje ? (1 - izl(this.t / 0.4)) * 5 : 0), PULT_Z + 0.9);
      g.rotation.set(v * 2, 0, s * v * -1.6);
    }
  }

  /** Stručnjakova tabla s prijedlogom. Na kraju je neko prevrne. */
  private strucnjak(t: number) {
    const traje = this.koji === 'strucnjak';
    const pao = this.zadnji === 'strucnjak' ? this.kraj : 9;
    if (!traje && pao > 0.9) return;
    const g = this.rekvizit('strucnjak');
    const e = traje ? izl(this.t / 0.5) : 1;
    g.position.set(-3 - (1 - e) * 6, 2.4, PULT_Z - 2);
    const pad = Math.min(1, pao / 0.5);
    g.rotation.set(traje ? Math.sin(t * 2) * 0.012 : -pad * pad * 1.5, 0.22, traje ? 0 : pad * 0.2);
  }

  unisti() {
    for (const m of this.ekrani) m.geometry.dispose();
    this.ekranMat?.map?.dispose();
    this.ekranMat?.dispose();
    for (const r of this.napravljeno.values()) {
      ugasiGeometrije(r.grupa);
      this.mat.zaboravi(r.atlas);
    }
    this.napravljeno.clear();
  }
}

const SVIJECE = [[-0.3, 0.1], [0, -0.2], [0.3, 0.1], [0, 0.34]] as const;

/** Jedna polovina crvene vrpce; na desnoj je mašna. */
const vrpca = (s: number) => (q: Gradnja) => {
  const p = new THREE.PlaneGeometry(4.7, 0.56, 20, 1).translate(s * 2.35, 0, 0);
  const v = p.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < v.count; i++) {
    const x = Math.abs(v.getX(i));
    v.setY(i, v.getY(i) + 0.034 * x * x);
    v.setZ(i, Math.sin(x * 2.1 + s) * 0.09);
  }
  p.computeVertexNormals();
  q.stavi('sjaj', izGeometrije(p), 0, 0, 0, { boja: '#b8281f', tama: 0 });
  // Mašna: dvije petlje, dva repa i čvor.
  if (s > 0) {
    for (const a of [-1, 1]) {
      q.stavi('sjaj', izGeometrije(new THREE.SphereGeometry(0.5, 14, 10)), a * 0.52, 0.16, 0.12, { boja: '#c9302a', s: [1.15, 0.62, 0.42], rz: a * 0.42, tama: 0.35 });
      q.kut('sjaj', 0.34, 1.15, 0.05, a * 0.32, -0.6, 0.08, { boja: '#a5211a', rz: a * 0.36, ivica: 0.02, tama: 0 });
    }
    q.kugla('sjaj', 0.2, 0, 0.04, 0.3, { boja: '#d63a33', tama: 0 }, 12);
  }
};

type ImeRekvizita = 'torta' | 'vrpca-l' | 'vrpca-d' | 'strucnjak';

const REKVIZITI: Readonly<Record<ImeRekvizita, { atlas: readonly [number, number]; gradi: (q: Gradnja) => void }>> = {
  torta: {
    atlas: [256, 128], gradi: (q) => {
      const { x, y, z } = TORTA;
      q.na(x, y, z, 0, () => {
        q.tokOstro('sjaj', [[0, 0.02], [1.15, 0.02], [1.3, 0.12], [1.28, 0.15], [0, 0.1]], 0, 0, 0, { boja: '#f1eadb', tama: 0 }, 24);
        q.tokOstro('mat', [[1, 0.12], [1.02, 0.62], [0.94, 0.7], [0.62, 0.72], [0.62, 1.1], [0.55, 1.16], [0, 1.18]], 0, 0, 0, { boja: '#6b3a22', tama: 0.15 }, 24);
        q.obruc('mat', 1.0, 0.075, 0, 0.66, 0, { boja: '#fbefd6', rx: Math.PI / 2, tama: 0 }, 26, 4);
        q.obruc('mat', 0.6, 0.06, 0, 1.14, 0, { boja: '#fbefd6', rx: Math.PI / 2, tama: 0 }, 22, 4);
        for (let i = 0; i < 8; i++) q.kugla('sjaj', 0.1, Math.cos(i * 0.785) * 0.8, 0.76, Math.sin(i * 0.785) * 0.8, { boja: '#b3261e', tama: 0 }, 7);
        for (const [a, b] of SVIJECE) q.valj('mat', 0.045, 0.045, 0.42, a, 1.38, b, { boja: '#f3d9a4', tama: 0 }, 7);
      });
      // Baloni vezani za pregradu.
      for (const [x, y, b] of [[-3.7, 6, '#b3261e'], [-3.05, 6.75, '#d9a520'], [3.75, 6.3, '#27527a']] as const) {
        q.kugla('sjaj', 0.62, x, y, PULT_Z + 1.2, { boja: b, s: [1, 1.18, 1], tama: 0.2 }, 16);
        q.cijev('mat', [[x, y - 0.72, PULT_Z + 1.2], [x + 0.1, y - 2, PULT_Z + 1.1], [Math.sign(x) * 4.2, y - 3.6, PULT_Z + 0.8]], 0.015, { boja: '#efe6d0', tama: 0 }, 8, 3);
      }
    },
  },
  'vrpca-l': { atlas: [256, 128], gradi: vrpca(-1) },
  'vrpca-d': { atlas: [256, 128], gradi: vrpca(1) },
  strucnjak: {
    atlas: [256, 256], gradi: (q) => {
      for (const s of [-1, 1]) q.valj('metal', 0.07, 0.07, 9, s * 1.2, 0.2, -0.3, { boja: M.celik, rz: s * -0.06, tama: 0 }, 7);
      q.kut('sat', 3.3, 3.1, 0.12, 0, 2.9, 0, { boja: '#d9d5c8', ivica: 0.05, tama: 0 });
      q.slika('prijedlog', 250, 230, (c, w, h) => {
        c.fillStyle = '#fdfaf0';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#1f4676';
        c.font = '700 25px Arial';
        c.fillText('PRIJEDLOG:', 16, 34);
        c.font = '700 21px "Segoe Print","Bradley Hand",cursive';
        c.fillText('jedan papir', 16, 68);
        c.fillText('umjesto sedam', 16, 96);
        c.lineWidth = 6;
        c.strokeStyle = '#3f8f5a';
        c.beginPath();
        c.moveTo(20, 205);
        c.lineTo(80, 188);
        c.lineTo(130, 196);
        c.lineTo(222, 122);
        c.stroke();
        c.strokeStyle = '#b3261e';
        c.beginPath();
        c.arc(176, 82, 0.1, 0, 7);
        c.stroke();
      }, 3, 2.8, 0, 2.9, 0.07, { tama: 0 });
    },
  },
};

const MJESTO_KUPLJENOG: Partial<Record<Stanje['nabavka'][number], readonly [number, number, number]>> = {
  'drugi-printer': [-5.8, 1.2, -12], stolice: [4.4, 1.5, -8.6], 'uzmi-broj': [-3.6, 4, PULT_Z - 1], klima: [2.6, 7.6, PULT_Z + 1.4], skeniranje: [1.9, 1.1, PULT_Z + 0.4],
  fondovi: [-5.6, 6, -13.6], 'e-uprava': [3.2, 3.8, -8], jastucic: [2.6, 0.6, 4.6],
};
