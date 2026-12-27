import * as THREE from 'three';

/**
 * Jeftiniji piksel uz istu sliku. three za svaki piksel računa odsjaj svakog svjetla, i kad je površina okrenuta
 * od njega ili je van snopa lampe: tada je zbir tačno nula. Ovdje se takvo svjetlo preskoči zajedno s njegovom
 * sjenkom, a lak se računa samo tamo gdje ga ima. Na telefonu je piksel najveći dio posla, pa i toplote.
 */

const POZIV = /RE_Direct\( directLight, geometryPosition[^;]+;/g;
const PODACI = /(get(?:Spot|Directional)LightInfo\([^;]+;)/g;
/** Slika sjenke nema umanjene verzije; `texture` bi natjerao karticu da čita i kad je grana preskočena. */
const UZORAK = /texture\( shadowMap, (vec3\([^;\n]+\)) \)( \+)?$/gm;

export function dijelovi(c: typeof THREE.ShaderChunk) {
  return {
    svjetla: c.lights_fragment_begin
      .replace(PODACI, '$1\n directLight.visible = directLight.visible && okrenuto(geometryNormal, geometryClearcoatNormal, directLight.direction);')
      .replace(POZIV, (p) => `if (directLight.visible) { ${p} }`),
    fizika: `
      bool okrenuto(const in vec3 n, const in vec3 lak, const in vec3 s) { return max(dot(n, s), dot(lak, s)) > 0.; }
      ${c.lights_physical_pars_fragment.replace('clearcoatSpecularDirect += ccIrradiance', 'if (material.clearcoat > 0.) clearcoatSpecularDirect += ccIrradiance')}`,
    // Na papiru, gipsu i štofu je odraz mutan kao i samo osvjetljenje, pa se ne čita posebno.
    odrazi: c.lights_fragment_maps
      .replace('clearcoatRadiance += getIBLRadiance', 'if (material.clearcoat > 0.) clearcoatRadiance += getIBLRadiance')
      .replace('vec3 iblRadiance = getIBLRadiance(', 'vec3 iblRadiance = material.roughness > .82 ? iblIrradiance * RECIPROCAL_PI : getIBLRadiance('),
    sjenke: c.shadowmap_pars_fragment.replace(UZORAK, 'textureLod( shadowMap, $1, 0. )$2'),
  };
}

let gotovo: ReturnType<typeof dijelovi> | null = null;
const obradjeni = new WeakSet<THREE.Material>();

/** Važi za standardni i fizički materijal; ostale ostavi kakvi jesu. Mora prije prvog crtanja. */
export function pojeftini<M extends THREE.Material>(m: M): M {
  if (!(m instanceof THREE.MeshStandardMaterial) || obradjeni.has(m)) return m;
  obradjeni.add(m);
  const d = (gotovo ??= dijelovi(THREE.ShaderChunk));
  const prije = m.onBeforeCompile;
  // Podrazumijevani ključ je izvorni kod funkcije, pa bi poslije zamjene svi obrađeni materijali izgledali isto.
  const kljuc = `jeftino|${prije === THREE.Material.prototype.onBeforeCompile ? '' : m.customProgramCacheKey()}`;
  m.onBeforeCompile = function (s, rn) {
    prije.call(this, s, rn);
    s.fragmentShader = s.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', () => d.fizika)
      .replace('#include <shadowmap_pars_fragment>', () => d.sjenke)
      .replace('#include <lights_fragment_begin>', () => d.svjetla)
      .replace('#include <lights_fragment_maps>', () => d.odrazi);
  };
  m.customProgramCacheKey = () => kljuc;
  m.needsUpdate = true;
  return m;
}

/** Svi materijali jednog predmeta (likovi, mjesto, rekviziti). */
export function pojeftiniSve(o: THREE.Object3D) {
  o.traverse((x) => {
    const m = (x as THREE.Mesh).material;
    if (Array.isArray(m)) m.forEach(pojeftini);
    else if (m) pojeftini(m);
  });
}
