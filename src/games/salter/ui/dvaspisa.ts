import type { MjestoId } from '../ugovor';
import { MJESTA_TEKST } from '../tekst';
import { DVA_SPISA as T, kadJe } from '../tekst/nalog';
import { grbUrl } from '../view/mjesta';
import { cujno } from './cujno';
import { html, klasa, mirno, nadji, pokreni, Satovi } from './dom';
import { otisak, ZNAK } from './ikone';
import { postaviMaterijale } from './materijali';
import { PECAT } from './obrasci';
import './okvir.css';
import { PREDMET_DEFS } from './predmeti';
import './dvaspisa.css';

/** Ono što igrač vidi na fascikli, dovoljno da prepozna svoju karijeru. */
export interface Spis {
  mjesto: MjestoId;
  mandat: number;
  /** Pečati za uspjeh u cijeloj karijeri. */
  pecata: number;
  /** Kad je zadnji put igrano (ms). */
  vrijeme: number;
}

export interface DvaSpisa {
  /** Riješi se tek na dugme „Nastavi s ovim“. Kad se ekran ugasi izvana, ostaje neriješeno. */
  izbor: Promise<'uredjaj' | 'nalog'>;
  /** Ukloni ekran i sve svoje slušaoce. */
  ugasi(): void;
}

const KOJI = ['uredjaj', 'nalog'] as const;
type Koji = (typeof KOJI)[number];

/** Od dodira do udarca pečata, i koliko traje da drugi spis ode sa stola. */
const PADA_MS = 200;
const ODLAZI_MS = 430;

const fascikla = (k: Koji, s: Spis, noviji: boolean): string => {
  const ime = MJESTA_TEKST[s.mjesto].ime;
  const grb = grbUrl(s.mjesto);
  const kad = kadJe(s.vrijeme);
  const naziv = `${T[k]}${noviji ? `, ${T.noviji}` : ''}: ${ime}, ${T.mandat(s.mandat)}, ${s.pecata} ${T.pecata(s.pecata)}, ${T.zadnji} ${kad}`;
  return `<label class="sa-ds-spis sa-ds-${k}"><input type="radio" name="sa-ds" value="${k}" aria-label="${naziv}">
    <span class="sa-ds-fascikla" aria-hidden="true"><span class="sa-ds-korice"></span><span class="sa-natpis"><b>${T[k]}</b></span><i class="sa-ds-list"></i><i class="sa-ds-list"></i>
      <span class="sa-ds-prednja"><span class="sa-ds-etiketa">${grb ? `<img src="${grb}" alt="">` : ''}<b class="sa-ds-ime">${ime}</b><span class="sa-ds-mandat">${T.mandat(s.mandat)}</span>
          <span class="sa-ds-red"><span class="sa-ds-broj">${otisak(`ds-${k}`, '', `<text x="60" y="61" dominant-baseline="central" text-anchor="middle" class="sa-ds-cifra">${s.pecata}</text>`)}</span><span>${T.pecata(s.pecata)}</span></span>
          <span class="sa-ds-red sa-ds-kad"><small>${T.zadnji}</small> <span>${kad}</span></span></span>
        <span class="sa-mp"><i>${T.mjesto}</i>${otisak(`ds-o-${k}`, '', `<path d="M17 45h86v30H17z" class="sa-ds-polje"/><text x="60" y="61" dominant-baseline="central" text-anchor="middle" class="sa-ds-rijec">${T.ostaje}</text>`)}</span></span>
      ${noviji ? `<span class="sa-ds-noviji">${ZNAK.spajalica}<b>${T.noviji}</b></span>` : ''}
      <svg class="sa-ds-precrtano" viewBox="0 0 100 100" preserveAspectRatio="none"><path pathLength="1" d="M8 15C30 27 66 71 93 86"/><path pathLength="1" d="M89 9C75 36 41 57 9 92"/></svg></span></label>`;
};

/**
 * Pita koja karijera ostaje. `korijen` je prazan `.salter` element: igra tada ne radi, pa ekran sam crta i
 * svoju podlogu. Dodir na fasciklu udari pečat „OSTAJE“, a drugu precrta crvena olovka; odlučuje tek dugme.
 */
