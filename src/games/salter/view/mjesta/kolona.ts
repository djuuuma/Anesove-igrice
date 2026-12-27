import * as THREE from 'three';
import { Gradja } from './gradja';

const CRNA = '#14161a';
const LAK = '#3a414b';
const STAKLO = '#39444f';
const HROM = '#b9c0c6';
const GUMA = '#0b0b0c';

interface Auto {
  duz: number;
  vis: number;
  /** Koliko je krov uvučen sprijeda i straga. */
  nos: number;
  rep: number;
  plavo?: boolean;
  zastavice?: boolean;
}

/** Crni automobil gledan sa strane; ide prema +x, ishodište je tlo ispod sredine. */
function auto(g: Gradja, x: number, a: Auto, snijeg: boolean) {
  const { duz: l, vis: h } = a;
  const m = new THREE.Matrix4().makeTranslation(x, 0, 0);
  const s = 0.78;
  const prag = 0.24, pojas = h * 0.56;
  const X0 = -l / 2, X1 = l / 2;
  // Bok: donji dio, pa kabina sa staklima.
  g.kutija(0, prag, 0, l, pojas - prag, s * 2, CRNA, m, { vrh: LAK, bez: 'z' });
  g.kutija(0, prag + 0.16, s, l * 0.985, 0.05, 0.03, HROM, m, { bez: 'dz' });
  g.kutija(0, pojas - 0.07, s, l * 0.97, 0.06, 0.02, LAK, m, { bez: 'z' });
  const k0 = X0 + a.rep, k1 = X1 - a.nos, u = 0.34, d = 0.12;
  g.lice([[k0, pojas, s], [k1, pojas, s], [k1 - u * 1.5, h, s - d], [k0 + u * 0.7, h, s - d]], CRNA, m);
  g.lice([[k1, pojas, s], [k1, pojas, -s], [k1 - u * 1.5, h, -s + d], [k1 - u * 1.5, h, s - d]], STAKLO, m);
  g.lice([[k0, pojas, -s], [k0, pojas, s], [k0 + u * 0.7, h, s - d], [k0 + u * 0.7, h, -s + d]], STAKLO, m);
  g.lice([[k0 + u * 0.7, h, s - d], [k1 - u * 1.5, h, s - d], [k1 - u * 1.5, h, -s + d], [k0 + u * 0.7, h, -s + d]], LAK, m);
  // Zatamnjena stakla sa stupićem između vrata.
  const sred = (k0 + k1) / 2;
  const stak = (a0: number, a1: number, b0: number, b1: number) => {
    const y0 = pojas + 0.03, y1 = h - 0.07, z = (y: number) => s + 0.012 - d * ((y - pojas) / (h - pojas));
    g.lice([[a0, y0, z(y0)], [a1, y0, z(y0)], [b1, y1, z(y1)], [b0, y1, z(y1)]], [STAKLO, STAKLO, '#7d8e9c', '#7d8e9c'], m);
  };
  stak(k0 + 0.1, sred - 0.04, k0 + 0.1 + u * 0.62, sred - 0.04);
  stak(sred + 0.04, k1 - 0.12, sred + 0.04, k1 - 0.1 - u * 1.4);
  // Kvake i linije vrata.
  for (const q of [sred, k0 + 0.02]) g.kutija(q, prag + 0.05, s + 0.004, 0.018, pojas - prag - 0.05, 0.01, '#050506', m, { bez: 'zdg' });
  for (const q of [sred - 0.3, k1 - 0.55]) g.kutija(q, pojas - 0.15, s + 0.01, 0.18, 0.03, 0.02, HROM, m, { bez: 'zd' });
  // Točkovi.
  for (const q of [X0 + l * 0.19, X1 - l * 0.2]) {
    const t = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + q, 0.3, s - 0.12);
    g.obrtno(0, 0, 0, [[0.36, 0, '#050506'], [0.36, 0.13, '#050506']], 12, t, true);
    g.obrtno(0, 0.0, 0, [[0.3, 0, GUMA], [0.3, 0.17, GUMA], [0.2, 0.18, HROM], [0.17, 0.15, '#5a6066'], [0, 0.19, HROM]], 12, t, true);
  }
  // Farovi uvijek gore, stopke su crvene.
  g.sjaj = 3;
  g.kutija(X1 - 0.02, pojas - 0.22, s - 0.18, 0.1, 0.15, 0.4, '#fff3d0', m, { bez: '' });
  g.kutija(X0 + 0.02, pojas - 0.22, s - 0.14, 0.1, 0.13, 0.34, '#b3160f', m, { bez: '' });
  g.sjaj = 0;
  if (a.plavo) {
    g.sjaj = 2;
    g.kutija(sred - 0.1, h, 0.25, 0.42, 0.12, 0.2, '#2f6cff', m, { bez: 'd' });
    g.kutija(X1 - 0.05, pojas - 0.34, s - 0.3, 0.08, 0.06, 0.2, '#2f6cff', m, { bez: '' });
    g.sjaj = 0;
  }
  if (a.zastavice) {
    g.kutija(X1 - 0.35, pojas, s - 0.12, 0.02, 0.4, 0.02, HROM, m);
    g.lice([[X1 - 0.37, pojas + 0.38, s - 0.12], [X1 - 0.68, pojas + 0.34, s - 0.08], [X1 - 0.66, pojas + 0.17, s - 0.08], [X1 - 0.37, pojas + 0.2, s - 0.12]].reverse() as [number, number, number][], '#29417c', m);
    g.lice([[X1 - 0.4, pojas + 0.375, s - 0.1], [X1 - 0.66, pojas + 0.34, s - 0.06], [X1 - 0.4, pojas + 0.21, s - 0.1]].reverse() as [number, number, number][], '#e3b52c', m);
  }
  // Snijeg prsne iza točkova.
  if (snijeg) for (const q of [X0 + l * 0.19, X1 - l * 0.2]) g.obrtno(x + q - 0.5, -0.03, s + 0.05, [[0.3, 0, '#f4f8fb'], [0.16, 0.13, '#ffffff'], [0, 0.18, '#ffffff']], 6);
}

