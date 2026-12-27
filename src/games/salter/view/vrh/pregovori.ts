import * as THREE from 'three';
import { LIDERSKE, SALTERI, type Lik, type LiderId, type Pogodak, type Signal, type Stanje, type StanjePregovora, type TackaScene } from '../../ugovor';
import { LIDER, SALTERI_TEKST, VRH_NATPISI } from '../../tekst';
import { Atlas, Gradnja } from '../gradnja';
import type { Komadi } from '../poslovi';
import { M, zastava } from '../predmeti';
import { zastavaBiH } from '../prostor/ured';
import { SERIF } from '../sto/list';
import { dovedi, glatko, pocisti, type OkoVrha, type ProstorVrha, type SvjetloProstora } from './prostor';

/** Dva duga stola, jedan iznad drugog: na uspravnom ekranu tako stane svih šest. Zadnji red je prvi po redu. */
const RED = [
  { y: 6.6, z: -10.6, v: 1.2, x: 5.75, pola: 15.5 },
  { y: 0, z: -4, v: 1, x: 4.78, pola: 13 },
] as const;
/** Lik donosi šoljicu, flašu i telefon do z = 3 ispred sebe, pa ploča ide malo dalje. */
const PLOCA = 3.15;
const ZID_Z = -15.2;
const DNO = -8;

/** Osnovna jačina svjetala, i koliko reflektor doda onome ko ima riječ. */
const SVJETLO = { kljucno: 2.1, nebo: 1.15, lampa: 640, lice: 300 } as const;

const COHA = '#1f6b45';
const BORDO = '#76201f';
const KOZA = '#3a2119';

interface Mjesto {
  red: 0 | 1;
  x: number;
  y: number;
  z: number;
  v: number;
}
const mjesto = (n: number): Mjesto => {
  const red = n < 3 ? 0 : 1;
  const r = RED[red];
  return { red, x: ((n % 3) - 1) * r.x, y: r.y, z: r.z, v: r.v };
};
const MJESTA = LIDERSKE.map((_, n) => mjesto(n));

/** Pregovori o koaliciji: šest lidera, šest kafa i jedan resor na svakog. */
export class Pregovori implements ProstorVrha {
  readonly faza = 'koalicija';
  readonly kancelarija = false;
  readonly sto = false;
  readonly grupa = new THREE.Group();
  readonly kadar = { p: new THREE.Vector3(0, 12.4, 15), c: new THREE.Vector3(0, 6.5, -5), fov: 48, visina: 0.41 };
  readonly svjetlo: SvjetloProstora = {
    kljucno: { boja: '#ffe8c8', jacina: SVJETLO.kljucno, smjer: [-0.45, 0.62, 0.9] },
    nebo: { gore: '#dcc6ac', dolje: '#5a3a30', jacina: SVJETLO.nebo },
    lampa: { p: [0, 17, 6], c: [0, 3.4, -6.5], boja: '#ffdcaa', jacina: SVJETLO.lampa, ugao: 0.72 },
    lice: { p: new THREE.Vector3(0, 16, 7), c: new THREE.Vector3(0, 5, -7), boja: '#fff0d4', jacina: 0, ugao: 0.2 },
    odrazi: 0.3,
  };
  private atlas = new Atlas(1024, 768, 1);
  private likovi: Lik[] = [];
  private fascikle: THREE.Group[] = [];
  private oreol!: THREE.Object3D;
  private tkanine!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private s: StanjePregovora | null = null;
  private gleda = -1;
  private izbor: readonly LiderId[] = [];
  /** Koliko je ko istaknut, koliko mu je fascikla izašla i šta mu je lice zadnje čulo. */
  private stanje = LIDERSKE.map(() => ({ istaknut: 0, fascikla: 0, volja: -1 }));
  private jako = 0;
  private odPogleda = 9;

  constructor(private o: OkoVrha) {}

