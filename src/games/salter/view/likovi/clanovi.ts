import type { ClanId } from '../../ugovor';
import { kora, pramen, type Glava } from './glava';
import { K } from './kosti';
import type { OpisLika } from './lik';
import { bojaHex, glatko, mat, mix, zvono, type Modelar } from './modelar';
import { dugme, okoVrata, rever, rukavi, sake, sloj, vrat, type Trup } from './odjeca';
import { lajsna, odijelo } from './odijelo';
import { pisanje, pisi, srkne, Stvar } from './pokreti';
import { list, soljica } from './rekviziti';
import { naStolu, poza, type Zivot } from './zivot';

/**
 * Tri člana Predsjedništva na sjednici. Frizura, nakit i odijelo su prema javnim fotografijama, a lice je
 * crtano kao i svima ostalima. Svi imaju iste predmete, iste pokrete i iste izraze: razlika je samo u
 * tome kako izgledaju. Šala je u sjednici (zapeta, kafa, papir), nikad u osobi.
 */

/* ───────────── predmeti na stolu ───────────── */

/** Značka BiH na reveru: plavo polje, žuti trougao. */
function znackaBih(m: Modelar, t: Trup, fi = -0.54, y = 1.9) {
  const M = t.na(fi, y, 0.235).multiply(mat(0, 0, 0, 0, 0, 0, 1.4));
  m.kvadar('papir', 0.2, 0.12, 0.03, 0.012, { boja: '#20418c', kost: K.grudi, m: M });
  m.ploha('papir', 1, 1, (u, v, q) => {
    q.x = mix(-0.035, 0.065, u);
    q.y = 0.052 - v * u * 0.104;
    q.z = 0.019;
  }, { boja: '#f0c22e', kost: K.grudi, m: M, okreni: true });
}

/** Crveno-plava olovka, osa y, sredina u ishodištu: plavi kraj piše, a crvenim se ispravlja zapeta. */
function olovkaDva(m: Modelar, kost: number) {
  for (const s of [-1, 1])
    m.tokareno('sjaj', [[0.05, 0], [0.05, 0.44], [0.046, 0.47], [0.018, 0.63], [0, 0.66]], 8, {
      boja: s < 0 ? '#25489c' : '#c0241c', kost, m: mat(0, 0, 0, s < 0 ? Math.PI : 0, 0, 0), okreni: true,
      bojar: (p, _n, c) => { if (p.y > 0.48 && p.y < 0.6) c.copy(DRVO); },
    });
}
const DRVO = bojaHex('#d9b27c');

/** Papir s velikom crvenom zapetom. */
function saglasnost(m: Modelar, kost: number) {
  list(m, kost, mat(), 1.3, 1.5, { redova: 6, debljina: 0.03 });
  m.elipsoid('papir', 0.4, 0.045, 0.5, 0.075, 0.012, 0.075, 9, 4, { boja: '#c0241c', kost });
  m.cijev('papir', [[0.44, 0.045, 0.52], [0.45, 0.045, 0.61], [0.36, 0.045, 0.7]], (t) => 0.045 * (1 - 0.8 * t), 4, 4, { boja: '#c0241c', kost }, [1, 0.3], [0, 1, 0]);
}

const VIS = 0.38;
function predmeti(m: Modelar) {
  saglasnost(m, K.naStolu);
  soljica(m, K.dodatak, mat(0, -VIS, 0, 0, Math.PI, 0, 1.15), null, '#f4ecdc', '#24508a', K.uLijevoj);
  olovkaDva(m, K.uDesnoj);
}

/* ───────────── pokreti ───────────── */