/** Kolona crnih automobila ispod prozora: jedna mreža koja prolazi i vraća se dok događaj traje. */
export function napraviKolonu(materijal: THREE.Material, sredina: number, tlo: number, z: number, snijeg: boolean) {
  const g = new Gradja();
  auto(g, 7.4, { duz: 4.3, vis: 1.62, nos: 0.95, rep: 0.12, plavo: true }, snijeg);
  auto(g, 1.9, { duz: 4.7, vis: 1.34, nos: 1.15, rep: 0.72, zastavice: true }, snijeg);
  auto(g, -3.6, { duz: 4.7, vis: 1.34, nos: 1.15, rep: 0.72 }, snijeg);
  auto(g, -9.0, { duz: 4.3, vis: 1.62, nos: 0.95, rep: 0.12, plavo: true }, snijeg);
  const mreza = new THREE.Mesh(g.zavrsi(), materijal);
  mreza.visible = false;
  mreza.scale.setScalar(1.12);
  mreza.raycast = () => {};
  const RUB = 18.5;
  let zeli = false;
  let x = -RUB;
  let t = 0;
  return {
    mreza,
    get ide() {
      return mreza.visible;
    },
    pusti(da: boolean) {
      zeli = da;
      if (da && !mreza.visible) {
        x = -RUB;
        mreza.visible = true;
      }
    },
    zivi(dt: number) {
      if (!mreza.visible) return;
      t += dt;
      x += dt * (zeli ? 5.2 : 13);
      if (x > RUB) {
        if (!zeli) mreza.visible = false;
        x = -RUB;
      }
      mreza.position.set(sredina + x, tlo + 0.035 * Math.abs(Math.sin(t * 7)), z);
    },
  };
}
