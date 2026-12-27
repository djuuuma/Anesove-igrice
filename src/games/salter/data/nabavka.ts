import type { NabavkaId } from '../ugovor';

/** Jednokratne kupovine za jedno mjesto (plan §4): množe pečat ili prihod svih šaltera. */
export const NABAVKA_PODACI: Readonly<Record<NabavkaId, { cijena: number; na: 'pecat' | 'svi'; mnozilac: number }>> = {
  'gumeni-pecat': { cijena: 80, na: 'pecat', mnozilac: 2 },
  jastucic: { cijena: 600, na: 'pecat', mnozilac: 2 },
  'drugi-printer': { cijena: 1_200, na: 'svi', mnozilac: 1.25 },
  samomastilni: { cijena: 6_000, na: 'pecat', mnozilac: 2 },
  stolice: { cijena: 15_000, na: 'svi', mnozilac: 1.25 },
  'pecat-datum': { cijena: 60_000, na: 'pecat', mnozilac: 2 },
  'uzmi-broj': { cijena: 180_000, na: 'svi', mnozilac: 1.5 },
  'pecat-obje-ruke': { cijena: 900_000, na: 'pecat', mnozilac: 2 },
  klima: { cijena: 2.2e6, na: 'svi', mnozilac: 1.5 },
  'mesingani-pecat': { cijena: 12e6, na: 'pecat', mnozilac: 2 },
  skeniranje: { cijena: 30e6, na: 'svi', mnozilac: 1.5 },
  'hidraulicni-pecat': { cijena: 200e6, na: 'pecat', mnozilac: 2 },
  'nova-zgrada': { cijena: 400e6, na: 'svi', mnozilac: 2 },
  fondovi: { cijena: 4e9, na: 'svi', mnozilac: 2 },
  'e-uprava': { cijena: 50e9, na: 'svi', mnozilac: 2 },
};
