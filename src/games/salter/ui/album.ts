import { CLANOVI, MJESTA, STRANKE, type LikId, type MjestoId, type PecatiMandata, type PecatUspjeha, type Stanje, type StrankaId, type Zavedeno } from '../ugovor';
import { ALBUM, CELNICI, LIDER, LIDERI, MJESTA_TEKST, poglavlje, PREDSJEDNISTVO, SALTERI_TEKST, STRANKE_TEKST } from '../tekst';
import { cujno } from './cujno';
import { atribut, html, klasa, nadji, pisi, pokreni, type Satovi } from './dom';
import { ZNAK, ZNAK_USPJEHA } from './ikone';

const LISTOVI = ['stranke', 'celnici', 'lideri', 'vrh'] as const;
type List = (typeof LISTOVI)[number];

/** Zadnja otvorena strana, da se album otvori tamo gdje je zatvoren. */
let zadnji: List = 'stranke';

/** Šest lidera na jednoj slici: sto, šest pločica i mineralna. Redoslijed po prezimenu, svi iste veličine. */
const SASTANAK = (() => {
  const imena = LIDERI.map((l) => l.ime.split(' ').at(-1)!).sort((a, b) => a.localeCompare(b, 'bs'));
  const stolica = (x: number, y: number, m: number) => `<g transform="translate(${x} ${y}) scale(${m})"><path d="M-23 6c-3-44 3-60 23-60s26 16 23 60z" fill="#3a2a22"/><path d="M-18 4c-2-38 2-52 18-52s20 14 18 52z" fill="#6e4a3a"/><path d="M-15-22c2-14 6-21 13-23" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/></g>`;
  const ploca = (x: number, y: number, ime: string, n: number) => `<g transform="translate(${x} ${y})"><path d="M-50 13L-46-11H46L50 13Z" fill="#fbf5e4"/><path d="M-50 13h100v4h-100z" fill="#9c8d70"/><text y="7" text-anchor="middle" font-size="15" font-weight="700" fill="#1d120a" class="sa-alb-ploca">${ime}</text><g transform="translate(${n % 2 ? 34 : -34} -22)"><path d="M-6 10l-1-19h14l-1 19z" fill="#dff0ee" fill-opacity=".75"/><path d="M-6.500 0h13l-.5 10h-12z" fill="#fff" fill-opacity=".85"/><circle cx="-2" cy="4" r="1" fill="#8fb8b2"/><circle cx="2" cy="7" r="1" fill="#8fb8b2"/></g></g>`;
  return `<svg viewBox="0 0 320 236" aria-hidden="true"><path d="M0 0h320v236H0z" fill="#8d7a55"/><path d="M0 0h320v96H0z" fill="#b39d6d"/><path d="M0 92h320v5H0z" fill="#5d4a2e"/><path d="M24 14h74v50H24zM222 14h74v50h-74z" fill="#e8dcbb" stroke="#5d4a2e" stroke-width="4"/><path d="M61 14v50M259 14v50" stroke="#5d4a2e" stroke-width="3"/><circle cx="160" cy="36" r="19" fill="#f4ecd6" stroke="#5d4a2e" stroke-width="4"/><path d="M160 36V24M160 36l9 5" stroke="#1d120a" stroke-width="3" stroke-linecap="round"/>
${[60, 160, 260].map((x) => stolica(x, 116, 0.94)).join('')}<path d="M26 104h268l34 98H-8Z" fill="#6a4020"/><path d="M26 104h268l4 10H22Z" fill="#a9713c"/><path d="M-8 202h336v34H-8z" fill="#4a2a14"/>
${imena.map((ime, n) => ploca(n < 3 ? 56 + n * 104 : 53 + (n - 3) * 107, n < 3 ? 136 : 184, ime, n)).join('')}<path d="M0 0h320v236H0z" fill="url(#sa-psj)"/></svg>`;
})();

/** Tri člana Predsjedništva po prezimenu: isti red, ista veličina, isti potpis. */
const CLANOVI_REDOM = [...CLANOVI].sort((a, b) => PREDSJEDNISTVO[a].ime.split(' ').at(-1)!.localeCompare(PREDSJEDNISTVO[b].ime.split(' ').at(-1)!, 'bs'));

