import * as THREE from 'three';
import { moverX } from '../logic/collisions';
import { BOOST_HW, BOOST_LEN } from '../logic/constants';
import type { Level } from '../logic/level';
import type { RideState } from '../logic/ride';
import { surfaceHeight } from '../logic/surface';
import { trackAt, type TrackPoint } from '../logic/track';
import { AUTA, golf, kestenGeo, skijas, tramvaj } from './models';
import { boostTex, glowTex } from './textures';
import { Batch, placer, type Shapes } from './util3d';
import { wpos, type Ground } from './world';

/** Kestenovi dalje od ovoga (uz stazu) se ne crtaju. */
const KES_VIEW = 220;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Predmeti koji se mijenjaju u vožnji: kestenovi (instancirani; uzeti nestanu), sjaj zlatnih,
 * ubrzivači (strelice teku naprijed) i auta na raskrsnicama.
 */
export class Items {
  private kes: THREE.InstancedMesh;
  private gold: THREE.InstancedMesh;
  /** Za svaki kesten nivoa: u kojoj je mreži i pod kojim brojem. */
  private slot: { mesh: THREE.InstancedMesh; i: number }[] = [];
  private pos: THREE.Vector3[];
  private halos = new Map<number, THREE.Sprite>();
  private boostMap: THREE.CanvasTexture;
  private cars: THREE.Mesh[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private f: TrackPoint = {} as TrackPoint;

  constructor(scene: THREE.Object3D, private level: Level, GEO: Shapes, matLit: THREE.Material, private ground: Ground) {
    const L = level, TR = L.track;

    // kestenovi
    const kesMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const goldMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#6b4a0a' });
    this.kes = new THREE.InstancedMesh(kestenGeo(GEO, '#6b3a1f', '#e8d3ac'), kesMat, Math.max(1, L.chestnutCount));
    this.gold = new THREE.InstancedMesh(kestenGeo(GEO, '#d9a63a', '#fff3cf'), goldMat, Math.max(1, L.goldenCount));
    for (const im of [this.kes, this.gold]) {
      im.castShadow = true;
      im.frustumCulled = false;
      for (let i = 0; i < im.count; i++) im.setMatrixAt(i, ZERO);
      scene.add(im);
    }
    let nk = 0, ng = 0;
    this.pos = L.chestnuts.map((k) => wpos(TR, k.s, k.x, k.top));
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex(), color: '#ffd77a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    L.chestnuts.forEach((k, idx) => {
      if (k.golden) {
        this.slot.push({ mesh: this.gold, i: ng++ });
        const h = new THREE.Sprite(haloMat);
        h.scale.set(2.4, 2.4, 1);
        h.position.copy(this.pos[idx]);
        scene.add(h);
        this.halos.set(idx, h);
      } else this.slot.push({ mesh: this.kes, i: nk++ });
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

    // auta, tramvaji i skijaši koji prelaze stazu (model gleda naprijed po −z; okreće se poprijeko u update)
    L.movers.forEach((mv, n) => {
      const b = new Batch(), put = placer(b, new THREE.Matrix4());
      if (mv.type === 'tramvaj') tramvaj(put, GEO);
      else if (mv.type === 'skijas') skijas(put, GEO, AUTA[(n * 2) % AUTA.length]);
      else golf(put, GEO, AUTA[(n * 3 + 1) % AUTA.length]);
      const car = new THREE.Mesh(b.geometry(), matLit);
      car.castShadow = true;
      car.userData.dir = Math.sign(mv.to - mv.from);
      scene.add(car);
      this.cars.push(car);
    });
  }

  /** Položaj kestena u svijetu (za iskre kad se uzme). */
  chestnutPos(index: number): THREE.Vector3 {
    return this.pos[index];
  }

  update(dt: number, t: number, c: RideState, sv: number): void {
    const L = this.level;
    L.chestnuts.forEach((k, idx) => {
      const { mesh, i } = this.slot[idx];
      const taken = c.got[idx] === 1;
      const halo = this.halos.get(idx);
      if (halo) halo.visible = !taken;
      if (taken || Math.abs(k.s - sv) > KES_VIEW) {
        mesh.setMatrixAt(i, ZERO);
        return;
      }
      this.e.set(0, t * 2.2 + idx, 0);
      this.q.setFromEuler(this.e);
      this.v.copy(this.pos[idx]);
      this.v.y += Math.sin(t * 3 + idx) * 0.08;
      mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.one));
    });
    this.kes.instanceMatrix.needsUpdate = true;
    this.gold.instanceMatrix.needsUpdate = true;
    this.boostMap.offset.y = (this.boostMap.offset.y - dt * 1.4) % 1;

    L.movers.forEach((mv, n) => {
      const car = this.cars[n];
      const x = moverX(mv, c.clock);
      const f = trackAt(L.track, mv.s, this.f);
      wpos(L.track, mv.s, x, this.ground(x, mv.s), car.position);
      car.rotation.set(0, -f.heading - (car.userData.dir as number) * (Math.PI / 2), 0, 'YXZ');
      car.visible = Math.abs(mv.s - sv) < 400;
    });
  }
}
