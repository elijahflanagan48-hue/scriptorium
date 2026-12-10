#!/usr/bin/env python3
"""Чистка автоматического выравнивания «слово перевода -> слово оригинала» (data/align/<ID>/<Книга>.json).
Запуск из корня: python3 tools/align_fix.py [ID ...]   затем python3 tools/split_tr.py, tools/t2s.py, tools/ru_gloss.py, tools/build_insight.py

Зачем: статистическое выравнивание иногда привязывает слово перевода к ЧУЖОМУ слову оригинала
(«по образу Нашему» -> אֱלֹהִים «Бог»; «Сына Своего» -> αὐτόν из «в Него»). Тогда нажатие на слово открывало карточку
соседнего слова. Правила ниже убирают такие связи (слово становится «без отдельного слова в оригинале»), а для
местоимений по возможности находят верное слово (суффикс -ֵנוּ, μου, σου, αὐτοῦ и т. п.).

Правила 7–9 настроены по эталонной разметке 300 стихов (tools/gold): 7 — предлог/«и»/«а»/«но»/«как»/«ли» -> слово соседа с такой
приставкой; 8 — «дыра» между привязанными соседями с единственным подходящим свободным словом; 9 — «он, я, они…» -> глагол соседа.
Правила (для каждого стиха); правило 6 — заполнение: местоимение без пары привязывается к окончанию/местоимению/глаголу
рядом с соседним словом (лицо и число должны совпасть).
Правила (для каждого стиха):
 1. Местоимения (я/мой/наш/его/свой…, I/my/his…): связь допустима, только если слово оригинала — местоимение того же лица,
    слово с местоименным суффиксом того же лица (иврит), или глагол того же лица (для личных «я, ты, он, мы…»).
    Иначе связь снимается и ищется подходящее слово рядом с соседями (не дальше 3 слов).
 2. Отрицания (не, ни, нет / not, no…) — только к отрицательным частицам оригинала.
 3. Союзы «и, а, но / and, but» — только к союзу или слову с приставкой ו.
 4. Редкая пара (встретилась ≤2 раз при частых словах) + несовпадение «знаменательное ↔ служебное» — снимается.
 5. Одно слово оригинала, привязанное к двум разнесённым кускам стиха, остаётся только у лучшего куска.
Запускать один раз на свежем выравнивании (после align_pivot.py)."""
import sys, os, json, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import alignlib as L

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data') + '/'
IDX = json.load(open(D + 'index.json', encoding='utf-8'))
IDS = sys.argv[1:] or [t['id'] for t in IDX['translations'] if os.path.isdir(D + 'align/' + t['id'])]

num = lambda k: int(re.sub(r'\D', '', k) or 0) if k else 0
# ---------- слова перевода ----------
RU_PRON = {'я': 1, 'мой': 1, 'мы': 1, 'наш': 1, 'ты': 2, 'твой': 2, 'вы': 2, 'ваш': 2, 'он': 3, 'она': 3, 'оно': 3, 'они': 3,
           'свой': 0, 'себя': 0}
RU_FORM = {'его': 3, 'ее': 3, 'её': 3, 'их': 3, 'нем': 3, 'нём': 3, 'ней': 3, 'них': 3, 'ним': 3, 'ними': 3, 'нему': 3, 'него': 3, 'неё': 3, 'нее': 3, 'ей': 3, 'им': 3, 'ему': 3}
RU_SUBJ = {'я', 'мы', 'ты', 'вы', 'он', 'она', 'оно', 'они'}
# число местоимения (s — ед., p — мн.; для притяжательных — число владельца). «им», «ним» неоднозначны.
RU_NUM_L = {'я': 's', 'мой': 's', 'ты': 's', 'твой': 's', 'он': 's', 'она': 's', 'оно': 's', 'мы': 'p', 'наш': 'p', 'вы': 'p', 'ваш': 'p', 'они': 'p'}
RU_NUM_F = {'их': 'p', 'них': 'p', 'ими': 'p', 'ними': 'p', 'им': None, 'ним': None}
EN_NUM = {**{w: 's' for w in 'i me my mine myself thou thee thy thine thyself he him his himself she her hers herself it its itself'.split()},
          **{w: 'p' for w in 'we us our ours ourselves they them their theirs themselves ye'.split()}}
