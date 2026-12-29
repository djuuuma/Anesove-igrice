import * as THREE from 'three';
import {
  RASPORED, SALTERI, type Dolazak, type FazaVrha, type Izracun, type Kvalitet, type LiderId, type Mapa, type MjestoId, type MjestoScena, type NabavkaId, type Pogled, type Pogodak,
  type Rub, type Scena, type Signal, type Stanje, type TackaScene,
} from '../ugovor';
import { Alat, ugasiGeometrije } from './alat';
import { Cestice } from './cestice';
import { Atlas, samoPogled, zaboraviOblike } from './gradnja';
import { Grijanje } from './grijanje';
import { Kamera } from './kamera';
import { Mjerac } from './kvalitet';
import { Materijali } from './materijali';
import { komadiDolaska, komadiMape, komadiMjesta, napraviDolazak, napraviMapu, napraviMjesto, pripremiDolazak, pripremiMjesto } from './mjesta';
import { Poslovi, type Komadi } from './poslovi';
import { Predstave } from './predstave';
import { Oprema } from './prostor/oprema';
import { Salteri, sjenka } from './prostor/salteri';
import { nivoStila } from './prostor/crtezi';
import { izgled } from './prostor/izgledi';
import { PODLOGA, gradiLijevoKrilo, gradiUred, macka, type Ured } from './prostor/ured';
import { Vrijeme } from './prostor/vrijeme';
import { stilZa, type Stil } from './prostor/zidovi';
import { Red } from './red';
import { Slanje } from './slanje';
import { Crtaonica } from './sto/crtaonica';
import { Hrpe } from './sto/hrpe';
import { JASTUCIC, Jastucic } from './sto/jastucic';
import { Naboj } from './sto/naboj';
import { Grbovi, Otisci } from './sto/otisak';
import { MP, PAPIR_H, PAPIR_W, Papiri, type Papir, type Poza } from './sto/papir';
import { Pecat } from './sto/pecat';
import { Pravila, postava } from './sto/pravila';
import { Zivo } from './sto/zivo';
import { Svjetlo, Vazduh, Zaklon, type Lampa } from './svjetlo';
import { napraviProstor, type OkoVrha, type ProstorVrha } from './vrh';

const { KORAK_SALTERA: K, PROZOR } = RASPORED;
const TINTA = new THREE.Color('#4b3a8c');
const TINTA_PUNA = new THREE.Color('#3115c8');

/** Lampa na stolu igrača: u podrumu gola sijalica, kasnije zelena stona lampa. */
const SIJALICA: Lampa = { p: [-1.75, 5.75, -1.5], c: [-0.2, 0, 1.9], boja: '#ffcb8e', jacina: 150, ugao: 1.15 };
const STONA: Lampa = { p: [-2.9, 3.55, -2], c: [-0.7, 0.3, 1.9], boja: '#ffd29a', jacina: 105, ugao: 1.15 };

/** Poslovi bez kojih se soba ne pokazuje: dok ih ima, ekran je taman. */
const PRIJE_SVEGA = 10;
/** Tablet i veliki monitor: oštrina se ograniči i ukupnim brojem piksela. */
const NAJVISE_PX = 3_200_000;
/** Koliko milisekundi po kadru smiju poslovi: dok igrač gleda, i dok je ekran taman. */
const RAD_MS = 2;
const RAD_U_MRAKU_MS = 14;
/** Kad neko čeka prostor vrha, a okvir pokriva scenu (malo dugih kadrova), smije se raditi duže. */
const RAD_POKRIVENO_MS = 30;
const POKRIVENO_DT = 0.045;
/** Toliko poslije pečata se ništa ne gradi, da udarac bude čist. */
const POSLIJE_PECATA = 0.03;
/** Ko ovoliko ne pečatira, ne osjeti ni veći komad posla. */
const MIRNO_S = 0.7;

interface Leti { p: Papir; t: number }

class Kancelarija implements Scena {
  private rn: THREE.WebGLRenderer;
  private sc = new THREE.Scene();
  private alat: Alat;
  private mat: Materijali;
  private kamera = new Kamera();
  private svjetlo: Svjetlo;
  private vazduh: Vazduh;
  private cestice = new Cestice();
  private vrijeme = new Vrijeme(this.cestice);
  private mjerac: Mjerac;
  private red: Red;
  private salteri: Salteri;
  private predstave: Predstave;
  private oprema: Oprema;
  private naboj: Naboj;
  /** Najviše pečata iz zadnjeg umakanja; po tome blijedi traka tinte na gumi. */
  private tintaMax = 1;
  private odPecata = 9;
  /** Izlet do novog šaltera: koliko još traje. */
  private izlet = 0;
  private grbovi: Grbovi;
  private otisci: Otisci;
  private papiri: Papiri;
  private hrpe: Hrpe;
  private pecat: Pecat;
  private jastucic: Jastucic;
  private zivo: Zivo;
  private pravila: Pravila;
  private atlasStola: Atlas;
  /** Koordinate podloge za pisanje; u njima se miču pečati. */
  private ploca = new THREE.Group();
  private stol: Poza = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private crtaonica: Crtaonica;
  private slanje: Slanje;
  private poslovi = new Poslovi();
  private grijanje: Grijanje;
  private zaklon = new Zaklon();
  /** Soba se još sprema, pa se ne pokazuje. */
  private mrak = true;
  private prviPut = true;
  private ured: Ured | null = null;
  private kljucUreda = '';
  private zeljeniUred = '';
  private krilo: Ured | null = null;
  private kljucKrila = '';
  private stil: Stil = 'podrum';
  /** Kupljeno, a još nije u sobi: oblačić prašine sačeka stvar. */
  private odgodjeno: Signal[] = [];
  private mj: MjestoScena | null = null;
  private s: Stanje | null = null;
  private i: Izracun | null = null;
  private t = 0;
  private odSata = 99;
  private udaren: { p: Papir; tinta: boolean } | null = null;
  private leti: Leti[] = [];
  private zamah = 0;
  /** Dolazak u toku; `d` je `null` dok se još pravi. */
  private dol: { d: Dolazak | null; t: number; kraj: () => void } | null = null;
  private w = 0;
  private h = 0;
  private dpr = 0;
  private otisakS = new THREE.Vector3();
  private pomak = new THREE.Vector3();
  private v = new THREE.Vector3();
  private boja = new THREE.Color();
  private ray = new THREE.Raycaster();
  private kutije = {
    jastucic: new THREE.Box3(new THREE.Vector3(JASTUCIC.x - 1.25, -0.1, JASTUCIC.z - 1.5), new THREE.Vector3(JASTUCIC.x + 1.25, 1.1, JASTUCIC.z + 1.1)),
    stranka: new THREE.Box3(new THREE.Vector3(-2.4, 0.4, -8), new THREE.Vector3(2.4, 7, -6)),
  };

