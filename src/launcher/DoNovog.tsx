import { useEffect, useState } from 'react';
import { doNovogIzazova, tekstDoNovog } from '../lib/dnevni';

const TIK_MS = 30_000;

/** „Novi izazov za 9 h 12 min“, osvježava se svakih pola minute. */
export function DoNovog() {
  const [, setTik] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTik((n) => n + 1), TIK_MS);
    return () => clearInterval(t);
  }, []);
  return <>{tekstDoNovog(doNovogIzazova())}</>;
}
