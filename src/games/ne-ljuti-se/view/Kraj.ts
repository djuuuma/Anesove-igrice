/** Kraj: postolje u bojama strana. Zadnji se puši. */
import { poredak, type Stanje } from '../logic/pravila';
import { ime, jeSam, prviTekst, type Sastav } from '../logic/sastav';
import { figura } from './figura';

/** Visina stepenice po mjestu, u procentima. */
const VISINE = [58, 45, 33, 22] as const;

export class Kraj {
  readonly el = document.createElement('section');

  /** `pobjeda` je koja je to igračeva pobjeda protiv računara, ili 0. */
  constructor(st: Stanje, sastav: Sastav, pobjeda: number, opet: () => void, meni: () => void) {
    const red = poredak(st), prvi = red[0]!, zadnji = red.at(-1)!;
    const utjeha = sastav[zadnji] === 'ja' && jeSam(sastav) ? (red.length > 2 ? 'A ti si na kraju. Čovječe, ne ljuti se.' : 'Čovječe, ne ljuti se.') : `${ime(sastav, zadnji)}, ne ljuti se.`;
    // prvi u sredini, kao na pravom postolju
    const mjesta = [red[1]!, prvi, ...red.slice(2)];
    this.el.className = `nlj-kraj nlj-p${prvi}`;
    this.el.innerHTML = `<h2>${prviTekst(sastav, prvi)}</h2><p>${utjeha}${pobjeda ? `<br>Ovo ti je ${pobjeda}. pobjeda.` : ''}</p>
<div class="nlj-postolje">${mjesta.map((s) => {
      const n = red.indexOf(s);
      return `<div class="nlj-p${s} ${n ? '' : 'nlj-prvi'}"><div class="nlj-f" data-l="${n === 0 ? 'sretno' : s === zadnji ? 'ljuto' : 'mirno'}">${figura(s)}</div><div class="nlj-stepenica" style="flex-basis:${VISINE[n]}%">${n + 1}<small>${ime(sastav, s)}</small></div></div>`;
    }).join('')}</div>
<div class="nlj-dno"><button type="button">Meni</button><button type="button" class="nlj-glavno">Još jedna</button></div>`;
    const [lijevo, desno] = this.el.querySelectorAll('button');
    lijevo!.addEventListener('click', meni);
    desno!.addEventListener('click', opet);
  }

  unisti() { this.el.remove(); }
}