const PISE = pisanje(1, 0.5, 1.5);
const LIJEVA = naStolu(-1, 0.86, 1.5, -0.35);
const OTVORENA = poza(-1, [0.98, 0.56, 1.66], [-0.2, 0.12, 0.95], [0.35, -0.9, 0.15], 0.08, 0.12);
// Prekrštene ruke: daleko je od zelenog.
const PREKRST_L = poza(-1, [-0.34, 1.32, 1.46], [-1, 0.14, -0.22], [-0.15, 0.3, 0.95], 0.2, 0.25, [0.95, -0.55, 0.35]);
const PREKRST_D = poza(1, [-0.3, 0.98, 1.42], [-1, 0.1, -0.75], [-0.6, 0.25, 0.8], 0.25, 0.3, [0.95, -0.6, 0.35]);
const SAT = poza(-1, [0.42, 2.0, 1.72], [-0.95, 0.12, 0.25], [0.15, 0.75, -0.7], 0.5, 0.55, [0.9, -0.5, 0.2]);
const KUCKA = poza(1, [0.62, 2.18, 1.72], [-0.92, 0.12, 0.2], [0.1, 0.95, 0.2], -0.1, 1.25, [0.9, -0.5, 0.2]);
const ISPRAVLJA = poza(1, [0.92, 0.78, 1.62], [-0.22, -0.42, 0.95], [0.42, 0.85, 0.35], 0.55, 0.85, [0.9, -0.5, -0.2]);
const POKAZUJE = poza(-1, [0.92, 0.72, 1.5], [-0.42, -0.42, 0.85], [0.2, 0.85, 0.45], -0.02, 1.25);
const RIJEC = poza(1, [1.62, 2.85, 1.2], [0.1, 1, 0.1], [0.2, 0.1, -0.98], -0.06, 1.35, [0.9, -0.75, -0.1]);
const UZ_KAFU = poza(-1, [2.14, 0.66, 1.9], [-0.36, -0.2, 0.92], [0.88, 0.3, 0.38], 0.72, 0.85, [0.9, -0.5, 0]);
/** Papir uspravljen kao sagovornik: desna ga drži za ivicu. */
const RUKUJE = poza(1, [1.16, 1.18, 1.36], [-0.5, 0.08, 0.86], [0.8, 0.35, 0.45], 0.45, 0.5, [0.9, -0.5, 0]);

