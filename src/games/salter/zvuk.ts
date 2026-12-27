import type { DogadjajId, Izracun, Signal, Stanje, Zvuk } from './ugovor';
import { slusajOkvir, type Cujno } from './ui/cujno';
import { nacrtaj, nasumce, oblika, SR_PETLJE, UZORCI_IMENA, type Ime, type Pecat, type Podloga } from './ui/sinteza';

/**
 * Zvuk i vibracija (docs/plan-salter.md §10), bez ijednog fajla. Zvukove jednom nacrta radnik
 * (`ui/sinteza.ts`), a ovdje se gotovi baferi samo puštaju; pozadina su najviše tri petlje. Zato u toku igre nema
 * oscilatora ni filtera, što bi grijalo telefon, a glasova je najviše `GLASOVA`, i kad se pečatira deset
 * puta u sekundi.
 */

const GLASOVA = 24;
/** Iznad ovoliko glasova sitni zvuci (kucanje, papir) se preskaču. */
const ZA_VAZNE = 15;
/** Pečat u sceni padne za oko 60 ms. */
const PADA_S = 0.04;

/* ───────────── puštanje ───────────── */

const PONUDA: Readonly<Record<DogadjajId, readonly [Ime, number]>> = {
  kafa: ['kafa', 0.5], 'pao-sistem': ['laptop', 0.3], 'nestalo-papira': ['cijepanje', 0.4], inspekcija: ['telefon', 0.42], 'fali-papir': ['zvonce', 0.34], rodjendan: ['trubica', 0.34],
  strucnjak: ['laptop', 0.42], 'sastanak-lidera': ['mineralna', 0.42], kolona: ['sirena', 0.26], vrpca: ['akord', 0.34],
};
const OKVIR: Readonly<Record<Exclude<Cujno, 'pecat'>, readonly [Ime, number]>> = {
  papir: ['papir', 0.4],
  list: ['papir', 0.55], fascikla: ['fascikla', 0.5], kljuc: ['kljuc', 0.4], vrata: ['vrata', 0.4], kolut: ['kolut', 0.4], tipka: ['tipka', 0.6], makaze: ['makaze', 0.55], stvar: ['stvar', 0.6], potpis: ['potpis', 0.42], novine: ['novine', 0.6],
};
const OBLIKA_PECATA = 3;
const JACINA_MJESTA = 0.055;
/** Koliko se pozadina jednog mjesta pretapa u drugu (s). */
const PRETOP_S = 1.4;
/** Pretapanje se obavi, pa stara petlja stane i pusti memoriju. */
const POSLIJE_PRETOPA_MS = 6000;

interface Pusti {
  jacina?: number;
  kasni?: number;
  visina?: number;
  /** −1 lijevo, 1 desno. */
  strana?: number;
  /** Isti zvuk ne ide češće od ovoga (ms). */
  razmak?: number;
  sitno?: boolean;
}

/** Koja petlja svira u mjestu; Neum mijenja svoju sa sezonom, a vrh mandata ima svoje dvije. */
const glavnaPetlja = (s: Stanje): string => (s.vrh ? (s.vrh.faza === 'izbori' ? 'izbori' : 'dvorana') : s.mjesto === 'neum' ? (s.pravilo.neum?.sezona ?? 'ljeto') : s.mjesto);
/** Uz petlju mjesta idu žamor reda i susjedni šalteri. Na vrhu mandata nema ni reda ni šaltera. */
const RED = ['zamor', 'kucanje'] as const;

interface Petlja {
  izvor: AudioBufferSourceNode;
  jacina: GainNode;
  sada: number;
}

