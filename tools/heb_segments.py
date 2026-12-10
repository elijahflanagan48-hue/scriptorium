#!/usr/bin/env python3
"""Границы морфем в еврейских словах: добавляет к словам в data/orig/<Книга>.json 4-й элемент — позиции разрезов
(в символах формы), например בְּ|צַלְמֵ|נוּ -> [2, 8]. Части идут в том же порядке, что сегменты морфологии (R / Ncmsc / Sp1cp).
Источник: Open Scriptures Hebrew Bible (morphhb, wlc/*.xml), где морфемы разделены «/».
Запуск: python3 tools/heb_segments.py <путь к morphhb>; затем python3 tools/split_orig.py"""
import sys, os, json, unicodedata, xml.etree.ElementTree as ET
NS = '{http://www.bibletechnologies.net/2003/OSIS/namespace}'
nfc = lambda s: unicodedata.normalize('NFC', s)
SRC = sys.argv[1]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
idx = json.load(open(f'{D}/index.json'))
ok = bad = 0
for b in idx['books']:
    p = f'{D}/orig/{b["id"]}.json'; x = f'{SRC}/wlc/{b["id"]}.xml'
    if not os.path.exists(x): continue
    o = json.load(open(p, encoding='utf-8'))
    if o.get('lang') != 'heb': continue
    for v in ET.parse(x).getroot().iter(NS + 'verse'):
        oid = v.get('osisID');
        if not oid: continue
        _, c, vs = oid.split('.')
        ws = o['chapters'].get(c, {}).get(vs)
        if not ws: continue
        segs = []
        for el in v:
            t = el.tag.replace(NS, '')
            if t == 'w': segs.append([nfc(s) for s in (el.text or '').split('/')])
            elif t == 'seg' and segs: segs[-1][-1] += (el.text or '')
        if len(segs) != len(ws): bad += len(ws); continue
        for w, parts in zip(ws, segs):
            if len(w) > 3: w[:] = w[:3]
            if len(parts) < 2: continue
            nseg = len((w[2] or 'H')[1:].split('/'))
            if ''.join(parts) != w[0] or nseg != len(parts): bad += 1; continue
            cuts, n = [], 0
            for s in parts[:-1]: n += len(s); cuts.append(n)
            if not all(0 < x < len(w[0]) for x in cuts): bad += 1; continue   # напр. Чис 27:5: «большая» нун выпала из формы
            w.append(cuts); ok += 1
    json.dump(o, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('words with segments', ok, 'skipped', bad)
