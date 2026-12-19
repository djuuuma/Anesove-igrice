/**
 * Block Escape u launcheru: mapa ↔ nivo, napredak na uređaju i na nalogu, rezultat za rang-listu.
 */
import { supabase } from '../../../lib/supabase';
import type { GameContext } from '../../types';
import { LEVELS, LEVELS_PER_WORLD } from '../levels/index';
import { levelHash, parseLevel } from '../logic/level';
import { firstUnsolved, isPlayable, mergeProgress, parseProgress, record, serializeProgress, totalPoints, type Progress } from '../logic/progress';
import { runLevelId } from '../logic/run';
import { syncProgress } from '../net/progress';
import { PATTERNS } from './art';
import { playIntro } from './intro';
import { GameView, type LevelEntry, type SolvedInfo } from './GameView';
import { MapView } from './MapView';
import { BeSound } from './sounds';
import { WORLD_DESIGNS } from './themes';

/** Kratko objašnjenje na uvodnim nivoima (prije prvog poteza). */
const HINTS: Record<string, string> = {
  'k1-01': 'Povuci blok kroz vrata njegove boje i znaka.',
  'k2-01': 'Blok sa strelicama ide samo po svojoj šini.',
  'k3-01': 'Broj na zidu kaže koliko blokova još mora izaći.',
  'k3-08': 'Kapija sa zvonom se otvara kad izađe blok sa zvonom.',
  'k4-01': 'Ova vrata mijenjaju boju poslije svakog izlaska. Mali znak je sljedeća boja.',
  'k5-01': 'Blok pušten na mrlju dobija njenu boju.',
};

function readItem(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeItem(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* privatni prozor ili puna memorija: tada se samo ne pamti */ }
}

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';

export class BlockEscapeApp {
  private root: HTMLDivElement;
  private entries: LevelEntry[];
  private ids: string[];
  private progress: Progress;
  private map: MapView;
  private game: GameView | null = null;
  private sound: BeSound;
  private progressKey: string;
  private runKey: string;
  /** Prvi neriješen nivo kad je otvoren nivo (za let balona po povratku). */
  private firstAtOpen = 0;
  private openIndex = -1;
  private syncing = false;
  private syncAgain = false;
  private reported = false;
  private destroyed = false;
  private pageWorld = 0;
  private themeWatch: MutationObserver;
  private stopIntro: () => void = () => {};

  constructor(container: HTMLElement, private readonly ctx: GameContext) {
    const who = ctx.playerId ?? 'gost';
    this.progressKey = `block-escape.progress.${who}`;
    this.runKey = `block-escape.run.${who}`;
    this.entries = LEVELS.map((raw, index) => ({ raw, level: parseLevel(raw), hash: levelHash(raw), index, world: Math.floor(index / LEVELS_PER_WORLD) }));
    this.ids = this.entries.map((e) => e.raw.id);
    this.progress = parseProgress(readItem(this.progressKey));
    this.sound = new BeSound(ctx.soundOn);
    this.root = document.createElement('div');
    this.root.className = 'be';
    this.root.innerHTML = PATTERNS;
    container.append(this.root);
    this.map = new MapView(this.root, {
      levels: this.entries, designs: WORLD_DESIGNS, reduced,
      onWorld: (w) => { this.pageWorld = w; this.paint(); },
      onPlay: (i) => this.askOpen(i),
    });
    this.map.show(this.progress, { resumeId: runLevelId(readItem(this.runKey)) });
    this.themeWatch = new MutationObserver(() => this.paint());
    this.themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('online', this.onOnline);
    this.paint();
    if (!reduced()) this.stopIntro = playIntro(this.root, this.sound);
    void this.sync();
  }

  destroy() {
    this.destroyed = true;
    this.stopIntro();
    this.game?.destroy();
    this.map.destroy();
    this.sound.destroy();
    this.themeWatch.disconnect();
    window.removeEventListener('online', this.onOnline);
    this.root.remove();
  }

  /** Boje stranice prate svijet koji se vidi (mapa) ili svijet nivoa. */
  private paint() {
    const w = WORLD_DESIGNS[this.pageWorld], [pg, ink, card, line] = isDark() ? w.page.dark : w.page.light;
    for (const [k, v] of Object.entries({ pg, ink, card, line, main: w.main })) this.root.style.setProperty(`--be-${k}`, v);
  }

  private saveProgress() { writeItem(this.progressKey, serializeProgress(this.progress)); }

  // ---------- napredak na nalogu ----------
  private onOnline = () => { void this.sync(); };

