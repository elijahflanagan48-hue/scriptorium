#!/usr/bin/env python3
"""Проверка сайта перед выкладкой: python3 tools/check.py [--no-browser]

1. Данные: оглавление ↔ файлы, главы и стихи, длина выравнивания = числу слов, индексы в пределах стиха,
   нарезка по главам (trc/alc/origc) совпадает с книгами (tr/align/orig), границы морфем иврита.
2. Сайт в браузере (нужен Playwright + Chrome/Chromium): 4 экрана (компьютер, iPad Pro, iPad mini, телефон),
   все разделы и раскладки, нажатие на слово → карточка, ошибки страницы, 404, горизонтальная прокрутка.
Код выхода 0 — всё хорошо, 1 — есть ошибки (они перечислены)."""
import json, os, sys, glob, subprocess, time, socket, collections

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
D = ROOT + '/data/'
ERR, WARN = [], []
err = lambda *a: ERR.append(' '.join(map(str, a)))
warn = lambda *a: WARN.append(' '.join(map(str, a)))
J = lambda p: json.load(open(p, encoding='utf-8'))


def check_data():
    idx = J(D + 'index.json')
    books = {b['id']: b for b in idx['books']}
    # оригинал
    for bid, b in books.items():
        p = f'{D}orig/{bid}.json'
        if not os.path.exists(p): err('нет оригинала', bid); continue
        o = J(p)['chapters']
        if len(o) != b['chapters']: err(f'{bid}: в оглавлении {b["chapters"]} глав, в оригинале {len(o)}')
        for c, vs in o.items():
            oc = f'{D}origc/{bid}/{c}.json'
            if not os.path.exists(oc): err('нет origc', bid, c); continue
            occ = J(oc)
            if (occ.get('chapters', {}).get(c) or occ) != vs and occ != vs: err('origc не совпадает с orig', bid, c)
            for v, ws in vs.items():
                for w in ws:
                    if len(w) > 3:
                        cuts = w[3]; nseg = len((w[2] or 'H')[1:].split('/'))
                        if len(cuts) + 1 != nseg or any(not (0 < x < len(w[0])) for x in cuts): err('морфемы', bid, c, v, w[0])
    # переводы
    empty = collections.Counter()
    for t in idx['translations']:
        tid = t['id']; na = 0; nv = 0
        for bid in t['books']:
            tp, ap = f'{D}tr/{tid}/{bid}.json', f'{D}align/{tid}/{bid}.json'
            if not os.path.exists(tp): err('нет текста', tid, bid); continue
            tr = J(tp); al = J(ap) if os.path.exists(ap) else {}
            o = J(f'{D}orig/{bid}.json')['chapters']
            if len(tr) < books[bid]['chapters']: err(f'{tid} {bid}: глав {len(tr)} < {books[bid]["chapters"]}')
            for c, vs in tr.items():
                trc, alc = f'{D}trc/{tid}/{bid}/{c}.json', f'{D}alc/{tid}/{bid}/{c}.json'
                if not os.path.exists(trc): err('нет trc', tid, bid, c)
                elif J(trc) != vs: err('trc не совпадает с tr', tid, bid, c)
                if al.get(c) and os.path.exists(alc) and J(alc) != al[c]: err('alc не совпадает с align', tid, bid, c)
                for v, x in vs.items():
                    nv += 1
                    if not x.strip():
                        empty[tid] += 1
                        if tid in ('RST', 'KJV'): err('пустой стих (Синодальный и KJV стихов не опускают — вероятно, сдвиг нумерации)', tid, bid, c, v)
                        continue   # стих опущен переводчиками (Мф 17:21 и т. п.) — показывается пометкой
                    a = al.get(c, {}).get(v); ws = o.get(c, {}).get(v)
                    if not a or len(a) != len(x.split()): na += 1; continue
                    if ws and any(i >= len(ws) for i in a): err('индекс за пределами стиха', tid, bid, c, v)
        if nv and na / nv > 0.02: warn(f'{tid}: без выравнивания {na} стихов из {nv}')
    if empty: warn('стихи, опущенные в переводах (показываются пометкой):', dict(empty))
    # ссылки index.html на файлы
    html = open(ROOT + '/index.html', encoding='utf-8').read()
    import re
    for f in re.findall(r'(?:src|href)="([^"?#:]+\.(?:js|css|png|svg|webmanifest))', html):
        if not os.path.exists(ROOT + '/' + f): err('index.html ссылается на отсутствующий файл', f)
    vs = set(re.findall(r'\?v=(\w+)', html))
    if len(vs) > 1: warn('разные ?v= в index.html', vs)


def check_versification(tids=('RST', 'KJV', 'BSB')):
    """Сдвиг нумерации: стих перевода по словарю похож на соседний стих оригинала сильнее, чем на «свой».
    Предупреждение для глав, где таких стихов 3 и больше (одиночные — обычно повторяющиеся фразы и списки имён)."""
    idx = J(D + 'index.json')
    for tid in tids:
        p = f'{D}t2s/{tid}.json'
        if not os.path.exists(p): continue
        t2s = J(p); bad = collections.Counter()
        def sim(text, ws):
            S = {w[1] for w in ws if w[1]}; n = h = 0
            for tok in text.split():
                k = ''.join(c for c in tok.lower().replace('ё', 'е') if c.isalpha()); c = t2s.get(k)
                if not c or len(k) < 4: continue
                n += 1; h += any(x in S for x, _ in c[:3])
            return h / n if n >= 3 else None
        t = next(x for x in idx['translations'] if x['id'] == tid)
        for b in t['books']:
            tr = J(f'{D}tr/{tid}/{b}.json'); o = J(f'{D}orig/{b}.json')['chapters']
            for c, vs in tr.items():
                oc = o.get(c, {})
                for v, x in vs.items():
                    if not x.strip() or v not in oc: continue
                    s0 = sim(x, oc[v])
                    if s0 is None: continue
                    nb = [sim(x, oc[str(int(v) + d)]) for d in (-1, 1) if str(int(v) + d) in oc]
                    nb = [q for q in nb if q is not None]
                    if nb and max(nb) >= 0.5 and max(nb) - s0 >= 0.3: bad[(b, c)] += 1
        KNOWN = {'Phil 1', 'Num 2'}   # Флп 1:16–17 — другой порядок стихов в TR и SBLGNT; Числ 2 — однотипные списки
        heavy = {f'{b} {c}': n for (b, c), n in bad.items() if n >= 3 and f'{b} {c}' not in KNOWN}
        if heavy: warn(f'{tid}: похоже на сдвиг нумерации в главах', heavy)