const USPJEH: readonly PecatUspjeha[] = ['zeleni', 'plavi', 'crveni'];
/** Šest mjesta sa po tri pečata za uspjeh; neosvojeni su samo krug. */
const pecatiMandata = (naslov: string, p: PecatiMandata): string => `<div class="sa-alb-pecati"><h4>${naslov}</h4><ul>${MJESTA.map((m) => `<li><span>${USPJEH.map((u) => `<svg viewBox="0 0 120 120" class="sa-alb-p-${u}${p[m]?.includes(u) ? ' sa-ima' : ''}" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" stroke-width="7"/>${p[m]?.includes(u) ? ZNAK_USPJEHA[u] : ''}</svg>`).join('')}</span>${MJESTA_TEKST[m].ime}</li>`).join('')}</ul></div>`;

/**
 * Album: jedna strana, četiri jezička. Slike su isti likovi kao u sceni (`foto.ts`), a razvijaju se jedna
 * po jedna pred igračem. Dodir na stranku otvori njenu priču dotle dokle je stigla.
 */
export class Album {
  readonly el = html(`<div class="sa-album"><div class="sa-alb-jezicci" role="tablist">${LISTOVI.map((l) => `<button type="button" role="tab" data-l="${l}">${ALBUM[l]}</button>`).join('')}</div><div class="sa-alb-strana"></div><p class="sa-alb-nalog"></p></div>`);
  private strana = nadji(this.el, '.sa-alb-strana');
  private ceka: LikId[] = [];
  private zatvoren = false;
  private radi = false;

  constructor(private s: Stanje, private satovi: Satovi) {
    this.el.querySelectorAll<HTMLButtonElement>('[role=tab]').forEach((b) => (b.onclick = () => this.otvori(b.dataset.l as List)));
    this.otvori(zadnji, false);
  }

  private otvori(l: List, okreni = true): void {
    zadnji = l;
    this.el.querySelectorAll<HTMLElement>('[role=tab]').forEach((b) => {
      klasa(b, 'sa-otvoren', b.dataset.l === l);
      atribut(b, 'aria-selected', String(b.dataset.l === l));
    });
    if (l === 'lideri') {
      const ima = this.s.karijera.lideri;
      this.okreni(html(`<div class="sa-alb-lideri"><figure class="sa-alb-slika ${ima ? '' : 'sa-prazna'}"><span class="sa-alb-foto">${ima ? SASTANAK : ''}</span></figure><p>${ima ? ALBUM.sastanak : ALBUM.sastanakPrazno}</p>${this.koalicija()}</div>`), okreni);
      return;
    }
    if (l === 'vrh') {
      this.okreni(this.vrh(), okreni);
      return;
    }
    const mreza = html('<div class="sa-alb-mreza"></div>');
    if (l === 'stranke')
      for (const id of STRANKE) {
        const ima = (this.s.karijera.stranke[id] ?? 0) > 0;
        const e = this.slika(id, ima, STRANKE_TEKST[id].ime);
        if (ima) (e as HTMLButtonElement).onclick = () => this.prica(id);
        mreza.append(e);
      }
    else for (const m of MJESTA) mreza.append(this.slika(`celnik-${m}`, this.upoznat(m), CELNICI[m].ime, MJESTA_TEKST[m].ime));
    this.okreni(mreza, okreni);
  }

  /** Dva partnera iz zadnjih pregovora, na istim pločicama kao za stolom. */
  private koalicija(): string {
    const k = this.s.karijera.koalicija;
    return k.length ? `<div class="sa-alb-koalicija"><h4>${ALBUM.koalicija}</h4>${k.map((p) => `<span class="sa-partner sa-sjedi"><b>${LIDER[p.lider].stranka}</b><small>${SALTERI_TEKST[p.resor].kratko}</small></span>`).join('')}</div>` : '';
  }

  /** Tri člana Predsjedništva kad je sjednica održana, i pečati prošlog mandata (u prvom su to ovi sada). */
  private vrh(): HTMLElement {
    const { saglasnost, prosli, pecati } = this.s.karijera;
    const ima = saglasnost || prosli.length > 0;
    const zadnji = prosli.at(-1);
    const e = html(`<div class="sa-alb-vrhlist"><div class="sa-alb-clanovi"></div><p>${ima ? ALBUM.vrhIma : ALBUM.vrhPrazno}</p>${zadnji ? pecatiMandata(ALBUM.prosli, zadnji) : pecatiMandata(ALBUM.sadasnji, pecati)}</div>`);
    nadji(e, '.sa-alb-clanovi').append(...CLANOVI_REDOM.map((c) => {
      const [ime, prezime] = PREDSJEDNISTVO[c].ime.split(' ') as [string, string];
      return this.slika(`clan-${c}`, ima, `${ime}<br>${prezime}`, ALBUM.clan);
    }));
    return e;
  }

