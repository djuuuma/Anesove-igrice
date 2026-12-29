import type { Izracun, MjestoId, Okvir, Pogled, Rub, Signal, Stanje, UlazOkvira, Zavedeno } from '../ugovor';
import { DRUGI_MANDAT, KARTA, PECATI_USPJEHA, TRAKA, UPUTA } from '../tekst';
import { Album } from './album';
import { Dogadjaji } from './dogadjaji';
import { html, klasa, nadji, pokreni, Satovi, vidljivo } from './dom';
import { Fascikle } from './fascikle';
import { DEFINICIJE, ZNAK } from './ikone';
import { Ormaric } from './kljuc';
import { Listovi } from './listovi';
import { Karta } from './mapa';
import { postaviMaterijale } from './materijali';
import { Nacelnik } from './nacelnik';
import { izjava, nalog, natpis, povratak, rjesenje, udariPecate } from './obrasci';
import { PredmetPojacanja } from './pojacanje';
import { PORTRET_DEFS } from './portreti';
import { Poruke, Uputa } from './poruke';
import { Pravila } from './pravila';
import { Povratna } from './povratna';
import { PREDMET_DEFS } from './predmeti';
import { Stvar } from './stvar';
import { Tabla } from './tabla';
import { Vrh, type Prelaz } from './vrh';
import './okvir.css';
import './vrh.css';

/** Zeleni, Plavi i Crveni mogu stići u istom koraku, pa rješenje malo pričeka i pokupi sve. */
const DO_RJESENJA_MS = 1100;
/** Najava stoji bar toliko da se pročita, a najviše toliko i kad se scena ne spremi. */
const NAJAVA_MS = 1500;
const NAJDUZE_MS = 12_000;
/** Koliko poslije dolaska stigne poruka o novom mandatu. */
const DO_MANDATA_MS = 900;

/**
 * Okvir igre: sve što je DOM preko 3D scene (docs/plan-salter.md §9 i §11). Svaki ekran je predmet iz
 * kancelarije, a stalno se vide samo KM i put do cilja:
 * - gore `Tabla`, a ispod nje jedno mjesto za poruke (`Poruke`);
 * - između je scena; preko nje je `polje` sa stvarima koje stignu na sto i prizorima događaja;
 * - dolje vire `Fascikle`; `Listovi` je jedan predmet preko svega (papir, ormarić, natpis);
 * - dok traje vrh mandata, umjesto svega toga stoji samo `Vrh`.
 * Pravila nema: sve ide kroz `ulaz.izvrsi`.
 */
