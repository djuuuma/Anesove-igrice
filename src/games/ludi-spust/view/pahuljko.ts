import * as THREE from 'three';
import { RAMP_H, RAMP_LEN, VMAX } from '../logic/constants';
import { clamp, damp } from '../logic/math';
import type { RideState } from '../logic/ride';
import type { TrackPoint } from '../logic/track';
import type { SledId } from '../logic/sleds';
import { FLAME, SLED_COLOR, SLED_Y, disposeSled, makeSledModel } from './sanjkala';
import { Batch, K, Materials, UGALJ, mesh } from './util3d';

/** Nagib rampe: na njoj se Pahuljko nagne unazad. */
const RAMP_PITCH = Math.atan(RAMP_H / RAMP_LEN);

/**
 * Spoji obične mreže ispod `root` (u njegovom prostoru) u jednu s bojama po tačkama: Pahuljko je
 * sastavljen od pedesetak dijelova, a svaki bi bio poseban poziv za crtanje, i još jedan za sjenu.
 * Ostaju: grupe koje se pomjeraju (`dubina` = false gleda samo direktnu djecu), imenovani dijelovi
 * (npr. plamen), i sve što nije obična ravno sjenčena boja.
 */
function spoji(root: THREE.Object3D, mats: Materials, dubina: boolean, ostavi: readonly THREE.Mesh[] = []): void {
  const b = new Batch(), m4 = new THREE.Matrix4(), uzete: THREE.Mesh[] = [];
  const idi = (o: THREE.Object3D, baza: THREE.Matrix4 | null): void => {
    for (const d of o.children) {
      if (d.name || !d.visible) continue;
      d.updateMatrix();
      const m = baza ? new THREE.Matrix4().multiplyMatrices(baza, d.matrix) : d.matrix.clone();
      if (dubina) idi(d, m);
      const me = d as THREE.Mesh, mat = me.material as THREE.MeshLambertMaterial;
      if (!me.isMesh || (me as THREE.InstancedMesh).isInstancedMesh || !(mat instanceof THREE.MeshLambertMaterial) || !mat.flatShading || mat.map || mat.vertexColors || mat.transparent
        || mat.side !== THREE.FrontSide || mat.emissive.getHex() || d.children.length || ostavi.includes(me)) continue;
      const g = me.geometry.index ? me.geometry.toNonIndexed() : me.geometry;
      b.add(g, mat.color, m4.copy(m));
      if (g !== me.geometry) g.dispose();
      uzete.push(me);
    }
  };
  idi(root, null);
  if (uzete.length < 2) return;
  for (const m of uzete) m.removeFromParent();
  root.add(mesh(b.geometry(), mats.lam('#ffffff', { vertexColors: true })));
}

/**
 * Pahuljko: bijeli zec u bordo kapi s ćilim-trakom, šal koji se vijori, uši koje mašu.
 * Diše na startu, skupi se pri zatezanju praćke, nagne se u krivini, pri padu postane grudva,
 * na cilju skakuće i maše kapom.
 */
export class Pahuljko {
  readonly group = new THREE.Group();
  /** Gdje je Pahuljko sad u svijetu (za kameru, sunce i čestice). */
  readonly pos = new THREE.Vector3();
  /** Ono što se privremeno zakači na sanke (rakete, leteći ćilim): naginje se zajedno s njima. */
  readonly dodaci = new THREE.Group();
  /** Visina tijela iznad sanki (zavisi od sanjkala). */
  bodyY = SLED_Y.najlon;

  private lean = new THREE.Group();
  private body = new THREE.Group();
  private head = new THREE.Group();
  private hat = new THREE.Group();
  private sledSlot = new THREE.Group();
  private ears: THREE.Group[] = [];
  private tails: THREE.Group[] = [];
  private grudva = new THREE.Group();
  private gInner = new THREE.Group();
  private sled: SledId = 'najlon';
  /** Dijelovi u boji sanjkala (kapa, šal, krajevi šala, kapa na grudvi). */
  private colored: THREE.Mesh[] = [];
  private flames: THREE.Object3D[] = [];
  private sq = 1;
  private sqv = 0;
  private leanK = 0;
  private t = 0;

