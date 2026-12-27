import { supabase } from '../../lib/supabase';
import type { GameContext } from '../types';
import { ocistiZapis } from './logic/ocisti';
import { odluci, prvaVeza } from './logic/spoj';
import { oznakaUredjaja, procitajVezu, procitajZapis, upisiVezu, upisiZapis } from './logic/zapis';
import { Cuvar, pravNalog, type NaNalogu, type Nalog } from './net/nalog';
import { OBAVIJEST } from './tekst';
import type { DvaSpisa, Spis } from './ui/dvaspisa';
import type { Stanje } from './ugovor';

/** 3D igra i ekran „Dva spisa“ (i on kroz grbove vuče three.js), učitani uporedo s ovim. */
type Kod = typeof import('./SalterApp');

/** Toliko se pri otvaranju čeka nalog; poslije toga igra krene s uređaja, a odgovor se obradi kad stigne. */
const CEKAJ_MS = 2500;

async function nadjiNalog(igrac: string | null): Promise<Nalog | null> {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('laznalog')) return (await import('./net/laznalog')).lazniNalog(igrac);
  return supabase && igrac ? pravNalog(supabase, igrac) : null;
}

const uSpis = (st: Stanje, vrijeme: number): Spis => ({
  mjesto: st.mjesto, mandat: st.mandat, vrijeme,
  pecata: [st.karijera.pecati, ...st.karijera.prosli].flatMap((m) => Object.values(m).flat()).length,
});

/**
 * Pokreće igru s pravim spisom: s uređaja, s naloga, ili onim koji igrač izabere (docs/plan-salter-nalog.md §2 i §3).
 * Zato je smije i ugasiti pa pokrenuti s drugim zapisom. Gašenje samo čuva zapis, pa se novi uvijek upisuje poslije
 * gašenja; obrnuto bi ga stari pregazio.
 */
export function pokreni(korijen: HTMLElement, ctx: GameContext, kod: Promise<Kod>, greska: (e: unknown) => void): () => void {
  const igrac = ctx.playerId;
  let k: Kod | null = null;
  let app: InstanceType<Kod['SalterApp']> | null = null;
  let cuvar: Cuvar | null = null;
  let pitanje: DvaSpisa | null = null;
  let ugaseno = false;
  /** Odgovor koji je stigao prije koda igre. */
  let stiglo: (() => void) | null = null;

  const kreni = (obavijest = '') => {
    if (k && !app && !pitanje) app = new k.SalterApp(korijen, ctx, cuvar, obavijest);
  };
  const ugasiIgru = () => {
    app?.destroy();
    app = null;
    korijen.textContent = '';
  };
  /** Ako se na uređaj ne može upisati, igra ostaje na starom zapisu i ne šalje ga preko novijeg. */
  const uzmi = (c: Cuvar, n: NaNalogu) => {
    ugasiIgru();
    if (!upisiZapis(igrac, n.zapis as object) || !upisiVezu(igrac, { osnova: n.izdanje, neposlanoMs: 0, vazno: 0, kad: n.kad })) c.stoji = true;
  };

  const primi = (c: Cuvar, n: NaNalogu | null, igrano: number) => {
    if (ugaseno || pitanje) return;
    if (app && document.visibilityState === 'hidden') {
      // Nova igra se ne pravi u pozadini: odsutnost bi joj ostala neobračunata.
      c.propusteno = true;
      return;
    }
    app?.sacuvaj();
    const zapis = procitajZapis(igrac);
    const moj = ocistiZapis(zapis);
    const veza = moj && (procitajVezu(igrac) ?? prvaVeza(zapis));
    const odluka = odluci(veza, n && { izdanje: n.izdanje, verzija: n.verzija, mojUredjaj: n.uredjaj === oznakaUredjaja() });
    const njihov = n && ocistiZapis(n.zapis);
    if (odluka === 'osvjezi') {
      c.zastario = true;
      if (app) app.obavijesti(OBAVIJEST.osvjezi);
      else kreni(OBAVIJEST.osvjezi);
    } else if (!n) {
      if (veza) upisiVezu(igrac, { ...veza, osnova: 0 });
      c.posalji();
    } else if (odluka === 'nastavi' || !njihov) {
      // Neupotrebljiv zapis na nalogu nema šta izgubiti, pa ga zamijeni ovaj.
      if (veza) upisiVezu(igrac, { ...veza, osnova: n.izdanje, vazno: veza.vazno + (njihov ? 0 : 1), kad: n.kad });
      c.posalji();
    } else if (odluka === 'pitaj' && k && moj && veza) {
      c.stoji = true;
      ugasiIgru();
      // Uvod launchera čeka prizor igre, a ovdje je prizor ovo pitanje.
      delete korijen.dataset.ucitava;
      const p = k.dvaSpisa(korijen, uSpis(moj.stanje, igrano), uSpis(njihov.stanje, njihov.vrijeme));
      pitanje = p;
      p.izbor.then((ostaje) => {
        if (ugaseno) return;
        p.ugasi();
        pitanje = null;
        c.stoji = false;
        if (ostaje === 'nalog') uzmi(c, n);
        else upisiVezu(igrac, { ...veza, osnova: n.izdanje, vazno: veza.vazno + 1 });
        kreni();
        c.posalji();
      }).catch(greska);
    } else {
      // Ispod uvoda launchera igrač još ništa nije vidio, pa mu se nema šta ni javiti.
      const usredIgre = app !== null && korijen.dataset.ucitava === undefined;
      uzmi(c, n);
      kreni(usredIgre ? OBAVIJEST.stigao : '');
    }
  };

  const otvori = async () => {
    const nalog = await nadjiNalog(igrac);
    if (ugaseno) return;
    let odgovor: Promise<unknown> | null = null;
    if (nalog) {
      if (!procitajVezu(igrac)) upisiVezu(igrac, prvaVeza(procitajZapis(igrac)));
      const c: Cuvar = new Cuvar({
        igrac, nalog,
        primi: (n, igrano) => {
          const obradi = () => {
            try {
              primi(c, n, igrano);
            } catch (e) {
              greska(e);
            }
          };
          if (k) obradi();
          else stiglo = obradi;
        },
        javi: () => app?.zavedeno(),
      });
      cuvar = c;
      odgovor = Promise.race([c.pitaj(), new Promise((ok) => setTimeout(ok, CEKAJ_MS))]);
    }
    const [ucitano] = await Promise.all([kod, odgovor]);
    if (ugaseno) return;
    k = ucitano;
    stiglo?.();
    kreni();
  };
  otvori().catch((e: unknown) => {
    if (!ugaseno) greska(e);
  });

  return () => {
    ugaseno = true;
    pitanje?.ugasi();
    app?.destroy();
    cuvar?.ugasi();
  };
}
