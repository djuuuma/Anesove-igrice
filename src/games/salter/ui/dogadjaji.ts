import type { DogadjajId, Signal, Stanje, StanjeDogadjaja, UlazOkvira } from '../ugovor';
import { DOGADJAJI_TEKST, DOGOVOR, izaberi, KALENDAR_1998, LIDERI, mijesaj, PAPIRI_STRANKE, SMIJEH } from '../tekst';
import { cujno } from './cujno';
import { Bazen, html, nadji, pokreni, pomak, type Satovi } from './dom';
import type { PredmetPojacanja } from './pojacanje';
import type { Poruke } from './poruke';
import { FILDZAN_VELIKI, predmet } from './predmeti';
import type { Stvar } from './stvar';

/** Događaji u kojima igrač nešto radi: njihov prizor stoji dok događaj traje. */
const AKTIVNI: ReadonlySet<DogadjajId> = new Set<DogadjajId>(['inspekcija', 'fali-papir', 'kolona', 'vrpca']);
/** Ostali predmeti se malo pokažu na sredini, pa se smanje i odu u ugao kao pojačanje. */
const PRIZOR_MS: Partial<Readonly<Record<DogadjajId, number>>> = { kafa: 8000, 'sastanak-lidera': 5600, 'pao-sistem': 4600 };
const PRIZOR_OBICNO_MS = 3400;

/** `n` različitih iz liste, uvijek istih za isto sjeme. */
function izvuci<T>(lista: readonly T[], n: number, sjeme: number): T[] {
  const ostalo = [...lista];
  return Array.from({ length: Math.min(n, lista.length) }, (_, i) => ostalo.splice(mijesaj(sjeme, 20 + i) % ostalo.length, 1)[0]!);
}

/**
 * Deset događaja (plan §7). Ponuda je predmet koji stigne na sto; kad ga igrač dodirne, prizor se odigra
 * preko same scene, bez prozora. Riječi idu kroz `Poruke`, uvijek jedna. Tortu, stručnjakovu tablu, vrpcu
 * i automobile crta 3D scena (`view/predstave.ts`), pa je ovdje samo ono što igrač dira ili čita.
 */
export class Dogadjaji {
  readonly el = html('<div class="sa-prizori"></div>');
  private prizor: HTMLElement | null = null;
  private idPrizora: DogadjajId | null = null;
  private kljuc = '';
  private satPrizora = 0;
  private osvjezi: ((d: Readonly<StanjeDogadjaja>) => void) | null = null;

  constructor(private ulaz: UlazOkvira, private satovi: Satovi, private stvar: Stvar, private poruke: Poruke, private pojacanje: PredmetPojacanja, private o: { pocinje: () => void; slikaj: () => void }) {}

  /** Je li sto zauzet događajem (tada stranka ćuti, a čelnik čeka). */
  get zauzeto(): boolean {
    return this.prizor !== null || (this.stvar.id !== null && !this.stvar.strpljiva);
  }

  /** Prizor preko stola: tada se sklone i kontrole pravila. Dok ponuda samo čeka, ostaju (takt, godišnje doba). */
  get uPrizoru(): boolean {
    return this.prizor !== null;
  }

  primijeni(s: Stanje): void {
    const d = s.dogadjaj;
    const k = d ? `${d.broj}:${d.faza}` : '';
    if (k !== this.kljuc) {
      this.kljuc = k;
      if (!this.stvar.strpljiva || d) this.stvar.skloni();
      if (!d) {
        if (this.idPrizora && AKTIVNI.has(this.idPrizora)) this.skloniPrizor();
      } else if (d.faza === 'ponuda') {
        this.skloniPrizor();
        this.stvar.stigla(d.id, DOGADJAJI_TEKST[d.id].ponuda, () => this.ulaz.izvrsi({ tip: 'dogadjaj' }));
      } else this.pokazi(d);
    }
    if (!d) return;
    const dio = d.preostaloMs / Math.max(1, d.ukupnoMs);
    if (d.faza === 'ponuda') this.stvar.vrijeme(dio);
    else if (this.idPrizora === d.id) {
      this.poruke.vrijeme(dio);
      this.osvjezi?.(d);
    }
  }

  signal(s: Signal): void {
    if (s.tip !== 'dogadjaj' || s.faza === 'ponuda' || s.faza === 'pocetak') return;
    const t = DOGADJAJI_TEKST[s.id];
    if (s.faza === 'propusten') this.poruke.javi(t.propusten);
    else if (s.id === 'sastanak-lidera' && s.faza === 'uspjeh') this.poruke.javi(DOGOVOR, 'slavlje');
    // Aktivni bez uspjeha imaju svoju rečenicu.
    else if (s.faza === 'kraj' && AKTIVNI.has(s.id)) this.poruke.javi(t.propusten);
    else this.poruke.javi(t.uspjeh, s.faza === 'uspjeh' ? 'slavlje' : 'obicna');
  }

