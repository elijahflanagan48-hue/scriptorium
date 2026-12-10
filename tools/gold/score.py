#!/usr/bin/env python3
"""Точность автоматического выравнивания по эталону.
python3 tools/gold/score.py tools/gold/RST_gold.jsonl [каталог data/align/<ID>]
Эталон: строки {"ref":"Gen.1.26","tr":"RST","links":[[j, i] ...]} — j: номер слова перевода, i: номер слова оригинала или -1.
Считает: точность (из автоматических связей верны), полноту (из эталонных связей найдены), F1 — всего и по группам слов."""
import json, os, sys, collections
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import alignlib as L
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
if sys.argv[1] == '--check':   # проверка формата эталона по заданиям
    gold = [json.loads(l) for l in open(sys.argv[2], encoding='utf-8') if l.strip()]
    tasks = {}
    for l in open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[2])), gold[0]['tr'] + '_tasks.jsonl'), encoding='utf-8'):
        t = json.loads(l); tasks[t['ref']] = t
    bad = 0
    for g in gold:
        t = tasks.get(g['ref'])
        if not t: print('нет такого задания', g['ref']); bad += 1; continue
        js = [j for j, i in g['links']]; n, m = len(t['tokens']), len(t['orig'])
        if sorted(js) != list(range(n)): print(g['ref'], 'каждое слово перевода должно быть ровно один раз'); bad += 1
        if any(not (-1 <= i < m) for j, i in g['links']): print(g['ref'], 'номер слова оригинала вне диапазона'); bad += 1
    print(f'проверено {len(gold)} из {len(tasks)}, ошибок {bad}'); sys.exit(1 if bad else 0)
gold = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8') if l.strip()]
FUNC = set('и а но в во на к ко от из с со по для у о об при над под пред перед до за через чрез же ли бы не ни да то and but in into on unto to for from of with by at upon the a an not no'.split())
PRON = set('я меня мне мной мой ты тебя тебе тобой твой он его него ему ним нем она ее ей ней оно мы нас нам нами наш вы вас вам вами ваш они их них им ими свой себя себе i me my we us our thou thee thy you ye your he him his she her it its they them their'.split())
c = collections.Counter()
for g in gold:
    tid = g['tr']; b, ch, v = g['ref'].split('.')
    al = json.load(open(f'{R}/data/align/{tid}/{b}.json')).get(ch, {}).get(v)
    toks = json.load(open(f'{R}/data/tr/{tid}/{b}.json'))[ch][v].split()
    if not al or len(al) != len(toks): continue
    G = {j: i for j, i in g['links']}
    for j, t in enumerate(toks):
        n = L.norm(t).replace('ё', 'е')
        grp = 'местоимения' if n in PRON else 'служебные' if n in FUNC else 'значимые'
        gi, ai = G.get(j, -1), al[j]
        for k in ('всего', grp):
            if ai >= 0: c[k, 'auto'] += 1
            if gi >= 0: c[k, 'gold'] += 1
            if ai >= 0 and ai == gi: c[k, 'hit'] += 1
            if ai >= 0 and gi < 0: c[k, 'extra'] += 1
for k in ('всего', 'значимые', 'местоимения', 'служебные'):
    p = c[k, 'hit'] / max(c[k, 'auto'], 1); r = c[k, 'hit'] / max(c[k, 'gold'], 1)
    print(f'{k:12} точность {p:6.1%}  полнота {r:6.1%}  F1 {2 * p * r / max(p + r, 1e-9):6.1%}  (связей авто {c[k, "auto"]}, эталон {c[k, "gold"]}, лишних {c[k, "extra"]})')
