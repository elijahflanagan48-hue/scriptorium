#!/usr/bin/env python3
"""Русские значения слов по номерам Стронга -> data/lex_ru_H.json, data/lex_ru_G.json ({"H0430": "Бог / боги"}).
Источник: Lexicon Omnium Gentium (Loqu8, 2026), Zenodo 10.5281/zenodo.19099634, CC BY 4.0 — машинный перевод английских
определений Стронга. Запуск: python3 tools/ru_lex.py <strongs_ru.tsv>"""
import sys, os, json, csv, unicodedata, re
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
out = {'H': {}, 'G': {}}
LEX = {L: json.load(open(f'{D}/lex_{L}.json', encoding='utf-8')) for L in 'HG'}
def bare(w):
    """слово без огласовок, ударений и диакритики: для сверки заголовков статей"""
    w = unicodedata.normalize('NFD', w or '')
    w = ''.join(c for c in w if not unicodedata.combining(c))
    w = re.sub(r'[\u0591-\u05C7\u05F3\u05F4\u2019\u02BC\'\s־-]', '', w).lower()
    return w.translate(str.maketrans('ךםןףץς', 'כמנפצσ'))
# сопоставление по точному подномеру: H7462a «дом пастухов» и H7462b «пасти» — разные слова под одним номером
alts = lambda w: {bare(x) for x in (w or '').split(',') if x.strip()}
SRC = {}
with open(sys.argv[1], encoding='utf-8') as f:
    for r in csv.DictReader(f, delimiter='\t'):
        k = r['strong_num'].strip(); d = ' '.join((r['definition'] or '').split())
        if k[:1] in out and d: SRC[k[0] + '%04d' % int(k[1:])] = (alts(r['original']), d.replace(' / ', ' · ').replace('/', ' · '))
skipped = 0
for L, m in LEX.items():
    for k, v in m.items():
        e = SRC.get(re.sub(r'[a-z]$', '', k, flags=re.I))
        if not e: continue
        if e[0] & alts(v.get('lemma', '')): out[L][k] = e[1]
        else: skipped += 1
for L, m in out.items():
    json.dump(m, open(f'{D}/lex_ru_{L}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(L, len(m))
print('статья о другом слове — оставлен английский словарь:', skipped)
