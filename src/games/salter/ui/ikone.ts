import type { NabavkaId, PecatUspjeha } from '../ugovor';

/**
 * Crteži okvira: štampani kao u starom robnom katalogu (malo boja, tamna kontura, raster umjesto sjenke).
 * Raster `#sa-raster` je jednom u `DEFINICIJE`, koje okvir stavi u DOM prije ostalog.
 */
const T = '#2a1a10';
const D = '#8f5936';
const DS = '#bd8653';
const Z = '#6b8872';
const ZT = '#3f5a4a';
const M = '#c39a4a';
const MS = '#ecd08a';
const P = '#f7eed8';
const PS = '#dccaa2';
const L = '#4b3a8c';
const C = '#b3261e';
const S = '#8b8f8a';
const SS = '#c6c9c0';

export const DEFINICIJE = `<svg class="sa-defs" width="0" height="0" aria-hidden="true"><defs>
<pattern id="sa-raster" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="1.5" cy="1.5" r=".82" fill="${T}" fill-opacity=".34"/></pattern>
<pattern id="sa-linije" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)"><path d="M0 1.2h2.4" stroke="${T}" stroke-opacity=".3" stroke-width=".7"/></pattern>
</defs></svg>`;

const R = 'fill="url(#sa-raster)" stroke="none"';
const slika = (sirina: number, visina: number, crtez: string, klase = '') =>
  `<svg class="sa-crtez ${klase}" viewBox="0 0 ${sirina} ${visina}" fill="none" stroke="${T}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${crtez}</svg>`;

/** Drška pečata na (x, y) = sredina donjeg ruba; `r` je mjera. */
const pecat = (x: number, y: number, r: number, drska: string, svjetlo: string, prsten = M) => `<g transform="translate(${x} ${y}) scale(${r})">
<path d="M-7-15c0-7-9-9-9-20a16 15 0 0 1 32 0c0 11-9 13-9 20z" fill="${drska}"/><path d="M3-50a15 15 0 0 1 13 15c0 11-9 13-9 20H1c0-9 9-12 8-22-.4-6-2-10-6-13z" ${R}/>
<path d="M-10-39c1-5 4-7 8-8" stroke="${svjetlo}" stroke-width="3"/><path d="M-9-16H9v5H-9z" fill="${prsten}"/><path d="M-22-11h44l2 8h-48z" fill="${drska}"/><path d="M4-11h18l2 8H4z" ${R}/><path d="M-22-3h44v4h-44z" fill="${L}"/></g>`;

