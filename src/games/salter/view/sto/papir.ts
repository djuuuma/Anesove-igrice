import * as THREE from 'three';
import type { MjestoId, StanjePapira } from '../../ugovor';
import { tekstPapira } from '../../tekst';
import { Slucaj } from '../alat';
import { napuni, praznaTekstura } from '../slanje';
import type { Crtaonica } from './crtaonica';
import { MP_X, MP_Y, PH, PW } from './list';
import type { Otisci } from './otisak';

/** Širina i visina papira na stolu (dm, uvećano). */
export const PAPIR_W = 4.5;
export const PAPIR_H = 5.5;

/** Sredina mjesta za pečat (M. P.) u odnosu na sredinu papira. */
export const MP = new THREE.Vector2((MP_X / PW - 0.5) * PAPIR_W, (MP_Y / PH - 0.5) * PAPIR_H);

/** Savijanje papira u shaderu; isti dio ide i u sjenku. */
const SAVIJ = /* glsl */ `
uniform vec4 uSavij; // jačina, faza, pritisak, uvijeni uglovi
uniform vec2 uUdar;  // mjesto udarca
float visinaPapira(vec2 q) {
  vec2 n = q / vec2(${(PAPIR_W / 2).toFixed(3)}, ${(PAPIR_H / 2).toFixed(3)});
  float y = uSavij.x * (sin(n.x * 1.5 + uSavij.y) * .4 + n.x * n.x * .5 + sin(n.y * 2.1 - uSavij.y * .7) * .16);
  float ug = max(0., abs(n.x * n.y) - .5);
  float strana = n.x * n.y > 0. ? 1. : .45;
  y += ug * strana * uSavij.w;
  float r = distance(q, uUdar);
  y += uSavij.z * .12 * (1. + sin(r * 4.2 - uSavij.z * 3.)) * smoothstep(.95, 1.9, r);
  return y;
}
`;

/** Let na hrpu; novi list klizi istim putem malo iza njega, pa se u zraku nikad ne preklope. */
const LETI_S = 0.32;
/** Zamjena bez pečata: novi list legne preko starog. */
const PREKO_S = 0.34;

interface UPapira {
  uSavij: { value: THREE.Vector4 };
  uUdar: { value: THREE.Vector2 };
  uOtisak: { value: THREE.Texture };
  /** x, z sredine, veličina i ugao. */
  uOt: { value: THREE.Vector4 };
  /** jačina, mokroća. */
  uOtM: { value: THREE.Vector2 };
  uBoja: { value: THREE.Color };
}

/**
 * `ceka` = udaren i čeka da ga pečat dotakne; `pod` = zamijenjen, leži dok ga novi ne prekrije; `gost` = uzeo ga
 * je neko drugi (`posudi`), pa ga i pomjera.
 */
export type FazaPapira = 'prazan' | 'stize' | 'lezi' | 'ceka' | 'pod' | 'leti' | 'nahrpi' | 'gost';

/** Jedan papir iz bazena: svoja slika, svoja mreža, svoj otisak. */
export class Papir {
  readonly mesh: THREE.Mesh;
  readonly u: UPapira;
  readonly tex: THREE.DataTexture;
  private mat: THREE.MeshStandardMaterial;
  faza: FazaPapira = 'prazan';
  /** Vrijeme u fazi (s). */
  t = 0;
  podaci: StanjePapira | null = null;
  /** Broj narudžbe slike koja se čeka; 0 = ne čeka se. */
  ceka = 0;
  /** Slika na njemu je njegova (a ne od lista koji je ovdje bio prije). */
  svoj = false;
  /** Igrač ga je već vidio, pa ako mu slika kasni, pokaže se prazan, a ne nestane. */
  vidjen = false;
  mokro = 0;
  ug = 0;
  /** Koliko su mu uglovi uvijeni kad se smiri. */
  uvijen = 0.2;
  /** List kojem ustupa mjesto: krene tek kad taj poleti sa stola. */
  iza: Papir | null = null;
  /** Dolazi preko lista koji još leži (zamjena bez pečata). */
  preko = false;
  /** Trajanje leta i podizanje: visoko kad ispod već leži sljedeći list. */
  let = LETI_S;
  visoko = false;
  readonly od = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  readonly do = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private dubina: THREE.MeshDepthMaterial;

