import * as THREE from 'three';
import { moverX } from '../logic/collisions';
import { BOOST_HW, BOOST_LEN } from '../logic/constants';
import { MOVER_SIZE, OBSTACLE_SIZE, type Level, type MoverType } from '../logic/level';
import type { RideState } from '../logic/ride';
import { surfaceHeight } from '../logic/surface';
import { trackAt, type TrackPoint } from '../logic/track';
import { kovanica, kovanicaDaleko } from './kovanice';
import { skijas } from './models';
import { wpos, type Ground } from './teren';
import { boostTex, glowTex } from './textures';
import { Batch, placer, type Shapes } from './util3d';
import { bojaVozila, FAROVI, modelAuta, vozilo } from './vozila';
import type { WorldMaterials } from './world';

/** Kovanice se crtaju ovoliko metara ispred i iza Pahuljka. */
const KES_VIEW = 220;
const KES_IZA = 30;
/** Do ovoliko metara kovanice su potpuno okrugle i bacaju sjenu (dalje sjena ionako ne doseže). */
const KES_BLIZU = 34;
/** Koliko sekundi kovanica leti do Pahuljka kad je privuče magnet. */
const LET = 0.25;
/** Visina Pahuljkovog tijela iznad leda, dokle kovanica leti (m). */
const LET_VISINA = 0.6;
/** Jačina odsjaja kovanica po svjetovima (naveče i noću su tamnije). */
const SVJETLO = [1, 1, 1, 0.94, 0.9, 0.74];

/** Kovanice jedne vrste: u mreži su samo one koje se vide, bliže su prve. */
class Kovanice {
  readonly mesh: THREE.InstancedMesh;
  /** Koliko ih je upisano i koliko od njih (prvih) baca sjenu. */
  n = 0;
  sjena = 0;

