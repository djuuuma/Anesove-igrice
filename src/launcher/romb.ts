/** Romb s bosanskog ćilima, 9×9 niti; svaki red niti ima `--r` da se može tkati red po red. */
const NITI = ['#efe3c8', '#b3392f', '#d8a13a', '#2f4a7a', '#b3392f'];

export function rombNiti(): string {
  let r = '';
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 9; x++) {
      const d = Math.abs(x - 4) + Math.abs(y - 4);
      if (d <= 4) r += `<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${NITI[d]}" style="--r:${y}"/>`;
    }
  }
  return r;
}
