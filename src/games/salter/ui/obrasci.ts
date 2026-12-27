import { MJESTA, SALTERI, type Izracun, type MjestoId, type PecatUspjeha, type Stanje } from '../ugovor';
import { KOALICIONO_PRAVILO } from '../data/koalicija';
import { CELNICI, izvjestajRuze, KARTA, KOALICIJA_DODAJE, KOALICIJA_NALOG, KRAJ, MJESTA_TEKST, NALOG, NATPIS, PECATI_USPJEHA, POVRATAK, POZNANICI, SATIRA, zadatakCrvenog } from '../tekst';
import { cijena, MINUTA, novac, uz, vrijeme, ZAPOSLENI } from './brojevi';
import { cujno } from './cujno';
import { html, mirno, nadji, pokreni, type Satovi } from './dom';
import { otisak, pecatUspjeha, ZNAK, ZNAK_USPJEHA } from './ikone';
import { PORTRET_POZNANIKA } from './poznanici';
import { predmet } from './predmeti';

const REDOM: readonly PecatUspjeha[] = ['zeleni', 'plavi', 'crveni'];

/** Pečat kojim se ovjerava papir: isti onakav kakav igrača čeka na stolu. */
export const PECAT = `<svg class="sa-rucni-pecat" viewBox="0 0 120 190" aria-hidden="true"><path d="M60 4c21 0 35 15 35 34 0 15-9 24-15 34-5 9-7 21-6 36H46c1-15-1-27-6-36-6-10-15-19-15-34C25 19 39 4 60 4Z" fill="url(#sa-go)"/><path d="M38 26c4-9 12-13 20-13" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round"/><path d="M53 74c-3 9-4 19-4 30" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="4" stroke-linecap="round"/>
<path d="M42 104h36v13H42z" fill="url(#sa-gm)"/><path d="M16 134c0-12 12-18 28-18h32c16 0 28 6 28 18v24H16z" fill="url(#sa-go)"/><path d="M22 138c2-9 10-14 22-15" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="4" stroke-linecap="round"/><path d="M13 158h94v13H13z" fill="url(#sa-gm)"/><path d="M17 171h86v9H17z" fill="#37297a"/></svg>`;

/** Pečat udari na papir: `e` je otisak, `papir` poskoči. */
export function udari(e: Element, papir: Element, satovi: Satovi, kad: number, nagib = -11): void {
  if (mirno()) return;
  pokreni(e, [{ transform: `rotate(${nagib - 16}deg) scale(3)`, opacity: 0 }, { transform: `rotate(${nagib}deg) scale(.92)`, opacity: 1, offset: 0.64 }, { transform: `rotate(${nagib}deg)`, opacity: 1 }], { delay: kad, duration: 220, easing: 'ease-in', fill: 'backwards' });
  satovi.za(kad + 135, () => {
    if (!papir.isConnected) return;
    cujno('pecat');
    pokreni(papir, [{ transform: 'none' }, { transform: `translateY(5px) rotate(${Math.random() < 0.5 ? 0.7 : -0.7}deg)` }, { transform: 'none' }], { duration: 170 });
  });
}

/**
 * Igrač sam ovjeri papir: pečat iz ugla dođe do `.sa-mp`, udari i odleti. `udario` je čas udarca, a `gotovo` kad se otisak
 * vidio dovoljno dugo.
 */
export function ovjeri(papir: HTMLElement, satovi: Satovi, udario: () => void, gotovo: () => void): void {
  const p = nadji(papir, '.sa-izjava-pecat');
  for (const a of p.getAnimations()) a.cancel();
  // Od ugla lista do sredine mjesta za pečat.
  const mp = nadji(papir, '.sa-mp');
  const dx = Math.round(mp.offsetLeft + mp.offsetWidth / 2 - p.offsetLeft - p.offsetWidth / 2);
  pokreni(p, [
    { transform: 'rotate(9deg)', easing: 'ease-out' }, { transform: `translate(${dx}px, -96px) rotate(5deg)`, offset: 0.2, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: `translate(${dx}px, -44px) rotate(-3deg)`, offset: 0.32 }, { transform: `translate(${dx}px, -44px) rotate(-3deg)`, offset: 0.48, easing: 'cubic-bezier(.3,.6,.4,1)' },
    { transform: 'translate(20px, -120px) rotate(14deg)', offset: 0.8, opacity: 1 }, { transform: 'translate(150px, -170px) rotate(24deg)', opacity: 0 }], { duration: 820, fill: 'forwards' });
  satovi.za(262, () => {
    cujno('pecat');
    papir.classList.add('sa-ovjerena');
    udario();
    pokreni(papir, [{ transform: 'none' }, { transform: 'translateY(6px) rotate(-.8deg)' }, { transform: 'none' }], { duration: 170 });
  });
  satovi.za(1450, gotovo);
}

