import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { VRSTE_PROTIVNIKA } from '../logic/types';
import { BOJA_PROTIVNIKA } from './likovi';

/** Boja u Lab prostoru: udaljenost je otprilike onolika kolika je razlika za oko. */
function lab(hex: string): [number, number, number] {
  const c = new THREE.Color(hex), f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * c.r + 0.3576 * c.g + 0.1805 * c.b) / 0.9505), y = f(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b), z = f((0.0193 * c.r + 0.1192 * c.g + 0.9505 * c.b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const razlika = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

/** Vozila i letjelice se od ljudi razlikuju oblikom, pa se boje porede unutar grupe. */
const LJUDI = VRSTE_PROTIVNIKA.filter((v) => ['parking', 'patrola', 'saobracajac', 'sipa', 'dezurni', 'specijalci', 'sef', 'komandir'].includes(v));
const OSTALI = VRSTE_PROTIVNIKA.filter((v) => !LJUDI.includes(v));

describe('izgled protivnika', () => {
  it.each([['ljudi', LJUDI, 40], ['vozila i letjelice', OSTALI, 25]] as const)('%s: svake dvije glavne boje se jasno razlikuju', (_, vrste, najmanje) => {
    for (const a of vrste) for (const b of vrste) {
      if (a < b) expect(razlika(BOJA_PROTIVNIKA[a], BOJA_PROTIVNIKA[b]), `${a} i ${b}`).toBeGreaterThan(najmanje);
    }
  });
});