  constructor(platno: HTMLCanvasElement) {
    this.mjerac = new Mjerac(() => this.kvalitet());
    const k = this.mjerac.nivo;
    const rn = (this.rn = new THREE.WebGLRenderer({ canvas: platno, antialias: true, powerPreference: 'high-performance' }));
    rn.toneMapping = THREE.NeutralToneMapping;
    rn.toneMappingExposure = 1.04;
    rn.shadowMap.enabled = true;
    rn.shadowMap.type = THREE.PCFShadowMap;
    // Provjera programa čeka karticu, pa samo u razvoju.
    rn.debug.checkShaderErrors = import.meta.env.DEV;
    rn.setClearColor(MRAK);
    rn.setOpaqueSort(odBlizeg);
    platno.addEventListener('webglcontextrestored', this.iznova);
    this.alat = new Alat(k);
    this.crtaonica = new Crtaonica(k === 0 ? 0.7 : 1);
    this.slanje = new Slanje(rn);
    this.mat = new Materijali(this.alat, rn, this.crtaonica, this.slanje);
    const sc = this.sc;
    sc.background = new THREE.Color('#33291f');
    sc.environmentIntensity = 0.42;
    this.svjetlo = new Svjetlo(rn, sc, this.mat.sjenka, k);
    this.grijanje = new Grijanje(rn, sc, this.svjetlo.grupa);
    this.vazduh = new Vazduh(this.alat);

    // Podloga i papir na njoj.
    this.ploca.position.set(PODLOGA.x, PODLOGA.y, PODLOGA.z);
    this.ploca.rotation.x = PODLOGA.nagib;
    this.ploca.updateMatrixWorld(true);
    this.stol.q.copy(this.ploca.quaternion);
    this.stol.p.set(0, 0.03, 0).applyMatrix4(this.ploca.matrixWorld);
    this.otisakS.set(MP.x, 0.05, MP.y).applyMatrix4(this.ploca.matrixWorld);

    this.atlasStola = new Atlas(1024, 1024, k === 0 ? 0.6 : 1);
    this.grbovi = new Grbovi();
    this.otisci = new Otisci(this.crtaonica);
    this.hrpe = new Hrpe(this.mat, new THREE.Vector3(-4.7, 0, -0.5), new THREE.Vector3(4.55, 0, -0.45));
    this.papiri = new Papiri(this.otisci, this.crtaonica, this.stol, this.hrpe.izvor, this.hrpe);
    this.hrpe.onOdnosi = () => this.papiri.ocistiVrh();
    this.pecat = new Pecat(this.mat, this.atlasStola);
    this.pecat.onDodir = (x, z, u) => this.dodir(x, z, u);
    this.ploca.add(this.pecat.grupa);
    this.jastucic = new Jastucic(this.mat);
    this.zivo = new Zivo(this.mat, this.atlasStola, this.cestice);
    this.pravila = new Pravila(this.mat, this.cestice, this.grijanje);
    this.red = new Red(this.alat);
    this.salteri = new Salteri(this.mat, this.alat, this.cestice, this.grijanje);
    this.predstave = new Predstave(this.mat, this.cestice);
    this.oprema = new Oprema(this.otisakS);
    this.naboj = new Naboj(this.mat, this.cestice);
    this.ploca.add(this.naboj.grupa);
    this.nizStola = [this.ploca, this.papiri.grupa, this.hrpe.grupa, this.jastucic.grupa, this.zivo.grupa, this.pravila.grupa, this.oprema.grupa];
    sc.add(this.predstave.grupa, this.oprema.grupa, this.ploca, this.papiri.grupa, this.hrpe.grupa, this.jastucic.grupa, this.zivo.grupa, this.pravila.grupa, this.red.grupa, this.salteri.grupa, this.vazduh.grupa, this.cestice.tacke, this.zaklon.grupa, this.vrijeme.staklo);
    this.kvalitet();
  }

  private kvalitet() {
    const k: Kvalitet = this.mjerac.nivo;
    this.svjetlo.kvalitet(k);
    this.red.kvalitet(k);
    this.novaVelicina = true;
  }
  /** Nova oštrina ili veličina važi od početka sljedećeg kadra: promjena obriše platno. */
  private novaVelicina = false;

  private ostrina() {
    this.novaVelicina = false;
    const veliki = Math.sqrt(NAJVISE_PX / (this.w * this.h));
    this.rn.setPixelRatio(Math.min(this.mjerac.ostrina, this.dpr, Math.max(1, veliki)));
    this.rn.setSize(this.w, this.h, false);
  }

  /** Pregledač je oduzeo pa vratio grafičku karticu: ono što nema kopiju u memoriji šalje se ponovo. */
  private iznova = () => {
    this.mat.iznova();
    this.svjetlo.iznova();
    this.uMrak();
  };

  private uMrak() {
    this.mrak = true;
    this.poslovi.dodaj('scena', PRIJE_SVEGA, () => this.spremiScenu());
  }

  primijeni(s: Stanje, i: Izracun) {
    const prvi = !this.s;
    const st = this.s;
    this.s = s;
    this.i = i;
    if ((st?.vrh?.faza ?? null) !== (s.vrh?.faza ?? null)) this.novaFaza(s.vrh?.faza ?? null, st?.mjesto === s.mjesto);
    else if (s.vrh) this.vrh?.primijeni(s);
    if (st?.karijera !== s.karijera) this.mapaStanje();
    if (st?.mjesto !== s.mjesto) this.postaviMjesto(s.mjesto);
    const post = postava(s);
    if (st?.nabavka !== s.nabavka || st.mjesto !== s.mjesto || st.stolicaZaOstale !== s.stolicaZaOstale || this.n !== Math.max(1, i.otvorenih)) {
      this.n = Math.max(1, i.otvorenih);
      if (this.pecat.postavi(s.nabavka)) this.poslovi.dodaj('pecat', 3, () => this.pecat.pripremi(this.grijanje));
    }
    this.zeljeniUred = `${s.mjesto}|${this.n}|${s.nabavka.join()}|${s.stolicaZaOstale}|${post.ladica}|${post.iskop}`;
    this.pravila.primijeni(s, nivoStila(stilZa(this.n)));
    // Isti list može dobiti oznaku velikog predmeta ili drugi jezik i dok već leži.
    const p = s.papir;
    const q = st?.papir;
    if (q?.broj !== p.broj || st?.mjesto !== s.mjesto) this.papiri.novi(p, prvi || st?.mjesto !== s.mjesto);
    else if (q !== p && (q.jezik !== p.jezik || q.predmet?.nivo !== p.predmet?.nivo || q.predmet?.opcina !== p.predmet?.opcina)) this.papiri.osvjezi(p);
    if (prvi || st?.mjesto !== s.mjesto) this.hrpe.postavi(Math.min(70, s.pecata % 100));
    if (st?.hrpa !== s.hrpa) this.hrpe.hrpa(s.hrpa);
    if (prvi) this.poslovi.dodaj('prvi-red', PRIJE_SVEGA + 1, () => this.red.prviPrikaz(() => this.s!.stranka));
    else if (st?.stranka !== s.stranka) this.red.stranka(s.stranka);
    this.zamah = s.zamah;
    if (s.tintaPecata > this.tintaMax || (st && s.tintaPecata > st.tintaPecata)) this.tintaMax = Math.max(1, s.tintaPecata);
    this.pecat.tinta01 = s.tintaPecata / this.tintaMax;
    this.mj?.primijeni(s);
    this.predstave.primijeni(s);
    this.papiri.stari = this.predstave.stari;
    this.salteri.primijeni(s, i);
    if (prvi || st?.mjesto !== s.mjesto) this.uMrak();
    this.zaposli();
  }
  private n = 0;
  private sjenaUreda = true;