function posaoClana(z: Zivot): (dt: number) => void {
  const usta = poza(-1, [0.8, 3.22 - z.o.spusti, 1.72], [-0.78, 0.32, 0.5], [0.55, 0.05, 0.82], 0.72, 0.85, [0.85, -0.7, 0]);
  const TX = -1.56, TZ = 2.3;
  const tacna = z.kosti[K.uLijevoj]!;
  z.grupa.add(tacna);
  tacna.position.set(TX, 0.015 + VIS, TZ);
  const kafa = new Stvar(z, K.dodatak, -1, mat(TX, 0.03 + VIS, TZ), mat(0, -0.62, -0.42), true);
  const olovka = new Stvar(z, K.uDesnoj, 1, mat(0.86, 0.07, 2.32, -1.35, 0, 0.5), mat(-0.222, -0.594, 0.066, 0.72, 0, -0.12));
  const papir = z.kosti[K.naStolu]!;
  let zatvoren = false;
  let digni = 0;
  return (dt) => {
    // Držanje je ozbiljno, ali ne ljutito: od ljutnje ostane samo trag.
    const daleko = z.ljut, vedro = z.vedro;
    z.ljut *= 0.25;
    z.dosada *= 0.6;
    if (daleko > 0.5) zatvoren = true;
    else if (daleko < 0.2) zatvoren = false;
    const c = z.odRadnje;
    const r = z.radnja;
    const strana = z.o.sjeme % 2 ? 1 : -1;
    z.tijeloCilj.x = 0.07 * vedro - 0.11 * daleko;
    let pise = false, okreni = 0, dize = 0, trese = 0;

    if (r === 'saglasni') {
      // Potpiše, pa papiru pruži ruku.
      pise = c < 1.7;
      if (pise) {
        z.ruka(1, PISE, 8);
        z.ruka(-1, LIJEVA);
        pisi(z, 1, 2.2, 0.5);
        z.pogledPosla.x = 0.66;
        z.pogledPosla.jacina = 0.9;
      } else {
        z.ruka(-1, OTVORENA);
        const drma = glatko(2.3, 2.6, c) * glatko(4.6, 4.1, c);
        dize = glatko(1.9, 2.4, c) * glatko(5.2, 4.7, c);
        const h = c < 4.9 ? z.ruka(1, RUKUJE, 9) : z.ruka(1, naDesnoj, 5);
        if (c < 4.9) h.pomak.y = trese = 0.16 * Math.sin(c * 13) * drma;
        if (c > 2.3 && c < 4.6) z.klimanje = Math.max(z.klimanje, 0.5);
        if (dize > 0.3) {
          z.pogledPosla.x = 0.3;
          z.pogledPosla.jacina = 0.8;
        }
      }
      z.izraz.osmijeh = 0.8;
      z.tijeloCilj.x = 0.06 + 0.05 * dize;
    } else if (r === 'kafa' && c < 5) {
      if (!srkne(z, -1, kafa, UZ_KAFU, usta, c, dt)) z.ruka(-1, LIJEVA, 5);
      z.ruka(1, naDesnoj, 5);
      // Poslije gutljaja odahne.
      const mir = glatko(2, 2.7, c);
      z.izraz.osmijeh = 0.9 * mir;
      z.izraz.visina = 0.5 * mir;
      z.tijeloCilj.y = 0.12 * zvono((c - 2.9) / 0.5, 1) - 0.05 * glatko(3.2, 4, c);
      z.glavaCilj.x += -0.1 * zvono((c - 2.9) / 0.5, 1);
    } else if (r === 'pauza' && c < 9) {
      // Pogled na sat, pa kažiprstom po brojčaniku.
      z.ruka(-1, SAT, 6);
      const k = c % 2.6;
      z.ruka(1, KUCKA, 6).pomak.y = k > 0.9 && k < 1.9 ? 0.1 * Math.max(0, Math.sin((k - 0.9) * 18)) : 0.1;
      z.pogledPosla.y = -0.15;
      z.pogledPosla.x = 0.7;
      z.pogledPosla.jacina = k < 1.9 ? 0.95 : 0;
      z.izraz.visina = k < 1.9 ? 0 : 0.9;
      z.izraz.osmijeh = -0.2;
      z.tijeloCilj.x = -0.04;
    } else if (r === 'zapeta' && c < 9) {
      // Crveni kraj olovke kruži oko zapete, a druga ruka pokazuje gdje je.
      pise = true;
      okreni = Math.PI * glatko(0.15, 0.6, c);
      const h = z.ruka(1, ISPRAVLJA, 8);
      const krug = glatko(0.8, 1.1, c);
      h.pomak.set(Math.cos(c * 5.5) * 0.14 * krug, 0, Math.sin(c * 5.5) * 0.12 * krug);
      const l = z.ruka(-1, POKAZUJE, 7);
      l.pomak.y = 0.09 * Math.max(0, Math.sin(c * 7));
      const gore = c % 2.4 > 1.6;
      z.pogledPosla.y = 0.12;
      z.pogledPosla.x = 0.66;
      z.pogledPosla.jacina = gore ? 0 : 0.95;
      z.izraz.visina = gore ? 1 : 0.3;
      z.izraz.osmijeh = 0.1;
      z.tijeloCilj.x = 0.1;
    } else if (r === 'rotacija' && c < 4.6) {
      // Dobio je riječ: uspravi se, digne prst i govori.
      const h = z.ruka(1, RIJEC, 7);
      h.uvrni = 0.12 * Math.sin(c * 7);
      z.ruka(-1, OTVORENA, 6).pomak.y = 0.06 * Math.sin(c * 5);
      if (c > 0.4) z.prica = Math.max(z.prica, 0.2);
      z.tijeloCilj.x = -0.02;
      z.tijeloCilj.y = 0.1;
      z.glavaCilj.x = -0.05;
      z.izraz.osmijeh = 0.5;
      z.izraz.visina = 0.5;
    } else if (zatvoren) {
      // Zavali se, prekrsti ruke i polako odmahne glavom.
      z.ruka(-1, PREKRST_L, 6);
      z.ruka(1, PREKRST_D, 6);
      const ne = glatko(0.45, 0.8, Math.sin(z.t * 0.8 + z.o.sjeme));
      z.glavaCilj.y = 0.2 * strana * daleko + 0.16 * ne * Math.sin(z.t * 4.6);
      z.glavaCilj.z = 0.08 * strana;
      z.glavaCilj.x = 0.03;
      z.izraz.obrve = 0.3 * daleko;
      z.izraz.visina = -0.5 * daleko;
      z.izraz.osmijeh = -0.75 * daleko;
      z.kapciDodatak = -0.06 * daleko;
    } else {
      pise = true;
      const h = z.ruka(1, PISE, 7);
      if (vedro > 0.5) {
        // Spreman: olovka iznad papira, druga ruka otvorena, kratko klimne.
        h.pomak.y = 0.24 + 0.03 * Math.sin(z.t * 3);
        z.ruka(-1, OTVORENA, 6);
        z.izraz.osmijeh = 0.35;
        z.izraz.visina = 0.4;
        if ((z.t + z.o.sjeme) % 3.4 < 0.05) z.klimanje = 1;
      } else {
        // Dvoumi se: čita, lupka olovkom i nakrivi glavu.
        h.pomak.y = 0.12 + 0.07 * Math.max(0, Math.sin(z.t * 6)) * (Math.sin(z.t * 0.9) > 0 ? 1 : 0);
        z.ruka(-1, LIJEVA, 6);
        z.glavaCilj.z = 0.1 * strana;
        z.izraz.osmijeh = -0.25;
        if ((z.t + z.o.sjeme) % 5 < 3) {
          z.pogledPosla.x = 0.64;
          z.pogledPosla.jacina = 0.85;
        }
      }
    }

    olovka.zivi(pise, dt, okreni);
    if (r !== 'kafa' || c >= 5) kafa.zivi(false, dt);
    digni += (dize - digni) * (1 - Math.exp(-9 * dt));
    papir.position.set(mix(-0.06, 0.12, digni), 0.015 + (0.98 + trese) * digni, mix(2.28, 2.12, digni));
    papir.rotation.set(1.15 * digni, 0.05 * (1 - digni), 0);
  };
}
const naDesnoj = naStolu(1, 0.92, 1.46, -0.35);

