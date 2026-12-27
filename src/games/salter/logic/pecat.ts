import type { Jezik } from '../ugovor';
import { TAKSA_S } from './celnik';
import { tempo } from './ekonomija';
import { dodirNaPecat } from './dogadjaji';
import { dodajKm, izmedju, javi, noviPapir, promijeni, type Partija } from './partija';
import { umnozakPravila, zaPravila } from './pravila';
import { novaStranka, upisiStranku } from './stanje';
import { ucinci } from './stele';

/** Najviše pečata u sekundi, ma koliko prstiju tapkalo. */
export const NAJVISE_U_SEKUNDI = 10;
/** Dva dodira smiju pasti u isti korak od 100 ms. */
const ZALIHA = 2;
export const PUNJENJE_TINTE_MS = 20_000;
/** 25 pečata do punog zamaha; poslije pauze duže od 1 s brzo splasne. */
const ZAMAH_PO_PECATU = 0.04;
const PAUZA_ZAMAHA_MS = 1_000;
const PAD_ZAMAHA_MS = 1_500;
/** Stranka je mirna 45 s, pa izgubi živce. */
const STRPLJENJE_MS = 45_000;
export const PECATA_PO_STRANCI = 6;

const JEZICI: readonly Jezik[] = ['bs', 'hr', 'sr'];
/** Koliko „tri verzije“ čekaju sljedeći pečat prije nego što propadnu. */
const VERZIJE_CEKAJU_MS = 5_000;
export const doTriVerzije = (t: { sjeme: number }) => izmedju(t, 40_000, 70_000);

/** Jedan pečat. Vraća false kad je prebrzo; tada nema ni signala, da brzo tapkanje ne zvuči kao greška. */
export function udari(p: Partija, dodir = false): boolean {
  if (p.tren.zetoni < 1) return false;
  p.tren.zetoni--;
  p.tren.odPecata = 0;
  let puta = 1;
  zaPravila(p.st, (x) => { puta *= x.prijePecata?.(p, dodir) ?? 1; });
  const { st, tajno } = p;
  const papir = st.papir;
  const verzije = st.triVerzije;
  const pecata = st.pecata + 1;

  // Veliki predmet ima prednost: dok mu se skupljaju pečati, na stolu nema drugih priča.
  const pocinju = !verzije && tajno.doTriVerzije <= 0 && st.uputa >= 5 && !papir.predmet;
  if (pocinju) tajno.doTriVerzije = doTriVerzije(tajno);
  const ostaje = pocinju ? 3 : Math.max(0, verzije - 1);
  const novi = verzije > 1 ? { ...papir, broj: papir.broj + 1 } : noviPapir(tajno, papir.broj + 1);
  const nova = pecata % PECATA_PO_STRANCI === 0 ? novaStranka(tajno, st.stranka, st.karijera) : null;
  const karijera = { ...st.karijera, pecata: st.karijera.pecata + 1 };
  let vrijednost = tempo(st).pecat * puta;
  if (nova && tajno.taksa > 0) {
    tajno.taksa--;
    vrijednost += TAKSA_S * tempo(st).redovno;
  }

  dodajKm(p, vrijednost);
  promijeni(p, {
    pecata, triVerzije: ostaje, papir: { ...novi, jezik: ostaje ? JEZICI[3 - ostaje] : null },
    zamah: Math.min(1, st.zamah + ZAMAH_PO_PECATU), tintaPecata: Math.max(0, st.tintaPecata - 1), hrpa: Math.max(0, st.hrpa - 1),
    stranka: nova ?? st.stranka, karijera: nova ? upisiStranku(karijera, nova) : karijera,
  });
  javi(p, { tip: 'pecat', vrijednost, tinta: st.tintaPecata > 0, izHrpe: st.hrpa > 0, triVerzije: verzije > 0, papir });
  if (verzije === 1) javi(p, { tip: 'triVerzije', faza: 'uspjeh' });
  if (pocinju) javi(p, { tip: 'triVerzije', faza: 'pocetak' });
  if (nova) javi(p, { tip: 'stranka', stranka: nova });
  dodirNaPecat(p);
  zaPravila(p.st, (x) => x.naPecat?.(p, papir));
  return true;
}

export function uzmiTintu(p: Partija): boolean {
  if (p.st.tinta < 1) return false;
  const pecata = ucinci(p.st.karijera.koraci).tintaPecata;
  promijeni(p, { tinta: 0, tintaPecata: pecata });
  javi(p, { tip: 'tintaUzeta', pecata });
  return true;
}

export function korakPecata(p: Partija, ms: number) {
  const { tren, tajno, st } = p;
  tren.zetoni = Math.min(ZALIHA, tren.zetoni + (ms * NAJVISE_U_SEKUNDI) / 1000);
  tren.odPecata += ms;
  if (tajno.doTriVerzije > 0) tajno.doTriVerzije -= ms;

  // Bez zaokruženja bi 200 koraka po 0,005 stalo na 0,9999….
  const tinta = Math.min(1, Math.round((st.tinta + (ms * umnozakPravila(st, (x) => x.tinta?.(st))) / PUNJENJE_TINTE_MS) * 1e6) / 1e6);
  promijeni(p, {
    tinta,
    zamah: tren.odPecata > PAUZA_ZAMAHA_MS ? Math.max(0, st.zamah - ms / PAD_ZAMAHA_MS) : st.zamah,
    stranka: st.stranka.strpljenje > 0 ? { ...st.stranka, strpljenje: Math.max(0, st.stranka.strpljenje - ms / STRPLJENJE_MS) } : st.stranka,
  });
  if (tinta === 1 && st.tinta < 1) javi(p, { tip: 'tintaPuna' });

  if (st.triVerzije > 0 && tren.odPecata > VERZIJE_CEKAJU_MS) {
    // Nov broj, da prikaz zna da su na stolu opet obični papiri.
    promijeni(p, { triVerzije: 0, papir: noviPapir(tajno, st.papir.broj + 1) });
    javi(p, { tip: 'triVerzije', faza: 'propalo' });
  }

  korakDrzanja(p, ms, udari);
}

/** Dok se prst drži, udara samo: 5 (8) puta u sekundi. */
export function korakDrzanja(p: Partija, ms: number, udarac: (p: Partija) => void) {
  const { tren } = p;
  if (!tren.drzi) return;
  tren.doDrzanja -= ms;
  while (tren.doDrzanja <= 0) {
    tren.doDrzanja += 1000 / ucinci(p.st.karijera.koraci).drzanje;
    udarac(p);
  }
}

export function drzi(p: Partija, ukljuceno: boolean) {
  p.tren.drzi = ukljuceno;
  // Prvi pečat pada već u sljedećem koraku, a dalje ravnomjerno.
  p.tren.doDrzanja = 100;
}
