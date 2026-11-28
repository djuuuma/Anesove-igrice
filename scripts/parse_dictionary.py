import pymupdf
import re
import json
import time
import os

PDF_PATH = r'scripts/data/Rječnik bosanskog jezika - Institut za jezik Sarajevo, 2007.pdf'
OUTPUT_JSON_PATH = r'scripts/data/rjecnik.json'

COL_BOUNDS = [
    (40, 210),    # col 0
    (210, 460),   # col 1
    (460, 680),   # col 2
    (680, 950)    # col 3
]

COL_MARGINS = [
    (50, 95),     # col 0 margin
    (240, 275),   # col 1 margin
    (500, 545),   # col 2 margin
    (685, 725)    # col 3 margin
]

def get_col_idx(x):
    for idx, (xmin, xmax) in enumerate(COL_BOUNDS):
        if xmin <= x < xmax:
            return idx
    return 3 if x >= 680 else 0

def is_col_margin(x, col_idx):
    cmin, cmax = COL_MARGINS[col_idx]
    return cmin <= x <= cmax

def clean_headword(hw):
    hw_str = hw.strip()
    
    # Check letter entries like "A a", "B b", "C c", "Č č", etc.
    m_single = re.match(r'^([A-Za-zČĆŽŠĐčćžšđ])\s+\1$', hw_str, re.I)
    if m_single:
        letter = m_single.group(1).lower()
        return {
            "rijec": letter,
            "odrednica": hw_str,
            "varijante": None,
            "homonim": None,
            "povratni": None
        }

    # Extract homonym number e.g. baba1 -> 1, baba
    m_hom = re.search(r'(\d+)$', hw_str)
    homonym = int(m_hom.group(1)) if m_hom else None
    base_hw = re.sub(r'\d+$', '', hw_str).strip()
    
    # Check for reflexive verb marker (se)
    is_reflexive = bool(re.search(r'\(se\)', base_hw, re.I))
    clean_base = re.sub(r'\(se\)', '', base_hw).strip()
    
    # Split variants on / or , or ; or " i " or " ! "
    raw_tokens = re.split(r'[/,;]|(?:\s+i\s+)|(?:\s*!\s*)', clean_base)
    words = []
    for tok in raw_tokens:
        tok = tok.strip()
        if not tok:
            continue
        tok = tok.rstrip('!?.-')
        
        # Handle optional letter in parenthesis, e.g. afek(a)t -> afekt, afekat
        m_paren = re.search(r'(\w*)\((\w+)\)(\w*)', tok)
        if m_paren:
            w1 = m_paren.group(1) + m_paren.group(3)
            w2 = m_paren.group(1) + m_paren.group(2) + m_paren.group(3)
            if w1: words.append(w1)
            if w2: words.append(w2)
        else:
            # remove apostrophes / quotes if OCR artifact
            tok_clean = re.sub(r"['\"]", "", tok).strip()
            if tok_clean:
                words.append(tok_clean)
                
    # Deduplicate while preserving order (case-insensitive deduplication)
    unique_words = []
    seen = set()
    for w in words:
        wl = w.lower()
        if wl not in seen:
            seen.add(wl)
            unique_words.append(w)
            
    primary_word = unique_words[0] if unique_words else base_hw
    return {
        "rijec": primary_word,
        "odrednica": hw_str,
        "varijante": unique_words if len(unique_words) > 1 else None,
        "homonim": homonym,
        "povratni": is_reflexive if is_reflexive else None
    }

