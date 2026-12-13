#!/usr/bin/env python3
"""Надписания псалмов в английских переводах.
В английской традиции надписание не имеет номера и стоит в начале стиха 1; после перехода на еврейскую нумерацию
(где надписание — стих 1) оно оказалось в начале стиха 2, а стих 1 пустовал — глава «начиналась со 2-го стиха».
Здесь надписание отделяется в стих 1 (разрез по границе предложения, проверка по словарному сходству с оригиналом).
Переводы без надписаний (UKJV) получают надписание KJV. Связи слов обоих стихов строятся заново (lexalign),
в data/align и в исходной разметке (если указан каталог).
Запуск: python3 tools/fix_ps_titles.py [каталог исходного выравнивания]"""
import json, os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lexalign import align_verse, norm_key
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data') + '/'
BASE = sys.argv[1] if len(sys.argv) > 1 else None
idx = json.load(open(D + 'index.json'))
orig = json.load(open(D + 'orig/Ps.json', encoding='utf-8'))['chapters']
TW = re.compile(r'\b(psalm|song|maschil|maskil|michtam|miktam|prayer|musician|director|choirmaster|leader|david|korah|asaph|solomon|moses|heman|ethan|shiggaion|neginoth|sheminith|gittith|selah|instruments|tune|lily|lilies|jeduthun|mahalath|alamoth|muth|aijeleth|shushan|dove|ascents|degrees|sabbath|dedication|remembrance|thanksgiving|praise|instruction|memorial|teach)\b', re.I)
def hits(text, ws, t2s):
    S = {w[1] for w in ws if w[1]}; h = 0
    for tok in text.split():
        k = norm_key(tok); c = t2s.get(k)
        if c and len(k) >= 4 and any(x in S for x, _ in c[:3]): h += 1
    return h
def split_title(text, wa, wb, t2s):
    cuts = [m.end() for m in re.finditer(r'[.;:!?][’”"\')\]]*\s+', text)]
    best = None
    for p in cuts:
        a, b = text[:p].strip(), text[p:].strip()
        if len(a.split()) < 2 or len(b.split()) < 2: continue
        if not TW.search(a): continue
        sc = hits(a, wa, t2s) - hits(a, wb, t2s) + hits(b, wb, t2s) - hits(b, wa, t2s) - 0.15 * abs(len(a.split()) - 1.3 * len(wa))
        if best is None or sc > best[0]: best = (sc, a, b)
    return best
kjv_titles = {}
order = ['KJV'] + [t['id'] for t in idx['translations'] if t['lang'] == 'en' and t['id'] != 'KJV']
for tid in order:
    tp = f'{D}tr/{tid}/Ps.json'
    if not os.path.exists(tp): continue
    t2s = json.load(open(f'{D}t2s/{tid}.json', encoding='utf-8'))
    tr = json.load(open(tp, encoding='utf-8')); al = json.load(open(f'{D}align/{tid}/Ps.json'))
    bp = f'{BASE}/{tid}/Ps.json' if BASE else None
    bal = json.load(open(bp)) if bp and os.path.exists(bp) else None
    fixed, copied, left = [], [], []
    for c, oc in orig.items():
        ch = tr.get(c)
        if not ch or '1' not in oc or str(ch.get('1') or '').strip(): continue
        x2 = ch.get('2') or ''
        if not x2.strip() and '2' in oc and not str(ch.get('2') or '').strip() and ch.get('3'):
            # двустишное надписание (Пс 51, 52, 54, 60): «…псалом Давида, когда…» -> стихи 1 и 2
            sp = split_title(ch['3'], oc['1'] + oc['2'], oc.get('3', []), t2s)
            m = re.search(r'[,.;]?\s*(?:--\s*)?\b(?=when\b|When\b|in the coming\b|in the going\b|in his\b|in (?:the )?(?:Philistines|Ziphites)|at the coming\b|after\b|After\b)', sp[1]) if sp else None
            if sp and m and m.start() > 5:
                ch['1'], ch['2'], ch['3'] = sp[1][:m.start()].strip().rstrip(',') + ',' if sp[1][:m.start()].strip()[-1:] not in '.,;:' else sp[1][:m.start()].strip(), sp[1][m.start():].lstrip(',.; -').strip(), sp[2]
                if tid == 'KJV': kjv_titles[c] = (ch['1'], ch['2'])
                fixed.append(c)
                for v in ('1', '2', '3'):
                    a = align_verse(ch[v], oc[v], t2s); al.setdefault(c, {})[v] = a
                    if bal is not None: bal.setdefault(c, {})[v] = a
                continue
            if c in kjv_titles and isinstance(kjv_titles[c], tuple):
                ch['1'], ch['2'] = kjv_titles[c]; copied.append(c)
                for v in ('1', '2'):
                    a = align_verse(ch[v], oc[v], t2s); al.setdefault(c, {})[v] = a
                    if bal is not None: bal.setdefault(c, {})[v] = a
                continue
        sp = split_title(x2, oc['1'], oc.get('2', []), t2s) if x2 else None
        if sp:
            ch['1'], ch['2'] = sp[1], sp[2]; fixed.append(c)
            if tid == 'KJV': kjv_titles[c] = sp[1]
        elif c in kjv_titles:
            ch['1'] = kjv_titles[c]; copied.append(c)
        else:
            left.append(c); continue
        for v in ('1', '2'):
            a = align_verse(ch[v], oc[v], t2s)
            al.setdefault(c, {})[v] = a
            if bal is not None: bal.setdefault(c, {})[v] = a
    json.dump(tr, open(tp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(al, open(f'{D}align/{tid}/Ps.json', 'w'), separators=(',', ':'))
    if bal is not None: json.dump(bal, open(bp, 'w'), separators=(',', ':'))
    print(tid, 'разделено', len(fixed), '| из KJV', len(copied), '| осталось без 1-го стиха', left)
