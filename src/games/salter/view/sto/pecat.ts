import * as THREE from 'three';
import type { NabavkaId } from '../../ugovor';
import { Gradnja, type Atlas } from '../gradnja';
import type { Grijanje } from '../grijanje';
import type { Materijali } from '../materijali';
import type { Komadi } from '../poslovi';
import { SERIF } from './list';
import { Lutka } from './lutka';
import { MP } from './papir';

/** Nadogradnje pečata po redu; u ruci je uvijek najbolja kupljena. */
export const PECATI = ['gumeni-pecat', 'jastucic', 'samomastilni', 'pecat-datum', 'pecat-obje-ruke', 'mesingani-pecat', 'hidraulicni-pecat'] as const satisfies readonly NabavkaId[];

/** Trajanje pada do papira. */
export const PAD_S = 0.06;
const DRZI_S = 0.04;
const VRATI_S = 0.22;

const MESING = '#d9a94b';
const CELIK = '#c3cacc';
const GUMA = '#3a2a72';

type Model = (g: Gradnja) => void;

/** Tokarena drška: vrat, trbuh i vrh. */
const DRSKA = [[0.36, 0.78], [0.31, 0.95], [0.31, 1.2], [0.42, 1.55], [0.6, 1.98], [0.64, 2.32], [0.55, 2.64], [0.34, 2.84], [0, 2.9]] as const;
const OSNOVA = [[0.97, 0.16], [1.02, 0.26], [0.98, 0.42], [0.7, 0.58], [0.44, 0.7], [0.36, 0.8]] as const;

const guma = (g: Gradnja, r = 0.95, boja = GUMA) => {
  g.tokOstro('sat', [[0, 0], [r, 0], [r + 0.02, 0.04], [r + 0.02, 0.17], [0, 0.17]], 0, 0, 0, { boja, tama: 0.3 }, 36);
};

const stari: Model = (g) => {
  guma(g, 0.92, '#4a4460');
  g.tok('staro', [[0.96, 0.16], [0.98, 0.3], [0.86, 0.46], [0.5, 0.56], [0.36, 0.66]], 0, 0, 0, { boja: '#b58a5c', sara: 5 }, 30);
  g.tok('staro', [[0.34, 0.6], [0.3, 0.9], [0.34, 1.4], [0.45, 1.9], [0.47, 2.2], [0.36, 2.44], [0, 2.52]], 0, 0, 0, { boja: '#a87c50', sara: 5 }, 24);
  // Zalijepljen flasterom i gumicom: pečat iz 1987.
  g.tokOstro('mat', [[0.355, 1.02], [0.365, 1.05], [0.38, 1.36], [0.375, 1.42]], 0, 0, 0, { boja: '#e9dcc0', tama: 0 }, 24);
  g.kut('mat', 0.2, 0.36, 0.03, 0.1, 1.2, 0.375, { boja: '#f3e8d0', rz: 0.3, tama: 0 });
  for (const y of [0.72, 0.79]) g.obruc('sat', 0.36, 0.035, 0, y, 0, { boja: '#b4472f', rx: Math.PI / 2, rz: 0.06 }, 24, 6);
  g.kut('mat', 0.5, 0.02, 0.26, 0, 0.45, 0.86, { boja: '#efe2c4', rx: 0.62, tama: 0 });
};

const gumeni: Model = (g) => {
  guma(g);
  g.tok('orah', OSNOVA, 0, 0, 0, { sara: 6 }, 40);
  g.tokOstro('metal', [[0.36, 0.76], [0.45, 0.78], [0.47, 0.88], [0.4, 0.93], [0.45, 0.98], [0.45, 1.05], [0.34, 1.08]], 0, 0, 0, { boja: MESING, tama: 0 }, 32);
  g.tok('orah', DRSKA, 0, 0, 0, { sara: 6 }, 32);
  g.kugla('metal', 0.13, 0, 2.89, 0, { boja: MESING, s: [1, 0.5, 1], tama: 0 }, 14);
  g.kut('metal', 0.3, 0.05, 0.22, 0, 0.44, 0.93, { boja: MESING, rx: 0.7, tama: 0 });
};

