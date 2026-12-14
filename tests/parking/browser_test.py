"""اختبار متصفح زحمة الألعاب: تلفزيون + جوالات (سباق ثم فرق)"""
import subprocess, time, sys, os, random
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/parking'
MODE = sys.argv[2] if len(sys.argv) > 2 else 'solo'
NAMES = ['عبودي', 'ناصر', 'جود', 'بدور'] if MODE == 'team' else ['عبودي', 'ناصر']
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8779'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.on('console', lambda m: m.type == 'error' and 'jsdelivr' not in m.text and errors.append('tvc: ' + m.text))
        tv.goto('http://localhost:8779/parking/?tv&local=1'); time.sleep(4)
        tv.evaluate("import('./js/loop.js?v=3').then(m=>window.__F_per=n=>m.geom(n).per)"); time.sleep(0.3)
        code = tv.inner_text('#roomCode')
        phones = []
        for n in NAMES:
            ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844}); ph.set_default_timeout(5000)
            ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
            ph.goto(f'http://localhost:8779/parking/?room={code}&local=1'); ph.fill('#inName', n); ph.click('#btnJoin'); phones.append(ph); time.sleep(0.4)
        time.sleep(1)
        if MODE == 'team': phones[0].click('#pMode [data-m=team]'); time.sleep(0.6)
        tv.screenshot(path=f'{OUT}/01_lobby.png'); phones[0].screenshot(path=f'{OUT}/02_phone_lobby.png')
        phones[0].click('#btnStart'); time.sleep(1.3)
        tv.screenshot(path=f'{OUT}/03_count.png')
        shots = set(); idx = {}
        end = time.time() + 600
        while time.time() < end:
            ph_ = tv.evaluate('__game.phase')
            if ph_ == 'end': break
            if ph_ == 'play':
                for i, ph in enumerate(phones):
                    pid = ph.evaluate('window.__pid')
                    q = tv.evaluate(f"""(()=>{{const p=__game.players.get('{pid}');const L=__game.lots.get(p.lot);if(!L||L.doneAt)return null;
                       const lot=L.lot;if(lot.stuck)return 'stuck';const per=__F_per(lot.n);const cs=Object.values(lot.cars);
                       if(cs.some(c=>c.st==='enter'||c.st==='exit'||c.st==='feed')||Object.keys(lot.clearing||{{}}).length)return null;
                       if(!cs.filter(c=>c.st==='loop').every(c=>(c.d||0)>=per+0.5))return null;
                       const pool=__levels.rounds[__game.round].find(s=>s.l===L.spec.lanes);return {{key:L.key,sol:pool?pool.s:[],feed:lot.feed.map(f=>f.length)}};}})()""")
                    if q is None: continue
                    if q == 'stuck':
                        ph.evaluate("window.confirm=()=>true;document.getElementById('btnReset').click()"); idx[pid] = 0; continue
                    key = q['key']; j = idx.get(key, 0)
                    k = q['sol'][j] if j < len(q['sol']) else (0 if q['feed'][0] else 1)
                    xy = ph.evaluate(f'__tapFeed({k})')
                    if not xy: continue
                    box = ph.locator('#pcv').bounding_box()
                    ph.mouse.click(box['x'] + xy[0], box['y'] + xy[1]); idx[key] = j + 1
                    time.sleep(0.15)
                    if 'mv' not in shots and j >= 1: shots.add('mv'); time.sleep(0.5); tv.screenshot(path=f'{OUT}/10_tv_moving.png'); ph.screenshot(path=f'{OUT}/11_phone_moving.png')
                r = tv.evaluate('__game.round')
                if f'mid{r}' not in shots and tv.evaluate('[...__game.lots.values()].some(l=>l.lot.cleared>=2)'):
                    shots.add(f'mid{r}'); tv.screenshot(path=f'{OUT}/20_tv_r{r}.png'); phones[0].screenshot(path=f'{OUT}/21_phone_r{r}.png'); phones[-1].screenshot(path=f'{OUT}/22_phone2_r{r}.png')
                if 'atk' not in shots and tv.evaluate('[...__game.lots.values()].some(l=>Object.values(l.lot.blocked).some(t=>t>l.lot.t))'):
                    shots.add('atk'); tv.screenshot(path=f'{OUT}/25_tv_attack.png')
                    for ph in phones: ph.screenshot(path=f'{OUT}/26_phone_attack_{phones.index(ph)}.png')
            if ph_ == 'result':
                idx = {}
                rr = tv.evaluate("__game.round")
                if f'res{rr}' not in shots: shots.add(f'res{rr}'); time.sleep(0.6); tv.screenshot(path=f'{OUT}/30_result_{rr}.png'); phones[0].screenshot(path=f'{OUT}/31_phone_result.png')
            time.sleep(0.12)
        print('phase', tv.evaluate('__game.phase'), 'mode', tv.evaluate('__game.modeNow'))
        print('standings', tv.evaluate('JSON.stringify(__game.standings())'))
        assert tv.evaluate('__game.phase') == 'end'
        time.sleep(1.2); tv.screenshot(path=f'{OUT}/50_end.png'); phones[0].screenshot(path=f'{OUT}/51_phone_end.png')
        phones[1].click('#btnStart'); time.sleep(1.5)
        assert tv.evaluate('__game.phase') in ('count', 'play'), 'restart'
finally:
    srv.terminate()
errors = [e for e in errors if 'jsdelivr' not in e and 'ERR_' not in e]
print('errors:', errors[:10])
sys.exit(1 if errors else 0)
