import * as THREE from 'three';

/** Svjetlo dana po satu: ključni trenuci između kojih se sve glatko prelijeva. */
export interface Trenutak {
  h: number;
  gore: string;
  sredina: string;
  dolje: string;
  oblaci: string;
  /** Sunce napolju, ambijent odozgo i odozdo, izmaglica. */
  sunce: string;
  jako: number;
  nebo: string;
  tlo: string;
  magla: string;
  prozori: number;
  zvijezde: number;
  disk: number;
  /** Svjetlo u kancelariji: boja, jačina, ugao po visini, jačina neba. */
  unutra: string;
  jacina: number;
  visina: number;
  neba: number;
}

/** Zimski dan, prema njemu se prave i ostali. */
const D: readonly Trenutak[] = [
  { h: 0, gore: '#070d1f', sredina: '#0f1b35', dolje: '#1b2a48', oblaci: '#1a2743', sunce: '#7f9ad0', jako: 0.34, nebo: '#3a4d78', tlo: '#243252', magla: '#16233f', prozori: 0.72, zvijezde: 1, disk: 0.5, unutra: '#9fb6e6', jacina: 0.4, visina: 0.75, neba: 0.3 },
  { h: 5.8, gore: '#0b1430', sredina: '#17264a', dolje: '#2b3a60', oblaci: '#24345a', sunce: '#7f9ad0', jako: 0.3, nebo: '#42568a', tlo: '#2a395e', magla: '#22315a', prozori: 0.85, zvijezde: 0.8, disk: 0.3, unutra: '#9fb6e6', jacina: 0.4, visina: 0.6, neba: 0.32 },
  { h: 7.1, gore: '#3a5488', sredina: '#a58ea8', dolje: '#f0b48c', oblaci: '#d99a94', sunce: '#ffb98c', jako: 0.6, nebo: '#7f93c4', tlo: '#7a7c9c', magla: '#c4a4ac', prozori: 0.75, zvijezde: 0.1, disk: 0.2, unutra: '#ffc79c', jacina: 1.1, visina: 0.34, neba: 0.5 },
  { h: 8.6, gore: '#5f8fc6', sredina: '#b7cfe4', dolje: '#f6e2c8', oblaci: '#f7ecdf', sunce: '#ffe0b4', jako: 1.0, nebo: '#a4bede', tlo: '#93a5bf', magla: '#cfdae6', prozori: 0.18, zvijezde: 0, disk: 0.9, unutra: '#ffe2b6', jacina: 2.1, visina: 0.46, neba: 0.68 },
  { h: 12, gore: '#6da2d6', sredina: '#b4d2ea', dolje: '#e6f0f6', oblaci: '#fbfdff', sunce: '#fff2dc', jako: 1.12, nebo: '#b4cbe4', tlo: '#a4b6cc', magla: '#d6e4ef', prozori: 0, zvijezde: 0, disk: 1, unutra: '#fff0d2', jacina: 2.5, visina: 0.95, neba: 0.75 },
  { h: 14.6, gore: '#6a97c8', sredina: '#bfd0df', dolje: '#f6e0be', oblaci: '#fff4e2', sunce: '#ffe0ae', jako: 1.06, nebo: '#aabfda', tlo: '#a09fb4', magla: '#dcd9d8', prozori: 0.08, zvijezde: 0, disk: 1, unutra: '#ffdca4', jacina: 2.4, visina: 0.62, neba: 0.7 },
  { h: 16.1, gore: '#4f6ba2', sredina: '#cf9a94', dolje: '#ffb469', oblaci: '#ffb48c', sunce: '#ff9c5c', jako: 0.95, nebo: '#8b8fbe', tlo: '#8f7f9e', magla: '#dfa58e', prozori: 0.55, zvijezde: 0, disk: 1.2, unutra: '#ffac64', jacina: 1.9, visina: 0.36, neba: 0.52 },
  { h: 17.2, gore: '#22345f', sredina: '#5a5c8c', dolje: '#c07a78', oblaci: '#7d6a92', sunce: '#a08cc0', jako: 0.42, nebo: '#5b70a8', tlo: '#4a5684', magla: '#6a6a96', prozori: 0.95, zvijezde: 0.25, disk: 0, unutra: '#a9a4dc', jacina: 0.7, visina: 0.5, neba: 0.4 },
  { h: 19, gore: '#0a1228', sredina: '#142242', dolje: '#263656', oblaci: '#1e2c4e', sunce: '#7f9ad0', jako: 0.34, nebo: '#3e5280', tlo: '#283858', magla: '#1b2946', prozori: 1, zvijezde: 0.9, disk: 0.4, unutra: '#9fb6e6', jacina: 0.42, visina: 0.7, neba: 0.3 },
  { h: 22.5, gore: '#070d1f', sredina: '#0f1b35', dolje: '#1c2b4a', oblaci: '#1a2743', sunce: '#7f9ad0', jako: 0.34, nebo: '#3a4d78', tlo: '#243252', magla: '#17243f', prozori: 0.95, zvijezde: 1, disk: 0.5, unutra: '#9fb6e6', jacina: 0.4, visina: 0.75, neba: 0.3 },
  { h: 24, gore: '#070d1f', sredina: '#0f1b35', dolje: '#1b2a48', oblaci: '#1a2743', sunce: '#7f9ad0', jako: 0.34, nebo: '#3a4d78', tlo: '#243252', magla: '#16233f', prozori: 0.72, zvijezde: 1, disk: 0.5, unutra: '#9fb6e6', jacina: 0.4, visina: 0.75, neba: 0.3 },
];

