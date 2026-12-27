import type { Ladica, PraviloTrebinje } from '../../ugovor';
import { dodajKm, javi, promijeniPravilo, type Partija } from '../partija';
import { broj, obj } from '../provjera';
import type { Pravilo } from './tip';

/**
 * „Ladica“: četvrtina prihoda ide u ladicu koja se puni. Puna ladica se zatvori i odležava (×1, ×2, ×4), a poslije
 * zastari i opet vrijedi ×1. Novac se nikad ne gubi: stoji dok igrač ne otvori, a dok igre nema i vrijeme stoji.
 */
export const UDIO_LADICE = 0.25;
export const PUNJENJE_LADICE_MS = 60_000;
const ZASTARA_MS = 180_000;
/** Od najstarijeg prema najmlađem. */
const ZRELOST = [[ZASTARA_MS, 1], [150_000, 4], [60_000, 2], [0, 1]] as const;

const PRAZNA: Ladica = { km: 0, puni: false, staroMs: 0, mnozilac: 1, zastarjela: false };
const prazna = (l: Ladica) => !l.puni && l.km === 0;
const polje = (n: number): PraviloTrebinje => ({ ladice: Array.from({ length: n }, () => PRAZNA) });

const odlezala = (l: Ladica, staroMs: number): Ladica => ({
  ...l, staroMs, mnozilac: ZRELOST.find(([od]) => staroMs >= od)![1], zastarjela: staroMs >= ZASTARA_MS,
});

function promijeniLadicu(p: Partija, i: number, l: Ladica) {
  promijeniPravilo(p, 'trebinje', { ladice: p.st.pravilo.trebinje!.ladice.map((stara, j) => (j === i ? l : stara)) });
}

export const trebinje: Pravilo<'trebinje'> = {
  pocetak: () => polje(3),
  poznanik: () => polje(1),
  izZapisa(x, pocetno) {
    let puniSe = false;
    return {
      ladice: pocetno.ladice.map((_, i) => {
        const l = obj(Array.isArray(x.ladice) ? x.ladice[i] : null);
        const km = broj(l.km, 0);
        const puni = l.puni === true && !puniSe;
        puniSe ||= puni;
        return puni || !km ? { ...PRAZNA, km, puni } : odlezala({ ...PRAZNA, km }, broj(l.staroMs, 0, 0, ZASTARA_MS));
      }),
    };
  },
  prihod(p, km) {
    const { ladice } = p.st.pravilo.trebinje!;
    const i = ladice.findIndex((l) => l.puni);
    if (i < 0 || !km) return km;
    promijeniLadicu(p, i, { ...ladice[i], km: ladice[i].km + km * UDIO_LADICE });
    return km * (1 - UDIO_LADICE);
  },
  korak(p, ms) {
    p.st.pravilo.trebinje!.ladice.forEach((l, i) => {
      if (l.puni || !l.km || l.zastarjela) return;
      const nova = odlezala(l, l.staroMs + ms);
      promijeniLadicu(p, i, nova);
      if (nova.mnozilac === l.mnozilac && !nova.zastarjela) return;
      javi(p, { tip: 'pravilo', mjesto: 'trebinje', sta: nova.zastarjela ? 'zastarjela' : 'dozrela', ladica: i, mnozilac: nova.mnozilac });
    });

    const { ladice } = p.st.pravilo.trebinje!;
    const puni = ladice.findIndex((l) => l.puni);
    if (puni >= 0) {
      p.tajno.punjenjeMs += ms;
      // Prazna se ne zatvara (npr. dok je sistem pao).
      if (p.tajno.punjenjeMs < PUNJENJE_LADICE_MS || !ladice[puni].km) return;
      promijeniLadicu(p, puni, { ...ladice[puni], puni: false });
      javi(p, { tip: 'pravilo', mjesto: 'trebinje', sta: 'zatvorena', ladica: puni, mnozilac: 1 });
    }
    p.tajno.punjenjeMs = 0;
    const sljedeca = p.st.pravilo.trebinje!.ladice.findIndex(prazna);
    if (sljedeca >= 0) promijeniLadicu(p, sljedeca, { ...PRAZNA, puni: true });
  },
  akcija(p, izbor) {
    const l = p.st.pravilo.trebinje!.ladice[izbor];
    if (!l?.km) return false;
    const nagradaKm = l.km * l.mnozilac;
    if (l.puni) p.tajno.punjenjeMs = 0;
    promijeniLadicu(p, izbor, { ...PRAZNA, puni: l.puni });
    dodajKm(p, nagradaKm);
    javi(p, { tip: 'pravilo', mjesto: 'trebinje', sta: 'otvorena', ladica: izbor, mnozilac: l.mnozilac, nagradaKm });
    return true;
  },
  brojke: (st) => st.pravilo.trebinje!.ladice.map((l) => l.km * l.mnozilac),
};