EN_PRON = {'i': 1, 'me': 1, 'my': 1, 'mine': 1, 'myself': 1, 'we': 1, 'us': 1, 'our': 1, 'ours': 1, 'ourselves': 1,
           'thou': 2, 'thee': 2, 'thy': 2, 'thine': 2, 'thyself': 2, 'you': 2, 'ye': 2, 'your': 2, 'yours': 2, 'yourself': 2, 'yourselves': 2,
           'he': 3, 'him': 3, 'his': 3, 'himself': 3, 'she': 3, 'her': 3, 'hers': 3, 'herself': 3, 'it': 3, 'its': 3, 'itself': 3,
           'they': 3, 'them': 3, 'their': 3, 'theirs': 3, 'themselves': 3}
EN_SUBJ = {'i', 'we', 'thou', 'ye', 'you', 'he', 'she', 'it', 'they'}
PREP_RU = set('в во на к ко от из с со по для у о об при над под пред перед до за через чрез'.split())
PREP_EN = set('in into on unto to for from with by at upon among'.split())   # «of» — обычно сопряжённая форма, без слова
NEG_RU, NEG_EN = {'не', 'ни', 'нет', 'нету'}, {'not', 'no', 'nor', 'neither', 'never', "n't"}
CONJ_RU, CONJ_EN = {'и', 'а', 'но'}, {'and', 'but'}
# ---------- слова оригинала ----------
G_P1 = {2504, 2504, 1473, 1700, 1691, 3427, 3165, 3450, 1698, 2248, 2249, 2254, 2257, 1699, 2251, 1683}
G_P2 = {4771, 4675, 4671, 4571, 5209, 5210, 5213, 5216, 4674, 5212, 4572}
G_P3 = {846, 848, 1438, 1565, 3778, 3739, 3748, 3588, 2398, 1565, 5129, 5023, 5124, 5025, 5026, 5127, 5128, 5130, 3592}
G_NEG = {3756, 3361, 3364, 3762, 3367, 3765, 3383, 3777, 3761, 3366, 3768, 3379, 3780, 3381, 3369, 3371, 3763, 3364, 3754, 3385, 3387, 3762, 3364}
G_CONJ = {2504, 2532, 1161, 5037, 235, 3761, 3383, 2531, 3767, 1063, 3754, 2228}
H_NEG = {3808, 408, 369, 1077, 1115, 657, 1097, 2962, 3809, 1099, 370, 371}
H_CONJ = {1571, 637, 3588, 518, 176, 199, 403}

def is_heb(m): return bool(m) and m[0] in 'HA' and (len(m) < 2 or m[1] != ' ')
def hsegs(m): return m[1:].split('/') if is_heb(m) else []
def hcore(m):
    c = [x for x in hsegs(m) if x and x[0] != 'S']
    return c[-1] if c else ''
def ocls(m):
    if is_heb(m):
        k = hcore(m)[:1]
        return k if k in ('N', 'A', 'V') else 'F'
    k = (m or ' ')[0]
    return k if k in ('N', 'A', 'V') else 'F'

def gcase(m):
    """падеж греческого местоимения: N G D A или ''"""
    if ' ' not in (m or '') or not m.startswith('RP'): return ''
    c = m.split(' ')[1][4:5]
    return c if c in 'NGDAV' else ''
def onum(m):
    """число слова оригинала для сверки с местоимением: из суффикса (иврит), формы местоимения или глагола"""
    if is_heb(m):
        return None
    sp = m.split(' ')[1] if ' ' in (m or '') else ''
    return {'S': 's', 'P': 'p'}.get(sp[5:6]) if len(sp) > 5 else None
