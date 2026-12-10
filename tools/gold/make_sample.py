#!/usr/bin/env python3
"""Выборка стихов для ручной (эталонной) разметки связей «слово перевода → слово оригинала».
python3 tools/gold/make_sample.py [ID=RST] [N=300] -> tools/gold/<ID>_tasks.jsonl
Стихи берутся равномерно по всем книгам (≈ по числу стихов в книге), с фиксированным зерном — выборка воспроизводима.
Автоматическое выравнивание в задание НЕ кладётся: разметчик работает независимо, иначе эталон его повторит."""
import json, os, sys, random
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
D = R + '/data/'
tid = sys.argv[1] if len(sys.argv) > 1 else 'RST'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 300
idx = json.load(open(D + 'index.json')); t = next(x for x in idx['translations'] if x['id'] == tid)
LX = {'H': json.load(open(D + 'lex_H.json')), 'G': json.load(open(D + 'lex_G.json'))}
RG = json.load(open(D + 'ru_gloss.json'))
pool = []
for b in t['books']:
    tr = json.load(open(f'{D}tr/{tid}/{b}.json')); o = json.load(open(f'{D}orig/{b}.json'))['chapters']
    for c, vs in tr.items():
        for v, x in vs.items():
            ws = o.get(c, {}).get(v)
            if ws and x.strip() and 4 <= len(x.split()) <= 45: pool.append((b, c, v))
random.seed(20261210); sample = sorted(random.sample(pool, N), key=lambda r: (t['books'].index(r[0]), int(r[1]), int(r[2])))
out = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'{tid}_tasks.jsonl'), 'w', encoding='utf-8')
for b, c, v in sample:
    tr = json.load(open(f'{D}tr/{tid}/{b}.json'))[c][v]; ws = json.load(open(f'{D}orig/{b}.json'))['chapters'][c][v]
    orig = []
    for i, w in enumerate(ws):
        k = w[1] or ''; lx = LX.get(k[:1], {}).get(k, {})
        orig.append({'i': i, 'form': w[0], 'lemma': lx.get('lemma', ''), 'strong': k, 'morph': w[2], 'gloss_en': lx.get('gloss', ''), 'gloss_ru': RG.get(k, '')})
    out.write(json.dumps({'ref': f'{b}.{c}.{v}', 'tr': tid, 'tokens': [{'j': j, 't': s} for j, s in enumerate(tr.split())], 'orig': orig}, ensure_ascii=False) + '\n')
print('заданий:', N)
