import type { Akcija, Izracun, Jezgro, Signal, Stanje, UlazJezgra } from '../ugovor';
import { pritisniDugme } from './celnik';
import { doDogadjaja, dodirniDogadjaj } from './dogadjaji';
import { cijenaNabavke, cijenaStolice, cijenaZaposlenih, dostupan, izracunaj, kljuc, tempo } from './ekonomija';
import { kupiStelu, premjesti, provjeriCilj, vratiStele } from './karijera';
import { korak } from './korak';
import { ocistiZapis, type Zapis } from './ocisti';
import { obracunajOdsutnost } from './odsutnost';
import { javi, noviTren, promijeni, type Partija, type Tajno } from './partija';
import { doTriVerzije, drzi, udari, uzmiTintu } from './pecat';
import { PRAVILA } from './pravila';
import { novoStanje, praznaKarijera } from './stanje';
import { akcijaVrha, pecatVrha } from './vrh';
import { zaposliKupljene } from './zaposleni';
import { procitajZapis, upisiZapis, VERZIJA_ZAPISA } from './zapis';

const KORAK_MS = 100;
/** Poslije ovih akcija se odmah čuva; ostalo stigne redovnim čuvanjem. */
const CUVAJ_POSLIJE: ReadonlySet<Akcija['tip']> = new Set(['zaposli', 'kupi', 'sef', 'stolica', 'uputa', 'stela', 'vratiStele', 'premjestaj', 'pravilo', 'odozgo', 'vrh', 'napusti', 'dalje', 'koalicija'] as const);

function nova(sjeme: number): Partija {
  const tajno: Tajno = { sjeme, pocela: false, doDogadjaja: 0, doTriVerzije: 0, brojDogadjaja: 0, nedavni: [], zamjenska: false, punjenjeMs: 0, brojPredmeta: 0, taksa: 0, pregovori: 0 };
  tajno.doDogadjaja = doDogadjaja(tajno, 1);
  tajno.doTriVerzije = doTriVerzije(tajno);
  return { st: novoStanje(tajno, 'vares', praznaKarijera()), tajno, tren: noviTren(), signali: [] };
}

function zaposli(p: Partija, a: Extract<Akcija, { tip: 'zaposli' }>): boolean {
  const { st } = p;
  if (!dostupan(st, a.salter)) return false;
  // Ista ponuda koju igrač vidi, da cijena na dugmetu nikad ne slaže.
  const { broj } = izracunaj(st).salteri[a.salter][a.koliko];
  const cijena = cijenaZaposlenih(st, a.salter, broj);
  if (st.km < cijena) return false;
  promijeni(p, { km: st.km - cijena });
  zaposliKupljene(p, a.salter, broj);
  return true;
}

function primijeni(p: Partija, a: Akcija): boolean {
  const { st } = p;
  // Dok traje vrh mandata, mjesto ispod miruje.
  if (st.vrh) {
    if (a.tip === 'pecat') return pecatVrha(p);
    if (a.tip === 'drzi') {
      drzi(p, a.ukljuceno);
      return true;
    }
    return a.tip === 'vrh' || a.tip === 'napusti' || a.tip === 'dalje' || a.tip === 'clan' || a.tip === 'koalicija' ? akcijaVrha(p, a) : false;
  }
  switch (a.tip) {
    case 'drzi':
      drzi(p, a.ukljuceno);
      return true;
    case 'tinta':
      return uzmiTintu(p);
    case 'zaposli':
      return zaposli(p, a);
    case 'kupi': {
      const cijena = cijenaNabavke(st, a.id);
      if (st.nabavka.includes(a.id) || st.km < cijena) return false;
      promijeni(p, { km: st.km - cijena, nabavka: [...st.nabavka, a.id] });
      javi(p, { tip: 'kupljeno', id: a.id });
      return true;
    }
    case 'sef': {
      const s = st.salteri[a.salter];
      if (!s.zaposleni || (a.narod === 'ostali' && !st.stolicaZaOstale)) return false;
      promijeni(p, { salteri: { ...st.salteri, [a.salter]: { ...s, sef: a.narod } } });
      if (kljuc(p.st) !== kljuc(st)) javi(p, { tip: 'kljuc', ispunjen: kljuc(p.st) });
      return true;
    }
    case 'stolica': {
      const cijena = cijenaStolice(st);
      if (st.stolicaZaOstale || st.km < cijena) return false;
      promijeni(p, { km: st.km - cijena, stolicaZaOstale: true });
      javi(p, { tip: 'stolica' });
      return true;
    }
    case 'dogadjaj':
      return dodirniDogadjaj(p, a.izbor);
    case 'celnik':
      return pritisniDugme(p);
    case 'uputa':
      if (st.uputa >= 5) return false;
      promijeni(p, { uputa: st.uputa + 1 });
      return true;
    case 'stela':
      return kupiStelu(p, a.grana);
    case 'vratiStele':
      return vratiStele(p);
    case 'premjestaj':
      return premjesti(p, a.mjesto);
    case 'pravilo':
      return (st.pravilo[a.mjesto] && PRAVILA[a.mjesto].akcija?.(p, a.izbor, tempo(st).redovno)) ?? false;
    case 'odozgo':
      if (!st.odozgo || st.nabavka.includes(a.id)) return false;
      promijeni(p, { odozgo: false, nabavka: [...st.nabavka, a.id] });
      javi(p, { tip: 'kupljeno', id: a.id });
      return true;
    case 'vrh':
    case 'napusti':
    case 'dalje':
    case 'clan':
    case 'koalicija':
      return akcijaVrha(p, a);
    case 'pecat':
      return udari(p, true);
  }
}