def hnum(seg, idx):
    c = seg[idx:idx + 1] if len(seg) > idx else ''
    return {'s': 's', 'p': 'p', 'd': 'p'}.get(c)
def num_ok(a, b): return a is None or b is None or a == b
def pron_ok(w, p, subj, strict=False, nom=None, nm=None):
    """Может ли местоимение лица p (0 = любое) переводить слово оригинала w=[форма, Стронг, морфология].
    strict — для поиска нового слова: только личные местоимения, суффиксы и глаголы."""
    k, m = num(w[1]), w[2] or ''
    if is_heb(m):
        segs = hsegs(m); core = hcore(m)
        if not (strict and nom):   # «я, он, мы…» не переводят окончание существительного
            for s in segs:
                if s.startswith('Sp') and len(s) > 2 and (p == 0 or s[2] == str(p)) and num_ok(nm, hnum(s, 4)): return True
        if core.startswith('Pp') and len(core) > 2 and (p == 0 or core[2] == str(p)) and num_ok(nm, hnum(core, 4)): return True
        if not strict and core[:2] in ('Pd', 'Pr', 'Pi', 'Pf') and p in (0, 3): return True
        if subj and core.startswith('V') and len(core) > 3 and core[3] in '123' and (p == 0 or core[3] == str(p)) and num_ok(nm, hnum(core, 5)): return True
        if not strict and p in (0, 3) and k in (5315, 6106): return True   # «себя» = נֶפֶשׁ / עֶצֶם
        return False
    pos = m[:2]
    gc = gcase(m)
    if nom is not None and gc and ((gc == 'N') != bool(nom)): return False   # «он» ≠ αὐτοῦ, «его» ≠ αὐτός
    if not num_ok(nm, onum(m)): return False
    if k in G_P1: return p in (0, 1)
    if k in G_P2: return p in (0, 2)
    if k in (846, 848, 1438) or pos == 'RP': return p in (0, 3)
    if not strict and (k in G_P3 or pos in ('RD', 'RR', 'RA', 'RX', 'RI')): return p in (0, 3)
    if subj and pos[0] == 'V':
        per = m.split(' ')[1][:1] if ' ' in m else ''
        return p == 0 or per == str(p)
    return False

def neg_ok(w):
    k, m = num(w[1]), w[2] or ''
    if is_heb(m): return k in H_NEG or hcore(m).startswith('Tn')
    return k in G_NEG

def conj_ok(w):
    k, m = num(w[1]), w[2] or ''
    if is_heb(m): return 'C' in [s[:1] for s in hsegs(m)] or k in H_CONJ
    return k in G_CONJ or m[:1] == 'C'

# ---------- лемматизация ----------
_P = {}
def ru_info(n):
    r = _P.get(n)
    if r is None:
        import pymorphy3
        global _M
        try: _M
        except NameError: _M = pymorphy3.MorphAnalyzer()
        p = _M.parse(n)[0]; t = str(p.tag.POS or ''); cs = str(p.tag.case or '')
        l = p.normal_form.replace('ё', 'е')
        c = 'N' if t == 'NOUN' else 'A' if t in ('ADJF', 'ADJS', 'COMP', 'PRTF', 'PRTS', 'NUMR') else 'V' if t in ('VERB', 'INFN', 'GRND') else 'F'
        r = (l, c, cs); _P[n] = r
    return r

