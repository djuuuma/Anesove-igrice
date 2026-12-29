/**
 * Materijali okvira, nacrtani jednom na platnu (bez slika u paketu) i dati CSS-u kao varijable:
 * `--sa-drvo` (lakirani orah), `--sa-vlakna` (papir i karton, neutralno, množi se bojom),
 * `--sa-cetka` (brušeni mesing) i `--sa-istrosen` (maska za otisak pečata).
 */
const slucajno = (sjeme: number) => () => {
  sjeme = (sjeme * 16807) % 2147483647;
  return sjeme / 2147483647;
};

function slika(w: number, h: number, crtaj: (g: CanvasRenderingContext2D, r: () => number) => void, png = false): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return 'none';
  crtaj(g, slucajno(w * 31 + h * 7 + 11));
  // Kratka blob adresa umjesto duge data: adrese, koju bi svaki preračun stila iznova čitao.
  const [vrsta, tijelo] = (png ? c.toDataURL() : c.toDataURL('image/jpeg', 0.86)).split(';base64,') as [string, string];
  const bajtovi = Uint8Array.from(atob(tijelo), (z) => z.charCodeAt(0));
  return `url(${URL.createObjectURL(new Blob([bajtovi], { type: vrsta.slice(5) }))})`;
}

const NACRTI: Readonly<Record<string, () => string>> = {
  '--sa-drvo': () => slika(620, 180, (g, r) => {
    g.fillStyle = '#5a3823';
    g.fillRect(0, 0, 620, 180);
    // Široke tamne i svijetle pruge, pa sitne godine koje talasaju oko dva čvora.
    const cvor = [[170, 62, 34], [470, 128, 46]] as const;
    const y = (x: number, y0: number) => {
      let v = y0 + Math.sin(x * 0.011 + y0 * 0.05) * 5 + Math.sin(x * 0.031 + y0) * 1.3;
      for (const [cx, cy, s] of cvor) v += Math.sign(y0 - cy || 1) * 13 * Math.exp(-(((x - cx) / s) ** 2) - ((y0 - cy) / 26) ** 2);
      return v;
    };
    for (let i = 0; i < 230; i++) {
      const y0 = r() * 200 - 10;
      const tamno = r() < 0.62;
      g.strokeStyle = tamno ? `rgba(33,15,6,${0.07 + r() * 0.24})` : `rgba(214,150,92,${0.04 + r() * 0.13})`;
      g.lineWidth = r() < 0.12 ? 3 + r() * 5 : 0.5 + r() * 1.3;
      g.beginPath();
      for (let x = -4; x <= 624; x += 7) g.lineTo(x, y(x, y0));
      g.stroke();
    }
    for (const [cx, cy, s] of cvor)
      for (let k = 5; k > 0; k--) {
        g.strokeStyle = `rgba(28,11,4,${0.16 + k * 0.05})`;
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(cx, cy, (s * k) / 9, k * 1.5, 0.06, 0, 7);
        g.stroke();
      }
    // Pore: kratke tamne crtice duž drveta.
    g.fillStyle = 'rgba(20,8,3,.4)';
    for (let i = 0; i < 900; i++) g.fillRect(r() * 620, r() * 180, 2 + r() * 7, 0.7);
  }),

  '--sa-vlakna': () => slika(300, 300, (g, r) => {
    g.fillStyle = '#f6f3ee';
    g.fillRect(0, 0, 300, 300);
    for (let i = 0; i < 1500; i++) {
      const a = r() * 6.28;
      const x = r() * 300;
      const y = r() * 300;
      const l = 2 + r() * 9;
      g.strokeStyle = r() < 0.55 ? `rgba(92,66,38,${0.03 + r() * 0.1})` : `rgba(255,255,255,${0.2 + r() * 0.5})`;
      g.lineWidth = 0.4 + r() * 0.6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.6) * l * 1.6, y + Math.sin(a + 0.6) * l * 1.6);
      g.stroke();
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(80,55,30,${r() * 0.13})`;
      g.fillRect(r() * 300, r() * 300, 0.6 + r(), 0.6 + r());
    }
  }),

  '--sa-cetka': () => slika(300, 60, (g, r) => {
    g.fillStyle = '#d9d4c8';
    g.fillRect(0, 0, 300, 60);
    for (let i = 0; i < 520; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(60,38,8,${r() * 0.13})` : `rgba(255,252,240,${r() * 0.34})`;
      g.fillRect(r() * 300 - 40, r() * 60, 30 + r() * 170, 0.5 + r() * 0.7);
    }
  }),

  '--sa-istrosen': () => slika(
    160, 160,
    (g, r) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 160, 160);
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 620; i++) {
        g.globalAlpha = 0.1 + r() * 0.6;
        g.beginPath();
        g.arc(r() * 160, r() * 160, 0.3 + r() * 1.5, 0, 7);
        g.fill();
      }
      // Jedna strana je slabije pritisnuta.
      const s = g.createLinearGradient(0, 20, 160, 140);
      s.addColorStop(0, 'rgba(0,0,0,.42)');
      s.addColorStop(0.45, 'rgba(0,0,0,0)');
      g.globalAlpha = 1;
      g.fillStyle = s;
      g.fillRect(0, 0, 160, 160);
    },
    true,
  ),
};

const gotovo = new Map<string, string>();

/**
 * Prvi put crtanje traje i 170 ms na telefonu, pa uz `poKomad` svaka slika ide u svoj zadatak (okvir se pravi ispod
 * uvoda launchera, gdje se to ne vidi).
 */
export function postaviMaterijale(e: HTMLElement, poKomad = false): void {
  for (const [ime, crtaj] of Object.entries(NACRTI)) {
    const nova = !gotovo.has(ime);
    if (nova) gotovo.set(ime, crtaj());
    e.style.setProperty(ime, gotovo.get(ime)!);
    if (nova && poKomad) return void setTimeout(() => postaviMaterijale(e, true));
  }
}
