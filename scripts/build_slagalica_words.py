"""Gradi čist spisak riječi za mini-igru Slagalica.

Ulaz (nije u gitu, vidi .gitignore):
  scripts/data/rjecnik.json           — OCR iz Rječnika bosanskog jezika (parse_dictionary.py)
  scripts/data/hunspell/bs_BA.dic/.aff — LibreOffice bosanski hunspell (GPL/LGPL/MPL),
                                        samo za provjeru, ne ide u aplikaciju
  scripts/data/slagalica-blokirane.txt — vulgarne riječi / korijeni koji se izbacuju

Izlaz:
  scripts/data/slagalica-rijeci.txt     — konačan spisak, izvor istine. Jedna riječ po liniji;
                                          „*“ iza riječi = smije je dati računar (osnovni oblik
                                          potvrđen hunspellom). Igrači smiju SVE riječi: osnovne
                                          oblike iz rječnika i sve oblike iz hunspella (kuće, kući…).
  scripts/data/slagalica-tezine.json    — učestalost svake od 30 pločica (za generator slova)
  scripts/data/slagalica-izvjestaj.md   — šta je izbačeno / popravljeno, s uzorcima
  supabase/seed/slagalica_words.csv    — isto za uvoz kroz Table Editor (word, computer)
  supabase/seed/slagalica_words_N.sql  — insert u public.slagalica_words, u dijelovima

Pokretanje:  python -I scripts/build_slagalica_words.py
"""

import collections
import json
import os
import random
import re
import sys

sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'scripts', 'data')
SRC_JSON = os.path.join(DATA, 'rjecnik.json')
HUN_DIC = os.path.join(DATA, 'hunspell', 'bs_BA.dic')
HUN_AFF = os.path.join(DATA, 'hunspell', 'bs_BA.aff')
BLOCKLIST = os.path.join(DATA, 'slagalica-blokirane.txt')
OUT_WORDS = os.path.join(DATA, 'slagalica-rijeci.txt')
OUT_WEIGHTS = os.path.join(DATA, 'slagalica-tezine.json')
OUT_REPORT = os.path.join(DATA, 'slagalica-izvjestaj.md')
SEED_DIR = os.path.join(ROOT, 'supabase', 'seed')
SEED_CHUNK = 25000

MIN_TILES = 3
MAX_TILES = 12

# Bosanska latinica: 30 slova, dž/lj/nj su jedna pločica.
ALPHABET = ['a', 'b', 'c', 'č', 'ć', 'd', 'dž', 'đ', 'e', 'f', 'g', 'h', 'i', 'j', 'k',
            'l', 'lj', 'm', 'n', 'nj', 'o', 'p', 'r', 's', 'š', 't', 'u', 'v', 'z', 'ž']
LETTERS = set(''.join(ALPHABET))
VOWELS = set('aeiou')
CONSONANTS = LETTERS - VOWELS


def split_tiles(word):
    """Rastavi riječ na pločice; dž, lj, nj se uzimaju kao jedno slovo."""
    out, i = [], 0
    while i < len(word):
        if word[i:i + 2] in ('dž', 'lj', 'nj'):
            out.append(word[i:i + 2])
            i += 2
        else:
            out.append(word[i])
            i += 1
    return out


# ---------------------------------------------------------------- hunspell

def load_hunspell():
    """Vrati (lemme, svi oblici). Proširuje samo SFX pravila (PFX u bs_BA nema)."""
    aff = open(HUN_AFF, encoding='iso-8859-2').read().splitlines()
    rules = collections.defaultdict(list)
    for line in aff:
        parts = line.split()
        if len(parts) >= 5 and parts[0] == 'SFX':
            flag, strip, add, cond = parts[1], parts[2], parts[3], parts[4]
            strip = '' if strip == '0' else strip
            add = '' if add == '0' else add.split('/')[0]
            rules[flag].append((strip, add, re.compile('(?:' + cond + ')$')))
    lemmas, forms = set(), set()
    for line in open(HUN_DIC, encoding='iso-8859-2').read().splitlines()[1:]:
        if not line.strip():
            continue
        stem, _, flags = line.strip().partition('/')
        if stem[:1].isupper():
            continue  # vlastita imena
        lemmas.add(stem)
        forms.add(stem)
        for flag in flags:
            for strip, add, cond in rules.get(flag, ()):
                if cond.search(stem) and stem.endswith(strip):
                    forms.add(stem[:len(stem) - len(strip)] + add)
    return lemmas, forms


# ---------------------------------------------------------------- OCR heuristike

# Obrasci koji u bosanskom gotovo nikad ne postoje, a tipični su za OCR (i→l, đ, duple...).
SUSPICIOUS = [
    (re.compile(r'(skl|čkl|ckl|nl|lk|ijl|nlk|vl|tl)$'), 'kraj tipičan za OCR (i→l)'),
    (re.compile(r'ii|uu|aa(?!r)|ee|oo'), 'dvostruki samoglasnik'),
    (re.compile(r'([bcčćdđfghjkmnprsštvzž])\1'), 'udvojen suglasnik'),
    (re.compile(r'đ(?![aeiouv])'), 'đ ispred suglasnika'),
    (re.compile(r'(lj|nj|j)j'), 'jj / ljj'),
    (re.compile(r'^[^aeiour]+$'), 'nema samoglasnika'),
]

