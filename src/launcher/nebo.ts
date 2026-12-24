/**
 * Nebo iznad čaršije kad se dnevni izazov ispuni: noću vatromet iza krovova, ujutro jato golubova.
 * Jedno platno između zadnjeg i prednjeg sloja scene; briše se čim završi.
 */

const VISINA = 176; // do krovova (tlo scene)
const SIRINA_SCENE = 1600;
const KRUG = Math.PI * 2;

/** Crta kadar u sekundi `t` (dt od prošlog); false = sve je ugašeno. */
type Crtac = (t: number, dt: number) => boolean;

/** Pusti slavlje na nebu; vraća funkciju koja ga odmah prekida. */
export function pustiNebo(scena: HTMLElement, noc: boolean): () => void {
  const sirina = Math.min(scena.clientWidth, SIRINA_SCENE);
  const unutra = scena.querySelector('.scena-in');
  const cv = document.createElement('canvas');
  const x = cv.getContext('2d');
  if (!unutra || !x || sirina === 0) return () => {};
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.className = 'nebo';
  cv.width = sirina * dpr;
  cv.height = VISINA * dpr;
  cv.style.cssText = `width:${sirina}px;left:${(SIRINA_SCENE - sirina) / 2}px`;
  unutra.insertBefore(cv, unutra.querySelector('.kabine'));
  x.scale(dpr, dpr);

  const crtaj = noc ? vatromet(x, sirina) : jato(x, sirina);
  const t0 = performance.now();
  let prije = t0;
  let r = requestAnimationFrame(function kadar(t) {
    const dt = Math.min(Math.max((t - prije) / 1000, 0), 0.05);
    prije = t;
    if (noc) {
      // Tragovi: prošli kadar polako blijedi.
      x.globalCompositeOperation = 'destination-out';
      x.globalAlpha = 1 - Math.exp(-6.5 * dt);
      x.fillRect(0, 0, sirina, VISINA);
      x.globalAlpha = 1;
    } else {
      x.clearRect(0, 0, sirina, VISINA);
    }
    if (crtaj((t - t0) / 1000, dt)) r = requestAnimationFrame(kadar);
    else cv.animate([{ opacity: 1 }, { opacity: 0 }], 350).onfinish = () => cv.remove();
  });
  return () => {
    cancelAnimationFrame(r);
    cv.remove();
  };
}

const BOJE = [
  ['#ffc94d', '#fff3c9'],
  ['#ff5a45', '#ffd0a8'],
  ['#4fdcc0', '#e6fff8'],
  ['#ff9a3d', '#fff0cf'],
  ['#ff6fa3', '#ffe4ee'],
] as const;

/** Kad (s), gdje (−1…1 oko sredine), visina, boja, jačina. Zadnja je najveća. */
const RAKETE = [
  [0, 0.34, 84, 1, 1.15],
  [0.2, -0.5, 98, 0, 1],
  [0.44, 0.82, 92, 2, 0.9],
  [0.7, -0.08, 66, 3, 1.35],
  [0.98, 0.56, 100, 4, 1],
  [1.14, -0.84, 86, 2, 0.9],
  [1.36, 0.2, 74, 0, 1.45],
] as const;
const PENJANJE = 0.32;
const ISKRI = 84;
const VANJSKIH = 56;

interface Iskra {
  x: number;
  y: number;
  vx: number;
  vy: number;
  zivot: number;
  boja: string;
}

