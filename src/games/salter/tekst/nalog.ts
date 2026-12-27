import { countWord } from '../../../lib/rijeci';

/** Ekran „Dva spisa“ (docs/plan-salter-nalog.md §1): karijera je igrana na dva mjesta odvojeno. */
export const DVA_SPISA = {
  naslov: 'Na Vaše ime vode se dva spisa.',
  zakon: 'Zakon dozvoljava jedan.',
  uredjaj: 'Ovaj uređaj',
  nalog: 'Nalog',
  mjesto: 'ovdje udarite pečat',
  /** Na otisku izabranog spisa. */
  ostaje: 'OSTAJE',
  noviji: 'noviji',
  zadnji: 'zadnji put',
  mandat: (n: number) => (n === 1 ? 'prvi mandat' : n === 2 ? 'drugi mandat' : `${n}. mandat`),
  /** Uz broj, koji stoji u pečatu ispred. */
  pecata: (n: number) => `${countWord(n, ['pečat', 'pečata', 'pečata'])} za uspjeh`,
  brise: 'Drugi spis se briše.',
  dugme: 'Nastavi s ovim',
} as const;

/** „danas u 14:32“, „juče u 9:05“, „24. 12. u 18:20“; iz druge godine i godina. Vrijeme je po satu uređaja. */
export function kadJe(ms: number, sada = Date.now()): string {
  const d = new Date(ms);
  if (!(ms > 0) || Number.isNaN(d.getTime())) return 'ne zna se kad';
  const danas = new Date(sada);
  const dan = (pomak: number) => new Date(danas.getFullYear(), danas.getMonth(), danas.getDate() + pomak).toDateString();
  const u = `u ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === dan(0)) return `danas ${u}`;
  if (d.toDateString() === dan(-1)) return `juče ${u}`;
  const godina = d.getFullYear() === danas.getFullYear() ? '' : ` ${d.getFullYear()}.`;
  return `${d.getDate()}. ${d.getMonth() + 1}.${godina} ${u}`;
}
