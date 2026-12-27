import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Kvalitet, MjestoScena, Rub } from '../ugovor';
import type { Alat } from './alat';
import { SLOJ_GRIJANJA, SLOJ_SJENE, SLOJ_SUNCA } from './gradnja';
import { saraProzora, type Sara } from './prostor/sare';
import type { SvjetloProstora } from './vrh/prostor';

/** Gdje stoji topla lampa u jednom kadru i koliko svijetli. */
export interface Lampa {
  p: readonly [number, number, number];
  c: readonly [number, number, number];
  boja: string;
  jacina: number;
  ugao: number;
  /** Koliko jako je svjetlo za lice; 0 kad tu nema nikoga. */
  lice?: number;
}

const BIJELA = new THREE.Color('#ffffff');
const ZARKA = new THREE.Color('#ff9a48');
const LICE = new THREE.Color('#ffe2bd');
const HLADNO = new THREE.Color('#dbeaff');
const TV = new THREE.Color('#9fc4ff');
const ZRAKA = new THREE.Object3D();

/**
 * Svjetlo kancelarije: sunce i nebo iz mjesta, topla lampa i meko svjetlo za lica. Sunce ide kroz
 * „okvir prozora“ koji vidi samo svjetlo, pa po stolu padaju šare okana. Kad kamera prelazi na drugi
 * šalter, lampa se ugasi, preseli i opet upali.
 */
export class Svjetlo {
  readonly grupa = new THREE.Group();
  readonly sunce = new THREE.DirectionalLight('#fff0d2', 2.5);
  readonly nebo = new THREE.HemisphereLight('#dfeaf2', '#6b4a30', 0.75);
  readonly lampa = new THREE.SpotLight('#ffbd6b', 0, 24, 0.95, 0.75, 1.6);
  readonly lice = new THREE.SpotLight('#ffe2bd', 0, 36, 0.46, 0.95, 1.4);
  private okvir: THREE.Mesh;
  private okolina: Okolina;
  /** Sunce trenutno baca sjenke (na najslabijem kvalitetu ne). */
  private sjene = true;
  /** 0 = dan, 1 = noć. */
  noc = 0;
  /** Kratko treperenje (pao sistem, stara sijalica). */
  treper = 1;
  /** Događaji: kafa ugrije lampu, inspektor šeta hladnom baterijom, kolona zakloni sunce (0–1). */
  toplina = 0;
  baterija = 0;
  zaklon = 0;
  /** Televizor izborne noći: hladno svjetlo sa strane hodnika (0–1). */
  tv = 0;
  private sat = 0;
  private T = new THREE.Vector3();

  constructor(rn: THREE.WebGLRenderer, private sc: THREE.Scene, mat: THREE.Material, k: Kvalitet) {
    this.okolina = new Okolina(rn);
    sc.environment = this.okolina.slika;
    // Broj svjetala sa sjenkom je dio svakog programa, pa se u toku igre ne mijenja (vidi `kvalitet`).
    this.sunce.castShadow = k > 0;
    this.lampa.castShadow = k === 2;
    this.sunce.shadow.autoUpdate = this.lampa.shadow.autoUpdate = false;
    const s = this.sunce;
    s.shadow.mapSize.set(2048, 2048);
    Object.assign(s.shadow.camera, { left: -11, right: 11, top: 12, bottom: -12, near: 1, far: 60 });
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.035;
    s.shadow.radius = 4;
    this.lampa.shadow.mapSize.set(1024, 1024);
    this.lampa.shadow.bias = -0.0012;
    this.lampa.shadow.normalBias = 0.03;
    this.lampa.shadow.radius = 5;
    this.lampa.shadow.camera.near = 0.6;
    // Sunce vidi sve; lampa samo nepomične predmete i pečat (ne papire i ljude), pa je jeftina.
    for (const l of [0, SLOJ_SJENE, SLOJ_SUNCA]) s.shadow.camera.layers.enable(l);
    this.lampa.shadow.camera.layers.set(SLOJ_SJENE);
    this.okvir = new THREE.Mesh(saraProzora('vares'), mat);
    this.okvir.layers.set(SLOJ_SUNCA);
    this.okvir.castShadow = true;
    this.okvir.frustumCulled = false;
    for (const l of [s, this.nebo, this.lampa, this.lice]) l.layers.enable(SLOJ_GRIJANJA);
    this.grupa.add(s, s.target, this.nebo, this.lampa, this.lampa.target, this.lice, this.lice.target, this.okvir);
    sc.add(this.grupa);
  }

