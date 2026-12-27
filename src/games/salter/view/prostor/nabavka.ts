import { RASPORED, type NabavkaId } from '../../ugovor';
import type { Gradnja } from '../gradnja';
import { cedulja, ekran, emajl } from '../natpisi';
import { M, printer, stolica } from '../predmeti';

const { PROZOR: P, PULT_Z } = RASPORED;

/** Dijelovi nabavke koji se miču; mjesta su ista kao ovdje nacrtana kućišta. */
export const KLIMA = { x: 2.55, y: 7.75, z: PULT_Z + 0.75 } as const;
export const SKENER = { x: 1.95, y: 0.72, z: PULT_Z - 0.1 } as const;
export const KIOSK = { x: 3.25, y: 2.5, z: -8.6 } as const;

/**
 * Šta je kupljeno, vidi se u prostoriji bez ijednog broja. Pečati i jastučić su na stolu, a sve ostalo je
 * iza stakla ili na pregradi, iznad glava reda, da papir i pečat ostanu slobodni.
 */
export function* kupljeno(g: Gradnja, ima: ReadonlySet<NabavkaId>, podrum: boolean): Generator<void> {
  g.uDaljini(true);
  yield* uHodniku(g, ima);
  g.uDaljini(false);
  yield;
  naPregradi(g, ima, podrum);
}

function* uHodniku(g: Gradnja, ima: ReadonlySet<NabavkaId>): Generator<void> {
  if (ima.has('drugi-printer'))
    // Na ormariću ispod oglasne table; prvi printer je u Pisarnici.
    g.na(-6.1, 0, -13.4, 0.3, () => {
      g.kut('lamperija', 3.2, 6, 2.4, 0, -3, 0, { ivica: 0.06 });
      for (const y of [-1, -3]) {
        g.kut('lamperija', 2.8, 1.7, 0.1, 0, y, 1.22, { ivica: 0.04 });
        g.kut('metal', 0.8, 0.12, 0.12, 0, y + 0.4, 1.34, { boja: M.mesing, tama: 0 });
      }
      printer(g);
      g.slika('printer-2', 150, 60, cedulja(['Printer 2', 'pita za tintu'], '#a3271e'), 1.2, 0.48, 0.3, 0.32, 1.06, { rz: -0.04, tama: 0 });
    }, 1.08);
  yield;
  if (ima.has('stolice'))
    // Nova stolica na točkiće; naslon je još u najlonu.
    g.na(4.5, -5.1, -9.2, -0.5, () => {
      stolica(g, true, '#7a2b22');
      g.kut('staklo', 3, 3.6, 0.72, 0, 5.4, -1.5, { rx: -0.08, ivica: 0.2 });
      g.slika('akcija', 110, 70, cedulja(['NOVO', 'ne skidati najlon'], '#1f4676'), 1.5, 0.95, 0.2, 5.8, -1.1, { rx: -0.08, rz: 0.07, tama: 0 });
    }, 1.05);
  yield;
  if (ima.has('fondovi'))
    // Plava tabla projekta i svečane zlatne makaze.
    g.na(-5.9, 0.6, -14.6, 0.2, () => {
      g.kut('metal', 2.9, 0.16, 0.2, 0, 7.3, 0, { boja: M.celik, tama: 0 });
      g.slika('fondovi', 200, 380, (c, w, h) => {
        const p = c.createLinearGradient(0, 0, 0, h);
        p.addColorStop(0, '#27529c');
        p.addColorStop(1, '#16315f');
        c.fillStyle = p;
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#ffd35c';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          c.beginPath();
          for (let k = 0; k < 10; k++) {
            const q = (k * Math.PI) / 5 - Math.PI / 2;
            const r = k % 2 ? 3.6 : 9;
            c.lineTo(w / 2 + Math.cos(a) * 58 + Math.cos(q) * r, 84 + Math.sin(a) * 58 + Math.sin(q) * r);
          }
          c.fill();
        }
        c.fillStyle = '#fff';
        c.textAlign = 'center';
        c.font = '700 26px Arial';
        c.fillText('PROJEKAT', w / 2, 186);
        c.font = '17px Arial';
        ['Izrada table', 'o izradi projekta'].forEach((t, i) => c.fillText(t, w / 2, 218 + i * 24));
        c.font = '700 17px Arial';
        c.fillText('faza 1 od 1 (od 7)', w / 2, 290);
      }, 2.7, 9, 0, 2.75, 0.02, { tama: 0 });
      g.na(0, 7.55, 0.3, 0, () => makaze(g), 0.9);
    });
  yield;
  if (ima.has('e-uprava')) {
    const { x, y, z } = KIOSK;
    g.na(x, 0, z, -0.22, () => {
      g.kut('sat', 1, 11, 0.5, 0, -2.6, -0.1, { boja: '#dfe3e6', ivica: 0.16 });
      g.kut('sat', 2.7, 2.1, 0.34, 0, y, 0, { boja: '#22262a', ivica: 0.12, rx: -0.12, tama: 0 });
      g.slika('e-uprava', 260, 190, ekran('ucitava'), 2.45, 1.82, 0, y, 0.19, { rx: -0.12, tama: 0, boja: '#ffffff' });
      g.slika('e-samo', 200, 60, emajl(['BRZO I LAKO', 'dođite lično'], '#1f5a41'), 2.2, 0.66, 0, y - 1.5, 0.2, { tama: 0 });
    });
  }
}

