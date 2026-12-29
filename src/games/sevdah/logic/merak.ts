/** Tačnost pjevanja. Računa se po vremenu, a ne po kadru, pa je isti prst jednako vrijedan na 60 i 120 Hz. */

/** Koliko piksela od sredine trake je potpuno čisto i gdje više ne vrijedi ništa. */
export const CISTO = 20;
export const PROMASAJ = 52;
/** Dužina jednog komadića pjesme za koji se pamti tačnost (s) i od koje tačnosti procvjeta vez. */
export const KORAK = 0.08;
export const PRAG_VEZA = 0.6;

export const tacnost = (odstupanje: number) => 1 - Math.max(0, Math.min(1, (Math.abs(odstupanje) - CISTO) / (PROMASAJ - CISTO)));

export class Merak {
  private readonly zbir: Float64Array;
  private readonly trajanje: Float64Array;

  constructor(traje: number) {
    const n = Math.ceil(traje / KORAK) + 1;
    this.zbir = new Float64Array(n);
    this.trajanje = new Float64Array(n);
  }

  /** `q` je tačnost 0–1 (0 i kad prst nije na ekranu), `dt` vrijeme od prošlog kadra. Rijedak kadar pokrije više komadića. */
  dodaj(t: number, q: number, dt: number) {
    for (let a = Math.max(0, t - dt); a < t - 1e-9;) {
      const i = Math.floor(a / KORAK + 1e-9), b = Math.min(t, (i + 1) * KORAK);
      if (i >= this.zbir.length) return;
      this.zbir[i]! += q * (b - a);
      this.trajanje[i]! += b - a;
      a = b;
    }
  }

  /** Od trenutka `t` se pjeva ponovo: ono poslije njega se briše. */
  vrati(t: number) {
    const i = Math.max(0, Math.floor(t / KORAK));
    this.zbir.fill(0, i);
    this.trajanje.fill(0, i);
  }

  /** Merak u desetinkama postotka, 0–1000. */
  promila(): number {
    let z = 0, d = 0;
    for (let i = 0; i < this.zbir.length; i++) { z += this.zbir[i]!; d += this.trajanje[i]!; }
    return d ? Math.round((z / d) * 1000) : 0;
  }

  procvjetalo(t: number): boolean {
    const i = Math.max(0, Math.min(this.zbir.length - 1, Math.floor(t / KORAK)));
    return this.trajanje[i]! > 0 && this.zbir[i]! / this.trajanje[i]! >= PRAG_VEZA;
  }

  /** Vez za čuvanje: po bit za svaki komadić, u heksadecimalnim znakovima. */
  uVez(): string {
    let s = '';
    for (let i = 0; i < this.zbir.length; i += 4) {
      let c = 0;
      for (let k = 0; k < 4; k++) if (this.procvjetalo((i + k + 0.5) * KORAK) && i + k < this.zbir.length) c |= 1 << k;
      s += c.toString(16);
    }
    return s;
  }
}

/** Čitač sačuvanog veza. Bez zapisa (pjesma otpjevana na drugom uređaju) procvjeta dio pjesme koji odgovara meraku. */
export function citajVez(vez: string | undefined, merak: number): (t: number) => boolean {
  if (vez) return (t) => ((parseInt(vez[Math.floor(t / KORAK / 4)] ?? '0', 16) >> (Math.floor(t / KORAK) % 4)) & 1) === 1;
  return (t) => merak > 0 && (Math.imul(Math.floor(t / 0.9) + 1, 0x9e3779b1) >>> 0) / 4294967296 < merak / 1000;
}

export function presuda(promila: number): string {
  if (promila >= 900) return 'Cijela mahala otvorila prozore.';
  if (promila >= 750) return 'Kafana traži još jednu.';
  if (promila >= 500) return 'Može za svadbu, poslije ponoći.';
  return 'Komšije zatvaraju prozore.';
}

/** „94 %“; 100 % piše samo kad je stvarno sve čisto. */
export const uPostotku = (promila: number) => `${promila >= 1000 ? 100 : Math.min(99, Math.round(promila / 10))} %`;