  /* ───────────── Vrh mandata (`vrh/`) ───────────── */

  /** Prostor u kojem smo sada; `null` = kancelarija. */
  private vrh: ProstorVrha | null = null;
  /** Napravljeni prostori i oni koji se još prave. */
  private vrhovi = new Map<FazaVrha, { p: ProstorVrha | null; gotov: boolean; javi: (() => void)[] }>();
  /** Potpisan papir: sljedeći udarac ostavi otisak na listu koji leži. */
  private svecano = false;
  private oko: OkoVrha | null = null;

  pripremi(faza: FazaVrha): Promise<void> {
    const z = this.vrhovi.get(faza);
    if (faza === 'kraj' || z?.gotov) return Promise.resolve();
    this.spremiVrh(faza, 3);
    return new Promise((r) => this.vrhovi.get(faza)!.javi.push(r));
  }

  private spremiVrh(faza: FazaVrha, vazno: number) {
    if (!this.vrhovi.has(faza)) this.vrhovi.set(faza, { p: null, gotov: false, javi: [] });
    this.poslovi.dodaj(`vrh-${faza}`, vazno, () => this.napraviVrh(faza));
  }

  private *napraviVrh(faza: FazaVrha): Komadi {
    const z = this.vrhovi.get(faza)!;
    // Drvo dvorane je isto ono iz kancelarije.
    while (!this.mat.drvoSpremno) yield true;
    this.oko ??= {
      mat: this.mat, alat: this.alat, cestice: this.cestice, grijanje: this.grijanje, papiri: this.papiri, hrpe: this.hrpe, pecat: this.pecat, otisak: this.otisakS,
      svecaniPecat: () => {
        this.svecano = true;
        this.pecat.udari();
      },
    };
    const p = (z.p = napraviProstor(faza, this.oko));
    if (p) yield* p.gradi();
    z.gotov = true;
    for (const f of z.javi.splice(0)) f();
    if (this.s?.vrh?.faza === faza) this.udjiUVrh(faza);
  }

  /** @param isto nije novo mjesto, pa se sto vraća kakav je bio */
  private novaFaza(faza: FazaVrha | null, isto: boolean) {
    const p = this.vrh;
    if (p) {
      p.izadji();
      this.vrh = null;
      this.ugasiVrh(p.faza);
      if (!p.kancelarija) for (const g of this.kancelarija()) g.visible = true;
      this.kamera.postaviKadar(null);
      if (isto && this.s) {
        this.hrpe.postavi(Math.min(70, this.s.pecata % 100));
        this.hrpe.hrpa(this.s.hrpa);
      }
      this.svecano = false;
      this.odSata = 99;
      this.noveSjenke = true;
    }
    if (!faza) {
      // Iz vrha se izašlo: ono što je spremljeno unaprijed više ne treba.
      for (const f of [...this.vrhovi.keys()]) this.ugasiVrh(f);
      return;
    }
    if (faza === 'kraj') return;
    if (this.vrhovi.get(faza)?.gotov) this.udjiUVrh(faza);
    else {
      this.poslovi.otkazi(`vrh-${faza}`);
      this.ugasiVrh(faza);
      this.spremiVrh(faza, PRIJE_SVEGA + 1);
      this.uMrak();
    }
  }

  private udjiUVrh(faza: FazaVrha) {
    const p = this.vrhovi.get(faza)?.p;
    if (!p || !this.s) return;
    this.vrh = p;
    this.izlet = 0;
    if (!p.kancelarija) {
      for (const l of this.leti) this.papiri.ukloni(l.p);
      this.leti.length = 0;
    }
    this.sc.add(p.grupa);
    this.kamera.postaviKadar(p.kadar);
    p.udji(this.s);
    this.vazduh.zatamni = 1;
    this.odSata = 99;
    this.noveSjenke = true;
  }

  private ugasiVrh(faza: FazaVrha) {
    const z = this.vrhovi.get(faza);
    if (!z) return;
    this.poslovi.otkazi(`vrh-${faza}`);
    this.vrhovi.delete(faza);
    z.p?.unisti();
    for (const f of z.javi) f();
  }

  /** Sve što se ne vidi dok smo u drugom prostoru. */
  private kancelarija(): THREE.Object3D[] {
    const { ured, krilo, mj } = this;
    return [
      this.predstave.grupa, this.oprema.grupa, this.jastucic.grupa, this.zivo.grupa, this.pravila.grupa, this.red.grupa, this.salteri.grupa, this.naboj.grupa, this.vrijeme.staklo,
      ...(ured ? [ured.grupa] : []), ...(krilo ? [krilo.grupa] : []), ...(mj ? [mj.grupa] : []),
    ];
  }

  izabrani(gleda: LiderId | null, lideri: readonly LiderId[]) {
    this.vrh?.izabrani?.(gleda, lideri);
  }

  private postaviMjesto(id: MjestoId) {
    if (this.mj) {
      this.sc.remove(this.mj.grupa);
      this.mj.unisti();
    }
    this.mj = null;
    this.putevi.delete(id);
    this.bezPuteva();
    this.poslovi.otkazi('mjesto');
    this.poslovi.dodaj('mjesto', PRIJE_SVEGA + 3, () => this.urediMjesto(id));
    // Lijevo krilo se na uskom ekranu ne gradi, a ovo je iz prošlog mjesta.
    this.makni(this.krilo);
    this.krilo = null;
    this.kljucKrila = '';
    this.papiri.postaviMjesto(id);
    this.cekaGrb = true;
    this.crtaonica.postaviGrb(null);
    this.grbovi.uzmi(id, this.crtaonica.k, (g) => {
      if (this.s?.mjesto !== id) return;
      this.cekaGrb = false;
      if (g) this.crtaonica.postaviGrb(g);
      this.otisci.crtaj(id);
      if (g) this.papiri.ponovo();
    });
    this.odSata = 99;
  }
  private cekaGrb = false;