  private kakva: Sara = 'vares';

  /** Kakvu šaru sunce baca kroz prozor. */
  sara(s: Sara) {
    if (s === this.kakva) return;
    this.kakva = s;
    this.okvir.geometry.dispose();
    this.okvir.geometry = saraProzora(s);
    this.pomjereno(true, false);
  }

  /** Mape sjenki koje više ne odgovaraju sceni, i prije koliko kadrova su nacrtane. */
  private stare = { sunce: true, lampa: true };
  private zadnjaLampa = false;

  /** Pomjerilo se nešto što baca sjenku. Lampa vidi samo nepomično i pečat, a sunce i ljude i papire. */
  pomjereno(sunce: boolean, lampa: boolean) {
    this.stare.sunce ||= sunce;
    this.stare.lampa ||= lampa;
  }

  /**
   * Crta se samo mapa koja je zastarjela, i to najviše jedna u kadru: dok pečat udara, sunce i lampa se
   * smjenjuju, pa sjenka kasni najviše jedan kadar, a posla je upola manje. `obje` samo za prvi kadar.
   */
  sjenke(obje = false) {
    const { stare: s, sunce, lampa } = this;
    const l = s.lampa && lampa.shadow.intensity > 0 && (obje || !s.sunce || !this.sjene || !this.zadnjaLampa);
    const n = s.sunce && this.sjene && (obje || !l);
    if (l) {
      lampa.shadow.needsUpdate = true;
      s.lampa = false;
    }
    if (n) {
      sunce.shadow.needsUpdate = true;
      s.sunce = false;
    }
    if (l || n) this.zadnjaLampa = l && !n;
  }

  /** Sjenka se gasi jačinom, a ne `castShadow`: tako nijedan program ne mora ispočetka. */
  kvalitet(k: Kvalitet) {
    const { sunce, lampa } = this;
    this.sjene = k > 0 && sunce.castShadow;
    this.pomjereno(true, true);
    sunce.shadow.intensity = this.sjene ? 1 : 0;
    lampa.shadow.intensity = k === 2 && lampa.castShadow ? 1 : 0;
    const v = k === 2 ? 2048 : 1024;
    if (sunce.shadow.mapSize.x !== v) {
      sunce.shadow.mapSize.set(v, v);
      sunce.shadow.map?.dispose();
      sunce.shadow.map = null;
    }
  }

  /**
   * Odrazi u mesingu i laku prate doba dana. Nova slika okoline košta kao desetak kadrova, pa se pravi samo
   * kad se razlika vidi i dok igrač ništa ne radi (`mirno`).
   */
  okolis(hladno: number, prozor: THREE.Color, mirno: boolean) {
    this.okolina.prati(hladno, prozor, mirno);
  }

  /** Kartica je sve zaboravila. */
  iznova() {
    this.okolina.iznova();
    this.pomjereno(true, true);
  }

