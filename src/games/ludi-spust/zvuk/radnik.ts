import { nacrtaj, type Kljuc } from './nacrtaj';

/** Crta zvukove van glavne niti, pa crtanje ne uzme nijedan kadar igre. */
const nit = self as unknown as {
  onmessage: ((e: MessageEvent<{ kljuc: Kljuc; sr: number }>) => void) | null;
  postMessage(poruka: unknown, prenesi: Transferable[]): void;
};
nit.onmessage = ({ data: { kljuc, sr } }) => {
  const s = nacrtaj(kljuc, sr);
  nit.postMessage({ kljuc, s }, [s.l.buffer, s.d.buffer]);
};
