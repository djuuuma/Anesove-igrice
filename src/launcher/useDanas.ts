import { useEffect, useState } from 'react';
import { danas, doNovogIzazova } from '../lib/dnevni';

/** Današnji dan izazova; sam se promijeni u ponoć (i kad se telefon probudi). */
export function useDanas(): string {
  const [dan, setDan] = useState(() => danas());
  useEffect(() => {
    const osvjezi = () => setDan(danas());
    const t = setTimeout(osvjezi, doNovogIzazova() + 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') osvjezi();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [dan]);
  return dan;
}
