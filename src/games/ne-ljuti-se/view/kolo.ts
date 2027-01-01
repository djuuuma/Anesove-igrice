/** Kolo sreće preko table: plohe svih moći su jednake, pa se šansa vidi. Zatim karta s jednom rečenicom. */
import { MOCI, type MocId } from '../logic/moci';
import type { Zvuk } from '../zvuk';
import { INK } from './izgled';
import type { Ritam } from './ritam';
import { slicica, SLIKE } from './slicice';

const UGAO = 360 / MOCI.length;
/** Koliko se vrti i koliko krugova, kad gleda onaj kome je namijenjeno i kad igra računar. */
const VRTNJA = { covjek: { ms: 2300, krugova: 5, karta: 1900 }, racunar: { ms: 1300, krugova: 3, karta: 1150 } } as const;
/** Brzo krene, pa dugo usporava. */
const USPORAVANJE = [0.12, 0.62, 0.16, 1] as const;

const tacka = (ugao: number, r: number) => `${(170 + Math.sin((ugao * Math.PI) / 180) * r).toFixed(1)} ${(170 - Math.cos((ugao * Math.PI) / 180) * r).toFixed(1)}`;
const BOJE = { dobro: ['#fff', '#ffe2a6'], lose: [INK, INK], haos: ['#8b3ff0', '#8b3ff0'] } as const;
const KAZALJKA = 'M170 28 151-14Q170-27 189-14Z';

const disk = () => `<svg viewBox="0 0 340 340" class="nlj-disk"><circle cx="170" cy="170" r="170" fill="${INK}"/>${MOCI.map((m, i) =>
  `<path d="M170 170L${tacka((i - 0.5) * UGAO, 160)}A160 160 0 0 1 ${tacka((i + 0.5) * UGAO, 160)}Z" fill="${BOJE[m.vrsta][i % 2]}" stroke="${m.vrsta === 'lose' ? '#5d5688' : INK}" stroke-width="3"/>`).join('')}${MOCI.map((m, i) =>
  `<g transform="rotate(${i * UGAO} 170 170)"><svg x="146" y="33" width="48" height="48" viewBox="-3 -3 54 54">${m.vrsta === 'dobro' ? '' : '<circle cx="24" cy="24" r="25.5" fill="#fff"/>'}<g fill="none" stroke-linecap="round" stroke-linejoin="round">${SLIKE[m.id]}</g></svg></g>`).join('')}<circle cx="170" cy="170" r="34" fill="#8b3ff0" stroke="${INK}" stroke-width="6"/></svg>`;
const poklopac = `<svg viewBox="0 0 340 340"><path d="${KAZALJKA}" fill="#e8352b" stroke="#fff" stroke-width="9" stroke-linejoin="round"/><path d="${KAZALJKA}" fill="#e8352b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M161 162Q161 151 170 151T179 162Q179 168 170 172" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="170" cy="184" r="4.5" fill="#fff"/></svg>`;

/** Kad (dio od 0 do 1) kazaljka pređe iz plohe u plohu: iz iste krive po kojoj se kolo okreće. */
function prelazi(ploha: number): number[] {
  const [x1, y1, x2, y2] = USPORAVANJE, b = (t: number, a: number, c: number) => 3 * t * (1 - t) ** 2 * a + 3 * t * t * (1 - t) * c + t ** 3, l: number[] = [];
  for (let n = 1, t = 0; n < ploha && t <= 1; t += 0.001) if (b(t, y1, y2) >= n / ploha) { l.push(b(t, x1, x2)); n++; }
  return l;
}

/** Zavrti se, stane na `id`, pokaže kartu i skloni se. Dodir na kartu je sklanja odmah. */
export async function zavrti(kamo: HTMLElement, id: MocId, o: { covjek: boolean; okrenuto: boolean; ritam: Ritam; zvuk: Zvuk; vibriraj: (ms: number) => void; stalo: () => void }): Promise<void> {
  const n = MOCI.findIndex((m) => m.id === id), moc = MOCI[n]!, { ms, krugova, karta: citanje } = VRTNJA[o.covjek ? 'covjek' : 'racunar'], { ritam } = o;
  const el = document.createElement('div');
  el.className = `nlj-sjena${o.okrenuto ? ' nlj-okrenuto' : ''}`;
  el.innerHTML = `<div class="nlj-kolo" aria-hidden="true">${disk()}${poklopac}</div>`;
  kamo.append(el);
  // ne stane uvijek tačno na sredinu plohe
  const kolo = el.querySelector('.nlj-disk') as SVGElement, stane = -n * UGAO + (Math.random() - 0.5) * UGAO * 0.6, rotate = (u: number) => `rotate(${u}deg)`;
  kolo.style.transform = rotate(stane);
  o.zvuk.kolo(prelazi(krugova * MOCI.length).map((t) => (t * ms) / ritam.brzina));
  await ritam.pokret(kolo, [{ transform: rotate(stane - krugova * 360) }, { transform: rotate(stane) }], ms, `cubic-bezier(${USPORAVANJE.join()})`);
  await ritam.cekaj(260);
  o.stalo();
  o.zvuk.izaslo(moc.vrsta);
  o.vibriraj(12);
  const karta = document.createElement('div');
  karta.className = `nlj-karta nlj-${moc.vrsta}`;
  karta.innerHTML = `${slicica(id)}<b>${moc.ime}</b><p>${moc.opis}</p>`;
  el.append(karta);
  if (o.covjek) el.addEventListener('click', () => ritam.preskoci());
  await ritam.pokret(karta, [{ scale: 0.3, opacity: 0 }, { scale: 1.08, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], 280, 'ease-out');
  await ritam.cekaj(citanje);
  el.remove();
}