  /** Pogled kroz prozor; dok se igrač premješta, ekran je taman ili ide dolazak. */
  private *urediMjesto(id: MjestoId): Komadi {
    yield* komadiMjesta(id, this.alat);
    const mj = napraviMjesto(id, this.alat);
    // Ulica je iza svega: crta se zadnja, pa se računa samo ono što zaista viri kroz prozor.
    mj.grupa.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.renderOrder && ![o.material].flat().some((m: THREE.Material) => m.transparent)) o.renderOrder = 3;
    });
    this.mj = mj;
    this.sc.add(mj.grupa);
    this.odSata = 99;
    if (this.s) mj.primijeni(this.s);
  }

  /** Sve što treba napraviti dobije svoj posao; ovo se zove svaki kadar, pa samo provjerava. */
  private zaposli() {
    const p = this.poslovi;
    if (this.kljucUreda !== this.zeljeniUred) p.dodaj('ured', this.mrak ? PRIJE_SVEGA + 2 : 6, () => this.urediSobu());
    if (this.s && this.pravila.treba) p.dodaj('pravila', this.mrak ? PRIJE_SVEGA + 1 : 5, () => this.pravila.gradi(izgled(this.s!.mjesto, stilZa(this.n))));
    if (this.kljucKrila !== `${this.mjestoUreda}|${this.stil}` && this.kamera.pola > 6 && this.ured) p.dodaj('krilo', this.mrak ? PRIJE_SVEGA + 1 : 5, () => this.urediKrilo());
    const posla = this.salteri.posla(this.kamera);
    if (posla !== 'ne') p.dodaj('salteri', 4, () => this.salteri.gradi());
    else if (this.s && this.zidovi !== this.s.mjesto && this.kljucUreda === this.zeljeniUred && !p.imaVaznih(4)) {
      this.zidovi = this.s.mjesto;
      this.mat.samoMjesto(this.zidovi);
    }
  }

  /** Mjesto čiji zidovi su jedini na kartici, i mjesto u kojem je sagrađena soba. */
  private zidovi: MjestoId | null = null;
  private mjestoUreda: MjestoId = 'vares';

  private *urediSobu(): Komadi {
    while (this.s && this.kljucUreda !== this.zeljeniUred) {
      const kljuc = this.zeljeniUred;
      const { n } = this;
      const { mjesto, stolicaZaOstale } = this.s;
      const post = postava(this.s);
      const nabavka: ReadonlySet<NabavkaId> = new Set(this.s.nabavka);
      const stil = stilZa(n);
      while (!this.mat.spreman(mjesto, stil)) yield true;
      const nova = yield* gradiUred(this.mat, { mjesto, n, nabavka, stolicaZaOstale, postava: post });
      let stoji = false;
      try {
        yield* this.grijanje.zagrij(nova.grupa);
        stoji = true;
      } finally {
        if (!stoji) this.makni(nova);
      }
      this.makni(this.ured);
      this.ured = nova;
      this.kljucUreda = kljuc;
      this.sjenaUreda = true;
      this.sc.add(nova.grupa);
      this.stil = stil;
      this.mjestoUreda = mjesto;
      this.zivo.prostor(mjesto, stil, n, stil === 'podrum' && mjesto === 'vares' ? 0 : macka(post.ladica));
      this.oprema.postavi(nabavka);
      for (const o of this.odgodjeno) this.predstave.signal(o);
      this.odgodjeno.length = 0;
      yield true;
    }
    // Zid sljedećeg izgleda se crta dok igrač skuplja za taj šalter.
    this.mat.zid(this.mjestoUreda, stilZa(Math.min(SALTERI.length, this.n + 1)));
  }

  private *urediKrilo(): Komadi {
    const { stil, mjestoUreda: mjesto } = this;
    const novo = yield* gradiLijevoKrilo(this.mat, mjesto, stil);
    yield* this.grijanje.zagrij(novo.grupa);
    this.makni(this.krilo);
    this.krilo = novo;
    this.kljucKrila = `${mjesto}|${stil}`;
    this.sc.add(novo.grupa);
  }

  /** Zadnji posao u mraku: sve što je u sceni dobije program, slike i jedan probni kadar. */
  private *spremiScenu(): Komadi {
    const od = performance.now();
    const faza = this.s?.vrh?.faza;
    const ceka = () => (faza && faza !== 'kraj' && !this.vrh) || !this.mj || this.pravila.treba || this.cekaGrb || !this.papiri.spreman || this.poslovi.ima('prvi-red') || this.salteri.posla(this.kamera) === 'hitno';
    while (ceka() && performance.now() - od < 5000) yield true;
    // Staklo dođe tek s nekom kupljenom stvari, a njegov program neka postoji od početka.
    const g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3));
    const staklo = new THREE.Mesh(g, this.mat.uzmi('staklo'));
    staklo.visible = false;
    this.sc.add(staklo);
    try {
      yield* this.grijanje.scenu();
    } finally {
      this.sc.remove(staklo);
      g.dispose();
    }
    // Prvi pravi kadar, još pod mrakom: nastanu programi za sjenke i pošalju se mreže.
    const p = this.papiri.proba;
    const prije = [p.visible, p.castShadow] as const;
    p.position.copy(this.stol.p);
    p.visible = p.castShadow = true;
    this.vazduh.zatamni = 1;
    this.kadar(0);
    [p.visible, p.castShadow] = prije;
    yield true;
    this.mrak = false;
    this.mjerac.preskoci();
    const { poslovi } = this;
    if (this.prviPut) {
      this.prviPut = false;
      poslovi.dodaj('red', 5, () => this.red.pripremi(this.grijanje));
      poslovi.dodaj('predstave', 2, () => this.predstave.pripremi(this.grijanje));
      this.spremiMapu();
    }
  }

  /** Dio kadra za poslove; `ms` je koliko smiju trajati. */
  private radi(dt: number, ms: number, mirno: boolean) {
    this.zaposli();
    const slika = this.crtaonica.korak(dt, this.papiri.prvo);
    if (ms > 0 && (!slika || this.mrak)) {
      this.slanje.korak();
      if (this.poslovi.imaVaznih(4)) this.noveSjenke = true;
      this.poslovi.korak(ms, mirno);
    }
    this.mat.posalji();
  }

  private makni(d: { grupa: THREE.Group; atlas: Atlas } | null) {
    if (!d) return;
    d.grupa.removeFromParent();
    ugasiGeometrije(d.grupa);
    this.mat.zaboravi(d.atlas);
  }

  signal(s: Signal) {
    if (s.tip === 'pecat') {
      // Brže pečatanje skrati zadržavanje i let lista, da novi stigne prije sljedećeg udarca.
      const r = Math.min(1, this.odPecata) * 0.9;
      this.odPecata = 0;
      const p = this.papiri.uzmiUdareni();
      // Novi dodir prvo dovrši stari udarac (i pošalje njegov papir), pa tek onda krene.
      this.pecat.udari();
      this.pustiSve();
      this.zadrzi = Math.min(0.075, r * 0.27);
      this.letLista = Math.max(0.07, r - 0.06 - this.zadrzi);
      this.udaren = p ? { p, tinta: s.tinta } : null;
    } else if (s.tip === 'tintaPuna') this.jastucic.napunjen();
    else if (s.tip === 'tintaUzeta') {
      this.pecat.umoci(this.v.set(JASTUCIC.x, 0.4, JASTUCIC.z).applyMatrix4(this.pomakM.copy(this.ploca.matrixWorld).invert()));
    } else if (s.tip === 'odbijeno' && s.akcija === 'tinta') this.jastucic.napunjen();
    if (s.tip !== 'pecat') this.noveSjenke = true;
    this.vrh?.signal(s);
    if (this.vrh && !this.vrh.kancelarija) return;
    if (s.tip === 'pravilo') this.pravila.signal(s);
    if (s.tip === 'otvoren') {
      this.salteri.otvori(s.salter);
      // Otvaranje je predstava: kamera kratko skokne do novog šaltera, osim ako igrač upravo pečatira.
      if (this.kamera.naStolu && this.odPecata > 0.8) {
        this.izlet = 2.7;
        this.kamera.izlet(s.salter);
      }
    }
    else if (s.tip === 'zaposlen') this.salteri.zaposlen(s.salter);
    this.red.signal(s);
    this.salteri.signal(s);
    if (s.tip === 'kupljeno' && this.kljucUreda !== this.zeljeniUred) this.odgodjeno.push(s);
    else this.predstave.signal(s);
    this.mj?.signal(s);
  }
  private pomakM = new THREE.Matrix4();
  private nizStola: THREE.Object3D[] = [];

  /** Pečat je upravo dotakao papir. */
  private dodir(x: number, z: number, ugao: number) {
    const u = this.udaren;
    this.udaren = null;
    const jako = (u?.tinta ?? false) || this.svecano;
    const potpisan = this.svecano ? this.papiri.podRukom : null;
    this.svecano = false;
    if (potpisan) this.papiri.otisni(potpisan, x, z, ugao * 0.3, this.otisci.pun, TINTA_PUNA, 1.15, 2.15);
    else if (u) {
      this.papiri.otisni(u.p, x, z, ugao, jako ? this.otisci.pun : this.otisci.obican, jako ? TINTA_PUNA : TINTA, jako ? 1.15 : 0.92, jako ? 2.15 : 1.9);
      this.leti.push({ p: u.p, t: this.zadrzi });
    }
    this.kamera.udarac(0.42 + this.zamah * 0.25 + (jako ? 0.35 : 0) + (this.pecat.nivo === 7 ? 0.3 : 0));
    this.zivo.udarac();
    this.oprema.udarac();
    this.pravila.okolnosti.udarac = 0.5 + this.zamah * 0.5;
    const v = this.v.set(x, 0.12, z).applyMatrix4(this.ploca.matrixWorld);
    this.naboj.udarac(x, z, v, jako);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.random();
      this.cestice.dodaj({
        x: v.x + Math.cos(a) * 0.95, y: v.y, z: v.z + Math.sin(a) * 0.95, vx: Math.cos(a) * 3, vy: 0.5 + Math.random() * 0.8, vz: Math.sin(a) * 3,
        boja: jako ? TINTA_PUNA : PRAH, a: jako ? 0.4 : 0.22, v0: 0.3, v1: 1.1, zivot: 0.5, otpor: 5,
      });
    }
  }

  private pustiSve() {
    for (const l of this.leti) this.papiri.odleti(l.p, this.letLista);
    this.leti.length = 0;
  }
  private zadrzi = 0.075;
  private letLista = 0.32;

  private ma: Mapa | null = null;
  private izabrano: MjestoId | null = null;
  private rub: Rub = { gore: 0, dolje: 0, pokriveno: 0 };

  mapa(otvorena: boolean, izabrano: MjestoId | null) {
    this.izabrano = izabrano;
    if (!otvorena) {
      if (!this.ma) return;
      this.ma.unisti();
      this.ma = null;
      this.spremiMapu();
      // Zadnje gledano mjesto ostane spremno: tamo se možda upravo ide.
      this.bezPuteva(this.gledano);
      return;
    }
    if (!this.ma) {
      this.poslovi.otkazi('mapa');
      this.ma = this.spremna ?? napraviMapu(this.alat);
      this.spremna = null;
      this.ma.velicina(this.w, this.h, this.rub);
    }
    if (izabrano && izabrano !== this.s?.mjesto) this.spremiPut((this.gledano = izabrano));
    this.mapaStanje();
  }

  /** Mapa koja čeka da je igrač otvori: prvi kadar reljefa inače zaustavi igru. */
  private spremna: Mapa | null = null;

  private spremiMapu() {
    this.poslovi.dodaj('mapa', 1, () => this.napraviMapuUnaprijed());
  }

  private *napraviMapuUnaprijed(): Komadi {
    yield* komadiMape(this.alat);
    const m = (this.spremna = napraviMapu(this.alat));
    yield* this.grijanje.drugu(m.scena, m.kamera);
  }

  /** Mjesta čiji se dolazak i pogled prave unaprijed. */
  private putevi = new Set<MjestoId>();
  private gledano: MjestoId | null = null;

  /** Dok igrač na mapi gleda neko mjesto, spremi se njegov dolazak i pogled kroz prozor. */
  private spremiPut(id: MjestoId) {
    if (this.putevi.has(id)) return;
    this.putevi.add(id);
    this.poslovi.dodaj(`put-${id}`, 8, () => this.napraviPut(id));
  }

  private *napraviPut(id: MjestoId): Komadi {
    yield* komadiDolaska(id, this.alat);
    yield* komadiMjesta(id, this.alat);
  }

  /** Spremljeno, a igrač nije otišao tamo. */
  private bezPuteva(osim: MjestoId | null = null) {
    for (const id of this.putevi) {
      if (id === osim) continue;
      this.putevi.delete(id);
      this.poslovi.otkazi(`put-${id}`);
      if (pripremiDolazak(id, this.alat, 0)) napraviDolazak(id, this.alat).unisti();
      if (pripremiMjesto(id, this.alat, 0)) napraviMjesto(id, this.alat).unisti();
    }
  }

  private mapaStanje() {
    if (this.ma && this.s && this.i) this.ma.primijeni(this.s.karijera, this.i.dostupnaMjesta, this.s.mjesto, this.izabrano);
  }

  tackaMjesta(m: MjestoId) {
    return this.ma?.tacka(m) ?? null;
  }

  /** Do kada (vrijeme scene) treba punih 60 kadrova; malo duže od samog kretanja, da se prelaz ne osjeti. */
  private brzoDo = 1;
  /** Koliko je prošlo od zadnjeg osvježenja sjenki u mirovanju. */
  private odSjenki = 0;
  /** Nešto je dodano, sklonjeno ili zamijenjeno, pa sjenke više ne odgovaraju. */
  private noveSjenke = true;

  get gotova(): boolean {
    return this.dol ? this.dol.d !== null : !this.mrak;
  }

  get tempo(): number {
    return this.mrak || this.dol || this.t < this.brzoDo ? 60 : 30;
  }

  crtaj(dt: number) {
    if (!this.w) return;
    if (this.novaVelicina) this.ostrina();
    if (this.ma && !this.dol) {
      this.radi(dt, RAD_MS, false);
      this.ma.zivi(dt);
      this.rn.render(this.ma.scena, this.ma.kamera);
      return;
    }
    if (this.dol) {
      this.radi(dt, this.dol.d ? RAD_MS * 2 : RAD_U_MRAKU_MS, !this.dol.d);
      // Prvi kadar tek kad je sve spremno; do tada je ekran taman.
      if (this.dol.d) this.crtajDolazak(this.dol.d, dt);
      else this.rn.clear();
      return;
    }
    if (this.mrak) {
      this.radi(dt, RAD_U_MRAKU_MS, true);
      if (this.mrak) {
        this.rn.clear();
        return;
      }
    }
    const od = this.odPecata;
    const ceka = dt > POKRIVENO_DT && [...this.vrhovi.values()].some((z) => !z.gotov);
    // Kad je kadrova upola manje, u svaki stane dvaput više posla.
    this.radi(dt, od < POSLIJE_PECATA ? 0 : ceka ? RAD_POKRIVENO_MS : RAD_MS * Math.max(1, Math.min(2, dt * 60)), od > MIRNO_S || this.salteri.cekaPad || this.red.hitno);
    this.kadar(dt);
    if (this.poslovi.imaVaznih(4)) this.mjerac.preskoci();
    else this.mjerac.kadar(this.tempo);
  }

  /** Udareni listovi krenu na hrpu kad im istekne zadržavanje. */
  private otpremi(dt: number) {
    for (let i = this.leti.length - 1; i >= 0; i--) {
      const l = this.leti[i]!;
      l.t -= dt;
      if (l.t <= 0) {
        this.papiri.odleti(l.p, this.letLista);
        this.leti.splice(i, 1);
      }
    }
  }

  /** Dvorana ili dugi sto: od kancelarije ostaju samo papir, pečat i hrpe, i to ako ih taj prostor ima. */
  private kadarVrha(dt: number, p: ProstorVrha) {
    const { kamera, t } = this;
    kamera.crtaj(dt, t);
    for (const g of this.kancelarija()) g.visible = false;
    this.ploca.visible = this.papiri.grupa.visible = this.hrpe.grupa.visible = p.sto;
    if (p.sto) {
      this.otpremi(dt);
      this.pecat.zamah = 0;
      this.pecat.crtaj(dt, t);
      this.papiri.crtaj(dt, t);
      this.hrpe.crtaj(dt);
    }
    p.crtaj(dt, t);
    const s = p.svjetlo!;
    this.svjetlo.prostor(s);
    this.svjetlo.okolis(s.odrazi, TOPLO, this.mrak || this.vazduh.zatamni > 0.9);
    const sl = kamera.slobodno;
    this.vazduh.vjetar = 0;
    this.vazduh.velicina(this.h, sl.gore, sl.visina);
    this.vazduh.crtaj(dt, t, 0, 1, TOPLO, 1.2);
    this.cestice.crtaj(dt, this.h * this.rn.getPixelRatio());
    this.zaklon.crtaj(dt);
    const pecat = p.sto && this.pecat.miceSe;
    const list = p.sto && this.papiri.lete;
    if (pecat || list || p.miceSe || kamera.miceSe || this.cestice.lete) this.brzoDo = this.t + 0.3;
    const sve = this.noveSjenke;
    this.noveSjenke = false;
    this.svjetlo.pomjereno(sve || pecat || list || p.miceSe, sve || pecat);
    // Ljudi ovdje ne bacaju pravu sjenku, pa se u mirovanju osvježava samo ona ispod pečata.
    this.odSjenki += dt;
    if (p.sto && this.odSjenki > 0.19) {
      this.odSjenki = 0;
      this.svjetlo.pomjereno(false, true);
    }
    this.svjetlo.sjenke(this.mrak || sve);
    this.rn.render(this.sc, kamera.kam);
  }

  private kadar(dt: number) {
    this.t += dt;
    const { kamera, t } = this;
    this.odPecata += dt;
    const { vrh } = this;
    if (vrh && !vrh.kancelarija) return this.kadarVrha(dt, vrh);
    if (this.izlet > 0 && !this.salteri.cekaPad) {
      this.izlet -= dt;
      if (this.izlet <= 0 && kamera.naIzletu) kamera.idiNa('sto');
    }
    const ut = this.predstave.utjecaj;
    if (ut.trese > 0.02) kamera.udarac(ut.trese);
    kamera.crtaj(dt, t);
    const x = kamera.x;
    const f = Math.min(1, Math.max(0, x / K));
    const dubina = f * f * (3 - 2 * f);
    const n = Math.min(SALTERI.length, Math.max(0, Math.round(x / K)));
    const blizu = 1 - Math.min(1, Math.abs(x / K - n) * 2);
    const stol = x - kamera.pola < K / 2 + 0.5;
    // Red i ulica se vide samo kroz otvor pregrade; sa susjednog šaltera ih krije njen desni stub.
    const krozStaklo = x - kamera.pola < 5;

    this.otpremi(dt);
    // Što kamera ne vidi, ne miče se i ne šalje ništa kartici; započet udarac se ipak dovrši.
    if (stol || this.pecat.miceSe || this.papiri.lete || this.hrpe.odlazi) {
      this.pecat.zamah = this.zamah;
      this.pecat.crtaj(dt, t);
      this.papiri.crtaj(dt, t);
      this.hrpe.crtaj(dt);
      this.jastucic.crtaj(dt, t, this.s?.tinta ?? 0);
    }
    this.predstave.crtaj(dt, t, stol);
    this.svjetlo.treper = this.zivo.struja = ut.jacina;
    this.svjetlo.toplina = ut.toplina;
    this.svjetlo.baterija = ut.baterija;
    this.svjetlo.zaklon = ut.sjena;
    this.salteri.posao = ut.posao;
    this.zivo.vruce = ut.toplina > 0.3;
    if (stol) {
      this.oprema.crtaj(dt, t);
      const r = this.pecat.uRuci;
      this.naboj.crtaj(dt, t, this.pecat.nivo === 7 ? this.zamah * 0.5 : this.zamah, r.p, r.v);
      this.zivo.crtaj(dt, t, blizu * this.svjetlo.treper, this.pomak);
      const sv = this.mj?.svjetlo;
      this.pravila.okolnosti.vjetar = this.vrijeme.vjetar;
      if (sv) this.pravila.okolnosti.dan.copy(sv.nebo).multiplyScalar(0.2 + 0.3 * sv.jacinaNeba).add(this.boja.copy(sv.sunce).multiplyScalar(0.22 * sv.jacina));
      this.pravila.crtaj(dt, t);
    }
    if (!vrh) this.red.crtaj(dt, this.otisakS, krozStaklo, kamera);
    this.red.grupa.visible = !vrh;
    for (const g of this.nizStola) g.visible = stol;
    if (vrh) {
      // Izborna noć: stranke su kod kuće, a sa stola se skloni sve što zaklanja televizor.
      this.pravila.grupa.visible = this.oprema.grupa.visible = false;
      vrh.crtaj(dt, t);
    }
    if (this.ured) {
      this.ured.grupa.visible = stol;
      for (const o of this.ured.grupa.children) samoPogled(o, kamera.strana(0) > 0 ? 0 : null);
      const s = x < K / 2;
      if (stol && s !== this.sjenaUreda) {
        this.sjenaUreda = s;
        sjenka(this.ured.grupa, s);
      }
    }
    if (this.krilo) this.krilo.grupa.visible = x - kamera.pola < -6.6;

    const mj = this.mj;
    if (mj) {
      this.odSata += dt;
      if (this.odSata > 20) {
        this.odSata = 0;
        const d = new Date();
        mj.doba(vrh ? IZBORNI_SAT : d.getHours() + d.getMinutes() / 60);
        this.noveSjenke = true;
      }
      mj.grupa.visible = krozStaklo && kamera.krozOtvor(PROZOR.x0 + 0.9, PROZOR.x1 - 0.4, PROZOR.z);
      // I kad se prozor ne vidi: vrijeme i sezona teku dalje.
      mj.zivi(dt);
      this.vrijeme.crtaj(dt, mj, mj.grupa.visible && (this.stil !== 'podrum' || mj.id !== 'vares'));
      this.svjetlo.sara(mj.id === 'neum' && this.s?.pravilo.neum?.sezona === 'ljeto' ? 'roletna' : mj.id);
      this.vazduh.vjetar = this.vrijeme.vjetar;
    }
    this.salteri.crtaj(dt, t, kamera);
    const l = n ? this.salteri.lampa(n) : this.stil === 'podrum' ? SIJALICA : STONA;
    this.svjetlo.tv = vrh?.sjaj ?? 0;
    this.svjetlo.crtaj(x, dubina, n * K, l, blizu, mj);
    if (this.stil === 'podrum' && n === 0) this.svjetlo.lampa.position.x += this.pomak.x * 6;
    const j = mj?.svjetlo.jacina ?? 2;
    this.svjetlo.okolis(Math.min(1.2, 0.25 + j / 2.6), mj?.svjetlo.nebo ?? BIJELA, this.mrak || (this.odPecata > MIRNO_S && !kamera.klizi));
    const sl = kamera.slobodno;
    this.vazduh.velicina(this.h, sl.gore, sl.visina);
    this.vazduh.crtaj(dt, t, x, dubina, mj?.svjetlo.sunce ?? BIJELA, j);
    this.cestice.crtaj(dt, this.h * this.rn.getPixelRatio());
    this.zaklon.crtaj(dt);
    this.kretanje(dt, stol);
    this.rn.render(this.sc, kamera.kam);
  }

  /** Iz onoga što se upravo miče odredi koliko kadrova treba i koje su sjenke zastarjele. */
  private kretanje(dt: number, stol: boolean) {
    const { kamera, pecat, papiri, red, salteri } = this;
    const udarac = pecat.miceSe;
    const list = papiri.lete;
    const klizi = kamera.brzina > 0;
    const hoda = red.hoda && !this.vrh;
    if (udarac || list || hoda || this.vrh?.miceSe || kamera.miceSe || salteri.miceSe || this.predstave.miceSe || this.cestice.lete || this.hrpe.odlazi || (stol && (this.pravila.miceSe || this.jastucic.miceSe)))
      this.brzoDo = this.t + 0.3;
    const sve = klizi || this.noveSjenke;
    this.noveSjenke = false;
    this.svjetlo.pomjereno(sve || udarac || list || hoda, sve || udarac);
    // Ljudi dišu, a pečat lebdi: pet puta u sekundi je dovoljno da sjenka klizi za njima.
    this.odSjenki += dt;
    if (this.odSjenki > 0.19) {
      this.odSjenki = 0;
      this.svjetlo.pomjereno(true, stol);
    }
    this.svjetlo.sjenke(this.mrak);
  }

  private crtajDolazak(d: Dolazak, dt: number) {
    const o = this.dol!;
    o.t += dt;
    const { kamera, scena, trajanje } = d;
    kamera.aspect = this.w / this.h;
    kamera.updateProjectionMatrix();
    d.postavi(Math.min(o.t, trajanje));
    this.rn.render(scena, kamera);
    if (o.t >= trajanje) this.preskoci();
  }

  velicina(sirina: number, visina: number, dpr: number, rub: Rub) {
    if (sirina !== this.w || visina !== this.h || dpr !== this.dpr) {
      this.w = sirina;
      this.h = visina;
      this.dpr = dpr;
      this.mjerac.gustina = dpr;
      this.novaVelicina = true;
    }
    this.rub = rub;
    this.kamera.velicina(sirina, visina, rub);
    this.zaklon.velicina(sirina, visina, rub);
    this.ma?.velicina(sirina, visina, rub);
  }

  prevuci(dx: number, faza: 'pocetak' | 'pomak' | 'kraj') {
    this.kamera.prevuci(dx, faza);
  }

  idiNa(p: Pogled) {
    this.kamera.idiNa(p);
  }

  get pogled(): Pogled {
    return this.kamera.pogled;
  }

  pogodak(x: number, y: number): Pogodak | null {
    if (this.ma) {
      const mjesto = this.ma.pogodak(x, y);
      return mjesto && { sta: 'mjesto', mjesto };
    }
    this.ray.setFromCamera(TACKA.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.kamera.kam);
    const r = this.ray.ray;
    if (this.vrh) {
      if (this.vrh.sto) {
        const lok = ZRAKA.copy(r).applyMatrix4(this.pomakM.copy(this.ploca.matrixWorld).invert());
        if (lok.intersectsBox(PAPIR_KUT) || this.pecat.naPecatu(lok)) return { sta: 'papir' };
      }
      return this.vrh.pogodak(r);
    }
    // Dodir usred izleta vraća na sto i važi kao da je kamera već tamo.
    const izlet = this.kamera.naIzletu;
    if (izlet) {
      this.kamera.idiNa('sto');
      this.izlet = 0;
      r.origin.x -= this.kamera.x;
    }
    if (izlet || this.kamera.naStolu) {
      if (r.intersectsBox(this.kutije.jastucic)) return { sta: 'tinta' };
      const lok = ZRAKA.copy(r).applyMatrix4(this.pomakM.copy(this.ploca.matrixWorld).invert());
      if (lok.intersectsBox(PAPIR_KUT) || this.pecat.naPecatu(lok)) return { sta: 'papir' };
      const pr = this.pravila.pogodak(r);
      if (pr) return { sta: 'pravilo', ...pr };
      if (r.intersectsBox(this.kutije.stranka)) return { sta: 'stranka' };
      if (izlet) return null;
    }
    const q = this.salteri.pogodak(r, this.kamera.x, this.kamera.pola);
    if (q === 'celnik') return { sta: 'celnik' };
    return q ? { sta: 'salter', salter: q } : null;
  }

  tacka(sta: TackaScene): { x: number; y: number } | null {
    if (sta === 'tv' || sta.startsWith('clan-') || sta.startsWith('lider-') || (this.vrh && !this.vrh.kancelarija && sta !== 'otisak')) {
      if (!this.vrh?.tacka(sta, this.v)) return null;
    } else if (sta.startsWith('pravilo-')) {
      if (!this.pravila.tacka(Number(sta.slice(8)), this.v)) return null;
    } else if (sta === 'otisak') this.v.copy(this.otisakS);
    else if (sta === 'stranka') this.v.set(0, 6.6, RASPORED.STRANKA[2]);
    else this.v.set((SALTERI.indexOf(sta as (typeof SALTERI)[number]) + 1) * K, 5.2, -2.4);
    const v = this.v.project(this.kamera.kam);
    if (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h };
  }

  dolazak(mjesto: MjestoId): Promise<void> {
    this.preskoci();
    return new Promise((kraj) => {
      this.dol = { d: null, t: 0, kraj };
      this.poslovi.otkazi(`put-${mjesto}`);
      this.poslovi.dodaj('dolazak', PRIJE_SVEGA + 5, () => this.spremiDolazak(mjesto));
    });
  }

  private *spremiDolazak(id: MjestoId): Komadi {
    const o = this.dol;
    yield* komadiDolaska(id, this.alat);
    const d = napraviDolazak(id, this.alat);
    let krenuo = false;
    try {
      yield* this.grijanje.drugu(d.scena, d.kamera);
      // Igrač je možda već preskočio.
      if ((krenuo = o !== null && o === this.dol)) o.d = d;
    } finally {
      if (!krenuo) d.unisti();
    }
  }

  preskoci() {
    const d = this.dol;
    if (!d) return;
    this.dol = null;
    this.poslovi.otkazi('dolazak');
    d.d?.unisti();
    // Iz hodnika se uđe u mrak podruma, pa se oči naviknu.
    this.vazduh.zatamni = 1;
    d.kraj();
  }

  statistika() {
    const { calls, triangles } = this.rn.info.render;
    return { pozivi: calls, trouglovi: triangles, fps: this.mjerac.fps, kvalitet: this.mjerac.nivo };
  }

  unisti() {
    this.rn.domElement.removeEventListener('webglcontextrestored', this.iznova);
    this.poslovi.unisti();
    this.slanje.unisti();
    this.crtaonica.unisti();
    this.preskoci();
    this.ma?.unisti();
    this.spremna?.unisti();
    this.ma = this.spremna = null;
    this.bezPuteva();
    for (const f of [...this.vrhovi.keys()]) this.ugasiVrh(f);
    this.red.unisti();
    this.salteri.unisti();
    this.predstave.unisti();
    this.oprema.unisti();
    this.naboj.unisti();
    this.mj?.unisti();
    this.pecat.unisti();
    this.papiri.unisti();
    this.hrpe.unisti();
    this.jastucic.unisti();
    this.zivo.unisti();
    this.pravila.unisti();
    this.cestice.unisti();
    this.vazduh.unisti();
    this.vrijeme.unisti();
    this.zaklon.unisti();
    this.svjetlo.unisti();
    this.makni(this.ured);
    this.makni(this.krilo);
    this.otisci.unisti();
    this.grbovi.unisti();
    this.mat.zaboravi(this.atlasStola);
    this.mat.unisti();
    ugasiGeometrije(this.sc);
    this.alat.unisti();
    zaboraviOblike();
    this.rn.dispose();
    this.rn.forceContextLoss();
  }
}

/** Neprozirno od bližeg prema daljem: zid iza ljudi se tada ne sjenči uzalud. (three inače reda po materijalu.) */
const odBlizeg = (a: THREE.RenderItem, b: THREE.RenderItem) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id;

const BIJELA = new THREE.Color('#ffffff');
/** Izborna noć traje cijelu noć, ma koliko sati bilo igraču. */
const IZBORNI_SAT = 22.7;
const TOPLO = new THREE.Color('#ffdcae');
/** Boja u kojoj se soba pojavi (ista kao zatamnjenje u `Vazduh`). */
const MRAK = new THREE.Color('#120904');
const PRAH = new THREE.Color('#e9d9b8');
const TACKA = new THREE.Vector2();
const ZRAKA = new THREE.Ray();
/** Papir u koordinatama podloge, malo veći od lista da se lako pogodi. */
const PAPIR_KUT = new THREE.Box3(new THREE.Vector3(-PAPIR_W / 2 - 0.35, -0.2, -PAPIR_H / 2 - 0.3), new THREE.Vector3(PAPIR_W / 2 + 0.25, 0.3, PAPIR_H / 2 + 0.35));

export function napraviScenu(platno: HTMLCanvasElement): Scena {
  return new Kancelarija(platno);
}
