/** Prava trodimenzionalna kocka od šest ploha; suprotne strane daju sedam. */
import type { Ritam } from './ritam';

const TACKE: Readonly<Record<number, readonly number[]>> = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
/** Kako okrenuti kocku da broj gleda u igrača. */
const OKRET: Readonly<Record<number, readonly [number, number]>> = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
const PLOHE = [[0, 0, 1], [1, 0, 0], [0, -1, 0], [0, 1, 0], [-1, 0, 0], [0, 0, -1]] as const;
const okrenuta = (broj: number, x = 0, y = 0) => `rotateX(-16deg) rotateY(20deg) rotateX(${OKRET[broj]![0] + x}deg) rotateY(${OKRET[broj]![1] + y}deg)`;

export const BACANJE_MS = { covjek: 620, racunar: 460, udarac: 900 } as const;

export class Kocka {
  readonly el = document.createElement('div');
  private readonly tijelo = document.createElement('div');

  constructor(private readonly ritam: Ritam) {
    this.el.className = 'nlj-kocka';
    this.tijelo.innerHTML = [1, 2, 3, 4, 5, 6].map((n) => `<i>${TACKE[n]!.map((t) => `<u style="grid-area:${Math.ceil(t / 3)}/${((t - 1) % 3) + 1}"></u>`).join('')}</i>`).join('');
    this.el.append(this.tijelo);
    this.pokazi(6);
  }

  pokazi(broj: number) {
    const t = okrenuta(broj), m = new DOMMatrix(t);
    this.tijelo.style.transform = t;
    this.el.setAttribute('aria-label', `Kocka: ${broj}`);
    // ploha je svjetlija što je više okrenuta svjetlu (gore lijevo, prema igraču)
    [...this.tijelo.children].forEach((e, n) => {
      const [x, y, z] = PLOHE[n]!, p = m.transformPoint(new DOMPoint(x, y, z)), svjetlo = Math.max(0, -p.x * 0.12 - p.y * 0.62 + p.z * 0.78);
      (e as HTMLElement).style.background = `color-mix(in srgb, #fff ${Math.round(Math.min(1, 0.32 + svjetlo) * 100)}%, #8d86ad)`;
    });
  }

  baci(broj: number, kako: keyof typeof BACANJE_MS): Promise<void> {
    this.pokazi(broj);
    const kadrovi = kako === 'udarac'
      ? [
        { transform: `translateY(0) ${okrenuta(broj, 900, 720)}` },
        { transform: `translateY(-170px) ${okrenuta(broj, 540, 420)}`, offset: 0.42 },
        { transform: `translateY(6px) ${okrenuta(broj, 120, 90)}`, offset: 0.8 },
        { transform: `translateY(-14px) ${okrenuta(broj, 40, 30)}`, offset: 0.9 },
        { transform: `translateY(0) ${okrenuta(broj)}` },
      ]
      : [
        { transform: `translate(-150px, -30px) ${okrenuta(broj, 640, -540)}` },
        { transform: `translate(0, -34px) ${okrenuta(broj, 230, -200)}`, offset: 0.55 },
        { transform: `translate(6px, 4px) ${okrenuta(broj, 60, -50)}`, offset: 0.78 },
        { transform: `translate(0, 0) ${okrenuta(broj)}` },
      ];
    return this.ritam.pokret(this.tijelo, kadrovi, BACANJE_MS[kako], 'cubic-bezier(.3,.6,.4,1)');
  }
}