/** Na `kafa`, `pauza`, `zapeta` i `rotacija` reaguje samo onaj zbog koga su, a na `saglasni` svi. */
const signalClana = (id: ClanId): NonNullable<OpisLika['signal']> => (z, s) => {
  if (s.tip === 'vrh') z.radnja = '';
  if (s.tip !== 'sjednica') return;
  if (s.sta === 'pocetak') z.radnja = '';
  else if (s.sta === 'nastavak') {
    if (z.radnja === 'pauza' || z.radnja === 'zapeta') z.radnja = '';
  } else if (s.sta === 'saglasni' || (s.clan === id && (s.sta === 'kafa' || s.sta === 'pauza' || s.sta === 'zapeta' || s.sta === 'rotacija'))) {
    z.radnja = s.sta;
    z.odRadnje = s.sta === 'saglasni' ? -0.12 * (z.o.sjeme % 3) : 0;
  }
};

const zajednicko = (id: ClanId) => ({ poze: [LIJEVA, naDesnoj], posao: posaoClana, signal: signalClana(id) }) as const;

/* ───────────── Denis Bećirović ───────────── */

const bosnjacki: OpisLika = {
  ...zajednicko('bosnjacki'),
  glava: {
    koza: '#e2b295', oblik: [0.98, 1.05, 1.0], vilica: 0.99, brada: 1.06, obrazi: 0.98, godine: 0.26, rumen: 0.5,
    nos: { duz: 1.02, sir: 1.0, vrh: 1.0, van: 1.02 }, usi: 1.02, oci: { boja: '#6f8596', r: 0.255, y: 0.05 },
    obrve: { boja: '#574a40', debljina: 0.92, luk: 0.08 }, usta: { sirina: 1.08, boja: '#bd6f5e', debljina: 0.78 },
  },
  trup: { ramena: 1.05, sirina: 0.99, dubina: 0.98 },
  zivot: { spusti: -0.12, kapci: 0.35, osmijeh: 0.22, zubi: 0.25, obrveNagib: -0.13 },
  obuci({ m, g, t, koza, mk }) {
    // Prosijeda kosa, tamnija gore, začešljana u stranu s visokim valom sprijeda.
    kora(m, g, {
      boja: '#6d6863', boja2: '#a5a19b', prelaz: 0.72, vrh: 0.15, nagib: 0.27, strana: 0.35, pramenova: 13, dubina: 0.018, mreza: [38, 10],
      rub: [[0, 0.97, 0.15], [28, 0.93, 0.15], [46, 0.98, 0.1], [62, 1.36, 0.06], [76, 1.76, 0.045], [98, 1.45, 0.05], [130, 1.87, 0.06], [180, 1.96, 0.07]],
    });
    for (const [x, x1, r, b] of [[-0.46, -0.4, 0.2, '#7d7872'], [-0.24, 0.0, 0.25, '#57524d'], [0.04, 0.32, 0.26, '#635e58'], [0.34, 0.62, 0.21, '#75706a']] as const)
      pramen(m, [[x, 0.96 - Math.abs(x) * 0.12, g.naLicu(Math.abs(x), 0.92) - 0.13], [mix(x, x1, 0.2), 1.25, 0.98 - Math.abs(x) * 0.22], [mix(x, x1, 0.6), 1.49 - Math.abs(x1) * 0.14, 0.68], [x1, 1.47 - Math.abs(x1) * 0.2, 0.18], [x1 * 1.03, 1.27, -0.22]], r, b, { ravno: 0.42, kraj: 0.3, gore: [0, 1, 0.35], duz: 9, krug: 7 });
    vrat(m, mk, koza, 1.04);
    odijelo(m, t, { sako: '#1f2a45', rever: '#27345a', kosulja: '#f5f3ee', kravata: '#24345f', pruge: '#d8ab45' });
    znackaBih(m, t);
    rukavi(m, mk, koza, { boja: '#1f2a45', r: 1.02, manzeta: '#f5f3ee', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.04, rumen: 0.3, sat: ['#23170f', '#cfd2d0'] });
    predmeti(m);
  },
};