const lakirani: Model = (g) => {
  guma(g, 0.99);
  g.tokOstro('metal', [[1.02, 0.17], [1.06, 0.2], [1.06, 0.3], [1.02, 0.33]], 0, 0, 0, { boja: CELIK, tama: 0 }, 40);
  g.tok('sjaj', [[1, 0.32], [0.96, 0.44], [0.66, 0.56], [0.42, 0.7], [0.36, 0.82]], 0, 0, 0, { boja: '#1f5a41' }, 40);
  g.tokOstro('metal', [[0.34, 0.8], [0.42, 0.82], [0.42, 0.96], [0.34, 0.98]], 0, 0, 0, { boja: CELIK, tama: 0 }, 32);
  g.tok('sjaj', [[0.34, 0.96], [0.27, 1.2], [0.3, 1.5], [0.56, 1.86], [0.68, 2.25], [0.58, 2.62], [0.32, 2.8], [0, 2.86]], 0, 0, 0, { boja: '#1c1716' }, 32);
  g.obruc('metal', 0.3, 0.045, 0, 1.46, 0, { boja: CELIK, rx: Math.PI / 2, tama: 0 }, 28, 8);
};

const samomastilni: Model = (g) => {
  // Okvir s nožicom i kućište koje klizi kroz njega.
  g.tokOstro('sat', [[0.78, 0], [1.02, 0], [1.05, 0.05], [1.05, 0.24], [0.98, 0.3], [0.78, 0.3]], 0, 0, 0, { boja: '#22262b' }, 36);
  guma(g, 0.76);
  for (const s of [-1, 1]) {
    g.kut('sat', 0.2, 1.5, 0.62, s * 0.86, 1, 0, { boja: '#22262b', ivica: 0.08 });
    g.kut('metal', 0.05, 1.05, 0.12, s * 0.98, 1.02, 0, { boja: CELIK, tama: 0 });
    g.valj('sat', 0.1, 0.1, 0.12, s * 1, 0.72, 0, { boja: '#b3261e', rz: Math.PI / 2 }, 14);
  }
  g.kut('sat', 1.52, 1.25, 1.1, 0, 1.22, 0, { boja: '#b3261e', ivica: 0.16 });
  g.kut('sat', 1.66, 0.34, 1.24, 0, 1.9, 0, { boja: '#8e1d17', ivica: 0.12 });
  g.tok('sat', [[0.62, 2.04], [0.66, 2.16], [0.6, 2.4], [0.42, 2.54], [0, 2.58]], 0, 0, 0, { boja: '#22262b' }, 32);
  // Prozorčić s primjerom otiska.
  g.slika('mini-otisak', 150, 100, (c, w, h) => {
    c.fillStyle = '#fdf8ea';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = '#4b3a8c';
    c.lineWidth = 4;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.font = `700 24px ${SERIF}`;
    c.textAlign = 'center';
    c.fillText('RIJEŠENO', w / 2, 44);
    c.font = '700 17px Arial';
    c.fillText('šalter 1', w / 2, 74);
  }, 0.98, 0.66, 0, 1.28, 0.56, { tama: 0 });
  g.kut('staklo', 1.06, 0.74, 0.03, 0, 1.28, 0.58);
};

const datumski: Model = (g) => {
  guma(g, 0.93);
  g.tokOstro('metal', [[0.97, 0.17], [1, 0.2], [1, 0.36], [0.94, 0.4], [0.4, 0.42]], 0, 0, 0, { boja: CELIK, tama: 0 }, 36);
  for (const s of [-1, 1]) {
    g.kut('metal', 0.09, 1.1, 0.72, s * 0.68, 0.94, 0, { boja: CELIK, tama: 0.15 });
    // Nareckani točkići za dan i godinu.
    g.valj('sat', 0.36, 0.36, 0.14, s * 0.82, 0.98, 0, { boja: '#2b211a', rz: Math.PI / 2, tama: 0 }, 14);
    g.valj('metal', 0.12, 0.12, 0.2, s * 0.84, 0.98, 0, { boja: MESING, rz: Math.PI / 2, tama: 0 }, 12);
  }
  // Trake s brojevima.
  const br = ['24', '25', '26', 'DEC', 'JAN', '’26', '’27'];
  for (let i = 0; i < 4; i++) {
    const x = -0.45 + i * 0.3;
    g.valj('sat', 0.46, 0.46, 0.26, x, 0.98, 0, { boja: i % 2 ? '#efe5cb' : '#e2d3ad', rz: Math.PI / 2, tama: 0 }, 22);
    g.slika(`traka${i}`, 64, 150, (c, w, h) => {
      c.fillStyle = i % 2 ? '#fbf3dc' : '#efe2c0';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#7b2019';
      c.font = '700 28px Arial';
      c.textAlign = 'center';
      for (let k = 0; k < 3; k++) c.fillText(br[(i * 2 + k) % br.length]!, w / 2, 36 + k * 48);
      c.strokeStyle = '#00000055';
      for (let k = 1; k < 3; k++) {
        c.beginPath();
        c.moveTo(0, k * 49);
        c.lineTo(w, k * 49);
        c.stroke();
      }
    }, 0.25, 0.6, x, 0.98, 0.475, { tama: 0 });
  }
  g.kut('metal', 1.5, 0.14, 0.76, 0, 1.52, 0, { boja: CELIK, tama: 0 });
  g.valj('metal', 0.14, 0.2, 0.36, 0, 1.74, 0, { boja: CELIK, tama: 0 }, 18);
  g.tok('sjaj', [[0.18, 1.84], [0.34, 1.94], [0.6, 2.24], [0.64, 2.52], [0.5, 2.8], [0.26, 2.94], [0, 2.98]], 0, 0, 0, { boja: '#241d1b' }, 32);
};