  /**
   * @param x položaj kamere, @param dubina 0 = sto, 1 = šalter, @param l lampa kadra u kojem smo,
   * @param blizu 1 kad je kamera u sredini kadra, 0 na pola puta do sljedećeg.
   */
  crtaj(x: number, dubina: number, xKadra: number, l: Lampa, blizu: number, m: MjestoScena | null) {
    this.okvir.visible = true;
    const sv = m?.svjetlo;
    if (sv) {
      this.sunce.color.copy(sv.sunce);
      // Bez sjena bi sunce prošlo kroz zid i isprało cijelu prostoriju.
      this.sunce.intensity = sv.jacina * (this.sjene ? 1.25 : 0.5) * (1 - this.zaklon);
      this.nebo.color.copy(sv.nebo).lerp(BIJELA, 0.15);
      this.nebo.groundColor.copy(sv.tlo);
      this.nebo.intensity = Math.max(0.3, sv.jacinaNeba * 0.95) * (1 + dubina * 0.45 + this.noc * 0.35);
      this.noc = Math.min(1, Math.max(0, 1 - sv.jacina / 1.6));
      this.T.copy(sv.smjer);
    } else this.T.set(12, 15, -14).normalize();
    // Prenisko sunce (jutro) i dalje obasja sto odozgo.
    this.T.y = Math.max(0.42, this.T.y);
    this.T.z = Math.min(-0.3, this.T.z);
    this.T.normalize();
    this.sunce.target.position.set(x, 0, -1);
    this.sunce.position.copy(this.sunce.target.position).addScaledVector(this.T, 30);
    this.okvir.position.set(x, 0, -4.1 - 3.6 * dubina);
    // Kad nestane struje, prostorija potamni i danju; noću lampa radi na agregat, da se papir vidi.
    const st = Math.max(this.treper, this.noc * 0.4);
    this.nebo.intensity *= 0.4 + 0.6 * st;
    this.sc.environmentIntensity = 0.42 * (0.5 + 0.5 * st);
    const j = blizu * blizu * (3 - 2 * blizu) * st;
    this.lampa.color.set(l.boja);
    this.lampa.position.set(xKadra + l.p[0], l.p[1], l.p[2]);
    this.lampa.target.position.set(xKadra + l.c[0], l.c[1], l.c[2]);
    this.lampa.angle = l.ugao;
    if (this.toplina > 0.01) this.lampa.color.lerp(ZARKA, this.toplina * 0.35);
    this.lampa.intensity = l.jacina * j * (1 + this.noc * 0.55 + this.toplina * 0.3);
    this.lice.position.set(xKadra - 3.6, 8.6, 6.5);
    this.lice.target.position.set(xKadra, 4 - dubina * 0.6, -7 + dubina * 4.4);
    // Strpljenje se čita s lica, pa ih noću grije lampa iznad šaltera, a uglovi i prozor ostaju tamni.
    this.lice.intensity = 95 * (0.35 + 0.65 * j) * (1 + this.noc * 1.3);
    this.lice.intensity *= l.lice ?? 1;
    this.lice.color.copy(LICE);
    const b = this.baterija;
    if (b > 0.01) {
      // Inspektorova baterija polako prelazi preko stola i papira.
      const t = (this.sat += 1 / 60);
      this.lice.color.lerp(HLADNO, b);
      this.lice.target.position.lerp(this.T.set(xKadra + Math.sin(t * 1.3) * 2.6, 0.5, 1 + Math.sin(t * 0.9) * 2.4), b);
      this.lice.position.lerp(this.T.set(xKadra + 5, 7.5, -3.5), b);
      this.lice.intensity += 190 * b;
      this.lice.angle = 0.46 - b * 0.28;
      this.lice.penumbra = 0.95 - b * 0.65;
    } else {
      this.lice.angle = 0.46;
      this.lice.penumbra = 0.95;
    }
    if (this.tv > 0.01) {
      // Umjesto lica (stranaka noću nema) obasja sto iz pravca televizora.
      this.lice.color.copy(TV);
      this.lice.position.set(xKadra - 0.6, 5.6, -4.2);
      this.lice.target.position.set(xKadra - 0.4, 0, 3);
      this.lice.angle = 1.05;
      this.lice.penumbra = 1;
      this.lice.intensity = 46 * this.tv;
      this.nebo.color.lerp(TV, 0.35);
      this.nebo.intensity += 0.55 * this.tv;
    }
  }

