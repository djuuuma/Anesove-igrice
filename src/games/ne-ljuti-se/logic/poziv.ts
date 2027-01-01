/** Kod sobe i poziv linkom: `/ne-ljuti-se?kod=ABCD` otvori igru i odmah uđe u sobu. */
const DUZINA = 4;
/** Slova koja koristi baza (0057), bez onih koja liče na druge. */
const SLOVA = /^[A-HJ-NP-Z2-9]{4}$/;

export const sredi = (kod: string) => kod.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, DUZINA);
export const ispravan = (kod: string) => SLOVA.test(kod);
export const link = (pocetak: string, kod: string) => `${pocetak}/ne-ljuti-se?kod=${kod}`;
/** Kod iz adrese; neispravan se vrati kakav jeste, da igrač dobije poruku. */
export const izAdrese = (upit: string): string | null => sredi(new URLSearchParams(upit).get('kod') ?? '') || null;
export function bezKoda(adresa: string): string {
  const u = new URL(adresa);
  u.searchParams.delete('kod');
  return u.pathname + u.search + u.hash;
}
