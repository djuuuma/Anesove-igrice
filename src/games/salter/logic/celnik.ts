import type { MjestoId } from '../ugovor';
import { cijenaZaposlenih, tempo } from './ekonomija';
import { izmedju, javi, pojacaj, promijeni, type Partija } from './partija';
import { stiziPredmet } from './pravila';
import { dodajZaposlene } from './zaposleni';

/** Dugme čelnika (plan §6) se puni 3 minute, od kad je Kabinet otvoren. Svako vrijedi oko 60 s prihoda. */
export const CELNIK_MS = 180_000;
const VRIJEDI_S = 60;

/** Koliko stranaka plati taksu i koliko sekundi prihoda svaka: zbir je tačno `VRIJEDI_S`, ma kako se brzo pečatiralo. */
const TAKSA_STRANAKA = 20;
export const TAKSA_S = VRIJEDI_S / TAKSA_STRANAKA;

const DUGME: Readonly<Record<MjestoId, (p: Partija) => void>> = {
  /** „Sanacija budžeta“: ko štedi pune 3 minute, na 30 % popusta uštedi oko 60 s prihoda. */
  vares: (p) => pojacaj(p, 'celnik', 'cijena', 0.7, 30_000),
  /** „Privremeno rješenje“: sve ×2 „do daljnjeg“, pa niko ne zna tačno dokad. */
  visoko: (p) => pojacaj(p, 'celnik', 'sve', 2, Math.round(izmedju(p.tajno, 450, 750)) * 100),
  /** „Turistička taksa“: sljedećih 20 stranaka plaća dodatno. */
  neum: (p) => { p.tajno.taksa = TAKSA_STRANAKA; },
  /** „Novo Trebinje“: besplatnih zaposlenih u Urbanizmu koliko bi ih se platilo za minutu, i uvijek bar jedan. */
  trebinje(p) {
    const km = VRIJEDI_S * tempo(p.st).redovno;
    let n = 1;
    while (cijenaZaposlenih(p.st, 'urbanizam', n + 1) <= km) n++;
    dodajZaposlene(p, 'urbanizam', n);
  },
  /** „Uživo na mreži“: pečati vrijede više. Kad se prst drži, pečat je oko petine prihoda. */
  'banja-luka': (p) => pojacaj(p, 'celnik', 'pecat', 8, 60_000),
  /** „Svečana sjednica“: veliki predmet odmah stiže, i to pravo na Federaciju. */
  sarajevo: (p) => stiziPredmet(p, 'federacija'),
};

export function pritisniDugme(p: Partija): boolean {
  if (p.st.celnik < 1) return false;
  promijeni(p, { celnik: 0 });
  DUGME[p.st.mjesto](p);
  javi(p, { tip: 'celnik', faza: 'dugme' });
  return true;
}