  /** Prostor bez prozora: svjetla stoje kako on kaže. */
  prostor(s: SvjetloProstora) {
    this.okvir.visible = false;
    const { sunce, nebo, lampa, lice } = this;
    sunce.color.set(s.kljucno.boja);
    sunce.intensity = s.kljucno.jacina * (this.sjene ? 1 : 0.75);
    sunce.target.position.set(0, 0, -1);
    sunce.position.copy(sunce.target.position).addScaledVector(this.T.set(...s.kljucno.smjer).normalize(), 30);
    nebo.color.set(s.nebo.gore);
    nebo.groundColor.set(s.nebo.dolje);
    nebo.intensity = s.nebo.jacina;
    this.sc.environmentIntensity = 0.42;
    lampa.color.set(s.lampa.boja);
    lampa.position.set(...s.lampa.p);
    lampa.target.position.set(...s.lampa.c);
    lampa.angle = s.lampa.ugao;
    lampa.intensity = s.lampa.jacina;
    lice.color.set(s.lice.boja);
    lice.position.copy(s.lice.p);
    lice.target.position.copy(s.lice.c);
    lice.angle = s.lice.ugao;
    lice.penumbra = 0.95;
    lice.intensity = s.lice.jacina;
  }

  unisti() {
    this.okolina.unisti();
    this.sunce.shadow.map?.dispose();
    this.lampa.shadow.map?.dispose();
    this.okvir.geometry.dispose();
  }
}

/** Toliko se svjetlo ili boja prozora mora promijeniti da se odraz popravi. */
const VIDI_SE = 0.035;

/** Slika okoline za odraze: hladan prozor naprijed, topla lampa lijevo i taman topao zid iza igrača. */
class Okolina {
  private sc = new THREE.Scene();
  private okna = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  private zid: THREE.BufferAttribute;
  private y: number[] = [];
  private pm: THREE.PMREMGenerator;
  private cilj: THREE.WebGLCubeRenderTarget;
  /** Neobrađena kocka iz koje se pravi slika odraza. */
  private kocka = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  private oko = new THREE.CubeCamera(0.1, 100, this.kocka);
  private hladno = -1;
  private prozor = new THREE.Color();

  constructor(private rn: THREE.WebGLRenderer) {
    const ploca = (w: number, h: number, x: number, y: number, z: number, m: THREE.Material) => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      o.position.set(x, y, z);
      o.lookAt(0, 1, 0);
      this.sc.add(o);
    };
    const boja = (b: string, j: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(b).multiplyScalar(j), side: THREE.DoubleSide });
    const g = new THREE.SphereGeometry(40, 24, 16);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) this.y.push(Math.min(1, Math.max(0, p.getY(i) / 46 + 0.45)));
    this.zid = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    g.setAttribute('color', this.zid);
    this.sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));
    // Prozor s četiri okna.
    for (const x of [-1.6, 3.4]) for (const y of [2.6, 7]) ploca(4.4, 3.9, 2 + x, y + 1, -16, this.okna);
    ploca(3.4, 1.4, -5, 5.2, -3, boja('#ffc278', 11));
    ploca(14, 5, 3, 15, 5, boja('#fff0d8', 0.95));
    ploca(3, 9, 14, 7, 8, boja('#ffd9a8', 0.7));
    this.pm = new THREE.PMREMGenerator(rn);
    this.oboji(1, BIJELA);
    this.cilj = this.pm.fromScene(this.sc, 0, 0.1, 100);
  }

  get slika(): THREE.Texture {
    return this.cilj.texture;
  }

  prati(hladno: number, prozor: THREE.Color, mirno: boolean) {
    const p = this.prozor;
    const d = this.hladno < 0 ? 9 : Math.max(Math.abs(hladno - this.hladno), Math.abs(prozor.r - p.r), Math.abs(prozor.g - p.g), Math.abs(prozor.b - p.b));
    if (d < VIDI_SE || (!mirno && d < 0.3)) return;
    this.hladno = hladno;
    p.copy(prozor);
    // Slika ostaje isti objekat: nova bi natjerala sve materijale da ponovo traže svoj program.
    this.oboji(hladno, prozor);
    this.oko.update(this.rn, this.sc);
    this.pm.fromCubemap(this.kocka.texture, this.cilj);
  }

  private oboji(hladno: number, prozor: THREE.Color) {
    const gore = Q.set('#6d6350').multiplyScalar(0.55 + hladno * 0.3);
    this.y.forEach((y, i) => Q2.lerpColors(DOLJE, gore, y).toArray(this.zid.array, i * 3));
    this.zid.needsUpdate = true;
    this.okna.color.copy(prozor).multiplyScalar(4.2 * hladno);
  }

  iznova() {
    // Meta za crtanje se poslije gubitka kartice pravi ispočetka kad se u nju prvi put nacrta.
    this.hladno = -1;
    this.pm.dispose();
    this.pm = new THREE.PMREMGenerator(this.rn);
  }

  unisti() {
    this.cilj.dispose();
    this.kocka.dispose();
    this.pm.dispose();
    this.sc.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      (o.geometry as THREE.BufferGeometry).dispose();
      (o.material as THREE.Material).dispose();
    });
  }
}

