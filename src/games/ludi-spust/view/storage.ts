import { emptyProgress, parseProgress, type Progress } from '../logic/progress';

/** Napredak se čuva posebno za svakog igrača na uređaju (gost ima svoj). */
const key = (playerId: string | null) => `igrice.ludi-spust.v1.${playerId ?? 'gost'}`;

export function loadProgress(playerId: string | null): Progress {
  try {
    const s = localStorage.getItem(key(playerId));
    return s ? parseProgress(JSON.parse(s)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(playerId: string | null, p: Progress): void {
  try {
    localStorage.setItem(key(playerId), JSON.stringify(p));
  } catch {
    // privatni način ili pun prostor: igra radi dalje, napredak se samo ne zapamti
  }
}