  *gradi(): Komadi {
    const { mat, grijanje } = this.o;
    const g = new Gradnja(mat, this.atlas);
    yield* dvoranica(g);
    this.grupa.add(yield* g.slozi());
    this.tkanine = new THREE.Mesh(nabori(TKANINE), new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.tkanine.name = 'tkanine';
    // Zadnje od neprovidnog: ispred njih je već skoro sve nacrtano.
    this.tkanine.renderOrder = 0.5;
    this.grupa.add(this.tkanine);
    yield;
    // Resori se dijele tek kad pregovori počnu, pa fascikla ima za svaki.
    for (const id of SALTERI) {
      const f = new Gradnja(mat, this.atlas);
      fascikla(f, SALTERI_TEKST[id].kratko);
      const gr = yield* f.slozi(false);
      gr.name = `fascikla-${id}`;
      this.fascikle.push(gr);
      this.grupa.add(gr);
      yield;
    }
    const z = new Gradnja(mat);
    z.ravan('sjaji', 7.4, 8.4, 0, 0, 0, { boja: '#8a5a22' });
    this.oreol = yield* z.slozi(false);
    this.grupa.add(this.oreol);
    yield* grijanje.zagrij(this.grupa);
    for (let n = 0; n < LIDERSKE.length; n++) {
      const lik = yield* dovedi(this.o, `lider-${LIDERSKE[n]!}`, n, false);
      this.likovi.push(lik);
      this.grupa.add(lik.grupa);
      this.smjesti(n);
      yield true;
    }
    for (const f of this.fascikle) f.visible = false;
    this.oreol.visible = false;
  }

  udji(s: Stanje) {
    this.primijeni(s);
    this.izabrani(null, []);
    for (const q of this.stanje) q.istaknut = q.fascikla = 0;
    for (const f of this.fascikle) f.visible = false;
    this.likovi.forEach((l) => l.gledaj(IGRAC));
  }

  izadji() {}

  primijeni(s: Stanje) {
    if (s.vrh?.faza === 'koalicija') this.s = s.vrh;
  }

  signal(s: Signal) {
    for (const l of this.likovi) l.signal(s);
  }

  izabrani(gleda: LiderId | null, lideri: readonly LiderId[]) {
    const n = gleda ? LIDERSKE.indexOf(gleda) : -1;
    if (n !== this.gleda) this.odPogleda = 0;
    this.gleda = n;
    this.izbor = lideri;
    LIDERSKE.forEach((id, i) => {
      const q = this.stanje[i]!;
      const v = lideri.includes(id) ? 1 : 0.55;
      if (v === q.volja) return;
      q.volja = v;
      this.likovi[i]?.raspolozenje(v);
    });
  }

  get miceSe(): boolean {
    return this.odPogleda < 0.35 || LIDERSKE.some((id, n) => {
      const f = this.stanje[n]!.fascikla;
      return this.izbor.includes(id) ? f < 1 : f > 0;
    });
  }

  crtaj(dt: number) {
    const meko = 1 - Math.exp(-dt * 9);
    this.odPogleda += dt;
    LIDERSKE.forEach((id, n) => {
      const q = this.stanje[n]!;
      const je = n === this.gleda;
      q.istaknut += ((je ? 1 : 0) - q.istaknut) * meko;
      this.smjesti(n);
      this.fascikliraj(n, this.izbor.includes(id), dt);
      this.likovi[n]?.zivi(dt);
    });
    // Kad neko uzme riječ, ostali se okrenu prema njemu.
    if (this.odPogleda < 0.3 && this.odPogleda + dt >= 0.3) {
      const m = MJESTA[this.gleda];
      this.likovi.forEach((l, n) => l.gledaj(!m || n === this.gleda ? IGRAC : V.set(m.x, m.y + 4 * m.v, m.z + 2).clone()));
    }
    this.rasvjeta(meko);
  }

  private smjesti(n: number) {
    const m = MJESTA[n]!;
    const e = this.stanje[n]!.istaknut;
    const g = this.likovi[n]?.grupa;
    if (!g) return;
    g.position.set(m.x, m.y, m.z);
    g.scale.setScalar(m.v * (1 + e * 0.045));
    g.rotation.y = -m.x * 0.03;
  }

  /** Reflektor nađe onoga koga igrač gleda, a ostatak sale malo potamni. */
  private rasvjeta(meko: number) {
    const m = MJESTA[this.gleda];
    const { lice, kljucno, nebo, lampa } = this.svjetlo;
    this.jako += ((m ? 1 : 0) - this.jako) * meko;
    const j = this.jako;
    if (m) {
      lice.c.lerp(V.set(m.x, m.y + 2.6 * m.v, m.z + 0.8), Math.min(1, meko * 1.6));
      lice.p.lerp(V.set(m.x * 0.6, m.y + 13, m.z + 13), Math.min(1, meko * 1.6));
      this.oreol.position.set(m.x, m.y + 3.4 * m.v, m.z - 1.9 * m.v);
      this.oreol.scale.setScalar(m.v);
    }
    lice.jacina = SVJETLO.lice * j;
    kljucno.jacina = SVJETLO.kljucno * (1 - 0.32 * j);
    nebo.jacina = SVJETLO.nebo * (1 - 0.18 * j);
    lampa.jacina = SVJETLO.lampa * (1 - 0.32 * j);
    this.tkanine.material.color.setScalar(1 - 0.35 * j);
    this.oreol.visible = j > 0.4 && !!m;
  }

  /** Izabran je: fascikla s resorom iskoči pred njega; kad se predomisli, nestane u ladici. */
  private fascikliraj(n: number, da: boolean, dt: number) {
    const q = this.stanje[n]!;
    const prije = q.fascikla;
    if (da ? prije === 1 : prije === 0) return;
    q.fascikla = Math.min(1, Math.max(0, prije + (da ? dt / 0.42 : -dt / 0.2)));
    const resor = this.s?.ponuda.find((p) => p.lider === LIDERSKE[n])?.resor;
    const f = resor && this.fascikle[SALTERI.indexOf(resor)];
    if (!f) return;
    const m = MJESTA[n]!;
    const v0 = m.v * (1 + q.istaknut * 0.045);
    const x = q.fascikla;
    f.visible = x > 0.01;
    // Padne odozgo, odskoči od čohe i malo se zanjiše.
    const pad = da ? Math.min(1, x / 0.55) : 1;
    const skok = da ? Math.abs(Math.sin(Math.max(0, x - 0.55) * 7)) * (1 - x) * 0.9 : 0;
    const v = da ? 0.7 + 0.3 * pad : glatko(x);
    f.position.set(m.x - 0.12, m.y + (da ? (1 - pad * pad) * 4.2 + skok : (x - 1) * 0.4) * m.v, m.z + 3.1 * v0);
    f.rotation.set(-0.3 - (1 - pad) * 0.6, 0, (n % 2 ? 1 : -1) * (0.03 + (1 - x) * 0.35));
    f.scale.setScalar(Math.max(0.01, v) * m.v);
    if (!da || prije >= 0.55 || x < 0.55) return;
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      this.o.cestice.dodaj({
        x: m.x + Math.cos(a) * 1.1 * m.v, y: m.y + 0.15, z: m.z + 2.9 * m.v, vx: Math.cos(a) * 2.6, vy: 1.5 + Math.random() * 3.2, vz: Math.abs(Math.sin(a)) * 1.8,
        boja: i % 3 ? ZLATNA : PRASINA, a: i % 3 ? 1 : 0.35, v0: i % 3 ? 0.2 : 0.4, v1: i % 3 ? 0.12 : 1.1, zivot: 0.6 + Math.random() * 0.4, tezina: i % 3 ? 9 : 0.5, oblik: i % 3 ? 1 : undefined,
      });
    }
  }