  constructor(geo: THREE.BufferGeometry, otisci: Otisci, k: number, private prazan: THREE.Texture) {
    this.tex = slikaLista(k);
    this.u = {
      uSavij: { value: new THREE.Vector4(0, 0, 0, 0.22) }, uUdar: { value: MP.clone() }, uOtisak: { value: otisci.obican },
      uOt: { value: new THREE.Vector4(MP.x, MP.y, 1.9, 0) }, uOtM: { value: new THREE.Vector2() }, uBoja: { value: new THREE.Color('#4b3a8c') },
    };
    const m = (this.mat = new THREE.MeshStandardMaterial({ map: prazan, roughness: 0.92, side: THREE.DoubleSide, envMapIntensity: 0.55 }));
    const u = this.u;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${SAVIJ}\nvarying vec2 vLok;`)
        .replace('#include <beginnormal_vertex>', `
          float y0 = visinaPapira(position.xz);
          vec3 objectNormal = normalize(vec3(y0 - visinaPapira(position.xz + vec2(.03, 0.)), .03, y0 - visinaPapira(position.xz + vec2(0., .03))));`)
        .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, position.y + y0, position.z); vLok = position.xz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uOtisak; uniform vec4 uOt; uniform vec2 uOtM; uniform vec3 uBoja; varying vec2 vLok; float tinta = 0.;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          if (!gl_FrontFacing) diffuseColor.rgb = vec3(.86, .8, .68);
          else if (uOtM.x > 0.) {
            vec2 q = vLok - uOt.xy; float co = cos(uOt.w), si = sin(uOt.w);
            q = vec2(co * q.x + si * q.y, co * q.y - si * q.x) / uOt.z + .5;
            if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) {
              tinta = texture2D(uOtisak, q).r * uOtM.x;
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uBoja * (1. - .35 * uOtM.y), min(1., tinta));
            }
          }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .12, min(1., tinta * 1.4) * uOtM.y);');
    };
    m.customProgramCacheKey = () => 'salter-papir';
    this.dubina = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    this.dubina.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${SAVIJ}`)
        .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, position.y + visinaPapira(position.xz), position.z);');
    };
    this.dubina.customProgramCacheKey = () => 'salter-papir-sjenka';
    this.mesh = new THREE.Mesh(geo, m);
    this.mesh.customDepthMaterial = this.dubina;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  /** Slika koju smije pokazati: svoju ili prazan list. */
  slika() {
    this.mat.map = this.svoj ? this.tex : this.prazan;
  }

  unisti() {
    this.tex.dispose();
    this.mat.dispose();
    this.dubina.dispose();
  }
}