  constructor(scene: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, najvise: number) {
    const im = this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, najvise));
    im.castShadow = true;
    im.frustumCulled = false;
    im.count = 0;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.onBeforeShadow = () => { im.count = this.sjena; };
    im.onAfterShadow = () => { im.count = this.n; };
    scene.add(im);
  }

  gotovo(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Predmeti koji se mijenjaju u vožnji: kovanice (uzete nestanu, a uz magnet dolete do Pahuljka), sjaj
 * oko kovanica od 2 KM, ubrzivači (strelice teku naprijed) i vozila i skijaši koji prelaze stazu.
 */
export class Items {
  private marke: Kovanice;
  /** Iste kovanice od 1 KM dalje od KES_BLIZU, s manje trouglova. */
  private daleke: Kovanice;
  private dvije: Kovanice;
  private pos: THREE.Vector3[];
  /** Okret u kojem lice kovanice gleda niz stazu, prema Pahuljku. */
  private yaw: Float32Array;
  /** Sekunde leta do Pahuljka (−1 = ne leti) i šta je već uzeto u prošlom kadru. */
  private lete: Float32Array;
  private uzeta: Uint8Array;
  private ride: RideState | null = null;
  private halos = new Map<number, THREE.Sprite>();
  private boostMap: THREE.CanvasTexture;
  private cars: THREE.Mesh[] = [];
  private rotacije: THREE.Sprite[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private cilj = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private f: TrackPoint = {} as TrackPoint;

  constructor(scene: THREE.Object3D, private level: Level, GEO: Shapes, { matLit, matAuto }: WorldMaterials, private ground: Ground) {
    const L = level, TR = L.track;

    // kovanice
    const jacina = SVJETLO[L.world] ?? 1;
    const km1 = kovanica(GEO, false, jacina), km2 = kovanica(GEO, true, jacina);
    this.marke = new Kovanice(scene, km1.geo, km1.mat, L.chestnutCount);
    this.daleke = new Kovanice(scene, kovanicaDaleko(false), km1.mat, L.chestnutCount);
    this.dvije = new Kovanice(scene, km2.geo, km2.mat, L.goldenCount);
    this.pos = L.chestnuts.map((k) => wpos(TR, k.s, k.x, k.top));
    this.yaw = Float32Array.from(L.chestnuts, (k) => -trackAt(TR, k.s, this.f).heading);
    this.lete = new Float32Array(L.chestnuts.length).fill(-1);
    this.uzeta = new Uint8Array(L.chestnuts.length);
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex(), color: '#ffcf6a', opacity: 0.55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    L.chestnuts.forEach((k, idx) => {
      if (!k.golden) return;
      const h = new THREE.Sprite(haloMat);
      h.scale.set(2.1, 2.1, 1);
      h.position.copy(this.pos[idx]);
      scene.add(h);
      this.halos.set(idx, h);
    });

    // ubrzivači: sve strelice u jednoj mreži, tekstura se pomjera naprijed
    this.boostMap = boostTex();
    if (L.boosts.length) {
      const p: number[] = [], uv: number[] = [], idx: number[] = [];
      const c = new THREE.Vector3();
      L.boosts.forEach((b, n) => {
        for (const [ds, du, tu, tv] of [[0, -1, 0, 0], [0, 1, 1, 0], [BOOST_LEN, -1, 0, 1], [BOOST_LEN, 1, 1, 1]]) {
          const u = b.x + du * BOOST_HW;
          wpos(TR, b.s + ds, u, surfaceHeight(L.pipes, b.s + ds, u) + 0.03, c);
          p.push(c.x, c.y, c.z);
          uv.push(tu, tv);
        }
        const o = n * 4;
        idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({
        map: this.boostMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
        side: THREE.DoubleSide,
      });
      scene.add(new THREE.Mesh(g, mat));
    }

    // vozila i skijaši koji prelaze stazu (model gleda naprijed po −z; okreće se poprijeko u update)
    const svjetla = L.world >= 3 ? new THREE.MeshBasicMaterial({
      map: glowTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }) : null;
    L.movers.forEach((mv, n) => {
      const covjek = mv.type === 'skijas';
      const b = new Batch(!covjek), k = (n * 0.37 + mv.s * 0.013) % 1;
      if (mv.type === 'skijas') skijas(placer(b, new THREE.Matrix4()), GEO, bojaVozila('golf', k));
      else {
        const vrsta = mv.type === 'auto' ? modelAuta(k) : mv.type;
        // auto na raskrsnici ima jednu veličinu za sudar, pa se model malo rastegne do nje
        const m = new THREE.Matrix4();
        if (mv.type === 'auto') {
          const o = OBSTACLE_SIZE[modelAuta(k)], c = MOVER_SIZE.auto;
          m.makeScale(c.hd / o.hw, c.h / o.h, c.hw / o.hd);
        }
        vozilo(placer(b, m), GEO, vrsta, bojaVozila(vrsta, (k * 7) % 1), true);
      }
      const car = new THREE.Mesh(b.geometry(), covjek ? matLit : matAuto);
      car.castShadow = true;
      car.userData.dir = Math.sign(mv.to - mv.from);
      if (svjetla && mv.type !== 'skijas') car.add(new THREE.Mesh(snopovi(mv.type, L.world), svjetla));
      if (mv.type === 'ralica') {
        const r = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex(), color: '#ff9a2a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        r.position.set(0, 2.72, -0.36);
        car.add(r);
        this.rotacije.push(r);
      }
      scene.add(car);
      this.cars.push(car);
    });
  }

  /** Položaj kovanice u svijetu (za iskre kad se uzme). */
  chestnutPos(index: number): THREE.Vector3 {
    return this.pos[index];
  }

  update(dt: number, t: number, c: RideState, sv: number): void {
    const L = this.level;
    if (c !== this.ride) {
      // nova vožnja: sve kovanice su opet na stazi
      this.ride = c;
      this.lete.fill(-1);
      this.uzeta.fill(0);
    }
    wpos(L.track, sv, c.x, surfaceHeight(L.pipes, sv, c.x) + c.h + LET_VISINA, this.cilj);
    this.marke.n = this.daleke.n = this.dvije.n = this.marke.sjena = this.daleke.sjena = this.dvije.sjena = 0;
    for (let idx = 0; idx < L.chestnuts.length; idx++) {
      const k = L.chestnuts[idx], ds = k.s - sv;
      let lt = this.lete[idx];
      if (c.got[idx] === 1) {
        if (!this.uzeta[idx]) {
          this.uzeta[idx] = 1;
          if (c.magnet > 0) lt = 0;
        } else if (lt >= 0) lt = lt + dt < LET ? lt + dt : -1;
        this.lete[idx] = lt;
      }
      const vidi = ds < KES_VIEW && ds > -KES_IZA && (c.got[idx] === 0 || lt >= 0);
      if (k.golden) this.halos.get(idx)!.visible = vidi && lt < 0;
      if (!vidi) continue;
      // okret se malo zadrži kad je lice (ili naličje) prema Pahuljku, da se kovanica bolje vidi
      const u = t * 2.4 + idx * 0.7, ugao = this.yaw[idx] + u - 0.34 * Math.sin(2 * u);
      this.q.set(0, Math.sin(ugao / 2), 0, Math.cos(ugao / 2));
      this.v.copy(this.pos[idx]);
      this.v.y += Math.sin(t * 3 + idx) * 0.08;
      let vel = 1;
      if (lt >= 0) {
        const p = lt / LET;
        this.v.lerp(this.cilj, p * (0.35 + 0.65 * p));
        vel = 1 - 0.55 * p;
      }
      const g = k.golden ? this.dvije : ds < KES_BLIZU ? this.marke : this.daleke;
      g.mesh.setMatrixAt(g.n++, this.m.compose(this.v, this.q, this.vel.setScalar(vel)));
      if (ds < KES_BLIZU) g.sjena = g.n;
    }
    this.marke.gotovo();
    this.daleke.gotovo();
    this.dvije.gotovo();
    this.boostMap.offset.y = (this.boostMap.offset.y - dt * 1.4) % 1;

    for (let n = 0; n < L.movers.length; n++) {
      const mv = L.movers[n], car = this.cars[n];
      car.visible = Math.abs(mv.s - sv) < 400;
      if (!car.visible) continue;
      const x = moverX(mv, c.clock), f = trackAt(L.track, mv.s, this.f);
      wpos(L.track, mv.s, x, this.ground(x, mv.s), car.position);
      car.rotation.set(0, -f.heading - (car.userData.dir as number) * (Math.PI / 2), 0, 'YXZ');
    }
    // rotacija na ralici: dva kratka bljeska u sekundi
    for (const r of this.rotacije) {
      const s = 0.5 + 0.5 * Math.sin(t * 12);
      r.scale.setScalar(0.7 + 1.9 * s * s * s);
    }
  }
}

/** Upaljena svjetla vozila: sjaj na farovima i stop-svjetlima i svijetla mrlja na cesti ispred. */
function snopovi(vrsta: Exclude<MoverType, 'skijas'>, svijet: number): THREE.BufferGeometry {
  const [fx, fy, fz] = FAROVI[vrsta], kraj = MOVER_SIZE[vrsta].hw + 0.06, jako = svijet === 5 ? 1 : svijet === 4 ? 0.75 : 0.5;
  const p: number[] = [], uv: number[] = [], b: number[] = [], boja = new THREE.Color();
  const ploca = (c: string, k: number, a: number[], ux: number[], uy: number[]) => {
    boja.set(c).multiplyScalar(k);
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      for (let i = 0; i < 3; i++) p.push(a[i] + s * ux[i] + t * uy[i]);
      uv.push((s + 1) / 2, (t + 1) / 2);
      b.push(boja.r, boja.g, boja.b);
    }
  };
  for (const s of [-1, 1]) {
    ploca('#fff0c8', jako, [s * fx, fy, fz - 0.03], [0.42, 0, 0], [0, 0.42, 0]);
    ploca('#ff3a24', jako * 0.8, [s * fx, fy, kraj], [0.3, 0, 0], [0, 0.3, 0]);
  }
  ploca('#ffe6b0', jako * 0.45, [0, 0.1, fz - 3.2], [1.9, 0, 0], [0, 0, 3.4]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b, 3));
  return g;
}