# Zamjene koje OCR često pravi; pokušavaju se da se riječ popravi prema hunspellu.
OCR_SWAPS = [('l', 'i'), ('i', 'l'), ('đ', 'e'), ('đ', 'o'), ('đ', 'd'), ('č', 'e'),
             ('b', 'o'), ('ii', 'i'), ('ii', 'ij'), ('ii', 'il'), ('rn', 'm'), ('m', 'rn'),
             ('c', 'e'), ('e', 'c'), ('t', 'i'), ('f', 'i'), ('h', 'b'), ('lj', 'ij')]


def suspicion(word):
    why = [why for rx, why in SUSPICIOUS if rx.search(word)]
    run = 0
    for t in split_tiles(word):
        run = 0 if t in VOWELS or t == 'r' else run + 1  # slogotvorno r je kao samoglasnik
        if run >= 5:
            why.append('5+ suglasnika zaredom')
            break
    return why


def repair_candidates(word):
    for a, b in OCR_SWAPS:
        start = 0
        while True:
            pos = word.find(a, start)
            if pos < 0:
                break
            yield word[:pos] + b + word[pos + len(a):]
            start = pos + 1


def trigrams(word):
    w = '^' + word + '$'
    return {w[i:i + 3] for i in range(len(w) - 2)}


# ---------------------------------------------------------------- glavno

def load_candidates():
    """Sve riječi iz rječnika (glavna + varijante), bez 'se', samo slova."""
    entries = json.load(open(SRC_JSON, encoding='utf-8'))
    seen = collections.OrderedDict()
    rejected_chars = []
    for e in entries:
        raw = [e.get('rijec') or ''] + list(e.get('varijante') or [])
        for w in raw:
            w = w.strip().lower()
            w = re.sub(r'\s+se$', '', w)
            if not w:
                continue
            if not all(c in LETTERS for c in w):
                rejected_chars.append(w)
                continue
            seen.setdefault(w, None)
    return list(seen), rejected_chars


def load_blocklist():
    if not os.path.exists(BLOCKLIST):
        return []
    rules = []
    for line in open(BLOCKLIST, encoding='utf-8'):
        line = line.split('#')[0].strip().lower()
        if line.startswith('*'):
            rules.append(('contains', line[1:]))
        elif line:
            rules.append(('starts', line))
    return rules


def is_blocked(word, rules):
    return any(word.startswith(r) if kind == 'starts' else r in word for kind, r in rules)


def main():
    random.seed(12)
    lemmas, forms = load_hunspell()
    print(f'hunspell: {len(lemmas)} lema, {len(forms)} oblika')

    # Trigrami iz hunspell oblika: riječ s trigramom koji se nigdje ne javlja je sumnjiva.
    tri_ok = collections.Counter()
    for f in forms:
        tri_ok.update(trigrams(f))

    candidates, rejected_chars = load_candidates()
    blocked_roots = load_blocklist()
    print(f'kandidata: {len(candidates)} (+{len(rejected_chars)} s nedozvoljenim znakovima)')

    kept = {}             # riječ -> razlog
    dropped = collections.defaultdict(list)
    repaired = []         # (staro, novo)

    for w in candidates:
        n = len(split_tiles(w))
        if n < MIN_TILES or n > MAX_TILES:
            dropped['dužina izvan 3–12 slova'].append(w)
            continue
        if is_blocked(w, blocked_roots):
            dropped['blokirana (vulgarna) riječ'].append(w)
            continue
        if w in lemmas or w in forms:
            kept[w] = 'hunspell'
            continue
        fix = next((c for c in repair_candidates(w) if c in lemmas), None)
        why = suspicion(w)
        rare_tri = [t for t in trigrams(w) if tri_ok[t] == 0]
        if fix and (why or rare_tri):
            repaired.append((w, fix))
            kept.setdefault(fix, 'popravljeno')
            continue
        if why:
            dropped['OCR: ' + why[0]].append(w)
            continue
        if len(rare_tri) >= 2:
            dropped['nepoznata kombinacija slova'].append(w)
            continue
        kept[w] = 'nepotvrđeno'

    # Ostali oblici (padeži, glagolski oblici…) iz hunspella: samo za igrače, ne za računar.
    lemma_count = len(kept)
    for f in forms:
        if f in kept or not all(c in LETTERS for c in f):
            continue
        if not (MIN_TILES <= len(split_tiles(f)) <= MAX_TILES) or is_blocked(f, blocked_roots):
            continue
        kept[f] = 'oblik'
    print(f'osnovnih oblika: {lemma_count}, dodano oblika iz hunspella: {len(kept) - lemma_count}')

    words = sorted(kept, key=lambda w: (ALPHABET_KEY(w)))
    by_reason = collections.Counter(kept.values())
    print(f'zadržano: {len(words)}  {dict(by_reason)}')
    print(f'popravljeno: {len(repaired)}')
    for reason, ws in sorted(dropped.items(), key=lambda x: -len(x[1])):
        print(f'  izbačeno {len(ws):6}  {reason}')

    computer = {w for w in words if kept[w] in ('hunspell', 'popravljeno')}
    lemmas_kept = [w for w in words if kept[w] != 'oblik']
    write_words(words, computer)
    write_weights(lemmas_kept)
    write_seed(words, computer)
    write_report(words, kept, dropped, repaired, rejected_chars)