def join_definition_lines(lines):
    if not lines:
        return ""
    result = []
    for l in lines:
        l = l.strip()
        if not l:
            continue
        if not result:
            result.append(l)
        else:
            prev = result[-1]
            if prev.endswith('\xad'):
                result[-1] = prev[:-1] + l
            elif prev.endswith('-') and not prev.endswith(' -'):
                result[-1] = prev[:-1] + l
            else:
                result[-1] = prev + ' ' + l
    text = result[0] if result else ""
    text = text.replace('\xad', '')
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_dictionary():
    print(f"Opening PDF: {PDF_PATH}")
    t0 = time.time()
    doc = pymupdf.open(PDF_PATH)
    total_pages = len(doc)
    print(f"Total PDF pages: {total_pages}. Processing dictionary pages 4 to 660...")
    
    raw_entries = []
    cur_entry = None
    
    for pno in range(4, 661):
        if pno % 50 == 0 or pno == 660:
            elapsed = time.time() - t0
            print(f"  Processing page {pno}/660... ({elapsed:.1f}s elapsed, {len(raw_entries)} entries parsed so far)")
            
        page = doc[pno]
        d = page.get_text('dict')
        lines = []
        for b in d['blocks']:
            if 'lines' not in b:
                continue
            for l in b['lines']:
                # Skip running headers
                if l['bbox'][1] < 80:
                    continue
                x = l['bbox'][0]
                col = get_col_idx(x)
                lines.append((col, l['bbox'][1], x, l))
                
        # Sort lines by column, then vertical y position
        lines.sort(key=lambda item: (item[0], item[1]))
        
        for col, y, x, l in lines:
            spans = l['spans']
            if not spans:
                continue
                
            sp0 = spans[0]
            is_bold0 = 'bold' in sp0['font'].lower() and sp0['size'] < 14
            is_margin = is_col_margin(x, col)
            
            if is_bold0 and is_margin:
                # Start of a new headword line
                bold_parts = []
                rest_parts = []
                bold_phase = True
                
                # Check for connectors like "parobrod i parni brod"
                i = 0
                while i < len(spans):
                    s = spans[i]
                    is_b = 'bold' in s['font'].lower()
                    if bold_phase:
                        if is_b:
                            bold_parts.append(s['text'])
                            i += 1
                        else:
                            # Check if this is a short connector (' i ', ' / ', ', ') followed by bold
                            text_strip = s['text'].strip()
                            if text_strip in ['i', '/', ','] and i + 1 < len(spans) and 'bold' in spans[i+1]['font'].lower():
                                bold_parts.append(s['text'])
                                i += 1
                                bold_parts.append(spans[i]['text'])
                                i += 1
                            else:
                                bold_phase = False
                                rest_parts.append(s['text'])
                                i += 1
                    else:
                        rest_parts.append(s['text'])
                        i += 1
                        
                hw = ''.join(bold_parts).strip()
                rest = ''.join(rest_parts).strip()
                
                if cur_entry:
                    raw_entries.append(cur_entry)
                    
                cur_entry = {
                    'hw': hw,
                    'lines': [rest] if rest else []
                }
            else:
                # Continuation line
                if cur_entry is not None:
                    # If this line starts with bold but wasn't at margin (e.g. wrapped headword like '(se)')
                    if len(cur_entry['lines']) == 0 and 'bold' in sp0['font'].lower():
                        bold_parts = []
                        rest_parts = []
                        bold_phase = True
                        for s in spans:
                            if bold_phase and 'bold' in s['font'].lower():
                                bold_parts.append(s['text'])
                            else:
                                bold_phase = False
                                rest_parts.append(s['text'])
                        cur_entry['hw'] += ' ' + ''.join(bold_parts).strip()
                        rest = ''.join(rest_parts).strip()
                        if rest:
                            cur_entry['lines'].append(rest)
                    else:
                        line_text = ''.join(s['text'] for s in spans).strip()
                        if line_text:
                            cur_entry['lines'].append(line_text)
                            
    if cur_entry:
        raw_entries.append(cur_entry)
        
    print(f"Total raw entries extracted: {len(raw_entries)}. Finalizing JSON structure...")
    
    parsed_entries = []
    for item in raw_entries:
        hw = item['hw'].strip()
        if not hw:
            continue
        hw_info = clean_headword(hw)
        meaning = join_definition_lines(item['lines'])
        
        entry = {
            "rijec": hw_info["rijec"],
            "odrednica": hw_info["odrednica"]
        }
        if hw_info["varijante"]:
            entry["varijante"] = hw_info["varijante"]
        if hw_info["homonim"]:
            entry["homonim"] = hw_info["homonim"]
        if hw_info["povratni"]:
            entry["povratni"] = True
        entry["znacenje"] = meaning
        
        parsed_entries.append(entry)
        
    print(f"Writing {len(parsed_entries)} parsed entries to {OUTPUT_JSON_PATH}...")
    with open(OUTPUT_JSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(parsed_entries, f, ensure_ascii=False, indent=2)
        
    file_size_bytes = os.path.getsize(OUTPUT_JSON_PATH)
    file_size_mb = file_size_bytes / (1024 * 1024)
    total_time = time.time() - t0
    
    print("=" * 60)
    print(f"PARSING COMPLETE in {total_time:.1f} seconds!")
    print(f"Total entries: {len(parsed_entries)}")
    print(f"Output file: {OUTPUT_JSON_PATH} ({file_size_mb:.2f} MB)")
    print("=" * 60)
    
    # Print sample checks from beginning, middle, and end
    print("\nSample entry (first):")
    print(json.dumps(parsed_entries[0], ensure_ascii=False, indent=2))
    
    mid_idx = len(parsed_entries) // 2
    print(f"\nSample entry (middle, index {mid_idx}):")
    print(json.dumps(parsed_entries[mid_idx], ensure_ascii=False, indent=2))
    
    print("\nSample entry (last):")
    print(json.dumps(parsed_entries[-1], ensure_ascii=False, indent=2))

if __name__ == '__main__':
    parse_dictionary()
