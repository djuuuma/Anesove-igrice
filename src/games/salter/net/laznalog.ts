/**
 * Lažni nalog, samo za razvoj: `/salter?laznalog`. Ista pravila kao `salter_sacuvaj` u bazi, a stanje je u
 * `localStorage` (`igrice.salter.laznalog.<igrač>`). `?laznalog=spor` kasni 5 s, `?laznalog=nema` je prekid veze; može
 * se mijenjati i usred igre (`history.replaceState`).
 */
import type { NaNalogu, Nalog } from './nalog';

const cekaj = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export function lazniNalog(igrac: string | null): Nalog {
  const kljuc = `igrice.salter.laznalog.${igrac ?? 'gost'}`;
  const veza = async () => {
    const kako = new URLSearchParams(location.search).get('laznalog');
    await cekaj(kako === 'spor' ? 5000 : 250);
    if (kako === 'nema') throw new Error('lažni nalog: nema veze');
    return JSON.parse(localStorage.getItem(kljuc) ?? 'null') as NaNalogu | null;
  };
  return {
    async procitaj() {
      const k = await veza();
      console.info('Lažni nalog, čitanje:', k?.izdanje ?? 'nema');
      return k;
    },
    async posalji(osnova, uredjaj, zapis) {
      const k = await veza();
      const verzija = Number((zapis as { v?: unknown }).v);
      const primljen = !k || (verzija >= k.verzija && (osnova === k.izdanje || uredjaj === k.uredjaj));
      console.info('Lažni nalog, slanje:', { osnova, naNalogu: k?.izdanje ?? 'nema', primljen });
      if (!primljen) return { sacuvano: false, ...k, uredjaj: '' };
      const novi: NaNalogu = { izdanje: (k?.izdanje ?? 0) + 1, verzija, uredjaj, zapis, kad: Date.now() };
      localStorage.setItem(kljuc, JSON.stringify(novi));
      return { sacuvano: true, izdanje: novi.izdanje, kad: novi.kad };
    },
  };
}
