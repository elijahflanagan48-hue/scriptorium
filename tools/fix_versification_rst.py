#!/usr/bin/env python3
"""Исправление нумерации Синодального перевода (RST) в главах, где при переводе на еврейскую нумерацию стихи съехали.
Найдено проверкой словарного сходства с соседними стихами оригинала (см. README, «Проверка нумерации»).

Что бывает:
  * Синодальный объединяет два стиха оригинала в один -> текст делится по началу второго стиха (1 Пар 12:4–5, 3 Цар 22:43–44, Пс 90:5–6);
  * вставка по Септуагинте в [скобках], которой нет в еврейском тексте -> присоединяется к предыдущему стиху (Притч 13, 18; Неем 7:68);
  * стих перенесён в соседнюю главу (Ис 64:1 = евр. Ис 63:19б);
  * потеряно надписание -> восстановлено по Синодальному (Песн 1:1, Пс 142:1 = Син. Пс 141:1).
Затем связи слов перенесённых стихов строятся заново (tools/lexalign.py) — старые относились к чужому стиху.

Запуск: python3 tools/fix_versification_rst.py <каталог исходного выравнивания RST> ; затем tools/align_fix.py RST и пересборка.
Повторный запуск ничего не меняет (проверяется по отметке tools/versification_rst_done.json)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lexalign import align_verse
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data') + '/'
ALDIR = sys.argv[1] if len(sys.argv) > 1 else D + 'align/RST'
MARK = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'versification_rst_done.json')
if os.path.exists(MARK): print('уже исправлено:', MARK); sys.exit(0)

S = lambda k: ('rst', k)                       # стих RST как есть
J = lambda *ks: ('join',) + ks                 # склеить стихи RST
P = lambda k, at, part: ('split', k, at, part)  # часть стиха RST до/после слов `at`
T = lambda text: ('text', text)                # восстановленный текст
same = lambda a, b: [(v, S(v)) for v in range(a, b + 1)]
shift = lambda a, b, d: [(v, S(v + d)) for v in range(a, b + 1)]

PLAN = {
    ('1Chr', '12'): same(1, 3) + [(4, P(4, 'Иеремия', 0)), (5, P(4, 'Иеремия', 1))] + shift(6, 41, -1),
    ('1Kgs', '22'): same(1, 42) + [(43, P(43, 'Только высоты', 0)), (44, P(43, 'Только высоты', 1))] + shift(45, 54, -1),
    ('Song', '1'): [(1, T('Песнь песней Соломона.'))] + shift(2, 17, -1),
    ('Ps', '142'): [(1, T('Учение Давида. Молитва его, когда он был в пещере.'))] + shift(2, 8, -1),
    ('Ps', '90'): [(1, J(1, 2)), (2, S(3)), (3, S(4)), (4, S(5)), (5, P(6, 'утром цветет', 0)), (6, P(6, 'утром цветет', 1))] + same(7, 17),
    ('Prov', '13'): same(1, 12) + [(13, J(13, 14))] + shift(14, 25, 1),
    ('Prov', '18'): same(1, 6) + [(7, J(7, 8))] + shift(8, 24, 1),
    ('Neh', '7'): same(1, 66) + [(67, J(67, 68))] + shift(68, 72, 1),
    ('Isa', '64'): shift(1, 11, 1),
}
EXTRA = {('Isa', '63', '19'): ('Isa', '64', '1')}   # Ис 64:1 Синодального = конец евр. Ис 63:19

t2s = json.load(open(D + 'tr/../t2s/RST.json', encoding='utf-8'))
books = {b for b, _ in PLAN}
log = {}
for b in books:
    tp, ap = f'{D}tr/RST/{b}.json', f'{ALDIR}/{b}.json'
    tr = json.load(open(tp, encoding='utf-8')); al = json.load(open(ap, encoding='utf-8'))
    orig = json.load(open(f'{D}orig/{b}.json', encoding='utf-8'))['chapters']
    old = {c: dict(vs) for c, vs in tr.items()}
    for (bb, c, v), (sb, sc, sv) in EXTRA.items():
        if bb == b: tr[c][v] = old[c][v].rstrip() + ' ' + old[sc][sv].strip()
    for (bb, c), plan in PLAN.items():
        if bb != b: continue
        src = old[c]; new = {}
        for v, op in plan:
            if op[0] == 'rst': txt = src.get(str(op[1]), '')
            elif op[0] == 'join': txt = ' '.join(src[str(k)].strip() for k in op[1:] if str(k) in src)
            elif op[0] == 'text': txt = op[1]
            else:
                full = src[str(op[1])]; i = full.index(op[2])
                txt = full[:i].rstrip() if op[3] == 0 else full[i:].strip()
            new[str(v)] = txt.strip()
        tr[c] = new
        log[f'{b} {c}'] = {v: (op[0] if op[0] != 'rst' or op[1] != v else 'тот же') for v, op in plan}
    # выравнивание: стихи с изменённым текстом или номером — заново
    for c, vs in tr.items():
        for v, x in vs.items():
            if old.get(c, {}).get(v) == x and al.get(c, {}).get(v) and len(al[c][v]) == len(x.split()): continue
            ws = orig.get(c, {}).get(v)
            al.setdefault(c, {})[v] = align_verse(x, ws, t2s) if ws else [-1] * len(x.split())
    json.dump(tr, open(tp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(al, open(ap, 'w', encoding='utf-8'), separators=(',', ':'))
json.dump({'исправлено': sorted(log), 'см.': 'tools/fix_versification_rst.py'}, open(MARK, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('исправлены главы:', ', '.join(sorted(log)))
