import * as THREE from 'three';
import { RASPORED, STRANKE, type Kvalitet, type Lik, type Signal, type StanjeStranke, type StrankaId } from '../ugovor';
import type { Alat } from './alat';
import type { Kamera } from './kamera';
import type { Grijanje } from './grijanje';
import { pojeftiniSve } from './jeftino';
import { komadiLika, napraviLika } from './likovi';
import type { Komadi } from './poslovi';

type Mjesto = 'glavni' | 'red1' | 'red2' | 'odlazi';

const G = RASPORED.STRANKA;
/** Gdje ko stoji i kuda gleda. */
const TACKE: Readonly<Record<Mjesto, readonly [number, number, number, number]>> = {
  glavni: [G[0], G[1], G[2], 0],
  red1: [-3.7, -0.1, -11.4, 0.2],
  red2: [4, -0.3, -13, -0.22],
  odlazi: [-10.5, 0.1, -8.6, -1.1],
};

const SMJENA = 1.4;
/** Pola širine lika s rukama i torbama. */
const POLA_LIKA = 1.8;
/** Lijevo od ovoga pregrada krije onoga ko odlazi. */
const IZA_PREGRADE = -7.8;

interface Osoba {
  lik: Lik;
  gdje: Mjesto;
  p: THREE.Vector3;
  okret: number;
  hoda: boolean;
  /** Čeka iza ugla dok se u kadru ne oslobodi mjesto. */
  ceka: boolean;
  /** U prostoriji je (crta se samo dok ga kamera može vidjeti). */
  tu: boolean;
  blizu: boolean;
}

/** Pravu sjenku baca samo ko je ispred stakla; ostale sakriju pult i gužva. */
export function sjenaLika(g: THREE.Object3D, da: boolean) {
  for (const o of g.children) if (o.name !== 'staklo') o.castShadow = da;
}

/** Red pred šalterom: glavna stranka i najviše dvije iza nje. Ko dođe na red, dođe hodom; ko završi, ode. */
export class Red {
  readonly grupa = new THREE.Group();
  private osobe = new Map<StrankaId, Osoba>();
  private broj = -1;
  private glavni: StrankaId | null = null;
  private najvise = 2;
  private gleda = new THREE.Vector3();
  private odSmjene = 9;
  private sljedeca: StanjeStranke | null = null;
  /** Kamera je kod stola: tada prva stranka ima puni model. */
  private zaStolom = true;

  /** Neko upravo hoda. */
  hoda = false;

  constructor(private alat: Alat) {}

  kvalitet(k: Kvalitet) {
    this.najvise = k === 2 ? 2 : 1;
    if (this.najvise < 2) for (const [id, o] of this.osobe) if (o.gdje === 'red2') this.posalji(id, 'odlazi');
  }

  private osoba(id: StrankaId): Osoba {
    return this.osobe.get(id) ?? this.uvedi(id, napraviLika(id, this.alat));
  }

  private uvedi(id: StrankaId, lik: Lik): Osoba {
    const o: Osoba = { lik, gdje: 'odlazi', p: new THREE.Vector3(), okret: 0, hoda: false, ceka: false, tu: false, blizu: false };
    pojeftiniSve(lik.grupa);
    lik.grupa.visible = false;
    sjenaLika(lik.grupa, false);
    lik.detalj(false);
    this.osobe.set(id, o);
    this.grupa.add(lik.grupa);
    return o;
  }

  /** Napravi unaprijed sve koji još nisu dolazili: prvi dolazak inače zaustavi igru. */
  *pripremi(grijanje: Grijanje): Komadi {
    for (;;) {
      const id = this.nedostaje();
      if (!id) return;
      yield* komadiLika(id, this.alat);
      if (this.osobe.has(id)) continue;
      const lik = napraviLika(id, this.alat);
      yield true;
      yield* grijanje.zagrij(lik.grupa);
      if (this.osobe.has(id)) lik.unisti();
      else this.uvedi(id, lik);
      yield;
    }
  }

