// Benchmark logike: koliko najteži proračuni zauzmu procesor (telefon je višestruko sporiji od računara).
// Uz vrijeme ide i otisak rezultata: brži kod mora dati isto što i sadašnji.
import { dio, mjeri, otisak, predaj, ucitavac } from './alat.mjs';

const { ucitaj, zatvori } = await ucitavac();
const { Rng } = await ucitaj('lib/rng.ts');
const mjere = {}, otisci = {};

// ---------- Block Blast: nova trojka komada ----------
{
  const L = (f) => ucitaj(`games/eksplozija-blokova/logic/${f}.ts`);
  const g = await L('game'), { getShape } = await L('shapes');
  // Table iz pravih partija (jednostavan igrač: najviše linija, pa što niže) i nasumične table.
  const table = [];
  for (let seed = 1; seed <= 24; seed++) {
    let st = g.newGame(seed);
    for (let m = 0; m < 150 && !st.gameOver; m++) {
      let potez = null, najbolje = -Infinity;
      st.tray.forEach((p, i) => {
        if (!p) return;
        const s = getShape(p.shapeId);
        for (let r = 0; r <= 8 - s.height; r++) for (let c = 0; c <= 8 - s.width; c++) {
          if (!g.canPlace(st.board, s, r, c)) continue;
          const b = [...st.board];
          for (const [x, y] of s.cells) b[g.idx(r + x, c + y)] = 1;
          const f = g.findFullLines(b), v = (f.rows.length + f.cols.length) * 100 + r - c * 0.1;
          if (v > najbolje) { najbolje = v; potez = [i, r, c]; }
        }
      });
      if (!potez) break;
      const n = g.placePiece(st, ...potez);
      st = n.state;
      if (n.refilled) table.push([st.board, st.moves]);
    }
  }
  const rng = new Rng(7);
  for (let i = 0; i < 300; i++) {
    const f = rng.next() * 0.8;
    const b = Array.from({ length: 64 }, () => (rng.next() < f ? 1 + rng.int(7) : 0));
    const { rows, cols } = g.findFullLines(b);
    for (const r of rows) b[r * 8] = 0;
    for (const c of cols) b[c] = 0;
    table.push([b, rng.int(400)]);
  }
  // Najbolji od tri prolaza po tabli: u prvom se kod tek prevodi, pa kratka vremena ne govore ništa.
  const t = table.map(() => Infinity);
  let sve = '';
  for (let prolaz = 0; prolaz < 3; prolaz++) {
    table.forEach(([b, m], i) => {
      const r = new Rng(977 + i);
      const [ms, trojka] = mjeri(() => g.generateTray(b, r, m));
      t[i] = Math.min(t[i], ms);
      if (!prolaz) sve += `${JSON.stringify(trojka)}${r.state};`;
    });
  }
  mjere['blockblast.trojka'] = dio(t, 0.95);
  mjere['blockblast.trojka99'] = dio(t, 0.99);
  otisci['blockblast.trojka'] = otisak(sve);
}

// ---------- Čuvari čaršije: korak simulacije u kasnom talasu ----------
{
  const L = (f) => ucitaj(`games/cuvari-carsije/${f}.ts`);
  const { STRATEGIJE, odigraj } = await L('logic/bot'), { MAPE } = await L('maps/index'), I = await L('logic/igra');
  let snimak;
  odigraj(MAPE[0], 'lako', STRATEGIJE.jaka, { trag: (st) => { snimak = I.sacuvaj(st) ?? snimak; } });
  const st = I.ucitaj(MAPE[0], { ...snimak, talas: 79, zivoti: 1e9, slobodna: true });
  I.pustiTalas(st);
  const t = [];
  while (st.faza === 'talas' && t.length < 20000) t.push(mjeri(() => I.korak(st))[0]);
  mjere['cuvari.korak'] = dio(t, 0.99);
  otisci['cuvari.korak'] = otisak(JSON.stringify([t.length, st.novac, st.zivoti, st.rng]));
}

// ---------- Savjeti ----------
{
  const { nadjiSavjet } = await ucitaj('games/sudoku/logic/savjet.ts'), { NIVOI } = await ucitaj('games/sudoku/levels/nivoi.ts');
  const t = [];
  let sve = '';
  for (const n of NIVOI) {
    const p = [...n.zadato].map(Number), r = [...n.rjesenje].map(Number);
    for (let e = p.indexOf(0); e >= 0; e = p.indexOf(0)) {
      const [ms, s] = mjeri(() => nadjiSavjet(p, r, e));
      t.push(ms);
      sve += `${s.polje}:${s.tekst};`;
      p[s.polje] = r[s.polje];
    }
  }
  mjere['sudoku.savjet'] = dio(t, 0.99);
  otisci['sudoku.savjet'] = otisak(sve);
}
{
  const L = (f) => ucitaj(`games/block-escape/${f}.ts`);
  const { parseLevel } = await L('logic/level'), g = await L('logic/game'), { nextHint } = await L('logic/savjet');
  const { LEVELS } = await L('levels/index'), { RJESENJA } = await L('levels/rjesenja');
  const rng = new Rng(3), t = [];
  let sve = '';
  // Na svakom nivou igrač zaluta 8, pa 20 nasumičnih poteza i onda traži savjet.
  for (const raw of LEVELS) for (const poteza of [8, 20]) {
    const nivo = parseLevel(raw), odigrano = [];
    let st = g.initialState(nivo);
    for (let i = 0; i < poteza && !g.isSolved(st); i++) {
      const m = g.legalMoves(nivo, st);
      if (!m.length) break;
      const x = m[rng.int(m.length)];
      st = g.applyMove(nivo, st, x);
      odigrano.push(x);
    }
    if (g.isSolved(st)) continue;
    const [ms, s] = mjeri(() => nextHint(nivo, RJESENJA[raw.id].moves, odigrano, st));
    t.push(ms);
    sve += JSON.stringify(s);
  }
  mjere['blockescape.savjet'] = dio(t, 0.95);
  mjere['blockescape.savjet99'] = dio(t, 0.99);
  otisci['blockescape.savjet'] = otisak(sve);
}

await zatvori();
predaj({ ...mjere, otisci });
