import * as THREE from 'three';
import type { GameContext } from '../../types';
import { LEVEL_IDS, LEVELS } from '../levels';
import { FIXED_DT, PULL_BACK, STEER_KEYS } from '../logic/constants';
import { parseLevel, type Level, type PowerType } from '../logic/level';
import { clamp, damp } from '../logic/math';
import { addResult, badgeValues, isOpen, nextLevel, totalPoints, type LevelBest, type Progress } from '../logic/progress';
import { newRide, step, steerBy, type RideEvent, type RideState } from '../logic/ride';
import { POINTS, scoreRide, type LevelScore } from '../logic/score';
import { SLEDS, sledById, takeSled, type SledId } from '../logic/sleds';
import { holdTick, release, setPull } from '../logic/slingshot';
import { surfaceHeight, surfaceSlope, xLimit } from '../logic/surface';
import { trackAt, type TrackPoint } from '../logic/track';
import { Zvuk, type Iznad } from '../zvuk/zvuk';
import { ChaseCamera } from './camera';
import { GarageScreen } from './garaza';
import { Hud } from './hud';
import { Items } from './items';
import { Showcase, type Rect } from './izlog';
import { MapScreen, currentLevel } from './mapa';
import { Pahuljko } from './pahuljko';
import { Particles, Snowfall } from './particles';
import { Pojacanja } from './pojacanja';
import { loadProgress, saveProgress } from './storage';
import { THEMES } from './svjetovi';
import { wpos } from './teren';
import { FOG, K, Materials, disposeTree, makeShapes } from './util3d';
import { UzStazu } from './uz-stazu';
import { SUN_DIR, buildWorld, type World } from './world';

/** Kvalitet prikaza: 2 = sjene i puna oštrina, 1 = bez sjena, 0 = bez sjena i oštrina 1. */
const QUALITY_KEY = 'igrice.ludi-spust.kvalitet';
/** Ispod ovoliko sličica u sekundi igra sama spusti kvalitet (provjera poslije 3 s vožnje). */
const FPS_LOW = 45;
/**
 * Sjene: širina pokrivenog kvadrata (m) i veličina mape sjena. Kvadrat je pomjeren SJENA_NAPRIJED m
 * ispred Pahuljka (iza kamere sjene ne trebaju).
 */
const SJENA_M = 64;
const SJENA_PX = 2048;
const SJENA_NAPRIJED = 17;
/** Na ovoliko metara prije velike strmine se javi poruka i pojača vjetar. */
const STRMINA_NAJAVA = 24;
/** Poruka kad se uzme pojačanje. */
const POJ_PORUKA: Record<PowerType, string> = {
  magnet: 'Magnet!', stit: 'Štit!', raketa: 'Raketa!', duplo: 'Dvostruke marke!', cilim: 'Leteći ćilim!',
};
/** Koliko visine ekrana je puna snaga praćke. */
const PULL_SCREEN = 0.21;
/** Ploča na kraju vožnje: koliko se scena iza nje još kreće i koliko traje usporavanje do stajanja (s). */
const PLOCA_ZIVA = 2;
const PLOCA_USPORI = 1;
/** Koliko često se na mapi osvježi zvuk okoline (s). */
const OKOLINA_S = 0.2;

/**
 * 3D prikaz Ludog spusta: three.js scena, petlja s fiksnim korakom fizike, dodir i tastatura.
 * Pravila su u `logic/`; ovdje se samo crta i čita ulaz.
 */