  /** Prvo onaj koga pult već čeka, pa redom po spisku. */
  private nedostaje(): StrankaId | undefined {
    const od = this.glavni ? STRANKE.indexOf(this.glavni) : 0;
    const s = this.sljedeca?.id;
    return s && !this.osobe.has(s) ? s : STRANKE.map((_, i) => STRANKE[(od + i) % STRANKE.length]!).find((id) => !this.osobe.has(id));
  }

  /** Pult čeka stranku koja još nije napravljena. */
  get hitno(): boolean {
    return this.sljedeca !== null && !this.osobe.has(this.sljedeca.id);
  }

  /** Prvi prikaz: ljudi se naprave komad po komad, pa stanu na svoja mjesta bez hodanja. */
  *prviPrikaz(s: () => StanjeStranke): Komadi {
    const prva = s();
    for (const id of [prva.id, ...this.iza(prva).map(([id]) => id)]) yield* komadiLika(id, this.alat);
    this.stranka(s(), true); // stanje se u međuvremenu moglo promijeniti
  }

  /** Ko čeka iza glavne stranke: sljedeće dvije po spisku. */
  private iza(s: StanjeStranke): [StrankaId, Mjesto][] {
    const i = STRANKE.indexOf(s.id);
    const zele: Mjesto[] = this.najvise > 1 ? ['red1', 'red2'] : ['red1'];
    return zele.map((m, k) => [STRANKE[(i + 1 + ((s.broj + k) % 2) + k * 2) % STRANKE.length]!, m]);
  }

  /** `odmah` = bez hodanja (prvi prikaz). */
  stranka(s: StanjeStranke, odmah = false) {
    if (s.broj === this.broj && s.id === this.glavni) {
      this.osobe.get(s.id)?.lik.raspolozenje(s.strpljenje);
      return;
    }
    // Pečati mogu ići deset u sekundi, a ljudi ne: smjena se vidi najviše jednom u SMJENA sekundi.
    // Ni na onoga ko još nije napravljen se ne čeka usred pečata: dođe čim bude gotov.
    if (!odmah && (this.odSmjene < SMJENA || !this.osobe.has(s.id))) {
      this.sljedeca = s;
      return;
    }
    this.sljedeca = null;
    this.odSmjene = 0;
    this.broj = s.broj;
    const stara = this.glavni;
    this.glavni = s.id;
    if (stara && stara !== s.id) this.posalji(stara, 'odlazi');
    this.posalji(s.id, 'glavni', odmah);
    this.osoba(s.id).lik.raspolozenje(s.strpljenje);
    // Ko već čeka, samo se pomakne.
    for (const [id, m] of this.iza(s)) if (id !== s.id && id !== stara && (odmah || this.osobe.has(id))) this.posalji(id, m, odmah);
    const zauzeto = new Set<Mjesto>();
    for (const [id, o] of this.osobe) {
      if (o.gdje === 'odlazi') continue;
      if (zauzeto.has(o.gdje) || (o.gdje === 'red2' && this.najvise < 2)) this.posalji(id, 'odlazi');
      else zauzeto.add(o.gdje);
    }
  }

  private posalji(id: StrankaId, m: Mjesto, odmah = false) {
    const o = this.osoba(id);
    const t = TACKE[m];
    if (odmah) o.p.set(t[0], t[1], t[2]);
    else if (!o.tu) {
      if (m === 'odlazi') {
        o.gdje = m;
        o.ceka = false;
        return;
      }
      o.p.set(11.5, -0.2, m === 'glavni' ? -8.6 : t[2]);
    }
    for (const [q, x] of this.osobe) if (q !== id && x.gdje === m && m !== 'odlazi') x.gdje = 'odlazi';
    if (o.gdje !== m) sjenaLika(o.lik.grupa, m === 'glavni');
    o.gdje = m;
    o.ceka = !odmah && !o.tu;
    if (!o.ceka) o.tu = true;
    if (odmah) this.detalj(o, m === 'glavni' && this.zaStolom);
    // Ko čeka, dosađuje se; strpljenje glavne stranke stiže iz stanja.
    if (m === 'red1' || m === 'red2') o.lik.raspolozenje(m === 'red1' ? 0.7 : 0.6);
  }

