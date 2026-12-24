import { useEffect, useState, type RefObject } from 'react';
import type { Izazov } from '../lib/dnevni';
import { currentTheme } from '../lib/theme';
import { pustiNebo } from './nebo';
import { mirno } from './pokret';

export interface Slavlje {
  /** Zadnje stanje koje je igrač vidio i novo, ispunjeno. */
  prije: Izazov;
  poslije: Izazov;
  /** XP prije ispunjenja; null = nepoznato. */
  bodoviPrije: number | null;
}

/**
 * Koraci slavlja (docs/plan-pocetna.md §4): traka se napuni → pečat udari, tka se romb, nebo i XP
 * krenu → XP stigne u nivo → gotovo. `null` = nema slavlja, prikazuje se obično stanje.
 */
export type Korak = 'traka' | 'pecat' | 'nivo' | 'gotovo' | null;

const PECAT_MS = 470;
const UDARAC_MS = PECAT_MS + 240;
const LET_MS = 620;
const NIVO_MS = 1900;

/** Vodi slavlje kroz korake. Prekid (odlazak s ekrana) odmah skloni sve što leti. */
export function useSlavlje(slavlje: Slavlje | null, ekran: RefObject<HTMLElement | null>): Korak {
  const [stanje, setStanje] = useState<{ za: Slavlje; korak: Korak } | null>(null);

  useEffect(() => {
    if (!slavlje || bezSlavlja()) return;
    const tajmeri: ReturnType<typeof setTimeout>[] = [];
    const poslije = (ms: number, f: () => void) => void tajmeri.push(setTimeout(f, ms));
    const korak = (k: Korak) => setStanje({ za: slavlje, korak: k });
    let ugasiNebo = () => {};
    let ugasiLet = () => {};
    const stigao = () => {
      korak('nivo');
      poslije(NIVO_MS, () => korak('gotovo'));
    };
    poslije(PECAT_MS, () => korak('pecat'));
    poslije(UDARAC_MS, () => {
      const scena = document.querySelector<HTMLElement>('.scena');
      if (scena) ugasiNebo = pustiNebo(scena, currentTheme() === 'dark');
      ugasiLet = pustiXp(ekran.current, slavlje.poslije.xp, stigao);
    });
    return () => {
      tajmeri.forEach(clearTimeout);
      ugasiNebo();
      ugasiLet();
    };
  }, [slavlje, ekran]);

  if (!slavlje) return null;
  if (stanje?.za === slavlje) return stanje.korak;
  return bezSlavlja() ? null : 'traka';
}

const bezSlavlja = () => mirno() || document.hidden;

/** „+10 XP“ u luku odleti s kartice do trake nivoa; `stigao` se zove jednom, i kad nema gdje. */
function pustiXp(ekran: HTMLElement | null, xp: number, stigao: () => void): () => void {
  const od = ekran?.querySelector('.iz-xp')?.getBoundingClientRect();
  const traka = ekran?.querySelector('.nivo-traka')?.getBoundingClientRect();
  if (!od || !traka) {
    stigao();
    return () => {};
  }
  const el = document.createElement('span');
  el.className = 'xp-leti';
  el.setAttribute('aria-hidden', 'true');
  el.textContent = `+${xp} XP`;
  document.body.append(el);
  const [x0, y0] = [od.left, od.top];
  const [x1, y1] = [traka.left + traka.width * 0.6 - od.width / 2, traka.top - 9];
  const luk = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const u = 1 - t;
    const x = u * u * x0 + 2 * u * t * (x0 + 120) + t * t * x1;
    const y = u * u * y0 + 2 * u * t * (y0 - 70) + t * t * y1;
    const s = 1 + 0.45 * Math.sin(Math.PI * t) - 0.35 * t * t;
    return { transform: `translate(${x}px,${y}px) scale(${s})`, opacity: t > 0.95 ? 0 : 1 };
  });
  const a = el.animate(luk, { duration: LET_MS, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'both' });
  a.onfinish = () => {
    el.remove();
    stigao();
  };
  return () => {
    a.onfinish = null;
    a.cancel();
    el.remove();
  };
}
