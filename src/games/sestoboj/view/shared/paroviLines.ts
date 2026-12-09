/**
 * Parovi: linije između spojenih parova (SVG `.sb-par-lines` preko table `.sb-par-board`).
 * Lijevi pojam nosi `data-to` (indeks desnog) i `data-by` (ko je spojio, `none` = niko);
 * boju daje `ownerCls`. Zadnji promašaj (`miss`) se crta kao crvena linija koja „pukne“.
 */
export function drawParoviLines(
  root: ParentNode,
  miss: { l: number; r: number } | null,
  ownerCls: (by: string) => string,
) {
  const board = root.querySelector<HTMLElement>('.sb-par-board');
  const svg = board?.querySelector<SVGSVGElement>('.sb-par-lines');
  if (!board || !svg) return;
  const b = board.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
  let html = '';
  const lineBetween = (lEl: Element, rEl: Element, cls: string) => {
    const lr = lEl.getBoundingClientRect();
    const rr = rEl.getBoundingClientRect();
    const x1 = lr.right - b.left - 2;
    const y1 = lr.top - b.top + lr.height / 2;
    const x2 = rr.left - b.left + 2;
    const y2 = rr.top - b.top + rr.height / 2;
    return `<line class="${cls}" pathLength="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`;
  };
  // Pregled: sve linije se crtaju odjednom kad se tačni parovi poslože.
  const allFresh = board.dataset.fresh === '1';
  for (const el of board.querySelectorAll<HTMLElement>('.sb-par-l[data-to]')) {
    const rEl = board.querySelector<HTMLElement>(`.sb-par-r[data-r="${el.dataset.to}"]`);
    if (!rEl) continue;
    const fresh = allFresh || el.classList.contains('hit') ? 'fresh' : '';
    const who = el.dataset.by === 'none' ? 'none' : ownerCls(el.dataset.by ?? '');
    html += lineBetween(el, rEl, `${who} ${fresh}`);
  }
  // Promašaj u igri: crvena linija do pogrešnog pojma, koja „pukne“ i padne.
  if (miss && !board.classList.contains('sb-par-board-sum')) {
    const lEl = board.querySelector(`.sb-par-l[data-l="${miss.l}"]`);
    const rEl = board.querySelector(`.sb-par-r[data-r="${miss.r}"]`);
    if (lEl && rEl) html += lineBetween(lEl, rEl, 'snap');
  }
  svg.innerHTML = html;
}