export class LudiSpustApp {
  private level: Level;
  private ride: RideState;
  private progress: Progress;
  /** Rezultat ove vožnje, upisan čim Pahuljko pređe cilj. */
  private result: { score: LevelScore; newBest: boolean; before: LevelBest | null } | null = null;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  /** Svijet i stvari nivoa (u `levelGroup`); nema ih dok se prvi nivo ne otvori s mape. */
  private world: World | null = null;
  private items: Items | null = null;
  private uzStazu: UzStazu | null = null;
  private zvuk: Zvuk;
  /** Sve što prelazi preko staze (lukovi, mostovi, zastavice), redom po `s`: tu se čuje prolaz. */
  private iznad: Iznad[] = [];
  private pojacanja: Pojacanja | null = null;
  private levelGroup = new THREE.Group();
  private levelIndex: number;
  private screen: 'mapa' | 'garaza' | 'nivo' = 'mapa';
  private mapa: MapScreen;
  private garaza: GarageScreen;
  private izlog: Showcase;
  private thumbs: Map<SledId, string> | null = null;
  private pah: Pahuljko;
  private cam: ChaseCamera;
  private hud: Hud;
  private prah: Particles;
  private iskre: Particles;
  private konfete: Particles;
  private snow: Snowfall;
  private bands: THREE.Mesh[];
  private band = { off: new THREE.Vector3(), v: new THREE.Vector3(), free: false };
  private brzina: HTMLDivElement;
  private resizeObs: ResizeObserver;
  /** Zakazani kadar; 0 = petlja stoji (mapa, ili se scena iza ploče smirila). Pokreće je `probudi`. */
  private raf = 0;
  /** Tiha okolina na mapi: tamo petlja kadrova ne radi, pa zvuk ima svoj tajmer. */
  private okolina = 0;
  /** Koliko je dugo otvorena ploča na kraju vožnje (s). */
  private podPlocom = 0;
  private last = 0;
  private acc = 0;
  private t = 0;
  private drag: { y0: number; x: number } | null = null;
  private keys = { l: false, r: false };
  private bank = 0;
  private tapped = false;
  private quality = 2;
  private fpsFrames = 0;
  private fpsTime = 0;
  private fpsLow = 0;
  private f: TrackPoint = {} as TrackPoint;
  private f2: TrackPoint = {} as TrackPoint;
  private v1 = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private v3 = new THREE.Vector3();
  private brzinaV = new THREE.Vector3();
  /** Velika strmina čiji je prelom već najavljen, i koliko još traje jači vjetar na prelomu (0–1). */
  private strmina = -1;
  private nalet = 0;
  /** Posljednji udarac je potrošio štit (a ne gumu), za tačnu poruku. */
  private stitPukao = false;
  private mirno = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** Samo za probu u razvoju: zaustavi fiziku (prikaz i dalje crta). */
  paused = false;