def tok_info(chunk, lang):
    n = L.norm(chunk).replace('ё', 'е')
    if not n: return None
    if lang == 'ru':
        l, c, cs = ru_info(n)
        if n in RU_FORM: pron, subj = RU_FORM[n], False
        elif l in RU_PRON: pron, subj = RU_PRON[l], n in RU_SUBJ
        else: pron, subj = None, False
        nom = n in RU_SUBJ   # я, ты, он, мы, вы, они — именительный
        nm = RU_NUM_F[n] if n in RU_NUM_F else RU_NUM_L.get(l) if pron is not None else None
        if n in ('его', 'него', 'ему', 'нему', 'нем', 'нём', 'ее', 'её', 'нее', 'неё', 'ей', 'ней'): nm = 's'
        return dict(n=n, l=l, c=c, pron=pron, subj=subj, nom=nom, nm=nm, neg=n in NEG_RU, conj=n in CONJ_RU, prep=n in PREP_RU)
    l = L.lemma(n, 'en')
    pron = EN_PRON.get(n)
    nom = None if n in ('you', 'it', 'her') else (n in EN_SUBJ)
    return dict(n=n, l=l, c=None, pron=pron, subj=n in EN_SUBJ, nom=nom, nm=EN_NUM.get(n), neg=n in NEG_EN, conj=n in CONJ_EN, prep=n in PREP_EN, art=n == 'the')