  /* ───────────── prizori ───────────── */

  private pokazi(d: Readonly<StanjeDogadjaja>): void {
    this.skloniPrizor();
    this.o.pocinje();
    const e = html(`<section class="sa-prizor sa-prizor-${d.id}" aria-label="${DOGADJAJI_TEKST[d.id].naslov}"></section>`);
    this.prizor = e;
    this.idPrizora = d.id;
    this.el.append(e);
    this.poruke.drzi({ tekst: izaberi(DOGADJAJI_TEKST[d.id].tok, d.sjeme, 1), vrijeme: AKTIVNI.has(d.id) || d.id === 'kafa' });
    this.crtaj(d, e);
    if (AKTIVNI.has(d.id)) return;
    this.pojacanje.ceka = true;
    const predmetPrizora = e.querySelector('.sa-veliki');
    if (predmetPrizora) pokreni(predmetPrizora, [{ transform: 'translate(-70px, 60px) scale(.45)', opacity: 0.4 }, { transform: 'translateY(-8px) scale(1.04)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.25,.8,.35,1)' });
    this.satPrizora = this.satovi.za(PRIZOR_MS[d.id] ?? PRIZOR_OBICNO_MS, () => this.skloniPrizor(true));
  }

  /** `uUgao` = predmet se smanji i ode u ugao, gdje ga dočeka `PredmetPojacanja`. */
  private skloniPrizor(uUgao = false): void {
    const e = this.prizor;
    if (!e) return;
    this.prizor = null;
    this.idPrizora = null;
    this.osvjezi = null;
    this.satovi.stani(this.satPrizora);
    this.poruke.drzi(null);
    e.style.pointerEvents = 'none';
    pokreni(e, [{ transform: 'none', opacity: 1 }, { transform: uUgao ? 'translate(90px, -110px) scale(.4)' : 'translateY(20px)', opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
    this.satovi.za(200, () => e.remove());
    this.pojacanje.ceka = false;
  }

  private crtaj(d: Readonly<StanjeDogadjaja>, e: HTMLElement): void {
    switch (d.id) {
      case 'kafa':
        e.innerHTML = `<div class="sa-veliki">${FILDZAN_VELIKI}</div>`;
        return;
      case 'rodjendan':
        return;
      case 'strucnjak':
        e.innerHTML = `<div class="sa-smijeh">${izvuci(SMIJEH, 5, d.sjeme).map((x) => `<b>${x}</b>`).join('')}</div>`;
        return;
      case 'pao-sistem':
        e.innerHTML = `<div class="sa-veliki sa-monitor">${predmet('pao-sistem')}<div class="sa-ekran">${izvuci(DOGADJAJI_TEKST['pao-sistem'].redovi!, 4, d.sjeme).map((r, n) => `<p style="animation-delay:${0.4 + n * 0.85}s">${r}</p>`).join('')}</div></div>`;
        return;
      case 'nestalo-papira':
        e.innerHTML = `<div class="sa-kalendari">${izvuci(KALENDAR_1998, 5, d.sjeme).map(([dan, broj, mjesec], n) => `<span style="--n:${n}"><small>${mjesec}</small><b>${broj}</b><small>${dan}</small></span>`).join('')}</div>`;
        return;
      case 'sastanak-lidera':
        e.innerHTML = `<div class="sa-sastanak">${izvuci(LIDERI, 3, d.sjeme).map((p, n) => `<figure style="--n:${n}"><b>${p.ime}</b><small>${p.stranka ?? ''}</small></figure>`).join('')}<div class="sa-mineralna">${predmet('sastanak-lidera')}</div></div>`;
        return;
      case 'inspekcija': this.inspekcija(e); return;
      case 'fali-papir': this.faliPapir(d, e); return;
      case 'kolona': this.kolona(d, e); return;
      case 'vrpca': this.vrpca(e); return;
    }
  }

  /** Tapkaj bilo gdje: pisaća mašina kuca, a list s „radom“ izlazi iz nje. Broje se i pečati. */
  private inspekcija(e: HTMLElement): void {
    e.classList.add('sa-dodir-svuda');
    e.innerHTML = `<div class="sa-veliki">${predmet('masina')}</div>`;
    const slova = new Bazen(e, 10, 'sa-slovo');
    const list = nadji<SVGElement>(e, '.sa-k-list');
    const redovi = nadji<SVGElement>(e, '.sa-k-redovi');
    const masina = nadji(e, '.sa-veliki');
    let r: DOMRect | null = null;
    e.addEventListener('pointerdown', (p) => {
      // Mjeri se jednom, prije nego što dodir išta promijeni.
      r ??= e.getBoundingClientRect();
      if (!this.ulaz.izvrsi({ tip: 'dogadjaj' })) return;
      cujno('tipka');
      const s = slova.sljedeci();
      s.textContent = 'ABCČĆDĐEFGHIJKLMNOPRSŠTUVZŽ'[Math.floor(Math.random() * 27)]!;
      const [x, y] = [p.clientX - r.left, p.clientY - r.top];
      const u = Math.random() * 60 - 30;
      pokreni(s, [{ transform: `translate(${x - 13}px,${y - 20}px) scale(.6)`, opacity: 1 }, { transform: `translate(${x - 13 + u}px,${y - 90}px) rotate(${u}deg)`, opacity: 0 }], { duration: 480, easing: 'ease-out' });
    });
    let prije = -1;
    this.osvjezi = (d) => {
      const n = d.dodira ?? 0;
      if (n === prije) return;
      prije = n;
      const dio = Math.min(1, n / Math.max(1, d.trebaDodira ?? 1));
      pomak(list, `translateY(${(44 - dio * 44).toFixed(1)}px)`);
      pomak(redovi, `translateY(${(44 - dio * 44).toFixed(1)}px)`);
      pokreni(masina, [{ transform: 'none' }, { transform: `translate(${n % 2 ? 2 : -2}px, 3px)` }, { transform: 'none' }], { duration: 80 });
    };
  }

  /** Tri papira na stolu; tačan je uvijek onaj koji stranka nema. */
  private faliPapir(d: Readonly<StanjeDogadjaja>, e: HTMLElement): void {
    const ponudjeni = izvuci(PAPIRI_STRANKE, d.izbora ?? 3, d.sjeme);
    const ima = ponudjeni.filter((_, i) => i !== d.tacan);
    e.innerHTML = `<div class="sa-donijela">${ima.map((p) => `<span>${p}</span>`).join('')}</div><div class="sa-izbor">${ponudjeni.map((p, i) => `<button type="button" data-i="${i}"><span>${p}</span></button>`).join('')}</div>`;
    for (const b of e.querySelectorAll<HTMLElement>('.sa-izbor button')) {
      pokreni(b, [{ transform: `translateY(120px) rotate(${Number(b.dataset.i) * 9 - 9}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 60 + Number(b.dataset.i) * 60, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
      b.onclick = () => {
        cujno('papir');
        this.ulaz.izvrsi({ tip: 'dogadjaj', izbor: Number(b.dataset.i) });
      };
    }
  }

  /** Plavo svjetlo prolazi, a papiri lete preko cijele scene i hvataju se prstom. */
  private kolona(d: Readonly<StanjeDogadjaja>, e: HTMLElement): void {
    const n = d.trebaDodira ?? 8;
    e.innerHTML = `<span class="sa-plavo"></span>${Array.from({ length: n + 2 }, (_, i) => `<button type="button" class="sa-leti" style="top:${6 + ((i * 37 + (mijesaj(d.sjeme, 40 + i) % 9)) % 76)}%;--k:${(-(i * 0.71) % 4.4).toFixed(2)}s;--t:${3.4 + (i % 4) * 0.55}s" aria-label="Uhvati papir"><i></i></button>`).join('')}`;
    for (const b of e.querySelectorAll<HTMLButtonElement>('.sa-leti'))
      b.addEventListener('pointerdown', () => {
        if (b.disabled) return;
        b.disabled = true;
        cujno('papir');
        pokreni(b.firstElementChild!, [{ transform: 'scale(1.25)', opacity: 1 }, { transform: 'translateY(150px) scale(.3) rotate(50deg)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
        this.ulaz.izvrsi({ tip: 'dogadjaj' });
      });
  }

  /** Vrpca razapeta u sceni siječe se jednim potezom preko bar pola širine; makaze prate prst. */
  private vrpca(e: HTMLElement): void {
    e.classList.add('sa-dodir-svuda');
    e.innerHTML = `<span class="sa-makaze">${predmet('vrpca')}</span>`;
    const makaze = nadji(e, '.sa-makaze');
    let od: number | null = null;
    let sirina = 0;
    let gotovo = false;
    e.addEventListener('pointerdown', (p) => {
      od = p.clientX;
      sirina = e.clientWidth;
      try {
        e.setPointerCapture(p.pointerId);
      } catch {
        // Umjetan dodir iz provjere.
      }
    });
    const pusti = () => {
      od = null;
      if (!gotovo) pomak(makaze, 'none');
    };
    e.addEventListener('pointerup', pusti);
    e.addEventListener('pointercancel', pusti);
    e.addEventListener('pointermove', (p) => {
      if (od === null || gotovo) return;
      const put = Math.max(0, p.clientX - od);
      pomak(makaze, `translateX(${Math.min(put, sirina - 90).toFixed(0)}px) rotate(${(Math.sin(put / 11) * 9).toFixed(1)}deg)`);
      if (put < sirina * 0.5) return;
      gotovo = true;
      cujno('makaze');
      this.o.slikaj();
      this.ulaz.izvrsi({ tip: 'dogadjaj' });
    });
  }
}
