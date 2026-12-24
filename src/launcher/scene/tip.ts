/** Mala scena igre na početnom ekranu (docs/plan-pocetna.md §3a). Slike su naš stalni SVG tekst. */
export interface ScenaIgre {
  /** Ime u dva reda, ako u jednom ne stane iznad junaka. */
  redovi?: readonly string[];
  /** Boja lijevo gore, desno dole i donja ivica pločice. */
  a: string;
  b: string;
  rub: string;
  /** viewBox 0 0 165 112, poravnato uz desni donji ugao; lijevo i gore smije preko ivice. */
  pozadina: string;
  /**
   * Junak, viewBox 0 0 104 126: viri 14 jedinica preko gornje ivice. Klase `r-…` nose radnju
   * (pocetna.css), koja traje do 1,1 s i pusti se kad pločica dobije klasu `zivi`.
   */
  junak: string;
}