  private upoznat = (m: MjestoId): boolean => this.s.karijera.celnici.includes(m);

  /** Red na dnu: šta je s nalogom. Gost nema ništa. */
  zavedeno(z: Zavedeno): void {
    pisi(nadji(this.el, '.sa-alb-nalog'), z === null ? '' : typeof z === 'number' ? ALBUM.zavedeno(z) : ALBUM[z]);
  }

  /** Slika s potpisom bijelom olovkom; ko nije bio, ima samo četiri ugla. */
  private slika(id: LikId, ima: boolean, ime: string, ispod = ''): HTMLElement {
    const dugme = ima && (STRANKE as readonly LikId[]).includes(id);
    const e = html(`<${dugme ? 'button type="button"' : 'figure'} class="sa-alb-slika ${ima ? '' : 'sa-prazna'}"><span class="sa-alb-foto"></span><span class="sa-alb-potpis">${ima ? ime : ALBUM.prazno}${ima && ispod ? `<small>${ispod}</small>` : ''}${!ima && ispod ? `<small>${ispod}</small>` : ''}</span></${dugme ? 'button' : 'figure'}>`);
    if (ima) this.razvij(id, nadji(e, '.sa-alb-foto'));
    return e;
  }

  private prica(id: StrankaId): void {
    const t = STRANKE_TEKST[id];
    const dokle = Math.min(t.prica.length, poglavlje(this.s.karijera.stranke[id] ?? 0));
    const e = html(`<div class="sa-alb-prica"><div class="sa-alb-vrh"><figure class="sa-alb-slika"><span class="sa-alb-foto"></span></figure><div><h3>${t.ime}</h3><button type="button" class="sa-alb-nazad">${ZNAK.nazad}<span>${ALBUM.nazad}</span></button></div></div>
      <ol>${t.prica.slice(0, dokle).map((r) => `<li>${r}</li>`).join('')}<li class="sa-alb-dalje">${dokle < t.prica.length ? ALBUM.nastavak : ALBUM.kraj}</li></ol></div>`);
    this.razvij(id, nadji(e, '.sa-alb-foto'));
    nadji(e, '.sa-alb-nazad').onclick = () => this.otvori('stranke');
    this.okreni(e, true);
    // Zadnji nastavak je ono zbog čega se album otvara.
    const ol = nadji(e, 'ol');
    ol.scrollTop = ol.scrollHeight;
  }

  /** List se okrene oko hrpta. */
  private okreni(e: HTMLElement, da: boolean): void {
    this.strana.replaceChildren(e);
    if (!da) return;
    cujno('list');
    pokreni(e, [{ transform: 'perspective(900px) rotateY(-64deg)', opacity: 0.2 }, { transform: 'perspective(900px) rotateY(5deg)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.3,.7,.35,1)' });
  }

  /* ───────────── slike ───────────── */

  private razvij(id: LikId, okvir: HTMLElement): void {
    okvir.dataset.lik = id;
    if (!this.ceka.includes(id)) this.ceka.push(id);
    if (!this.radi) {
      this.radi = true;
      // Album prvo doleti na ekran, pa tek onda proradi fotograf.
      this.satovi.za(420, () => void this.fotografisi());
    }
  }

  /** Jedna slika po predahu, da igra ispod albuma ne stane. Bez 3D-a okviri ostanu prazni, a album radi. */
  private async fotografisi(): Promise<void> {
    const { Fotograf, gotova } = await import('./foto');
    let f: InstanceType<typeof Fotograf> | null = null;
    try {
      while (this.ceka.length && !this.zatvoren) {
        const id = this.ceka.shift()!;
        const url = gotova(id) ?? (await (f ??= new Fotograf()).slikaj(id));
        this.stavi(id, url);
        // Ne kroz `satovi`: kad se igra ugasi, ovo se mora probuditi da se fotograf pogasi.
        if (f) await new Promise((ok) => window.setTimeout(ok, 40));
      }
    } catch (e) {
      console.warn('Šalter: album bez slika', e);
    } finally {
      f?.unisti();
      this.radi = false;
    }
  }

  private stavi(id: LikId, url: string): void {
    for (const o of this.el.querySelectorAll<HTMLElement>(`[data-lik="${id}"]`)) {
      if (o.firstElementChild) continue;
      const i = new Image();
      i.alt = '';
      i.src = url;
      o.append(i);
      pokreni(i, [{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' });
    }
  }

  zatvori(): void {
    this.zatvoren = true;
  }
}