def check_browser():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        warn('Playwright не установлен — браузерная проверка пропущена (pip install playwright)'); return
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    url = f'http://127.0.0.1:{port}/'
    VPS = {'компьютер': dict(viewport={'width': 1440, 'height': 900}),
           'iPad Pro': dict(viewport={'width': 1024, 'height': 1366}, is_mobile=True, has_touch=True),
           'iPad mini': dict(viewport={'width': 744, 'height': 1133}, is_mobile=True, has_touch=True),
           'телефон': dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)}
    exe = next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') if os.path.exists(p)), None)
    try:
        with sync_playwright() as p:
            br = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
            for name, vp in VPS.items():
                ctx = br.new_context(**vp); pg = ctx.new_page(); errs = []
                pg.on('pageerror', lambda e, errs=errs: errs.append('ошибка JS: ' + str(e)[:200]))
                pg.on('response', lambda r, errs=errs: errs.append(f'HTTP {r.status} {r.url[len(url) - 1:][:90]}') if r.status >= 400 and r.url.startswith(url) else None)
                pg.goto(url + '#Gen.1.26', wait_until='load'); pg.wait_for_selector('.tw', timeout=20000)
                for sec in ['lib', 'search', 'notes', 'hist', 'read']:
                    pg.evaluate(f"showSec('{sec}')"); pg.wait_for_timeout(500)
                for l in ['A', 'B', 'D', 'R']:
                    pg.evaluate(f"S.layout='{l}';render()"); pg.wait_for_timeout(400)
                    if pg.evaluate('document.documentElement.scrollWidth>innerWidth+2'): errs.append(f'горизонтальная прокрутка в раскладке {l}')
                for ref, word, expect in [('Gen.1.26', 'Нашему', 'H6754'), ('John.3.16', 'Сына', 'G5207')]:
                    b, c, v = ref.split('.'); pg.evaluate(f"go('{b}',{c},{v})"); pg.wait_for_timeout(1500)
                    el = pg.locator(f'[data-ref="{ref}"] .tw[data-t="RST"]', has_text=word).first
                    if not el.count(): errs.append(f'нет слова «{word}» в {ref}'); continue
                    el.click(); pg.wait_for_timeout(700)
                    txt = pg.locator('#inspBody').inner_text()
                    if expect not in txt: errs.append(f'«{word}» ({ref}) открыл не ту карточку: {txt[:40]!r}')
                    pg.keyboard.press('Escape')
                # переходы между разделами: быстрые нажатия не теряются, место сохраняется, опоздавшая загрузка не уводит со страницы
                pg.wait_for_timeout(400); pg.evaluate("scrollTo(0,0);document.body.classList.remove('immersive')"); pg.wait_for_timeout(400)
                if name in ('телефон', 'iPad mini'):
                    for s1 in ['lib', 'search', 'notes', 'read', 'lib', 'read']:
                        b1 = pg.locator(f'#tabbar [data-sec="{s1}"]').bounding_box()
                        pg.touchscreen.tap(b1['x'] + b1['width'] / 2, b1['y'] + b1['height'] / 2); pg.wait_for_timeout(130)
                        if pg.evaluate('S.sec') != s1: errs.append(f'быстрое нажатие на раздел «{s1}» потерялось')
                pg.evaluate("Lib.open('josephus')"); pg.wait_for_selector('.lrd .lv', timeout=20000); pg.evaluate('scrollTo(0,600)'); pg.wait_for_timeout(200)
                pg.evaluate("showSec('read',true)"); pg.wait_for_timeout(200); pg.evaluate("showSec('lib',true)"); pg.wait_for_timeout(300)
                if not pg.evaluate("!!$('.lrd-pg')&&Math.abs(scrollY-600)<4"): errs.append('возврат в «Полки» потерял открытую книгу или место')
                pg.evaluate("void Rdr.openLib('philo');showSec('read',true)"); pg.wait_for_timeout(1500)
                if pg.evaluate("S.sec!=='read'||document.body.classList.contains('bkmode')"): errs.append('загрузившаяся книга увела из «Читать»')
                # озвучка: кнопки не падают с ошибкой
                pg.evaluate("Speech.say('λόγος',false,'n');Speech.say('דָּבָר',true,'n');Speech.say('λόγος',false,'tr')")
                for e in errs: err(f'[{name}]', e)
                ctx.close()
            br.close()
    finally:
        srv.terminate()


if __name__ == '__main__':
    t = time.time(); check_data(); check_versification(); print(f'данные проверены за {time.time() - t:.0f} с')
    if '--no-browser' not in sys.argv: t = time.time(); check_browser(); print(f'сайт проверен за {time.time() - t:.0f} с')
    for w in WARN: print('⚠', w)
    for e in ERR[:200]: print('✗', e)
    print('ИТОГ:', 'ошибок нет' if not ERR else f'ошибок: {len(ERR)}')
    sys.exit(1 if ERR else 0)
