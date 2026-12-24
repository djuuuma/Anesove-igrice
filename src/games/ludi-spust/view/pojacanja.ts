import * as THREE from 'three';
import type { Level, PowerType } from '../logic/level';
import { clamp, damp } from '../logic/math';
import type { RideState } from '../logic/ride';
import { surfaceHeight, surfaceSlope } from '../logic/surface';
import { trackAt, type TrackPoint } from '../logic/track';
import { kovanica } from './kovanice';
import type { Pahuljko } from './pahuljko';
import type { Particles } from './particles';
import { wpos } from './teren';
import { cilimTex } from './textures';
import { BIJELO, Batch, K, T, UGALJ, type Shapes } from './util3d';

/**
 * Pojačanja: predmeti koji lebde iznad staze (svaki u svom obruču, s krugom na ledu ispod) i ono što
 * se vidi dok djeluju: magnet, mjehur štita, rakete na sankama, leteći ćilim
 * i kovanice koje kruže oko Pahuljka. Šta je aktivno čita se iz `RideState`, pa nema svog stanja igre.
 */

/** Pojačanja dalje od ovoga se ne crtaju (m). */
const VIDI = 150;
const BOJA: Record<PowerType, string> = {
  magnet: '#b3262f', stit: '#22708f', raketa: '#d9702a', duplo: '#c8922a', cilim: '#7d1f2c',
};
const NISTA = new THREE.Matrix4().makeScale(0, 0, 0);

function platno(n: number, crtaj: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  crtaj(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Obruč s mekim sjajem oko pojačanja (bijelo; boju daje instanca). */
const obrucTex = () => platno(128, (g) => {
  const s = g.createRadialGradient(64, 64, 10, 64, 64, 62);
  s.addColorStop(0, 'rgba(255,255,255,.05)');
  s.addColorStop(0.72, 'rgba(255,255,255,.3)');
  s.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(64, 64, 50, 0, 7);
  g.stroke();
});

const dvaPutaTex = () => platno(128, (g) => {
  g.fillStyle = K.bordo;
  g.beginPath();
  g.arc(64, 64, 60, 0, 7);
  g.fill();
  g.strokeStyle = K.oker;
  g.lineWidth = 7;
  g.stroke();
  g.fillStyle = K.krem;
  g.font = "800 66px 'Baloo 2 Variable', system-ui, sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('2×', 64, 69);
});

// ---------- modeli (sredina u 0, visoki oko 1,3 m, lice prema +z) ----------

function magnetGeo(): THREE.BufferGeometry {
  const b = new Batch(true), crv = '#b3202c', kraj = '#e6e9ec';
  const luk = new THREE.TorusGeometry(0.4, 0.165, 10, 16, Math.PI).toNonIndexed();
  const noga = new THREE.CylinderGeometry(0.165, 0.165, 1, 12).toNonIndexed();
  b.add(luk, crv, T(0, 0.14, 0));
  for (const sx of [-1, 1]) {
    b.add(noga, crv, T(sx * 0.4, -0.04, 0, 0, 1, 0.38, 1));
    b.add(noga, kraj, T(sx * 0.4, -0.37, 0, 0, 1.02, 0.3, 1.02));
  }
  luk.dispose();
  noga.dispose();
  return b.geometry();
}

function stitGeo(): THREE.BufferGeometry {
  const b = new Batch();
  const oblik = (k: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.66 * k);
    s.quadraticCurveTo(0.3 * k, 0.5 * k, 0.55 * k, 0.52 * k);
    s.lineTo(0.55 * k, 0.02 * k);
    s.quadraticCurveTo(0.5 * k, -0.45 * k, 0, -0.72 * k);
    s.quadraticCurveTo(-0.5 * k, -0.45 * k, -0.55 * k, 0.02 * k);
    s.lineTo(-0.55 * k, 0.52 * k);
    s.quadraticCurveTo(-0.3 * k, 0.5 * k, 0, 0.66 * k);
    return s;
  };
  const sloj = (k: number, d: number, boja: string) => {
    const g = new THREE.ExtrudeGeometry(oblik(k), { depth: d, bevelEnabled: false, curveSegments: 5 });
    b.add(g.index ? g.toNonIndexed() : g, boja, T(0, 0, -d / 2));
    g.dispose();
  };
  sloj(1, 0.13, K.oker);
  sloj(0.86, 0.18, '#22607c');
  // rombovi kao na ćilimu
  const romb = new THREE.BufferGeometry();
  romb.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 1, 0, -1, 0, 0], 3));
  for (const z of [0, 1]) {
    const R = (x: number, y: number, w: number, h: number, boja: string, n: number) =>
      b.add(romb, boja, T(x, y, (z ? -1 : 1) * (0.092 + n * 0.006), z * Math.PI, w, h, 1));
    R(0, 0, 0.33, 0.44, K.krem, 0);
    R(0, 0, 0.25, 0.34, K.bordo, 1);
    R(0, 0, 0.13, 0.18, K.oker, 2);
    for (const sx of [-1, 1]) {
      R(sx * 0.34, 0.34, 0.07, 0.09, K.krem, 0);
      R(sx * 0.3, -0.28, 0.06, 0.08, K.krem, 0);
    }
  }
  romb.dispose();
  return b.geometry();
}

