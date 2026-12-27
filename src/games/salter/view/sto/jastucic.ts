import * as THREE from 'three';
import type { Gradnja } from '../gradnja';
import type { Materijali } from '../materijali';
import { M } from '../predmeti';

/** Mjesto jastučića na stolu: desno dolje, ispod palca. */
export const JASTUCIC = { x: 2.62, y: 0.14, z: 4.7, w: 1.5, d: 1.36, ry: -0.1 } as const;

/** Limena kutija: stara i ulubljena, ili nova s mesinganim rubom. Stoji u nepomičnoj mreži stola. */
export function kutijaJastucica(g: Gradnja, novi: boolean) {
  const { w, d } = JASTUCIC;
  g.kut('metal', w, 0.24, d, 0, 0.12, 0, { boja: novi ? M.celik : '#8a7f72', ivica: 0.09, tama: 0.2, baca: false });
  g.kut('sat', w * 0.92, 0.05, d * 0.88, 0, 0.25, 0, { boja: '#1c1430', ivica: 0.02, tama: 0, baca: false });
  if (novi) for (const s of [-1, 1]) g.kut('metal', w + 0.02, 0.05, 0.06, 0, 0.25, s * d * 0.485, { boja: M.mesing, ivica: 0.02, tama: 0, baca: false });
  // Poklopac naslonjen pozadi, s natpisom.
  g.na(0, 0.2, -d / 2 - 0.06, 0, () => {
    g.kut('metal', w, 0.08, d * 0.72, 0, 0, -d * 0.36, { boja: novi ? '#27425f' : '#7a5a3a', ivica: 0.03, tama: 0, baca: false });
    g.slika(novi ? 'tinta-nova' : 'tinta', 150, 80, (c, a, b) => {
      c.fillStyle = novi ? '#27425f' : '#6d5236';
      c.fillRect(0, 0, a, b);
      c.strokeStyle = c.fillStyle = novi ? '#f2efe4' : '#c9ad7c';
      c.lineWidth = 3;
      c.strokeRect(6, 6, a - 12, b - 12);
      c.textAlign = 'center';
      c.font = '700 32px Georgia,serif';
      c.fillText('TINTA', a / 2, 46);
      c.font = '700 13px Georgia,serif';
      c.fillText(novi ? 'nije suha' : 'skoro suha', a / 2, 65);
    }, w * 0.86, d * 0.6, 0, 0.056, -d * 0.36, { rx: -Math.PI / 2, tama: 0 });
  }, 1, 1.05);
}

/**
 * Jastučić s tintom. Koliko je pun, vidi se odmah: mokra ljubičasta površina raste slijeva nadesno preko
 * suhe. Kad je pun, bubri, sjaji i diše, pa zove na dodir.
 */
export class Jastucic {
  readonly grupa = new THREE.Group();
  private jastuk: THREE.Mesh;
  private sjaj: THREE.Mesh;
  private matJ: THREE.MeshPhysicalMaterial;
  private matS: THREE.MeshBasicMaterial;
  private u = { uNivo: { value: 0 }, uT: { value: 0 }, uPun: { value: 0 } };
  private nivo = 0;
  private pun = 0;
  private skok = 0;

  constructor(mat: Materijali) {
    this.matJ = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const u = this.u;
    this.matJ.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vQ; uniform float uNivo, uT, uPun; float mokro = 0.;')
        .replace('#include <map_fragment>', `
          float g = vQ.x / ${(JASTUCIC.w * 0.86).toFixed(3)} + .5 + sin(vQ.y * 7. + uT * 2.) * .018 + sin(vQ.y * 17. - uT * 1.3) * .008;
          mokro = smoothstep(g - .02, g + .02, uNivo * 1.06 - .02);
          float tk = sin(vQ.x * 62.) * sin(vQ.y * 62.);
          vec3 suho = vec3(.42, .37, .5) + tk * .045;
          vec3 tinta = mix(vec3(.075, .03, .3), vec3(.13, .05, .48), uPun * (.5 + .5 * sin(uT * 4.)));
          float ivica = smoothstep(.07, .0, abs(g - uNivo)) * mokro * (1. - uPun);
          diffuseColor.rgb = mix(suho, tinta, mokro) + vec3(.2, .16, .5) * ivica;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.95, .1, mokro);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.16, .08, .6) * mokro * uPun * (.35 + .35 * sin(uT * 4.));')
        .replace('#include <clearcoat_fragment_begin>', '#include <clearcoat_fragment_begin>');
    };
    this.matJ.customProgramCacheKey = () => 'salter-jastucic';
    const g = new THREE.BoxGeometry(JASTUCIC.w * 0.86, 0.12, JASTUCIC.d * 0.8, 8, 1, 6);
    // Blago ispupčen.
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) p.setY(i, 0.06 + 0.1 * (1 - (p.getX(i) / (JASTUCIC.w * 0.43)) ** 2) * (1 - (p.getZ(i) / (JASTUCIC.d * 0.4)) ** 2));
    g.computeVertexNormals();
    this.jastuk = new THREE.Mesh(g, this.matJ);
    this.jastuk.position.y = 0.26;
    this.jastuk.receiveShadow = true;
    this.matS = (mat.uzmi('sjaji') as THREE.MeshBasicMaterial).clone();
    this.matS.vertexColors = false;
    this.matS.color.set('#6a4bff');
    this.sjaj = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5).rotateX(-Math.PI / 2), this.matS);
    this.sjaj.position.y = 0.05;
    this.sjaj.renderOrder = 6;
    this.grupa.add(this.jastuk, this.sjaj);
    this.grupa.position.set(JASTUCIC.x, 0, JASTUCIC.z);
    this.grupa.rotation.y = JASTUCIC.ry;
  }

  /** Tek se napunio: poskoči. */
  napunjen() {
    this.skok = 1;
  }

  get miceSe(): boolean {
    return this.skok > 0;
  }

  crtaj(dt: number, t: number, tinta: number) {
    this.nivo += (tinta - this.nivo) * Math.min(1, dt * 7);
    if (tinta >= 1 && this.nivo > 0.985) this.nivo = 1;
    this.pun += ((tinta >= 1 ? 1 : 0) - this.pun) * Math.min(1, dt * 5);
    this.skok = Math.max(0, this.skok - dt * 1.6);
    this.u.uNivo.value = this.nivo;
    this.u.uPun.value = this.pun;
    this.u.uT.value = t;
    // Svake dvije sekunde pun jastučić kratko nabubri.
    const f = (t % 1.9) / 0.5;
    const puls = f < 1 ? Math.sin(f * Math.PI) : 0;
    const v = 1 + this.pun * puls * 0.07 + Math.sin(this.skok * 18) * this.skok * 0.1;
    this.grupa.scale.set(v, 1 + this.pun * puls * 0.35 + this.skok * 0.3, v);
    this.matS.opacity = this.pun * (0.5 + 0.35 * puls);
    this.sjaj.visible = this.pun > 0.02;
  }

  unisti() {
    this.jastuk.geometry.dispose();
    this.sjaj.geometry.dispose();
    this.matJ.dispose();
    this.matS.dispose();
  }
}