const NABAVKA_CRTEZ: Readonly<Record<NabavkaId, string>> = {
  'gumeni-pecat': `<path d="M14 66h50" stroke-width="1"/>${pecat(47, 62, 1.02, D, '#eac39a')}<path d="M73 24l6-4M75 33h8M72 42l6 4" stroke-width="1.6"/>`,
  jastucic: `<path d="M14 40l12-26h52l8 26z" fill="${SS}"/><path d="M22 36l8-17h42l5 17z" fill="${P}"/><path d="M34 24h30M32 29h34" stroke-width="1"/>
<path d="M10 42h78v20a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="${S}"/><path d="M17 46h64v11H17z" fill="${L}"/><path d="M50 46h31v11H50z" ${R}/><path d="M22 49h20" stroke="#9d8fd4" stroke-width="2"/><path d="M10 60h78" stroke-width="1"/>`,
  'drugi-printer': `<path d="M28 8h38v22H28z" fill="${P}"/><path d="M34 14h26M34 19h26M34 24h15" stroke-width="1.1"/><path d="M12 30h72a4 4 0 0 1 4 4v22H8V34a4 4 0 0 1 4-4z" fill="${SS}"/><path d="M50 30h34a4 4 0 0 1 4 4v22H50z" ${R}/>
<path d="M22 46h52l6 22H16z" fill="${P}"/><path d="M28 54h40M27 60h28" stroke-width="1.1"/><circle cx="76" cy="38" r="2.6" fill="${Z}"/><circle cx="68" cy="38" r="2.6" fill="${C}"/><path d="M14 38h18" stroke-width="2.4"/>`,
  samomastilni: `<path d="M26 66V26a10 10 0 0 1 10-10h24a10 10 0 0 1 10 10v40" fill="${ZT}"/><path d="M52 16h8a10 10 0 0 1 10 10v40H52z" ${R}/><path d="M32 30h32v22H32z" fill="${P}"/><path d="M37 36h22M37 41h22M37 46h12" stroke-width="1.2"/>
<path d="M36 16V9a3 3 0 0 1 3-3h18a3 3 0 0 1 3 3v7" fill="${S}"/><path d="M20 58h56v8H20z" fill="${T}"/><path d="M24 68h48" stroke="${L}" stroke-width="3"/><path d="M82 20c5 5 5 13 0 18m0 0l1-6m-1 6l-6-1" stroke-width="1.6"/>`,
  stolice: `<path d="M34 6h28a5 5 0 0 1 5 6l-4 24H33L29 12a5 5 0 0 1 5-6z" fill="${Z}"/><path d="M50 6h12a5 5 0 0 1 5 6l-4 24H50z" ${R}/><path d="M26 40h44a4 4 0 0 1 0 9H26a4 4 0 0 1 0-9z" fill="${ZT}"/><path d="M48 49v12M48 61L28 67M48 61l20 6M48 61v7" stroke-width="2.6"/>
<g fill="${S}"><circle cx="27" cy="70" r="3.6"/><circle cx="48" cy="71" r="3.6"/><circle cx="69" cy="70" r="3.6"/></g><path d="M8 60h10M4 66h12M10 54h6" stroke-width="1.4"/>`,
  'pecat-datum': `${pecat(34, 62, 0.94, T, '#8b7a6a', S)}<g transform="rotate(-5 70 40)"><path d="M54 26h34v26H54z" fill="${P}"/><path d="M54 26h34v8H54z" fill="${C}"/><path d="M61 23v6M81 23v6" stroke-width="2.2"/></g>
<text x="70.500" y="49" font-family="Georgia,serif" font-weight="700" font-size="14" fill="${T}" stroke="none" text-anchor="middle" transform="rotate(-5 70 40)">25</text>`,
  'uzmi-broj': `<path d="M24 10h32a6 6 0 0 1 6 6v36H18V16a6 6 0 0 1 6-6z" fill="${C}"/><path d="M42 10h14a6 6 0 0 1 6 6v36H42z" ${R}/><circle cx="40" cy="25" r="8" fill="${P}"/><path d="M40 20v7M37 25l3 3 3-3" stroke-width="1.6"/><path d="M26 42h28" stroke-width="3"/><path d="M36 52v16M44 52v16M28 69h24" stroke-width="2.4"/>
<path d="M46 43c14 0 16 14 30 12l4 14c-18 3-20-12-34-12z" fill="${P}"/><text x="66" y="65" font-family="Georgia,serif" font-weight="700" font-size="10.500" fill="${T}" stroke="none" text-anchor="middle" transform="rotate(9 66 65)">847</text>`,
  'pecat-obje-ruke': `<g transform="rotate(-15 30 60)">${pecat(29, 62, 0.84, D, '#eac39a')}</g><g transform="rotate(15 67 60)">${pecat(68, 62, 0.84, C, '#f0a79f')}</g><path d="M48 14v8M39 17l3 6M57 17l-3 6" stroke-width="1.6"/>`,
  klima: `<path d="M8 16h80a3 3 0 0 1 3 3v15a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8V19a3 3 0 0 1 3-3z" fill="${P}"/><path d="M48 16h40a3 3 0 0 1 3 3v15a8 8 0 0 1-8 8H48z" ${R}/><path d="M14 35h68" stroke-width="2.6"/><path d="M14 24h22" stroke-width="1.1"/><circle cx="80" cy="24" r="2.200" fill="${Z}"/>
<path d="M24 50c-4 5 4 8 0 14M48 50c-4 5 4 8 0 18M72 50c-4 5 4 8 0 14" stroke="${ZT}" stroke-width="2"/>`,
  'mesingani-pecat': `<path d="M12 66h72" stroke-width="1"/>${pecat(48, 63, 1.08, M, '#fff3cf', MS)}<path d="M80 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM17 28l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="${MS}" stroke-width="1.100"/>`,
  skeniranje: `<path d="M12 34L64 8l16 6" fill="${SS}"/><path d="M12 34L64 8l16 7v6L18 38z" fill="${S}"/><path d="M8 38h80v24a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" fill="${SS}"/><path d="M50 38h38v24a4 4 0 0 1-4 4H50z" ${R}/><path d="M18 42h54v7H18z" fill="${MS}"/><path d="M28 34l-6-12M40 33l-2-15M53 33l3-13" stroke="${M}" stroke-width="2"/>
<path d="M16 58h26" stroke-width="2.400"/><circle cx="78" cy="57" r="2.600" fill="${Z}"/>`,
  'hidraulicni-pecat': `<path d="M14 6h68v9H14zM14 62h68v9H14z" fill="${S}"/><path d="M50 6h32v9H50zM50 62h32v9H50z" ${R}/><path d="M20 15v47M76 15v47" stroke-width="5"/><path d="M20 15v47M76 15v47" stroke="${SS}" stroke-width="2"/><path d="M38 15h20v17H38z" fill="${C}"/><path d="M48 15h10v17H48z" ${R}/><path d="M44 32h8v10h-8z" fill="${SS}"/><path d="M32 42h32v8H32z" fill="${D}"/><path d="M33 50h30v4H33z" fill="${L}"/>
<circle cx="69" cy="27" r="7.500" fill="${P}"/><path d="M69 27l4-4M69 22v1" stroke-width="1.600"/><path d="M38 22c-10 0-8 14-15 14" stroke-width="2"/>`,
  'nova-zgrada': `<path d="M8 66h80" stroke-width="2.200"/><path d="M48 14h34v52H48z" fill="#9fb7b4"/><path d="M48 14h34v52H48z" ${R}/><path d="M48 24h34M48 34h34M48 44h34M48 54h34M59 14v52M70 14v52" stroke-width="1"/><path d="M12 66V32l19-13 19 13v34z" fill="${PS}"/><path d="M12 32l19-13 19 13" stroke-width="2.600"/>
<path d="M18 38h7v10h-7zM37 38h7v10h-7z" fill="${D}"/><path d="M27 66V52h8v14" fill="${T}"/><path d="M14 58l6-4M44 34l4 5M29 30l4 4" stroke-width="1.100"/>`,
  fondovi: `<path d="M26 50v20M70 50v20" stroke-width="3"/><path d="M8 8h80v44H8z" fill="#33507f"/><path d="M48 8h40v44H48z" ${R}/><g fill="${MS}" stroke="none">${Array.from({ length: 12 }, (_, i) => `<circle cx="${(28 + Math.cos((i * Math.PI) / 6) * 12).toFixed(1)}" cy="${(30 + Math.sin((i * Math.PI) / 6) * 12).toFixed(1)}" r="1.900"/>`).join('')}</g>
<path d="M48 19h32M48 26h32M48 33h22M48 40h28" stroke="${P}" stroke-width="2"/><path d="M78 66h10v4H78z" fill="${DS}"/>`,
  'e-uprava': `<path d="M20 6h56a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" fill="${PS}"/><path d="M50 6h26a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H50z" ${R}/><path d="M23 13h50v31H23z" fill="${ZT}"/><path d="M29 36h38" stroke="${P}" stroke-width="4"/><path d="M29 36h11" stroke="${M}" stroke-width="4"/><path d="M29 21h16M29 27h24" stroke="#b9d2bf" stroke-width="1.600"/>
<path d="M38 54h20l3 7H35z" fill="${S}"/><path d="M10 62h76v8H10z" fill="${PS}"/><path d="M16 66h52" stroke-width="1.400" stroke-dasharray="3 2"/>`,
};

