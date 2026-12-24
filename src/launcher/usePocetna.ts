import { useEffect, useState } from 'react';
import { games } from '../games/registry';
import type { Izazov } from '../lib/dnevni';
import { fetchIzazov, zapamcenIzazov, zapamtiIzazov } from '../lib/dnevniApi';
import { dostignucaUkljucena } from '../lib/dostignuca';
import { fetchAvatari } from '../lib/dostignucaApi';
import { PRAZAN_ZAPIS, spojiZapis, zapamcenaPocetna, zapamtiPocetnu, type ZapisPocetne } from '../lib/pocetna';
import { fetchPersonalBests } from '../lib/scores';
import { rankValueLoader } from './cardValue';
import type { Slavlje } from './useSlavlje';
import { krajUlaza } from './ulaz';

export interface Pocetna {
  zapis: ZapisPocetne;
  /** undefined = učitava se, null = danas nema cilja (ili je gost). */
  izazov: Izazov | null | undefined;
  /** Izazov se nije učitao, a nema ga ni na telefonu. */
  greska: boolean;
  /** Izazov je ispunjen od zadnjeg otvaranja početnog ekrana: slavi se jednom. */
  slavlje: Slavlje | null;
}

/** Zahtjev čiji se rezultat pokaže tek kad se slika ulaza skloni, da se promjena vidi. */
const poslijeUlaza = <T>(p: Promise<T>): Promise<T> => p.then(async (v) => (await krajUlaza(), v));

/**
 * Podaci početnog ekrana: odmah ono što se pamti na telefonu, pa svježe iz baze. `uid` null = gost.
 * Bez interneta ostaje zadnje poznato stanje.
 */
export function usePocetna(uid: string | null, dan: string): Pocetna {
  const [zapis, setZapis] = useState<ZapisPocetne>(() => (uid ? zapamcenaPocetna(uid) : PRAZAN_ZAPIS));
  const [izazov, setIzazov] = useState<Izazov | null | undefined>(() => (uid ? (zapamcenIzazov(uid, dan) ?? undefined) : null));
  const [greska, setGreska] = useState(false);
  const [slavlje, setSlavlje] = useState<Slavlje | null>(null);

  // Rekordi i vrijednosti rang-lista
  useEffect(() => {
    if (!uid) return;
    let active = true;
    const primi = (dio: Partial<ZapisPocetne>) => {
      // Pamti se samo ono što je i prikazano: tako porast rekorda igrač uvijek vidi.
      if (!active) return;
      zapamtiPocetnu(uid, dio);
      setZapis((z) => spojiZapis(z, dio));
    };
    poslijeUlaza(fetchPersonalBests(uid)).then(
      (rekordi) => primi({ rekordi }),
      (err: unknown) => console.warn('Rekordi nisu učitani:', err),
    );
    for (const g of games) {
      const load = rankValueLoader(g);
      if (!load) continue;
      poslijeUlaza(load()).then(
        (v) => primi({ rang: { [g.slug]: v } }),
        (err: unknown) => console.warn(`Rang-lista (${g.slug}) nije učitana:`, err),
      );
    }
    return () => {
      active = false;
    };
  }, [uid]);

  // Nivo i dnevni izazov
  useEffect(() => {
    if (!uid) return;
    let active = true;
    const zapamcen = zapamcenIzazov(uid, dan);
    setIzazov(zapamcen ?? undefined);
    setGreska(false);
    setSlavlje(null);

    const zaMene = dostignucaUkljucena() ? fetchAvatari([uid]).then((a) => a[uid] ?? null) : Promise.resolve(null);
    const primiJa = (ja: ZapisPocetne['ja']) => {
      if (!ja || !active) return;
      zapamtiPocetnu(uid, { ja });
      setZapis((z) => spojiZapis(z, { ja }));
    };
    const primiIzazov = (i: Izazov | null) => {
      if (!active) return;
      if (i) zapamtiIzazov(uid, i);
      setIzazov(i);
    };
    const nijeIzazov = (err: unknown) => {
      console.warn('Dnevni izazov nije učitan:', err);
      if (active) setGreska(true);
    };
    const nijeNivo = (err: unknown) => console.warn('Nivo nije učitan:', err);

    if (zapamcen && !zapamcen.ispunjen) {
      // Možda je baš ispunjen: XP se tada ne smije promijeniti prije slavlja, pa se čeka oboje.
      poslijeUlaza(Promise.allSettled([zaMene, fetchIzazov()])).then(([ja, iz]) => {
        const novi = iz.status === 'fulfilled' ? iz.value : null;
        if (active && novi?.ispunjen && novi.dan === zapamcen.dan) {
          setSlavlje({ prije: zapamcen, poslije: novi, bodoviPrije: zapamcenaPocetna(uid).ja?.bodovi ?? null });
        }
        if (iz.status === 'fulfilled') primiIzazov(novi);
        else nijeIzazov(iz.reason);
        if (ja.status === 'fulfilled') primiJa(ja.value);
        else nijeNivo(ja.reason);
      });
    } else {
      poslijeUlaza(zaMene).then(primiJa, nijeNivo);
      poslijeUlaza(fetchIzazov()).then(primiIzazov, nijeIzazov);
    }
    return () => {
      active = false;
    };
  }, [uid, dan]);

  return { zapis, izazov, greska, slavlje };
}
