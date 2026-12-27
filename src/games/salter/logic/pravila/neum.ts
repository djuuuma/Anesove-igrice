import type { SalterId, Stanje } from '../../ugovor';
import { javi, promijeniPravilo } from '../partija';
import { broj, jedanOd } from '../provjera';
import type { Pravilo } from './tip';

/** „Sezona“: ljeti Komunalni i Prijemna rade ×4, a zimi ×0,5; zimi su novi zaposleni 30 % jeftiniji. */
export const SEZONA_MS = 60_000;
const LJETO = 4;
const ZIMA = 0.5;
const ZIMSKA_CIJENA = 0.7;
const SEZONSKI: readonly SalterId[] = ['komunalni', 'prijemna'];

const ljeto = (st: Stanje) => st.pravilo.neum!.sezona === 'ljeto';

export const neum: Pravilo<'neum'> = {
  pocetak: () => ({ sezona: 'ljeto', preostaloMs: SEZONA_MS, ukupnoMs: SEZONA_MS }),
  izZapisa: (x) => ({
    sezona: jedanOd(x.sezona, ['ljeto', 'zima'] as const) ?? 'ljeto', preostaloMs: broj(x.preostaloMs, SEZONA_MS, 0, SEZONA_MS), ukupnoMs: SEZONA_MS,
  }),
  korak(p, ms) {
    const s = p.st.pravilo.neum!;
    if (s.preostaloMs > ms) {
      promijeniPravilo(p, 'neum', { ...s, preostaloMs: s.preostaloMs - ms });
      return;
    }
    const sezona = s.sezona === 'ljeto' ? 'zima' : 'ljeto';
    promijeniPravilo(p, 'neum', { sezona, preostaloMs: SEZONA_MS, ukupnoMs: SEZONA_MS });
    javi(p, { tip: 'pravilo', mjesto: 'neum', sta: 'sezona', sezona });
  },
  mnozilacSaltera: (st, id) => (SEZONSKI.includes(id) ? (ljeto(st) ? LJETO : ZIMA) : 1),
  cijena: (st) => (ljeto(st) ? 1 : ZIMSKA_CIJENA),
};