export function dvaSpisa(korijen: HTMLElement, uredjaj: Spis, nalog: Spis): DvaSpisa {
  const satovi = new Satovi();
  const spisi = { uredjaj, nalog };
  const el = html(`<section class="sa-okvir sa-ds" lang="bs" role="dialog" aria-modal="true" aria-labelledby="sa-ds-naslov" aria-describedby="sa-ds-zakon" tabindex="-1">
    <div class="sa-skriveno"><svg width="0" height="0" aria-hidden="true"><defs>${PREDMET_DEFS}</defs></svg></div>
    <div class="sa-ds-sto"><div class="sa-ds-sve"><div class="sa-ds-dopis"><h2 id="sa-ds-naslov">${T.naslov}</h2><p id="sa-ds-zakon">${T.zakon}</p></div>
      <div class="sa-ds-par" role="radiogroup" aria-labelledby="sa-ds-naslov">${KOJI.map((k) => fascikla(k, spisi[k], spisi[k].vrijeme > spisi[k === 'nalog' ? 'uredjaj' : 'nalog'].vrijeme)).join('')}<span class="sa-ds-pecat">${PECAT}</span></div>
      <div class="sa-ds-dno"><p id="sa-ds-brise">${T.brise}</p><button type="button" class="sa-tipka" aria-describedby="sa-ds-brise" disabled>${T.dugme}</button></div></div></div></section>`);
  postaviMaterijale(el);
  const labela = (k: Koji) => nadji(el, `.sa-ds-${k}`);
  const par = nadji(el, '.sa-ds-par');
  const pecat = nadji(el, '.sa-ds-pecat');
  const tipka = nadji<HTMLButtonElement>(el, '.sa-tipka');
  let izabran: Koji | null = null;
  let sat = 0;

  const izaberi = (k: Koji) => {
    if (k === izabran) return;
    izabran = k;
    tipka.disabled = false;
    for (const x of KOJI) {
      klasa(labela(x), 'sa-ds-ostaje', x === k);
      klasa(labela(x), 'sa-ds-ide', x !== k);
    }
    satovi.stani(sat);
    if (mirno()) {
      cujno('pecat');
      return;
    }
    // Pečat poleti sa sredine stola do kruga, udari i vrati se.
    const papir = nadji(labela(k), '.sa-ds-fascikla');
    const krug = nadji(papir, '.sa-mp');
    for (const a of pecat.getAnimations()) a.cancel();
    const a = pecat.getBoundingClientRect();
    const b = krug.getBoundingClientRect();
    const x = Math.round(b.left + b.width / 2 - a.left - a.width / 2);
    const y = Math.round(b.top + b.height / 2 - a.bottom + a.height * 0.12);
    pokreni(pecat, [
      { transform: 'none', easing: 'ease-out' }, { transform: `translate(${x}px, ${y - 46}px) rotate(6deg)`, offset: 0.18, easing: 'cubic-bezier(.7,0,1,.6)' },
      { transform: `translate(${x}px, ${y}px) rotate(-3deg)`, offset: 0.32 }, { transform: `translate(${x}px, ${y}px) rotate(-3deg)`, offset: 0.44, easing: 'cubic-bezier(.3,.6,.4,1)' },
      { transform: `translate(${Math.round(x * 0.5)}px, ${y - 58}px) rotate(10deg)`, offset: 0.7, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 640 });
    // Otisak se vidi tek od udarca.
    pokreni(nadji(krug, '.sa-otisak'), [{ opacity: 0 }, { opacity: 0 }], { duration: PADA_MS });
    sat = satovi.za(PADA_MS, () => {
      cujno('pecat');
      pokreni(papir, [{ transform: 'none' }, { transform: 'translateY(6px) rotate(-.7deg)' }, { transform: 'none' }], { duration: 170 });
    });
  };

  let ugasen = false;
  const izbor = new Promise<Koji>((rijesi) => {
    tipka.onclick = () => {
      if (!izabran) return;
      const k = izabran;
      tipka.disabled = true;
      par.querySelectorAll('input').forEach((i) => (i.disabled = true));
      cujno('fascikla');
      if (mirno()) {
        rijesi(k);
        return;
      }
      // Drugi spis ode sa stola, a izabrani dođe na njegovu sredinu.
      const strana = k === 'uredjaj' ? 1 : -1;
      const ostaje = labela(k);
      const dx = Math.round(par.clientWidth / 2 - ostaje.offsetLeft - ostaje.offsetWidth / 2);
      pokreni(labela(k === 'uredjaj' ? 'nalog' : 'uredjaj'), [{ transform: 'none', opacity: 1 }, { transform: `translate(${strana * 130}%, 30px) rotate(${strana * 24}deg)`, opacity: 0 }], { duration: ODLAZI_MS - 60, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' });
      pokreni(ostaje, [{ transform: 'none' }, { transform: `translateX(${dx}px)` }], { duration: ODLAZI_MS, delay: 60, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' });
      pokreni(pecat, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      satovi.za(ODLAZI_MS + 90, () => rijesi(k));
    };
  });
  par.addEventListener('change', (e) => izaberi((e.target as HTMLInputElement).value as Koji));
  // Enter na fascikli bira kao i razmak; na dugme se mora otići posebno.
  par.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') (e.target as HTMLElement).click();
  });

  korijen.append(el);
  // Uvod launchera čeka dok u igri ima `data-ucitava`, a ovdje je sve već nacrtano.
  delete korijen.dataset.ucitava;
  el.focus({ preventScroll: true });
  pokreni(nadji(el, '.sa-ds-dopis'), [{ transform: 'translateY(-40px) rotate(-5deg)', opacity: 0 }, { transform: 'rotate(-1deg)', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.25,.8,.35,1)' });
  KOJI.forEach((k, n) => pokreni(labela(k), [{ transform: `translateY(90px) rotate(${n ? 9 : -9}deg)`, opacity: 0 }, { transform: 'translateY(-5px)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 90 + n * 110, easing: 'cubic-bezier(.25,.8,.35,1)', fill: 'backwards' }));

  return {
    izbor,
    ugasi() {
      if (ugasen) return;
      ugasen = true;
      satovi.ugasi();
      el.remove();
    },
  };
}