/** Pravila i brojke igre iza ugovora: vrijeme dijeli na korake, čuva zapis i šalje signale. */
export function napraviJezgro(ulaz: UlazJezgra): Jezgro {
  const slusaoci = new Set<(s: Signal) => void>();
  let pauzaOd: number | null = null;
  let ugaseno = false;
  let iz: { st: Stanje; v: Izracun } | null = null;

  const stari = ocistiZapis(procitajZapis(ulaz.igrac));
  const p: Partija = stari ? { st: stari.stanje, tajno: stari.tajno, tren: noviTren(), signali: [] } : nova(ulaz.sada() | 0);

  let salje = false;
  /** Signali idu tek kad je korak ili akcija gotova. Slušalac smije odmah pozvati novu akciju. */
  const posalji = () => {
    if (salje) return;
    if (!slusaoci.size) {
      // Prije prvog slušaoca čekaju (npr. `povratak`), ali ne beskonačno.
      if (p.signali.length > 50) p.signali.splice(0, p.signali.length - 50);
      return;
    }
    salje = true;
    try {
      for (let s = p.signali.shift(); s; s = p.signali.shift()) for (const f of [...slusaoci]) f(s);
    } finally {
      salje = false;
    }
  };

  const sacuvaj = () => {
    if (ugaseno || !p.tajno.pocela) return false;
    const { pocela: _, ...tajno } = p.tajno;
    const zapis: Zapis = { v: VERZIJA_ZAPISA, pocela: true, vrijeme: pauzaOd ?? ulaz.sada(), stanje: p.st, tajno };
    upisiZapis(ulaz.igrac, zapis);
    return true;
  };

  const obracunaj = (od: number) => {
    obracunajOdsutnost(p, ulaz.sada() - od);
    provjeriCilj(p);
    sacuvaj();
  };
  if (stari?.vrijeme) obracunaj(stari.vrijeme);

  return {
    get stanje() { return p.st; },
    get izracun() {
      if (iz?.st !== p.st) iz = { st: p.st, v: izracunaj(p.st) };
      return iz.v;
    },
    korak(dtMs) {
      if (!(dtMs > 0)) return;
      p.tren.ostatakMs += dtMs;
      let uspjeh = false;
      while (p.tren.ostatakMs >= KORAK_MS) {
        p.tren.ostatakMs -= KORAK_MS;
        uspjeh = korak(p, KORAK_MS) || uspjeh;
        posalji();
      }
      posalji();
      if (uspjeh) sacuvaj();
    },
    izvrsi(a) {
      const { saglasnost } = p.st.karijera;
      const uspjelo = primijeni(p, a);
      if (uspjelo) {
        if (a.tip !== 'drzi' || a.ukljuceno) p.tajno.pocela = true;
        if (provjeriCilj(p) || CUVAJ_POSLIJE.has(a.tip) || p.st.karijera.saglasnost !== saglasnost) sacuvaj();
      } else if (a.tip !== 'pecat') javi(p, { tip: 'odbijeno', akcija: a.tip });
      posalji();
      return uspjelo;
    },
    slusaj(f) {
      slusaoci.add(f);
      return () => slusaoci.delete(f);
    },
    pauza() {
      if (pauzaOd !== null) return;
      drzi(p, false);
      pauzaOd = ulaz.sada();
      sacuvaj();
    },
    nastavi() {
      if (pauzaOd === null) return;
      const od = pauzaOd;
      pauzaOd = null;
      obracunaj(od);
      posalji();
    },
    sacuvaj,
    unisti() {
      ugaseno = true;
      slusaoci.clear();
    },
  };
}