class Mjesalica {
  private ctx: AudioContext;
  private efekti: GainNode;
  private okolina: GainNode;
  private baferi = new Map<string, AudioBuffer>();
  private glasovi: { izvor: AudioBufferSourceNode; kraj: number }[] = [];
  private zadnji = new Map<string, number>();
  private petlje = new Map<string, Petlja>();
  private radnik: Worker | null = null;
  private trazeno = new Map<string, (b: AudioBuffer) => void>();
  private glavna = '';
  private uz: readonly string[] = RED;
  private pretop = 0;
  private sat = 0;
  private pauziran = false;

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    const kraj = this.ctx.createDynamicsCompressor();
    kraj.threshold.value = -14;
    kraj.ratio.value = 5;
    kraj.attack.value = 0.002;
    kraj.release.value = 0.12;
    kraj.connect(this.ctx.destination);
    this.efekti = this.ctx.createGain();
    this.efekti.gain.value = 0.8;
    this.efekti.connect(kraj);
    this.okolina = this.ctx.createGain();
    this.okolina.gain.value = 0;
    this.okolina.gain.setTargetAtTime(1, this.ctx.currentTime, 1.6);
    this.okolina.connect(kraj);
    this.pripremi();
  }

  /** Preglednik zvuk pušta tek poslije dodira, a iPhone ga zna i sam zaustaviti. */
  probudi(): void {
    if (!this.pauziran && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  private pripremi(): void {
    try {
      this.radnik = new Worker(new URL('./ui/sinteza.radnik.ts', import.meta.url), { type: 'module' });
      this.radnik.onmessage = ({ data }: MessageEvent<{ kljuc: string; b: Float32Array<ArrayBuffer> }>) => this.stiglo(data.kljuc, data.b);
      this.radnik.onerror = () => this.bezRadnika();
    } catch {
      this.radnik = null;
    }
    for (const ime of RED) this.petlja(ime);
    for (const ime of UZORCI_IMENA) for (let n = 0; n < oblika(ime); n++) this.trazi(`uzorak:${ime}:${n}`);
  }

  /** Radnik se nije učitao: sve što se čeka nacrta se ovdje, jedno po jedno između kadrova. */
  private bezRadnika(): void {
    this.radnik?.terminate();
    this.radnik = null;
    window.clearTimeout(this.sat);
    this.sat = window.setTimeout(this.dalje, 60);
  }

  private dalje = (): void => {
    const kljuc = this.trazeno.keys().next().value;
    if (kljuc === undefined) return;
    this.stiglo(kljuc, nacrtaj(kljuc, this.ctx.sampleRate));
    this.sat = window.setTimeout(this.dalje, 60);
  };

  private trazi(kljuc: string, gotovo: (b: AudioBuffer) => void = () => {}): void {
    if (this.baferi.has(kljuc) || this.trazeno.has(kljuc)) return;
    this.trazeno.set(kljuc, gotovo);
    if (this.radnik) this.radnik.postMessage({ kljuc, sr: this.ctx.sampleRate });
    else if (this.trazeno.size === 1) this.bezRadnika();
  }

  private stiglo(kljuc: string, podaci: Float32Array<ArrayBuffer>): AudioBuffer {
    const petlja = kljuc.startsWith('petlja:');
    const b = this.ctx.createBuffer(1, podaci.length, petlja ? SR_PETLJE : this.ctx.sampleRate);
    b.copyToChannel(podaci, 0);
    const gotovo = this.trazeno.get(kljuc);
    this.trazeno.delete(kljuc);
    // Petlja živi u svom izvoru; kad on stane, i memorija je slobodna.
    if (!petlja) this.baferi.set(kljuc, b);
    gotovo?.(b);
    return b;
  }

  /** Gotov zvuk u nekom od svojih oblika. Ako nijedan još nije stigao, nacrta se odmah: zvuk ne smije kasniti. */
  private bafer(osnova: string, koliko: number): AudioBuffer {
    const n = Math.floor(Math.random() * koliko);
    for (let i = 0; i < koliko; i++) {
      const b = this.baferi.get(`${osnova}:${(n + i) % koliko}`);
      if (b) return b;
    }
    const kljuc = `${osnova}:0`;
    return this.stiglo(kljuc, nacrtaj(kljuc, this.ctx.sampleRate));
  }

  /** Oblici pečata za ono čime se sada pečatira. */
  spremiPecat(vrsta: Pecat): void {
    for (const podloga of ['sto', 'hrpa', 'kalendar'] as const) for (let n = 0; n < OBLIKA_PECATA; n++) this.trazi(`pecat:${vrsta}:${podloga}:${n}`);
  }

  private petlja(ime: string): void {
    if (this.petlje.has(ime)) return;
    this.trazi(`petlja:${ime}`, (bafer) => {
      // Dok se crtala, igrač je mogao otići dalje.
      if (!this.treba(ime)) return;
      const izvor = this.ctx.createBufferSource();
      izvor.buffer = bafer;
      izvor.loop = true;
      const jacina = this.ctx.createGain();
      jacina.gain.value = 0;
      izvor.connect(jacina).connect(this.okolina);
      izvor.start();
      this.petlje.set(ime, { izvor, jacina, sada: 0 });
      if (ime === this.glavna) this.pozadina(ime, JACINA_MJESTA, PRETOP_S);
    });
  }

  private treba = (ime: string): boolean => ime === this.glavna || this.uz.includes(ime);

  /** Pozadina mjesta i ono što ide uz nju: nova se pretopi preko stare, a stara poslije toga stane. */
  mjesto(ime: string, uz: readonly string[]): void {
    if (ime === this.glavna) return;
    this.glavna = ime;
    this.uz = uz;
    for (const p of [ime, ...uz]) this.petlja(p);
    if (this.petlje.has(ime)) this.pozadina(ime, JACINA_MJESTA, PRETOP_S);
    for (const p of this.petlje.keys()) if (!this.treba(p)) this.pozadina(p, 0, PRETOP_S);
    window.clearTimeout(this.pretop);
    this.pretop = window.setTimeout(() => {
      for (const [ime, p] of this.petlje) {
        if (this.treba(ime)) continue;
        p.izvor.stop();
        p.jacina.disconnect();
        this.petlje.delete(ime);
      }
    }, POSLIJE_PRETOPA_MS);
  }

  get sada(): number {
    return this.ctx.currentTime;
  }

  /** Glasnoća petlje; mijenja se polako i samo kad je razlika čujna. */
  pozadina(ime: string, jacina: number, zaS = 0.8): void {
    const p = this.petlje.get(ime);
    if (!p || Math.abs(p.sada - jacina) < 0.0015) return;
    p.sada = jacina;
    p.jacina.gain.setTargetAtTime(jacina, this.ctx.currentTime, zaS);
  }

  pusti(ime: Ime, o: Pusti = {}): void {
    this.sviraj(ime, () => this.bafer(`uzorak:${ime}`, oblika(ime)), o);
  }

  pecat(vrsta: Pecat, podloga: Podloga, o: Pusti = {}): void {
    this.sviraj('pecat', () => this.bafer(`pecat:${vrsta}:${podloga}`, OBLIKA_PECATA), o);
  }

  private sviraj(ime: string, bafer: () => AudioBuffer, o: Pusti): void {
    if (this.pauziran || this.ctx.state !== 'running') return;
    const sada = this.ctx.currentTime;
    if (o.razmak && (sada - (this.zadnji.get(ime) ?? -9)) * 1000 < o.razmak) return;
    this.glasovi = this.glasovi.filter((g) => g.kraj > sada);
    if (o.sitno && this.glasovi.length >= ZA_VAZNE) return;
    if (this.glasovi.length >= GLASOVA) this.glasovi.shift()!.izvor.stop();
    this.zadnji.set(ime, sada);

    const izvor = this.ctx.createBufferSource();
    izvor.buffer = bafer();
    izvor.playbackRate.value = o.visina ?? 1;
    const g = this.ctx.createGain();
    g.gain.value = o.jacina ?? 0.5;
    if (o.strana) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = o.strana;
      izvor.connect(g).connect(p).connect(this.efekti);
    } else izvor.connect(g).connect(this.efekti);
    const kad = sada + (o.kasni ?? 0);
    izvor.start(kad);
    this.glasovi.push({ izvor, kraj: kad + izvor.buffer.duration / izvor.playbackRate.value });
  }

  pauza(da: boolean): void {
    this.pauziran = da;
    if (da) void this.ctx.suspend().catch(() => {});
    else this.probudi();
  }

  ugasi(): void {
    window.clearTimeout(this.sat);
    window.clearTimeout(this.pretop);
    this.radnik?.terminate();
    this.trazeno.clear();
    this.pauziran = true;
    for (const { izvor } of this.glasovi) izvor.stop();
    for (const { izvor } of this.petlje.values()) izvor.stop();
    this.glasovi = [];
    this.petlje.clear();
    this.baferi.clear();
    void this.ctx.close().catch(() => {});
  }
}

