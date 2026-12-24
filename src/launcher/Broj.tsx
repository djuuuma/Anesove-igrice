import { useEffect, useRef, useState } from 'react';
import { broj } from '../lib/dnevni';
import { mirno } from './pokret';

/**
 * Broj („12.480“) koji, kad poraste, jednom otkuca do nove vrijednosti. `od` = od čega kreće kad se
 * tek pojavi (inače odmah stoji cijeli).
 */
export function Broj({ vrijednost, od, ms = 600 }: { vrijednost: number; od?: number; ms?: number }) {
  const [prikaz, setPrikaz] = useState(od ?? vrijednost);
  /** Ono što je sad na ekranu: prekinuto brojanje nastavlja odatle. */
  const sad = useRef(prikaz);

  useEffect(() => {
    const pokazi = (n: number) => {
      sad.current = n;
      setPrikaz(n);
    };
    const pocetak = sad.current;
    if (vrijednost <= pocetak || mirno()) return pokazi(vrijednost);
    const t0 = performance.now();
    let r = requestAnimationFrame(function kadar(t) {
      const u = Math.min(Math.max((t - t0) / ms, 0), 1);
      pokazi(Math.round(pocetak + (vrijednost - pocetak) * (1 - (1 - u) ** 3)));
      if (u < 1) r = requestAnimationFrame(kadar);
    });
    return () => cancelAnimationFrame(r);
  }, [vrijednost, ms]);

  return <>{broj(prikaz)}</>;
}
