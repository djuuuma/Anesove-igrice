import * as THREE from 'three';
import { RADNIK_SALTERA, RASPORED, SALTERI, type Izracun, type Lik, type MjestoId, type NabavkaId, type SalterId, type Signal, type Stanje } from '../../ugovor';
import { PRAGOVI } from '../../data/salteri';
import { SALTERI_TEKST, celnikIme } from '../../tekst';
import { ugasiGeometrije, type Alat } from '../alat';
import type { Cestice } from '../cestice';
import { izSusjeda, type Kamera } from '../kamera';
import { Atlas, Gradnja, samoPogled } from '../gradnja';
import type { Grijanje } from '../grijanje';
import { komadiLika, napraviLika } from '../likovi';
import type { Materijali } from '../materijali';
import { cedulja, emajl } from '../natpisi';
import type { Komadi } from '../poslovi';
import { M, kutijaArhive, plocica, printer, stolica } from '../predmeti';
import type { Lampa } from '../svjetlo';
import { sjenaLika } from '../red';
import { Cinovnici, mjestaIza, saradnika } from './cinovnici';
import { TEME, ZID_Z } from './teme';
import { izgled } from './izgledi';
import { stilZa, zid, type Stil } from './zidovi';

const K = RASPORED.KORAK_SALTERA;
const LAMPA_OTVOREN: Lampa = { p: [2.9, 8.4, 3.6], c: [-0.2, 0.4, -2.2], boja: '#ffe3bf', jacina: 185, ugao: 1 };
const LAMPA_ZATVOREN: Lampa = { p: [-1.2, 11, 5.5], c: [0, 0.5, -4.5], boja: '#d6dcd8', jacina: 95, ugao: 1.35, lice: 0 };

interface Sagradjeno {
  grupa: THREE.Group;
  atlas: Atlas;
}

interface Salter {
  id: SalterId;
  n: number;
  x: number;
  grupa: THREE.Group;
  ljuska: Sagradjeno | null;
  /** Ključ po kojem je ljuska sagrađena. */
  kljuc: string;
  zeljeni: string;
  /** Ljuska koja čeka da se šalter otvori. */
  unaprijed: { kljuc: string; d: Sagradjeno } | null;
  otvoren: boolean;
  ekipa: Sagradjeno | null;
  kljucEkipe: string;
  zeljenaEkipa: string;
  broj: number;
  pragova: number;
  sef: boolean;
  lik: Lik | null;
  sjenaLika: boolean;
  /** Puni model; na početku ga svaki lik ima. */
  blizu: boolean;
  /** Kratak poskok kad se zaposli novi radnik (1 → 0). */
  skok: number;
}

/** Osam šaltera u nizu desno od stola. Otvoren je mala scena sa svojim radnikom, zatvoren stoji pod folijom. */
export class Salteri {
  readonly grupa = new THREE.Group();
  readonly svi: Salter[];
  private cinovnici: Cinovnici;
  private zatvoreno: (Sagradjeno & { mjesto: MjestoId }) | null = null;
  /** Zatvoren šalter iz prošlog mjesta: stoji dok se svi ne zamijene. */
  private staro: Sagradjeno[] = [];
  private folijaGeo = new THREE.PlaneGeometry(12.9, 15.6, 22, 20);
  private folijaMat: THREE.MeshPhysicalMaterial;
  /** Upravo otvoren šalter; folija čeka dok iza nje nije sve sagrađeno. */
  private otvara: Salter | null = null;
  /** Ljuska koju će trebati sljedeći šalter kad se otvori. */
  private sljedeci: { q: Salter; kljuc: string; stil: Stil } | null = null;
  /** Folija koja upravo pada: šalter, vrijeme i njen materijal. */
  private pada: { s: Salter; t: number; mesh: THREE.Mesh } | null = null;
  private padaMat: THREE.MeshPhysicalMaterial;
  private padaSpremna = false;
  private uPad = { value: 0 };
  private vrpca: THREE.Mesh[] = [];
  private stil: Stil = 'podrum';
  private nabavka: readonly NabavkaId[] = [];
  private mjesto: MjestoId = 'vares';
  private celnik: Lik | null = null;
  private dugme: THREE.Mesh;
  private dugmeMat = new THREE.MeshPhysicalMaterial({ color: '#b3261e', roughness: 0.22, clearcoat: 1, emissive: '#ff3b1e', emissiveIntensity: 0 });
  private punjenje = 0;
  private zadnje: Stanje | null = null;
  /** 0–1: koliko vrijedno se radi (događaji ga spuste). */
  posao = 1;
  /** Skener u matičnom: svijetla pruga. */
  private pruga: THREE.Mesh;
  private prugaMat = new THREE.MeshBasicMaterial({ color: '#7dffb0' });

