// Šta se mjeri i dokle treba stići (docs/plan-100x.md). Manje je uvijek bolje.
//   sto   – cilj je 100 puta manje nego na početku;
//   brze  – 100x tu nije moguće, pa je cilj konkretan broj;
//   cuvaj – već je dobro: ne smije se primjetno pokvariti.
export const MJERE = [
  { id: 'slagalica.rijec', dio: 'baza', vrsta: 'sto', naziv: 'Slagalica: kraj runde „riječ“ (baza)', jed: 'ms' },
  { id: 'blockblast.trojka', dio: 'logika', vrsta: 'sto', naziv: 'Block Blast: nova tri komada (p95)', jed: 'ms' },
  { id: 'mir.blockblast', dio: 'preglednik', vrsta: 'sto', naziv: 'Block Blast: crtanja dok tabla miruje', jed: '/s' },
  { id: 'mir.cuvari-pauza', dio: 'preglednik', vrsta: 'sto', naziv: 'Čuvari čaršije: crtanja u pauzi', jed: '/s' },
  { id: 'mir.ludispust-ploca', dio: 'preglednik', vrsta: 'sto', naziv: 'Ludi spust: crtanja iza ploče na kraju', jed: '/s' },
  { id: 'blockescape.zaledi', dio: 'preglednik', vrsta: 'sto', naziv: 'Block Escape: ekran zaleđen dok se traži savjet', jed: 'ms' },

  { id: 'slagalica.slova', dio: 'baza', vrsta: 'brze', cilj: 3, naziv: 'Slagalica: nova slova (baza)', jed: 'ms' },
  { id: 'ucitavanje.prvikadar', dio: 'preglednik', vrsta: 'brze', cilj: 800, naziv: 'Spor telefon: prvo što se vidi', jed: 'ms' },
  { id: 'ucitavanje.pocetna', dio: 'preglednik', vrsta: 'brze', cilj: 1700, naziv: 'Spor telefon: početna spremna', jed: 'ms' },
  { id: 'ucitavanje.cuvari', dio: 'preglednik', vrsta: 'brze', cilj: 3000, naziv: 'Spor telefon: Čuvari čaršije spremni', jed: 'ms' },
  { id: 'ucitavanje.ludispust', dio: 'preglednik', vrsta: 'brze', cilj: 3000, naziv: 'Spor telefon: Ludi spust spreman', jed: 'ms' },
  { id: 'ucitavanje.salter', dio: 'preglednik', vrsta: 'brze', cilj: 4000, naziv: 'Spor telefon: Šalter spreman', jed: 'ms' },
  { id: 'mir.blockescape-mapa', dio: 'preglednik', vrsta: 'brze', cilj: 20, naziv: 'Block Escape: posao procesora na mapi', jed: 'ms/s' },
  { id: 'mir.ludispust-mapa', dio: 'preglednik', vrsta: 'brze', cilj: 20, naziv: 'Ludi spust: posao procesora na mapi', jed: 'ms/s' },
  { id: 'mir.cuvari-priprema', dio: 'preglednik', vrsta: 'brze', cilj: 600, naziv: 'Čuvari čaršije: crtanja između talasa', jed: '/s' },
  { id: 'mir.salter-list', dio: 'preglednik', vrsta: 'brze', cilj: 100, naziv: 'Šalter: crtanja iza otvorenog lista', jed: '/s' },

  { id: 'ucitavanje.blockescape', dio: 'preglednik', vrsta: 'cuvaj', naziv: 'Spor telefon: Block Escape spreman', jed: 'ms' },
  { id: 'baza100.pocetna', dio: 'baza', vrsta: 'cuvaj', naziv: '100x više igrača: upiti za početnu', jed: 'ms' },
  { id: 'baza100.provjera', dio: 'baza', vrsta: 'cuvaj', naziv: '100x više igrača: provjera znački', jed: 'ms' },
  { id: 'baza100.lista', dio: 'baza', vrsta: 'cuvaj', naziv: '100x više igrača: rang-lista', jed: 'ms' },
  { id: 'blockescape.savjet', dio: 'logika', vrsta: 'cuvaj', naziv: 'Block Escape: traženje savjeta (p95)', jed: 'ms' },
  { id: 'sudoku.savjet', dio: 'logika', vrsta: 'cuvaj', naziv: 'Sudoku: savjet (p99)', jed: 'ms' },
  { id: 'cuvari.korak', dio: 'logika', vrsta: 'cuvaj', naziv: 'Čuvari čaršije: korak u talasu 80 (p99)', jed: 'ms' },
  { id: 'mir.soliter', dio: 'preglednik', vrsta: 'cuvaj', naziv: 'Soliter: crtanja dok miruje', jed: '/s' },
  { id: 'mir.sudoku', dio: 'preglednik', vrsta: 'cuvaj', naziv: 'Sudoku: crtanja dok miruje', jed: '/s' },
];