  constructor(scene: THREE.Scene, private mats: Materials) {
    const BALL2 = new THREE.IcosahedronGeometry(0.5, 2);
    const BOX = new THREE.BoxGeometry(1, 1, 1);
    const L = (c: string) => mats.lam(c);
    const bijela = L('#fbfaf7'), bordo = L(K.bordo), krem = L(K.krem);

    this.group.add(this.lean);
    this.lean.add(this.sledSlot, this.body, this.dodaci);
    scene.add(this.group);
    const body = this.body;
    body.add(mesh(BALL2, bijela, 0, 0.5, 0, 0.86, 0.8, 0.8));
    for (const sx of [-1, 1]) {
      body.add(mesh(BALL2, bijela, sx * 0.4, 0.32, -0.12, 0.26, 0.22, 0.3));
      body.add(mesh(BALL2, bijela, sx * 0.17, 0.12, -0.36, 0.26, 0.18, 0.34));
    }
    const head = this.head;
    head.position.set(0, 1.02, 0);
    body.add(head);
    head.add(mesh(BALL2, bijela, 0, 0, 0, 0.68, 0.64, 0.64));
    for (const sx of [-1, 1]) {
      head.add(mesh(BALL2, L(UGALJ), sx * 0.115, 0.035, -0.3, 0.085, 0.11, 0.07));
      head.add(mesh(BALL2, bijela, sx * 0.1, 0.06, -0.335, 0.025, 0.025, 0.02));
      head.add(mesh(BALL2, L('#e2a487'), sx * 0.2, -0.07, -0.255, 0.11, 0.07, 0.06));
    }
    head.add(mesh(BALL2, L(K.bakar), 0, -0.03, -0.325, 0.07, 0.055, 0.06));
    const hat = this.hat;
    hat.position.set(0, 0.06, 0);
    head.add(hat);
    hat.add(mesh(new THREE.SphereGeometry(0.36, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), bordo));
    hat.add(mesh(new THREE.CylinderGeometry(0.365, 0.372, 0.12, 14), L(K.teget), 0, 0.03, 0));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      hat.add(mesh(BOX, L(K.oker), Math.sin(a) * 0.372, 0.03, Math.cos(a) * 0.372, 0.065, 0.065, 0.02, 0, a, Math.PI / 4));
    }
    hat.add(mesh(BALL2, krem, 0, 0.38, 0, 0.17, 0.17, 0.17));
    for (const sx of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(sx * 0.15, 0.28, 0.02);
      hat.add(e);
      e.add(mesh(BALL2, bijela, 0, 0.3, 0, 0.18, 0.62, 0.14));
      e.add(mesh(BALL2, krem, 0, 0.3, -0.045, 0.09, 0.46, 0.06));
      e.userData.side = sx;
      this.ears.push(e);
    }
    body.add(mesh(new THREE.TorusGeometry(0.27, 0.085, 6, 14), bordo, 0, 0.84, 0, 1, 1, 1, Math.PI / 2));
    for (const sx of [-1, 1]) {
      const t = new THREE.Group();
      t.position.set(sx * 0.08, 0.84, 0.24);
      body.add(t);
      t.add(mesh(BOX, bordo, 0, -0.25, 0, 0.15, 0.5, 0.04));
      for (const y of [-0.3, -0.4]) t.add(mesh(BOX, L(K.oker), 0, y, 0, 0.16, 0.04, 0.05));
      t.userData.side = sx;
      this.tails.push(t);
    }

    // grudva kad padne
    scene.add(this.grudva);
    this.grudva.visible = false;
    this.grudva.add(this.gInner);
    const g = this.gInner;
    g.add(mesh(BALL2, bijela, 0, 0, 0, 1.25, 1.25, 1.25));
    for (const sx of [-1, 1]) g.add(mesh(BALL2, bijela, sx * 0.22, 0.66, 0, 0.18, 0.55, 0.14, 0, 0, -sx * 0.3));
    g.add(mesh(BOX, bordo, 0.3, -0.2, 0.5, 0.15, 0.5, 0.05, 0.4, 0, 0.3));
    g.add(mesh(new THREE.SphereGeometry(0.36, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), bordo, -0.2, 0.5, -0.3, 1, 1, 1, -0.8, 0, 0.4));