  /** Lider je cijeli stub iznad svog stola. Prednji red ima prednost, osim iznad glava. */
  pogodak(r: THREE.Ray): Pogodak | null {
    for (const red of [1, 0] as const) {
      const q = RED[red];
      const k = (q.z + 1.6 * q.v - r.origin.z) / r.direction.z;
      const x = r.origin.x + r.direction.x * k;
      const y = (r.origin.y + r.direction.y * k - q.y) / q.v;
      if (y < -1.4 || y > 7.2 || Math.abs(x) > q.x + 2.6 * q.v) continue;
      const i = Math.min(1, Math.max(-1, Math.round(x / q.x)));
      // Između glava prednjeg reda vidi se pločica onoga iza.
      if (red === 1 && y > 4.4 && Math.abs(x - i * q.x) > 1.35) continue;
      return { sta: 'lider', lider: LIDERSKE[(red ? 3 : 0) + i + 1]! };
    }
    return null;
  }

  tacka(sta: TackaScene, v: THREE.Vector3): boolean {
    const m = sta.startsWith('lider-') ? MJESTA[LIDERSKE.indexOf(sta.slice(6) as LiderId)] : undefined;
    if (!m) return false;
    v.set(m.x, m.y + 6.3 * m.v, m.z);
    return true;
  }