ORDER = {t: i for i, t in enumerate(ALPHABET)}


def ALPHABET_KEY(w):
    return [ORDER[t] for t in split_tiles(w)]


def write_words(words, computer):
    # Format: riječ, a iza nje „*“ ako je smije dati računar.
    with open(OUT_WORDS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(w + ('*' if w in computer else '') for w in words) + '\n')


def write_weights(words):
    cnt = collections.Counter(t for w in words for t in split_tiles(w))
    total = sum(cnt.values())
    weights = {t: round(1000 * cnt[t] / total, 1) for t in ALPHABET}
    with open(OUT_WEIGHTS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(weights, f, ensure_ascii=False, indent=2)
        f.write('\n')


def write_seed(words, computer):
    os.makedirs(SEED_DIR, exist_ok=True)
    for old in os.listdir(SEED_DIR):
        if old.startswith('slagalica_words_') and old.endswith('.sql'):
            os.remove(os.path.join(SEED_DIR, old))
    parts = [words[i:i + SEED_CHUNK] for i in range(0, len(words), SEED_CHUNK)]
    for i, part in enumerate(parts, 1):
        path = os.path.join(SEED_DIR, f'slagalica_words_{i}.sql')
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(f'-- Slagalica: rječnik, dio {i}/{len(parts)}. Generisano skriptom\n')
            f.write('-- scripts/build_slagalica_words.py — ne mijenjaj ručno.\n')
            f.write('-- Pokreni nakon migracije 0007_slagalica.sql, sve dijelove redom.\n\n')
            f.write('insert into public.slagalica_words (word, computer) values\n')
            f.write(',\n'.join(f"('{w}', {'true' if w in computer else 'false'})" for w in part))
            f.write('\non conflict (word) do nothing;\n')
    # Isto kao CSV za Table Editor → Import data from CSV (kolone word, computer).
    with open(os.path.join(SEED_DIR, 'slagalica_words.csv'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('word,computer\n')
        f.write(''.join(f"{w},{'true' if w in computer else 'false'}\n" for w in words))


def write_report(words, kept, dropped, repaired, rejected_chars):
    lens = collections.Counter(len(split_tiles(w)) for w in words)
    unconfirmed = [w for w in words if kept[w] == 'nepotvrđeno']
    lines = ['# Slagalica — izvještaj čišćenja rječnika', '',
             'Generisano skriptom `scripts/build_slagalica_words.py`.', '',
             f'- Ukupno riječi za igrače: **{len(words)}** (osnovni oblici + oblici iz hunspella)',
             f'- Smije dati računar (osnovni oblik, potvrđen): '
             f'**{sum(1 for v in kept.values() if v in ("hunspell", "popravljeno"))}**',
             f'- Oblici iz hunspella (samo igrači): {sum(1 for v in kept.values() if v == "oblik")}',
             '', 'Osnovni oblici iz rječnika:',
             f'  - potvrđeno hunspellom: {sum(1 for v in kept.values() if v == "hunspell")}',
             f'  - popravljeno OCR greškom: {sum(1 for v in kept.values() if v == "popravljeno")}',
             f'  - nepotvrđeno (nije u hunspellu, ali izgleda ispravno): {len(unconfirmed)}',
             f'- Fraze / znakovi izvan abecede (preskočeno): {len(rejected_chars)}',
             '', '## Dužine (u slovima, dž/lj/nj = 1)', '',
             ' · '.join(f'{n}: {lens[n]}' for n in sorted(lens)), '',
             '## Izbačeno', '']
    for reason, ws in sorted(dropped.items(), key=lambda x: -len(x[1])):
        sample = random.sample(ws, min(25, len(ws)))
        lines.append(f'### {reason} — {len(ws)}')
        lines.append('')
        lines.append(', '.join(sorted(sample)))
        lines.append('')
    lines += ['## Popravljeno (uzorak 60)', '',
              ', '.join(f'{a} → {b}' for a, b in random.sample(repaired, min(60, len(repaired)))),
              '', '## Nepotvrđeno, zadržano (uzorak 200 — provjeri ima li smeća)', '',
              ', '.join(sorted(random.sample(unconfirmed, min(200, len(unconfirmed))))), '',
              '## Oblici iz hunspella (uzorak 100)', '',
              ', '.join(sorted(random.sample(sorted(w for w in words if kept[w] == 'oblik'),
                                             100))), '']
    with open(OUT_REPORT, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines))


if __name__ == '__main__':
    main()
