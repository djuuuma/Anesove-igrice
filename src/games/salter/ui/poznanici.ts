import type { MjestoId } from '../ugovor';
import { BIJELO, crta, fotografija, lice, mrlja, nos, ODIJELO, oko, PORTRET, SIJEDA, sjenke, TAMNA, usi, vrat } from './portreti';

const T = '#241a13';

/** Službene fotografije poznanika (plan §5), isti studio kao za radnike. Svi su izmišljeni. */
export const PORTRET_POZNANIKA: Readonly<Record<MjestoId, string>> = {
  vares: PORTRET.sabina,

  // Šešir, zastavica za grupu i kristal oko vrata. Priča i dok ga slikaju.
  visoko: fotografija(`<path d="M96 144V30" stroke="#e9dfca" stroke-width="3.400"/><path d="M96 14c9 6 15-3 24 3v24c-9-6-15 3-24-3z" fill="#7d3b2c"/><path d="M103 34l6-11 6 12z" fill="#efe5cf"/>
${vrat(14, 105)}<path d="M2 144C4 120 20 112 43 107L60 126L77 107C100 112 116 120 118 144Z" fill="#a59779"/><path d="M43 107L60 127L47 135L32 113ZM77 107L60 127L73 135L88 113Z" fill="#d5c8a8"/>${crta('M22 124v20M98 124v20M18 134h16M86 134h16', 1.3, 0.45)}<path d="M50 113L60 134L70 113" fill="none" stroke="#4c4032" stroke-width="1.500"/><path d="M60 128l5 7-5 8-5-8z" fill="#f7f3e6" stroke="${T}" stroke-width="1"/><path d="M60 128v15" stroke="#8d8069" stroke-width=".8"/>
${usi(28, 70, 7)}${lice(29, 21, 32, 106)}${sjenke(29, 106)}<path d="M31 58C30 48 34 42 40 40h40c6 2 10 8 9 18l-5 9-2-14H38l-2 14z" ${TAMNA}/><path d="M8 48C22 38 40 41 60 41S98 38 112 48C104 56 84 52 60 52S16 56 8 48Z" fill="#b9a67e"/><path d="M8 48C22 38 40 41 60 41S98 38 112 48C104 56 84 52 60 52S16 56 8 48Z" fill="none" stroke="${T}" stroke-opacity=".45" stroke-width="1.200"/><path d="M32 43C32 18 44 11 60 14C76 11 88 18 88 43C72 47 48 47 32 43Z" fill="#cdbb92"/><path d="M32 43C32 40 32 37 32.500 35c18 4 37 4 55 0c.5 2 .5 5 .5 8c-16 4-40 4-56 0Z" fill="#4a3c2c"/>${crta('M52 15c4 5 12 5 16 0M40 22c-2 4-3 8-3 11', 1.300, 0.4)}
${oko(47, 69, 0.05, 0.4, 1.04)}${oko(74, 69, 0.05, 0.4, 1.04)}${crta('M38 59c5-4 11-4 16 0M67 58c5-4 11-3 16 1', 2.500)}${nos(84, 1)}<path d="M50 91c6 2 14 2 21 0c1 9-4 13-10 13s-11-5-11-13Z" fill="#3a241c"/><path d="M52 92.500c6 1.500 12 1.500 17 0c0 3-2 4-8 4s-8-1-9-4Z" fill="#fffdf6"/>${crta('M44 85c-3 4-3 8-1 12M77 85c3 4 3 8 1 12', 1.200, 0.45)}`),

  // Naočale na glavi, zlatne naušnice i ključ od svih apartmana.
  neum: fotografija(`<path d="M22 80C10 58 16 16 58 12C104 9 110 54 98 82C100 98 94 106 86 106H34C24 106 18 96 22 80Z" ${SIJEDA}/><path d="M22 80C10 58 16 16 58 12C104 9 110 54 98 82C100 98 94 106 86 106H34C24 106 18 96 22 80Z" fill="#6a4a30" fill-opacity=".5"/>${crta('M26 70c-6 12 2 18-2 30M34 40c-14 14-2 24-10 36M92 66c8 12-2 18 4 30M86 38c14 12 4 24 12 34M40 24c12-8 30-8 42 2', 1.700, 0.5, '#e4d6b8')}
${vrat(13, 105)}<path d="M4 144C6 122 24 113 44 109C52 122 68 122 76 109C96 113 114 122 116 144Z" fill="#e2d8c2"/><g fill="#8d5a48">${[[20, 130], [38, 124], [56, 136], [80, 126], [98, 134], [70, 142], [30, 141]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.600"/><circle cx="${x}" cy="${y}" r="1.700" fill="#f7eed8"/>`).join('')}</g>
${usi(27, 69)}<circle cx="32" cy="83" r="5" fill="none" stroke="#f7e7b8" stroke-width="2.400"/><circle cx="88" cy="83" r="5" fill="none" stroke="#d8c48c" stroke-width="2.400"/>${lice(28, 20, 28, 104)}${sjenke(28, 104)}<path d="M30 60C28 34 46 26 60 27C76 26 92 36 90 60C86 48 76 42 62 44C48 42 34 46 30 60Z" fill="#7d6249"/>
<path d="M30 36c9-6 19-5 27-1h6c8-4 18-5 27 1c1 10-5 15-13 15c-8 0-13-5-14-12h-6c-1 7-6 12-14 12c-8 0-14-5-13-15Z" fill="#17110d"/><path d="M36 37c5-3 11-2 15 0l-9 10c-4-1-6-5-6-10ZM69 37c5-3 11-2 15 0l-9 10c-4-1-6-5-6-10Z" fill="#fff" fill-opacity=".3"/>
${oko(47, 68, 0.3, -0.2)}${oko(73, 68, 0.3, -0.2)}${crta('M37 59c5-4 12-4 17-1M66 58c5-3 12-3 17 1', 1.700)}${nos(82, 0.86)}<path d="M49 92c4-3 8-3 11-1c3-2 7-2 11 1c-4 7-18 7-22 0Z" fill="#6e2f28"/><path d="M51 92.500c6 1.500 12 1.500 18 0c-3 3-15 3-18 0Z" fill="#fffaf0"/>${crta('M44 86c-2 3-2 7 0 10M76 86c2 3 2 7 0 10', 1.200, 0.45)}<circle cx="47" cy="88" r="1.300" fill="${T}"/>
<g fill="none" stroke="#e8d79c" stroke-width="2.600"><circle cx="97" cy="117" r="5"/><path d="M97 122l3 15m0-3l5-1m-6-3l4-1"/></g>`),

  // Kecelja, brk i čaša prema svjetlu. Oko mu je kao vaga.
  trebinje: fotografija(`${vrat(18, 107)}<path d="M0 144C1 121 18 113 41 109H79C102 113 119 121 120 144Z" ${BIJELO}/><path d="M30 112l8 32h44l8-32-9-2-4 14H43l-4-14z" fill="#4b3b2e"/>${crta('M43 124h34', 1.400, 0.5, '#d8ccb4')}
