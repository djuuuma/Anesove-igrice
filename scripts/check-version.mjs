// Provjera prije svakog commita (.githooks/pre-commit) i spajanja (.githooks/pre-merge-commit):
// - grane zadataka igra/* i claude/* (cloud sesije): verzija i CHANGELOG.md se ne smiju mijenjati
//   (upisuju se pri spajanju), pa na njima može biti koliko god malih commita;
// - zadatak ulazi u development s „git merge --no-ff“: svi njegovi commiti ostaju u historiji, a
//   verziju dobija commit spajanja. „git merge --squash“ se odbija jer ih sabije u jedan;
// - main: direktan commit nije dozvoljen;
// - development i ostale grane: svaki commit mora povećati verziju u package.json za tačno
//   jedan korak (patch, minor ili major) i upisati tu verziju u CHANGELOG.md;
//   izuzetak je commit koji mijenja samo TODO.md (spisak zadataka): on ostaje bez nove verzije.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

function git(...args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

function fail(msg) {
  console.error(`\n✖ Commit odbijen: ${msg}\n`);
  console.error('  Povećaj verziju, npr.:  npm version patch --no-git-tag-version');
  console.error('  (ili minor / major), upiši promjene u CHANGELOG.md pod novom verzijom');
  console.error('  i dodaj oba fajla u commit (git add package.json package-lock.json CHANGELOG.md).\n');
  process.exit(1);
}

const parse = (v) => {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v ?? '');
  return m ? m.slice(1).map(Number) : null;
};

// Prvi commit u repozitoriju — ne provjeravamo.
if (!git('rev-parse', '--verify', 'HEAD')) process.exit(0);

const gitDir = git('rev-parse', '--git-dir')?.trim();
const branch = git('rev-parse', '--abbrev-ref', 'HEAD')?.trim();

// Spajanje: provjerava se samo zadatak koji ulazi u development. Grana koja preuzima development
// i development koji sustiže već objavljeno stanje (git pull) prolaze bez nove verzije.
// Dok „git merge“ sam pravi commit, MERGE_HEAD još ne postoji, pa se grana čita iz GITHEAD_<sha>.
const mergeHeads = existsSync(`${gitDir}/MERGE_HEAD`)
  ? readFileSync(`${gitDir}/MERGE_HEAD`, 'utf8').split('\n').filter(Boolean)
  : Object.keys(process.env).filter((k) => k.startsWith('GITHEAD_')).map((k) => k.slice('GITHEAD_'.length));
if (mergeHeads.length || process.argv[2] === 'merge') {
  const objavljeno = (sha) =>
    ['main', 'origin/main', 'origin/development'].some(
      (ref) => git('merge-base', '--is-ancestor', sha, ref) !== null,
    );
  if (branch !== 'development' || mergeHeads.every(objavljeno)) process.exit(0);
}

// Na main se ne commita direktno: radi se na grani development, a main dobija promjene spajanjem.
if (branch === 'main') {
  console.error('\n✖ Commit odbijen: na granu main se ne commita direktno.');
  console.error('  Prebaci se na development (git switch development), commitaj tamo,');
  console.error('  pa kad je spremno za izdavanje spoji u main (vidi README → Grane).\n');
  process.exit(1);
}

// Commit koji tek uvodi evidenciju (CHANGELOG.md još ne postoji u HEAD) — dozvoljen bez povećanja.
if (git('cat-file', '-e', 'HEAD:CHANGELOG.md') === null) process.exit(0);

// Grana jednog zadatka: verzija se određuje tek pri spajanju u development (merge --no-ff),
// inače bi paralelne grane uzele isti broj. Ostatak package.json (paketi) smije se mijenjati.
if (/^(igra|claude)\//.test(branch ?? '')) {
  const versions = (rev) =>
    ['package.json', 'package-lock.json'].map((file) => {
      const json = JSON.parse(git('show', `${rev}:${file}`) ?? '{}');
      return [json.version, json.packages?.['']?.version];
    });
  const changed = [];
  if (JSON.stringify(versions('HEAD')) !== JSON.stringify(versions(''))) changed.push('verzija');
  if (git('rev-parse', 'HEAD:CHANGELOG.md') !== git('rev-parse', ':CHANGELOG.md')) changed.push('CHANGELOG.md');
  if (changed.length) {
    console.error(`\n✖ Commit odbijen: na grani ${branch} se ne mijenja: ${changed.join(', ')}.`);
    console.error('  Verzija i CHANGELOG se upisuju tek pri spajanju u development (vidi README → Grane).\n');
    process.exit(1);
  }
  console.log(`✔ ${branch}: verzija se upisuje pri spajanju u development`);
  process.exit(0);
}

// Squash bi od svih commita zadatka napravio jedan.
if (branch === 'development' && existsSync(`${gitDir}/SQUASH_MSG`)) {
  console.error('\n✖ Commit odbijen: zadatak se ne spaja sa --squash, jer od svih commita ostane jedan.');
  console.error('  Vrati se na čisto (git reset --hard, dok nema drugih necommitanih promjena) i spoji s:');
  console.error('  git merge --no-ff --no-commit <grana>   (vidi README → Grane)\n');
  process.exit(1);
}

// Commit koji mijenja samo TODO.md (npr. nova stavka na spisku zadataka) ne dobija novu verziju.
const stagedFiles = (git('diff', '--cached', '--name-only') ?? '').split('\n').filter(Boolean);
if (stagedFiles.length === 1 && stagedFiles[0] === 'TODO.md') {
  console.log('✔ Samo TODO.md: verzija se ne mijenja');
  process.exit(0);
}

const oldVersion = JSON.parse(git('show', 'HEAD:package.json') ?? '{}').version;
const staged = git('show', ':package.json');
if (!staged) fail('package.json nije u commitu.');
const newVersion = JSON.parse(staged).version;

const o = parse(oldVersion);
const n = parse(newVersion);
if (!o || !n) fail(`verzija mora biti oblika X.Y.Z (sada "${newVersion}").`);

const [M, m, p] = o;
const allowed = [
  `${M + 1}.0.0`, // veliki update
  `${M}.${m + 1}.0`, // nova mogućnost
  `${M}.${m}.${p + 1}`, // sitna promjena / popravka
];
if (newVersion === oldVersion) fail(`verzija nije promijenjena (i dalje ${oldVersion}).`);
if (!allowed.includes(newVersion)) {
  fail(`verzija ${oldVersion} → ${newVersion} nije povećanje za jedan korak. Dozvoljeno: ${allowed.join(', ')}.`);
}

const lock = git('show', ':package-lock.json');
if (lock && JSON.parse(lock).version !== newVersion) {
  fail(`package-lock.json još ima staru verziju (pokreni npm install ili npm version).`);
}

const changelog = git('show', ':CHANGELOG.md') ?? '';
if (!changelog.includes(`## [${newVersion}]`)) {
  fail(`CHANGELOG.md nema zapis "## [${newVersion}]".`);
}

console.log(`✔ Verzija ${oldVersion} → ${newVersion}`);
