import {
  IMENA_STEPENA,
  OKVIRI,
  bodoviNovih,
  imeNivoa,
  nadjiZnacku,
  nivoIzBodova,
  novihZnackiTekst,
  okvirZaNivo,
  type GrupaZnacki,
} from '../lib/dostignuca';
import type { Provjera } from '../lib/dostignucaApi';
import type { ToastMessage } from './Toast';
import { znackaSvg } from './znacka';

/** Poruka za red poruka u igri (id dodaje Play). */
export type NovaPoruka = Omit<ToastMessage, 'id'>;

/** Poruke o ispunjenom dnevnom izazovu, novim značkama i novom nivou (prazno kad nema ništa novo). */
export function porukeZaZnacke(
  r: Provjera,
  grupe: readonly GrupaZnacki[],
  pokret: boolean,
): { poruke: NovaPoruka[]; jako: boolean } {
  if (r.novo.length === 0 && r.izazov.length === 0) return { poruke: [], jako: false };
  const stepena = (id: string) => r.novo.find((z) => z.id === id)?.stepena ?? 3;
  const dobio = bodoviNovih(r.novo, stepena);
  const xp = r.izazov.reduce((n, i) => n + i.xp, 0);
  const prije = nivoIzBodova(Math.max(0, r.bodovi - dobio - xp));
  const sad = nivoIzBodova(r.bodovi);
  const poruke: NovaPoruka[] = r.izazov.map((i) => ({
    kind: 'znacka',
    text: 'Dnevni izazov ispunjen!',
    sub: i.tekst,
    pts: `+${i.xp} XP`,
    svg: znackaSvg({
      boje: grupe.find((g) => i.igra === g.id || i.igra.startsWith(`${g.id}-`))?.boje ?? ['#857a92', '#2a2430'],
      ikonica: 'kalendar',
      stanje: { vrsta: 'podvig', otkljucan: true },
      pokret,
    }),
  }));
  if (r.novo.length > 0) {
    // Najvrjednija nova značka ide na sliku (zlato prije srebra…).
    const glavna = [...r.novo].sort((a, b) => (b.stepena === 3 ? b.stepen : 2) - (a.stepena === 3 ? a.stepen : 2))[0];
    const nadjena = nadjiZnacku(grupe, glavna.id);
    const svg = znackaSvg({
      boje: nadjena?.grupa.boje ?? ['#857a92', '#2a2430'],
      ikonica: nadjena?.znacka.icon ?? 'zvijezda',
      stanje:
        glavna.stepena === 3
          ? { vrsta: 'stepen', stepen: glavna.stepen }
          : { vrsta: glavna.tajna ? 'tajna' : 'podvig', otkljucan: true },
      pokret,
    });
    if (r.novo.length === 1) {
      const vrsta = glavna.stepena === 3 ? IMENA_STEPENA[glavna.stepen - 1] : glavna.tajna ? 'tajna značka' : 'podvig';
      poruke.push({
        kind: 'znacka',
        text: nadjena ? `Nova značka: ${nadjena.znacka.name}` : 'Nova značka',
        sub: nadjena ? `${nadjena.grupa.name} · ${vrsta}` : vrsta,
        pts: `+${dobio}`,
        svg,
      });
    } else {
      const imena = [...new Set(r.novo.map((z) => nadjiZnacku(grupe, z.id)?.znacka.name).filter(Boolean))];
      poruke.push({
        kind: 'znacka',
        text: novihZnackiTekst(r.novo.length),
        sub: imena.slice(0, 3).join(', ') + (imena.length > 3 ? '…' : ''),
        pts: `+${dobio}`,
        svg,
      });
    }
  }
  if (sad > prije) {
    const okvir = okvirZaNivo(sad);
    poruke.push({
      kind: 'znacka',
      text: `Novi nivo ${sad} · ${imeNivoa(sad)}`,
      sub:
        okvir > okvirZaNivo(prije)
          ? okvir === 4
            ? 'Otključan okvir sa sjajem'
            : `Otključan ${OKVIRI[okvir].ime} okvir`
          : undefined,
    });
  }
  const jako = sad > prije || r.novo.some((z) => z.stepena === 3 && z.stepen === 3);
  return { poruke, jako };
}