export function napraviOkvir(korijen: HTMLElement, ulaz: UlazOkvira): Okvir {
  const el = html('<div class="sa-okvir" lang="bs"></div>');
  el.append(html(`<div class="sa-skriveno">${DEFINICIJE}<svg width="0" height="0" aria-hidden="true"><defs>${PORTRET_DEFS}${PREDMET_DEFS}</defs></svg></div>`));
  postaviMaterijale(el, true);

  let stanje: Stanje | null = null;
  let izracun: Izracun | null = null;
  let gdje: Pogled = 'sto';
  let ormaric: Ormaric | null = null;
  let album: Album | null = null;
  let zavedeno: Zavedeno = null;
  /** Čeka da se zatvori papir preko ekrana, inače bi zastarjela prije nego što je iko vidi. */
  let obavijest = '';
  /** Poslije promjene je nov objekat: SalterApp pamti prošli i po njemu vidi da se nešto pomjerilo. */
  let gore = 66;
  let rub: Rub = { gore, dolje: 12, pokriveno: 0 };
  let sirina = 0;
  let visinaEkrana = 0;

  const satovi = new Satovi();
  const poruke = new Poruke(satovi);
  const listovi = new Listovi(satovi, () => {
    poruke.zastani(listovi.otvoren || vrh.traje);
    vrh.poruke.zastani(listovi.otvoren);
  });
  const zatvori = () => listovi.zatvori();
  const idi = (p: Pogled) => {
    if (p === gdje) return;
    ulaz.idiNa(p);
    pogled(p);
  };

  const otvoriRjesenje = (svecano: boolean) => {
    if (!stanje) return;
    cekaRjesenje = svecano && karta.otvorena;
    if (cekaRjesenje) return;
    const papir = rjesenje(stanje, otvoriKartu, stanje.mjesto === 'sarajevo' ? vrh.poziv() : null);
    listovi.otvori({ ime: 'rjesenje', naziv: 'Rješenje o premještaju', sadrzaj: papir, dodirVani: !svecano, otvoren: () => svecano && udariPecate(papir, satovi) });
  };
  const otvoriNatpis = () => {
    if (stanje) listovi.otvori({ ime: 'natpis', naziv: 'Natpis na vratima', stize: 'odozgo', sadrzaj: natpis(stanje, { izlaz: () => ulaz.izlaz(), karta: stanje.karijera.poznanici.length ? otvoriKartu : null, album: otvoriAlbum }) });
  };
  function otvoriAlbum() {
    zatvori();
    if (!stanje) return;
    const a = new Album(stanje, satovi);
    a.zavedeno(zavedeno);
    album = a;
    listovi.otvori({ ime: 'album', naziv: KARTA.album, sadrzaj: a.el, zatvoren: () => { a.zatvori(); album = null; } });
  }

  /* ───── karta i premještaj ───── */

  const karta = new Karta(ulaz, satovi, { izabrano: otvoriNalog, album: otvoriAlbum, nazad: () => zatvoriKartu(), poziv: () => vrh.poziv() });
  const zavjesa = html('<div class="sa-zavjesa" hidden><p class="sa-najava" role="status" hidden><b></b><span></span></p></div>');
  const najava = nadji(zavjesa, '.sa-najava');
  /** Rješenje stiglo dok se gleda karta: sačeka povratak za sto. */
  let cekaRjesenje = false;
  let uPrelazu = false;
  let ugasen = false;
  /** Scena u jednom kadru zamijeni ono što se vidi, pa se promjena sakrije iza zatamnjenja. Uz najavu tamo stoji i naslov, dok se scena sprema. */
  const prelaz: Prelaz = (f, o = {}) => {
    if (uPrelazu) return;
    uPrelazu = true;
    const tama = o.najava ? 320 : 150;
    vidljivo(zavjesa, true);
    vidljivo(najava, !!o.najava);
    pokreni(zavjesa, [{ opacity: 0 }, { opacity: 1 }], { duration: tama, easing: 'ease-in', fill: 'forwards' });
    if (o.najava) {
      o.najava.forEach((t, n) => {
        const red = najava.children[n]!;
        red.textContent = t;
        pokreni(red, [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, delay: tama + n * 260, easing: 'ease-out', fill: 'backwards' });
      });
    }
    const uradi = () => {
      if (ugasen) return;
      uPrelazu = false;
      f();
      const a = pokreni(zavjesa, [{ opacity: 1 }, { opacity: 0 }], { duration: o.najava ? 520 : 280, delay: o.najava ? 120 : 0, easing: 'ease-out', fill: 'forwards' });
      void a.finished.then(() => !uPrelazu && vidljivo(zavjesa, false), () => {});
    };
    const za = (ms: number) => new Promise<void>((ok) => satovi.za(ms, ok));
    if (!o.najava) satovi.za(tama + 10, uradi);
    else void Promise.all([za(tama + NAJAVA_MS), Promise.race([o.ceka?.() ?? null, za(NAJDUZE_MS)])]).then(uradi);
  };
  function otvoriKartu() {
    zatvori();
    fascikle.otvori(false);
    idi('sto');
    if (karta.otvorena) return;
    prelaz(() => {
      if (!stanje || !izracun) return;
      klasa(el, 'sa-na-karti', true);
      poruke.zastani(true);
      karta.otvori(stanje, izracun);
      rub = karta.rub;
    });
  }
  function skloniKartu() {
    if (!karta.otvorena) return;
    karta.zatvori();
    klasa(el, 'sa-na-karti', false);
    poruke.zastani(listovi.otvoren || vrh.traje);
    noviRub();
  }
  function zatvoriKartu() {
    prelaz(() => {
      skloniKartu();
      if (cekaRjesenje) otvoriRjesenje(true);
    });
  }
  function otvoriNalog(m: MjestoId) {
    if (!stanje || !izracun) return;
    karta.oznaci(m);
    listovi.otvori({ ime: 'nalog', naziv: 'Putni nalog', sadrzaj: nalog(stanje, izracun, m, satovi, () => ulaz.izvrsi({ tip: 'premjestaj', mjesto: m })), zatvoren: () => karta.oznaci(null) });
  }

  const otvoriOrmaric = () => {
    const o = new Ormaric(ulaz, zatvori);
    ormaric = o;
    if (stanje && izracun) o.primijeni(stanje, izracun);
    listovi.otvori({ ime: 'ormaric', naziv: 'Nacionalni ključ', sadrzaj: o.el, otvoren: () => o.otvoriVrata(), zatvoren: () => (ormaric = null) });
  };

  const tabla = new Tabla({ mjesto: otvoriNatpis, rjesenje: () => otvoriRjesenje(false), reci: (t, v) => poruke.javi(t, v) });
  const fascikle = new Fascikle(ulaz, satovi, poruke, { kljuc: otvoriOrmaric, idi, promjena: noviRub });
  const povratna = new Povratna(ulaz, satovi);
  const uputa = new Uputa(ulaz, poruke);
  const stvar = new Stvar(satovi);
  const pojacanje = new PredmetPojacanja(poruke);
  const nacelnik = new Nacelnik(ulaz, stvar, poruke);
  const dogadjaji = new Dogadjaji(ulaz, satovi, stvar, poruke, pojacanje, { pocinje: () => fascikle.otvori(false), slikaj: () => nacelnik.slikaj(2) });
  const pravila = new Pravila(ulaz, satovi, stvar, listovi, poruke);
  const vrh = new Vrh(ulaz, satovi, listovi, prelaz);
  let noviMandat = false;
  const nazad = html(`<button type="button" class="sa-nazad" hidden>${ZNAK.nazad}<span>Moj sto</span></button>`);
  nazad.onclick = () => idi('sto');

  const polje = html('<div class="sa-polje"></div>');
  polje.append(pravila.ugao, dogadjaji.el, povratna.verzije, nazad, stvar.el, pojacanje.el);
  el.append(pravila.sloj, povratna.sloj, nacelnik.bljesak, polje, poruke.el, tabla.el, fascikle.el, karta.el, vrh.el, listovi.el, zavjesa);
  korijen.append(el);

  const tipka = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (vrh.traje && !listovi.otvoren) {
      if (vrh.nazad()) e.stopPropagation();
      return;
    }
    if (!(listovi.otvoren || fascikle.otvorena || karta.otvorena)) return;
    // Bez izlaza je samo papir koji traži odgovor (izjava, novine, penzija).
    if (listovi.otvoren) listovi.odustani();
    else if (karta.otvorena) zatvoriKartu();
    else fascikle.otvori(false);
    e.stopPropagation();
  };
  window.addEventListener('keydown', tipka);

  function pogled(p: Pogled) {
    if (p === gdje) return;
    gdje = p;
    vidljivo(nazad, p !== 'sto');
    fascikle.pogled(p);
    povratna.pogled(p);
  }

  /** SalterApp ovo zove i kad se pomjeri samo rub, a tada se ništa ne mjeri. */
  function velicina() {
    const w = korijen.clientWidth;
    const h = korijen.clientHeight;
    if (!w || !h || (w === sirina && h === visinaEkrana)) return;
    sirina = w;
    visinaEkrana = h;
    klasa(el, 'sa-nisko', h < 640);
    klasa(el, 'sa-nize', h < 730);
    klasa(el, 'sa-usko', w < 380);
    klasa(el, 'sa-siroko', w >= 700);
    // Otvorena fascikla ostavi sceni dovoljno da se papir vidi i pečatira.
    const visina = Math.round(Math.max(190, Math.min(262, h * 0.35)));
    fascikle.velicina(visina, Math.round(Math.max(380, Math.min(540, h * 0.62))));
    izmjeri();
  }

  /** Samo kad se promijeni ekran ili tabla dobije lenjir. Ispod karte tabla nema mjere. */
  function izmjeri() {
    if (karta.otvorena) {
      karta.velicina();
      sirina = 0;
      return;
    }
    if (vrh.traje) {
      noviRub();
      return;
    }
    gore = tabla.el.offsetHeight + tabla.el.offsetTop;
    el.style.setProperty('--sa-gore', `${gore}px`);
    povratna.velicina(sirina, gore);
    noviRub();
  }

  function noviRub() {
    if (karta.otvorena) return;
    if (vrh.traje) {
      rub = vrh.rub();
      return;
    }
    rub = { gore, dolje: fascikle.rub(), pokriveno: 0 };
    klasa(el, 'sa-s-fasciklom', fascikle.otvorena);
    // Ne kao varijabla na okviru: ona bi tražila nov stil za svaki element u njemu.
    polje.style.bottom = `${rub.dolje}px`;
  }

  function reciObavijest() {
    if (!obavijest || listovi.otvoren || karta.otvorena) return;
    (vrh.traje ? vrh.poruke : poruke).odmah(obavijest);
    obavijest = '';
  }

  /** Igra se otkriva postepeno (plan §9): prvo papir, pečat i KM, pa fascikle kad imaju šta ponuditi. */
  function otkrij(s: Stanje, i: Izracun) {
    const zaposleno = i.otvorenih > 1 || s.salteri.pisarnica.zaposleni > 1;
    const prva = Math.min(...i.nabavka.map((n) => n.cijena));
    fascikle.otkrij({
      salteri: zaposleno || s.zaradjeno >= i.salteri.pisarnica.x1.cijena,
      nabavka: s.nabavka.length > 0 || s.zaradjeno >= prva * 0.6,
      stele: s.karijera.stele > 0 || s.uspjeh.length > 0,
    });
  }

  return {
    primijeni(s, i) {
      const prvi = stanje === null;
      stanje = s;
      izracun = i;
      reciObavijest();
      if (vrh.primijeni(s, i)) {
        klasa(el, 'sa-u-vrhu', vrh.traje);
        if (vrh.traje) {
          skloniKartu();
          fascikle.otvori(false);
          idi('sto');
          noviRub();
        } else sirina = 0;
        poruke.zastani(listovi.otvoren || vrh.traje);
      }
      // Mjesto ispod vrha miruje, pa se njegov okvir ne dira.
      if (vrh.traje && !prvi) return;
      otkrij(s, i);
      const cilj = fascikle.ima('salteri');
      if (tabla.primijeni(s, i, cilj)) izmjeri();
      if (!sirina && !karta.otvorena) velicina();
      if (noviMandat && s.igranoMs > DO_MANDATA_MS) {
        noviMandat = false;
        poruke.javi(DRUGI_MANDAT, 'slavlje');
      }
      fascikle.primijeni(s, i);
      povratna.primijeni(s);
      dogadjaji.primijeni(s);
      pojacanje.primijeni(s);
      // Otpravnica velikog predmeta zauzima isto mjesto na stolu kao i stvari koje stignu.
      const slobodno = !dogadjaji.zauzeto && !s.dogadjaj && !listovi.otvoren && !karta.otvorena;
      const prazno = slobodno && !s.pravilo.sarajevo?.predmet;
      klasa(el, 'sa-u-prizoru', dogadjaji.uPrizoru || gdje !== 'sto');
      klasa(el, 'sa-sa-ponudom', dogadjaji.zauzeto);
      pravila.primijeni(s, i, slobodno && s.uputa >= UPUTA.length, prazno);
      nacelnik.primijeni(s, prazno);
      ormaric?.primijeni(s, i);
      karta.primijeni(s, i);
      if (prvi && s.pecata === 0 && s.zaradjeno === 0 && s.uputa === 0)
        listovi.otvori({ ime: 'izjava', naziv: 'Izjava', sadrzaj: izjava(satovi, zatvori), dodirVani: false });
      if (!listovi.otvoren) uputa.primijeni(s, { salteri: cilj, nabavka: fascikle.ima('nabavka') });
      povratna.tiho(!poruke.slobodno || dogadjaji.zauzeto || listovi.otvoren || (fascikle.otvorena && gdje === 'sto'));
    },
    signal(s: Signal) {
      vrh.signal(s);
      if (s.tip === 'mandat') noviMandat = true;
      if (stanje?.vrh && s.tip !== 'povratak') return;
      tabla.signal(s);
      fascikle.signal(s);
      povratna.signal(s);
      dogadjaji.signal(s);
      pravila.signal(s);
      ormaric?.signal(s);
      if (stanje) nacelnik.signal(s, stanje);
      if (s.tip === 'triVerzije') {
        if (s.faza === 'pocetak') poruke.javi(TRAKA.triPocetak);
        else poruke.javi(s.faza === 'uspjeh' ? TRAKA.triUspjeh : TRAKA.triPropalo, s.faza === 'uspjeh' ? 'slavlje' : 'obicna');
      } else if (s.tip === 'povratak') listovi.otvori({ ime: 'povratak', naziv: 'Cedulja tetke Ruže', sadrzaj: povratak(s, zatvori) });
      else if (s.tip === 'premjestaj') {
        // Od ovog časa kadar pripada dolasku; okvir se ispod njega vrati za novi sto.
        zatvori();
        skloniKartu();
        fascikle.otvori(false);
        poruke.ocisti();
        cekaRjesenje = false;
      } else if (s.tip === 'uspjeh') {
        if (s.pecat === 'zeleni') satovi.za(DO_RJESENJA_MS, () => otvoriRjesenje(true));
        else if (stanje?.uspjeh.includes('zeleni') !== true) poruke.javi(TRAKA.pecat(PECATI_USPJEHA[s.pecat].ime, PECATI_USPJEHA[s.pecat].stele), s.pecat);
      }
    },
    rub: () => {
      rub.pokriveno = karta.otvorena ? 0 : fascikle.pokriveno;
      return rub;
    },
    pogled,
    velicina,
    obavijesti(tekst) {
      obavijest = tekst;
      // Na vrhu mandata stanje zna mirovati, a inače se čeka prvi korak: tada je i dolazak u mjesto gotov.
      if (vrh.traje) reciObavijest();
    },
    zavedeno(z) {
      zavedeno = z;
      album?.zavedeno(z);
    },
    mjesto: (m) => karta.mjesto(m),
    lider: (l) => vrh.lider(l),
    get naMapi() {
      return karta.otvorena;
    },
    get pokriva() {
      // Stablo štela pokrije sto do iznad papira, pa i ono miruje scenu.
      return listovi.otvoren || fascikle.preko || uPrelazu;
    },
    unisti() {
      ugasen = true;
      album?.zatvori();
      vrh.unisti();
      window.removeEventListener('keydown', tipka);
      satovi.ugasi();
      tabla.unisti();
      fascikle.unisti();
      povratna.unisti();
      karta.unisti();
      el.remove();
    },
  };
}
