/** Instalacija na početni ekran i ručna provjera ažuriranja (PWA). */

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/**
 * Preglednik šalje `beforeinstallprompt` samo jednom, odmah pri učitavanju,
 * pa ga hvatamo na startu (main.tsx) i čuvamo za dugme u postavkama.
 */
export function initInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function canPromptInstall(): boolean {
  return deferred !== null;
}

/** Aplikacija je već otvorena kao instalirana (s početnog ekrana). */
export function isInstalled(): boolean {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

/** Pokaži sistemski prozor za instalaciju. Vraća true ako je korisnik prihvatio. */
export async function promptInstall(): Promise<boolean> {
  const ev = deferred;
  if (!ev) return false;
  deferred = null;
  notify();
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  return outcome === 'accepted';
}

export type UpdateCheck = 'updating' | 'latest' | 'unsupported' | 'offline';

/**
 * Pitaj server ima li nova verzija. Ako ima, service worker je preuzme i
 * (registerType: autoUpdate) sam osvježi stranicu.
 */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return 'unsupported';
  try {
    await reg.update();
  } catch {
    return 'offline';
  }
  return reg.installing || reg.waiting ? 'updating' : 'latest';
}
