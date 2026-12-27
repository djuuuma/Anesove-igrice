import type { GranaId, MjestoId, PecatUspjeha } from '../ugovor';
import { STELE_PO_PECATU } from '../data/opcine';
import { doDogadjaja } from './dogadjaji';
import { crveniIspunjen, dostupnoMjesto, smijeVratitiStele } from './ekonomija';
import { usloviMjesta } from './mandat';
import { javi, noviTren, promijeni, type Partija } from './partija';
import { doTriVerzije } from './pecat';
import { novoStanje } from './stanje';
import { cijenaKoraka, slobodnihStela, ucinci } from './stele';

/** Pečat za uspjeh: u ovom prolazu uvijek, a štele donosi samo prvi put. Zeleni otključa i poznanika. */
function osvoji(p: Partija, pecat: PecatUspjeha) {
  const { st } = p;
  const { mjesto, karijera } = st;
  const imam = karijera.pecati[mjesto] ?? [];
  let nova = karijera;
  if (!imam.includes(pecat)) {
    nova = { ...nova, stele: nova.stele + STELE_PO_PECATU[pecat], pecati: { ...nova.pecati, [mjesto]: [...imam, pecat] } };
  }
  if (pecat === 'zeleni' && !nova.poznanici.includes(mjesto)) nova = { ...nova, poznanici: [...nova.poznanici, mjesto] };
  promijeni(p, { uspjeh: [...st.uspjeh, pecat], karijera: nova });
  javi(p, { tip: 'uspjeh', pecat });
}

/** Poslije svake zarade i kupovine. Igra se nastavlja i kad je cilj ispunjen. Vraća true ako ima nov pečat. */
export function provjeriCilj(p: Partija): boolean {
  const { cilj, rokPlavogMs, crveni } = usloviMjesta(p.st);
  if (p.st.zaradjeno < cilj) return false;
  const prvi = !p.st.uspjeh.includes('zeleni');
  if (prvi) {
    osvoji(p, 'zeleni');
    if (p.st.igranoMs <= rokPlavogMs) osvoji(p, 'plavi');
  }
  // „Bez printera“ se gleda samo u trenutku cilja, a ostalo se može i naknadno.
  const crveniSad = !p.st.uspjeh.includes('crveni') && (prvi || crveni.tip !== 'bezNabavke') && crveniIspunjen(p.st);
  if (crveniSad) osvoji(p, 'crveni');
  return prvi || crveniSad;
}

export function premjesti(p: Partija, mjesto: MjestoId): boolean {
  const { st } = p;
  // Ponavljanje istog mjesta ima smisla tek kad je završeno; prije toga bi samo obrisalo trud.
  if (!dostupnoMjesto(st.karijera, mjesto) || (mjesto === st.mjesto && !st.uspjeh.includes('zeleni'))) return false;
  zapocniMjesto(p, mjesto);
  return true;
}

/** Briše KM, šaltere i nabavku; ostaju štele, pečati i poznanici. */
export function zapocniMjesto(p: Partija, mjesto: MjestoId) {
  const { st, tajno } = p;
  p.st = novoStanje(tajno, mjesto, st.karijera, st);
  p.tren = noviTren();
  tajno.doDogadjaja = doDogadjaja(tajno, ucinci(st.karijera.koraci).cesce);
  tajno.doTriVerzije = doTriVerzije(tajno);
  Object.assign(tajno, { zamjenska: false, punjenjeMs: 0, taksa: 0 });
  javi(p, { tip: 'premjestaj', mjesto });
}

export function kupiStelu(p: Partija, grana: GranaId): boolean {
  const { karijera } = p.st;
  const cijena = cijenaKoraka(karijera.koraci, grana);
  if (cijena === null || cijena > slobodnihStela(karijera)) return false;
  const korak = karijera.koraci[grana] + 1;
  promijeni(p, { karijera: { ...karijera, koraci: { ...karijera.koraci, [grana]: korak } } });
  javi(p, { tip: 'stela', grana, korak });
  return true;
}

export function vratiStele(p: Partija): boolean {
  const { st } = p;
  if (!smijeVratitiStele(st)) return false;
  promijeni(p, { karijera: { ...st.karijera, koraci: { rodbina: 0, ruka: 0, kafa: 0, papirologija: 0 } } });
  return true;
}
