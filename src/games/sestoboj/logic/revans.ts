/**
 * „Revanš“ na kraju partije (migracija 0044_sestoboj_revans.sql): prvi igrač napravi novu sobu
 * i upiše je u završeni red (`revans_id`, `revans_by`); ostali je vide preko Realtime-a i uđu
 * jednim dodirom (duel_revans / grupa_revans).
 */

export interface Revans {
  /** Soba za revanš (null = još je niko nije tražio). */
  id: string | null;
  /** Ko je traži. */
  by: string | null;
}

/**
 * Revanš iz reda tabele `duels` / `grupe`. null = red nema kolonu `revans_id`, tj. baza još nema
 * migraciju 0044 → kraj partije bez dugmeta (klijent i migracija se objavljuju bilo kojim redom).
 */
export function parseRevans(x: Record<string, unknown>): Revans | null {
  if (!('revans_id' in x)) return null;
  const s = (v: unknown) => (typeof v === 'string' ? v : null);
  return { id: s(x.revans_id), by: s(x.revans_by) };
}

/**
 * Šta kraj partije nudi: 'off' = baza bez revanša (samo „Novi dvoboj“ / „Nazad“), 'invite' =
 * neko drugi traži revanš (dugme ga prihvata), 'offer' = dugme „Revanš“ (napravi ili uđi).
 */
export function revansOffer(r: Revans | null, me: string | null): 'off' | 'offer' | 'invite' {
  if (!r) return 'off';
  return r.id && r.by && r.by !== me ? 'invite' : 'offer';
}