/** Otisak igračevog pečata na ovjerenom papiru. */
export const OVJERENO = (id: string): string =>
  otisak(id, 'ovjereno', '<path d="M26 47h68v26H26z" fill="#f7efdb" stroke="currentColor" stroke-width="3"/><text x="60" y="65.500" font-family="Arial,sans-serif" font-weight="700" font-size="14" fill="currentColor" text-anchor="middle" letter-spacing=".5">OVJERENO</text>');

/** Prvi papir u igri: igrač izjavu ovjeri sam, pa usput nauči i šta se ovdje radi. */
export function izjava(satovi: Satovi, gotovo: () => void): HTMLElement {
  const e = html(`<button type="button" class="sa-izjava"><small>${SATIRA.obrazac}</small><h2>${SATIRA.naslov}</h2><span class="sa-izjava-tekst">${SATIRA.glavno}</span>
    <span class="sa-mp"><i>${SATIRA.mjesto}</i>${OVJERENO('izjava')}</span><span class="sa-izjava-pecat">${PECAT}</span></button>`);
  let udario = false;
  e.onclick = () => {
    if (udario) return;
    udario = true;
    ovjeri(e, satovi, () => {}, gotovo);
  };
  return e;
}

/** Cedulja tetke Ruže, pritisnuta fildžanom. */
export function povratak(o: { sati: number; zarada: number; hrpa: number }, gotovo: () => void): HTMLElement {
  const e = html(`<div class="sa-cedulja"><span class="sa-krug-kafe"></span><p>${izvjestajRuze(o.sati)}</p>${o.zarada > 0 ? `<p class="sa-zarada">+${novac(o.zarada)} <small>KM</small></p>` : ''}${o.hrpa > 0 ? `<p>${POVRATAK.hrpa}</p>` : ''}<p class="sa-potpis">${POVRATAK.potpis}</p>
    <span class="sa-cedulja-kafa">${predmet('kafa')}</span><button type="button" class="sa-tipka">${POVRATAK.dugme}</button></div>`);
  nadji(e, '.sa-tipka').onclick = gotovo;
  return e;
}