const slikaLista = (k: number) => {
  const t = praznaTekstura(Math.round(PW * k), Math.round(PH * k));
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const izl = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const glatko = (t: number) => t * t * (3 - 2 * t);

/** Papiri na hrpama su manji, da hrpa ne zakloni sto. */
export const NA_HRPI = 0.64;

/** Mjesto i položaj u svijetu. */
export interface Poza {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}

/**
 * Papiri na stolu: jedan leži, ostali stižu ili lete na hrpu. Dva lista nikad ne leže u istoj ravni, jer bi
 * im se slova izmiješala: udareni odnese otisak na lijevu hrpu, a novi klizi s desne tek kad ovaj krene.
 * Bazen je mali i stalan, pa ni pri deset pečata u sekundi ne nastane nova tekstura. Slova crta radnik, a
 * list se ne pokaže dok ne stigne njegova slika: dotle čeka u hrpi, gdje ionako čeka da stari odleti.
 */
export class Papiri {
  readonly grupa = new THREE.Group();
  readonly svi: Papir[] = [];
  private geo: THREE.BufferGeometry;
  private prazan: THREE.DataTexture;
  private imaPrazan = false;
  private lezi: Papir | null = null;
  /** Prethodni list dok se ne sazna je li udaren ili zamijenjen. */
  private ceka: Papir | null = null;
  private pod: Papir | null = null;
  private mjesto: MjestoId = 'vares';
  private r = new Slucaj(77);
  private poKalendaru = false;

  constructor(
    otisci: Otisci, private crtaonica: Crtaonica, private stol: Poza, private izvor: () => Poza, private hrpa: { vrh(): Poza; stigao(): void },
  ) {
    const { k } = crtaonica;
    this.geo = new THREE.PlaneGeometry(PAPIR_W, PAPIR_H, 12, 16).rotateX(-Math.PI / 2);
    // Prvi red piksela je gornji rub lista.
    const uv = this.geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    this.prazan = slikaLista(k);
    this.crtaonica.naruci({ sta: 'list', tekst: null, papir: null, podloga: 'bijeli' }, (px) => {
      napuni(this.prazan, px);
      this.imaPrazan = true;
    });
    // Savijen papir izlazi iz ravni, pa je kugla po kojoj se odlučuje je li u kadru malo veća.
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    for (let i = 0; i < 7; i++) {
      const p = new Papir(this.geo, otisci, k, this.prazan);
      this.svi.push(p);
      this.grupa.add(p.mesh);
    }
  }

  /** Narudžba lista koji je pod rukom: ta slika je preča od svih. */
  get prvo(): number {
    return this.lezi?.ceka ?? 0;
  }

  /** Sve što bi se sada vidjelo je nacrtano. */
  get spreman(): boolean {
    return this.imaPrazan && this.svi.every((p) => !p.ceka);
  }

  /** List za prvi mračni kadar: tada nastane i program za njegovu sjenku. */
  get proba(): THREE.Mesh {
    return (this.svi.find((p) => p.faza === 'prazan') ?? this.svi[0]!).mesh;
  }

  /** Mjesto za slike u grafičkoj memoriji zauzmi odmah, a ne na prvom pečatu. */
  zagrij(rn: THREE.WebGLRenderer) {
    for (const p of this.svi) rn.initTexture(p.tex);
    rn.initTexture(this.prazan);
  }

  /** Gdje list leži na podlozi. */
  get mjestoLista(): Poza {
    return this.stol;
  }

  /** List pod rukom, dok leži na podlozi. */
  get podRukom(): Papir | null {
    return this.lezi?.faza === 'lezi' ? this.lezi : null;
  }

  /** Neki list je u zraku. */
  get lete(): boolean {
    return this.svi.some((p) => p.faza === 'leti' || p.faza === 'ceka' || p.faza === 'gost' || (p.faza === 'stize' && p.t > 0));
  }

  /** Novi list istog mjesta stiže posebno (`novi`), pa se ovdje samo pamti. */
  postaviMjesto(m: MjestoId) {
    this.mjesto = m;
  }

  /** „Nestalo papira“: pečatira se po starim kalendarima. */
  set stari(da: boolean) {
    if (da === this.poKalendaru) return;
    this.poKalendaru = da;
    this.ponovo();
  }

  /** Nacrtaj ponovo (npr. stigao je grb); dok nova slika ne stigne, vidi se dosadašnja istog lista. */
  ponovo() {
    for (const p of this.svi) if (p.faza === 'stize' || p.faza === 'lezi') this.naruci(p);
  }

  /** Isti papir, ali mu se promijenio jezik ili oznaka velikog predmeta. */
  osvjezi(podaci: StanjePapira) {
    const p = this.lezi;
    if (!p) return;
    p.podaci = { ...podaci };
    this.naruci(p);
  }

  private naruci(p: Papir) {
    if (!p.podaci) return;
    this.crtaonica.otkazi(p.ceka);
    const z = { sta: 'list', tekst: tekstPapira(p.podaci, this.mjesto), papir: p.podaci, podloga: this.poKalendaru ? 'kalendar' : 'bijeli' } as const;
    p.ceka = this.crtaonica.naruci(z, (px) => {
      p.ceka = 0;
      p.svoj = true;
      this.crtaonica.vrati(p.tex.image.data as Uint8Array | null);
      napuni(p.tex, px);
    });
  }

  private slobodan(): Papir {
    let p = this.svi.find((x) => x.faza === 'prazan');
    if (!p) p = this.svi.filter((x) => x.faza === 'nahrpi').sort((a, b) => b.t - a.t)[0];
    if (!p) {
      p = this.svi.filter((x) => x.faza === 'leti').sort((a, b) => b.t - a.t)[0] ?? this.svi[0]!;
      this.hrpa.stigao();
    }
    return p;
  }

  /**
   * Novi papir s ulazne hrpe. Je li prethodni udaren ili samo zamijenjen, zna se tek poslije:
   * signal pečata stiže odmah iza ovoga, a ako ga nema, `crtaj` ga tretira kao zamjenu.
   */
  novi(podaci: StanjePapira, odmah = false) {
    this.zamijeni();
    const p = this.slobodan();
    p.podaci = { ...podaci };
    p.svoj = p.vidjen = false;
    this.naruci(p);
    p.faza = 'stize';
    p.t = 0;
    p.iza = this.lezi;
    p.preko = false;
    p.mokro = 0;
    p.u.uOtM.value.set(0, 0);
    p.uvijen = this.r.od(0.1, 0.42);
    p.u.uSavij.value.set(0, 0, 0, p.uvijen);
    p.ug = this.r.od(-0.022, 0.022);
    const iz = this.izvor();
    p.od.p.copy(iz.p);
    p.od.q.copy(iz.q);
    p.mesh.renderOrder = 0;
    this.ceka = this.lezi;
    this.lezi = p;
    if (!odmah) return;
    for (const x of this.svi) if (x !== p && x.faza !== 'nahrpi') this.ukloni(x);
    this.ceka = this.pod = p.iza = null;
    p.faza = 'lezi';
  }

  /** Prethodni list nije udaren nego samo zamijenjen: novi legne preko njega. */
  private zamijeni() {
    const st = this.ceka;
    const n = this.lezi;
    this.ceka = null;
    if (!st || !n) return;
    if (st.faza === 'gost') {
      n.iza = null;
      n.t = 0;
      this.ukloni(st);
    } else if (st.faza === 'lezi') {
      st.faza = 'pod';
      this.pod = st;
      n.iza = null;
      n.preko = true;
      n.t = 0;
    } else if (st.faza === 'stize') {
      // Ni on još nije stigao: novi preuzme njegov let, pa u zraku i dalje bude samo jedan.
      n.t = st.t;
      n.let = st.let;
      n.iza = st.iza;
      n.preko = st.preko;
      n.vidjen = st.vidjen;
      n.ug = st.ug;
      n.od.p.copy(st.od.p);
      n.od.q.copy(st.od.q);
      this.ukloni(st);
    }
  }

  /** List pod rukom ode nekom drugom, odande gdje se zatekne; do `vrati` ga pomjera onaj ko ga je uzeo. */
  posudi(): Papir | null {
    const p = this.lezi;
    if (!p || p.faza === 'prazan') return null;
    p.faza = 'gost';
    p.t = 0;
    p.iza = null;
    p.preko = false;
    p.vidjen = true;
    p.od.p.copy(p.mesh.position);
    p.od.q.copy(p.mesh.quaternion);
    return p;
  }

  vrati(p: Papir) {
    if (p.faza !== 'gost') return;
    p.faza = 'lezi';
    this.polozi(p);
  }

  /** Papir koji je upravo udaren: uzmi ga za animaciju pečata. */
  uzmiUdareni(): Papir | null {
    const p = this.ceka;
    this.ceka = null;
    if (!p) return null;
    if (this.pod) this.ukloni(this.pod);
    this.pod = null;
    // Ako još nije stigao, dovrši ga odmah: pečat pada na njega. Ravan je, da prethodni list preleti iznad.
    p.faza = 'ceka';
    p.t = 0;
    p.iza = null;
    p.preko = false;
    p.u.uSavij.value.w = 0;
    p.vidjen = true;
    this.polozi(p);
    return p;
  }

  /** Pečat je dotakao papir. */
  otisni(p: Papir, x: number, z: number, ugao: number, tex: THREE.Texture, boja: THREE.Color, jacina: number, velicina: number) {
    if (p.faza !== 'ceka' && p.faza !== 'lezi') return;
    p.u.uOtisak.value = tex;
    p.u.uOt.value.set(x, z, velicina, ugao);
    p.u.uOtM.value.set(jacina, 1);
    p.u.uBoja.value.copy(boja);
    p.u.uUdar.value.set(x, z);
    p.u.uSavij.value.z = 1;
    p.mokro = 1;
  }

  /** Papir odlazi na hrpu gotovih. @param s trajanje leta: pri brzom pečatanju kraće, da u zraku bude samo jedan. */
  odleti(p: Papir, s = LETI_S) {
    if (p.faza !== 'ceka') return;
    for (const x of this.svi) if (x.faza === 'leti') this.sleti(x);
    p.faza = 'leti';
    p.t = 0;
    p.let = Math.min(LETI_S, s);
    const n = this.lezi;
    p.visoko = n?.iza !== p;
    if (n && !p.visoko) {
      n.iza = null;
      n.t = 0;
      n.let = p.let;
    }
    p.od.p.copy(p.mesh.position);
    p.od.q.copy(p.mesh.quaternion);
  }

  private sleti(p: Papir) {
    p.faza = 'nahrpi';
    p.t = 0;
    this.hrpa.stigao();
    for (const x of this.svi) if (x !== p && x.faza === 'nahrpi') this.ukloni(x);
  }

  private polozi(p: Papir) {
    p.mesh.position.copy(this.stol.p);
    p.mesh.quaternion.copy(this.stol.q).multiply(Q1.setFromAxisAngle(GORE, p.ug));
    p.mesh.scale.setScalar(1);
    p.u.uSavij.value.x = 0;
  }

  crtaj(dt: number, t: number) {
    this.zamijeni();
    // Pravu sjenku baca samo najviše jedan papir u letu (i onaj koji stiže): dovoljno, a jeftino.
    // Dok jedan leti, list koji treba leći preko drugog čeka na hrpi: u zraku se dva nikad ne sretnu.
    let leti: Papir | null = null;
    for (const p of this.svi) if (p.faza === 'leti' && (!leti || p.t < leti.t)) leti = p;
    for (const p of this.svi) {
      if (p.faza === 'prazan') continue;
      // Dok pečat udara stari list, novi čeka na hrpi, malo odignut. Čeka i svoju sliku.
      if (p.faza !== 'stize' || !(p.iza || (p.t === 0 && (!p.svoj || (p.preko && leti))))) p.t += dt;
      p.slika();
      p.vidjen ||= p.svoj;
      p.mesh.visible = p.svoj || (p.vidjen && this.imaPrazan);
      // Papir koji leži ne treba sjenku: samo onaj u zraku.
      p.mesh.castShadow = p === leti || p.faza === 'gost' || (p.faza === 'stize' && !leti);
      const s = p.u.uSavij.value;
      s.z = Math.max(0, s.z - dt * 6.5);
      if (p.mokro > 0) {
        p.mokro = Math.max(0, p.mokro - dt * 0.55);
        p.u.uOtM.value.y = p.mokro;
      }
      const m = p.mesh;
      if (p.faza === 'stize') {
        const kasni = p.preko ? 0 : p.let * 0.16;
        const f = Math.min(1, Math.max(0, p.t - kasni) / (p.preko ? PREKO_S : p.let - kasni));
        const e = p.preko ? izl(f) : glatko(f);
        const luk = Math.sin(e * Math.PI);
        m.position.lerpVectors(p.od.p, this.stol.p, e);
        m.position.y += luk * (p.preko ? 0.95 : 0.5) + (p.preko ? 0.05 : 0);
        Q1.setFromAxisAngle(GORE, p.ug).premultiply(this.stol.q);
        m.quaternion.slerpQuaternions(p.od.q, Q1, e).multiply(Q2.setFromAxisAngle(NAPRIJED, -luk * 0.14));
        m.scale.setScalar(lerp(NA_HRPI, 1, e));
        s.x = p.t === 0 ? 0.12 : (1 - e) * 0.75;
        s.y = t * 6;
        if (f >= 1) {
          p.faza = 'lezi';
          p.preko = false;
          if (this.pod) this.ukloni(this.pod);
          this.pod = null;
          this.polozi(p);
        }
      } else if (p.faza === 'lezi') {
        s.w += (p.uvijen - s.w) * Math.min(1, dt * 5);
        this.polozi(p);
      } else if (p.faza === 'ceka') {
        s.w = Math.max(0, s.w - dt * 4);
        // Pečat zamijenjen usred udarca nikad ne dotakne list: pusti ga da ode.
        if (p.t > 0.4) this.odleti(p);
      } else if (p.faza === 'pod') s.w = Math.max(0, s.w - dt * 4);
      else if (p.faza === 'leti') {
        const f = Math.min(1, p.t / p.let);
        const e = glatko(f);
        const cilj = this.hrpa.vrh();
        m.position.lerpVectors(p.od.p, cilj.p, e);
        const luk = Math.sin(f * Math.PI);
        // Kad ispod već leži sljedeći list, prvo se odvoji uvis pa tek onda ode.
        m.position.y += p.visoko ? 1.45 * luk ** 0.6 : luk * 1.15;
        m.quaternion.slerpQuaternions(p.od.q, cilj.q, e).multiply(Q2.setFromAxisAngle(NAPRIJED, luk * (p.visoko ? 0.12 : 0.32)));
        m.scale.setScalar(lerp(1, NA_HRPI, e));
        s.x = luk * (p.visoko ? 0.4 : 0.85);
        s.y = t * 5;
        if (f >= 1) this.sleti(p);
      } else if (p.faza === 'nahrpi') {
        // Zadnji gotov papir ostaje na vrhu hrpe dok na njega ne padne sljedeći.
        const v = this.hrpa.vrh();
        m.position.copy(v.p);
        m.quaternion.copy(v.q);
        s.x = Math.max(0, 0.08 - p.t * 0.4);
        s.w = 0.12;
      }
    }
  }

  ukloni(p: Papir) {
    this.crtaonica.otkazi(p.ceka);
    p.ceka = 0;
    p.faza = 'prazan';
    p.iza = null;
    p.mesh.visible = false;
  }

  /** Vrh hrpe je odnesen. */
  ocistiVrh() {
    for (const x of this.svi) if (x.faza === 'nahrpi') this.ukloni(x);
  }

  unisti() {
    for (const p of this.svi) p.unisti();
    this.prazan.dispose();
    this.geo.dispose();
  }
}

const GORE = new THREE.Vector3(0, 1, 0);
const NAPRIJED = new THREE.Vector3(0, 0, 1);
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
