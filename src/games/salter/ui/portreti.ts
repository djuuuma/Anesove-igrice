import type { RadnikId } from '../ugovor';

/**
 * Službene fotografije radnika: crno-bijele, iz foto-studija, svjetlo slijeva. Prelivi su jednom u
 * `PORTRET_DEFS` (okvir ih stavi u DOM). Koordinate su 120 × 144; sredina lica je oko (60, 66).
 */
const T = '#241a13';

export const PORTRET_DEFS = `
<radialGradient id="sa-pf" cx=".36" cy=".3" r=".95"><stop offset="0" stop-color="#cfc5b0"/><stop offset=".6" stop-color="#9d917d"/><stop offset="1" stop-color="#5f5547"/></radialGradient>
<radialGradient id="sa-pk" cx=".34" cy=".34" r=".86"><stop offset="0" stop-color="#f6eddb"/><stop offset=".52" stop-color="#dfd0b5"/><stop offset=".82" stop-color="#b49f82"/><stop offset="1" stop-color="#85705a"/></radialGradient>
<linearGradient id="sa-pv" x1="0" x2="1"><stop offset="0" stop-color="#b7a285"/><stop offset=".55" stop-color="#8f7a61"/><stop offset="1" stop-color="#67543f"/></linearGradient>
<linearGradient id="sa-pt" x1="0" x2="1" y2=".3"><stop offset="0" stop-color="#5d5147"/><stop offset=".45" stop-color="#3a3029"/><stop offset="1" stop-color="#1e1712"/></linearGradient>
<linearGradient id="sa-ps" x1="0" x2="1" y2=".3"><stop offset="0" stop-color="#f1ece1"/><stop offset=".5" stop-color="#c3bbac"/><stop offset="1" stop-color="#807767"/></linearGradient>
<linearGradient id="sa-po" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#8b8071"/><stop offset=".5" stop-color="#665c4f"/><stop offset="1" stop-color="#3c342b"/></linearGradient>
<linearGradient id="sa-pb" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#fbf7ec"/><stop offset=".6" stop-color="#ddd3bf"/><stop offset="1" stop-color="#a59a85"/></linearGradient>
<linearGradient id="sa-psj" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#1c0f05" stop-opacity="0"/><stop offset="1" stop-color="#1c0f05" stop-opacity=".42"/></linearGradient>`;

const KOZA = 'fill="url(#sa-pk)"';
export const TAMNA = 'fill="url(#sa-pt)"';
export const SIJEDA = 'fill="url(#sa-ps)"';
export const ODIJELO = 'fill="url(#sa-po)"';
export const BIJELO = 'fill="url(#sa-pb)"';
export const crta = (d: string, w = 1.6, o = 1, boja = T) => `<path d="${d}" fill="none" stroke="${boja}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const mrlja = (d: string, o: number, boja = '#3b2715') => `<path d="${d}" fill="${boja}" fill-opacity="${o}"/>`;

/** Lice: `w` pola širine u jagodicama, `j` pola širine vilice, `t` vrh čela, `b` brada. */
export const lice = (w: number, j: number, t: number, b: number) => {
  const m = t + (b - t) * 0.46;
  return `<path d="M60 ${t}C${60 + w * 0.8} ${t} ${60 + w + 1} ${t + 14} ${60 + w} ${m}C${60 + w - 1} ${m + 16} ${60 + j + 2} ${b - 9} ${60 + j * 0.62} ${b - 3}C${60 + j * 0.3} ${b + 0.6} ${60 - j * 0.3} ${b + 0.6} ${60 - j * 0.62} ${b - 3}C${60 - j - 2} ${b - 9} ${60 - w + 1} ${m + 16} ${60 - w} ${m}C${60 - w - 1} ${t + 14} ${60 - w * 0.8} ${t} 60 ${t}Z" ${KOZA}/>`;
};
export const usi = (w: number, y: number, r = 6) =>
  `<ellipse cx="${60 - w - 1}" cy="${y}" rx="${r * 0.62}" ry="${r}" ${KOZA}/><ellipse cx="${60 + w + 1}" cy="${y}" rx="${r * 0.62}" ry="${r}" fill="#8d7860"/>${crta(`M${60 - w - 2} ${y - 3}q-2 3 1 6`, 1, 0.5)}`;
export const vrat = (w: number, y: number) => `<path d="M${60 - w} ${y - 14}h${w * 2}v26c-${w * 0.6} 9-${w * 1.4} 9-${w * 2} 0z" fill="url(#sa-pv)"/>`;

/** `z` = koliko je kapak spušten (0–1), `g` = kuda gleda (−1…1). */
export const oko = (x: number, y: number, z = 0.2, g = 0, m = 1) =>
  `<g transform="translate(${x} ${y}) scale(${m})"><path d="M-7.500.5Q0-5.500 7.500.5Q0 5-7.500.5Z" fill="#f4eddd"/><circle cx="${g * 3}" cy="-.3" r="3" fill="#33251a"/><circle cx="${g * 3 - 1}" cy="-1.300" r=".9" fill="#fff"/>
