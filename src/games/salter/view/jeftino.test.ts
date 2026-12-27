import { ShaderChunk } from 'three';
import { describe, expect, it } from 'vitest';
import { dijelovi } from './jeftino';

/** Nova verzija three-a može promijeniti ove dijelove: tada ušteda tiho nestane, a slika ostane ista. */
describe('jeftiniji piksel', () => {
  const d = dijelovi(ShaderChunk);

  it('svako svjetlo se preskoči kad mu je površina okrenuta leđima', () => {
    const c = ShaderChunk.lights_fragment_begin;
    const poziva = c.match(/RE_Direct\( directLight/g)!.length;
    expect(poziva).toBeGreaterThan(2);
    expect(d.svjetla.match(/if \(directLight\.visible\) \{ RE_Direct\( directLight[^}]+\}/g)).toHaveLength(poziva);
    expect(d.svjetla.match(/&& okrenuto\(/g)).toHaveLength(2);
  });

  it('lak se računa samo gdje ga ima', () => {
    expect(d.fizika).toContain('if (material.clearcoat > 0.) clearcoatSpecularDirect +=');
    expect(d.odrazi).toContain('if (material.clearcoat > 0.) clearcoatRadiance +=');
    expect(d.odrazi).toContain('material.roughness > .82 ? iblIrradiance');
  });

  it('sjenka se čita bez umanjenih verzija, pa se grana zaista preskoči', () => {
    expect(d.sjenke.match(/textureLod\( shadowMap, vec3\(/g)).toHaveLength(5);
    expect(d.sjenke).not.toMatch(/texture\( shadowMap, vec3\(/);
  });
});
