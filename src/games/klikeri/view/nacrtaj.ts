/** Tlo po ekranima: podloga dvorišta i ono što je na njoj nacrtano kredom. */
import type { Nivo } from '../logic/izazov';
import { CRTA_DO, CRTA_OD, CRTA_Y, KRUG } from '../logic/partija';
import type { Mjere } from './Platno';
import { BIJELA, kreda, krugKredom, podloga, strelica, travnjak, zid, ZUTA } from './tlo';

type G = CanvasRenderingContext2D;

/** Podloga ide preko cijelog ekrana, u jedinicama terena da zrno bude isto na svakom telefonu. */
function ispod(g: G, m: Mjere, dvoriste: Nivo['dvoriste']) {
  g.save();
  g.scale(m.k, m.k);
  podloga(g, dvoriste, m.w / m.k, m.h / m.k);
  g.restore();
  g.translate(m.ox, m.oy);
  g.scale(m.k, m.k);
}

const crtaGadjanja = (s: G) => { s.beginPath(); s.moveTo(CRTA_OD - 14, CRTA_Y + 2); s.quadraticCurveTo(KRUG.x, CRTA_Y - 3, CRTA_DO + 14, CRTA_Y + 1); s.stroke(); };

/** Dječije sunce u uglu, ako ima mjesta. */
function sunce(s: G, x: number, y: number) {
  krugKredom(s, x, y, 25);
  s.beginPath();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; s.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); s.lineTo(x + Math.cos(a) * 47, y + Math.sin(a) * 47); }
  s.stroke();
}

export function tloKruga(g: G, m: Mjere): void {
  ispod(g, m, 'skola');
  kreda(g, (s) => krugKredom(s, KRUG.x, KRUG.y, KRUG.r), BIJELA);
  kreda(g, (s) => { crtaGadjanja(s); if (m.h - m.oy > 610 * m.k) sunce(s, 6, 594); }, ZUTA, 3.6);
}

export function tloIzazova(g: G, m: Mjere, n: Nivo): void {
  ispod(g, m, n.dvoriste);
  if (n.trava) travnjak(g, n.trava);
  kreda(g, (s) => krugKredom(s, ...n.krug), BIJELA);
  kreda(g, (s) => {
    // križić gdje kliker stoji
    s.beginPath(); s.arc(n.moj[0], n.moj[1], 27, 0.5, 5.9); s.stroke();
    if (n.nagib) for (const [x, y] of [[46, 392], [195, 376], [344, 392]] as const) strelica(s, x, y, n.nagib[0], n.nagib[1], 46);
  }, ZUTA, 3.4);
  for (const z of n.zidovi ?? []) zid(g, z);
}

/** Meni i kesa: krugovi u pikselima ekrana. */
export function tloPrazno(g: G, m: Mjere, krugovi: readonly (readonly [number, number, number])[], tanki: readonly (readonly [number, number, number])[] = []): void {
  g.save();
  ispod(g, m, 'skola');
  g.restore();
  kreda(g, (s) => { for (const k of krugovi) krugKredom(s, ...k); }, BIJELA, 4.2 * m.k);
  if (tanki.length) kreda(g, (s) => { for (const k of tanki) krugKredom(s, ...k); }, 'rgba(244,241,232,.62)', 2.2);
}
