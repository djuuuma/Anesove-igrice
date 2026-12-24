/**
 * Ikona kovanice od 1 KM (srebrna) ili 2 KM (mesingani prsten, srebrna sredina): pojednostavljeno lice
 * prave kovanice, čitljivo i na 15 px. Bez prelaza boja, jer bi se njihovi `id` ponavljali na stranici.
 */
export const kmIkona = (dvije: boolean): string => {
  const [rub, polje, sjaj] = dvije ? ['#8d671c', '#d8ab45', '#f6dd94'] : ['#7f8790', '#c3c9ce', '#f3f5f6'];
  return '<svg viewBox="-1.04 -1.04 2.08 2.08" aria-hidden="true">'
    + `<circle r="1.02" fill="${rub}"/><circle r=".93" fill="${polje}"/>`
    + (dvije ? '<circle r=".7" fill="#8d8f8c"/><circle r=".66" fill="#d3d7da"/>' : '')
    + `<path d="M-.83 .1A.84 .84 0 0 1 .1 -.83" fill="none" stroke="${sjaj}" stroke-width=".1" stroke-linecap="round"/>`
    + '<g fill="#2b333d" font-family="Arial,Helvetica,sans-serif" font-weight="700" text-anchor="middle">'
    + `<text y=".24" font-size="${dvije ? 0.98 : 1.18}">${dvije ? 2 : 1}</text>`
    + `<text y="${dvije ? 0.53 : 0.63}" font-size="${dvije ? 0.3 : 0.38}">KM</text></g></svg>`;
};