    for (const root of [this.body, this.gInner]) {
      root.traverse((o) => {
        if ((o as THREE.Mesh).material === bordo) this.colored.push(o as THREE.Mesh);
      });
    }
    // dijelovi koji se zajedno pomjeraju postanu jedna mreža (obojeni ostanu posebno, zbog boje sanjkala)
    for (const o of [body, head, hat, ...this.ears, ...this.tails, g]) spoji(o, mats, false, this.colored);
    this.setSled('najlon');
  }

  /** Sjedne na drugo sanjkalo; kapa i šal dobiju njegovu boju. */
  setSled(type: SledId): void {
    this.sled = type;
    for (const c of [...this.sledSlot.children]) {
      disposeSled(c);
      this.sledSlot.remove(c);
    }
    const g = makeSledModel(type, this.mats);
    const dijelovi: THREE.BufferGeometry[] = [];
    g.traverse((o) => { if ((o as THREE.Mesh).geometry) dijelovi.push((o as THREE.Mesh).geometry); });
    spoji(g, this.mats, true);
    // geometrije spojenih dijelova više niko ne koristi
    const ostale = new Set<THREE.BufferGeometry>();
    g.traverse((o) => { if ((o as THREE.Mesh).geometry) ostale.add((o as THREE.Mesh).geometry); });
    for (const d of dijelovi) if (!ostale.has(d)) d.dispose();
    this.sledSlot.add(g);
    this.flames = [];
    g.traverse((o) => {
      if (o.name === FLAME) this.flames.push(o);
    });
    const mat = this.mats.lam(SLED_COLOR[type]);
    for (const m of this.colored) m.material = mat;
    this.bodyY = SLED_Y[type];
    this.body.position.y = this.bodyY;
  }

  /** Udarac u tijelo: plus = istegne se (izbacivanje, skok), minus = spljošti (doskok). */
  kick(v: number): void {
    this.sqv += v;
  }

  reset(): void {
    this.group.visible = true;
    this.grudva.visible = false;
    this.sq = 1;
    this.sqv = 0;
    this.leanK = 0;
    this.sledSlot.rotation.y = 0;
  }

  /**
   * Postavi Pahuljka za ovaj kadar. `f` je tačka staze na kojoj je, `groundH` visina leda ispod
   * njega, `hop` skakutanje na cilju, `bankRoll` nagib uz nasip korita.
   */
  update(dt: number, c: RideState, f: TrackPoint, groundH: number, hop: number, bankRoll: number): void {
    this.t += dt;
    const t = this.t, sp = clamp(c.v / VMAX, 0, 1.2);
    this.pos.set(f.x + f.rightX * c.x, f.y + groundH + c.h + hop, f.z + f.rightZ * c.x);

    let pitch = -Math.atan(f.grade);
    if (c.ramp >= 0) pitch -= RAMP_PITCH;
    if (c.air) pitch += clamp(c.vh * 0.025, -0.3, 0.3);
    this.group.position.copy(this.pos);
    this.group.rotation.set(pitch, -f.heading, bankRoll, 'YXZ');
    this.leanK = damp(this.leanK, clamp(-c.xv / 12, -1, 1), 10, dt);
    this.lean.rotation.z = this.leanK * 0.42;
    this.lean.rotation.y = this.leanK * 0.18;

    // skupljanje i istezanje (opruga)
    let tgt = 1;
    if (c.phase === 'start') tgt = 1 - 0.3 * c.pull + 0.025 * Math.sin(t * 2.4);
    if (c.phase === 'cilj' && hop < 0.05 && c.endT > 0.3) tgt = 0.82;
    this.sqv += (-(this.sq - tgt) * 190 - this.sqv * 11) * dt;
    this.sq += this.sqv * dt;
    const sq = clamp(this.sq, 0.6, 1.5);
    this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));

    for (const e of this.ears) {
      const sd = e.userData.side as number;
      e.rotation.z = -sd * (0.22 + Math.sin(t * 3 + sd) * 0.04) - this.leanK * 0.25;
      e.rotation.x = c.air ? -0.15 + Math.sin(t * 18) * 0.25 : 0.15 + sp * 0.78 + Math.sin(t * (11 + sp * 12) + sd) * 0.07 * sp;
    }
    // šal se pri velikoj brzini istegne i vijori, a Pahuljko se pogne naprijed
    for (const tl of this.tails) {
      const sd = tl.userData.side as number;
      tl.rotation.x = -(0.25 + sp * 1.2) + Math.sin(t * (12 + sp * 14) + sd * 2) * 0.2 * sp;
      tl.rotation.z = sd * 0.1 + Math.sin(t * (9 + sp * 9) + sd) * 0.14 * sp - this.leanK * 0.3;
      tl.scale.y = 1 + sp * 0.45;
    }
    this.body.rotation.x = c.phase === 'voznja' ? -0.13 * sp : 0;
    this.head.rotation.x = c.phase === 'start' ? Math.sin(t * 2.4) * 0.04 : 0.04 * sp;
    this.hat.position.y = 0.06;
    this.hat.rotation.z = 0;
    if (c.phase === 'cilj' && c.endT > 0.6) {
      const w = clamp((c.endT - 0.6) * 3, 0, 1);
      this.hat.position.y = 0.06 + 0.32 * w;
      this.hat.rotation.z = Math.sin(c.endT * 9) * 0.5 * w;
    }
    if (this.sled === 'tepsija' && c.phase !== 'start') this.sledSlot.rotation.y += dt * (0.5 + sp * 1.5);
    else if (c.phase === 'start') this.sledSlot.rotation.y = 0;
    // raketa gura prvih sekundi poslije izbacivanja
    const fire = c.phase === 'voznja' && c.boost > 0 && c.time < c.sled.rocket;
    for (const fl of this.flames) {
      fl.visible = fire;
      if (fire) fl.scale.set(1, 0.75 + Math.random() * 0.5, 1);
    }

    // pad: grudva se kotrlja
    if (c.phase === 'pad') {
      this.group.visible = false;
      this.grudva.visible = true;
      this.grudva.position.set(this.pos.x, this.pos.y + 0.62, this.pos.z);
      this.grudva.rotation.set(0, -f.heading, 0, 'YXZ');
      this.gInner.rotation.x -= (c.v * dt) / 0.62;
    }
  }
}