  private async sync() {
    if (!this.ctx.playerId || !supabase || this.destroyed) return;
    if (this.syncing) { this.syncAgain = true; return; }
    this.syncing = true;
    try {
      const server = await syncProgress(supabase, this.progress);
      if (this.destroyed) return;
      // spoji s trenutnim stanjem: tokom zahtjeva je možda riješen još jedan nivo
      this.progress = mergeProgress(this.progress, server);
      this.saveProgress();
      if (!this.game) this.map.show(this.progress, { resumeId: runLevelId(readItem(this.runKey)) });
      // jednom po otvaranju: ako je spojeni zbir veći od rekorda, upiši ga (npr. dva uređaja)
      const total = totalPoints(this.progress, this.ids);
      if (!this.reported && total > (this.ctx.bestScore ?? 0)) this.ctx.onGameOver({ score: total, durationMs: 0 });
      this.reported = true;
      // napredak je sad na nalogu: launcher provjeri značke (nivoi, zvjezdice)
      this.ctx.onProgressSaved();
    } catch (e) {
      console.warn('Block Escape: napredak nije usklađen s nalogom', e);
    } finally {
      this.syncing = false;
      if (this.syncAgain && !this.destroyed) { this.syncAgain = false; void this.sync(); }
    }
  }

  // ---------- nivo ----------
  private askOpen(index: number) {
    const runId = runLevelId(readItem(this.runKey));
    if (runId && runId !== this.ids[index]) {
      const other = this.ids.indexOf(runId) + 1;
      this.dialog(`<h3 id="be-q-t">Novi nivo?</h3><p>Započeti nivo ${other} se tada briše.</p><div class="be-two"><button class="be-sec" data-q="no">Odustani</button><button class="be-main" data-q="yes">Igraj nivo ${index + 1}</button></div>`, (yes) => {
        if (!yes) return;
        writeItem(this.runKey, null);
        this.open(index);
      });
      return;
    }
    this.open(index);
  }

  private dialog(html: string, done: (yes: boolean) => void) {
    const layer = document.createElement('div');
    layer.className = 'be-layer';
    layer.innerHTML = `<div class="be-card" role="dialog" aria-modal="true" aria-labelledby="be-q-t">${html}</div>`;
    this.root.append(layer);
    layer.querySelector<HTMLElement>('[data-q="no"]')?.focus();
    layer.addEventListener('click', (e) => {
      const q = (e.target as HTMLElement).closest<HTMLElement>('[data-q]')?.dataset.q;
      if (!q) return;
      layer.remove();
      done(q === 'yes');
    });
  }

  private open(index: number) {
    if (!isPlayable(this.progress, this.ids, index)) return;
    this.sound.unlock();
    const from = this.map.stopCenter(index), box = this.root.getBoundingClientRect();
    this.game?.destroy();
    this.firstAtOpen = firstUnsolved(this.progress, this.ids);
    this.openIndex = index;
    const entry = this.entries[index];
    this.pageWorld = entry.world;
    this.paint();
    const vibrate = (ms: number) => { if (this.ctx.vibrationOn) try { navigator.vibrate?.(ms); } catch { /* nije podržano */ } };
    this.game = new GameView(this.root, {
      entry, design: WORLD_DESIGNS[entry.world], savedRun: readItem(this.runKey), hint: HINTS[entry.raw.id] ?? null,
      lastIndex: this.entries.length - 1, sound: this.sound, vibrate, reduced,
      nextWorld: () => { const n = this.entries[index + 1]; return n && n.world !== entry.world ? WORLD_DESIGNS[n.world] : null; },
      hasNext: () => index + 1 < this.entries.length && isPlayable(this.progress, this.ids, index + 1),
      onSaveRun: (text) => writeItem(this.runKey, text),
      onSolved: (result, activeMs) => this.solved(entry, result.points, result.stars, activeMs),
      onMap: () => this.close(),
      onNext: () => this.open(index + 1),
    });
    this.map.el.hidden = true;
    if (from && !reduced()) {
      const at = `${from[0] - box.left}px ${from[1] - box.top}px`;
      this.game.el.animate([{ clipPath: `circle(22px at ${at})` }, { clipPath: `circle(150% at ${at})` }], { duration: 650, easing: 'cubic-bezier(.6,0,.2,1)' });
    }
    this.game.el.querySelector<HTMLElement>('[data-act="map"]')?.focus();
  }

  private solved(entry: LevelEntry, points: number, stars: 1 | 2 | 3, activeMs: number): SolvedInfo {
    const firstTime = !this.progress.levels[entry.raw.id];
    const { progress, improved } = record(this.progress, entry.raw.id, { points, stars });
    this.progress = progress;
    this.saveProgress();
    writeItem(this.runKey, null);
    const total = totalPoints(this.progress, this.ids);
    // svaki riješen nivo je jedna „partija“; rang-lista čuva najveći zbir
    this.ctx.onGameOver({ score: total, durationMs: activeMs });
    void this.sync();
    return { total, improved, firstTime, best: this.progress.levels[entry.raw.id] };
  }

  private close() {
    const index = this.openIndex;
    this.game?.destroy();
    this.game = null;
    this.map.el.hidden = false;
    const first = firstUnsolved(this.progress, this.ids);
    this.map.show(this.progress, { from: this.firstAtOpen < first ? this.firstAtOpen : undefined, resumeId: runLevelId(readItem(this.runKey)), select: first > this.firstAtOpen ? undefined : index >= 0 ? index : undefined });
    this.root.querySelector<HTMLElement>('.be-play')?.focus();
  }
}
