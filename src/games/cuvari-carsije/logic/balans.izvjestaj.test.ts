import { it } from 'vitest';
import { PROTIVNICI } from '../data/protivnici';
import { ucitajSveMape } from '../maps';
import { STRATEGIJE, odigraj } from './bot';
import { tornjeviPrviPut } from './napredak';
import type { Tezina } from './types';

const proc = (globalThis as unknown as { process: { env: Record<string, string | undefined>; stdout: { write(s: string): void } } }).process;
const env = proc.env;
const MAPE = await ucitajSveMape();

// Izvještaj za balans: BALANS=1 npx vitest run balans.izvjestaj
it.skipIf(!env.BALANS)('izvještaj', () => {
  // probne brojke bez mijenjanja podataka: PROT="komandir.hp=150,komandir.brzina=3"
  for (const x of (env.PROT ?? '').split(',').filter(Boolean)) {
    const [k, v] = x.split('='), [vr, polje] = k.split('.');
    (PROTIVNICI as unknown as Record<string, Record<string, number>>)[vr][polje] = Number(v);
  }
  const tz = (env.TEZINE ?? 'lako,srednje,tesko').split(',') as Tezina[];
  const strat = (env.STRAT ?? Object.keys(STRATEGIJE).join(',')).split(',') as (keyof typeof STRATEGIJE)[];
  for (const s of strat) for (const t of tz) for (const m of MAPE) {
    const t0 = performance.now();
    // PRVI=1: samo tornjevi s kojima se na mapu dođe prvi put
    const r = odigraj(m, t, STRATEGIJE[s], {
      dostupni: env.PRVI ? tornjeviPrviPut(m.id) : undefined,
      trag: env.TRAG ? (st) => proc.stdout.write(`  ${st.talas}: život ${st.zivoti} novac ${st.novac} tornjevi ${st.tornjevi.map((x) => `${x.vrsta.slice(0, 3)}${x.grane.join('')}`).join(' ')}
`) : undefined,
    });
    proc.stdout.write(`${s.padEnd(10)} ${t.padEnd(8)} ${m.id.padEnd(11)} ${r.pobjeda ? 'POBJEDA' : 'poraz  '} talas ${String(r.talas).padStart(2)} život ${String(r.zivoti).padStart(3)} tornjeva ${r.tornjeva} ulozeno ${r.ulozeno} ${(performance.now() - t0).toFixed(0)}ms gubici ${JSON.stringify(r.gubici)} ${r.bossovi.map((b) => `${b.vrsta}@${b.talas}:${b.ostalo}`).join(' ')}
`);
  }
}, 600_000);
