import { nacrtaj } from './sinteza';

/** Crta zvukove van glavne niti i vraća gotove brojeve. */
const niti = self as unknown as {
  onmessage: ((e: MessageEvent<{ kljuc: string; sr: number }>) => void) | null;
  postMessage(poruka: unknown, prenesi: Transferable[]): void;
};
niti.onmessage = ({ data: { kljuc, sr } }) => {
  const b = nacrtaj(kljuc, sr);
  niti.postMessage({ kljuc, b }, [b.buffer]);
};