/** Raketa za vatromet: glava gore (+y), štap ispod. */
function raketaGeo(GEO: Shapes, stap: boolean): THREE.BufferGeometry {
  const b = new Batch();
  b.add(GEO.cyl, K.bordo, T(0, 0.05, 0, 0, 0.36, 0.72, 0.36));
  b.add(GEO.cyl, K.krem, T(0, 0.2, 0, 0, 0.375, 0.12, 0.375));
  b.add(GEO.cyl, K.oker, T(0, -0.1, 0, 0, 0.375, 0.12, 0.375));
  b.add(GEO.cone, K.oker, T(0, 0.6, 0, 0, 0.46, 0.4, 0.46));
  b.add(GEO.cyl, UGALJ, T(0, -0.34, 0, 0, 0.26, 0.1, 0.26));
  if (stap) b.add(GEO.box, '#8a5a33', T(0.2, -0.42, 0, 0, 0.06, 1.1, 0.06));
  return b.geometry();
}

/** Plamen iza obje rakete: žut kod mlaznice, narandžast i proziran prema kraju. */
function plamenGeo(): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], N = 9;
  for (const sx of [-0.62, 0.62]) {
    // užareno dno, da se odostraga ne vidi u praznu mlaznicu
    for (let k = 0; k < N; k++) {
      const u0 = (k / N) * Math.PI * 2, u1 = ((k + 1) / N) * Math.PI * 2;
      p.push(sx, 0, 0.42, sx + Math.cos(u0) * 0.2, Math.sin(u0) * 0.2, 0.3, sx + Math.cos(u1) * 0.2, Math.sin(u1) * 0.2, 0.3);
      c.push(1, 0.95, 0.7, 1, 1, 0.6, 0.12, 0.95, 1, 0.6, 0.12, 0.95);
    }
    for (const [r, d, a, b] of [[0.19, 1.35, [1, 0.42, 0.06, 0.95], [1, 0.16, 0.02, 0]], [0.12, 0.8, [1, 0.88, 0.5, 1], [1, 0.55, 0.12, 0]]] as const) {
      for (let k = 0; k < N; k++) {
        const u0 = (k / N) * Math.PI * 2, u1 = ((k + 1) / N) * Math.PI * 2;
        for (const [rr, u, z, bo] of [[r, u0, 0, a], [r * 1.15, u0, d * 0.3, a], [r, u1, 0, a], [r, u1, 0, a], [r * 1.15, u0, d * 0.3, a], [r * 1.15, u1, d * 0.3, a],
          [r * 1.15, u0, d * 0.3, a], [0, 0, d, b], [r * 1.15, u1, d * 0.3, a]] as const) {
          p.push(sx + Math.cos(u) * rr, Math.sin(u) * rr, z);
          c.push(...bo);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  return g;
}

/** Smotan ćilim: naprijed rolna, iza nje razmotan rep. */
function rolnaGeo(): THREE.BufferGeometry {
  const put: [number, number][] = [];
  const N = 26, R = 0.24, y0 = -0.02, z0 = -0.42;
  for (let k = 0; k <= N; k++) {
    const a = -Math.PI / 2 - (1 - k / N) * Math.PI * 4.4, r = 0.05 + (R - 0.05) * (k / N);
    put.push([y0 + Math.sin(a) * r, z0 + Math.cos(a) * r]);
  }
  for (let k = 1; k <= 9; k++) put.push([y0 - R + Math.sin(k * 0.75) * 0.07 + k * 0.012, z0 + k * 0.145]);
  const p: number[] = [], uv: number[] = [];
  let d = 0;
  const duz = put.slice(1).map(([y, z], i) => Math.hypot(y - put[i][0], z - put[i][1]));
  const sve = duz.reduce((a, x) => a + x, 0);
  for (let i = 0; i + 1 < put.length; i++) {
    const v0 = d / sve, v1 = (d += duz[i]) / sve;
    const [ya, za] = put[i], [yb, zb] = put[i + 1];
    p.push(-0.62, ya, za, -0.62, yb, zb, 0.62, ya, za, 0.62, ya, za, -0.62, yb, zb, 0.62, yb, zb);
    uv.push(0, v0, 0, v1, 1, v0, 1, v0, 0, v1, 1, v1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

interface Predmet {
  m: THREE.Object3D;
  pos: THREE.Vector3;
}

export class Pojacanja {
  private predmeti: Predmet[] = [];
  private obruci: THREE.InstancedMesh | null = null;
  private krugovi: THREE.InstancedMesh | null = null;
  private krugM: THREE.Matrix4[] = [];
  /** Koliko je djelovanje vidljivo (0–1, glatko): magnet, mjehur, rakete, ćilim, kovanice. */
  private k = { magnet: 0, stit: 0, raketa: 0, cilim: 0, duplo: 0 };
  private magnet: THREE.Mesh;
  private polje: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private mjehur: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rakete: THREE.Mesh;
  private plamen: THREE.Mesh;
  private cilim: THREE.Mesh;
  private kruze: THREE.InstancedMesh;
  private pukao = 0;
  private otpao = 0;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private f: TrackPoint = {} as TrackPoint;

  constructor(private scene: THREE.Object3D, private level: Level, GEO: Shapes, private pah: Pahuljko, private iskre: Particles) {
    const L = level, TR = L.track;
    const mat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 40, specular: '#4a4640', emissive: '#241c18' });
    const matSjaj = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: '#8a8a8a', emissive: '#2a1012' });
    const matCilim = new THREE.MeshLambertMaterial({ map: cilimTex(0), side: THREE.DoubleSide, emissive: '#1c1412' });
    const km2 = kovanica(GEO, true);

    // ---------- na stazi ----------
    const geo: Partial<Record<PowerType, THREE.BufferGeometry>> = {};
    const mag = magnetGeo();
    const natpis = new THREE.MeshBasicMaterial({ map: dvaPutaTex(), transparent: true, alphaTest: 0.4 });
    L.powers.forEach((p) => {
      let m: THREE.Object3D;
      switch (p.type) {
        case 'magnet': m = new THREE.Mesh(mag, matSjaj); break;
        case 'stit': m = new THREE.Mesh((geo.stit ??= stitGeo()), mat); break;
        case 'raketa': m = new THREE.Mesh((geo.raketa ??= raketaGeo(GEO, true)), mat); break;
        case 'cilim': m = new THREE.Mesh((geo.cilim ??= rolnaGeo()), matCilim); break;
        case 'duplo': {
          const im = new THREE.InstancedMesh(km2.geo, km2.mat, 2);
          im.setMatrixAt(0, T(-0.2, 0.12, -0.1, 0.25, 1.35, 1.35, 1.35));
          im.setMatrixAt(1, T(0.2, -0.16, 0.12, -0.2, 1.35, 1.35, 1.35));
          im.frustumCulled = false;
          const pl = new THREE.Mesh((geo.duplo ??= new THREE.PlaneGeometry(0.66, 0.66)), natpis);
          pl.position.set(0.34, 0.4, 0.34);
          im.add(pl);
          m = im;
          break;
        }
      }
      m.traverse((o) => { o.castShadow = o !== m.children[0]; });
      scene.add(m);
      const pos = wpos(TR, p.s, p.x, p.top + 0.22);
      m.position.copy(pos);
      this.predmeti.push({ m, pos });
    });
    if (L.powers.length) {
      const n = L.powers.length, boja = new THREE.Color();
      const o = new THREE.MeshBasicMaterial({ map: obrucTex(), transparent: true, depthWrite: false });
      this.obruci = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.7, 2.7), o, n);
      this.krugovi = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2), o, n);
      L.powers.forEach((p, i) => {
        for (const im of [this.obruci!, this.krugovi!]) im.setColorAt(i, boja.set(BOJA[p.type]));
        const f = trackAt(TR, p.s, this.f);
        this.e.set(-Math.atan(f.grade), -f.heading, Math.atan(surfaceSlope(L.pipes, p.s, p.x)), 'YXZ');
        const m = new THREE.Matrix4().compose(wpos(TR, p.s, p.x, surfaceHeight(L.pipes, p.s, p.x) + 0.06, this.v), this.q.setFromEuler(this.e), this.s.set(1, 1, 1));
        this.krugM.push(m);
        this.krugovi!.setMatrixAt(i, m);
      });
      for (const im of [this.obruci, this.krugovi]) {
        im.frustumCulled = false;
        im.renderOrder = 2;
        scene.add(im);
      }
    }

    // ---------- dok djeluju ----------
    this.magnet = new THREE.Mesh(mag, matSjaj);
    this.magnet.castShadow = true;
    this.polje = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, k: { value: 0 }, col: { value: new THREE.Color(BOJA.magnet).convertLinearToSRGB() } },
      vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t, k; uniform vec3 col; varying vec2 u;
        void main(){ float r = length(u); float b = fract(r * 4.0 + t * 1.8); float a = smoothstep(0.7, 0.86, b) * (1.0 - smoothstep(0.92, 0.98, b)) * (1.0 - r) * smoothstep(0.12, 0.3, r);
          a = a * 0.6 * k; if (a < .01) discard; gl_FragColor = vec4(col, a); }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    }));
    this.mjehur = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, k: { value: 1 }, col: { value: new THREE.Color('#2f86ad').convertLinearToSRGB() } },
      vertexShader: `uniform float t; varying vec3 n, v, p; void main(){ p = position; vec3 q = position * (1.0 + 0.02 * sin(position.y * 5.0 + t * 5.0));
        vec4 mv = modelViewMatrix * vec4(q, 1.0); n = normalize(normalMatrix * normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float t, k; uniform vec3 col; varying vec3 n, v, p;
        void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(v))); float rub = pow(f, 2.2);
          // odsjaj koji klizi preko mjehura i blijedi rombovi
          float odsjaj = smoothstep(0.93, 0.99, dot(normalize(p), normalize(vec3(-0.5, 0.75, 0.45))));
          vec2 g = abs(fract(vec2(atan(p.x, p.z) * 1.91, p.y * 2.4 + t * 0.25)) - 0.5); float romb = 1.0 - smoothstep(0.03, 0.07, abs(g.x + g.y - 0.32));
          float a = (0.1 + 0.8 * rub + romb * 0.16 * (1.0 - rub) + odsjaj * 0.8) * k;
          gl_FragColor = vec4(mix(col, vec3(1.0), clamp(odsjaj + pow(f, 7.0) * 0.6, 0.0, 1.0)), a); }`,
      transparent: true, depthWrite: false,
    }));
    this.mjehur.renderOrder = 4;

    const rg = raketaGeo(GEO, false);
    const uzSanke = new Batch();
    for (const sx of [-1, 1]) {
      // raketa leži uz sanke, glavom naprijed (−z)
      dodajObojeno(uzSanke, rg, T(sx * 0.62, 0.36, 0, 0, 1.0, 1.55, 1.0, -Math.PI / 2));
    }
    rg.dispose();
    this.rakete = new THREE.Mesh(uzSanke.geometry(), mat);
    this.rakete.castShadow = true;
    this.plamen = new THREE.Mesh(plamenGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.plamen.position.set(0, 0.36, 0.55);
    this.cilim = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0, 6, 14).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({
      map: matCilim.map, side: THREE.DoubleSide, flatShading: true, emissive: '#1c1412',
    }));
    this.cilim.castShadow = true;
    this.cilim.frustumCulled = false;
    this.kruze = new THREE.InstancedMesh(km2.geo, km2.mat, 3);
    this.kruze.frustumCulled = false;
    scene.add(this.magnet, this.polje, this.mjehur, this.kruze);
    this.reset();
  }

  /** Novi pokušaj: ništa ne djeluje. */
  reset(): void {
    this.k.magnet = this.k.stit = this.k.raketa = this.k.cilim = this.k.duplo = 0;
    this.pukao = this.otpao = 0;
    this.pah.dodaci.add(this.rakete, this.plamen, this.cilim);
    this.cilim.position.set(0, -0.03, 0.12);
    this.cilim.rotation.set(0, 0, 0);
  }

  /** Uzeto pojačanje: prasak iskri na tom mjestu. */
  uzeto(index: number): void {
    this.iskre.burst(this.predmeti[index].pos, 28, 5, 4, 0.6, 0.16, 5);
  }

  update(dt: number, t: number, c: RideState, sv: number, f: TrackPoint, cam: THREE.Camera): void {
    const L = this.level, pah = this.pah, pos = pah.pos;

    // ---------- predmeti na stazi ----------
    if (this.obruci && this.krugovi) {
      L.powers.forEach((p, i) => {
        const { m, pos: q } = this.predmeti[i];
        const vidi = !c.gotPow[i] && p.s > sv - 12 && p.s < sv + VIDI;
        m.visible = vidi;
        this.krugovi!.setMatrixAt(i, vidi ? this.krugM[i] : NISTA);
        if (!vidi) {
          this.obruci!.setMatrixAt(i, NISTA);
          return;
        }
        const h = trackAt(L.track, p.s, this.f).heading, lebdi = Math.sin(t * 2.6 + i) * 0.09;
        m.position.set(q.x, q.y + lebdi, q.z);
        // njišu se lijevo-desno (ne okreću), da se odmah vidi šta je
        const njih = Math.sin(t * 2 + i * 1.7) * 0.45;
        if (p.type === 'raketa') m.rotation.set(0, -h + njih, -0.5, 'YXZ');
        else if (p.type === 'cilim') m.rotation.set(0.62, -h + njih * 0.7, 0, 'YXZ');
        else m.rotation.set(0, -h + njih, p.type === 'magnet' ? 0.22 : 0, 'YXZ');
        const vel = 1 + Math.sin(t * 4 + i) * 0.04;
        this.obruci!.setMatrixAt(i, this.m4.compose(m.position, cam.quaternion, this.s.set(vel, vel, vel)));
      });
      this.obruci.instanceMatrix.needsUpdate = this.krugovi.instanceMatrix.needsUpdate = true;
    }

    // ---------- aktivna pojačanja ----------
    const k = this.k, na = (a: number, on: boolean, brz: number) => (on ? damp(a, 1, brz, dt) : damp(a, 0, brz, dt));
    const imaCilim = c.cilim > 0;
    k.magnet = na(k.magnet, c.magnet > 0, 9);
    k.raketa = na(k.raketa, c.raketa > 0, 12);
    k.duplo = na(k.duplo, c.duplo > 0, 8);

    // magnet pored Pahuljka i krugovi na ledu koji se skupljaju prema njemu
    this.magnet.visible = this.polje.visible = k.magnet > 0.03;
    if (this.magnet.visible) {
      const v = 0.46 * k.magnet, tr = Math.sin(t * 21) * 0.05;
      this.magnet.scale.setScalar(v);
      this.magnet.position.set(pos.x + f.rightX * 0.8, pos.y + 1.3 + Math.sin(t * 5) * 0.06, pos.z + f.rightZ * 0.8);
      this.magnet.rotation.set(0.35, -f.heading, Math.PI + 0.25 + tr, 'YXZ');
      this.polje.material.uniforms.t.value = t;
      this.polje.material.uniforms.k.value = k.magnet;
      this.polje.position.set(pos.x, pos.y - c.h + 0.05, pos.z);
      this.polje.rotation.set(-Math.atan(f.grade), -f.heading, Math.atan(surfaceSlope(L.pipes, sv, c.x)), 'YXZ');
    }

    // mjehur štita: naduje se, pa pri udarcu pukne
    if (c.stit > 0) {
      k.stit = damp(k.stit, 1, 10, dt);
      this.pukao = 0.35;
    } else if (this.pukao > 0) this.pukao = Math.max(0, this.pukao - dt);
    else k.stit = 0;
    this.mjehur.visible = c.phase === 'voznja' && k.stit > 0.02 && (c.stit > 0 || this.pukao > 0);
    if (this.mjehur.visible) {
      const p = c.stit > 0 ? 0 : 1 - this.pukao / 0.35;
      this.mjehur.position.set(pos.x, pos.y + 0.85, pos.z);
      this.mjehur.rotation.set(0, -f.heading, 0);
      this.mjehur.scale.setScalar((1.28 + p * 1.1) * k.stit);
      this.mjehur.material.uniforms.t.value = t;
      this.mjehur.material.uniforms.k.value = 1 - p;
    }

    // rakete uz sanke
    this.rakete.visible = this.plamen.visible = k.raketa > 0.05;
    if (this.rakete.visible) {
      this.rakete.scale.setScalar(k.raketa);
      this.plamen.visible = c.raketa > 0;
      this.plamen.scale.set(1, 1, 0.85 + Math.random() * 0.4);
      if (c.raketa > 0) {
        const fx = Math.sin(f.heading), fz = -Math.cos(f.heading);
        for (let n = Math.floor(dt * 130 + Math.random()); n > 0; n--) {
          const sd = Math.random() < 0.5 ? -0.62 : 0.62, uz = 1.1 + Math.random() * 1.2, k2 = 0.3 + Math.random() * 0.3;
          this.iskre.emit(pos.x - fx * uz + f.rightX * sd, pos.y + 0.4 + f.grade * uz, pos.z - fz * uz + f.rightZ * sd,
            fx * c.v * k2 + (Math.random() - 0.5) * 5, -f.grade * c.v * k2 + Math.random() * 3 - 0.5, fz * c.v * k2 + (Math.random() - 0.5) * 5,
            0.18 + Math.random() * 0.25, 0.08 + Math.random() * 0.16, 3);
        }
      }
    }

    // leteći ćilim: razmota se pod sankama i talasa; kad istekne, odleti sam
    if (imaCilim) {
      if (this.cilim.parent !== pah.dodaci) {
        pah.dodaci.add(this.cilim);
        this.cilim.position.set(0, -0.03, 0.12);
        this.cilim.rotation.set(0, 0, 0);
      }
      k.cilim = damp(k.cilim, 1, 9, dt);
      this.otpao = 1;
    } else if (this.otpao > 0) {
      if (this.cilim.parent !== this.scene) this.scene.attach(this.cilim);
      this.otpao = Math.max(0, this.otpao - dt * 1.3);
      k.cilim = this.otpao;
      this.cilim.position.addScaledVector(this.v.set(Math.sin(f.heading), 0.35 - f.grade, -Math.cos(f.heading)), c.v * 0.8 * dt);
      this.cilim.rotation.y += dt * 5;
    } else k.cilim = 0;
    this.cilim.visible = k.cilim > 0.02;
    if (this.cilim.visible) {
      if (imaCilim) this.cilim.scale.set(0.6 + 0.4 * k.cilim, 1, k.cilim);
      else this.cilim.scale.setScalar(clamp(k.cilim * 1.4, 0.01, 1));
      const p = this.cilim.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i), x = p.getX(i), a = 0.05 + 0.09 * clamp((z + 0.6) / 2, 0, 1) + (Math.abs(x) > 0.9 ? 0.03 : 0);
        p.setY(i, Math.sin(z * 2.8 - t * 13 + x * 0.6) * a);
      }
      p.needsUpdate = true;
    }

    // dvostruke marke: tri kovanice kruže oko Pahuljka i trepere iskre
    this.kruze.visible = k.duplo > 0.05;
    if (this.kruze.visible) {
      for (let i = 0; i < 3; i++) {
        const a = t * 3.4 + (i / 3) * Math.PI * 2, r = 1.05;
        this.v.set(pos.x + Math.cos(a) * r, pos.y + 0.95 + Math.sin(t * 5 + i * 2) * 0.12, pos.z + Math.sin(a) * r);
        this.e.set(0, t * 6 + i, 0);
        this.kruze.setMatrixAt(i, this.m4.compose(this.v, this.q.setFromEuler(this.e), this.s.setScalar(0.62 * k.duplo)));
        if (Math.random() < dt * 9) this.iskre.emit(this.v.x, this.v.y, this.v.z, Math.sin(f.heading) * c.v * 0.7, 0.6 - f.grade * c.v * 0.7, -Math.cos(f.heading) * c.v * 0.7, 0.4, 0.09 + Math.random() * 0.1, 1);
      }
      this.kruze.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Dodaj već obojenu mrežu `g` u skup (zadrži njene boje). */
function dodajObojeno(b: Batch, g: THREE.BufferGeometry, m: THREE.Matrix4): void {
  const od = b.c.length;
  b.add(g, BIJELO, m);
  const c = g.attributes.color.array;
  for (let i = 0; i < c.length; i++) b.c[od + i] = c[i];
}
