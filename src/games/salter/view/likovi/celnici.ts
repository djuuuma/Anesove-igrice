import { CELNICI_MJESTA } from './celnici-mjesta';
import { brada, kora, pramen } from './glava';
import { K } from './kosti';
import type { OpisLika } from './lik';
import { mat, mix, type Modelar } from './modelar';
import { rukavi, sake, vrat } from './odjeca';
import { naDugme, odijelo, signalCelnika } from './odijelo';
import { cekanje } from './pokreti';
import { makaze } from './rekviziti';
import { naStolu, poza, type Strana } from './zivot';

/**
 * Čelnici su dobronamjerne karikature: krupna glava, odijelo i protokol (makaze, vrpca, mahanje).
 * Prikazuje se samo javna funkcija. Lica nisu realistična i ne koriste se fotografije.
 */

/* ───────────── načelnik Vareša ───────────── */

const TRAKA = 1.62;

/** Polovina vrpce: visi od stalka prema sredini. Kost je u stalku. */
function pola(m: Modelar, s: Strana, kost: number) {
  m.ploha('tkanina', 14, 4, (u, v, q) => {
    q.x = -s * u * TRAKA;
    q.y = (0.5 - v) * 0.3 - 0.1 * Math.sin(Math.PI * 0.5 * u);
    q.z = 0.03 * Math.sin(u * 7);
  }, { boja: '#b8231c', kost, okreni: s < 0, uv: [2, 0.4], bojar: (_p, _n, c, u, v) => c.multiplyScalar((v < 0.1 || v > 0.9 ? 0.72 : 1) * (0.92 + 0.1 * Math.sin(u * 22))) });
  m.ploha('tkanina', 14, 4, (u, v, q) => {
    q.x = -s * u * TRAKA;
    q.y = (0.5 - v) * 0.3 - 0.1 * Math.sin(Math.PI * 0.5 * u);
    q.z = 0.03 * Math.sin(u * 7) - 0.006;
  }, { boja: '#8d1a15', kost, okreni: s > 0, uv: [2, 0.4] });
}

const mahanje = poza(-1, [1.55, 3.0, 1.05], [0.12, 0.99, 0.1], [-0.15, 0.1, -0.98], -0.04, -0.04, [0.8, -0.6, -0.2]);
const drziMakaze = poza(1, [0.92, 1.25, 1.72], [-0.55, 0.05, 0.85], [0.75, 0.6, 0.1], 0.75, 0.9);
const uz = poza(1, [0.52, 1.42, 1.78], [-0.75, -0.05, 0.75], [0.6, 0.75, 0.1], 0.75, 0.9);