const crveni: Model = (g) => {
  guma(g, 0.93, '#7b2230');
  g.tok('sjaj', OSNOVA, 0, 0, 0, { boja: '#a3271e' }, 36);
  g.tokOstro('metal', [[0.36, 0.76], [0.46, 0.8], [0.46, 1], [0.34, 1.06]], 0, 0, 0, { boja: MESING, tama: 0 }, 30);
  g.tok('sjaj', DRSKA, 0, 0, 0, { boja: '#8c1f18' }, 30);
  g.kugla('metal', 0.15, 0, 2.88, 0, { boja: MESING, s: [1, 0.6, 1], tama: 0 }, 14);
};

const lijevi: Model = (g) => {
  guma(g, 0.93);
  g.tok('sjaj', OSNOVA, 0, 0, 0, { boja: '#20406b' }, 36);
  g.tokOstro('metal', [[0.36, 0.76], [0.46, 0.8], [0.46, 1], [0.34, 1.06]], 0, 0, 0, { boja: MESING, tama: 0 }, 30);
  g.tok('sjaj', DRSKA, 0, 0, 0, { boja: '#1a345a' }, 30);
  g.kugla('metal', 0.15, 0, 2.88, 0, { boja: MESING, s: [1, 0.6, 1], tama: 0 }, 14);
};

const mesingani: Model = (g) => mesing(g, '#a3271e');
/** Svečani, za dvoranu Predsjedništva: presa tamo ne smije. */
const svecani: Model = (g) => mesing(g, '#1d3f9e');
const mesing = (g: Gradnja, kapa: string) => {
  guma(g, 1);
  g.tokOstro('metal', [[1.03, 0.17], [1.08, 0.2], [1.08, 0.38], [1.03, 0.41], [1.03, 0.46], [0.94, 0.5], [0.62, 0.62], [0.5, 0.72], [0.5, 0.82], [0.4, 0.88]], 0, 0, 0, { boja: MESING, tama: 0.1 }, 36);
  // Ugravirani žljebovi po obodu: sitne kutije bez skošenja.
  g.daleko(() => {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      g.kut('metal', 0.05, 0.12, 0.03, Math.sin(a) * 1.085, 0.29, Math.cos(a) * 1.085, { boja: '#8a6220', ry: a, tama: 0 });
    }
  });
  g.tok('metal', [[0.4, 0.86], [0.3, 1.02], [0.28, 1.3], [0.36, 1.5], [0.3, 1.66], [0.44, 1.86], [0.68, 2.2], [0.72, 2.5], [0.56, 2.82], [0.3, 2.96], [0, 3]], 0, 0, 0, { boja: '#e2b355', tama: 0.05 }, 36);
  for (const y of [1.5, 1.86]) g.obruc('metal', y > 1.6 ? 0.45 : 0.38, 0.05, 0, y, 0, { boja: '#a87726', rx: Math.PI / 2, tama: 0 }, 28, 5);
  g.kugla('sjaj', 0.17, 0, 3.02, 0, { boja: kapa, s: [1, 0.55, 1], tama: 0 }, 16);
};