/* ───────────── duga kosa ───────────── */

/**
 * Kosa preko ramena: gornji dio je uz glavu, a donji leži na prsima i leđima i ide s grudima. Pod bradom
 * se preklope, pa se spoj ne vidi ni kad se glava okrene.
 */
function dugaKosa(m: Modelar, g: Glava, t: Trup, o: { kosa: string; svijetla: string; tamna: string; kraj: string; razdjeljak: number; dno: number }) {
  const R = o.razdjeljak;
  kora(m, g, {
    boja: o.kosa, boja2: o.tamna, prelaz: 1.0, vrh: 0.12, nagib: 0.26, pramenova: 11, dubina: 0.018, mreza: [40, 12],
    rub: [[0, 0.88, 0.09], [26, 0.94, 0.12], [50, 1.16, 0.16], [66, 1.9, 0.18], [92, 2.36, 0.26], [130, 2.4, 0.28], [180, 2.34, 0.25]],
  });
  for (const s of [-1, 1]) {
    const x0 = R + s * 0.05;
    // Od razdjeljka preko čela i niz obraz.
    pramen(m, [[x0, 1.4, 0.6], [mix(x0, s * 0.7, 0.5), 1.2, 0.95], [s * 0.8, 0.8, 0.84], [s * 0.99, 0.14, 0.66], [s * 1.01, -0.6, 0.62], [s * 0.94, -1.55, 0.66]], 0.27, s < 0 ? o.svijetla : o.kosa, { ravno: 0.4, duz: 13, krug: 7, kraj: 0.4 });
    pramen(m, [[x0, 1.44, 0.28], [s * 0.6, 1.26, 0.52], [s * 0.98, 0.7, 0.4], [s * 1.13, -0.1, 0.26], [s * 1.12, -0.8, 0.26], [s * 1.02, -1.45, 0.4]], 0.3, s < 0 ? o.kosa : o.svijetla, { ravno: 0.4, duz: 11, krug: 7, kraj: 0.4, gore: [s, 0.3, 0] });
    // Preko ramena na prsa.
    const q = { x: 0, y: 0, z: 0 };
    for (const [fi, r, van, dno, b] of [[0.62, 0.3, 0.27, o.dno, o.svijetla], [0.88, 0.3, 0.25, o.dno + 0.22, o.kosa]] as const) {
      const p: [number, number, number][] = [[s * 0.98, 3.5, 0.12 - (fi - 0.62)]];
      for (const y of [2.72, 2.2, 1.75, dno]) {
        t.tacka(s * fi * (y > 2.5 ? 1.12 : 1), y, van + (y > 2.5 ? 0.16 : 0), q);
        p.push([q.x, y, q.z]);
      }
      const dolje = bojaHex(o.kraj);
      const osnova = r;
      m.cijev('kosa', p, (x) => osnova * mix(0.45, 1, glatko(0, 0.3, x)) * (0.85 + 0.25 * Math.sin(Math.PI * Math.min(1, x))) * (1 - 0.72 * Math.pow(x, 5)), 11, 7, {
        boja: b, kost: K.grudi, uv: [2, 2.4], lako: 1.6,
        bojar: (_p, n, c, u, v) => {
          c.lerp(dolje, 0.65 * glatko(0.45, 1, v));
          c.multiplyScalar(0.8 + 0.2 * Math.sin(u * Math.PI * 6 + v * 2) + 0.2 * glatko(-0.4, 0.9, n.z));
        },
      }, [1, 0.36], [0, 0, 1]);
    }
  }
  // Leđa.
  m.ploha('kosa', 14, 6, (u, v, q) => {
    const k = u * 2 - 1;
    const y = mix(4.1, o.dno + 0.3, v);
    // Ide preko kragne sakoa.
    t.tacka(Math.PI + k * mix(1.25, 0.8, v), Math.min(y, 2.45), 0.32 + 0.16 * glatko(1.9, 2.45, y) + 0.02 * Math.sin(u * 40) - 0.2 * glatko(0.85, 1, Math.abs(k)), q);
    q.y = y;
    if (y > 2.6) {
      const f = glatko(2.6, 3.5, y);
      q.x = mix(q.x, k * 0.98, f);
      q.z = mix(q.z, -0.98 + 0.75 * k * k, f);
    }
  }, { boja: o.kosa, kost: K.grudi, okreni: true, uv: [6, 2], bojar: (_p, _n, c, u) => c.multiplyScalar(0.8 + 0.16 * Math.sin(u * 70)) });
}