<path d="M-8 .6Q0-6.500 8 .6Q0 ${-4.6 + z * 7} -8 .6Z" fill="#a8927a"/><path d="M-8.200 .8Q0 ${-6 + z * 6.4} 8.200 .6" fill="none" stroke="${T}" stroke-width="1.800" stroke-linecap="round"/><path d="M-6 4.600Q0 7.400 6.500 4.400" fill="none" stroke="#6b543e" stroke-opacity=".55" stroke-width="1"/></g>`;
export const nos = (y: number, s = 1, duz = 1) =>
  `<g transform="translate(60 ${y}) scale(${s} ${duz})">${mrlja('M1-16C3-8 8-2 7 3C5 6 2 6 0 5C3-1 1-9 1-16Z', 0.24)}${crta('M-5.500 2.500C-7 6-3 7 0 6.300C3 7 7 6 5.800 2.300', 1.5, 0.72)}<ellipse cx="-1" cy="1" rx="2.600" ry="3" fill="#fff" fill-opacity=".34"/></g>`;
export const sjenke = (w: number, b: number) =>
  mrlja(`M${60 + w - 1} 52C${60 + w} 74 ${60 + w * 0.7} ${b - 6} 62 ${b}C${60 + w * 0.5} ${b - 14} ${60 + w * 0.62} 70 ${60 + w - 1} 52Z`, 0.2);

export const fotografija = (sadrzaj: string) =>
  `<svg class="sa-portret" viewBox="0 0 120 144" aria-hidden="true"><path d="M0 0h120v144H0z" fill="url(#sa-pf)"/>${sadrzaj}<path d="M0 0h120v144H0z" fill="url(#sa-psj)"/></svg>`;

export const PORTRET: Readonly<Record<RadnikId, string>> = {
  // Jedina primljena preko konkursa: olovka u punđi, obrva sve zna.
  sabina: fotografija(`<ellipse cx="66" cy="17" rx="17" ry="13" ${TAMNA}/>${crta('M54 14c8-6 18-5 25 2M53 20c8-4 20-3 27 3', 1.1, 0.5, '#8f8071')}<path d="M40 8l50 17-1.500 4.500L38.500 12z" fill="#c9b387"/><path d="M40 8l-7-1 5.500 5z" fill="${T}"/>