/** Pokretna glava prese; stub je u `presa`, a cilindar i manometar u `krak`. */
const glavaPrese: Model = (g) => {
  guma(g, 1.02);
  g.tokOstro('metal', [[1.05, 0.17], [1.1, 0.2], [1.1, 0.46], [1.02, 0.52], [0.42, 0.56], [0.42, 0.74], [0.24, 0.78]], 0, 0, 0, { boja: CELIK, tama: 0.1 }, 40);
  g.valj('metal', 0.23, 0.23, 2.1, 0, 1.75, 0, { boja: '#e6ecee', tama: 0 }, 22);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.valj('metal', 0.08, 0.08, 0.1, Math.sin(a) * 0.76, 0.58, Math.cos(a) * 0.76, { boja: '#8e979a', tama: 0 }, 6);
  }
};

const ZUTA = '#d9a520';
/** Presa leži duž svog klipa: koliko je zakrenuta, koliko je stub daleko od M. P. i koliko se glava povuče dok miruje. */
const PRESA_UGAO = 0.33;
const KLIP = 3.42;
const POVUCE = 2.28;
/** Glava se povlači tek kad se digne, i to polako; pri brzom pečatanju zato ostaje nad papirom. */
const POVLACI_OD = 0.22;
const POVLACI_S = 0.4;
/** Manometar je na čelu kraka, pa se vidi i kad presa miruje i kad udara. */
const MANO = { x: 0.02, y: 3.52, z: 0.76, rx: -0.42, ry: -0.5 } as const;

/** Nepomični dio hidraulične prese: stub desno od papira, vodilica klipa i crijeva. */
const presa: Model = (g) => {
  g.kut('sat', 1.5, 1.05, 1.5, KLIP, -0.26, 0.05, { boja: '#2f5a49', ivica: 0.08 });
  g.kut('sat', 0.8, 2.9, 0.86, KLIP, 1.6, 0, { boja: '#2f5a49', ivica: 0.1 });
  for (const y of [0.62, 1.4, 2.18]) g.kut('sat', 0.82, 0.2, 0.88, KLIP, y, 0, { boja: ZUTA, tama: 0, ivica: 0.02 });
  g.kut('sat', 1.04, 0.96, 1.06, KLIP, 3.4, 0, { boja: '#2f5a49', ivica: 0.12 });
  g.valj('metal', 0.38, 0.38, 0.16, KLIP - 0.56, 3.4, 0, { boja: MESING, rz: Math.PI / 2, tama: 0 }, 22);
  // Crijeva od vodilice do pumpe u postolju.
  g.cijev('sat', [[KLIP - 0.2, 3.7, -0.5], [KLIP - 0.1, 4.3, -1], [KLIP + 0.5, 3.2, -1.4], [KLIP + 0.5, 0.2, -0.7]], 0.12, { boja: '#1d1a19', tama: 0 }, 30, 8);
  g.cijev('sat', [[KLIP + 0.2, 3.7, -0.5], [KLIP + 0.5, 4.1, -0.9], [KLIP + 0.9, 2.6, -1], [KLIP + 0.7, 0.2, -0.5]], 0.12, { boja: '#7a221b', tama: 0 }, 30, 8);
};

/** Pokretni krak prese: hromirani klip koji izlazi iz vodilice i na njemu cilindar. Ishodište je osa cilindra. */
const krak = (g: Gradnja) => {
  g.valj('metal', 0.25, 0.25, KLIP + 0.3, 0.45 + (KLIP + 0.3) / 2, 3.4, 0, { boja: '#e6ecee', rz: Math.PI / 2, tama: 0 }, 22);
  g.kut('sat', 1.2, 0.7, 1.16, 0.06, 3.4, 0, { boja: '#2f5a49', ivica: 0.12 });
  g.tokOstro('metal', [[0.3, 2.62], [0.52, 2.64], [0.52, 2.84], [0.46, 2.9], [0.46, 4.1], [0.52, 4.16], [0.52, 4.34], [0.3, 4.4], [0, 4.4]], 0, 0, 0, { boja: '#aeb7ba', tama: 0.1 }, 28);
  for (const y of [3.13, 3.67]) g.kut('sat', 1.22, 0.1, 1.18, 0.06, y, 0, { boja: ZUTA, tama: 0, ivica: 0.02 });
  g.na(MANO.x, MANO.y, MANO.z, MANO.ry, () => {
    g.valj('metal', 0.52, 0.52, 0.24, 0, 0, -0.125, { boja: MESING, rx: Math.PI / 2, tama: 0 }, 30);
    g.obruc('metal', 0.5, 0.05, 0, 0, 0, { boja: '#f0c667', tama: 0 }, 30, 6);
  }, 1, MANO.rx);
};

