import type { DogadjajId, Pojacanje, Stanje } from '../ugovor';
import { CELNIK_DUGME, DOGADJAJI_TEKST } from '../tekst';
import { html, klasa, nadji, pisi, pokreni, pomak, vidljivo } from './dom';
import type { Poruke } from './poruke';
import { predmet, type PredmetId } from './predmeti';

const broj = (v: number): string => String(Math.round(v * 10) / 10).replace('.', ',');
const jacina = (p: Pojacanje): string => (p.na === 'cijena' ? `−${Math.round((1 - p.mnozilac) * 100)} %` : p.mnozilac === 0 ? 'pauza' : `×${broj(p.mnozilac)}`);
const NA: Readonly<Record<Pojacanje['na'], string>> = { sve: 'sve', pecat: 'pečat', salteri: 'šalteri', cijena: 'cijene' };

/** Pojačanje je jedan mali predmet u uglu koji se prazni odozgo. Šta tačno radi, piše na dodir. */
export class PredmetPojacanja {
  readonly el = html('<button type="button" class="sa-pojacanje" hidden><span class="sa-pojacanje-prazno"></span><span class="sa-pojacanje-puno"></span><b></b></button>');
  private puno = nadji(this.el, '.sa-pojacanje-puno');
  private prazno = nadji(this.el, '.sa-pojacanje-prazno');
  private slika: SVGElement | null = null;
  private izvor: Pojacanje['izvor'] | null = null;
  private opis = '';
  private nivo = -1;
  /** Dok se predmet još gleda na sredini scene, ovdje ga nema. */
  ceka = false;

  constructor(poruke: Poruke) {
    this.el.onclick = () => poruke.javi(this.opis);
  }

  primijeni(s: Stanje): void {
    // Najnovije pojačanje; više množilaca istog izvora je isti predmet.
    const zadnje = this.ceka ? undefined : s.pojacanja[s.pojacanja.length - 1];
    vidljivo(this.el, !!zadnje);
    if (!zadnje) {
      this.izvor = null;
      return;
    }
    const svoja = s.pojacanja.filter((p) => p.izvor === zadnje.izvor);
    const glavno = svoja.find((p) => p.na !== 'cijena' && p.mnozilac > 1) ?? zadnje;
    if (this.izvor !== zadnje.izvor) {
      this.izvor = zadnje.izvor;
      this.nivo = -1;
      const id: PredmetId = zadnje.izvor === 'pravilo' ? 'masina' : (zadnje.izvor as DogadjajId | 'celnik');
      this.puno.innerHTML = this.prazno.innerHTML = predmet(id);
      this.slika = this.puno.querySelector('svg');
      pokreni(this.el, [{ transform: 'translate(-90px, 130px) scale(2.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.3,.7,.3,1)' });
    }
    const ime = zadnje.izvor === 'celnik' ? CELNIK_DUGME[s.mjesto].ime : zadnje.izvor === 'pravilo' ? '' : DOGADJAJI_TEKST[zadnje.izvor].sat;
    this.opis = `${ime}: ${svoja.map((p) => (p.mnozilac === 0 ? `${NA[p.na]} na pauzi` : `${NA[p.na]} ${jacina(p)}`)).join(', ')}, još ${Math.ceil(glavno.preostaloMs / 1000)} s`;
    pisi(nadji(this.el, 'b'), jacina(glavno));
    const nivo = Math.round((1 - glavno.preostaloMs / Math.max(1, glavno.ukupnoMs)) * 60);
    if (nivo !== this.nivo) {
      this.nivo = nivo;
      const p = ((nivo / 60) * 100).toFixed(1);
      pomak(this.puno, `translateY(${p}%)`);
      if (this.slika) pomak(this.slika, `translateY(-${p}%)`);
    }
    klasa(this.el, 'sa-kraj', glavno.preostaloMs < 5000);
  }
}
