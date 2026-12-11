import type { Mapa, Tacka } from './types';

/** Poluprečnik tornja na tlu (m); s njim skripta za mape broji mjesta za tornjeve. */
export const TORANJ_R = 6;

/** Dužina linije (m). */
export function duzina(tacke: Tacka[]): number {
  let s = 0;
  for (let i = 1; i < tacke.length; i++) s += Math.hypot(tacke[i][0] - tacke[i - 1][0], tacke[i][1] - tacke[i - 1][1]);
  return s;
}

function dioDuz(x: number, z: number, a: Tacka, b: Tacka): number {
  const vx = b[0] - a[0], vz = b[1] - a[1];
  const l2 = vx * vx + vz * vz || 1;
  const u = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
  return Math.hypot(x - (a[0] + u * vx), z - (a[1] + u * vz));
}

/** Udaljenost tačke od sredine najbližeg puta (m). */
export function doPuta(m: Mapa, x: number, z: number): number {
  let d = Infinity;
  for (const p of m.putevi) for (let i = 1; i < p.tacke.length; i++) d = Math.min(d, dioDuz(x, z, p.tacke[i - 1], p.tacke[i]));
  return d;
}

/** Je li tačka na vidljivom dijelu mape. */
export function naEkranu(m: Mapa, x: number, z: number): boolean {
  const v = m.vidljivo;
  return x >= v.minx && x <= v.maxx && z >= v.minz && z <= v.maxz;
}

/** Je li ćelija mreže slobodnog tla slobodna (van mreže nije). */
export function slobodnaCelija(m: Mapa, i: number, j: number): boolean {
  const s = m.slobodno;
  return j >= 0 && j < s.visina && i >= 0 && i < s.sirina && s.redovi[j][i] === '.';
}

/**
 * Smije li toranj poluprečnika r stajati sa središtem u (x, z): središte je na ekranu i svaka
 * ćelija mreže čije je središte u krugu je slobodna (nije put, rijeka, zgrada ni drvo).
 */
export function mozeToranj(m: Mapa, x: number, z: number, r = TORANJ_R): boolean {
  if (!naEkranu(m, x, z)) return false;
  const s = m.slobodno;
  const i0 = Math.floor((x - r - s.x0) / s.korak), i1 = Math.floor((x + r - s.x0) / s.korak);
  const j0 = Math.floor((z - r - s.z0) / s.korak), j1 = Math.floor((z + r - s.z0) / s.korak);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const cx = s.x0 + (i + 0.5) * s.korak, cz = s.z0 + (j + 0.5) * s.korak;
      if (Math.hypot(cx - x, cz - z) <= r && !slobodnaCelija(m, i, j)) return false;
    }
  }
  return true;
}