const brojcanik: Model = (g) => {
  g.slika('manometar', 200, 200, (c, w) => {
    c.fillStyle = '#fbf6e6';
    c.fillRect(0, 0, w, w);
    c.translate(w / 2, w / 2);
    for (let i = 0; i <= 20; i++) {
      const a = -2.3 + (i / 20) * 4.6;
      c.strokeStyle = i > 15 ? '#b3261e' : '#241d18';
      c.lineWidth = i % 5 ? 3 : 6;
      c.beginPath();
      c.moveTo(Math.sin(a) * 84, -Math.cos(a) * 84);
      c.lineTo(Math.sin(a) * (i % 5 ? 72 : 62), -Math.cos(a) * (i % 5 ? 72 : 62));
      c.stroke();
    }
    c.fillStyle = '#241d18';
    c.textAlign = 'center';
    c.font = '700 22px Arial';
    c.fillText('bar', 0, 50);
    c.font = '700 15px Arial';
    c.fillText('NE DIRAJ', 0, 72);
  }, 0.72, 0.72, 0, 0, 0.004, { tama: 0 });
};

const kazaljka = (g: Gradnja) => {
  g.kut('sat', 0.055, 0.36, 0.02, 0, 0.11, 0.03, { boja: '#a3271e', tama: 0, ivica: 0.005 });
};

const MODELI: readonly Model[] = [stari, gumeni, lakirani, samomastilni, datumski, crveni, mesingani, glavaPrese];

interface Ruka {
  grupa: THREE.Group;
  /** Mokra tinta na gumi; vidi se dok ima pečata s tintom. */
  mokro: THREE.Mesh;
  sjena: THREE.Mesh;
  t: number;
  v: number;
  v0: number;
  udario: boolean;
  miruje: number;
  dodir: THREE.Vector3;
  odmor: THREE.Vector3;
  nagib: number;
}

/** Pečat na podlozi. Koordinate su u ishodištu podloge za pisanje (sredina papira, y = okomito na nju). */
export class Pecat {
  readonly grupa = new THREE.Group();
  private ruke: Ruka[] = [];
  /** Modeli sljedeće nadogradnje, da kupovina ne zastane. */
  private spremni = new Map<Model, THREE.Group>();
  private stalak: THREE.Group | null = null;
  /** Krak i kazaljka prese; druga je spremljena za kupovinu koja tek dolazi. */
  private krak: Lutka | null = null;
  private spremanKrak: Lutka | null = null;
  private brojcanik: THREE.Group | null = null;
  /** 1 = glava prese je povučena desno od papira, 0 = iznad M. P. */
  private povuceno = 1;
  private povucenoOd = 1;
  private pritisak = 0;
  nivo = -1;
  private obje = false;
  private sljedeca = 0;
  private sjenaMat: THREE.MeshBasicMaterial;
  /** Pečat je dotakao papir: mjesto u ravni papira i ugao otiska. */
  onDodir: ((x: number, z: number, ugao: number) => void) | null = null;
  private umace = -1;
  /** Dok je u ruci svečani pečat, igračev čeka ovdje. */
  private odlozen: { ruke: Ruka[]; stalak: THREE.Group | null; krak: Lutka | null; brojcanik: THREE.Group | null } | null = null;
  private svecana: Ruka | null = null;
  private readonly mjestoTinte = new THREE.Vector3();
  private mokroMat = new THREE.MeshPhysicalMaterial({ color: '#2a12b8', roughness: 0.08, clearcoat: 1, emissive: '#2a10d8', emissiveIntensity: 0.55, transparent: true });
  /** 0–1: koliko je tinte ostalo na gumi. */
  tinta01 = 0;
  /** 0–1: na punom zamahu rub gume se usija. */
  zamah = 0;
  private vidiTintu = 0;
  private vreo = 0;

  constructor(private mat: Materijali, private atlas: Atlas) {
    this.sjenaMat = mat.uzmi('sjena') as THREE.MeshBasicMaterial;
  }