<path d="M28 62C22 20 46 14 62 15C84 16 98 30 91 66C90 78 86 84 82 86H38C32 82 29 74 28 62Z" ${TAMNA}/>${vrat(12, 104)}
<path d="M4 144C5 120 24 112 45 108L60 122L76 108C98 112 114 120 116 144Z" ${ODIJELO}/><path d="M45 107L60 122L50 134L36 112ZM75 107L60 122L70 134L85 112Z" ${BIJELO}/>${crta('M20 124v20M100 126v18M60 124v20', 1.2, 0.5)}<circle cx="60" cy="136" r="2" fill="#d8cdb8"/>
${usi(27, 66)}${lice(28, 19, 26, 104)}${sjenke(28, 104)}<path d="M31 60C30 34 48 27 60 27C76 27 91 34 89 62C88 48 80 42 70 36C62 44 42 42 31 60Z" ${TAMNA}/>${crta('M37 46c7-9 18-7 29-13M80 40c5 4 7 9 8 15', 1.2, 0.5, '#9a8b7b')}
${oko(47, 65, 0.25, 0.25)}${oko(73, 65, 0.25, 0.25)}${crta('M38 57c4-4 11-4 16-1', 2.6)}${crta('M66 53c5-5 13-5 17 0', 2.6)}${nos(80, 0.86)}${crta('M50 91c6 3 13 3 21-2', 2.2)}${mrlja('M52 91.500c6 3 12 3 17-.8c-3 5-13 6-17 .8Z', 0.4)}${crta('M71 89c2-1 3-2 3-4', 1.2, 0.6)}`),

  // Trajna, lančić na naočalama, biseri. Zna kad ste rođeni.
  ruza: fotografija(`<g ${SIJEDA} stroke="#6d6454" stroke-opacity=".5" stroke-width="1">${[[34, 36, 13], [46, 24, 14], [62, 19, 15], [78, 25, 14], [89, 38, 13], [28, 52, 12], [94, 55, 12], [29, 69, 11], [93, 72, 11], [35, 83, 9], [87, 85, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
${vrat(14, 108)}<path d="M2 144C4 122 22 113 44 109C54 118 68 118 78 109C100 113 115 122 118 144Z" fill="#6a5a52"/><path d="M2 144C4 122 22 113 44 109C54 118 68 118 78 109C100 113 115 122 118 144Z" ${ODIJELO} fill-opacity=".55"/>
<g fill="#e9dfca">${[[22, 128], [36, 137], [90, 131], [104, 138], [76, 140], [12, 140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.400"/><circle cx="${x! + 5}" cy="${y! + 2}" r="2.400"/>`).join('')}</g>
${usi(30, 68)}${lice(31, 25, 29, 107)}${sjenke(31, 107)}<g ${SIJEDA} stroke="#6d6454" stroke-opacity=".45" stroke-width="1"><circle cx="40" cy="37" r="9"/><circle cx="53" cy="31" r="10"/><circle cx="68" cy="31" r="10"/><circle cx="81" cy="38" r="9"/></g>${crta('M36 36c3-4 7-4 9-1M49 29c4-4 8-3 9 1M64 29c4-4 9-3 10 1M78 37c3-3 6-2 7 1', 1.1, 0.4)}
${oko(46, 67, 0.1, -0.1, 0.94)}${oko(74, 67, 0.1, -0.1, 0.94)}${crta('M38 56c4-3 9-3 13-1M68 55c4-2 9-2 13 1', 2, 0.75)}<g fill="#fff" fill-opacity=".14" stroke="${T}" stroke-width="2.500"><circle cx="46" cy="68" r="11.500"/><circle cx="74" cy="68" r="11.500"/></g>${crta('M57.500 66c2-1.500 3-1.500 5 0', 2.4)}<path d="M39 62l7-4M67 62l7-4" stroke="#fff" stroke-opacity=".8" stroke-width="2" stroke-linecap="round"/>
<path d="M34.500 68C22 74 24 98 33 113M85.500 68C98 74 96 98 87 113" fill="none" stroke="#efe5cf" stroke-width="1.800" stroke-dasharray=".1 3.400" stroke-linecap="round"/>
${nos(83, 1)}<path d="M50 94c4-3 7-2 10-.6c3-1.400 6-2.400 10 .6c-5 6-15 6-20 0Z" fill="#5c3d33"/>${crta('M50 94c7 1 13 1 20 0', 1.2, 0.8)}${crta('M43 86c-3 4-3 8-1 11M77 86c3 4 3 8 1 11', 1.2, 0.4)}
<path d="M43 111c8 13 26 13 35 0" fill="none" stroke="#fbf5e6" stroke-width="5.200" stroke-dasharray=".1 5.600" stroke-linecap="round"/>`),

  // „Samo da završim ovo.“ Brkovi stariji od kancelarije.
  senad: fotografija(`${vrat(18, 108)}<path d="M0 144C1 122 18 113 40 109L60 124L80 109C102 113 118 122 120 144Z" ${BIJELO}/><path d="M53 122h14l4 22H49z" ${ODIJELO}/><path d="M53 121l7-3 7 3-3 8h-8z" fill="#4c4338"/>${crta('M50 134l18 6M52 128l16 5', 2, 0.6, '#cfc3ab')}<path d="M40 108L59 123L48 131L33 113ZM80 108L61 123L72 131L87 113Z" fill="#fffaf0"/>${crta('M24 122v22M96 122v22', 1, 0.3)}<path d="M84 128h16v16H84z" fill="#d3c8b2"/><path d="M88 122v9M93 122v9" stroke="${T}" stroke-width="2.400"/>
<path d="M27 76C20 48 30 38 38 36L36 84C31 84 28 82 27 76ZM93 76C100 48 90 38 82 36L84 84C89 84 92 82 93 76Z" ${TAMNA}/>${usi(33, 70, 7.500)}${lice(33, 29, 23, 109)}${sjenke(33, 109)}<ellipse cx="49" cy="36" rx="13" ry="7" fill="#fff" fill-opacity=".42" transform="rotate(-24 49 36)"/>${crta('M41 29c12-8 28-8 39 1M44 25c10-6 22-6 32 0', 1.1, 0.5)}${crta('M43 47c10-3 24-3 34 0M46 42c9-2 19-2 28 0', 1, 0.3)}
${oko(45, 66, 0.72, 0)}${oko(75, 66, 0.72, 0)}${crta('M35 55c5-3 12-3 17 0M68 55c5-3 12-3 17 0', 3.4)}${mrlja('M37 71c5 6 12 6 16 0c-2 9-14 10-16 0ZM67 71c4 6 11 6 16 0c-2 10-14 9-16 0Z', 0.2)}${nos(83, 1.3)}
<path d="M60 88C51 85 38 87 33 98C42 101 54 99 60 95C66 99 78 101 87 98C82 87 69 85 60 88Z" ${TAMNA}/>${crta('M44 90l-4 7M51 89l-2 8M69 89l2 8M76 90l4 7M58 89l-1 6M63 89l1 6', 1, 0.5, '#93836f')}${crta('M52 102c5 2 11 2 16 0', 1.6, 0.7)}${crta('M42 112c10 8 26 8 36 0', 1.6, 0.45)}`),

  // Naočale na čelu i u januaru, košulja otkopčana do statuta.
  zoran: fotografija(`${vrat(17, 106)}<path d="M0 144C2 120 20 112 42 107L60 140L78 107C100 112 118 120 120 144Z" fill="#cdbfa5"/><path d="M0 144C2 120 20 112 42 107L60 140L78 107C100 112 118 120 120 144Z" fill="none" stroke="#6f614e" stroke-opacity=".5" stroke-width="3" stroke-dasharray="9 7"/><path d="M42 106L60 141L44 134L31 112ZM78 106L60 141L76 134L89 112Z" fill="#e9dec7"/><path d="M47 112c6 12 20 12 26 0" fill="none" stroke="#f7e7b8" stroke-width="2.600" stroke-dasharray="3 1.500"/><path d="M57 121h6v9h-6z" fill="#f7e7b8"/>
<path d="M30 70C24 36 38 16 62 16C86 16 96 36 90 70L84 72L82 44H38L36 72Z" ${TAMNA}/>${usi(30, 68, 7)}${lice(31, 25, 26, 107)}${sjenke(31, 107)}<path d="M29 52C28 26 46 15 63 15C82 15 94 28 91 52C86 40 76 34 60 34C46 34 34 40 29 52Z" ${TAMNA}/>${crta('M36 38C44 24 58 19 66 19M44 34C52 24 64 21 74 21M58 32C66 24 76 24 84 30', 1.500, 0.55, '#a59581')}
<path d="M31 44c8-5 18-4 25 0l2 1h4l2-1c7-4 17-5 25 0c0 9-5 13-12 13c-8 0-12-5-13-11h-8c-1 6-5 11-13 11c-7 0-12-4-12-13Z" fill="#17110d"/><path d="M36 45c5-2 11-2 15 0l-9 9c-4-1-6-4-6-9ZM69 45c5-2 11-2 15 0l-9 9c-4-1-6-4-6-9Z" fill="#fff" fill-opacity=".26"/>
${oko(46, 70, 0.38, 0.5)}${oko(74, 70, 0.38, 0.5)}${crta('M37 62c5-3 10-3 15 0M68 61c5-4 11-3 15 0', 3)}${nos(86, 1.05)}${mrlja('M31 78C32 98 48 109 60 109C74 109 88 97 89 78C84 88 76 87 70 88C64 85 56 85 50 88C44 87 36 88 31 78Z', 0.3)}<g fill="${T}" fill-opacity=".5">${Array.from({ length: 46 }, (_, i) => `<circle cx="${(36 + ((i * 37) % 49)).toFixed(0)}" cy="${(92 + ((i * 23) % 15)).toFixed(0)}" r=".7"/>`).join('')}</g>
${crta('M49 97c8 2 15 1 23-5', 2.400)}${crta('M72 92c2-1 3-3 3-5', 1.300, 0.6)}<path d="M66 96l7-3" stroke="#f4eddd" stroke-width="1.600"/>`),

  // Parcele pamti po kruškama. Kapa se ne skida ni u matičnoj knjizi.
  pero: fotografija(`${vrat(14, 106)}<path d="M4 144C5 122 22 114 43 109L60 126L77 109C98 114 114 122 116 144Z" ${BIJELO}/><path d="M4 144C5 122 22 114 41 110L56 144ZM116 144C115 122 98 114 79 110L64 144Z" ${ODIJELO}/>${crta('M14 126l26 16M22 119l22 20M106 126l-26 16M98 119l-22 20', 1.200, 0.3, '#d8ccb4')}<circle cx="60" cy="134" r="1.800" fill="${T}"/>
${usi(29, 70, 8.500)}${lice(29, 21, 30, 107)}${sjenke(29, 107)}<path d="M31 60c-2 8-1 14 2 20l3-18zM89 60c2 8 1 14-2 20l-3-18z" ${SIJEDA}/>
<path d="M22 46C20 22 44 12 64 13C88 14 102 26 98 44C94 49 78 46 60 46C44 46 30 50 22 46Z" fill="#594e42"/><path d="M22 46C20 22 44 12 64 13C88 14 102 26 98 44C94 49 78 46 60 46C44 46 30 50 22 46Z" ${ODIJELO} fill-opacity=".6"/><path d="M20 46C34 38 70 38 88 46C84 54 72 52 58 52C42 52 28 56 20 46Z" fill="#372e26"/>${crta('M36 22l10 20M52 16l5 24M70 15l-1 25M86 21l-7 20M28 32c20-7 46-7 68 0', 1, 0.35, '#c9bca5')}<circle cx="62" cy="14" r="3" fill="#372e26"/>
${oko(46, 69, 0.62, -0.3, 0.9)}${oko(74, 69, 0.62, -0.3, 0.9)}<path d="M35 61c4-6 13-6 18-1l-1 4c-5-3-12-3-16 1zM85 61c-4-6-13-6-18-1l1 4c5-3 12-3 16 1z" ${SIJEDA} stroke="#7a705f" stroke-width=".8"/>${nos(85, 1.42, 1.1)}
${crta('M38 74l-7 3M38 71l-7-1M82 74l7 3M82 71l7-1', 1.100, 0.5)}${crta('M43 84c-3 5-2 9 1 13M77 84c3 5 2 9-1 13', 1.400, 0.5)}${crta('M49 98c7-2 15-2 22 0', 2.200)}${crta('M53 103c5 1 9 1 14 0', 1.100, 0.5)}${mrlja('M36 86c6 14 14 21 24 21s18-7 24-21c-2 6-8 8-14 7c-6-2-14-2-20 0c-6 1-12-1-14-7Z', 0.13, '#5d5040')}`),

  // Na terenu. Na slici je onaj ko je na poslu: sako.
  adnan: fotografija(`<path d="M0 118h120v26H0z" fill="#4d4337"/><path d="M0 118h120" stroke="#2b221a" stroke-width="2"/>${crta('M8 20h36v26H8zM13 40l9-12 7 8 5-5 7 9', 1.200, 0.3)}
<path d="M56 100h8v30h-8z" fill="#2c241d"/><path d="M36 138l24-10 24 10" fill="none" stroke="#2c241d" stroke-width="5" stroke-linecap="round"/><path d="M30 100h60c6 0 6 12 0 12H30c-6 0-6-12 0-12Z" fill="#39302a"/>
<path d="M42 28C50 22 70 22 78 28C94 31 101 37 103 50L108 100C108 104 100 106 94 104L90 74L92 112H28L30 74L26 104C20 106 12 104 12 100L17 50C19 37 26 31 42 28Z" ${ODIJELO}/><path d="M44 27C52 34 68 34 76 27L70 24H50Z" fill="#1d1713"/><path d="M44 27L60 76L42 60L46 53L36 46ZM76 27L60 76L78 60L74 53L84 46Z" fill="#7d7263"/><path d="M60 76v36" stroke="#1d1713" stroke-width="1.600"/>${crta('M30 74l-2-22M90 74l2-22', 1.400, 0.5)}<circle cx="64" cy="84" r="2.200" fill="#1d1713"/><circle cx="64" cy="98" r="2.200" fill="#1d1713"/><path d="M72 62h16v3H72z" fill="#2b231c"/><path d="M76 54l3 9M81 53l1 10" stroke="#e9dfca" stroke-width="2.400"/>
<path d="M37 88h15v2.500H37zM68 88h15v2.500H68z" fill="#2b231c"/><path d="M44 20c4-5 28-5 32 0" fill="none" stroke="#2c241d" stroke-width="4" stroke-linecap="round"/>`),

  // Nabavio 400 heftalica. Osmijeh je bio u cijeni.
  dario: fotografija(`${vrat(14, 105)}<path d="M0 144C1 116 16 109 42 106L60 128L78 106C104 109 119 116 120 144Z" fill="#8d8273"/><path d="M0 144C1 116 16 109 42 106L60 128L78 106C104 109 119 116 120 144Z" ${ODIJELO} fill-opacity=".45"/><path d="M42 106L60 128L52 144H44L30 118ZM78 106L60 128L68 144H76L90 118Z" fill="#a89c8a"/><path d="M46 106L60 126L74 106L70 144H50Z" ${BIJELO}/><path d="M55 121h10l5 23H50z" fill="#54483d"/>${crta('M53 131l13 5M52 138l15 5', 2.200, 0.75, '#d9cdb5')}<path d="M55 120l5-2 5 2-2 7h-6z" fill="#3b3129"/>
${usi(27, 66)}${lice(28, 20, 27, 105)}${sjenke(28, 105)}<path d="M31 62C27 40 32 26 38 24L36 14L46 20L49 8L57 18L64 6L69 18L79 9L80 21L90 17L86 29C93 40 92 52 89 62C88 52 86 46 82 40C70 42 50 42 39 38C34 44 32 52 31 62Z" ${TAMNA}/>${crta('M42 34l2-10M52 35l1-14M62 35l3-16M72 35l5-13M81 36l4-9', 1.600, 0.6, '#a3937f')}
${oko(47, 63, 0, 0.1, 1.05)}${oko(73, 63, 0, 0.1, 1.05)}${crta('M38 53c5-4 11-4 16-1M66 52c5-3 11-3 16 1', 2.400)}${nos(78, 0.92)}<path d="M46 86c8 3 20 3 29 0c-2 11-8 14-14 14s-13-4-15-14Z" fill="#3a241c"/><path d="M48 87.500c8 2.500 17 2.500 25 0c-1 5-3 6-12 6s-12-1-13-6Z" fill="#fffdf6"/>${crta('M54 88v5M60 89v5M66 88v5', 0.800, 0.35)}<path d="M63 88l2 4-3-1z" fill="#fff"/>
${crta('M34 78C36 94 48 104 60 105C74 104 85 94 87 78', 2.800, 0.5)}${crta('M57 101v4M60 101v4M63 101v4', 1.600, 0.6)}<path d="M89 58c5 0 6 5 5 11l-9 15-2-1 6-14z" fill="#1a1410"/><circle cx="92" cy="63" r="1.500" fill="#fff"/>`),

  // Vrata Kabineta: kosa kao tvrđava, naočale kao pitanje.
  mira: fotografija(`<path d="M26 70C14 34 30 2 62 3C94 4 106 36 94 70C94 82 90 88 86 88H34C30 88 26 80 26 70Z" ${TAMNA}/>${crta('M32 60C24 30 42 12 60 11M40 52C34 28 50 18 64 17M88 58C98 32 82 14 66 11M80 50C88 32 76 20 66 18', 1.600, 0.5, '#9c8b78')}
${vrat(12, 104)}<path d="M6 144C7 121 24 113 45 108H75C96 113 112 121 114 144Z" ${ODIJELO}/><path d="M46 96c8 5 20 5 28 0l3 16c-9 7-25 7-34 0Z" fill="#776b5c"/>${crta('M46 101c9 5 19 5 28 0M45 107c10 6 20 6 31 0', 1.200, 0.45)}<circle cx="86" cy="126" r="6" fill="#f3e7c4"/><circle cx="86" cy="126" r="3" fill="#4b4036"/><path d="M80 126h12M86 120v12" stroke="#c7b68c" stroke-width="1"/>
${usi(26, 68)}<circle cx="33" cy="78" r="2.800" fill="#fbf5e6"/><circle cx="87" cy="78" r="2.800" fill="#d8ccb4"/>${lice(27, 17, 28, 104)}${sjenke(27, 104)}<path d="M32 58C32 36 42 28 58 27C78 26 89 38 88 60C84 46 76 42 64 41C52 40 38 44 32 58Z" ${TAMNA}/>${crta('M38 46c8-9 22-10 34-8', 1.300, 0.5, '#9c8b78')}
${oko(47, 68, 0.5, 0)}${oko(73, 68, 0.5, 0)}${crta('M38 56c4-5 11-6 16-3M66 53c5-3 12-2 16 3', 1.800)}<path d="M31 59L56 64C57 73 54 77 46 77C38 77 34 72 31 59ZM89 59L64 64C63 73 66 77 74 77C82 77 86 72 89 59Z" fill="#fff" fill-opacity=".1" stroke="${T}" stroke-width="2.600" stroke-linejoin="round"/>${crta('M56 65c3-2 5-2 8 0', 2.400)}<path d="M39 65l7 2" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>
${nos(83, 0.84, 0.95)}<path d="M52 92c3-2 6-2 8-1c2-1 5-1 8 1c-4 3-12 3-16 0Z" fill="#55352d"/>${crta('M50 92.500c7-1 13-1 20 0', 1.300, 0.8)}${crta('M46 86c-2 3-2 6-1 8M74 86c2 3 2 6 1 8', 1, 0.4)}<circle cx="70" cy="86" r="1.200" fill="${T}"/>`),
};