<path d="M28 74C24 54 28 46 34 44L36 80C31 82 29 80 28 74ZM92 74C96 54 92 46 86 44L84 80C89 82 91 80 92 74Z" ${SIJEDA}/>${usi(32, 71, 8)}${lice(32, 28, 22, 109)}${sjenke(32, 109)}<ellipse cx="50" cy="35" rx="14" ry="8" fill="#fff" fill-opacity=".45" transform="rotate(-22 50 35)"/>${crta('M44 48c10-3 22-3 32 0', 1.200, 0.35)}
${oko(45, 68, 0.75, 0.6, 0.94)}${oko(75, 68, 0.12, 0.6, 1.04)}<path d="M34 60c5-7 14-6 20-1l-1 4c-6-4-13-4-18 1zM86 56c-5-8-14-6-20 0l1 4c6-5 13-5 18 0z" ${SIJEDA} stroke="#7a705f" stroke-width=".8"/>${mrlja('M50 82c0-7 5-10 10-10s10 3 10 10c0 7-20 7-20 0Z', 0.18, '#7e2f22')}${nos(85, 1.38)}
<path d="M60 91C48 87 36 92 30 86C30 100 48 105 60 99C72 105 90 100 90 86C84 92 72 87 60 91Z" ${SIJEDA} stroke="#6d6454" stroke-width="1"/>${crta('M40 93l-2 5M48 93l-1 6M72 93l1 6M80 93l2 5', 1, 0.45)}${crta('M52 104c5 2 11 2 16 0', 1.700, 0.7)}
<path d="M92 92h22c2 14-2 23-9 24v18h8v3H93v-3h8v-18c-7-1-11-10-9-24Z" fill="#fff" fill-opacity=".34" stroke="#fff" stroke-opacity=".8" stroke-width="1.300"/><path d="M92.500 101h21c-.5 9-4 14-10.500 14s-10-5-10.500-14Z" fill="#4b1218"/><path d="M96 95v12" stroke="#fff" stroke-width="2" stroke-opacity=".8"/>`),

  // Motka iza ramena, prugasta majica i vrat kao stub mosta.
  'banja-luka': fotografija(`<path d="M104 0L82 144" stroke="#b08d5a" stroke-width="7"/><path d="M102 0L80 144" stroke="#e2c792" stroke-width="2"/>${vrat(21, 106)}
