import { MOCI, type Moc } from '../logic/moci';
import { slicica } from './slicice';

/** List preko cijele igre: pravila ili pitanje. Prvo dugme je glavno. */
export interface Dugme { tekst: string; klik?: () => void }

export function list(kamo: HTMLElement, naslov: string, html: string, dugmad: readonly Dugme[]): void {
  const el = document.createElement('div'), prije = document.activeElement as HTMLElement | null;
  el.className = 'nlj-list';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', naslov);
  el.innerHTML = `<div><h2>${naslov}</h2>${html}</div><footer>${dugmad.map((d, i) => `<button type="button" class="${i ? '' : 'nlj-glavno'}">${d.tekst}</button>`).join('')}</footer>`;
  const zatvori = () => { el.remove(); prije?.focus({ preventScroll: true }); };
  el.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { zatvori(); dugmad[i]!.klik?.(); }));
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') zatvori(); });
  kamo.append(el);
  el.querySelector('button')!.focus({ preventScroll: true });
}

const PRAVILA: readonly (readonly [string, string])[] = [
  ['Šestica', 'izvodi figuru na start i daje ti novo bacanje. Kad ti samo ona pomaže, imaš tri pokušaja.'],
  ['Vraćanje', 'Staneš li na tuđu figuru, ona ide kući. Ne moraš: uvijek smiješ pomaći neku drugu. Na svoju ne možeš stati.'],
  ['Kuća', 'Obiđi cijeli krug i uđi u svoju boju, tačnim brojem.'],
  ['Živac', 'raste kad te neko vrati i kad tri puta ne dobiješ šesticu. Kad su sve tri crtice pune, udri o sto i baci ponovo.'],
  ['Table', 'Na Jezeru te čamac kod sidra preveze 6 polja dalje. Na Bjelašnici klizneš preko leda do prvog suhog polja. Na Ćilimu te na šari niko ne može vratiti. Ko te čeka tamo gdje stigneš, ide kući.'],
  ['Kutije', 'Ko stane na kutiju, zavrti kolo i dobije šta ispadne. Na početku biraš hoćeš li ih, a u Ludnici ih je duplo više.'],
  ['Kraj', 'U brzoj partiji pobjeđuje ko prvi uvede dvije figure, a u punoj sve četiri.'],
  ['Zajedno', 'Na početku dodirni mjesto i stavi prijatelja. Telefon neka leži na stolu: ko sjedi gore, njemu se kocka okrene.'],
  ['Uživo', 'Napravi sobu i pošalji kod, pa svako igra na svom telefonu. Za odluku imaš 20 sekundi, a poslije toga umjesto tebe odigra računar. Pobjede uživo idu na rang-listu.'],
  ['Žurba', 'Dodirni tablu dok igraju računari i igraće brže.'],
];
const moci = (naslov: string, vrsta: Moc['vrsta']) => `<h3>${naslov}</h3><ul>${MOCI.filter((m) => m.vrsta === vrsta).map((m) => `<li>${slicica(m.id)}<span><b>${m.ime}</b>${m.opis}</span></li>`).join('')}</ul>`;
export const pravila = (kamo: HTMLElement) =>
  list(kamo, 'Kako se igra', `<dl>${PRAVILA.map(([t, d]) => `<dt>${t}</dt><dd>${d[0]!.toUpperCase()}${d.slice(1)}</dd>`).join('')}</dl><h2>Šta je u kutiji</h2>${moci('Dobro', 'dobro')}${moci('Kako kome', 'haos')}${moci('Loše', 'lose')}`, [{ tekst: 'Zatvori' }]);
