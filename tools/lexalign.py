"""Простое словарное выравнивание одного стиха (для стихов, перенесённых при исправлении нумерации):
слово перевода -> слово оригинала с номером Стронга из словаря перевода (data/t2s/<ID>.json: слово -> [[Стронг, число], ...]).
Берётся самый частый подходящий Стронг, при равенстве — ближайший по положению в стихе."""
def norm_key(tok):
    k = tok.lower().replace('ё', 'е')
    return ''.join(c for c in k if c.isalpha())
def align_verse(text, ws, t2s, min_n=2):
    toks = text.split(); out = []
    for j, tok in enumerate(toks):
        cands = t2s.get(norm_key(tok)) or []
        best = None
        for rank, (s, n) in enumerate(cands[:3]):
            if n < min_n: continue
            for i, w in enumerate(ws):
                if w[1] == s:
                    d = abs((j + .5) / len(toks) - (i + .5) / len(ws))
                    key = (-rank, n, -d)
                    if best is None or key > best[0]: best = (key, i)
        out.append(best[1] if best else -1)
    return out
