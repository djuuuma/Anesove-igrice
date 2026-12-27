#!/usr/bin/env node
/**
 * Ludi spust: izmjeri (i po želji snimi) sve zvukove igre bez preglednika. Pokreće se ručno:
 *
 *   node scripts/ludi-spust-zvuk.mjs              → tabela: trajanje, vrh, koliko se gubi na telefonu
 *   node scripts/ludi-spust-zvuk.mjs <folder>     → i WAV fajl za svaki zvuk, za preslušavanje
 *   node scripts/ludi-spust-zvuk.mjs <folder> pad → samo zvuci čije ime sadrži „pad“
 *
 * Svi zvukovi su svedeni na istu glasnoću (`GLASNOCA` u `zvuk/alat.ts`), a koliko je koji jak u igri piše u
 * `zvuk/zvuk.ts`. „Telefon“ je koliko se izgubi na malom zvučniku (bez svega ispod 450 Hz): ispod −8 dB
 * zvuku treba više srednjih tonova.
 */
import { registerHooks } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

registerHooks({
  resolve: (spec, ctx, next) => next(/^\.\.?\//.test(spec) && !/\.[a-z]+$/.test(spec) ? spec + '.ts' : spec, ctx),
});
const { glasnoca, GLASNOCA } = await import('../src/games/ludi-spust/zvuk/alat.ts');
const { IMENA, nacrtajUzorak, oblika } = await import('../src/games/ludi-spust/zvuk/uzorci.ts');
const { PETLJE_IMENA, nacrtajPetlju } = await import('../src/games/ludi-spust/zvuk/petlje.ts');

const [folder, samo = ''] = process.argv.slice(2);
if (folder) mkdirSync(folder, { recursive: true });

function wav({ l, d, sr }) {
  const n = l.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (const [k, x] of [l, d].entries()) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i] * 0.5)) * 32767), 44 + i * 4 + k * 2);
  return b;
}

let ms = 0, mb = 0;
const red = (ime, crtaj) => {
  if (!ime.includes(samo)) return;
  const t = performance.now(), s = crtaj(), dt = performance.now() - t;
  ms += dt;
  mb += (s.l.length * 8) / 1e6;
  const vrh = Math.max(...[s.l, s.d].map((b) => b.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  const tel = glasnoca(s, true) - GLASNOCA;
  console.log(`${ime.padEnd(18)} ${(s.l.length / s.sr).toFixed(2).padStart(6)} s  vrh ${vrh.toFixed(2)}  telefon ${tel.toFixed(1).padStart(6)} dB${tel < -8 ? ' !' : '  '}  ${dt.toFixed(0).padStart(5)} ms`);
  if (folder) writeFileSync(path.join(folder, `${ime.replace(':', '-')}.wav`), wav(s));
};
for (const ime of IMENA) for (let n = 0; n < oblika(ime); n++) red(`${ime}:${n}`, () => nacrtajUzorak(ime, n, 48000));
for (const ime of PETLJE_IMENA) red(ime, () => nacrtajPetlju(ime));
console.log(`\nukupno ${(ms / 1000).toFixed(1)} s crtanja, ${mb.toFixed(1)} MB u memoriji`);