<path d="M0 144C0 118 16 110 39 108C46 120 74 120 81 108C104 110 120 118 120 144Z" fill="#cdb797"/><path d="M22 144C21 128 28 116 37 109C46 125 74 125 83 109C92 116 99 128 98 144Z" fill="#f4eddd"/>${[126, 134, 142].map((y) => crta(`M24 ${y}c22 6 50 6 72 0`, 4, 0.9, '#3c4a63')).join('')}${crta('M10 128c4 6 5 11 5 16M110 128c-4 6-5 11-5 16', 1.500, 0.4)}
${usi(31, 68, 7)}${lice(32, 28, 26, 108)}${sjenke(32, 108)}<path d="M29 60C26 34 42 20 60 20C80 20 95 34 91 60C88 48 84 42 80 38C66 42 52 42 40 38C35 43 31 50 29 60Z" ${TAMNA}/>${crta('M44 34C50 26 62 24 74 28M52 38c6-5 14-6 22-4', 1.400, 0.5, '#a3937f')}
${oko(46, 66, 0.35, -0.3)}${oko(74, 66, 0.35, -0.3)}${crta('M36 57c5-3 12-4 17 0M67 57c5-4 12-3 17 0', 3.200)}${nos(82, 1.12)}<path d="M29 74C30 98 44 110 60 110C76 110 90 98 91 74C88 84 82 88 76 88C70 85 50 85 44 88C38 88 32 84 29 74Z" ${TAMNA} fill-opacity=".86"/><path d="M48 94c8 3 16 3 24 0c-3 6-21 6-24 0Z" fill="#a4695a"/>${crta('M48 94c8 2.500 16 2.500 24 0', 1.300, 0.8)}${crta('M36 90l3 8M46 101l2 6M60 102v6M74 101l-2 6M84 90l-3 8', 1, 0.45, '#93836f')}`),

  // Fotografiju je odobrio samo rukav.
  sarajevo: fotografija(`<path d="M0 0h120v40H0z" fill="#5c5040"/><path d="M0 40h120" stroke="#2b221a" stroke-width="3"/>${crta('M0 34h120M0 12h120', 1.200, 0.35, '#c9bca5')}<path d="M34 40h52v5H34z" fill="#1c140e"/>
<path d="M42 0h36l5 58H37z" ${ODIJELO}/>${crta('M50 0l-3 56M70 0l4 56', 1.300, 0.4)}<circle cx="76" cy="46" r="1.900" fill="#d8cdb8"/><circle cx="76" cy="38" r="1.900" fill="#d8cdb8"/><path d="M38 56h44l1 11H37z" fill="#fbf7ec"/><circle cx="76" cy="61.500" r="3" fill="#f7e7b8" stroke="${T}" stroke-width=".8"/>
<path d="M41 67h38c3 8 4 15 2 23c-1 6-5 9-9 8c-2 3-6 3-8 1c-1 2-2 2-3 1l-1 22c0 5-8 5-9 0l-2-26c-5 1-8-3-9-10c-1-7-1-13 1-19Z" fill="url(#sa-pk)"/>${crta('M61 80l0 20M70 80l2 16M50 78c0 8 0 12 1 18M52 118c2 1 4 1 6 0', 1.400, 0.5)}${mrlja('M66 68c6 10 8 22 4 30c6 0 10-6 11-14c0-6 0-11-2-16Z', 0.22)}
<path d="M10 128l92-6 6 22H8z" fill="#f4ecd6"/>${crta('M22 134l50-3M24 140l34-2', 1.500, 0.45)}<circle cx="88" cy="134" r="8" fill="none" stroke="#5a4b7e" stroke-width="1.800"/>`),
};
