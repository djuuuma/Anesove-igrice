/**
 * Jedna zajednička slika (atlas) za sve sitne teksture na likovima i tornjevima: natpisi, amblemi,
 * drvo, ćilim, pita, crijep golubarnika… Zato svi modeli mogu dijeliti jedan materijal i crtati se
 * zajedno. Slike se dodaju same, kad ih `spoji` prvi put sretne.
 */
import * as THREE from 'three';

/** Za sve slike svih tornjeva, nadogradnji i protivnika treba oko 1170 redova; ostalo je rezerva za nove četvrti. */
const SIRINA = 1024, VISINA = 1280;
/** Prazan rub oko svake slike (rubni pikseli se razvuku preko njega, da se susjedi ne miješaju). */
const RUB = 5;

/** Gdje je slika u atlasu: početak i veličina u koordinatama teksture (v raste prema gore). */
export interface Mjesto { u: number; v: number; w: number; h: number }

let platno: HTMLCanvasElement | null = null;
let slika: THREE.CanvasTexture | null = null;
const mjesta = new Map<unknown, Mjesto>();
const police: { y: number; h: number; x: number }[] = [];
let dno = 0;

export function atlas(): THREE.CanvasTexture {
  if (slika) return slika;
  platno = document.createElement('canvas');
  platno.width = SIRINA; platno.height = VISINA;
  slika = new THREE.CanvasTexture(platno);
  slika.colorSpace = THREE.SRGBColorSpace;
  slika.anisotropy = 4;
  slika.premultiplyAlpha = true;
  // bijela tačka za sve što nema sliku
  const g = platno.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 16, 16);
  police.push({ y: 0, h: 16, x: 16 });
  dno = 16;
  return slika;
}

/** Sredina bijelog polja. */
export const BIJELO: [number, number] = [8 / SIRINA, 1 - 8 / VISINA];

/** Mjesto slike u atlasu; prvi put se tamo i nacrta. Kopije teksture (clone) dijele isto mjesto. */
export function uAtlasu(t: THREE.Texture): Mjesto {
  const img = t.image as HTMLCanvasElement;
  const ima = mjesta.get(img);
  if (ima) return ima;
  const a = atlas(), g = platno!.getContext('2d')!;
  const w = img.width, h = img.height, W = w + RUB * 2, H = h + RUB * 2;
  // najniža polica u koju staje, a nije mnogo viša od slike
  let p = police.filter((q) => q.h >= H && q.h <= H * 1.45 && q.x + W <= SIRINA).sort((x, y) => x.h - y.h)[0];
  if (!p && dno + H <= VISINA) { p = { y: dno, h: H, x: 0 }; police.push(p); dno += H; }
  if (!p) p = police.filter((q) => q.h >= H && q.x + W <= SIRINA).sort((x, y) => x.h - y.h)[0];
  if (!p) {
    console.error('Čuvari čaršije: atlas tekstura je pun', w, h);
    const nista = { u: BIJELO[0], v: BIJELO[1], w: 0, h: 0 };
    mjesta.set(img, nista);
    return nista;
  }
  const x = p.x + RUB, y = p.y + RUB;
  p.x += W;
  g.drawImage(img, 0, 0, w, 1, x, y - RUB, w, RUB);
  g.drawImage(img, 0, h - 1, w, 1, x, y + h, w, RUB);
  g.drawImage(img, 0, 0, 1, h, x - RUB, y, RUB, h);
  g.drawImage(img, w - 1, 0, 1, h, x + w, y, RUB, h);
  g.drawImage(img, x, y);
  a.needsUpdate = true;
  const m: Mjesto = { u: (x + 0.5) / SIRINA, v: 1 - (y + h - 0.5) / VISINA, w: (w - 1) / SIRINA, h: (h - 1) / VISINA };
  mjesta.set(img, m);
  return m;
}

/** Popunjenost za provjeru (0–1). */
export const popunjenost = () => dno / VISINA;