export function napraviZvuk({ zvuk, vibracija }: { zvuk: boolean; vibracija: boolean }): Zvuk {
  let m: Mjesalica | null = null;
  let stanje: Stanje | null = null;
  let podloga: Podloga = 'sto';
  let vrsta: Pecat = 0;
  let spremljena: Pecat | null = null;
  let nabavki = -1;
  let prosliPecat = 0;
  /** Kad je pao zadnji otkucaj motke, na satu zvuka (s). */
  let otkucaj = -9;
  let prosloDrhtanje = 0;
  let noviMandat = false;
  let krajKruga = -9999;

  /** Preglednik vibraciju dozvoli tek kad se prst prvi put podigne; prije toga je samo greška u konzoli. */
  const smijeDrhtati = () => vibracija && typeof navigator.vibrate === 'function' && navigator.userActivation?.hasBeenActive !== false;
  const drhti = (uzorak: number | number[], razmak = 0) => {
    const sada = performance.now();
    if (sada - prosloDrhtanje < razmak || !smijeDrhtati()) return;
    prosloDrhtanje = sada;
    navigator.vibrate(uzorak);
  };

  const pusti = (ime: Ime, o?: Pusti) => m?.pusti(ime, o);

  slusajOkvir((c) => {
    if (c === 'pecat') {
      m?.pecat(vrsta, 'sto', { jacina: 0.95 });
      drhti(18);
      return;
    }
    const [ime, jacina] = OKVIR[c];
    pusti(ime, { jacina, visina: nasumce(0.94, 1.06), razmak: 30 });
  });

  function udarac(s: Extract<Signal, { tip: 'pecat' }>): void {
    const sada = performance.now();
    // Kad se brzo pečatira, svaki udarac je malo tiši, a papir se više ne čuje posebno.
    const brzo = Math.min(1, Math.max(0, (260 - (sada - prosliPecat)) / 180));
    prosliPecat = sada;
    const visina = nasumce(0.95, 1.05);
    m?.pecat(vrsta, s.izHrpe ? 'hrpa' : podloga, { jacina: 0.95 - brzo * 0.34, kasni: PADA_S, visina });
    if (stanje?.nabavka.includes('pecat-obje-ruke') && brzo < 0.6) m?.pecat(vrsta, podloga, { jacina: 0.5, kasni: PADA_S + 0.055, visina: visina * 1.08, strana: 0.3 });
    if (s.tinta) pusti('mokro', { jacina: 0.62 - brzo * 0.2, kasni: PADA_S, visina });
    if (s.triVerzije) pusti('kasica', { jacina: 0.4, kasni: PADA_S + 0.02, visina: 1 + (3 - (stanje?.triVerzije ?? 0)) * 0.12 });
    pusti('papir', { jacina: 0.2, kasni: 0.13, visina: nasumce(0.9, 1.15), razmak: 240, sitno: true });
    drhti(s.tinta || s.triVerzije ? 14 : 8, 45);
  }

  function dogadjaj(s: Extract<Signal, { tip: 'dogadjaj' }>): void {
    if (s.faza === 'ponuda') {
      const [ime, jacina] = PONUDA[s.id];
      pusti(ime, { jacina, kasni: 0.3 });
      return;
    }
    if (s.faza === 'pocetak') {
      if (s.id === 'pao-sistem') pusti('padStruje', { jacina: 0.6 });
      else if (s.id === 'kafa') pusti('kafa', { jacina: 0.5 });
      else if (s.id === 'rodjendan') pusti('trubica', { jacina: 0.4, visina: 1.12 });
      else if (s.id === 'kolona') pusti('sirena', { jacina: 0.34 });
      else if (s.id === 'nestalo-papira') pusti('cijepanje', { jacina: 0.45 });
      return;
    }
    if (s.id === 'pao-sistem') pusti('paliNeonku', { jacina: 0.5 });
    if (s.faza === 'uspjeh') {
      pusti(s.nagradaKm ? 'kasa' : 'akord', { jacina: s.nagradaKm ? 0.55 : 0.36, kasni: 0.08 });
      drhti([14, 40, 20]);
    } else pusti('uzdah', { jacina: 0.3 });
  }

  /**
   * Signal otkucaja stigne tek s kadrom, uvijek malo kasno, a po motki se pečatira. Zato se prati najraniji
   * otkucaj, pa se sljedeći udar zakaže unaprijed, na tačno vrijeme.
   */
  function motka(stepen: number, periodS: number): void {
    if (!m) return;
    const stigao = m.sada;
    const ocekivan = otkucaj + periodS;
    const kasni = stigao - ocekivan;
    otkucaj = kasni > 0 && kasni < 0.13 ? ocekivan + 0.002 : stigao;
    const pecatira = performance.now() - prosliPecat < 6000;
    pusti('motka', { jacina: pecatira ? 0.3 + stepen * 0.04 : 0.14, kasni: Math.max(0, otkucaj + periodS - stigao) });
  }

  function pravilo(s: Extract<Signal, { tip: 'pravilo' }>): void {
    switch (s.mjesto) {
      case 'visoko':
        pusti(s.sta === 'ponuda' ? 'iskop' : 'stvar', { jacina: 0.5 });
        if (s.sta === 'uzeto') pusti('akord', { jacina: 0.3, kasni: 0.12 });
        return;
      case 'neum': pusti(s.sezona === 'ljeto' ? 'brod' : 'bura', { jacina: 0.34 }); return;
      case 'trebinje':
        if (s.sta === 'dozrela') pusti('cep', { jacina: 0.44, visina: s.mnozilac > 2 ? 0.88 : 1 });
        else if (s.sta === 'zastarjela') pusti('uzdah', { jacina: 0.26 });
        else pusti('ladica', { jacina: s.sta === 'otvorena' ? 0.6 : 0.24, visina: nasumce(0.95, 1.05) });
        if (s.sta === 'otvorena' && s.mnozilac > 1) pusti('kasa', { jacina: 0.5, kasni: 0.18 });
        return;
      case 'banja-luka':
        if (s.sta === 'otkucaj') motka(s.stepen, (stanje?.pravilo['banja-luka']?.periodMs ?? 800) / 1000);
        else if (s.sta === 'pogodak') pusti('pljus', { jacina: 0.16 + s.stepen * 0.05, visina: 0.9 + s.stepen * 0.1, kasni: PADA_S });
        else pusti('tup', { jacina: 0.24, razmak: 160 });
        return;
      case 'sarajevo':
        if (s.sta === 'stigao') pusti('fascikla', { jacina: 0.5 });
        else if (s.sta === 'spreman') pusti('akord', { jacina: 0.32 });
        else if (s.sta === 'proslijedjen') pusti('koraci', { jacina: 0.5 });
        else if (s.sta === 'zagubljen') {
          pusti('koraci', { jacina: 0.4, visina: 0.86 });
          pusti('uzdah', { jacina: 0.3, kasni: 0.8 });
        } else {
          pusti('kasa', { jacina: 0.55, kasni: 0.1 });
          if (s.sta === 'vracen') pusti('svirka', { jacina: 0.5, kasni: 0.4 });
        }
        if (s.nagradaKm) drhti([14, 40, 20]);
    }
  }

  function sjednica(s: Extract<Signal, { tip: 'sjednica' }>): void {
    switch (s.sta) {
      case 'pocetak': pusti('predsjedava', { jacina: 0.4, kasni: 0.7 }); return;
      case 'rotacija':
        pusti('predsjedava', { jacina: 0.34 });
        pusti('stolica', { jacina: 0.5, kasni: 0.25 });
        return;
      case 'valjan': pusti('zapeta', { jacina: 0.46, kasni: 0.16, visina: nasumce(0.94, 1.08) }); return;
      case 'zapeta':
        // Na kraju kruga neko nađe istu zapetu: čuje se pero, a ne greška.
        if (performance.now() - krajKruga < 200) {
          pusti('zapeta', { jacina: 0.5, kasni: 1 });
          return;
        }
        pusti('cijepanje', { jacina: 0.34, visina: 1.1 });
        pusti('uzdah', { jacina: 0.3, kasni: 0.2 });
        drhti([20, 40, 20]);
        return;
      case 'pauza': pusti('uzdah', { jacina: 0.32, visina: 0.9 }); pusti('stolica', { jacina: 0.4, kasni: 0.15 }); return;
      case 'nastavak': pusti('predsjedava', { jacina: 0.22, visina: 1.12 }); return;
      case 'kafa': pusti('kafa', { jacina: 0.42, razmak: 300 }); return;
      case 'krug': krajKruga = performance.now(); pusti('akord', { jacina: 0.44, kasni: 0.12 }); drhti([14, 40, 20]); return;
      case 'saglasni': pusti('svirka', { jacina: 0.6, kasni: 0.2 }); drhti([30, 50, 30, 50, 70]);
    }
  }

  function signal(s: Signal): void {
    switch (s.tip) {
      case 'sjednica': sjednica(s); return;
      case 'listic': pusti('listic', { jacina: 0.5, visina: nasumce(0.92, 1.1), razmak: 50 }); return;
      case 'izbori': pusti('prag', { jacina: 0.55 }); drhti([24, 36, 34]); return;
      // Odmah poslije ovoga stigne i premještaj u Vareš, a on ima svoju svirku.
      case 'mandat': noviMandat = true; pusti('mandat', { jacina: 0.6 }); return;
      case 'pravilo': pravilo(s); return;
      case 'pecat': udarac(s); return;
      case 'triVerzije':
        if (s.faza === 'pocetak') for (let i = 0; i < 3; i++) pusti('papir', { jacina: 0.36, kasni: i * 0.1, visina: 0.92 + i * 0.12 });
        else pusti(s.faza === 'uspjeh' ? 'akord' : 'uzdah', { jacina: 0.42, kasni: 0.1 });
        return;
      case 'tintaPuna': pusti('kapi', { jacina: 0.36 }); return;
      case 'tintaUzeta': pusti('jastucic', { jacina: 0.7 }); drhti(16); return;
      case 'stranka':
        if (stanje?.nabavka.includes('uzmi-broj')) pusti('aparat', { jacina: 0.16, razmak: 2600, strana: -0.4 });
        return;
      case 'zaposlen': pusti('kasica', { jacina: 0.42, visina: nasumce(0.94, 1.1), razmak: 55 }); drhti(6, 60); return;
      case 'otvoren':
        pusti('roletna', { jacina: 0.6 });
        pusti('zvonce', { jacina: 0.4, kasni: 0.66 });
        drhti([10, 30, 10, 30, 22]);
        return;
      case 'prag': pusti('prag', { jacina: 0.6 }); drhti([24, 36, 34]); return;
      case 'kupljeno': pusti('kasa', { jacina: 0.6 }); drhti(16); return;
      case 'kljuc':
        pusti('kljuc', { jacina: 0.5 });
        if (s.ispunjen) pusti('akord', { jacina: 0.46, kasni: 0.18 });
        return;
      case 'stolica': pusti('stolica', { jacina: 0.6 }); return;
      case 'dogadjaj': dogadjaj(s); return;
      case 'celnik':
        if (s.faza === 'spreman') return;
        for (let i = 0; i < (s.faza === 'dolazak' ? 3 : 2); i++) pusti('okidac', { jacina: 0.5, kasni: i * 0.3, strana: i % 2 ? 0.4 : -0.4 });
        if (s.nagradaKm) pusti('kasa', { jacina: 0.5, kasni: 0.35 });
        return;
      case 'uspjeh': pusti('svirka', { jacina: 0.6, razmak: 2400 }); drhti([30, 50, 30, 50, 70]); return;
      case 'povratak': pusti('kafa', { jacina: 0.4, kasni: 0.3 }); return;
      case 'premjestaj':
        if (!noviMandat) pusti('svirka', { jacina: 0.6 });
        noviMandat = false;
        return;
      case 'odbijeno':
        if (s.akcija !== 'drzi' && s.akcija !== 'pecat') pusti('tup', { jacina: 0.5, razmak: 160 });
    }
  }

  return {
    otkljucaj() {
      if (!zvuk) return;
      if (!m) {
        try {
          m = new Mjesalica();
        } catch {
          // Preglednik bez Web Audija: igra ide dalje bez zvuka.
          zvuk = false;
          return;
        }
      }
      m.probudi();
    },
    primijeni(s: Stanje, i: Izracun) {
      stanje = s;
      if (s.nabavka.length !== nabavki) {
        nabavki = s.nabavka.length;
        const ima = (id: Stanje['nabavka'][number]) => s.nabavka.includes(id);
        vrsta = ima('hidraulicni-pecat') ? 4 : ima('mesingani-pecat') ? 3 : ima('pecat-datum') ? 2 : ima('samomastilni') ? 1 : 0;
      }
      podloga = s.pojacanja.some((p) => p.izvor === 'nestalo-papira') ? 'kalendar' : 'sto';
      if (!m) return;
      if (spremljena !== vrsta) m.spremiPecat((spremljena = vrsta));

      const traje = s.dogadjaj?.faza === 'traje' ? s.dogadjaj.id : null;
      const stoje = traje === 'kafa' || s.pojacanja.some((p) => p.na !== 'pecat' && p.mnozilac === 0);
      const nemaStruje = s.pojacanja.some((p) => p.izvor === 'pao-sistem');
      let ljudi = 0;
      for (const x of Object.values(s.salteri)) ljudi += x.zaposleni;
      const smijeh = traje === 'strucnjak' || s.pojacanja.some((p) => p.izvor === 'strucnjak' && p.preostaloMs > p.ukupnoMs - 3500);
      m.mjesto(glavnaPetlja(s), s.vrh ? [] : RED);
      if (s.vrh) return;
      m.pozadina('zamor', Math.min(0.15, 0.03 + i.otvorenih * 0.009 + Math.log10(1 + ljudi) * 0.012) * (smijeh ? 2.2 : stoje ? 1.5 : 1));

      // Susjedi kucaju dok rade i dok ima struje.
      m.pozadina('kucanje', stoje || nemaStruje ? 0 : Math.min(0.075, 0.012 + Math.sqrt(ljudi) * 0.007), stoje || nemaStruje ? 0.08 : 0.8);
    },
    signal,
    pauza(da) {
      m?.pauza(da);
      if (da && smijeDrhtati()) navigator.vibrate(0);
    },
    unisti() {
      slusajOkvir(null);
      if (smijeDrhtati()) navigator.vibrate(0);
      m?.ugasi();
      m = null;
    },
  };
}