# ---------- основной проход ----------
def run(tid):
    t = next(x for x in IDX['translations'] if x['id'] == tid); lang = t['lang']
    books = []
    for b in IDX['books']:
        ap, tp = f'{D}align/{tid}/{b["id"]}.json', f'{D}tr/{tid}/{b["id"]}.json'
        if b['id'] in t['books'] and os.path.exists(ap) and os.path.exists(tp):
            books.append((b['id'], json.load(open(tp, encoding='utf-8')), json.load(open(ap, encoding='utf-8')),
                          json.load(open(f'{D}orig/{b["id"]}.json', encoding='utf-8'))['chapters']))
    # статистика пар по всему переводу
    cl, ck, clk = collections.Counter(), collections.Counter(), collections.Counter()
    INFO = {}
    def info(ch):
        r = INFO.get(ch)
        if r is None: r = INFO[ch] = tok_info(ch, lang) or {}
        return r
    for bid, tr, al, o in books:
        for c, vs in tr.items():
            for v, text in vs.items():
                a = al.get(c, {}).get(v); ch = text.split(); ws = o.get(c, {}).get(v)
                if not a or len(a) != len(ch) or not ws: continue
                for w, i in zip(ch, a):
                    l = info(w).get('l')
                    if not l: continue
                    cl[l] += 1
                    if 0 <= i < len(ws): k = ws[i][1] or '~' + ws[i][0]; ck[k] += 1; clk[(l, k)] += 1
    st = collections.Counter()
    def score(l, k):
        n = clk[(l, k)]
        return (n / max(cl[l], 1)) * (n / max(ck[k], 1))
    for bid, tr, al, o in books:
        changed = False
        for c, vs in tr.items():
            for v, text in vs.items():
                a = al.get(c, {}).get(v); ch = text.split(); ws = o.get(c, {}).get(v)
                if not a or len(a) != len(ch) or not ws: continue
                a0 = list(a); I = [info(w) for w in ch]
                for j, i in enumerate(a):
                    if i < 0: continue
                    if i >= len(ws): a[j] = -1; st['bad_index'] += 1; continue
                    x, w = I[j], ws[i]
                    if not x: continue
                    if x.get('pron') is not None and not pron_ok(w, x['pron'], x['subj'], False, x.get('nom'), x.get('nm')): a[j] = -2; st['pron'] += 1; continue
                    if x.get('neg') and not neg_ok(w): a[j] = -1; st['neg'] += 1; continue
                    if x.get('conj') and not conj_ok(w): a[j] = -1; st['conj'] += 1; continue
                    if lang == 'ru' and x.get('c') and not x.get('pron') is not None:
                        k = w[1] or '~' + w[0]
                        if clk[(x['l'], k)] <= 2 and cl[x['l']] >= 20 and ck[k] >= 20:
                            oc = ocls(w[2]); rc = x['c']
                            if (rc in 'NAV') != (oc in 'NAV'):
                                pre = {s[:1] for s in hsegs(w[2])[:-1]}
                                if not (rc == 'F' and pre & {'R', 'C'}): a[j] = -1; st['rare'] += 1
                # местоимения: ищем верное слово рядом с соседями — и для снятых связей (-2),
                # и для местоимений, которые не были привязаны вовсе (правило 6: «сердца своего» -> окончание לִבּוֹ)
                for j in range(len(a)):
                    if a[j] == -1 and a0[j] < 0 and I[j] and I[j].get('pron') is not None: a[j] = -3
                used = {i for i in a if i >= 0}
                for j in range(len(a)):
                    if a[j] not in (-2, -3): continue
                    fill = a[j] == -3
                    a[j] = -1; x = I[j]; anchors = []
                    for d in ((1, -1) if fill else (1, -1, 2, -2)):
                        jj = j + d
                        if 0 <= jj < len(a) and a[jj] >= 0: anchors.append(a[jj])
                    if not anchors: continue
                    best = None
                    for i2, w2 in enumerate(ws):
                        dist = min(abs(i2 - an) for an in anchors)
                        if dist > (2 if fill else 3) or not pron_ok(w2, x['pron'], x['subj'], True, x.get('nom'), x.get('nm')): continue
                        # слово уже занято другим словом перевода — можно, только если это сосед (суффикс при существительном)
                        if i2 in used and i2 not in anchors: continue
                        if best is None or dist < best[0]: best = (dist, i2)
                    if best: a[j] = best[1]; used.add(best[1]); st['pron_fill' if fill else 'pron_relink'] += 1
                # правило 7: предлог / «и» / the без пары -> еврейское слово соседа, если у него есть такая приставка
                # («В начале» -> בְּרֵאשִׁית: в карточке выделяется приставка בְּ). Только иврит, сосед справа (через 1 слово).
                kind = lambda x: ('R' if x.get('prep') or x['n'] in ('как', 'подобно') else
                                  'C' if x['n'] in ('и', 'а', 'но', 'and', 'but') else 'Ti' if x['n'] == 'ли' else 'Td' if x.get('art') else None)
                for j in range(len(a)):
                    if a[j] >= 0 or not I[j]: continue
                    want = kind(I[j])
                    if not want: continue
                    seen = 0
                    for d in (1, 2, 3):          # первые два связанных соседа справа
                        jj = j + d
                        if jj >= len(a) or a[jj] < 0: continue
                        m2 = ws[a[jj]][2] or ''
                        if not is_heb(m2): break
                        nonS = [q for q in hsegs(m2) if q and q[0] != 'S']
                        if any(q.startswith(want) for q in nonS[:-1]) and not any(
                                q != j and a[q] == a[jj] and I[q] and kind(I[q]) == want for q in range(len(a))):
                            a[j] = a[jj]; st['prefix_fill'] += 1; break
                        seen += 1
                        if seen >= 2: break
                # одно слово оригинала — один связный кусок перевода
                pos = collections.defaultdict(list)
                for j, i in enumerate(a):
                    if i >= 0: pos[i].append(j)
                moved = set()
                for i, js in list(pos.items()):
                    if len(js) < 2: continue
                    groups = [[js[0]]]
                    for j in js[1:]:
                        if j - groups[-1][-1] <= 2: groups[-1].append(j)
                        else: groups.append([j])
                    if len(groups) < 2: continue
                    k = ws[i][1] or '~' + ws[i][0]; oc = ocls(ws[i][2])
                    def gs(g):
                        comp = max((1 if (lang != 'ru' or (I[j].get('c') in ('N', 'A', 'V')) == (oc in ('N', 'A', 'V'))) else 0) for j in g)
                        sc = max(score(I[j].get('l', ''), k) for j in g)
                        coh = sum(1 for j in g for d in (-2, -1, 1, 2) if 0 <= j + d < len(a) and j + d not in g and a[j + d] >= 0 and abs(a[j + d] - i) <= 2)
                        diag = min(abs((j + .5) / len(ch) - (i + .5) / len(ws)) for j in g)
                        return (comp, coh, sc, -diag)
                    best = max(groups, key=gs)
                    for g in groups:
                        if g is best: continue
                        # такое же слово оригинала ещё раз в стихе и оно свободно — переносим связь туда
                        free = [i2 for i2, w2 in enumerate(ws) if i2 != i and (w2[1] or '~' + w2[0]) == k and i2 not in pos and i2 not in moved]
                        if free:
                            jm = sum(g) / len(g)
                            i2 = min(free, key=lambda i2: abs((jm + .5) / len(ch) - (i2 + .5) / len(ws)))
                            for j in g: a[j] = i2
                            moved.add(i2); st['dup_move'] += len(g); continue
                        for j in g: a[j] = -1; st['dup'] += 1
                # правило 8: «дыра» между соседями. Слово без пары, слева и справа (до 3 слов) есть привязанные соседи;
                # между их словами оригинала ровно одно свободное слово подходящего вида — привязываем к нему.
                used8 = {i for i in a if i >= 0}
                for j in range(len(a)):
                    if a[j] >= 0 or not I[j] or not I[j].get('n'): continue
                    x = I[j]
                    jl = next((q for q in range(j - 1, max(-1, j - 4), -1) if a[q] >= 0), None)
                    jr = next((q for q in range(j + 1, min(len(a), j + 4)) if a[q] >= 0), None)
                    if jl is None or jr is None: continue
                    lo, hi = sorted((a[jl], a[jr]))
                    if hi - lo > 4: continue
                    def ok8(w):
                        m = w[2] or ''; h = is_heb(m); core = hcore(m) if h else m[:2]
                        if x.get('neg'): return neg_ok(w)
                        segs = [q for q in hsegs(m) if q and q[0] != 'S'] if h else []
                        if x['n'] in ('и', 'а', 'но', 'или', 'and', 'but', 'or'): return (any(q[:1] == 'C' for q in segs) if h else m[:1] == 'C')
                        if x.get('prep'): return (any(q[:1] == 'R' for q in segs) if h else m[:1] == 'P')
                        if x.get('pron') is not None: return pron_ok(w, x['pron'], x['subj'], True, x.get('nom'), x.get('nm'))
                        if lang == 'ru' and x.get('c') in ('N', 'A', 'V'):
                            oc = ocls(m)
                            return oc in ('N', 'A', 'V') and ((x['c'] == 'V') == (oc == 'V'))
                        return False
                    cand = [i for i in range(lo + 1, hi) if i not in used8 and ok8(ws[i])]
                    if len(cand) == 1: a[j] = cand[0]; used8.add(cand[0]); st['gap_fill'] += 1
                # правило 9: подлежащее-местоимение («он», «я», «они»…) без пары -> глагол того же лица и числа,
                # к которому привязано соседнее слово перевода (до 3 слов): «он не может» -> יוּכַל
                for j in range(len(a)):
                    x = I[j]
                    if a[j] >= 0 or not x or not x.get('subj'): continue
                    for q in sorted(range(max(0, j - 2), min(len(a), j + 4)), key=lambda q: abs(q - j)):
                        if q == j or a[q] < 0: continue
                        w = ws[a[q]]; m = w[2] or ''
                        isv = (hcore(m)[:1] == 'V') if is_heb(m) else (m[:1] == 'V')
                        if isv and pron_ok(w, x['pron'], True, True, x.get('nom'), x.get('nm')):
                            a[j] = a[q]; st['subj_fill'] += 1; break
                if a != a0: changed = True; vs_al = al.setdefault(c, {}); vs_al[v] = a
        if changed:
            json.dump(al, open(f'{D}align/{tid}/{bid}.json', 'w', encoding='utf-8'), separators=(',', ':'))
    print(tid, dict(st), flush=True)

for tid in IDS: run(tid)