export const nabavkaCrtez = (id: NabavkaId): string => slika(96, 76, NABAVKA_CRTEZ[id]);

/* ───────────── sitni znakovi ───────────── */

export const ZNAK = {
  /** Strelica na putnom nalogu, isprekidana kao cesta. */
  put: '<svg viewBox="0 0 48 16" class="sa-put" aria-hidden="true"><path d="M2 8h34" fill="none" stroke="currentColor" stroke-width="2.600" stroke-dasharray="6 4"/><path d="M34 2l10 6-10 6" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linejoin="round"/></svg>',
  /** Strelica za izlaz i nazad. */
  nazad: '<svg viewBox="0 0 24 24" class="sa-znak" aria-hidden="true"><path d="M14.500 5L8 12l6.500 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  spajalica: '<svg viewBox="0 0 24 60" class="sa-spajalica" aria-hidden="true"><path d="M7 16v30a5 5 0 0 0 10 0V11a7 7 0 0 0-14 0v34" fill="none" stroke="#6d6f6c" stroke-width="2.600" stroke-linecap="round"/><path d="M7.600 16v30a5 5 0 0 0 10 0V11a7 7 0 0 0-14 0" fill="none" stroke="#eef0ec" stroke-width=".9" stroke-linecap="round"/></svg>',
} as const;

/** Okrugli otisak: tekst po krugu piše „ŠALTER · ANESOVE IGRICE“ (nikad tekst pravog pečata, plan §2). */
export function otisak(id: string, mjesto: string, sredina: string): string {
  return `<svg class="sa-otisak" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="sa-krug-${id}" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0"/></defs>
<g fill="none" stroke="currentColor"><circle cx="60" cy="60" r="56" stroke-width="3.400"/><circle cx="60" cy="60" r="51.500" stroke-width="1.100"/><circle cx="60" cy="60" r="35" stroke-width="1.100"/></g>
<text fill="currentColor" font-family="Arial,sans-serif" font-weight="700" font-size="10.600" letter-spacing=".6"><textPath href="#sa-krug-${id}" textLength="262" lengthAdjust="spacing">ŠALTER · ANESOVE IGRICE · ${mjesto.toUpperCase()} ·</textPath></text>${sredina}</svg>`;
}

export const ZNAK_USPJEHA: Readonly<Record<PecatUspjeha, string>> = {
  zeleni: '<path d="M44 61l12 12 21-27" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
  plavi: '<circle cx="60" cy="61" r="18" fill="none" stroke="currentColor" stroke-width="4.500"/><path d="M60 49v12l8 6M53 36h14" fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round"/>',
  crveni: '<path d="M60 38l6.500 14.500 15.500 1.700-11.600 10.500 3.300 15.400L60 72.200 46.300 80.100l3.300-15.400L38 54.200l15.500-1.700z" fill="currentColor"/>',
};

export const pecatUspjeha = (p: PecatUspjeha, mjesto: string): string => otisak(p, mjesto, ZNAK_USPJEHA[p]);