function naPregradi(g: Gradnja, ima: ReadonlySet<NabavkaId>, podrum: boolean) {
  if (ima.has('uzmi-broj'))
    // Crveni aparat za brojeve na stubiću, s jezikom od papira do pola stuba.
    g.na(-3.98, 1.7, PULT_Z - 1.7, 0.28, () => {
      g.valj('metal', 0.14, 0.14, 12, 0, -2.6, 0, { boja: M.celik, tama: 0 }, 9);
      g.tok('sjaj', [[0, 3.05], [0.7, 3.1], [0.94, 3.45], [0.94, 4.4], [0.72, 4.85], [0, 5]], 0, 0, 0, { boja: '#c5281c', tama: 0.15 }, 24, 3);
      g.kut('sat', 1.05, 0.34, 0.3, 0, 3.5, 0.92, { boja: '#231d1a', ivica: 0.08, tama: 0 });
      g.cijev('mat', [[0, 3.46, 1.02], [0, 3.32, 1.4], [0.02, 2.9, 1.5], [0.05, 2.3, 1.34]], 0.06, { boja: '#fdf6e2', tama: 0, s: [5, 1, 1] }, 9, 4);
      g.slika('uzmi-broj', 150, 90, (c, w, h) => {
        c.fillStyle = '#fdf6e2';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#b3261e';
        c.textAlign = 'center';
        c.font = '700 26px Arial';
        c.fillText('UZMI BROJ', w / 2, 34);
        c.font = '700 40px Georgia,serif';
        c.fillText('847', w / 2, 76);
      }, 1.12, 0.68, 0, 4.12, 1.06, { tama: 0 });
      g.kut('sjaj', 1.26, 0.82, 0.3, 0, 4.12, 0.9, { boja: '#a91f15', tama: 0, ivica: 0.06 });
    }, 0.86);
  if (ima.has('klima')) {
    const { x, y, z } = KLIMA;
    g.kut('sat', 3.5, 1.15, 0.95, x, y, z, { boja: '#f1ece0', ivica: 0.2, tama: 0.2 });
    g.kut('sat', 3.1, 0.2, 0.5, x, y - 0.5, z + 0.32, { boja: '#3a3f42', ivica: 0.06, tama: 0, rx: 0.5 });
    g.kut('sat', 3.2, 0.06, 0.05, x, y + 0.1, z + 0.48, { boja: '#c9c2b0', ivica: 0.02, tama: 0 });
    g.slika('klima', 90, 40, (c, w, h) => {
      c.fillStyle = '#16302a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#7dffb0';
      c.textAlign = 'center';
      c.font = '700 28px "Courier New",monospace';
      c.fillText('16°', w / 2, 30);
    }, 0.62, 0.28, x + 1.2, y + 0.3, z + 0.485, { tama: 0 });
  }
  if (ima.has('skeniranje')) {
    // Skener na pultu; svjetlo ispod stakla šeta (crta ga `Oprema`).
    const { x, z } = SKENER;
    g.kut('sat', 2, 0.26, 1.3, x, 0.55, z, { boja: '#d3c9ad', ivica: 0.07 });
    g.kut('sat', 1.76, 0.03, 1.08, x, 0.685, z, { boja: '#12201c', ivica: 0.01, tama: 0 });
    g.kut('sat', 2, 0.12, 1.25, x, 1.22, z - 0.86, { boja: '#e2dabf', rx: -1.2, ivica: 0.05 });
  }
  if (ima.has('nova-zgrada')) {
    // Mermer preko starog: pilastri u hodniku i novo lice pregrade s mesinganim kapitelima.
    for (const x of [-3.3, 8.6]) mermer(g, x, 3, P.z + 0.3, 1, 18, 7.6);
    if (!podrum) {
      for (const s of [-1, 1]) mermer(g, s * 5.15, 4.9, PULT_Z + 0.52, 1.15, 8.4, 7.9);
      g.kut('sjaj', 13, 0.95, 0.3, 0, 9.15, PULT_Z + 0.6, { boja: '#ece6da', tama: 0.1, ivica: 0.08 });
      g.kut('metal', 13, 0.1, 0.36, 0, 8.72, PULT_Z + 0.6, { boja: M.mesing, tama: 0, ivica: 0.03 });
    }
  }
}

/** Kaneliran mermerni stub s mesinganim kapitelom. */
function mermer(g: Gradnja, x: number, y: number, z: number, w: number, h: number, kapitel: number) {
  g.kut('sjaj', w, h, 0.5, x, y, z, { boja: '#ece6da', tama: 0.1, ivica: 0.08, baca: false });
  g.kut('metal', w * 1.3, 0.4, 0.76, x, kapitel, z + 0.05, { boja: M.mesing, tama: 0, baca: false });
  for (const s of [-0.28, 0, 0.28]) g.kut('mat', 0.07, h - 1.4, 0.05, x + s * w, y - 0.3, z + 0.26, { boja: '#bfb6a4', tama: 0, ivica: 0.01, baca: false });
}

/** Zlatne makaze za vrpcu, poluotvorene. */
export function makaze(g: Gradnja) {
  for (const s of [-1, 1])
    g.na(0, 0, s * 0.06, 0, () => {
      g.kut('metal', 0.3, 2, 0.09, 0, 1, 0, { boja: '#f0c659', tama: 0, ivica: 0.03 });
      g.kut('metal', 0.18, 0.5, 0.08, s * 0.05, 2.1, 0, { boja: '#f0c659', tama: 0, ivica: 0.03, rz: s * 0.12 });
      g.obruc('metal', 0.42, 0.11, s * 0.24, -0.52, 0, { boja: '#e0b040', tama: 0, s: [1, 1.25, 1] }, 20, 7);
    }, 1, 0, s * 0.42);
  g.kugla('metal', 0.14, 0, 0, 0.1, { boja: '#a87e2c' }, 10);
}