  /** Najbolji kupljeni pečat. Vraća true kad se model promijenio. */
  postavi(nabavka: readonly NabavkaId[]): boolean {
    let nivo = 0;
    PECATI.forEach((id, i) => {
      if (nabavka.includes(id)) nivo = i + 1;
    });
    const obje = nabavka.includes('pecat-obje-ruke') && nivo < 7;
    if (nivo === this.nivo && obje === this.obje) return false;
    if (this.odlozen) {
      // Kupovina usred sjednice: novi pečat sačeka kraj.
      this.svecani(false);
      this.postavi(nabavka);
      this.svecani(true);
      return true;
    }
    this.nivo = nivo;
    this.obje = obje;
    this.ocisti();
    this.ruke = [this.ruka(MODELI[nivo]!, nivo === 7 ? new THREE.Vector3(MP.x, 1.45, MP.y) : new THREE.Vector3(3.2, 0.95, MP.y - 0.75), new THREE.Vector3(MP.x, 0.02, MP.y), nivo === 7 ? 0 : -0.2)];
    if (obje) this.ruke.push(this.ruka(nivo === 6 ? mesingani : lijevi, new THREE.Vector3(-3.05, 0.95, MP.y + 0.35), new THREE.Vector3(-1.15, 0.02, MP.y - 0.05), 0.2));
    if (nivo === 7) {
      this.stalak = this.model(presa);
      this.krak = this.spremanKrak ?? odmah(Lutka.napravi(this.mat, KRAK));
      this.spremanKrak = null;
      this.brojcanik = this.model(brojcanik);
      this.brojcanik.rotation.set(MANO.rx, MANO.ry, 0, 'YXZ');
      this.stalak.add(this.krak.mreza, this.brojcanik);
      this.stalak.position.set(MP.x, 0, MP.y);
      this.stalak.rotation.y = PRESA_UGAO;
      this.povuceno = 1;
      this.grupa.add(this.stalak);
    }
    return true;
  }

  private model(m: Model): THREE.Group {
    const spreman = this.spremni.get(m);
    if (spreman) {
      this.spremni.delete(m);
      return spreman;
    }
    const g = new Gradnja(this.mat, this.atlas);
    m(g);
    return g.gotovo();
  }

  /** Svečani pečat napravljen unaprijed, da ulazak u dvoranu ne zastane. */
  *pripremiSvecani(grijanje: Grijanje): Komadi {
    if (this.svecana || this.spremni.has(svecani)) return;
    const g = new Gradnja(this.mat, this.atlas);
    svecani(g);
    yield;
    const grupa = yield* g.slozi();
    this.spremni.set(svecani, grupa);
    yield* grijanje.zagrij(grupa);
  }

  /** Uzmi svečani pečat, ili vrati igračev. */
  svecani(da: boolean) {
    if (da === (this.odlozen !== null)) return;
    if (da) {
      const { ruke, stalak, krak, brojcanik } = this;
      this.odlozen = { ruke, stalak, krak, brojcanik };
      this.svecana ??= this.ruka(svecani, new THREE.Vector3(3.62, 0.42, MP.y - 0.35), new THREE.Vector3(MP.x, 0.02, MP.y), -0.16);
      this.ruke = [this.svecana];
      this.stalak = this.krak = this.brojcanik = null;
      this.vidiSe(ruke, stalak, false);
      this.vidiSe(this.ruke, this.stalak, true);
    } else {
      const o = this.odlozen!;
      this.vidiSe(this.ruke, this.stalak, false);
      this.odlozen = null;
      Object.assign(this, o);
      this.vidiSe(this.ruke, this.stalak, true);
    }
    for (const r of this.ruke) Object.assign(r, { t: 9, v: 1, udario: true, miruje: 9 });
  }

  private vidiSe(ruke: Ruka[], stalak: THREE.Group | null, da: boolean) {
    for (const r of ruke) r.grupa.visible = r.sjena.visible = da;
    if (stalak) stalak.visible = da;
  }

  /** Složi unaprijed ono što dolazi u ruku poslije sljedeće kupovine pečata. */
  *pripremi(grijanje: Grijanje): Komadi {
    const n = this.nivo + 1;
    if (n > PECATI.length) return;
    for (const m of [MODELI[n]!, ...(PECATI[n - 1] === 'pecat-obje-ruke' ? [lijevi] : []), ...(n === 7 ? [presa, brojcanik] : [])]) {
      if (this.spremni.has(m)) continue;
      const g = new Gradnja(this.mat, this.atlas);
      m(g);
      yield;
      const grupa = yield* g.slozi();
      this.spremni.set(m, grupa);
      yield* grijanje.zagrij(grupa);
    }
    if (n !== 7 || this.spremanKrak) return;
    this.spremanKrak = yield* Lutka.napravi(this.mat, KRAK);
    yield* grijanje.zagrij(this.spremanKrak.mreza);
  }

