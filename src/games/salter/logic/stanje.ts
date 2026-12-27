import { SALTERI, STRANKE, type Karijera, type MjestoId, type SalterId, type Stanje, type StanjeSaltera, type StanjeStranke } from '../ugovor';
import { cijeli, noviPapir } from './partija';
import { pocetnaPravila } from './pravila';
import { ucinci } from './stele';

type Sjeme = { sjeme: number };

/** Nova stranka je uvijek neko drugi nego prošla. `put` je broj njenih dolazaka kroz cijelu karijeru. */
export function novaStranka(t: Sjeme, prosla: StanjeStranke | null, karijera: Karijera): StanjeStranke {
  const druge = STRANKE.filter((x) => x !== prosla?.id);
  const id = druge[cijeli(t, druge.length)];
  return { id, broj: (prosla?.broj ?? 0) + 1, sjeme: cijeli(t, 1e6), put: (karijera.stranke[id] ?? 0) + 1, strpljenje: 1 };
}
/** Upiše dolazak u album. */
export const upisiStranku = (k: Karijera, s: StanjeStranke): Karijera => ({ ...k, stranke: { ...k.stranke, [s.id]: s.put } });

export const praznaKarijera = (): Karijera => ({
  pecati: {}, prosli: [], saglasnost: false, koalicija: [], kraj: false, stele: 0, koraci: { rodbina: 0, ruka: 0, kafa: 0, papirologija: 0 }, poznanici: [], stranke: {}, celnici: [], lideri: false, pecata: 0,
});

/** Ko već radi kad igrač stigne: Sabina (sama ili s pojačanjem kao poznanica) i štele za početak. */
function pocetniSalteri(karijera: Karijera): Record<SalterId, StanjeSaltera> {
  const u = ucinci(karijera.koraci);
  const sabina = karijera.poznanici.includes('vares') ? 3 : 1;
  const broj = [sabina + u.uPisarnici + u.uPrvaTri, u.uPrvaTri, u.uPrvaTri];
  return Object.fromEntries(SALTERI.map((id, i) => [id, { zaposleni: broj[i] ?? 0, sef: null }])) as Record<SalterId, StanjeSaltera>;
}

/** Prazno mjesto. `staro` prenosi samo uputu i brojače koji uvijek rastu. */
export function novoStanje(t: Sjeme, mjesto: MjestoId, karijera: Karijera, staro?: Stanje, mandat = staro?.mandat ?? 1): Stanje {
  const stranka = novaStranka(t, staro?.stranka ?? null, karijera);
  return {
    mandat, mjesto, km: 0, zaradjeno: 0, igranoMs: 0,
    salteri: pocetniSalteri(karijera), stolicaZaOstale: false, nabavka: [], pecata: 0,
    tinta: 0, tintaPecata: 0, zamah: 0, triVerzije: 0, papir: noviPapir(t, (staro?.papir.broj ?? 0) + 1), stranka,
    hrpa: 0, dogadjaj: null, pojacanja: [], celnik: 0, pravilo: pocetnaPravila(t, mjesto, karijera, mandat),
    odozgo: karijera.poznanici.includes('sarajevo'), vrh: null, karijera: upisiStranku(karijera, stranka), uspjeh: [], uputa: staro?.uputa ?? 0,
  };
}