/** Natpis na lancu ispod table: ko je na čelu i kraj radnog vremena. Ispod vise karta i album, kad u njima ima šta. */
export function natpis(s: Stanje, o: { izlaz: () => void; karta: (() => void) | null; album: () => void }): HTMLElement {
  const m = MJESTA_TEKST[s.mjesto];
  const c = CELNICI[s.mjesto];
  const e = html(`<div class="sa-natpis-vrata"><span class="sa-lanac"></span><span class="sa-lanac sa-lanac-desno"></span><div class="sa-emajl"><small>${m.uprava}</small><b>${NATPIS.radi}</b><p>${c.funkcija}<strong>${c.ime}</strong></p><button type="button" class="sa-tipka">${NATPIS.kraj}</button></div>
    <div class="sa-ispod-natpisa">${o.karta ? `<button type="button" class="sa-okvir-dugme sa-na-kartu">${KARTA.otvori}</button>` : ''}<button type="button" class="sa-okvir-dugme sa-u-album">${KARTA.album}</button></div></div>`);
  if (o.karta) nadji(e, '.sa-na-kartu').onclick = o.karta;
  nadji(e, '.sa-u-album').onclick = o.album;
  nadji(e, '.sa-tipka').onclick = () => {
    const t = nadji(e, '.sa-emajl');
    cujno('vrata');
    if (mirno()) {
      o.izlaz();
      return;
    }
    const a = pokreni(t, [{ transform: 'perspective(700px) rotateX(0)' }, { transform: 'perspective(700px) rotateX(-90deg)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
    void a.finished.then(() => {
      t.classList.add('sa-zatvoreno');
      t.innerHTML = `<b>${NATPIS.zatvoreno}</b><p>${NATPIS.sutra}</p>`;
      a.cancel();
      const b = pokreni(t, [{ transform: 'perspective(700px) rotateX(90deg)' }, { transform: 'perspective(700px) rotateX(-14deg)', offset: 0.6 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      return b.finished.then(() => window.setTimeout(o.izlaz, 380));
    }).catch(() => {});
  };
  return e;
}

/** Rješenje o premještaju: tri mjesta za pečat, slika onoga ko ide s igračem i jedno dugme, na kartu. Na zadnjem je umjesto dugmeta pozivnica. */
export function rjesenje(s: Stanje, karta: () => void, poziv: HTMLElement | null): HTMLElement {
  const m = MJESTA_TEKST[s.mjesto];
  const zadnje = s.mjesto === MJESTA[MJESTA.length - 1];
  const ljudi = SALTERI.reduce((z, id) => z + s.salteri[id].zaposleni, 0);
  const stele = REDOM.filter((p) => s.uspjeh.includes(p)).reduce((z, p) => z + PECATI_USPJEHA[p].stele, 0);
  const e = html(`<div class="sa-rjesenje"><small>${m.uprava}</small><h2>${KRAJ.naslov}</h2><p>${zadnje ? KRAJ.zadnje : KRAJ.tekst(m.dalje)}</p>
    <div class="sa-tri-pecata">${REDOM.map((p) => {
      const ima = s.uspjeh.includes(p);
      return `<figure class="sa-u-${p} ${ima ? 'sa-ima' : ''}"><span class="sa-mp"><i>M. P.</i>${ima ? pecatUspjeha(p, m.ime) : ''}</span><figcaption>${ima ? `+${PECATI_USPJEHA[p].stele}` : PECATI_USPJEHA[p].nema}</figcaption></figure>`;
    }).join('')}</div>
    <p class="sa-ukupno">${KRAJ.stele} <b>${stele}</b></p><p class="sa-obrazlozenje">${KRAJ.obrazlozenje(novac(s.pecata), uz(ljudi, ZAPOSLENI), vrijeme(s.igranoMs))}</p>
    ${poznanik(s.mjesto)}<button type="button" class="sa-tipka">${KRAJ.dugme}</button></div>`);
  const tipka = nadji(e, '.sa-tipka');
  tipka.onclick = karta;
  if (poziv) tipka.replaceWith(poziv);
  return e;
}

/** Fotografija poznanika prikačena uz papir. */
const poznanik = (m: MjestoId): string =>
  `<div class="sa-poznanik"><span class="sa-foto">${PORTRET_POZNANIKA[m]}${ZNAK.spajalica}</span><p><b>${NALOG.ide}: ${POZNANICI[m].ime}.</b> ${POZNANICI[m].daje}</p></div>`;

/**
 * Putni nalog: kuda, šta se tamo traži (tri reda, tri pečata) i jedno dugme. Pečat koji igrač već ima je
 * otisnut. Iz mjesta koje nije završeno pita jednom rečenicom, jer tamo sve počinje ispočetka.
 */
export function nalog(s: Stanje, i: Izracun, m: MjestoId, satovi: Satovi, put: () => void): HTMLElement {
  const t = MJESTA_TEKST[m];
  const { cilj, rokPlavogMs, crveni } = i.uslovi[m];
  const ima = s.karijera.pecati[m] ?? [];
  const gotovo = s.uspjeh.includes('zeleni');
  const red: Readonly<Record<PecatUspjeha, string>> = { zeleni: NALOG.zaradite(cijena(cilj)), plavi: NALOG.rok(uz(rokPlavogMs / 60_000, MINUTA)), crveni: zadatakCrvenog(crveni) };
  const e = html(`<div class="sa-nalog"><small>${NALOG.broj(MJESTA.indexOf(m) + 1)}</small><h2>${NALOG.naslov}</h2>
    <p class="sa-ruta">${m === s.mjesto ? '' : `<span>${MJESTA_TEKST[s.mjesto].ime}</span>${ZNAK.put}`}<b>${t.ime}</b></p><p class="sa-nalog-opis">${t.opis}</p>${s.mandat > 1 ? `<p class="sa-nalog-koalicija"><span>${KOALICIJA_NALOG}</span><b>${KOALICIJA_DODAJE[KOALICIONO_PRAVILO[m]]}</b></p>` : ''}
    <ul>${REDOM.map((p) => `<li class="sa-u-${p} ${ima.includes(p) ? 'sa-ima' : ''}"><span class="sa-pecatic">${otisak(`n-${p}`, '', ZNAK_USPJEHA[p])}</span><span>${red[p]}</span></li>`).join('')}</ul>
    <p class="sa-nalog-napomena ${gotovo ? '' : 'sa-pazi'}">${gotovo ? NALOG.ostaje : NALOG.prekid}</p><button type="button" class="sa-tipka">${m === s.mjesto ? NALOG.ponovo : gotovo ? NALOG.put : NALOG.ipak}</button></div>`);
  const tipka = nadji<HTMLButtonElement>(e, '.sa-tipka');
  tipka.onclick = () => {
    tipka.disabled = true;
    const p = html(`<strong class="sa-odobreno">${NALOG.odobreno}</strong>`);
    e.append(p);
    udari(p, e, satovi, 0, -9);
    satovi.za(mirno() ? 0 : 620, put);
  };
  return e;
}

/** Pečati padnu na rješenje jedan po jedan. */
export function udariPecate(e: HTMLElement, satovi: Satovi): void {
  [...e.querySelectorAll('.sa-tri-pecata .sa-ima .sa-otisak')].forEach((o, n) => udari(o, e, satovi, 640 + n * 620, [-11, 7, -5][n]));
}