/** Lančić s privjeskom na koži. */
function lancic(m: Modelar, boja: string, privjesak: string, r: number, dno = 2.28) {
  const p: [number, number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = mix(-1.25, 1.25, i / 8);
    const c = Math.cos(a);
    p.push([Math.sin(a) * 0.5, mix(2.92, dno, Math.pow(Math.max(0, c), 1.8)), 0.42 + 0.42 * Math.max(0, c)]);
  }
  m.cijev('metal', p, 0.016, 14, 4, { boja, kost: K.grudi });
  m.elipsoid('sjaj', 0, dno - 0.07, 0.88, r, r, r, 8, 6, { boja: privjesak, kost: K.grudi });
}

/** Koža u izrezu: ide do ključnih kostiju, da se kroz otvor ne vidi unutrašnjost. */
const izrez = (m: Modelar, t: Trup, mk: 'koza', koza: string, dno: number) =>
  m.ploha(mk, 10, 5, (u, v, q) => t.tacka(mix(-0.75, 0.75, u), mix(2.9, dno, v), 0.0, q), {
    boja: koza, kost: K.grudi, okreni: true, uv: [0, 0], bojar: (_p, _n, c, u, v) => c.multiplyScalar(mix(0.74, 0.97, glatko(0, 0.35, v)) * (1 - 0.18 * Math.abs(u * 2 - 1))),
  });

/* ───────────── Željka Cvijanović ───────────── */