const Q = new THREE.Color();
const Q2 = new THREE.Color();
const DOLJE = new THREE.Color('#2c1a10');

/** Koliko px od ruba table scena još proviruje (vijci, zaobljeni uglovi). */
const PRORIDI = 14;

/**
 * Tabla okvira je neprozirna, a ispod nje je desetina ekrana; otvorena fascikla pokrije još trećinu. Ove dvije
 * ploče ne crtaju ništa, samo kažu kartici da je tu nešto već bliže, pa se za te piksele ne računa ni svjetlo
 * ni sjenka.
 */
export class Zaklon {
  readonly grupa = new THREE.Group();
  private ploca: THREE.Mesh;
  private donja: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private mat = new THREE.ShaderMaterial({
    colorWrite: false, uniforms: { uK: { value: new THREE.Vector4() } },
    vertexShader: 'uniform vec4 uK; void main(){ gl_Position = vec4(mix(uK.xy, uK.zw, position.xy + .5), -1., 1.); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }',
  });
  private od = 0;
  private gore = 0;

  constructor() {
    this.ploca = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat);
    this.ploca.frustumCulled = this.ploca.visible = false;
    this.ploca.renderOrder = -1000;
    const mat = this.mat.clone();
    this.donja = new THREE.Mesh(this.ploca.geometry as THREE.PlaneGeometry, mat);
    this.donja.frustumCulled = this.donja.visible = false;
    this.donja.renderOrder = -1000;
    this.grupa.add(this.ploca, this.donja);
  }

  /** Na širokom ekranu tabla ne ide od ruba do ruba, pa se ne dira. */
  velicina(w: number, h: number, { gore, pokriveno }: Rub) {
    this.donja.visible = w < 640 && pokriveno > 60;
    this.donja.material.uniforms.uK!.value.set(-1, -1, 1, -1 + (2 * (pokriveno - PRORIDI)) / h);
    if (gore !== this.gore) this.od = 0;
    this.gore = w < 640 && gore > 60 ? gore : 0;
    this.mat.uniforms.uK!.value.set(-1 + (2 * PRORIDI) / w, 1 - (2 * (gore - PRORIDI)) / h, 1 - (2 * PRORIDI) / w, 1 - (2 * PRORIDI) / h);
  }

  /** Tek kad je tabla već neko vrijeme na mjestu: dok ulazi, ispod nje se vidi soba. */
  crtaj(dt: number) {
    this.od += dt;
    this.ploca.visible = this.gore > 0 && this.od > 2;
  }

  unisti() {
    this.ploca.geometry.dispose();
    this.donja.material.dispose();
    this.mat.dispose();
  }
}

/** Prašina, zrake, tama po rubovima i kratko zatamnjenje (uvijek pred kamerom). */
export class Vazduh {
  readonly grupa = new THREE.Group();
  private n = 70;
  private p = new Float32Array(this.n * 3);
  private tacke: THREE.Points;
  private prah: THREE.PointsMaterial;
  private zrake: THREE.Mesh;
  private zrakaMat: THREE.MeshBasicMaterial;
  private rub: THREE.Mesh;
  private rubMat: THREE.ShaderMaterial;
  zatamni = 0;
  /** 0–1: propuh nosi prašinu udesno. */
  vjetar = 0;

