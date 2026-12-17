"""اختبار متصفح «وش هذا؟»: تلفزيون + ٣ جوالات، مباراة كاملة"""
import subprocess, time, sys, os, json
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/guesst'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8795'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errors = []; bad_img = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.on('response', lambda r: r.status >= 400 and bad_img.append(r.url))
        tv.goto('http://localhost:8795/guess/?tv&local=1'); time.sleep(1.2); tv.screenshot(path=f'{OUT}/00_splash.png'); time.sleep(3)
        code = tv.inner_text('#roomCode')
        phones = []
        for n, vp in [('ناصر', (390, 844)), ('جود', (390, 844)), ('عبودي', (844, 390))]:
            ph = ctx.new_page(); ph.set_viewport_size({'width': vp[0], 'height': vp[1]})
            ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
            ph.goto(f'http://localhost:8795/guess/?room={code}&local=1'); ph.fill('#inName', n); ph.click('#btnJoin'); phones.append(ph); time.sleep(0.6)
        time.sleep(1)
        assert tv.evaluate('__guess.players.length') == 3
        tv.screenshot(path=f'{OUT}/01_lobby.png'); phones[0].screenshot(path=f'{OUT}/02_phone_lobby.png')
        phones[1].click('#btnStart'); time.sleep(1.2)
        tv.screenshot(path=f'{OUT}/03_intro.png')
        pids = [ph.evaluate('window.__pid') for ph in phones]
        rounds = 0; shots = set()
        t_end = time.time() + 600
        while time.time() < t_end:
            ph_ = tv.evaluate('__guess.phase')
            if ph_ == 'final': break
            if ph_ == 'ask':
                r = tv.evaluate('__guess.round'); c = tv.evaluate('__guess.q.correct')
                if f'a{r}' in shots: time.sleep(0.15); continue
                shots.add(f'a{r}'); time.sleep(1.5)
                if r == 1: tv.screenshot(path=f'{OUT}/04_ask.png'); phones[0].screenshot(path=f'{OUT}/05_phone_ask.png'); phones[2].screenshot(path=f'{OUT}/05b_phone_ask_land.png')
                if r % 4 == 3:
                    time.sleep(21)  # مهلة بدون جواب
                else:
                    w = (c + 1) % 4
                    phones[1].click(f'#pGrid .opt[data-i="{w}"]'); time.sleep(0.4)
                    assert tv.evaluate(f"__guess.q.locked.has('{pids[1]}')"), 'wrong locks'
                    if r == 1: phones[1].screenshot(path=f'{OUT}/06_phone_wrong.png'); tv.screenshot(path=f'{OUT}/06b_tv_wrong.png')
                    winner = phones[r % 3 if r % 3 != 1 else 0]
                    winner.click(f'#pGrid .opt[data-i="{c}"]'); time.sleep(0.5)
                    assert tv.evaluate('__guess.phase') == 'reveal'
                    if r == 1: tv.screenshot(path=f'{OUT}/07_circled.png')
                time.sleep(2)
                if r in (1, 3): tv.screenshot(path=f'{OUT}/08_reveal_r{r}.png'); winner_shot = phones[0].screenshot(path=f'{OUT}/09_phone_reveal_r{r}.png')
                rounds += 1
            time.sleep(0.15)
        assert tv.evaluate('__guess.phase') == 'final', 'match ended'
        time.sleep(2); tv.screenshot(path=f'{OUT}/10_final.png'); phones[0].screenshot(path=f'{OUT}/11_phone_final.png')
        seen = tv.evaluate("JSON.parse(localStorage.getItem('guess-seen'))")
        assert len(seen) == 10 and len(set(seen)) == 10, seen
        # مباراة ثانية ما تكرر
        phones[0].click('#btnNext'); time.sleep(1)
        assert tv.evaluate('__guess.phase') in ('intro', 'ask')
        deck2 = tv.evaluate('__guess.deck.map(d=>d.id)')
        assert not set(deck2) & set(seen), 'second match repeats'
        print('rounds', rounds, 'standings', tv.evaluate('JSON.stringify(__guess.standings().map(p=>[p.name,p.score]))'))
        b.close()
finally:
    srv.terminate()
bad_img = [u for u in bad_img if 'cdn.jsdelivr' not in u]
print('errors:', errors, 'bad:', bad_img[:5])
sys.exit(1 if errors or bad_img else 0)