function vatromet(x: CanvasRenderingContext2D, sirina: number): Crtac {
  const polu = Math.min(sirina / 2 - 30, 330);
  const rakete = RAKETE.map(([t, mx, y, b, v]) => ({ t, x: sirina / 2 + mx * polu, y, boje: BOJE[b], v, iskre: null as Iskra[] | null }));
  x.lineCap = 'round';

  return (t, dt) => {
    let zivo = false;
    x.globalCompositeOperation = 'lighter';
    for (const r of rakete) {
      const u = t - r.t;
      if (u < 0) {
        zivo = true;
        continue;
      }
      if (u < PENJANJE) {
        zivo = true;
        const e = 1 - (1 - u / PENJANJE) ** 2;
        x.fillStyle = r.boje[1];
        x.beginPath();
        x.arc(r.x + Math.sin(u * 40) * 0.6, 172 + (r.y - 172) * e, 1.5, 0, KRUG);
        x.fill();
        continue;
      }
      if (!r.iskre) {
        r.iskre = Array.from({ length: ISKRI }, (_, i) => {
          const a = (i / ISKRI) * KRUG * 3 + Math.random() * 0.1;
          const v = (i < VANJSKIH ? 165 + Math.random() * 45 : 70 + Math.random() * 45) * r.v;
          return {
            x: r.x,
            y: r.y,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v * 0.9,
            zivot: 0.9 + Math.random() * 0.6,
            boja: r.boje[i < VANJSKIH ? 0 : 1],
          };
        });
        // Bljesak u trenutku pucanja
        const R = 80 * r.v;
        const g = x.createRadialGradient(r.x, r.y, 0, r.x, r.y, R);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.14, r.boje[0]);
        g.addColorStop(1, 'transparent');
        x.globalAlpha = 0.75;
        x.fillStyle = g;
        x.fillRect(r.x - R, r.y - R, 2 * R, 2 * R);
        x.globalAlpha = 1;
      }
      const otpor = Math.exp(-3.4 * dt);
      for (const c of r.iskre) {
        const o = 1 - (u - PENJANJE) / c.zivot;
        if (o <= 0) continue;
        zivo = true;
        const { x: px, y: py } = c;
        c.vx *= otpor;
        c.vy = c.vy * otpor + 52 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        x.globalAlpha = o < 0.4 ? (o / 0.4) * (Math.random() * 0.7 + 0.3) : 1;
        x.strokeStyle = c.boja;
        x.lineWidth = 1 + o * 1.2;
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(c.x, c.y);
        x.stroke();
      }
      x.globalAlpha = 1;
    }
    return zivo;
  };
}

function jato(x: CanvasRenderingContext2D, sirina: number): Crtac {
  const sredina = sirina / 2;
  const polu = Math.min(sirina / 2 - 30, 330);
  // Polijeću kod Sebilja, u tri talasa, i razlete se preko neba.
  const golubovi = Array.from({ length: 26 }, (_, i) => ({
    t: (i % 9) * 0.05 + Math.floor(i / 9) * 0.16 + Math.random() * 0.08,
    x: sredina + 94 + (Math.random() - 0.5) * 70,
    y: 168,
    kx: sredina + (Math.random() * 1.9 - 1.15) * polu,
    ky: 18 + Math.random() * 74,
    faza: Math.random() * 6,
    v: 0.8 + Math.random() * 0.55,
    traje: 1.7 + Math.random() * 0.7,
  }));

  return (t) => {
    let zivo = false;
    for (const g of golubovi) {
      const u = (t - g.t) / g.traje;
      if (u < 1) zivo = true;
      if (u < 0 || u >= 1) continue;
      const e = u * (2 - u) * 0.8 + u * u * 0.2;
      const X = g.x + (g.kx - g.x) * e + Math.sin(u * 5 + g.faza) * 9;
      const Y = g.y + (g.ky - g.y) * Math.sin(Math.min(e, 1) * 1.57);
      const krilo = Math.sin(t * 24 * g.v + g.faza) * 5;
      const s = g.v * (1 - u * 0.25);
      x.globalAlpha = Math.min(1, u * 9, (1 - u) * 5);
      x.fillStyle = '#4d5b68';
      x.beginPath();
      x.moveTo(X, Y + 1.8 * s);
      x.quadraticCurveTo(X - 4 * s, Y - krilo * s, X - 9 * s, Y - krilo * 0.8 * s);
      x.quadraticCurveTo(X - 4 * s, Y - (krilo - 3) * s * 0.5, X, Y - 0.8 * s);
      x.quadraticCurveTo(X + 4 * s, Y - (krilo - 3) * s * 0.5, X + 9 * s, Y - krilo * 0.8 * s);
      x.quadraticCurveTo(X + 4 * s, Y - krilo * s, X, Y + 1.8 * s);
      x.fill();
      x.fillStyle = '#e9eef2';
      x.beginPath();
      x.ellipse(X, Y, 2.6 * s, 1.5 * s, 0, 0, KRUG);
      x.fill();
    }
    return zivo;
  };
}