  constructor(private mat: Materijali, private alat: Alat, private c: Cestice, private grijanje: Grijanje) {
    this.svi = SALTERI.map((id, i) => {
      const grupa = new THREE.Group();
      grupa.position.x = (i + 1) * K;
      this.grupa.add(grupa);
      return {
        id, n: i + 1, x: (i + 1) * K, grupa, ljuska: null, kljuc: '', zeljeni: 'zatvoren|vares', unaprijed: null, otvoren: false,
        ekipa: null, kljucEkipe: '', zeljenaEkipa: '', broj: 0, pragova: 0, sef: false, lik: null, sjenaLika: true, blizu: true, skok: 0,
      };
    });
    this.cinovnici = new Cinovnici(alat);
    this.grupa.add(this.cinovnici.grupa);
    // Folija: nabori su u obliku, a sitni prelomi u slici.
    const p = this.folijaGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setZ(i, Math.sin(x * 1.7 + Math.sin(y * 0.6)) * 0.3 * (0.35 + (7.8 - y) / 16) + Math.sin(x * 4.1 + y * 0.8) * 0.09);
    }
    this.folijaGeo.computeVertexNormals();
    const folija = () => new THREE.MeshPhysicalMaterial({
      color: '#c4d0d0', roughness: 0.34, transparent: true, opacity: 0.5, side: THREE.DoubleSide, forceSinglePass: true, envMapIntensity: 1.5, depthWrite: false,
      bumpScale: 5, bumpMap: alat.tekstura('folija', 512, 512, (g, w, h, r) => {
        g.fillStyle = '#808080';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) {
          g.strokeStyle = r.n() > 0.5 ? '#ffffff38' : '#00000030';
          g.lineWidth = r.od(1, 6);
          let x = r.n() * w;
          let y = r.n() * h;
          g.beginPath();
          g.moveTo(x, y);
          for (let k = 0; k < 3; k++) g.lineTo((x += r.od(-34, 34)), (y += r.od(-20, 70)));
          g.stroke();
        }
      }, { boja: false }),
    });
    this.folijaMat = folija();
    this.padaMat = folija();
    this.padaMat.onBeforeCompile = (s) => {
      s.uniforms.uPad = this.uPad;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPad;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float vis = position.y + 7.8;
          float kad = clamp(uPad * 1.9 - (15.6 - vis) * .05, 0., 1.6);
          float pao = min(vis, vis * kad * kad);
          transformed.y -= pao;
          float gu = pao / max(vis, .01);
          transformed.z += gu * (.8 + sin(position.x * 2.3 + position.y * 1.9) * .9);
          transformed.x += gu * sin(position.y * 2.7) * .5;
          transformed.y += gu * (.5 + .5 * sin(position.x * 3.1 + position.y * 2.2)) * 1.1;`);
    };
    this.padaMat.customProgramCacheKey = () => 'salter-folija-pada';
    // Crvena vrpca iz dva dijela.
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(6.6, 0.62, 14, 1).translate(s * 3.3, 0, 0);
      const m = new THREE.Mesh(g, alat.materijal('vrpca', () => new THREE.MeshStandardMaterial({ color: '#b3261e', roughness: 0.4, side: THREE.DoubleSide })));
      m.visible = false;
      this.vrpca.push(m);
      this.grupa.add(m);
    }
    this.dugme = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 10, 0, Math.PI * 2, 0, 1.35).scale(1, 0.72, 1), this.dugmeMat);
    this.dugme.visible = false;
    this.pruga = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 1.25), this.prugaMat);
    this.pruga.visible = false;
    this.grupa.add(this.dugme, this.pruga);
  }

  primijeni(s: Stanje, i: Izracun) {
    this.punjenje = s.celnik;
    if (this.zadnje?.salteri === s.salteri && this.zadnje.nabavka === s.nabavka && this.mjesto === s.mjesto) return;
    this.zadnje = s;
    this.stil = stilZa(Math.max(1, i.otvorenih));
    this.nabavka = s.nabavka;
    if (s.mjesto !== this.mjesto) {
      this.mjesto = s.mjesto;
      this.celnik?.unisti();
      if (this.celnik) this.grupa.remove(this.celnik.grupa);
      this.celnik = null;
    }
    for (const q of this.svi) {
      const st = s.salteri[q.id];
      q.broj = st.zaposleni;
      q.otvoren = st.zaposleni > 0;
      q.sef = st.sef !== null;
      q.pragova = PRAGOVI.filter((p) => st.zaposleni >= p).length;
      q.zeljeni = q.otvoren ? this.kljucLjuske(q.id, this.stil) : `zatvoren|${s.mjesto}`;
      q.zeljenaEkipa = q.otvoren ? `${saradnika(q.broj, q.n)}|${q.pragova}|${q.sef}|${Math.min(9, Math.round(Math.log2(q.broj + 1)))}|${this.stil}` : '';
    }
    const prvi = this.svi.find((q) => !q.otvoren);
    const stil = stilZa(Math.max(1, i.otvorenih + 1));
    this.sljedeci = prvi ? { q: prvi, kljuc: this.kljucLjuske(prvi.id, stil), stil } : null;
  }

  private kljucLjuske(id: SalterId, stil: Stil): string {
    return `${stil}|${this.dodaci(id)}|${this.mjesto}`;
  }

  /** Nabavka koja se vidi na ovom šalteru. */
  private dodaci(id: SalterId): string {
    return (['drugi-printer', 'stolice', 'skeniranje'] as const).filter((n) => this.nabavka.includes(n) && (n === 'stolice' || (n === 'skeniranje' ? id === 'maticni' : id === 'pisarnica'))).join();
  }

  /** Predstava otvaranja: kad je iza folije sve sagrađeno, folija padne i vrpca se presiječe. */
  otvori(id: SalterId) {
    this.otvara = this.svi[SALTERI.indexOf(id)]!;
    if (this.pada) this.grupa.remove(this.pada.mesh);
    this.pada = null;
    this.probajPad();
  }

  private probajPad() {
    const q = this.otvara;
    if (!q || q.kljuc !== q.zeljeni || q.kljucEkipe !== q.zeljenaEkipa || !q.lik) return;
    this.otvara = null;
    const mesh = new THREE.Mesh(this.folijaGeo, this.padaMat);
    mesh.position.set(q.x, 1.9, 2.75);
    mesh.renderOrder = 4;
    this.grupa.add(mesh);
    this.uPad.value = 0;
    this.pada = { s: q, t: 0, mesh };
    for (const v of this.vrpca) {
      v.visible = true;
      v.position.set(q.x, 1.4, 3.3);
      v.rotation.set(0, 0, 0);
    }
  }

  /** Otvaranje je najavljeno, a folija još stoji. */
  get cekaPad(): boolean {
    return this.otvara !== null;
  }

  /** Novi zaposleni: ekipa poskoči. */
  zaposlen(id: SalterId) {
    this.svi[SALTERI.indexOf(id)]!.skok = 1;
  }

  signal(s: Signal) {
    for (const q of this.svi) {
      if (!q.lik || !q.ljuska) continue;
      if ('salter' in s && s.salter !== q.id) continue;
      if (s.tip === 'pecat' || s.tip === 'stranka') continue;
      q.lik.signal(s);
    }
    this.celnik?.signal(s);
  }

  lampa(n: number): Lampa {
    const q = this.svi[n - 1];
    return q?.otvoren ? LAMPA_OTVOREN : LAMPA_ZATVOREN;
  }

  private ugasi(d: Sagradjeno | null, iz: THREE.Group) {
    if (!d) return;
    iz.remove(d.grupa);
    ugasiGeometrije(d.grupa);
    this.mat.zaboravi(d.atlas);
  }

  /** Skloni ono što sada stoji na mjestu šaltera. */
  private isprazni(q: Salter) {
    this.ugasi(q.ljuska, q.grupa);
    q.ljuska = null;
    for (const c of [...q.grupa.children]) if (c.name === 'zatvoreno') q.grupa.remove(c);
  }

  private zatvori(q: Salter) {
    q.kljuc = q.zeljeni;
    this.isprazni(q);
    if (q.lik) {
      q.grupa.remove(q.lik.grupa);
      q.lik.unisti();
      q.lik = null;
      q.sjenaLika = q.blizu = true;
    }
    const k = this.zatvoreno!.grupa.clone();
    k.name = 'zatvoreno';
    q.grupa.add(k);
  }

  private postavi(q: Salter, kljuc: string, d: Sagradjeno) {
    this.isprazni(q);
    q.kljuc = kljuc;
    q.ljuska = d;
    q.grupa.add(d.grupa);
    if (q.lik && q.lik.grupa.parent !== q.grupa) q.grupa.add(q.lik.grupa);
  }

  private *napraviRadnika(q: Salter): Komadi {
    if (q.lik) return;
    yield* komadiLika(RADNIK_SALTERA[q.id], this.alat);
    if (q.lik) return;
    const lik = napraviLika(RADNIK_SALTERA[q.id], this.alat);
    lik.grupa.position.set(0, 0, -2.6);
    lik.radi(1);
    yield true;
    yield* this.grijanje.zagrij(lik.grupa);
    q.lik = lik;
    q.sjenaLika = q.blizu = true;
    if (q.ljuska) q.grupa.add(lik.grupa);
  }

  private *sagradiLjusku(q: Salter, stil: Stil): Generator<boolean | void, Sagradjeno> {
    while (!this.mat.spreman(this.mjesto, stil)) yield true;
    const atlas = new Atlas(1024, 512, this.alat.kvalitet === 0 ? 0.6 : 1);
    let d: Sagradjeno | null = null;
    let gotova = false;
    try {
      const grupa = yield* this.ljuska(q, stil, atlas);
      d = { grupa, atlas };
      yield* this.grijanje.zagrij(grupa) as Generator<boolean | void, void>;
      gotova = true;
      return d;
    } finally {
      if (!gotova) {
        if (d) ugasiGeometrije(d.grupa);
        this.mat.zaboravi(atlas);
      }
    }
  }

  private *ljuska(q: Salter, st: Stil, atlas: Atlas): Generator<void, THREE.Group> {
    const g = new Gradnja(this.mat, atlas);
    const grupa = new THREE.Group();
    const o = izgled(this.mjesto, st);
    const [drvo, bojaDrveta] = o.drvo;
    const d = { boja: bojaDrveta } as const;
    const lak = st === 'uprava' || st === 'palata';
    const z = zid(this.mat, this.mjesto, st, -7, 7, -8, 13, ZID_Z);
    grupa.add(z);

    // Pult: ploča, prednja strana s kasetama i metalna ivica.
    g.kut(o.sto[0], 14, 0.5, 3.5, 0, -0.25, 0.5, { boja: o.sto[1], ivica: 0.1, sara: 0.9, tama: 0 });
    g.kut(drvo, 13.8, 7.6, 0.4, 0, -4.2, 1.85, d);
    for (let i = -2; i <= 2; i++) g.kut(drvo, 2.1, 3.6, 0.14, i * 2.6, -2.6, 2.1, { ...d, ivica: 0.1 });
    g.kut('metal', 14, 0.12, 0.08, 0, -0.1, 2.27, { boja: o.metal, tama: 0, ivica: 0.03 });
    for (const s of [-1, 1]) {
      g.kut(drvo, 0.3, 21, 9.6, s * 6.84, 2.5, -2.7, { ...d, ivica: 0.04, tama: 0.4 });
      g.kut(drvo, 1.1, 21, 1.1, s * 6.4, 2.5, 1.9, { ...d, ivica: 0.12 });
      if (lak) for (const y of [-0.2, 8.6]) g.kut('metal', 1.2, 0.16, 1.2, s * 6.4, y, 1.9, { boja: M.mesing, tama: 0, ivica: 0.04 });
    }
    g.kut(drvo, 12.6, 1.8, 0.9, 0, 11, 1.9, { ...d, ivica: 0.1 });
    yield;
    // Emajlirana tabla na lancima.
    const ime = SALTERI_TEKST[q.id].ime;
    g.slika('tabla', 420, 130, emajl([`ŠALTER ${q.n}`, ime.toUpperCase()], st === 'podrum' ? '#3d4a4a' : '#1f4676'), 4.5, 1.4, 0, 7.85, 0.9, { tama: 0 });
    g.kut('sat', 4.6, 1.5, 0.08, 0, 7.85, 0.84, { boja: '#16283c', ivica: 0.02, tama: 0 });
    for (const s of [-1.9, 1.9]) for (let i = 0; i < 6; i++) g.obruc('metal', 0.1, 0.025, s, 8.7 + i * 0.24, 0.86, { boja: M.celik, ry: i % 2 ? PI2 : 0, s: [0.7, 1.4, 1], tama: 0 }, 8, 4);
    // Dvije visilice s abažurom.
    for (const s of [-1, 1]) {
      const x = s * 3.45;
      const b = lak ? M.mesing : o.lampa;
      g.valj('sat', 0.03, 0.03, 4, x, 9.4, -0.6, { boja: '#241d18', tama: 0, baca: false }, 5);
      g.tok(lak ? 'metal' : 'sjaj', [[0.92, 6.9], [0.84, 7.1], [0.44, 7.45], [0.16, 7.6], [0.1, 7.8]], x, 0, -0.6, { boja: b, tama: 0 }, 24, 3);
      g.kugla('svijetli', 0.3, x, 6.98, -0.6, { boja: SIJALICA, baca: false }, 12);
      g.ravan('sjaji', 4.6, 4.6, x, 6.85, -0.2, { boja: OREOL });
    }
    yield;
    TEME[q.id](g);
    yield;
    const n = NA_PULTU[q.id];
    if (n) g.slika('na-pultu', 190, 110, cedulja(n, '#2b2622', '#e6d9b8'), 1.9, 1.1, q.n % 2 ? 2.6 : -2.6, -1.55, 2.19, { rz: q.n % 2 ? 0.04 : -0.05, tama: 0 });
    if (this.nabavka.includes('stolice')) g.na(4.75, -5.3, -3.7, -0.5, () => stolica(g, true, st === 'palata' ? '#5a1a18' : '#2f4a3d'));
    if (q.id === 'pisarnica' && this.nabavka.includes('drugi-printer')) g.na(-3.05, 1.12, 0.42, 0.28, () => printer(g), 0.72);
    if (q.id === 'maticni' && this.nabavka.includes('skeniranje')) {
      // Skener na sredini pulta, ispred ruku.
      g.kut('sat', 2.1, 0.26, 1.5, 0, 0.14, 1.25, { boja: '#d3c9ad', ivica: 0.07 });
      g.kut('sat', 1.8, 0.03, 1.28, 0, 0.27, 1.25, { boja: '#12201c', ivica: 0.01, tama: 0 });
      // Poklopac je samo odškrinut (ne pokriva radnicu), a ispod viri krštenica.
      g.kut('mat', 1.5, 0.02, 1.1, 0.15, 0.3, 1.5, { boja: '#f3ead2', ry: 0.08, ivica: 0.004, tama: 0 });
      g.kut('sat', 2.1, 0.12, 1.5, 0, 0.52, 1.2, { boja: '#e2dabf', rx: -0.22, ivica: 0.05 });
      g.sjena(0, 0, 1.25, 3, 2.3);
    }
    if (q.id === 'kabinet') {
      g.na(3.05, 6.42, ZID_Z + 0.75, 0, () => plocica(g, celnikIme(this.mjesto), 2.7, 0.62));
      g.valj('metal', 0.78, 0.86, 0.22, 0, 0.11, 1.25, { boja: M.mesing, tama: 0 }, 26);
      g.sjena(0, 0, 1.25, 2.6, 2.4);
    }
    yield;
    grupa.add(yield* g.slozi(true, [izSusjeda(-1, 5.85, 1.35), izSusjeda(1, 5.85, 1.35)]));
    return grupa;
  }

  /** Stolovi saradnika, hrpe na pultu, zvjezdice za pragove i šefova pločica. */
  private *sagradiEkipu(q: Salter): Komadi {
    const kljuc = q.zeljenaEkipa;
    if (!q.otvoren) {
      q.kljucEkipe = kljuc;
      this.ugasi(q.ekipa, q.grupa);
      q.ekipa = null;
      return;
    }
    const atlas = new Atlas(300, 80, 1);
    const g = new Gradnja(this.mat, atlas);
    const n = saradnika(q.broj, q.n);
    for (let i = 0; i < n; i++) {
      const [x, y, z, s] = mjestaIza(q.n)[i]!;
      const f = i * 3 + q.n;
      g.kut('lamperija', 3 * s, 0.1, 1.2 * s, x, y - 0.05, z + 1.15 * s + 0.2, { ivica: 0.02, tama: 0 });
      g.kut('lamperija', 3 * s, 2.6, 0.1, x, y - 1.3, z + 1.7 * s + 0.2, { ivica: 0.02 });
      if (f % 3) {
        g.kut('sat', 1.25 * s, 1.05 * s, 0.2, x + 0.5 * s, y + 0.6 * s, z + 1.2 * s + 0.2, { boja: '#cdc3a6', ivica: 0.05, ry: 0.2 });
        g.kut('sat', 0.8 * s, 0.7 * s, 0.4, x + 0.5 * s, y + 0.6 * s, z + 1.2 * s + 0.4, { boja: '#bdb396', ivica: 0.1, ry: 0.2 });
      }
      hrpica(g, x - 0.95 * s, y, z + 1.2 * s + 0.2, 0.7 * s, 0.25 + (f % 4) * 0.22, f);
      if (f % 2) g.valj('sjaj', 0.12, 0.09, 0.24, x - 0.2, y + 0.12, z + 1.55 * s + 0.1, { boja: ['#a3271e', '#27425f', '#f1eadb'][f % 3], tama: 0 }, 10);
    }
    // Hrpe na krajevima pulta rastu s brojem zaposlenih.
    const v = Math.min(3.4, Math.log2(q.broj + 1) * 0.42);
    const kab = q.id === 'kabinet';
    // Desno od direktorice stoji čelnik: tu hrpa ostaje niska.
    hrpica(g, 4.75, 0, 0.7, 1.7, kab ? Math.min(0.7, v) : v, q.n);
    if (q.broj >= 4) hrpica(g, -4.8, 0, 0.6, 1.7, v * 0.72, q.n + 3);
    if (q.broj >= 60 && !kab) hrpica(g, 5.5, 0, -0.9, 1.6, v * 1.15, q.n + 5);
    if (q.broj >= 20) g.na(-5.3, 0, -0.9, 0.2, () => kutijaArhive(g, 'JOŠ POSLA', 1.6, 1.2, 1.2));
    // Kao na hotelu: zvjezdica za svaki pređeni prag.
    if (q.pragova) {
      const w = q.pragova * 0.46 + 0.3;
      g.kut('orah', w, 0.5, 0.1, 0, 6.82, 0.86, { ivica: 0.04, tama: 0 });
      for (let i = 0; i < q.pragova; i++) g.stavi('metal', ZVIJEZDA, (i - (q.pragova - 1) / 2) * 0.46, 6.82, 0.93, { boja: '#ecc25a', s: 0.19, tama: 0, baca: false });
    }
    if (q.sef) g.na(-0.02, 0.24, q.id === 'kabinet' ? 2.05 : q.id === 'maticni' ? 2.1 : 1.85, 0, () => plocica(g, 'ŠEF JE TU', 1.6, 0.38), 1, -0.4);
    yield;
    let grupa: THREE.Group | null = null;
    let gotova = false;
    try {
      grupa = yield* g.slozi(false);
      yield* this.grijanje.zagrij(grupa);
      gotova = true;
    } finally {
      if (!gotova) {
        if (grupa) ugasiGeometrije(grupa);
        this.mat.zaboravi(atlas);
      }
    }
    this.ugasi(q.ekipa, q.grupa);
    q.kljucEkipe = kljuc;
    q.ekipa = { grupa, atlas };
    q.grupa.add(grupa);
  }

  /** Zatvoren šalter: mrak, skela, vreće i namještaj pod čaršafima iza folije. */
  private *gradiZatvoreno(): Komadi {
    const { mjesto } = this;
    while (!this.mat.spreman(mjesto, 'podrum')) yield true;
    const atlas = new Atlas(512, 256, 1);
    const g = new Gradnja(this.mat, atlas);
    const grupa = new THREE.Group();
    grupa.add(zid(this.mat, mjesto, 'podrum', -7, 7, -8, 13, ZID_Z));
    g.kut('staro', 14, 0.5, 3.5, 0, -0.25, 0.5, { boja: '#8d7c68', ivica: 0.1 });
    g.kut('staro', 13.8, 7.6, 0.4, 0, -4.2, 1.85, { boja: '#8d7c68' });
    for (const s of [-1, 1]) {
      g.kut('mat', 0.3, 21, 9.6, s * 6.84, 2.5, -2.7, { boja: '#6f6c5c', ivica: 0.04 });
      g.kut('staro', 1.1, 21, 1.1, s * 6.4, 2.5, 1.9, { boja: '#8d7c68', ivica: 0.12 });
    }
    // Skela.
    for (const x of [-3.6, 1.2]) for (const z of [-6.6, -4.8]) g.valj('metal', 0.09, 0.09, 17, x, 0.5, z, { boja: '#8a5a3a', tama: 0.2 }, 6);
    for (const y of [1.8, 5.2]) g.kut('staro', 5.6, 0.16, 2, -1.2, y, -5.7, { boja: '#b99a72' });
    g.valj('metal', 0.07, 0.07, 6, -1.2, 3.5, -4.8, { boja: '#8a5a3a', rz: 0.95, tama: 0 }, 6);
    g.na(-2.4, 1.9, -5.4, 0.2, () => g.tokOstro('sjaj', [[0.5, 0], [0.6, 1], [0.6, 1.06], [0.52, 1.06], [0.46, 0.7], [0, 0.7]], 0, 0, 0, { boja: '#d9d5c4' }, 16));
    // Namještaj pod čaršafom i vreće gipsa.
    g.tok('mat', [[1.7, -4], [1.6, 0.6], [1.35, 2.3], [0.7, 3], [0, 3.1]], 3.6, 0, -4.2, { boja: '#a9a89a', tama: 0.5, s: [1, 1, 0.8] }, 9, 1);
    for (const [x, y, r] of [[-3, 0.35, 0.1], [-2.7, 1, -0.12]] as const) g.kut('mat', 2.1, 0.7, 1.3, x, y, 0.2, { boja: '#b7ae98', ry: r, ivica: 0.26 });
    g.kut('mat', 2.6, 1.6, 0.08, 1.7, 3.6, 2.95, { boja: '#a8814f', rz: -0.05, tama: 0 });
    g.slika('uskoro', 300, 180, (c, w, h) => {
      c.fillStyle = '#d9bd90';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#231d1a';
      c.textAlign = 'center';
      c.font = '700 50px "Segoe Print","Bradley Hand",cursive';
      c.fillText('USKORO', w / 2, 76);
      c.font = '700 27px "Segoe Print","Bradley Hand",cursive';
      c.fillText('(od 2011.)', w / 2, 128);
    }, 2.5, 1.5, 1.7, 3.6, 3, { rz: -0.05, tama: 0 });
    yield;
    grupa.add(yield* g.slozi(false));
    const f = new THREE.Mesh(this.folijaGeo, this.folijaMat);
    f.position.set(0, 1.9, 2.75);
    f.renderOrder = 4;
    grupa.add(f);
    if (this.zatvoreno) this.staro.push(this.zatvoreno);
    this.zatvoreno = { grupa, atlas, mjesto };
    yield* this.grijanje.zagrij(grupa);
    // Folija koja padne kad se šalter otvori ima svoj program; neka čeka spreman.
    if (this.padaSpremna) return;
    this.padaSpremna = true;
    yield* this.grijanje.zagrij(new THREE.Mesh(this.folijaGeo, this.padaMat));
  }

  private pocistiStaro() {
    for (const d of this.staro.splice(0)) {
      this.bezFolije(d.grupa);
      ugasiGeometrije(d.grupa);
      this.mat.zaboravi(d.atlas);
    }
  }

  /** Mreža folije je zajednička svim zatvorenim šalterima. */
  private bezFolije(g: THREE.Group) {
    for (const o of [...g.children]) if ((o as THREE.Mesh).geometry === this.folijaGeo) g.remove(o);
  }

  /** Najbliži kameri kojem nešto nedostaje. */
  private manjka(): Salter | null {
    let naj: Salter | null = null;
    let d = Infinity;
    for (const q of this.svi) {
      if (q.kljuc === q.zeljeni && q.kljucEkipe === q.zeljenaEkipa && (q.lik || !q.otvoren)) continue;
      const u = q === this.otvara ? -1 : Math.abs(q.x - this.kamX);
      if (u < d) {
        d = u;
        naj = q;
      }
    }
    return naj;
  }
  private kamX = 0;

  /** Ima li šta za gradnju; `hitno` = nedostaje nešto što se vidi ili upravo otvara. */
  posla(kam: Kamera): 'ne' | 'da' | 'hitno' {
    this.kamX = kam.x;
    const q = this.manjka();
    if (q) return q === this.otvara || (q.kljuc !== q.zeljeni && kam.vidi(q.x - K / 2, q.x + K / 2, 1.9)) ? 'hitno' : 'da';
    const s = this.sljedeci;
    return (s && (s.q.unaprijed?.kljuc !== s.kljuc || !s.q.lik)) || (this.trebaCelnik && !this.celnik) ? 'da' : 'ne';
  }

  /** Čelnik stoji u Kabinetu, pa se pravi kad je Kabinet otvoren ili prvi na redu. */
  private get trebaCelnik(): boolean {
    const kab = this.svi[7]!;
    return kab.otvoren || this.sljedeci?.q === kab;
  }

  /** Gradi po komadima: prvo ono što je najbliže kameri, pa sljedeći šalter unaprijed. */
  *gradi(): Komadi {
    for (let q = this.manjka(); q; q = this.manjka()) {
      while (this.zatvoreno?.mjesto !== this.mjesto) yield* this.gradiZatvoreno();
      if (q.kljuc !== q.zeljeni) {
        if (!q.otvoren) this.zatvori(q);
        else {
          const kljuc = q.zeljeni;
          const u = q.unaprijed;
          q.unaprijed = null;
          if (u?.kljuc === kljuc) this.postavi(q, kljuc, u.d);
          else {
            this.ugasi(u?.d ?? null, q.grupa);
            const d = yield* this.sagradiLjusku(q, this.stil);
            // Dok se gradilo, šalter se možda zatvorio (odlazak u drugo mjesto).
            if (q.otvoren) this.postavi(q, kljuc, d);
            else this.ugasi(d, q.grupa);
          }
        }
      } else if (q.kljucEkipe !== q.zeljenaEkipa) yield* this.sagradiEkipu(q);
      else yield* this.napraviRadnika(q);
      yield;
    }
    this.pocistiStaro();
    const s = this.sljedeci;
    for (const q of this.svi) {
      if (!q.unaprijed || q === s?.q) continue;
      this.ugasi(q.unaprijed.d, q.grupa);
      q.unaprijed = null;
    }
    if (s && s.q.unaprijed?.kljuc !== s.kljuc) {
      const d = yield* this.sagradiLjusku(s.q, s.stil);
      this.ugasi(s.q.unaprijed?.d ?? null, s.q.grupa);
      s.q.unaprijed = { kljuc: s.kljuc, d };
      yield;
    }
    if (s) yield* this.napraviRadnika(s.q);
    if (this.trebaCelnik) yield* this.napraviCelnika();
  }

  private *napraviCelnika(): Komadi {
    if (this.celnik) return;
    const id = this.mjesto;
    yield* komadiLika(`celnik-${id}`, this.alat);
    const c = napraviLika(`celnik-${id}`, this.alat);
    c.grupa.position.set(this.svi[7]!.x + 3.45, 0.1, -5.7);
    c.detalj(false);
    sjenaLika(c.grupa, false);
    yield true;
    yield* this.grijanje.zagrij(c.grupa);
    if (id !== this.mjesto || this.celnik) return c.unisti();
    this.celnik = c;
    this.grupa.add(c.grupa);
  }

  /** Otvara se šalter ili je ekipa upravo poskočila. */
  get miceSe(): boolean {
    return this.pada !== null || this.svi.some((q) => q.skok > 0 && q.grupa.visible);
  }

  crtaj(dt: number, t: number, kam: Kamera) {
    const { x } = kam;
    this.cinovnici.pocni();
    let neko = false;
    // Najviše dva radnika odjednom: onaj ispred kamere i bliži susjed.
    let prvi: Salter | null = null;
    let drugi: Salter | null = null;
    for (const q of this.svi) {
      if (!q.lik || !q.ljuska || !kam.vidi(q.x - 1.8, q.x + 1.8, -2.6)) continue;
      const d = Math.abs(q.x - x);
      if (!prvi || d < Math.abs(prvi.x - x)) {
        drugi = prvi;
        prvi = q;
      } else if (!drugi || d < Math.abs(drugi.x - x)) drugi = q;
    }
    // U Kabinetu je drugi lik čelnik, pa susjed ustupa mjesto čim izađe iz sredine kadra.
    if (prvi === this.svi[7] && Math.abs(this.svi[7]!.x - x) < 4) drugi = null;
    for (const q of this.svi) {
      const vidi = kam.vidi(q.x - K / 2, q.x + K / 2, 1.9);
      q.grupa.visible = vidi;
      q.skok = Math.max(0, q.skok - dt * 2.6);
      if (!vidi) continue;
      neko = true;
      // Pravu sjenku baca samo šalter ispred kamere (tu je i lampa); susjedi vire s ruba kadra.
      if (q.ljuska) {
        sjenka(q.ljuska.grupa, Math.abs(q.x - x) < K / 2 + 0.5);
        const s = kam.strana(q.x);
        for (const o of q.ljuska.grupa.children) samoPogled(o, s ? (s < 0 ? 0 : 1) : null);
      }
      if (!q.otvoren || !q.ljuska) continue;
      const tempo = this.posao * Math.min(1, 0.42 + Math.log10(q.broj + 1) * 0.3);
      if (q.lik) {
        // Puni model ima samo radnik u sredini kadra; mijenja se dok kamera klizi ili dok se ne vidi.
        const puni = q === prvi && Math.abs(q.x - x) < (q.blizu ? 5.6 : 4.2);
        if (puni !== q.blizu && (kam.klizi || !q.lik.grupa.visible)) q.lik.detalj((q.blizu = puni));
        q.lik.grupa.visible = q === prvi || q === drugi;
      }
      if (q.lik?.grupa.visible) {
        const blizu = q === prvi && Math.abs(q.x - x) < K / 2;
        if (blizu !== q.sjenaLika) {
          q.sjenaLika = blizu;
          sjenaLika(q.lik.grupa, blizu);
        }
        q.lik.radi(tempo);
        q.lik.raspolozenje(0.58 + tempo * 0.27);
        q.lik.gledaj(Math.sin(t * 0.23 + q.n) > 0.25 ? kam.kam.position : null);
        q.lik.zivi(dt);
      }
      if (q.ekipa) q.ekipa.grupa.position.y = Math.sin(q.skok * Math.PI) * 0.1 * q.skok;
      this.cinovnici.dodaj(q.x, q.n, saradnika(q.broj, q.n), tempo, t);
    }
    this.cinovnici.gotovo();
    this.grupa.visible = neko || this.pada !== null;

    const kab = this.svi[7]!;
    const kv = kab.otvoren && kab.grupa.visible && Math.abs(kab.x - x) < K / 2;
    this.dugme.visible = kab.otvoren && kab.grupa.visible;
    if (kv) {
      this.celnik?.zivi(dt);
      const pun = this.punjenje >= 1;
      this.dugme.position.set(kab.x, 0.2 + (pun ? Math.sin(t * 5) * 0.03 : -0.12 * (1 - this.punjenje)), 1.25);
      this.dugmeMat.emissiveIntensity = pun ? 0.9 + Math.sin(t * 5) * 0.5 : this.punjenje * 0.25;
    }
    if (this.celnik) this.celnik.grupa.visible = kv;
    const mat = this.svi[1]!;
    this.pruga.visible = mat.grupa.visible && mat.otvoren && this.nabavka.includes('skeniranje');
    if (this.pruga.visible) {
      this.pruga.position.set(mat.x + Math.sin(t * 1.7) * 0.8, 0.3, 1.25);
      this.prugaMat.color.set('#7dffb0').multiplyScalar(1.3 + Math.sin(t * 40) * 0.1);
    }
    this.probajPad();
    this.crtajOtvaranje(dt);
  }

  private crtajOtvaranje(dt: number) {
    const p = this.pada;
    if (!p) return;
    const prije = p.t;
    p.t += dt;
    const x = p.s.x;
    // 0,25 s mirno, pa škare presijeku vrpcu i folija padne.
    const f = Math.max(0, p.t - 0.55);
    this.uPad.value = f * 1.15;
    p.mesh.visible = f < 1.5;
    this.padaMat.opacity = 0.62 * Math.min(1, Math.max(0, (1.5 - f) * 2.5));
    const v = Math.max(0, p.t - 0.35);
    this.vrpca.forEach((m, i) => {
      const s = i ? 1 : -1;
      m.position.set(x + s * v * v * 5, 1.4 - v * v * 11, 3.3);
      m.rotation.set(v * 2.2, 0, s * v * 1.7);
      m.visible = v < 1.1;
    });
    if (prije < 0.35 && p.t >= 0.35)
      for (let i = 0; i < 26; i++) {
        this.c.dodaj({
          x: x + (Math.random() - 0.5) * 1.4, y: 1.6, z: 3.5, vx: (Math.random() - 0.5) * 9, vy: 4 + Math.random() * 7, vz: Math.random() * 2,
          boja: KONFETE[i % KONFETE.length]!, a: 1, v0: 0.26, v1: 0.22, zivot: 1.6 + Math.random() * 0.8, tezina: 9, otpor: 1.2, oblik: 1,
        });
      }
    if (prije < 1.35 && p.t >= 1.35)
      for (let i = 0; i < 34; i++)
        this.c.dodaj({
          x: x + (Math.random() - 0.5) * 11, y: -0.4 + Math.random() * 1.2, z: 2.9, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2.4, vz: Math.random() * 1.6,
          boja: PRASINA, a: 0.24, v0: 1, v1: 4.2, zivot: 1.5 + Math.random(), otpor: 1.6,
        });
    if (p.t > 2.2) {
      this.grupa.remove(p.mesh);
      this.pada = null;
    }
  }

  /** Zraka → šalter, čelnik ili ništa. */
  pogodak(ray: THREE.Ray, x: number, pola: number): 'celnik' | SalterId | null {
    const kab = this.svi[7]!;
    if (kab.otvoren && kab.grupa.visible) {
      KUT.min.set(kab.x + 1.5, 0, -6.2);
      KUT.max.set(kab.x + 5, 6.4, -3.8);
      if (ray.intersectsBox(KUT)) return 'celnik';
      KUT.min.set(kab.x - 1, -0.1, 0.3);
      KUT.max.set(kab.x + 1, 0.9, 2.2);
      if (ray.intersectsBox(KUT)) return 'celnik';
    }
    for (const q of this.svi) {
      if (Math.abs(q.x - x) > pola + 7) continue;
      KUT.min.set(q.x - 6.9, -8, ZID_Z);
      KUT.max.set(q.x + 6.9, 12, 2.4);
      if (ray.intersectsBox(KUT)) return q.id;
    }
    return null;
  }

  unisti() {
    for (const q of this.svi) {
      q.lik?.unisti();
      this.ugasi(q.ljuska, q.grupa);
      this.ugasi(q.ekipa, q.grupa);
      this.ugasi(q.unaprijed?.d ?? null, q.grupa);
    }
    this.celnik?.unisti();
    if (this.zatvoreno) this.staro.push(this.zatvoreno);
    this.pocistiStaro();
    this.cinovnici.unisti();
    for (const v of this.vrpca) v.geometry.dispose();
    this.folijaGeo.dispose();
    this.folijaMat.dispose();
    this.padaMat.dispose();
    this.dugme.geometry.dispose();
    this.dugmeMat.dispose();
    this.pruga.geometry.dispose();
    this.prugaMat.dispose();
  }
}

/** Uključi ili isključi pravu sjenku cijele prostorije (mreža je u podgrupi iz `Gradnja.gotovo`). */
export const sjenka = (g: THREE.Object3D, da: boolean) => {
  for (const d of g.children) for (const o of d.children) if (o.name === 'sjenka') o.visible = da;
};

/** Hrpa papira od nekoliko nejednakih svežnjeva. */
function hrpica(g: Gradnja, x: number, y: number, z: number, w: number, h: number, f: number) {
  const n = Math.max(2, Math.min(9, Math.round(h / 0.2)));
  const b = ['#f3ead2', '#e4d8b8', '#fbf5e4', '#d9c9a0', '#b98f5e'];
  for (let i = 0; i < n; i++)
    g.kut('mat', w * (0.9 + ((i * 7 + f) % 5) * 0.03), h / n - 0.012, w * 1.25, x + Math.sin(i * 2.3 + f) * w * 0.05, y + (h / n) * (i + 0.5), z + Math.cos(i * 1.7 + f) * w * 0.04, {
      boja: b[(i * 3 + f) % 5], ry: Math.sin(i * 3.1 + f) * 0.09, ivica: 0.012, tama: 0.1,
    });
  g.sjena(x, y, z, w * 1.6, w * 1.9);
}

/** Cedulja zalijepljena na prednju stranu pulta. */
const NA_PULTU: Partial<Record<SalterId, readonly string[]>> = {
  pisarnica: ['Kopirnica je', 'preko puta.'], maticni: ['Ne naslanjaj se', 'na pult.'], prijemna: ['Vraćam se', 'odmah. (utorak)'], komunalni: ['Rupe prijaviti', 'u duplikatu.'],
  katastar: ['Djed nije', 'dokument.'], urbanizam: ['Balkoni:', 'šalter 9.'], nabavke: ['Tender je', 'bio jučer.'],
};

const PI2 = Math.PI / 2;
const SIJALICA = new THREE.Color('#ffe9bd').multiplyScalar(1.5);
const OREOL = new THREE.Color('#ffb45c').multiplyScalar(0.4);
const PRASINA = new THREE.Color('#d8ccb4');
const KONFETE = ['#b3261e', '#d9a520', '#f1eadb', '#27425f', '#3f5f4b'].map((b) => new THREE.Color(b));
const KUT = new THREE.Box3();

/** Petokraka: 10 trouglova, blago ispupčena. */
const ZVIJEZDA = (() => {
  const p = [0, 0, 0.35];
  const n = [0, 0, 1];
  const i: number[] = [];
  for (let k = 0; k < 10; k++) {
    const a = PI2 + (k * Math.PI) / 5;
    const r = k % 2 ? 0.44 : 1;
    p.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    n.push(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.7);
    i.push(0, k + 1, ((k + 1) % 10) + 1);
  }
  return { p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(22), i: new Uint32Array(i) };
})();
