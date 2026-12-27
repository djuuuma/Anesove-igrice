import { SALTERI, type FazaVrha, type LiderId, type Partner, type Stanje } from '../ugovor';
import { FAZE_VRHA, IZBORI, LIDER, PENZIJA, POZIVNICA, SALTERI_TEKST, SJEDNICA, SPORAZUM } from '../tekst';
import { novac } from './brojevi';
import { cujno } from './cujno';
import { html, mirno, nadji, pokreni, type Satovi } from './dom';
import { ovjeri, OVJERENO, PECAT, udari } from './obrasci';

/** Papiri vrha mandata (plan §8): pozivnica, saglasnost, novine poslije izbora, koalicioni sporazum i penzija. */

/** Stolica o kojoj se sve vrijeme radi: izrezbaren orah, bordo štof, zakrpa od selotejpa. */
export const STOLICA = `<svg class="sa-stolica" viewBox="0 0 160 190" aria-hidden="true"><ellipse cx="80" cy="181" rx="62" ry="7" fill="#0f0602" fill-opacity=".4"/>
<path d="M44 140h10l-5 36h-8zM106 140h10l3 36h-8z" fill="#3a2011"/><path d="M33 122C25 64 29 24 80 9c51 15 55 55 47 113z" fill="url(#sa-go)"/><path d="M38 118C31 66 36 30 80 16" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>
<path d="M45 114C39 66 42 38 80 27c38 11 41 39 35 87z" fill="url(#sa-gc)"/><path d="M50 60c18 10 42 10 60 0M47 88c20 10 46 10 66 0M80 30v82" fill="none" stroke="#430906" stroke-opacity=".5" stroke-width="2"/><path d="M53 50c4-9 12-14 21-16" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="5" stroke-linecap="round"/>
<g fill="url(#sa-gm)">${[[80, 67], [60, 63], [100, 63], [80, 95], [58, 92], [102, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.400"/>`).join('')}<path d="M80 1l5 8 9 2-6 7 1 9-9-4-9 4 1-9-6-7 9-2z"/></g>
<path d="M26 120h108c9 0 12 24 5 29H21c-7-5-4-29 5-29z" fill="url(#sa-gc)"/><path d="M29 124h100" stroke="#fff" stroke-opacity=".28" stroke-width="4" stroke-linecap="round"/><path d="M90 124l24 4-3 17-24-4z" fill="#d9cfae"/><path d="M92 141l19-14 3 4-20 14z" fill="#efe7cb"/><path d="M20 147h120v11H20z" fill="url(#sa-go)"/>
<path d="M17 84c-10-2-12 12-3 14l4 52h12l-2-52c4-10-3-14-11-14zM143 84c10-2 12 12 3 14l-4 52h-12l2-52c-4-10 3-14 11-14z" fill="url(#sa-go)"/><path d="M16 88c-3 1-4 5-1 7M137 88c-2 2-2 5 0 7" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.600" stroke-linecap="round"/><path d="M22 158h13l-3 22h-8zM125 158h13l-2 22h-8z" fill="url(#sa-go)"/></svg>`;

const ZNAK_FAZE: Readonly<Record<FazaVrha, string>> = { sjednica: '<b class="sa-zarez">,</b>', izbori: STOLICA, koalicija: STOLICA, kraj: STOLICA };
const MASNA = '<svg viewBox="0 0 200 84" aria-hidden="true"><g class="sa-petlja"><path d="M96 42C70 2 20-2 14 22c-5 20 40 34 82 20z" fill="#8e2432"/><path d="M96 42C76 14 40 8 32 22c-4 12 30 22 64 20z" fill="#4a0d17"/><path d="M90 46C66 52 40 66 30 82l22-4 6 6c8-16 22-28 38-34z" fill="#7a1c29"/></g><g class="sa-petlja"><path d="M104 42c26-40 76-44 82-20 5 20-40 34-82 20z" fill="#a52d3d"/><path d="M104 42c20-28 56-34 64-20 4 12-30 22-64 20z" fill="#5a111d"/><path d="M110 46c24 6 50 20 60 36l-22-4-6 6c-8-16-22-28-38-34z" fill="#8e2432"/></g></svg>';

/** Mala pozivnica s trakom: na karti i na zadnjem rješenju. Jedini poziv na ekranu. */
export function poziv(f: FazaVrha, otvori: () => void): HTMLElement {
  const e = html<HTMLButtonElement>(`<button type="button" class="sa-poziv"><span class="sa-poziv-traka">${MASNA}</span><span class="sa-poziv-tekst"><small>${POZIVNICA.stigla}</small><b>${FAZE_VRHA[f].na}</b></span></button>`);
  e.onclick = otvori;
  return e;
}

/** Velika pozivnica: zlatotisak i traka koja se razveže. */
export function pozivnica(f: FazaVrha, satovi: Satovi, o: { dolazim: () => void; kasnije: () => void }): HTMLElement {
  const t = FAZE_VRHA[f];
  const e = html(`<div class="sa-pozivnica"><span class="sa-poz-znak">${ZNAK_FAZE[f]}</span><h2>${POZIVNICA.naslov}</h2><p class="sa-poz-na">${t.na}</p><p class="sa-poz-opis">${t.opis}</p>
    <button type="button" class="sa-poz-traka"><i></i><i></i>${MASNA}<b>${POZIVNICA.dolazim}</b></button><button type="button" class="sa-tiho">${POZIVNICA.kasnije}</button></div>`);
  const traka = nadji<HTMLButtonElement>(e, '.sa-poz-traka');
  nadji(e, '.sa-tiho').onclick = o.kasnije;
  traka.onclick = () => {
    e.inert = true;
    cujno('makaze');
    const ms = mirno() ? 0 : 420;
    const petlje = traka.querySelectorAll('.sa-petlja');
    const pola = traka.querySelectorAll('i');
    const pusti = { duration: 420, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' } as const;
    [-1, 1].forEach((s, n) => {
      pokreni(petlje[n]!, [{ transform: 'none', opacity: 1 }, { transform: `translate(${s * 46}px, 34px) rotate(${s * 46}deg) scale(.7)`, opacity: 0 }], pusti);
      pokreni(pola[n]!, [{ transform: 'none' }, { transform: `translate(${s * 105}%, 20px) rotate(${s * 9}deg)` }], pusti);
    });
    pokreni(nadji(traka, 'b'), [{ transform: 'none' }, { transform: 'scale(1.14)', offset: 0.35 }, { transform: 'none' }], { duration: 300 });
    satovi.za(ms, o.dolazim);
  };
  return e;
}

/** Saglasni su: rečenica s jednom velikom zapetom, zaokružena, i pečat preko svega. Papir ode sam. */
export function saglasnost(s: Stanje): HTMLElement {
  const [prije, zapeta, poslije] = SJEDNICA.recenica;
  return html(`<div class="sa-saglasnost"><i></i><i></i><div class="sa-sagl-list"><p class="sa-sagl-tekst">${prije}<b class="sa-zarez">${zapeta}</b> ${poslije}</p>
    <svg class="sa-sagl-krug" viewBox="0 0 120 120" aria-hidden="true"><path d="M58 8C22 8 6 34 9 62c3 30 26 50 56 47 30-2 49-24 46-54C108 26 88 6 50 14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>
    <span class="sa-sagl-ruka">${SJEDNICA.izmjena}</span><strong class="sa-odobreno">${SJEDNICA.naslov}</strong><p class="sa-sagl-javno">${SJEDNICA.saopcenje[s.pecata % SJEDNICA.saopcenje.length]!}</p></div></div>`);
}
export function proslavi(e: HTMLElement, satovi: Satovi): void {
  pokreni(nadji(e, '.sa-zarez'), [{ transform: 'translateY(-240px) scale(2.4) rotate(-40deg)', opacity: 0 }, { transform: 'translateY(10px) scale(1.2)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 320, easing: 'cubic-bezier(.5,0,.7,1)', fill: 'backwards' });
  for (const k of ['.sa-sagl-krug', '.sa-sagl-ruka']) pokreni(nadji(e, k), [{ transform: 'rotate(-30deg) scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: k.endsWith('krug') ? 900 : 1120, easing: 'ease-out', fill: 'backwards' });
  udari(nadji(e, '.sa-odobreno'), nadji(e, '.sa-sagl-list'), satovi, 1500, -9);
}

/** Naslovna strana sutrašnjih novina: doleti vrteći se, kao u starom filmu. */
export function novine(dalje: () => void): HTMLElement {
  const e = html(`<div class="sa-novine"><b class="sa-nov-glava">${IZBORI.novine}</b><small>${IZBORI.izdanje}</small><h2>${IZBORI.naslov}</h2>
    <figure><span class="sa-nov-slika">${STOLICA}</span><figcaption>${IZBORI.slika}</figcaption></figure><h3>${IZBORI.podnaslov}</h3><div class="sa-nov-stupci"><i></i><i></i></div>
    <button type="button" class="sa-tipka">${IZBORI.dugme}</button></div>`);
  nadji(e, '.sa-tipka').onclick = dalje;
  return e;
}
export function doletiNovine(e: HTMLElement): void {
  cujno('novine');
  pokreni(e, [{ transform: 'rotate(-900deg) scale(.06)', opacity: 0 }, { transform: 'rotate(-420deg) scale(.4)', opacity: 1, offset: 0.35 }, { transform: 'rotate(4deg) scale(1.05)', offset: 0.86 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'backwards' });
}

const ovjera = (mjesto: string, otisak: string): string =>
  `<button type="button" class="sa-ovjera"><span class="sa-mp"><i>${mjesto}</i>${otisak}</span><span class="sa-izjava-pecat">${PECAT}</span></button>`;

/** Koalicioni sporazum: dva partnera, jedna rečenica o posljedicama i mjesto za pečat. */
export function sporazum(partneri: readonly Partner[], satovi: Satovi, o: { potpisano: () => void; nazad: () => void }): HTMLElement {
  const e = html(`<div class="sa-nalog sa-sporazum"><small>${SPORAZUM.mali}</small><h2>${SPORAZUM.naslov}</h2><p class="sa-spor-tekst">${SPORAZUM.tekst}</p>
    <ul>${partneri.map((p) => `<li><span><b>${LIDER[p.lider].ime}</b>${LIDER[p.lider].stranka ?? ''}</span><span><small>${SPORAZUM.resor}</small>${SALTERI_TEKST[p.resor].kratko}</span></li>`).join('')}</ul>
    <p class="sa-spor-posljedica">${SPORAZUM.posljedica}</p>${ovjera(SPORAZUM.mjesto, OVJERENO('sporazum'))}<button type="button" class="sa-tiho">${SPORAZUM.nazad}</button></div>`);
  nadji(e, '.sa-tiho').onclick = o.nazad;
  nadji(e, '.sa-ovjera').onclick = () => {
    e.inert = true;
    ovjeri(e, satovi, () => {}, o.potpisano);
  };
  return e;
}

/** Rješenje o penziji: brojke karijere, igračev pečat i odbijenica, jer fali jedan papir. */
export function penzija(s: Stanje, satovi: Satovi, dalje: () => void): HTMLElement {
  const k = s.karijera;
  const uspjeha = [k.pecati, ...k.prosli].reduce((z, m) => z + Object.values(m).reduce((x, p) => x + p.length, 0), 0);
  const rodbine = SALTERI.reduce((z, id) => z + s.salteri[id].zaposleni, 0);
  const redovi: readonly (readonly [string, number])[] = [[PENZIJA.mandati, s.mandat], [PENZIJA.pecati, k.pecata], [PENZIJA.uspjeh, uspjeha], [PENZIJA.stele, k.stele], [PENZIJA.rodbina, rodbine]];
  const e = html(`<div class="sa-nalog sa-penzija"><small>${PENZIJA.mali}</small><h2>${PENZIJA.naslov}</h2><ul>${redovi.map(([ime, n]) => `<li><span>${ime}</span><b>${novac(n)}</b></li>`).join('')}</ul>
    ${ovjera(PENZIJA.mjesto, '')}<strong class="sa-odobreno sa-odbijeno" hidden>${PENZIJA.odbijeno}</strong><div class="sa-fali" hidden><p>${PENZIJA.fali}</p><button type="button" class="sa-tipka">${PENZIJA.dugme}</button></div></div>`);
  const pecat = nadji<HTMLButtonElement>(e, '.sa-ovjera');
  nadji(e, '.sa-tipka').onclick = dalje;
  pecat.onclick = () => {
    pecat.disabled = true;
    const odbijeno = nadji(e, '.sa-odbijeno');
    const fali = nadji(e, '.sa-fali');
    ovjeri(e, satovi, () => (odbijeno.hidden = false), () => {
      fali.hidden = false;
      cujno('list');
      pokreni(fali, [{ transform: 'translateY(-60px) rotate(-14deg) scale(1.2)', opacity: 0 }, { transform: 'translateY(3px) rotate(-2deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-in' });
    });
  };
  return e;
}

/** Ime resora za vizitkartu i pločicu na stolu. */
export const resorIme = (ponuda: readonly Partner[], l: LiderId): string => {
  const p = ponuda.find((x) => x.lider === l);
  return p ? SALTERI_TEKST[p.resor].kratko : '';
};
