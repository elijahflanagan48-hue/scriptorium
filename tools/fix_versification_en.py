#!/usr/bin/env python3
"""Английская нумерация -> еврейская в главах, которые старая перенумерация пропустила (для всех английских переводов).
  1 Цар 21 (англ. 20:42б = евр. 21:1), 3 Цар 22:43–44, 1 Пар 12:4–5, Пс 13:5–6, Неем 7:68, Ис 64:1 = евр. 63:19б.
Где один английский стих вмещает два еврейских, место разреза ищется по словарному сходству частей с оригиналом
(на границах предложений и частей: «. », «; », «: »). Правка главы применяется, только если сходство с оригиналом растёт.
Затем связи слов перенесённых стихов строятся заново (tools/lexalign.py).
Запуск: python3 tools/fix_versification_en.py <каталог исходного выравнивания, где подпапки ID>"""
import json, os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lexalign import align_verse, norm_key
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data') + '/'
ALBASE = sys.argv[1] if len(sys.argv) > 1 else D + 'align'
MARK = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'versification_en_done.json')
done = json.load(open(MARK)) if os.path.exists(MARK) else {}
idx = json.load(open(D + 'index.json'))

def sim(text, ws, t2s):
    S = {w[1] for w in ws if w[1]}; n = h = 0
    for tok in text.split():
        k = norm_key(tok); c = t2s.get(k)
        if not c or len(k) < 4: continue
        n += 1; h += any(x in S for x, _ in c[:3])
    return h / n if n else 0

def hits(text, ws, t2s):
    S = {w[1] for w in ws if w[1]}; h = 0
    for tok in text.split():
        k = norm_key(tok); c = t2s.get(k)
        if c and len(k) >= 4 and any(x in S for x, _ in c[:3]): h += 1
    return h
def best_split(text, wa, wb, t2s):
    """разрез текста на две части: первая ≈ стих оригинала wa, вторая ≈ wb (оценка различающая: часть должна
    быть похожа на «свой» стих и не похожа на чужой)"""
    cuts = [m.end() for m in re.finditer(r'[.;:!?][’”"\')]*\s+', text)]
    best = None
    for p in cuts:
        a, b = text[:p].strip(), text[p:].strip()
        if len(a.split()) < 3 or len(b.split()) < 2: continue
        sc = hits(a, wa, t2s) - hits(a, wb, t2s) + hits(b, wb, t2s) - hits(b, wa, t2s)
        if best is None or sc > best[0]: best = (sc, a, b)
    return best

# план: (книга, глава) -> функция(старые_стихи_главы, все_главы_книги, оригинал_главы, t2s) -> новые стихи главы
def plan_1sam21(ch, book, o, t2s):
    new = {str(v + 1): ch[str(v)] for v in range(1, 16) if str(v) in ch}
    prev = book.get('20', {}).get('42')
    if prev:
        sp = best_split(prev, ORIG_1SAM20_42, o['1'], t2s)
        if sp: new['1'] = sp[2]; book['20']['42'] = sp[1]
    return new
def merge_split(at, shift_from, last_heb):
    def f(ch, book, o, t2s):
        new = {}
        for v in range(1, at): new[str(v)] = ch[str(v)]
        sp = best_split(ch[str(at)], o[str(at)], o[str(at + 1)], t2s)
        if sp: new[str(at)], new[str(at + 1)] = sp[1], sp[2]
        else: new[str(at)] = ch[str(at)]
        for v in range(shift_from, last_heb + 1):
            if str(v - 1) in ch: new[str(v)] = ch[str(v - 1)]
        return new
    return f
def plan_ps13(ch, book, o, t2s):
    new = {str(v + 1): ch[str(v)] for v in range(1, 5)}
    new['6'] = (ch.get('5', '') + ' ' + ch.get('6', '')).strip()
    return new
def plan_neh7(ch, book, o, t2s):
    new = {str(v): ch[str(v)] for v in range(1, 67)}
    new['67'] = (ch['67'] + ' ' + ch.get('68', '')).strip()
    for v in range(68, 73): new[str(v)] = ch[str(v + 1)]
    return new
def plan_isa64(ch, book, o, t2s):
    book['63']['19'] = (book['63']['19'].rstrip() + ' ' + ch['1'].strip())
    return {str(v - 1): ch[str(v)] for v in range(2, 13) if str(v) in ch}
PLAN = {('1Sam', '21'): plan_1sam21, ('1Kgs', '22'): merge_split(43, 45, 54), ('1Chr', '12'): merge_split(4, 6, 41),
        ('Ps', '13'): plan_ps13, ('Neh', '7'): plan_neh7, ('Isa', '64'): plan_isa64}
EXPECT = {('1Sam', '21'): 15, ('1Kgs', '22'): 53, ('1Chr', '12'): 40, ('Ps', '13'): 6, ('Neh', '7'): 73, ('Isa', '64'): 12}

for t in idx['translations']:
    tid = t['id']
    if t['lang'] != 'en' or tid in done: continue
    t2s = json.load(open(f'{D}t2s/{tid}.json', encoding='utf-8')); applied = []
    for b in sorted({b for b, _ in PLAN}):
        tp, ap = f'{D}tr/{tid}/{b}.json', f'{ALBASE}/{tid}/{b}.json'
        if not os.path.exists(tp): continue
        tr = json.load(open(tp, encoding='utf-8')); al = json.load(open(ap, encoding='utf-8'))
        orig = json.load(open(f'{D}orig/{b}.json', encoding='utf-8'))['chapters']
        if b == '1Sam': ORIG_1SAM20_42 = orig['20']['42']
        before = json.loads(json.dumps(tr)); touched = set()
        for (bb, c), fn in PLAN.items():
            if bb != b or c not in tr: continue
            ch = tr[c]
            if len(ch) != EXPECT[(bb, c)]: continue          # нумерация уже другая — не трогаем
            o = orig[c]
            old_sim = sum(sim(x, o.get(v, []), t2s) for v, x in ch.items())
            trial = json.loads(json.dumps(tr)); new = fn(dict(ch), trial, o, t2s)
            new_sim = sum(sim(x, o.get(v, []), t2s) for v, x in new.items())
            if new_sim <= old_sim + 1: continue
            trial[c] = new; tr = trial; touched.add(c); applied.append(f'{b} {c}')
        if not touched: continue
        for c, vs in tr.items():
            for v, x in vs.items():
                if before.get(c, {}).get(v) == x and al.get(c, {}).get(v) and len(al[c][v]) == len(x.split()): continue
                ws = orig.get(c, {}).get(v)
                al.setdefault(c, {})[v] = align_verse(x, ws, t2s) if ws else [-1] * len(x.split())
        for c in list(al):   # стихи, которых больше нет
            for v in list(al[c]):
                if v not in tr.get(c, {}): del al[c][v]
        json.dump(tr, open(tp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        json.dump(al, open(ap, 'w', encoding='utf-8'), separators=(',', ':'))
    done[tid] = applied; print(tid, applied)
json.dump(done, open(MARK, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