  unisti() {
    for (const l of this.likovi) l.unisti();
    this.tkanine?.material.dispose();
    pocisti(this.o.mat, this.grupa, [this.atlas]);
  }
}

/* ───────────── Nepomični dio ───────────── */

function* dvoranica(g: Gradnja): Generator<void> {
  const z = ZID_Z;
  // Ukrasni vijenac iznad zavjese.
  for (let i = -5; i <= 5; i++) g.obruc('metal', 3.6, 0.09, i * 7.2, 21.4, z + 1.1, { boja: M.mesing, tama: 0, s: [1, 0.55, 1], rz: Math.PI, baca: false }, 20, 5, Math.PI);
  // Natpis visi na lancima iznad zadnjeg reda.
  g.na(0, 16.35, z + 1.6, 0, () => {
    g.kut('metal', 11.4, 1.95, 0.2, 0, 0, 0, { boja: M.mesing, tama: 0, ivica: 0.06, baca: false });
    g.slika('natpis-pregovora', 760, 116, natpis(VRH_NATPISI.pregovori), 11.1, 1.68, 0, 0, 0.12, { tama: 0 });
    for (const s of [-1, 1]) g.cijev('metal', [[s * 4.6, 0.95, 0], [s * 4.9, 7, -0.2]], 0.06, { boja: M.mesing, tama: 0, baca: false }, 2, 5);
    g.ravan('sjaji', 23, 7, 0, 0.2, 0.5, { boja: '#7a4f24' });
  }, 1, 0.1);
  yield;
  for (const s of [-1, 1] as const) g.na(s * 12.6, RED[0].y + 2.4, z + 2.2, 0, () => zastava(g, 'bih', zastavaBiH, 3.6, 6.4, s === 1 ? -1 : 1));
  yield;
  // Podij zadnjeg reda i tepih.
  g.kut('orah', 56, RED[0].y - DNO, 8, 0, (RED[0].y + DNO) / 2 - 1.6, -12.5, { boja: '#8a5f4c', ivica: 0.12, sara: 0.5, tama: 0.4, baca: false });
  g.kut('tkanina', 70, 0.3, 40, 0, DNO - 0.15, 0, { boja: '#5b1c22', tama: 0, baca: false });
  yield;
  RED.forEach((r) => {
    const kraj = r.z + PLOCA * r.v;
    const iza = r.z - 0.4 * r.v;
    // Ploča pod čohom, zlatna traka po ivici i suknjica do poda.
    g.kut('tkanina', r.pola * 2, 0.34, kraj - iza, 0, r.y - 0.17, (kraj + iza) / 2, { boja: COHA, ivica: 0.12, tama: 0 });
    g.kut('metal', r.pola * 2 + 0.06, 0.09, 0.09, 0, r.y - 0.42, kraj + 0.02, { boja: M.mesing, tama: 0, ivica: 0.03, baca: false });
    for (const s of [-1, 1]) g.kut('tkanina', 0.3, 7.6, kraj - iza - 0.2, s * (r.pola - 0.15), r.y - 4, (kraj + iza) / 2, { boja: '#185537', ivica: 0.06, tama: 0.5, baca: false });
  });
  yield;
  for (let n = 0; n < LIDERSKE.length; n++) {
    const m = MJESTA[n]!;
    g.na(m.x, m.y, m.z, 0, () => {
      // Stolica: ista za svakoga (i svakome tijesna).
      g.na(0, 0, -1.2, 0, () => {
        g.kut('orah', 3.5, 7.2, 0.36, 0, 0.9, -0.16, { boja: '#8b5a45', ivica: 0.16, baca: false });
        g.kut('sat', 3.05, 6.7, 0.46, 0, 0.8, 0, { boja: KOZA, ivica: 0.22, tama: 0.4, baca: false });
        for (const s of [-1, 1]) g.kugla('metal', 0.16, s * 1.62, 4.55, -0.1, { boja: M.mesing, tama: 0, baca: false }, 8);
      });
      g.sjena(0, 0, 1.4, 5, 3.4);
      // Ime je na ivici stola, dijelom preko čohe, da ne zaklanja kafu.
      g.na(0, -0.42, PLOCA + 0.12, 0, () => {
        g.kut('metal', 3.05, 0.94, 0.1, 0, 0, 0, { boja: '#c7993f', tama: 0, ivica: 0.04, baca: false });
        g.slika(`lider-${LIDERSKE[n]!}`, 268, 72, plocica(LIDER[LIDERSKE[n]!].ime), 2.95, 0.84, 0, 0, 0.06, { tama: 0 });
      }, 1, -0.34);
    }, m.v);
    yield;
  }
}