const celnikVares: OpisLika = {
  glava: {
    koza: '#dca583', oblik: [1.05, 1, 1], vilica: 1.14, brada: 1.06, obrazi: 1.08, podbradak: 0.25, godine: 0.22, rumen: 0.55,
    nos: { duz: 0.95, sir: 1.08, vrh: 1.06, van: 0.98 }, usi: 1.02, oci: { boja: '#5a4028', r: 0.262, y: 0.05 },
    obrve: { boja: '#33231a', debljina: 1.12, luk: 0.08 }, usta: { sirina: 1.08, boja: '#b2664f', debljina: 0.82 },
  },
  trup: { ramena: 1.16, sirina: 1.1, dubina: 1.05, stomak: 0.2 },
  zivot: { spusti: -0.12, kapci: 0.34, osmijeh: 0.42, zubi: 0.35, obrveNagib: -0.08 },
  poze: [naStolu(-1), drziMakaze],
  obuci({ m, g, t, koza, mk }) {
    const kosa = '#3a281c';
    // Kratka kosa: strane uz glavu, gore malo podignuta naprijed.
    kora(m, g, {
      boja: kosa, boja2: '#4d382a', prelaz: 1.0, vrh: 0.13, nagib: 0.22, strana: 0.25, pramenova: 15, dubina: 0.018, mreza: [38, 10],
      rub: [[0, 1.0, 0.15], [32, 1.02, 0.14], [52, 1.18, 0.08], [74, 1.74, 0.045], [98, 1.45, 0.05], [130, 1.86, 0.06], [180, 1.95, 0.07]],
    });
    for (const [x, x1, r, b] of [[-0.46, -0.6, 0.23, kosa], [0.42, 0.5, 0.23, '#402c1f'], [0.06, 0.02, 0.28, '#4a3425'], [-0.22, -0.32, 0.24, '#443022']] as const)
      pramen(m, [[x, 0.93 - Math.abs(x) * 0.14, g.naLicu(Math.abs(x), 0.9) - 0.15], [x * 1.05 + 0.03, 1.17, 1.0 - Math.abs(x) * 0.25], [mix(x, x1, 0.5) + 0.04, 1.46 - Math.abs(x) * 0.12, 0.72], [x1 + 0.04, 1.47 - Math.abs(x) * 0.14, 0.2], [x1, 1.3, -0.2]], r, b, { ravno: 0.45, kraj: 0.28, gore: [0, 1, 0.35], duz: 9, krug: 8 });
    brada(m, g, '#40291c', 0.05, { boja2: '#5b3d2a' });
    vrat(m, mk, koza, 1.14);
    odijelo(m, t, { sako: '#1c2740', rever: '#222f4c', kosulja: '#f4efe4', kravata: '#1f4a4a', maramica: '#f4efe4' });
    // Općinska značka na reveru.
    m.elipsoid('metal', 0, 0, 0, 0.07, 0.085, 0.03, 9, 5, { boja: '#e2b64f', kost: K.grudi, m: t.na(-0.52, 1.95, 0.22) });
    rukavi(m, mk, koza, { boja: '#1c2740', r: 1.1, manzeta: '#f4efe4', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.1, rumen: 0.35, sat: ['#23170f', '#cfd2d0'] });
    makaze(m, K.uDesnoj, mat(0, 0, 0, 0, 0, 0, 1.12));
    for (const s of [-1, 1] as const) {
      const k = s < 0 ? K.naStolu : K.dodatak;
      m.tokareno('metal', [[0, 1.12], [0.07, 1.08], [0.075, 0.98], [0.045, 0.93], [0.045, 0.1], [0.2, 0.05], [0.22, 0]], 12, { boja: '#d8aa4e', kost: K.trup, m: mat(s * TRAKA, 0, 2.2) });
      pola(m, s, k);
    }
    // Mašna na sredini pripada lijevoj polovini.
    for (const s of [-1, 1])
      m.ploha('tkanina', 8, 5, (u, v, q) => {
        const a = u * Math.PI * 2;
        q.x = TRAKA + s * (0.2 + 0.19 * Math.cos(a));
        q.y = -0.09 + 0.12 * Math.sin(a) * (0.6 + 0.4 * Math.cos(a) * 1);
        q.z = mix(-0.02, 0.14, v);
      }, { boja: '#c62a22', kost: K.naStolu, zatvoren: true, okreni: true });
    m.elipsoid('tkanina', TRAKA, -0.09, 0.08, 0.07, 0.08, 0.08, 8, 5, { boja: '#a31f19', kost: K.naStolu });
  },
  posao(z) {
    const l = z.kosti[K.naStolu]!, d = z.kosti[K.dodatak]!, mk = z.kosti[K.uDesnoj]!;
    mk.position.set(-0.16, -0.78, -0.22);
    mk.rotation.set(0.15, 0.2, -0.15);
    const ceka = cekanje(z, 0, null, ['osvrt', 'nista', 'nista']);
    const dugme = naDugme(z, 4);
    let pao = 0;
    z.iznenadjenje = 0;
    return (dt) => {
      ceka(dt);
      // Na dugme presiječe vrpcu.
      const c = dugme(dt);
      const rez = c < 0 ? 0 : 4 - c;
      const sijece = rez > 0 && c < 1.1;
      const t = z.t % 9;
      const mase = (rez > 0 && c > 1.2) || z.prica > 0 || t < 2.6;
      const lr = z.ruka(-1, mase ? mahanje : NA_STOLU, 6);
      if (mase) lr.uvrni = 0;
      if (mase) lr.pomak.x = Math.sin(z.t * 8) * 0.14;
      const r = z.ruka(1, sijece ? uz : drziMakaze, 7);
      if (sijece) r.pomak.y = -0.16 * Math.max(0, Math.sin((c - 0.5) * 9));
      const cilj = rez > 0 && c > 0.95 ? 1 : 0;
      pao += (cilj - pao) * (1 - Math.exp(-(cilj ? 9 : 3) * dt));
      const nj = Math.sin(z.t * 6) * 0.1 * pao * (rez / 4);
      l.position.set(-TRAKA, 0.92, 2.2);
      d.position.set(TRAKA, 0.92, 2.2);
      l.rotation.set(0, 0, -1.42 * pao + nj);
      d.rotation.set(0, 0, 1.42 * pao - nj);
      if (sijece) {
        z.pogledPosla.jacina = 0.95;
        z.pogledPosla.x = 0.5;
      } else if (mase) z.izraz.osmijeh = 0.4;
    };
  },
  signal: signalCelnika,
};
const NA_STOLU = naStolu(-1);

export const celnik = (id: string): OpisLika => CELNICI_MJESTA[id] ?? celnikVares;