  constructor(alat: Alat) {
    for (let i = 0; i < this.n; i++) this.p.set([Math.random() * 12 - 6, Math.random() * 7.5 + 0.4, Math.random() * 13 - 10], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.prah = new THREE.PointsMaterial({
      map: alat.tekstura('tackica', 32, 32, (c, w) => {
        const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        r.addColorStop(0, '#ffffff');
        r.addColorStop(1, '#ffffff00');
        c.fillStyle = r;
        c.fillRect(0, 0, w, w);
      }), size: 0.075, transparent: true, opacity: 0.7, color: '#ffe9bd', depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.tacke = new THREE.Points(g, this.prah);
    this.tacke.frustumCulled = false;
    this.tacke.renderOrder = 7;
    this.zrakaMat = new THREE.MeshBasicMaterial({
      map: alat.tekstura('zraka', 256, 256, (c, w, h) => {
        const l = c.createLinearGradient(0, 0, 0, h);
        l.addColorStop(0, '#ffffff');
        l.addColorStop(1, '#000000');
        c.fillStyle = l;
        c.fillRect(0, 0, w, h);
        const b = c.createLinearGradient(0, 0, w, 0);
        b.addColorStop(0, '#000000');
        b.addColorStop(0.32, '#00000000');
        b.addColorStop(0.68, '#00000000');
        b.addColorStop(1, '#000000');
        c.fillStyle = b;
        c.fillRect(0, 0, w, h);
      }), transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    });
    const zg = mergeGeometries([[2.3, -11.6], [-1, -11.2]].map(([x, z]) => {
      ZRAKA.position.set(x!, 3.2, z!);
      ZRAKA.rotation.set(-0.75, 0.1, -0.5);
      ZRAKA.updateMatrix();
      return new THREE.PlaneGeometry(3.6, 15).applyMatrix4(ZRAKA.matrix);
    }));
    this.zrake = new THREE.Mesh(zg, this.zrakaMat);
    this.zrake.renderOrder = 5;
    this.rubMat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uT: { value: 0 }, uRub: { value: new THREE.Vector2(0, 1) } },
      vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      // v je u cijelom platnu; uRub kaže gdje je slobodni dio (sredina i polovina visine).
      fragmentShader: `varying vec2 v; uniform float uT; uniform vec2 uRub;
        void main(){ vec2 q = vec2(v.x * .82, (v.y - uRub.x) / uRub.y * .86); float d = smoothstep(.62, 1.5, length(q));
        gl_FragColor = vec4(.07, .035, .015, max(d * .72, uT)); }`,
    });
    this.rub = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.rubMat);
    this.rub.frustumCulled = false;
    this.rub.renderOrder = 999;
    this.grupa.add(this.tacke, this.zrake, this.rub);
  }

  /** Slobodni dio platna: tamni rubovi idu oko njega, a ne oko cijelog ekrana. */
  velicina(h: number, gore: number, s: number) {
    this.rubMat.uniforms.uRub!.value.set(1 - (2 * (gore + s / 2)) / h, s / h);
  }

  crtaj(dt: number, t: number, x: number, dubina: number, sunce: THREE.Color, jacina: number) {
    const propuh = dt * this.vjetar * this.vjetar * 1.6;
    for (let i = 0; i < this.n; i++) {
      this.p[i * 3]! += Math.sin(t * 0.4 + i) * 0.0016 + propuh;
      if (this.p[i * 3]! > 6.5) this.p[i * 3] = -6.5;
      this.p[i * 3 + 1]! -= dt * 0.05;
      if (this.p[i * 3 + 1]! < 0.3) this.p[i * 3 + 1] = 8;
    }
    (this.tacke.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.tacke.position.x = x;
    const j = Math.min(1, jacina / 2.5);
    this.prah.opacity = 0.25 + 0.5 * j;
    this.zrakaMat.color.copy(sunce);
    this.zrakaMat.opacity = 0.15 * j * (1 - dubina);
    this.zrake.visible = dubina < 0.6 && j > 0.05;
    this.zatamni = Math.max(0, this.zatamni - dt * 1.5);
    this.rubMat.uniforms.uT!.value = this.zatamni * this.zatamni;
  }

  unisti() {
    this.tacke.geometry.dispose();
    this.prah.dispose();
    this.zrake.geometry.dispose();
    this.zrakaMat.dispose();
    this.rub.geometry.dispose();
    this.rubMat.dispose();
  }
}