interface Tkanina { w: number; h: number; x: number; y: number; z: number; boja: string; n: number; dub: number; visina: readonly (readonly [number, number])[] }

/**
 * Zavjesa i suknjice stolova pokrivaju pola ekrana, a miruju, pa im je svjetlo upisano u tačke: kartica za njih
 * ne računa ni lampe ni sjenke. `visina` su redovi od vrha: [dio visine, koliko je tu svijetlo].
 */
function nabori(lista: readonly Tkanina[]): THREE.BufferGeometry {
  const p: number[] = [];
  const c: number[] = [];
  const i: number[] = [];
  const b = new THREE.Color();
  for (const { w, h, x, y, z, boja, n, dub, visina } of lista) {
    const k = n * 6;
    const od = p.length / 3;
    const r = visina.length;
    for (let a = 0; a <= k; a++) {
      const f = a / k;
      const faza = f * n * Math.PI * 2 + Math.sin(f * 37) * 0.9;
      visina.forEach(([d, svjetlo], q) => {
        const jako = dub * (0.55 + 0.45 * d);
        const px = x + (f - 0.5) * w;
        const pz = z + Math.sin(faza) * jako;
        p.push(px, y - d * h, pz);
        const nagib = (Math.cos(faza) * jako * n * Math.PI * 2) / w;
        // Lampa je gore lijevo naprijed; prema krajevima sale svjetlo pada, a u naborima je tamnije.
        const na = Math.max(0, (nagib * 0.42 + 0.9) / Math.hypot(nagib, 1));
        const s = svjetlo * (0.3 + 0.62 * na + 0.16 * Math.sin(faza)) / (1 + (px / 19) ** 2);
        b.set(boja).multiplyScalar(s);
        c.push(b.r * 1.06, b.g, b.b * 0.9);
        if (a < k && q < r - 1) {
          const t = od + a * r + q;
          i.push(t, t + 1, t + r + 1, t, t + r + 1, t + r);
        }
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(i);
  return g;
}

/** Zavjesa preko cijelog zida i po jedna suknjica za svaki sto. */
const TKANINE: readonly Tkanina[] = [
  { w: 84, h: 27, x: 0, y: 22, z: ZID_Z, boja: BORDO, n: 70, dub: 0.42, visina: [[0, 0.5], [0.2, 1.05], [0.5, 1.15], [1, 0.4]] },
  ...RED.map((r, red) => {
    const h = red ? -DNO : r.y + 1.5;
    return {
      w: r.pola * 2 - 0.1, h, x: 0, y: r.y - 0.3, z: r.z + PLOCA * r.v - 0.12, boja: '#22703c', n: red ? 38 : 44, dub: 0.1,
      visina: [[0, 0.35], [0.05, 0.75], [0.2, 1.1], [0.55, 0.85], [1, 0.4]] as const,
    };
  }),
];

/** Uspravna fascikla s jezičkom: ime resora se čita preko cijelog stola. */
function fascikla(g: Gradnja, resor: string) {
  g.kut('mat', 2.7, 1.72, 0.05, 0, 0.88, -0.1, { boja: '#c98a35', ivica: 0.02, tama: 0.1 });
  g.kut('mat', 0.95, 0.3, 0.05, -0.78, 1.83, -0.1, { boja: '#c98a35', ivica: 0.02, tama: 0 });
  g.kut('mat', 2.5, 1.62, 0.07, 0.03, 0.9, -0.05, { boja: '#fbf6e8', ivica: 0.01, tama: 0 });
  g.kut('mat', 2.7, 1.62, 0.06, 0, 0.83, 0.02, { boja: '#e9ad4c', ivica: 0.02, tama: 0.12 });
  g.slika(`resor-${resor}`, 236, 128, naljepnica(resor), 2.5, 1.36, 0, 0.84, 0.056, { tama: 0 });
}

const naljepnica = (t: string): Parameters<Gradnja['slika']>[3] => (c, w, h) => {
  c.fillStyle = '#fdf8ea';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#b3261e';
  c.lineWidth = 5;
  c.strokeRect(6, 6, w - 12, h - 12);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#b3261e';
  c.letterSpacing = '5px';
  c.font = '700 27px Arial,sans-serif';
  c.fillText('RESOR', w / 2 + 2, h * 0.28);
  c.letterSpacing = '0px';
  c.fillStyle = '#23180f';
  c.font = `700 58px ${SERIF}`;
  const s = c.measureText(t).width;
  if (s > w - 30) c.font = `700 ${Math.floor((58 * (w - 30)) / s)}px ${SERIF}`;
  c.fillText(t, w / 2, h * 0.65);
};

const plocica = (ime: string): Parameters<Gradnja['slika']>[3] => (c, w, h) => {
  const l = c.createLinearGradient(0, 0, w, h);
  l.addColorStop(0, '#f6e2a8');
  l.addColorStop(0.5, '#d9ae55');
  l.addColorStop(1, '#efd594');
  c.fillStyle = l;
  c.fillRect(0, 0, w, h);
  const [prvo, ...ostalo] = ime.split(' ');
  c.fillStyle = '#2a1706';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 20px ${SERIF}`;
  c.fillText(prvo!, w / 2, h * 0.24, w - 20);
  c.font = `700 39px ${SERIF}`;
  c.fillText(ostalo.join(' ').toLocaleUpperCase('bs'), w / 2, h * 0.65, w - 30);
};

const natpis = (t: string): Parameters<Gradnja['slika']>[3] => (c, w, h) => {
  const l = c.createLinearGradient(0, 0, 0, h);
  l.addColorStop(0, '#152c63');
  l.addColorStop(1, '#0c1b42');
  c.fillStyle = l;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#d9b05c';
  c.lineWidth = 3;
  c.strokeRect(9, 9, w - 18, h - 18);
  c.fillStyle = '#f4d68c';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.letterSpacing = '3px';
  c.font = `700 62px ${SERIF}`;
  c.fillText(t, w / 2, h * 0.54, w - 50);
};

const ZLATNA = new THREE.Color('#ffd46a');
const PRASINA = new THREE.Color('#efe0c8');
/** Otprilike gdje je igrač: lideri gledaju u njega kad niko nema riječ. */
const IGRAC = new THREE.Vector3(0, 13, 15);
const V = new THREE.Vector3();
