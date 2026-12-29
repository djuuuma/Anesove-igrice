/** Ploča na kraju partije ili izazova. Tekst dolazi iz igre, nikad od igrača. */
export interface Dugme {
  tekst: string;
  klik(): void;
}
export interface SadrzajPanela {
  naslov: string;
  /** Gotov HTML ispod naslova. */
  html: string;
  glavno: Dugme;
  ostala: readonly Dugme[];
}

export function panel({ naslov, html, glavno, ostala }: SadrzajPanela): HTMLElement {
  const el = document.createElement('section'), h = document.createElement('h2'), u = document.createElement('div'), red = document.createElement('div');
  el.className = 'kl-panel';
  h.textContent = naslov;
  h.tabIndex = -1;
  u.innerHTML = html;
  const dugme = (d: Dugme, klasa: string) => {
    const b = document.createElement('button');
    b.className = klasa;
    b.textContent = d.tekst;
    b.onclick = () => d.klik();
    return b;
  };
  red.className = 'kl-panel-dno';
  red.append(...ostala.map((d) => dugme(d, 'kl-link')));
  el.append(h, u, dugme(glavno, 'kl-glavno'), red);
  // čitač ekrana pročita ishod; fokus ne skače na dugme da ga slučajan dodir tastature ne pritisne
  requestAnimationFrame(() => h.focus({ preventScroll: true }));
  return el;
}
