/** Izbor pjesme: svaka je jedan peškir, izvezen onoliko koliko je do sada najbolje otpjevana. */
import { citajVez, uPostotku } from '../logic/merak';
import { ukupno, type Napredak } from '../logic/napredak';
import { ZANROVI, type Izvedba } from '../logic/pjesma';
import { broj, cist } from './izgled';
import { peskir } from './vez';

export class Spisak {
  readonly el = document.createElement('section');
  private redovi: { iz: Izvedba; dugme: HTMLButtonElement; platno: HTMLCanvasElement }[] = [];
  private napredak: Napredak = {};

  constructor(private readonly izvedbe: readonly Izvedba[], izabrana: (iz: Izvedba) => void) {
    this.el.className = 'sv-spisak';
    this.el.innerHTML = '<h2>Šta ćemo pjevati?</h2><p class="sv-zbir"></p>';
    for (const [zanr, ime] of Object.entries(ZANROVI)) this.el.insertAdjacentHTML('beforeend', `<h3 id="sv-${zanr}">${ime}</h3><ul aria-labelledby="sv-${zanr}"></ul>`);
    for (const iz of izvedbe) {
      const li = document.createElement('li'), dugme = document.createElement('button'), platno = document.createElement('canvas');
      dugme.type = 'button';
      dugme.className = 'sv-peskir';
      dugme.innerHTML = `<b>${cist(iz.pjesma.ime)}</b><i></i><span>${cist(iz.pjesma.vrsta)}</span>`;
      dugme.append(platno);
      dugme.addEventListener('click', () => izabrana(iz));
      li.append(dugme);
      this.el.querySelector(`ul[aria-labelledby="sv-${iz.pjesma.zanr}"]`)!.append(li);
      this.redovi.push({ iz, dugme, platno });
    }
  }

  prikazi(n: Napredak) {
    this.napredak = n;
    const z = ukupno(n, this.izvedbe.map((iz) => iz.pjesma));
    this.el.querySelector('.sv-zbir')!.innerHTML = z ? `<b>${broj(z)}</b> od ${broj(this.izvedbe.length * 1000)} bodova` : 'Što je pjesma tačnije otpjevana, peškir je više izvezen.';
    for (const { iz, dugme } of this.redovi) {
      const o = n[iz.pjesma.id];
      dugme.querySelector('i')!.textContent = o ? uPostotku(o.merak) : '';
    }
    this.mjere();
  }

  mjere() {
    for (const { iz, platno } of this.redovi) {
      const w = platno.clientWidth, h = platno.clientHeight, o = this.napredak[iz.pjesma.id];
      if (w && h) peskir(platno, w, h, iz, citajVez(o?.vez, o?.merak ?? 0));
    }
  }

  unisti() { this.el.remove(); }
}