const srpski: OpisLika = {
  ...zajednicko('srpski'),
  glava: {
    koza: '#e6b89b', oblik: [0.95, 1.04, 0.98], vilica: 0.92, brada: 1.0, obrazi: 0.98, godine: 0.26, rumen: 0.45,
    nos: { duz: 0.98, sir: 0.88, vrh: 0.9, van: 0.98 }, usi: 0, oci: { boja: '#5a4532', r: 0.27, y: 0.06, trepavice: 0.9, sjenilo: '#b08a7a' },
    obrve: { boja: '#5c4636', debljina: 0.72, luk: 0.13, visina: 0.04 }, usta: { sirina: 0.98, debljina: 0.92, boja: '#b95c66' },
  },
  trup: { ramena: 0.97, sirina: 0.94, dubina: 0.95, grudi: 0.6 },
  zivot: { spusti: 0.0, kapci: 0.38, osmijeh: 0.2, zubi: 0.2, obrveNagib: -0.2 },
  obuci({ m, g, t, koza, mk }) {
    dugaKosa(m, g, t, { kosa: '#d9bd8b', svijetla: '#e6cfa2', tamna: '#b8965f', kraj: '#e9d3a6', razdjeljak: 0.0, dno: 1.35 });
    for (const s of [-1, 1]) m.elipsoid('sjaj', s * 0.86, -0.5, 0.66, 0.075, 0.075, 0.075, 8, 6, { boja: '#f2ead8', kost: K.glava });
    vrat(m, mk, koza, 0.9);
    izrez(m, t, 'koza', koza, 1.7);
    lancic(m, '#d9dcdd', '#f4ecdc', 0.075, 2.3);
    // Tamnocrvena bluza i sako.
    sloj(m, t, { boja: '#5b2036', van: 0.03, od: -0.6, doo: 2.7, otvor: [[-5, 0], [1.75, 0.01], [2.3, 0.3], [2.95, 0.56]], mreza: [20, 9] });
    lajsna(m, t, '#5b2036', 1.76);
    const otvor = [[-5, 0.02], [0.3, 0.02], [2.36, 0.52], [2.95, 0.68]] as const;
    sloj(m, t, { boja: '#4e1b30', van: 0.12, otvor, doo: 2.62 });
    rever(m, t, otvor, '#622439', { dno: 0.36 });
    dugme(m, t, 0.02, 0.2, 0.2, '#2a0f1b', 0.085);
    znackaBih(m, t, -0.3, 1.32);
    rukavi(m, mk, koza, { boja: '#4e1b30', r: 0.95 });
    sake(m, mk, koza, { v: 0.95, nokti: '#a8404f', rumen: 0.14, prsten: '#e2b64f', sat: ['#c9ccce', '#d9dcdd'] });
    predmeti(m);
  },
};

/* ───────────── Darijana Filipović ───────────── */

const hrvatski: OpisLika = {
  ...zajednicko('hrvatski'),
  glava: {
    koza: '#e7b999', oblik: [0.94, 1.04, 0.98], vilica: 0.9, brada: 1.03, obrazi: 0.97, godine: 0.05, rumen: 0.42,
    nos: { duz: 1.0, sir: 0.88, vrh: 0.9, van: 1.0 }, usi: 0, oci: { boja: '#4a3222', r: 0.27, y: 0.06, trepavice: 0.9, sjenilo: '#b68f7c' },
    obrve: { boja: '#2f201a', debljina: 0.85, luk: 0.11, visina: 0.03 }, usta: { sirina: 0.98, debljina: 1.1, boja: '#b95e58' },
  },
  trup: { ramena: 0.96, sirina: 0.91, dubina: 0.93, grudi: 0.55 },
  zivot: { spusti: -0.04, kapci: 0.39, osmijeh: 0.2, zubi: 0.2, obrveNagib: -0.17 },
  obuci({ m, g, t, koza, mk }) {
    dugaKosa(m, g, t, { kosa: '#33211a', svijetla: '#412a20', tamna: '#241712', kraj: '#6b3d28', razdjeljak: -0.12, dno: 1.05 });
    for (const s of [-1, 1]) m.elipsoid('metal', s * 0.86, -0.48, 0.66, 0.055, 0.06, 0.055, 8, 5, { boja: '#e2b64f', kost: K.glava });
    vrat(m, mk, koza, 0.9);
    // Tamnoplava rolka i plavosivi sako.
    sloj(m, t, { boja: '#232544', mat: 'pletivo', van: 0, od: -0.5, doo: 2.74, luk: 1.2, mreza: [14, 8] });
    okoVrata(m, '#292b4d', { mat: 'pletivo', r: 0.5, deb: 0.12, y: 3.0, nabori: 0.004, visina: 2.2, uv: [1.2, 2] });
    const otvor = [[-5, 0.02], [0.2, 0.02], [2.36, 0.54], [2.95, 0.7]] as const;
    sloj(m, t, { boja: '#56607d', van: 0.12, otvor, doo: 2.62 });
    rever(m, t, otvor, '#626d8c', { dno: 0.28 });
    dugme(m, t, 0.02, 0.1, 0.2, '#23273a', 0.09);
    znackaBih(m, t, -0.28, 1.24);
    rukavi(m, mk, koza, { boja: '#56607d', r: 0.94 });
    sake(m, mk, koza, { v: 0.94, nokti: '#b46a62', rumen: 0.12, prsten: '#e2b64f', sat: ['#23170f', '#e2b64f'] });
    predmeti(m);
  },
};

export const CLANOVI_OPIS: Readonly<Record<ClanId, OpisLika>> = { bosnjacki, srpski, hrvatski };
