/** Najbolji merak po pjesmi. Uređaj uz njega pamti i vez, a na nalog ide samo merak. */
export interface Otpjevana {
  /** Desetinke postotka, 1–1000. */
  merak: number;
  /** Šta je procvjetalo (`Merak.uVez`); nema ga ako je pjesma otpjevana na drugom uređaju. */
  vez?: string;
}
export type Napredak = Readonly<Record<string, Otpjevana>>;

export const PRAZAN: Napredak = {};

const dobarMerak = (m: unknown): m is number => Number.isInteger(m) && (m as number) >= 1 && (m as number) <= 1000;
const dobarId = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id);

/** Upiši novi rezultat; lošiji od dosadašnjeg ne mijenja ništa (vraća isti objekat). */
export function upisi(n: Napredak, id: string, merak: number, vez?: string): Napredak {
  const stari = n[id];
  if (!dobarMerak(merak) || (stari && (stari.merak > merak || (stari.merak === merak && (stari.vez || !vez))))) return n;
  return { ...n, [id]: vez ? { merak, vez } : { merak } };
}

export function spoji(a: Napredak, b: Napredak): Napredak {
  let n = a;
  for (const [id, o] of Object.entries(b)) n = upisi(n, id, o.merak, o.vez);
  return n;
}

export const isti = (a: Napredak, b: Napredak) => {
  const x = Object.keys(a);
  return x.length === Object.keys(b).length && x.every((id) => a[id]!.merak === b[id]?.merak);
};

/** Rekord igre: zbir meraka pjesama koje postoje u ovoj verziji. */
export const ukupno = (n: Napredak, pjesme: readonly { id: string }[]) => pjesme.reduce((z, p) => z + (n[p.id]?.merak ?? 0), 0);

export const napisi = (n: Napredak) => JSON.stringify({ v: 1, pjesme: n });
export function procitaj(tekst: string | null): Napredak {
  try {
    const o = JSON.parse(tekst ?? 'null') as { v?: unknown; pjesme?: Record<string, { merak?: unknown; vez?: unknown }> } | null;
    if (o?.v !== 1 || !o.pjesme) return PRAZAN;
    let n = PRAZAN;
    for (const [id, p] of Object.entries(o.pjesme)) {
      if (dobarId(id) && dobarMerak(p?.merak)) n = upisi(n, id, p.merak, typeof p.vez === 'string' && /^[0-9a-f]{1,600}$/.test(p.vez) ? p.vez : undefined);
    }
    return n;
  } catch { return PRAZAN; }
}

/** Oblik za RPC `sevdah_sync`. */
export const uRedove = (n: Napredak) => Object.entries(n).map(([pjesma, { merak }]) => ({ pjesma, merak }));
export function izOdgovora(d: unknown): Napredak {
  let n = PRAZAN;
  if (Array.isArray(d)) for (const r of d as { pjesma?: unknown; merak?: unknown }[]) if (dobarId(r?.pjesma) && dobarMerak(r.merak)) n = upisi(n, r.pjesma, r.merak);
  return n;
}
