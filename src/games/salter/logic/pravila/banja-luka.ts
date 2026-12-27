import { DRZANJE_DRUGOG } from '../../data/koalicija';
import type { PraviloBanjaLuka } from '../../ugovor';
import { javi, promijeniPravilo } from '../partija';
import { cio } from '../provjera';
import type { Pravilo } from './tip';

/**
 * „Dajak“: motka udara svakih 800 ms. Dodir u taktu diže množilac šaltera do ×3, a promašaj ga spusti za stepen.
 * Pogođen pečat vrijedi više što je niz duži, do ×5: u taktu stane 1,25 pečata u sekundi, a držanjem 5 ili više.
 * Ko drži prst, ima stalnih ×1,5 na šalterima bez promašaja (u drugom mandatu ×2,5).
 */
export const PERIOD_MS = 800;
const NAJVISI_STEPEN = 4;
const DRZANJE = 1.5;
/**
 * Kad se dodir računa kao pogodak. Zvuk otkucaja i dodir kasne zajedno do oko 100 ms, pa prozor više prašta
 * zakašnjelom prstu: s tim kašnjenjem ostaje po oko 100 ms i prije i poslije takta.
 */
const RANO_MS = 140;
const KASNO_MS = 200;
/** Toliko otkucaja se smije preskočiti (kupovina, pogled na spisak) prije nego što zamah opada. */
const PRASTA_PRAZNIH = 1;

const mnozilac = (stepen: number, drzi: boolean, mandat = 1) => Math.max(1 + stepen / 2, !drzi ? 1 : mandat > 1 ? DRZANJE_DRUGOG : DRZANJE);

export const banjaLuka: Pravilo<'banja-luka'> = {
  pocetak: () => ({ periodMs: PERIOD_MS, doOtkucajaMs: PERIOD_MS, otkucaj: 0, stepen: 0, mnozilac: 1 }),
  izZapisa(x) {
    const stepen = cio(x.stepen, 0, 0, NAJVISI_STEPEN);
    // Koraci su po 100 ms, pa otkucaj mora pasti tačno na korak.
    const doOtkucajaMs = Math.ceil(cio(x.doOtkucajaMs, PERIOD_MS, 1, PERIOD_MS) / 100) * 100;
    return { periodMs: PERIOD_MS, doOtkucajaMs, otkucaj: cio(x.otkucaj, 0), stepen, mnozilac: mnozilac(stepen, false) };
  },
  korak(p, ms) {
    const s = p.st.pravilo['banja-luka']!;
    const { tren } = p;
    const novi: { -readonly [K in keyof PraviloBanjaLuka]: PraviloBanjaLuka[K] } = { ...s, doOtkucajaMs: s.doOtkucajaMs - ms };
    const udarac = novi.doOtkucajaMs <= 0;
    if (udarac) {
      novi.doOtkucajaMs += s.periodMs;
      novi.otkucaj++;
    } else if (s.periodMs - novi.doOtkucajaMs === KASNO_MS) {
      // Prozor ovog otkucaja se upravo zatvorio.
      tren.praznih = tren.uhvacen === s.otkucaj ? 0 : tren.praznih + 1;
      if (tren.praznih > PRASTA_PRAZNIH) novi.stepen = Math.max(0, s.stepen - 1);
    }
    novi.mnozilac = mnozilac(novi.stepen, tren.drzi, p.st.mandat);
    promijeniPravilo(p, 'banja-luka', novi);
    if (udarac) javi(p, { tip: 'pravilo', mjesto: 'banja-luka', sta: 'otkucaj', stepen: novi.stepen });
  },
  prijePecata(p, dodir) {
    if (!dodir) return;
    const s = p.st.pravilo['banja-luka']!;
    const { tren } = p;
    const doSljedeceg = s.doOtkucajaMs - tren.ostatakMs;
    const odProslog = s.periodMs - doSljedeceg;
    const koji = doSljedeceg <= RANO_MS ? s.otkucaj + 1 : odProslog <= KASNO_MS ? s.otkucaj : null;
    // Drugi dodir na isti otkucaj ne mijenja ništa: ni nagrada za lupanje ni kazna za nespretan prst.
    if (koji !== null && koji === tren.uhvacen) return;
    const stepen = koji === null ? Math.max(0, s.stepen - 1) : Math.min(NAJVISI_STEPEN, s.stepen + 1);
    if (koji !== null) tren.uhvacen = koji;
    promijeniPravilo(p, 'banja-luka', { ...s, stepen, mnozilac: mnozilac(stepen, tren.drzi, p.st.mandat) });
    javi(p, { tip: 'pravilo', mjesto: 'banja-luka', sta: koji === null ? 'promasaj' : 'pogodak', stepen });
    return koji === null ? 1 : 1 + stepen;
  },
  mnozilacPrihoda: (st) => st.pravilo['banja-luka']!.mnozilac,
};