  private ruka(m: Model, odmor: THREE.Vector3, dodir: THREE.Vector3, nagib: number): Ruka {
    const grupa = this.model(m);
    const sjena = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), this.sjenaMat.clone());
    sjena.renderOrder = 2;
    // Traka mokre tinte oko gume i kap koja visi.
    const mokro = new THREE.Mesh(new THREE.LatheGeometry([[0.9, -0.03], [1.03, 0], [1.075, 0.09], [1.06, 0.2], [0.98, 0.25]].map(([a, b]) => new THREE.Vector2(a, b)), 34), this.mokroMat);
    mokro.visible = false;
    grupa.add(mokro);
    this.grupa.add(sjena, grupa);
    return { grupa, mokro, sjena, t: 9, v: 1, v0: 1, udario: true, miruje: 9, dodir, odmor, nagib };
  }

  private ocisti() {
    if (this.svecana && this.ruke[0] === this.svecana) this.svecani(false);
    for (const r of this.ruke) {
      r.sjena.geometry.dispose();
      (r.sjena.material as THREE.Material).dispose();
      ugasi(r.grupa);
      this.grupa.remove(r.grupa, r.sjena);
    }
    this.ruke = [];
    if (this.stalak) {
      ugasi(this.stalak);
      this.grupa.remove(this.stalak);
      this.stalak = this.krak = this.brojcanik = null;
    }
  }

  /** Novi dodir: stari udarac se odmah završi i počinje novi. */
  udari() {
    for (const r of this.ruke) if (!r.udario) this.kontakt(r);
    this.umace = -1;
    const r = this.ruke[this.sljedeca % this.ruke.length]!;
    this.sljedeca++;
    r.v0 = r.v;
    this.povucenoOd = this.povuceno;
    r.t = 0;
    r.udario = false;
    r.miruje = 0;
  }

  /** Umoči pečat u jastučić (samo prikaz). */
  umoci(lokalno: THREE.Vector3) {
    this.mjestoTinte.copy(lokalno);
    this.umace = 0;
  }

  private kontakt(r: Ruka) {
    r.udario = true;
    this.pritisak = 1;
    this.onDodir?.(r.dodir.x, r.dodir.z, (Math.random() - 0.5) * 0.62);
  }

  crtaj(dt: number, t: number) {
    this.pritisak = Math.max(0, this.pritisak - dt * 3);
    if (this.umace >= 0) {
      this.umace += dt / 0.42;
      if (this.umace >= 1) this.umace = -1;
    }
    // Traka blijedi i stanjuje se sa svakim utrošenim pečatom.
    this.vidiTintu += (this.tinta01 - this.vidiTintu) * Math.min(1, dt * 9);
    const mt = this.vidiTintu;
    this.vreo += (Math.max(0, this.zamah - 0.35) / 0.65 - this.vreo) * Math.min(1, dt * 6);
    const vr = this.vreo * (1 - Math.min(1, mt * 4));
    this.mokroMat.color.copy(TINTA_GUME).lerp(VRELO, vr);
    this.mokroMat.emissive.copy(TINTA_SJAJ).lerp(VRELO, vr);
    this.mokroMat.opacity = Math.min(1, Math.max(mt > 0.02 ? 0.25 + mt * 0.9 : 0, vr * 0.95));
    this.mokroMat.emissiveIntensity = Math.max(mt * (0.55 + Math.sin(t * 5) * 0.12), vr * (1.5 + Math.sin(t * 17) * 0.2));
    this.ruke.forEach((r, i) => {
      r.mokro.visible = mt > 0.02 || vr > 0.04;
      r.mokro.scale.set(1, Math.max(0.35 + mt * 0.9, vr * 0.7), 1);
      r.t += dt;
      r.miruje += dt;
      if (r.t < PAD_S) {
        const s = r.t / PAD_S;
        // Kad je pečat već dolje, prvo malo odskoči, da se svaki dodir vidi.
        r.v = r.v0 * (1 - s * s) + Math.max(0, 0.34 - r.v0) * Math.sin(s * Math.PI);
      } else {
        if (!r.udario) this.kontakt(r);
        const p = (r.t - PAD_S - DRZI_S) / VRATI_S;
        if (p <= 0) r.v = 0;
        else if (p < 1) {
          const q = p - 1;
          r.v = 1 + 2.1 * q * q * q + 1.1 * q * q;
        } else r.v = 1;
      }
      const v = r.v;
      const g = r.grupa;
      const lebdi = Math.min(1, Math.max(0, r.miruje - 0.4)) * v;
      const e = v * v * (3 - 2 * v);
      g.position.set(
        r.dodir.x + (r.odmor.x - r.dodir.x) * e, r.dodir.y + r.odmor.y * v + Math.sin(t * 2 + i) * 0.05 * lebdi,
        r.dodir.z + (r.odmor.z - r.dodir.z) * e,
      );
      g.rotation.set(v * 0.1, 0.3 * (i ? -1 : 1), v * r.nagib + Math.sin(t * 1.3 + i * 2) * 0.025 * lebdi);
      const sq = r.t > PAD_S - 0.004 && r.t < PAD_S + 0.07 ? 0.93 : 1;
      if (this.krak) {
        this.povuceno = r.t < PAD_S ? this.povucenoOd * (1 - Math.min(1, (r.t / PAD_S) * 1.3)) : glatko((r.t - POVLACI_OD) / POVLACI_S);
        const x = POVUCE * this.povuceno;
        g.position.x += Math.cos(PRESA_UGAO) * x;
        g.position.z -= Math.sin(PRESA_UGAO) * x;
        g.rotation.set(0, PRESA_UGAO, 0);
        this.krak.postavi(0, x, 0, 0);
        this.brojcanik!.position.set(MANO.x + x, MANO.y, MANO.z);
        this.krak.postavi(1, MANO.x + x, MANO.y, MANO.z, MANO.rx, MANO.ry, 2 - this.pritisak * 3.6 - Math.sin(t * 9) * 0.03);
      }
      g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      if (this.umace >= 0 && i === 0 && this.nivo !== 7) {
        const u = Math.sin(this.umace * Math.PI);
        g.position.lerp(this.mjestoTinte, Math.min(1, u * 1.5));
        g.position.y += Math.max(0, 0.75 - Math.abs(this.umace - 0.5) * 3) * -0.12 + (u < 0.66 ? u * 0.6 : 0);
      }
      r.sjena.position.set(g.position.x + v * 0.12, 0.05, g.position.z + v * 0.1);
      const k = 0.88 + v * 0.25;
      r.sjena.scale.set(k, 1, k);
      (r.sjena.material as THREE.MeshBasicMaterial).opacity = 0.9 - v * 0.45;
      r.sjena.visible = this.umace < 0;
    });
  }

  /** Pada, diže se ili se umače (lebdenje u mirovanju se ne računa). */
  get miceSe(): boolean {
    const traje = this.krak ? POVLACI_OD + POVLACI_S : PAD_S + DRZI_S + VRATI_S;
    return this.umace >= 0 || this.ruke.some((r) => r.t < traje);
  }

  /** Je li tačka (u ravni papira) na nekom pečatu. */
  naPecatu(ray: THREE.Ray): boolean {
    for (const r of this.ruke) {
      KUG.center.copy(r.grupa.position).y += 1.4;
      KUG.radius = 1.35;
      if (ray.intersectsSphere(KUG)) return true;
    }
    return false;
  }

  /** Pečat kojim se upravo udara: gdje je i koliko je podignut (1 = gore). */
  get uRuci(): { p: THREE.Vector3; v: number } {
    const r = this.ruke[(this.sljedeca + this.ruke.length - 1) % this.ruke.length]!;
    RUCI.p = r.grupa.position;
    RUCI.v = Math.min(1, Math.max(0, r.v));
    return RUCI;
  }

  /** Koliko je pritisnuto (za sjaj i manometar). */
  get dolje(): number {
    return this.pritisak;
  }

  unisti() {
    this.ocisti();
    if (this.svecana) {
      this.ruke = [this.svecana];
      this.svecana = null;
      this.ocisti();
    }
    for (const g of this.spremni.values()) ugasi(g);
    this.spremni.clear();
    this.spremanKrak?.unisti();
    this.spremanKrak = null;
    this.mokroMat.dispose();
  }
}

const KRAK = [krak, kazaljka] as const;
const glatko = (x: number) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};
/** Kupovina koja je stigla prije pripreme: složi sve u jednom potezu. */
const odmah = <T>(k: Generator<unknown, T>): T => {
  for (;;) {
    const r = k.next();
    if (r.done) return r.value;
  }
};
const TINTA_GUME = new THREE.Color('#2a12b8');
const TINTA_SJAJ = new THREE.Color('#2a10d8');
const VRELO = new THREE.Color('#ff7a1c');
const RUCI = { p: new THREE.Vector3(), v: 1 };

const KUG = new THREE.Sphere();

const ugasi = (g: THREE.Object3D) => g.traverse((o) => {
  if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
});