type Boje = Record<(typeof KLJUCEVI)[number], THREE.Color>;
export interface Paleta {
  t: readonly Trenutak[];
  b: readonly Boje[];
  izlaz: number;
  zalaz: number;
}
const KLJUCEVI = ['gore', 'sredina', 'dolje', 'oblaci', 'sunce', 'nebo', 'tlo', 'magla', 'unutra'] as const;
const BROJEVI = ['jako', 'prozori', 'zvijezde', 'disk', 'jacina', 'visina', 'neba'] as const;
const IZLAZ = 7.3, ZALAZ = 16.4;
/** Redni broj trenutka u `D` koji mjesto smije obojiti po svome. */
const DIJELOVI = { zora: 2, jutro: 3, podne: 4, popodne: 5, zalazak: 6, sumrak: 7 } as const;

/** Paleta drugog godišnjeg doba: pomjeri izlazak i zalazak sunca i oboji dan. */
export function paleta(izlaz: number, zalaz: number, dan: Partial<Record<keyof typeof DIJELOVI, Partial<Omit<Trenutak, 'h'>>>> = {}): Paleta {
  const sat = (h: number) => (h <= IZLAZ ? (h / IZLAZ) * izlaz : h <= ZALAZ ? izlaz + ((h - IZLAZ) / (ZALAZ - IZLAZ)) * (zalaz - izlaz) : zalaz + ((h - ZALAZ) / (24 - ZALAZ)) * (24 - zalaz));
  const t = D.map((d) => ({ ...d, h: sat(d.h) }));
  for (const [k, i] of Object.entries(DIJELOVI)) Object.assign(t[i]!, dan[k as keyof typeof DIJELOVI]);
  return { t, izlaz, zalaz, b: t.map((d) => Object.fromEntries(KLJUCEVI.map((k) => [k, new THREE.Color(d[k])])) as Boje) };
}
export const ZIMA = paleta(IZLAZ, ZALAZ);

export class Doba {
  readonly gore = new THREE.Color();
  readonly sredina = new THREE.Color();
  readonly dolje = new THREE.Color();
  readonly oblaci = new THREE.Color();
  readonly sunce = new THREE.Color();
  readonly nebo = new THREE.Color();
  readonly tlo = new THREE.Color();
  readonly magla = new THREE.Color();
  readonly unutra = new THREE.Color();
  jako = 1;
  prozori = 0;
  zvijezde = 0;
  disk = 1;
  jacina = 1;
  visina = 1;
  neba = 1;
  /** −1 (istok, jutro) … 1 (zapad, veče). */
  strana = 0;
  noc = false;

  postavi(sat: number, p: Paleta = ZIMA) {
    const h = ((sat % 24) + 24) % 24;
    const { t, izlaz, zalaz } = p;
    let i = 1;
    while (i < t.length - 1 && h > t[i]!.h) i++;
    const a = t[i - 1]!, b = t[i]!, f = (h - a.h) / (b.h - a.h);
    const A = p.b[i - 1]!, C = p.b[i]!;
    for (const k of KLJUCEVI) this[k].lerpColors(A[k], C[k], f);
    for (const k of BROJEVI) this[k] = a[k] + (b[k] - a[k]) * f;
    this.noc = h < izlaz - 0.9 || h > zalaz + 1;
    // Sunce ide s istoka na zapad, a noću svijetli mjesec; prelaz je postepen, a krug se tada ne vidi.
    const f1 = Math.min(1, Math.max(0, h - izlaz + 1.4)) * Math.min(1, Math.max(0, zalaz + 1.5 - h));
    this.strana = 0.4 * (1 - f1) + Math.max(-1.1, Math.min(1.1, (h - (izlaz + zalaz) / 2) / ((zalaz - izlaz) / 2))) * f1;
    this.disk *= Math.min(1, Math.abs(h - izlaz + 0.9) / 0.6, Math.abs(h - zalaz - 1) / 0.6);
  }

  /** Pomjeri se prema drugom dobu (0–1), npr. iz ljeta u zimu. */
  prema(d: Doba, f: number) {
    for (const k of KLJUCEVI) this[k].lerp(d[k], f);
    for (const k of BROJEVI) this[k] += (d[k] - this[k]) * f;
    this.strana += (d.strana - this.strana) * f;
    if (f > 0.5) this.noc = d.noc;
  }
}
