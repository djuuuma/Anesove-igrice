/** 24 klikera iz kese. Razlikuju se samo izgledom; broj vrste je njeno mjesto u nizu i ne mijenja se nakon objave. */

/** Kako izgleda unutra (view/staklo.ts). */
export const OKO = 0, VRTLOG = 1, PORCULAN = 2, CELIK = 3, MJEHURI = 4, PRASINA = 5, VRPCA = 6;

export type Uslov = { pobjede: number } | { zvjezdice: number } | null;

export interface Vrsta {
  ime: string;
  tip: number;
  /** Boja stakla ili podloge i boja šare, 0–1. */
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  /** null = u kesi od početka. */
  uslov: Uslov;
}

const boja = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
const v = (ime: string, tip: number, a: string, b: string, uslov: Uslov = null): Vrsta => ({ ime, tip, a: boja(a), b: boja(b), uslov });

export const VRSTE: readonly Vrsta[] = [
  v('Mačije oko', OKO, '#ffb01f', '#ff4a26'),
  v('Zeleno oko', OKO, '#28c76a', '#f4e04a'),
  v('Plavo oko', OKO, '#2f9bff', '#f6f8ff'),
  v('Porculanac', PORCULAN, '#f3ede0', '#c9302c'),
  v('Vrtlog', VRTLOG, '#ff3d6b', '#ffe9c9', { pobjede: 1 }),
  v('Mjehuraš', MJEHURI, '#7fd6ff', '#ffffff', { zvjezdice: 6 }),
  v('Morski vrtlog', VRTLOG, '#18b7c4', '#ffffff', { pobjede: 3 }),
  v('Ćilibar', MJEHURI, '#ff9a1f', '#fff0c0', { zvjezdice: 15 }),
  v('Kobaltni', PORCULAN, '#f3f1ea', '#2450c8', { pobjede: 6 }),
  v('Mašna', VRPCA, '#ff4b3a', '#ffd23e', { zvjezdice: 27 }),
  v('Ljubičasto oko', OKO, '#8f5bff', '#ff9ade', { pobjede: 10 }),
  v('Zvjezdana prašina', PRASINA, '#2a3fa0', '#ffeeb0', { zvjezdice: 40 }),
  v('Čelikar', CELIK, '#cfd6dd', '#ffffff', { pobjede: 15 }),
  v('Smaragd', MJEHURI, '#1fbf7a', '#e6fff2', { zvjezdice: 55 }),
  v('Šećerlema', VRTLOG, '#ff4040', '#ffffff', { pobjede: 22 }),
  v('Una', VRPCA, '#12b39c', '#d8fff4', { zvjezdice: 70 }),
  v('Žar', VRTLOG, '#ff7a12', '#5a1408', { pobjede: 30 }),
  v('Zlatna prašina', PRASINA, '#7a4408', '#ffd76a', { zvjezdice: 85 }),
  v('Tintara', PORCULAN, '#f3f1ea', '#1d1d28', { pobjede: 40 }),
  v('Ružina latica', OKO, '#ff6fa0', '#fff0f5', { zvjezdice: 100 }),
  v('Bakreni', CELIK, '#e39a63', '#ffe2c8', { pobjede: 55 }),
  v('Polarno svjetlo', VRPCA, '#38f0a0', '#8a5bff', { zvjezdice: 110 }),
  v('Vatrena prašina', PRASINA, '#6a1016', '#ff9a4a', { pobjede: 75 }),
  v('Kristal', MJEHURI, '#f4fbff', '#ffffff', { zvjezdice: 120 }),
];

/** Crni kliker iz izazova; nije u kesi. */
export const CRNI: Vrsta = v('Crni', PORCULAN, '#14151a', '#24262e');

export const otkljucana = (x: Vrsta, pobjede: number, zvjezdice: number): boolean =>
  !x.uslov || ('pobjede' in x.uslov ? pobjede >= x.uslov.pobjede : zvjezdice >= x.uslov.zvjezdice);

/** Brojevi vrsta koje su u kesi. */
export const uKesi = (pobjede: number, zvjezdice: number): number[] =>
  VRSTE.flatMap((x, i) => (otkljucana(x, pobjede, zvjezdice) ? [i] : []));