  constructor(private root: HTMLElement, private ctx: GameContext) {
    this.progress = loadProgress(ctx.playerId);
    this.levelIndex = currentLevel(this.progress, LEVEL_IDS);
    this.level = parseLevel(LEVELS[this.levelIndex]);
    this.ride = newRide(this.level, sledById(this.progress.sled));
    this.zvuk = new Zvuk(ctx.soundOn);
    // Napredak s uređaja koji još nije u bazi (npr. igrao bez interneta) pošalji odmah.
    const total = totalPoints(this.progress, LEVEL_IDS);
    if (ctx.playerId && total > (ctx.bestScore ?? 0)) ctx.onGameOver({ score: total, durationMs: 0 });
    this.reportBadges();
    root.tabIndex = 0;
    root.classList.add('ls-pocetak');

    const canvas = document.createElement('canvas');
    root.prepend(canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = this.scene;
    scene.background = new THREE.Color(FOG);
    scene.fog = new THREE.Fog(FOG, 60, 380);
    this.hemi = new THREE.HemisphereLight('#dfe8f1', '#e9dccb', 1.6);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight('#fff0dc', 2.3);
    sun.shadow.mapSize.set(SJENA_PX, SJENA_PX);
    Object.assign(sun.shadow.camera, { left: -SJENA_M / 2, right: SJENA_M / 2, top: SJENA_M / 2, bottom: -SJENA_M / 2, near: 1, far: 180 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);
    this.sun = sun;

    const mats = new Materials();
    scene.add(this.levelGroup);
    this.pah = new Pahuljko(scene, mats);
    this.pah.setSled(this.progress.sled);
    this.cam = new ChaseCamera(this.level);
    const bandMat = mats.lam(K.bordo);
    const bandGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    this.bands = [new THREE.Mesh(bandGeo, bandMat), new THREE.Mesh(bandGeo, bandMat)];
    scene.add(...this.bands);
    this.prah = new Particles(scene, 620, '#ffffff', false, 0.62, 1.9);
    this.iskre = new Particles(scene, 260, K.oker, true);
    this.konfete = new Particles(scene, 200, K.bordo);
    this.snow = new Snowfall(scene, 850, 90);
    this.cam.mirno = this.mirno.matches;
    this.mirno.addEventListener('change', this.onMirno);

    this.brzina = document.createElement('div');
    this.brzina.className = 'ls-brzina';
    canvas.after(this.brzina);
    this.hud = new Hud(root, { restart: () => this.restart(true), map: () => this.showMap() });
    this.mapa = new MapScreen(root, {
      play: (i) => {
        this.zvuk.pusti('nivo', { db: -2 });
        this.playLevel(i);
      },
      locked: () => this.zvuk.pusti('zakljucano', { db: -4 }),
      garage: () => this.showGarage(),
    });
    this.garaza = new GarageScreen(root, {
      back: () => this.showMap(),
      view: (id) => {
        this.izlog.setSled(id);
        this.zvuk.kucni(id);
      },
      take: (id) => this.chooseSled(id),
    });
    this.izlog = new Showcase(mats, this.level);

    this.setQuality(this.loadQuality());
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(root);
    this.resize();

    root.addEventListener('pointerdown', this.onDown);
    root.addEventListener('pointermove', this.onMove);
    root.addEventListener('pointerup', this.onUp);
    root.addEventListener('pointercancel', this.onUp);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    root.addEventListener('click', this.onKlik, true);
    document.addEventListener('visibilitychange', this.onVidljivost);

    this.showMap();
    requestAnimationFrame(() => root.querySelector('.ls-ucitava')?.classList.add('gotovo'));
    if (import.meta.env.DEV) (window as unknown as { __ludiSpust: unknown }).__ludiSpust = this;
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    clearInterval(this.okolina);
    this.resizeObs.disconnect();
    const r = this.root;
    r.removeEventListener('pointerdown', this.onDown);
    r.removeEventListener('pointermove', this.onMove);
    r.removeEventListener('pointerup', this.onUp);
    r.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    r.removeEventListener('click', this.onKlik, true);
    document.removeEventListener('visibilitychange', this.onVidljivost);
    this.zvuk.ugasi();
    this.mirno.removeEventListener('change', this.onMirno);
    this.hud.destroy();
    this.mapa.destroy();
    this.garaza.destroy();
    this.izlog.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.brzina.remove();
  }

  private onMirno = (): void => {
    this.cam.mirno = this.mirno.matches;
  };

  /** Igra u pozadini (druga aplikacija, zaključan telefon) ćuti. */
  private onVidljivost = (): void => {
    this.zvuk.pauza(document.hidden);
    if (document.hidden) return;
    // telefon zna isprazniti platno dok je aplikacija u pozadini, pa scena iza ploče opet kratko krene
    this.podPlocom = Math.min(this.podPlocom, PLOCA_ZIVA);
    this.probudi();
  };

  /** Obična dugmad; sanjkala i kupovina u garaži imaju svoje zvukove. */
  private onKlik = (e: MouseEvent): void => {
    this.zvuk.probudi();
    const b = (e.target as Element).closest('button');
    if (b && !b.matches('.ls-karta-s, .ls-akcija button')) this.zvuk.pusti('dugme', { db: -8 });
  };

  // ---------- ekrani: mapa, garaža, nivo ----------

  private setScreen(s: 'mapa' | 'garaza' | 'nivo'): void {
    this.screen = s;
    this.zvuk.naEkran(s);
    this.mapa.hide();
    this.garaza.hide();
    this.hud.el.hidden = s !== 'nivo';
    this.brzina.style.opacity = '0';
    this.drag = null;
    this.keys.l = this.keys.r = false;
    if (s === 'nivo') this.resize();
    clearInterval(this.okolina);
    if (s === 'mapa') this.okolina = window.setInterval(() => { if (!document.hidden) this.zvuk.mirno(OKOLINA_S); }, OKOLINA_S * 1000);
    this.probudi();
  }

  private showMap(): void {
    this.hud.hidePanel();
    this.setScreen('mapa');
    this.mapa.show(this.progress);
    this.zvuk.naSvijet(this.level.world);
    this.zvuk.naSanke(this.progress.sled);
  }

  private showGarage(): void {
    this.setScreen('garaza');
    this.thumbs ??= this.izlog.thumbnails(this.renderer);
    this.garaza.show(this.progress, this.thumbs);
  }

  /** Garaža: uzmi (kupi ako treba) i izaberi sanjkalo. */
  private chooseSled(id: SledId): void {
    const p = takeSled(this.progress, id);
    if (!p) return;
    if (this.progress.owned.includes(id)) this.zvuk.kucni(id);
    else this.zvuk.pusti('kupi', { db: 2 });
    this.progress = p;
    saveProgress(this.ctx.playerId, p);
    this.reportBadges();
    this.pah.setSled(id);
    this.zvuk.naSanke(id);
    this.garaza.update(p);
  }

  /** Otvori nivo `i` s mape (gradnja svijeta traje trenutak, pa se pokaže „Učitavam…“). */
  private playLevel(i: number): void {
    const loader = this.root.querySelector('.ls-ucitava');
    loader?.classList.remove('gotovo');
    window.setTimeout(() => {
      this.buildLevel(i);
      this.setScreen('nivo');
      this.restart(false);
      requestAnimationFrame(() => loader?.classList.add('gotovo'));
    }, 30);
  }

  private buildLevel(i: number): void {
    if (this.world && i === this.levelIndex) return;
    disposeTree(this.levelGroup);
    this.levelGroup.clear();
    this.levelIndex = i;
    this.level = parseLevel(LEVELS[i]);
    this.applyTheme();
    // materijali i oblici su posebni za svaki nivo, pa ih `disposeTree` smije osloboditi
    const matLit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
    const matAuto = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#8a94a0' });
    const mats = { matLit, matGlow, matAuto };
    const shapes = makeShapes();
    this.world = buildWorld(this.levelGroup, this.level, shapes, mats);
    this.items = new Items(this.levelGroup, this.level, shapes, mats, this.world.ground);
    this.pojacanja = new Pojacanja(this.levelGroup, this.level, shapes, this.pah, this.iskre);
    this.uzStazu = new UzStazu(this.levelGroup, this.level, shapes, matLit, matGlow, this.world);
    for (const g of Object.values(shapes)) g.dispose();
    this.iznad = [
      ...[...this.world.preko, this.level.finish].map((s) => ({ s, db: 0 })),
      ...this.uzStazu.visi.map(({ s, kapija }) => ({ s, db: kapija ? -2 : -9 })),
    ].sort((a, b) => a.s - b.s);
    this.zvuk.naSvijet(this.level.world);
    this.cam.setLevel(this.level);
    this.hud.setGoldenSlots(this.level.goldenCount);
  }

  /** Magla i svjetlo svijeta ovog nivoa (nebo, okolinu i boje terena crta `buildWorld`). */
  private applyTheme(): void {
    const th = THEMES[this.level.world];
    (this.scene.background as THREE.Color).set(th.fog);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(th.fog);
    fog.far = th.fogFar;
    this.hemi.color.set(th.hemi[0]);
    this.hemi.groundColor.set(th.hemi[1]);
    this.hemi.intensity = th.hemi[2];
    this.sun.color.set(th.sun[0]);
    this.sun.intensity = th.sun[1];
    // noću je nebo tamno, pa natpisi preko njega (snaga praćke) postaju svijetli
    this.root.classList.toggle('ls-noc', th.night);
  }

  private izlogRect(): Rect {
    const a = this.garaza.izlog.getBoundingClientRect(), b = this.root.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  }

  // ---------- tok igre ----------

  private restart(quick: boolean): void {
    this.hud.hidePanel();
    this.result = null;
    this.ride = newRide(this.level, sledById(this.progress.sled));
    this.drag = null;
    this.prah.clear();
    this.iskre.clear();
    this.konfete.clear();
    this.pah.reset();
    this.band.off.set(0, 0, 0);
    this.band.v.set(0, 0, 0);
    this.band.free = false;
    this.bank = 0;
    this.strmina = -1;
    this.nalet = 0;
    this.stitPukao = false;
    this.pojacanja?.reset();
    this.cam.reset(quick);
    this.zvuk.novaVoznja();
    this.root.classList.add('ls-pocetak');
    this.hud.power(0);
    this.probudi();
  }

  private onEvent = (e: RideEvent): void => {
    const p = this.pah.pos;
    this.zvuk.dogadjaj(e, this.ride);
    switch (e.type) {
      case 'start':
        this.pah.kick(7);
        this.band.free = true;
        this.root.classList.remove('ls-pocetak');
        if (e.perfect) {
          this.hud.toast('Savršen start!');
          this.iskre.burst(this.v1.copy(p).setY(p.y + 0.8), 26, 6, 5, 0.8, 0.16, 6);
        }
        break;
      case 'uze':
        this.hud.toast('Uže je popustilo!');
        break;
      case 'skok':
        this.pah.kick(5);
        break;
      case 'kesten': {
        const q = this.items!.chestnutPos(e.index);
        if (e.golden) {
          this.iskre.burst(q, 34, 6, 3, 0.5, 0.17, 4);
          this.hud.toast(`2 KM! ${this.ride.gold}/${this.level.goldenCount}`);
          this.vibrate(30);
        } else this.iskre.burst(q, 8, 3, 3, 0.5, 0.12, 4);
        break;
      }
      case 'ubrzanje':
        this.hud.toast('Ubrzanje!');
        this.cam.punch(1);
        this.iskre.burst(this.v1.copy(p).setY(p.y + 0.3), 18, 4, 2, 0.5, 0.14, 5);
        break;
      case 'odbijanje':
        this.hud.toast(this.stitPukao ? 'Štit te spasio!' : 'Guma te odbila!');
        this.stitPukao = false;
        this.pah.kick(-3);
        this.cam.shake(0.3);
        this.iskre.burst(this.v1.copy(p).setY(p.y + 0.6), 20, 5, 3, 0.6, 0.25, 5);
        this.vibrate(40);
        break;
      case 'pojacanje':
        this.hud.toast(POJ_PORUKA[e.power]);
        this.pojacanja!.uzeto(e.index);
        this.cam.punch(e.power === 'raketa' ? 1.2 : 0.35);
        this.pah.kick(e.power === 'cilim' ? 6 : 3);
        this.vibrate(35);
        break;
      case 'pojacanje-kraj':
        if (e.power === 'stit') this.stitPukao = true;
        break;
      case 'doskok':
        this.pah.kick(-4 * clamp(e.impact / 10, 0.3, 1.2));
        this.cam.shake(clamp(e.impact / 60, 0, 0.25));
        this.prah.burst(p, 18, 3, 2.5, 0.6, 0.45, 6);
        if (e.impact > 9) this.vibrate(25);
        break;
      case 'pad':
        this.cam.shake(0.55);
        this.vibrate(70);
        this.prah.burst(this.v1.copy(p).setY(p.y + 0.5), 46, 6, 5, 1.0, 0.6, 8);
        break;
      case 'cilj': {
        this.finish();
        const q = this.v1.copy(p).setY(p.y + 1.5);
        this.iskre.burst(q, 50, 7, 7, 1.4, 0.3, 7);
        this.konfete.burst(q, 60, 6, 8, 1.8, 0.22, 7);
        break;
      }
    }
  };

  /** Upiši završen nivo, sačuvaj napredak i pošalji novi zbir za rang-listu. */
  private finish(): void {
    const c = this.ride;
    const score = scoreRide(this.level, c);
    const r = addResult(this.progress, this.level.id, score);
    this.progress = r.progress;
    this.result = { score, newBest: r.newBest, before: r.before };
    saveProgress(this.ctx.playerId, this.progress);
    this.ctx.onGameOver({ score: totalPoints(this.progress, LEVEL_IDS), durationMs: Math.round(c.time * 1000) });
    this.reportBadges();
  }

  /**
   * Značke Ludog spusta: napredak je samo na uređaju, pa ga igra javi launcheru (pri otvaranju,
   * poslije nivoa i u garaži). Launcher šalje samo veće vrijednosti od već poslanih.
   */
  private reportBadges(): void {
    const v = badgeValues(this.progress, LEVEL_IDS, SLEDS.length);
    if (v.nivoi > 0) this.ctx.onAchievement('ludi-spust.nivoi', v.nivoi);
    if (v.zvjezdice > 0) this.ctx.onAchievement('ludi-spust.zvjezdice', v.zvjezdice);
    if (v.garaza) this.ctx.onAchievement('ludi-spust.garaza');
  }

  private vibrate(ms: number): void {
    if (!this.tapped || !this.ctx.vibrationOn) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // neki preglednici bacaju grešku umjesto da ignorišu
    }
  }

  /** Pokreni petlju ako stoji (nov ekran, nova vožnja, druga veličina, povratak u aplikaciju). */
  private probudi(): void {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    this.raf = 0;
    const stvarno = clamp((now - this.last) / 1000, 0, 0.1);
    this.last = now;
    if (this.screen === 'garaza') {
      this.zvuk.mirno(stvarno);
      this.izlog.render(this.renderer, this.izlogRect(), this.root.clientHeight, stvarno);
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    // Mapa je SVG i 3D se ne vidi: bez kadrova i njen puls ide preko grafike, a ne procesora.
    if (this.screen !== 'nivo' || !this.world) return;
    // Iza ploče na kraju scena još malo živi, pa uspori i stane.
    this.podPlocom = this.hud.hasPanel ? this.podPlocom + stvarno : 0;
    const tempo = 1 - clamp((this.podPlocom - PLOCA_ZIVA) / PLOCA_USPORI, 0, 1);
    const dt = stvarno * tempo;
    const c = this.ride;
    if (c.phase === 'voznja' && (this.keys.l || this.keys.r)) {
      const lim = xLimit(this.level.pipes, c.s);
      c.target = clamp(c.target + ((this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0)) * STEER_KEYS * dt, -lim, lim);
    }
    this.acc += this.paused ? 0 : dt;
    while (this.acc >= FIXED_DT) {
      if (this.drag) holdTick(c, FIXED_DT, this.onEvent);
      step(c, this.level, FIXED_DT, this.onEvent);
      this.acc -= FIXED_DT;
    }
    this.visuals(dt);
    this.renderer.render(this.scene, this.cam.camera);

    const L = this.level;
    this.hud.progress(clamp((c.s - L.start) / (L.finish - L.start), 0, 1));
    this.hud.chestnuts(c.kest, c.gold);
    this.hud.brzina(c.phase === 'pad' ? 0 : c.v);
    this.hud.pojacanja(c);
    if (c.phase === 'start') this.hud.power(c.pull);
    if (c.phase === 'pad' && c.tumble > 1.3 && !this.hud.hasPanel) {
      this.zvuk.panel(0, false);
      this.hud.showPanel('Pao si!', {
        text: 'Pahuljko se zakotrljao u grudvu. Nivo kreće ispočetka.',
        buttons: [{ label: 'Mapa', onClick: () => this.showMap() }, { label: 'Ponovo', onClick: () => this.restart(true) }],
      });
    }
    if (c.phase === 'cilj' && c.endT > 2.2 && !this.hud.hasPanel) this.showEnd();
    this.watchFps(stvarno);
    if (tempo > 0) this.raf = requestAnimationFrame(this.frame);
  };

  /** Panel na cilju: zvjezdice, bodovi po stavkama, rekord nivoa, Ponovo / Dalje. */
  private showEnd(): void {
    const L = this.level;
    const { score: s, newBest, before } = this.result ?? { score: scoreRide(L, this.ride), newBest: false, before: null };
    const notes: { text: string; strong?: boolean }[] = [];
    if (newBest && before) notes.push({ text: `Novi rekord nivoa! (bilo je ${before.points})`, strong: true });
    else if (before) notes.push({ text: `Rekord nivoa: ${before.points}` });
    if (s.stars < 3) {
      const need = [
        s.gold < L.goldenCount ? `sve ${L.goldenCount} kovanice od 2 KM` : '',
        !s.fast ? `vrijeme do ${formatTime(L.fast)}` : '',
      ].filter(Boolean).join(' i ');
      notes.push({ text: `Za tri zvjezdice: ${need}.` });
    }
    this.zvuk.panel(s.stars, newBest && before !== null);
    const next = nextLevel(LEVEL_IDS, L.id);
    const buttons = [{ label: 'Ponovo', onClick: () => this.restart(true) }];
    if (next && isOpen(this.progress, LEVEL_IDS, next)) {
      buttons.push({ label: 'Dalje ▶', onClick: () => this.playLevel(LEVEL_IDS.indexOf(next)) });
    } else buttons.push({ label: 'Mapa', onClick: () => this.showMap() });
    this.hud.showPanel('Cilj!', {
      stars: s.stars,
      rows: [
        ['Cilj', String(POINTS.cilj)],
        [`Kovanice 1 KM: ${s.kest} × ${POINTS.kesten}`, String(s.kest * POINTS.kesten)],
        [`Kovanice 2 KM: ${s.gold} × ${POINTS.zlatni}`, String(s.gold * POINTS.zlatni)],
        [`Vrijeme ${formatTime(s.time)}`, `+${s.timeBonus}`],
        ['Savršen start', s.perfect ? `+${POINTS.savrsenStart}` : '—'],
      ],
      total: ['Ukupno', String(s.total)],
      // marke za sanjkala nisu bodovi: 2 KM vrijedi dvije, a dvostruke marke dodaju još toliko
      garaza: { iznos: s.kest + s.bonus, dodatno: s.bonus > 2 * s.gold ? `+${s.bonus - 2 * s.gold} od dvostrukih maraka` : '' },
      notes,
      buttons,
    });
  }

  // ---------- crtanje ----------

  private visuals(dt: number): void {
    this.t += dt;
    const c = this.ride, t = this.t;
    const sv = c.phase === 'start' ? this.level.start - c.pull * PULL_BACK : c.s;
    const f = trackAt(this.level.track, sv, this.f);
    const hop = c.phase === 'cilj'
      ? Math.abs(Math.sin(c.endT * 6.5)) * 0.5 * clamp(1.4 - c.endT / 3, 0, 1) * clamp(c.endT * 2, 0, 1)
      : 0;
    // nagib uz nasip i zid korita (nagib površine je po komadima, pa se izgladi)
    const pipes = this.level.pipes;
    const lift = surfaceHeight(pipes, sv, c.x);
    this.bank = damp(this.bank, c.air ? 0 : Math.atan(surfaceSlope(pipes, sv, c.x)), 12, dt);
    this.pah.update(dt, c, f, lift, hop, this.bank);
    const pos = this.pah.pos;

    // uže praćke: zategnuto do Pahuljka, a poslije izbacivanja titra i smiri se
    const world = this.world!;
    const [p0, p1] = world.posts;
    const pouch = wpos(this.level.track, sv - 0.45, 0, 0.5 + this.pah.bodyY, this.v1);
    const rest = this.v2.copy(p0).add(p1).multiplyScalar(0.5);
    if (c.phase === 'start' && !this.band.free) this.band.off.subVectors(pouch, rest);
    else {
      this.band.v.addScaledVector(this.band.off, -260 * dt).multiplyScalar(Math.exp(-7 * dt));
      this.band.off.addScaledVector(this.band.v, dt);
    }
    const bp = this.v3.copy(rest).add(this.band.off);
    stretch(this.bands[0], p0, bp);
    stretch(this.bands[1], bp, p1);

    this.snijegIzaSanki(dt, f);
    this.prah.update(dt);
    this.iskre.update(dt);
    this.konfete.update(dt);

    this.items!.update(dt, t, c, sv);
    this.cam.update(dt, c, sv, f, pos, c.pull * 1.4, lift);
    const cam = this.cam.camera;
    this.pojacanja!.update(dt, t, c, sv, f, cam);
    const scale = this.cam.pixelScale(this.renderer.domElement.height);
    for (const m of [this.prah.mat, this.iskre.mat, this.konfete.mat]) m.uniforms.scale.value = scale;

    // vjetar: crte snijega se razvuku s brzinom, a na prelomu velike strmine naglo ojača
    const vozi = c.phase === 'voznja';
    if (vozi) {
      const i = this.uzStazu!.strminaBlizu(c.s, STRMINA_NAJAVA);
      if (i > this.strmina) {
        this.strmina = i;
        this.nalet = 1;
        this.hud.toast('Drž se!');
        this.cam.punch(0.9);
        this.vibrate(35);
        this.zvuk.strmina((this.uzStazu!.strmine[i].od - c.s) / Math.max(8, c.v));
      }
    }
    this.zvuk.kadar(dt, c, this.level, f, this.iznad);
    this.nalet = Math.max(0, this.nalet - dt * 0.45);
    const vjetar = vozi ? clamp((c.v - 23) / 15 + this.nalet * 0.4 + (c.boost > 0 ? 0.2 : 0), 0, 1) : 0;
    this.brzinaV.set(Math.sin(f.heading), -f.grade, -Math.cos(f.heading)).multiplyScalar(Math.max(0, c.v));
    this.snow.update(t, cam, this.brzinaV, vjetar, this.mirno.matches);
    this.brzina.style.opacity = (vjetar * 0.55).toFixed(2);

    world.cull(sv);
    this.uzStazu!.update(sv);
    this.sunce(pos, f);
    world.sky.position.copy(cam.position);
  }

  /**
   * Sunce prati Pahuljka, ali se pomjera samo za cijele piksele mape sjena: inače bi ivice sjena
   * na krovovima i snijegu treperile u svakoj sličici.
   */
  private sunce(pos: THREE.Vector3, f: TrackPoint): void {
    const px = SJENA_M / SJENA_PX;
    const c = this.v1.set(pos.x + Math.sin(f.heading) * SJENA_NAPRIJED, pos.y - f.grade * SJENA_NAPRIJED, pos.z - Math.cos(f.heading) * SJENA_NAPRIJED);
    const a = c.dot(SUN_X), b = c.dot(SUN_Y);
    c.addScaledVector(SUN_X, Math.round(a / px) * px - a).addScaledVector(SUN_Y, Math.round(b / px) * px - b);
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(SUN_DIR, 85);
  }

  /** Snijeg koji sanke bacaju iza sebe: prah uz obje ivice, a u skretanju mlaz na vanjsku stranu. */
  private snijegIzaSanki(dt: number, f: TrackPoint): void {
    const c = this.ride, pos = this.pah.pos;
    if (c.phase !== 'voznja' || c.air || c.cilim > 0) return;
    const brz = clamp((c.v - 10) / 24, 0, 1.2);
    // skretanje i krivina: sanke režu led bočno i bacaju snijeg na drugu stranu
    const rez = clamp(-c.xv / 7 - f.curvature * c.v * 1.6, -1.3, 1.3) + (c.wall ? Math.sign(c.x) * 0.8 : 0);
    const n = Math.min(7, Math.floor((26 + brz * 70 + Math.abs(rez) * 170 + (c.boost > 0 ? 60 : 0)) * dt + Math.random()));
    const fx = Math.sin(f.heading), fz = -Math.cos(f.heading);
    // snijeg leti još malo naprijed, pa mu treba nagib leda tamo (inače u podnožju strmine propadne u led)
    const pad = trackAt(this.level.track, c.s + 6, this.f2).grade;
    for (let k = 0; k < n; k++) {
      const bok = Math.random() < Math.abs(rez) * 0.8;
      const sd = bok ? Math.sign(rez) : Math.random() < 0.5 ? -1 : 1;
      const van = bok ? 2 + Math.random() * 4.5 * Math.abs(rez) : 0.4 + Math.random() * 1.4;
      const uz = c.v * (0.45 + Math.random() * 0.25), ds = -0.7 + Math.random() * 0.7, du = sd * (0.4 + Math.random() * 0.15);
      this.prah.emit(
        pos.x + fx * ds + f.rightX * du, pos.y + 0.06, pos.z + fz * ds + f.rightZ * du,
        fx * uz + f.rightX * sd * van, -pad * uz + (bok ? 1.6 + Math.random() * 3 : 0.7 + Math.random() * 1.8),
        fz * uz + f.rightZ * sd * van, 0.35 + Math.random() * 0.3, 0.09 + Math.random() * (bok ? 0.24 : 0.16), 4,
      );
    }
  }

  private resize(): void {
    const w = this.root.clientWidth, h = this.root.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.cam.camera.aspect = w / h;
    this.cam.camera.updateProjectionMatrix();
    this.probudi(); // nova veličina isprazni platno
  }

  // ---------- kvalitet prikaza ----------

  private loadQuality(): number {
    try {
      const q = localStorage.getItem(QUALITY_KEY);
      return q === '0' ? 0 : q === '1' ? 1 : 2;
    } catch {
      return 2;
    }
  }

  private setQuality(q: number): void {
    this.quality = q;
    this.sun.castShadow = q >= 2;
    this.renderer.setPixelRatio(q >= 1 ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    this.resize();
    try {
      localStorage.setItem(QUALITY_KEY, String(q));
    } catch {
      // privatni prozor: kvalitet se samo ne pamti
    }
  }

  /**
   * Svake 3 s vožnje izmjeri FPS (bez prve 2 s, dok se sjenčenje tek priprema). Ako je dva puta
   * zaredom nizak, prvo isključi sjene, pa smanji oštrinu, i to zapamti za ovaj uređaj.
   */
  private watchFps(dt: number): void {
    if (this.ride.phase !== 'voznja' || this.ride.time < 2 || this.paused || document.hidden || this.quality === 0) {
      this.fpsFrames = 0;
      this.fpsTime = 0;
      return;
    }
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime < 3) return;
    const fps = this.fpsFrames / this.fpsTime;
    this.fpsFrames = 0;
    this.fpsTime = 0;
    this.fpsLow = fps < FPS_LOW ? this.fpsLow + 1 : 0;
    if (this.fpsLow >= 2) {
      this.fpsLow = 0;
      this.setQuality(this.quality - 1);
    }
  }

  // ---------- ulaz ----------

  private onDown = (e: PointerEvent): void => {
    this.tapped = true;
    this.zvuk.probudi();
    if (this.screen !== 'nivo' || (e.target as Element).closest('button, .ls-panel')) return;
    this.root.setPointerCapture(e.pointerId);
    this.root.focus({ preventScroll: true });
    this.drag = { y0: e.clientY, x: e.clientX };
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.drag) return;
    const c = this.ride;
    if (c.phase === 'start') setPull(c, (e.clientY - this.drag.y0) / (this.root.clientHeight * PULL_SCREEN));
    else steerBy(c, this.level, (e.clientX - this.drag.x) / this.root.clientWidth);
    this.drag.x = e.clientX;
  };

  private onUp = (): void => {
    this.zvuk.probudi();
    if (!this.drag) return;
    this.drag = null;
    release(this.ride, this.onEvent);
  };

  private onKey = (e: KeyboardEvent): void => {
    const down = e.type === 'keydown';
    if (e.key === 'ArrowLeft' || e.key === 'a') this.keys.l = down;
    else if (e.key === 'ArrowRight' || e.key === 'd') this.keys.r = down;
    else return;
    this.zvuk.probudi();
    if (this.screen === 'nivo') e.preventDefault();
  };
}

const UP = new THREE.Vector3(0, 1, 0);
/** Ose mape sjena (iste kao kod kamere sunca: gleda niz SUN_DIR, gore je +y). */
const SUN_X = new THREE.Vector3().crossVectors(UP, SUN_DIR).normalize();
const SUN_Y = new THREE.Vector3().crossVectors(SUN_DIR, SUN_X);
const D = new THREE.Vector3();

/** Valjak razvučen od tačke `a` do tačke `b` (uže praćke). */
function stretch(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r = 0.035): void {
  D.subVectors(b, a);
  const len = D.length();
  m.position.copy(a).addScaledVector(D, 0.5);
  m.quaternion.setFromUnitVectors(UP, D.normalize());
  m.scale.set(r * 2, len, r * 2);
}

/** Vrijeme vožnje kao 0:22,9. */
export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0').replace('.', ',');
  return `${m}:${s}`;
}