  private detalj(o: Osoba, da: boolean) {
    if (o.blizu === da) return;
    o.blizu = da;
    o.lik.detalj(da);
  }

  signal(s: Signal) {
    // Pečat se tiče samo onoga ispred stakla, a sve ostalo vidi cijeli red.
    for (const [id, o] of this.osobe) if (o.tu && (id === this.glavni || s.tip !== 'pecat')) o.lik.signal(s);
  }

  crtaj(dt: number, pecat: THREE.Vector3, vidi: boolean, kam: Kamera) {
    // Razmak između uključivanja i isključivanja, da puni model ne treperi na granici.
    this.zaStolom = Math.abs(kam.x) < (this.zaStolom ? 5.6 : 4.2);
    this.grupa.visible = vidi;
    this.odSmjene += dt;
    this.hoda = false;
    if (this.sljedeca && this.odSmjene >= SMJENA) this.stranka(this.sljedeca);
    if (!vidi) return;
    // Najviše tri lika odjednom: novi čeka iza ugla dok onaj što odlazi ne zamakne za pregradu.
    let n = 0;
    let novi: Osoba | null = null;
    for (const o of this.osobe.values()) {
      if (o.gdje === 'odlazi' && o.p.x < IZA_PREGRADE) o.tu = o.lik.grupa.visible = false;
      if (o.tu) n++;
      if (o.ceka && (!novi || o.gdje === 'glavni')) novi = o;
    }
    if (n <= this.najvise && novi) {
      novi.ceka = false;
      // Kreće odande dokle ne seže kadar, da ne iskoči iz ničega.
      novi.p.x = Math.max(9, Math.min(13.5, kam.x + kam.pola + 2));
      novi.tu = true;
    }
    for (const o of this.osobe.values()) {
      const g = o.lik.grupa;
      if (!o.tu) continue;
      const t = TACKE[o.gdje];
      this.gleda.set(t[0], t[1], t[2]);
      const d = this.gleda.distanceTo(o.p);
      if (d > 0.02) {
        // Prvo sa strane pa prema šalteru: uspori pred ciljem, a brže kad je red gust.
        const v = Math.min(17, 4 + d * 3.4) * dt;
        o.p.lerp(this.gleda, Math.min(1, v / d));
      }
      const hoda = d > 0.14;
      this.hoda ||= hoda;
      if (hoda !== o.hoda) {
        o.hoda = hoda;
        o.lik.hoda(hoda);
        if (!hoda && o.gdje === 'odlazi') {
          o.tu = g.visible = false;
          continue;
        }
        o.lik.gledaj(o.gdje === 'glavni' ? pecat : null);
      }
      const cilj = hoda ? Math.max(-1.25, Math.min(1.25, (this.gleda.x - o.p.x) * 0.5)) : t[3];
      o.okret += (cilj - o.okret) * Math.min(1, dt * 9);
      g.position.copy(o.p);
      g.rotation.y = o.okret;
      // Ko odlazi, ostaje u punom modelu dok ne zamakne: polazi tačno ispred stakla, pa bi se zamjena vidjela.
      const puni = this.zaStolom && (o.gdje === 'glavni' || (o.gdje === 'odlazi' && o.blizu));
      // Model se mijenja u pokretu, ili dok lika niko ne vidi.
      if (hoda || kam.klizi || !g.visible) this.detalj(o, puni);
      g.visible = kam.krozOtvor(o.p.x - POLA_LIKA, o.p.x + POLA_LIKA, o.p.z);
      if (g.visible) o.lik.zivi(dt);
    }
  }

  unisti() {
    for (const o of this.osobe.values()) o.lik.unisti();
    this.osobe.clear();
  }
}
