"""اختبار متصفح «ركلات الحارة»: تلفزيون + جوال (عمودي) + كمبيوتر + بوت — مباراة كاملة عن طريق الأزرار"""
import subprocess, time, sys, os, random
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/rukla'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8784'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
random.seed(4)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.goto('http://localhost:8784/rukla/?tv&local=1'); time.sleep(1.2)
        tv.screenshot(path=f'{OUT}/00_splash.png'); time.sleep(3)
        code = tv.inner_text('#roomCode'); assert len(code) == 4, code
        phones = []
        for name, vp in [('عبودي', {'width': 390, 'height': 844}), ('ناصر', {'width': 1280, 'height': 800})]:
            ph = ctx.new_page(); ph.set_viewport_size(vp)
            ph.on('pageerror', lambda e, n=name: errors.append(n + ': ' + str(e)))
            ph.goto(f'http://localhost:8784/rukla/?room={code}&local=1'); time.sleep(0.6)
            ph.fill('#inName', name); ph.click('#btnJoin'); time.sleep(1.0)
            assert not ph.is_hidden('#pWait')
            phones.append(ph)
        phones[0].click('.jy[data-c="green"]'); time.sleep(0.3)
        phones[1].click('#botPlus'); time.sleep(0.5)
        phones[0].screenshot(path=f'{OUT}/01_phone_lobby.png'); phones[1].screenshot(path=f'{OUT}/01b_desktop_lobby.png')
        tv.screenshot(path=f'{OUT}/02_tv_lobby.png')
        assert len(tv.evaluate('__rk.players')) == 3
        print('colors', tv.evaluate("JSON.stringify(__rk.players.map(p=>[p.name,p.color]))"))
        assert tv.evaluate("__rk.players.find(p=>p.name==='عبودي').color") == 'green'
        phones[0].click('#btnStart'); tv.bring_to_front(); time.sleep(1.4)
        tv.screenshot(path=f'{OUT}/03_intro.png')
        byname = {'عبودي': phones[0], 'ناصر': phones[1]}
        seen = set(); shots = 0; t_end = time.time() + (int(os.environ.get('RKT','420'))); results = []
        while time.time() < t_end:
            ph_ = tv.evaluate('__rk.phase')
            if ph_ == 'final': break
            kname = tv.evaluate('__rk.kicker() && __rk.kicker().name')
            if ph_ == 'turn' and ('turn', kname) not in seen:
                seen.add(('turn', kname)); time.sleep(0.9); tv.screenshot(path=f'{OUT}/04_turn_{len(seen)}.png')
            if ph_ == 'aim':
                # المتوقعين
                for n, pg in byname.items():
                    if n != kname and pg.is_visible('#kGuess') and pg.get_attribute('#kGuess', 'data-locked') != '1':
                        pg.click(f'.g-btns button[data-g="{random.randint(0,2)}"]'); time.sleep(0.1); tv.bring_to_front()
                if kname in byname:
                    pg = byname[kname]
                    if pg.is_visible('#kAim') and pg.evaluate("!document.getElementById('swHand').classList.contains('hidden')"):
                        # سحب من الكورة لمكان عشوائي في المرمى (أحياناً بلفّة)
                        bb = pg.locator('#swBall').bounding_box(); gb = pg.locator('#pgoal').bounding_box()
                        sx, sy = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
                        tx = gb['x'] + gb['width'] * random.uniform(0.05, 0.95); ty = gb['y'] + gb['height'] * random.uniform(0.1, 0.9)
                        bend = random.choice([0, 0, 60, -60]); n = 14; dt = random.uniform(0.008, 0.02)
                        pg.mouse.move(sx, sy); pg.mouse.down()
                        for i in range(1, n + 1):
                            f = i / n
                            pg.mouse.move(sx + (tx - sx) * f + bend * 4 * f * (1 - f), sy + (ty - sy) * f); time.sleep(dt)
                        if 'aim' not in [s[0] for s in seen if isinstance(s, tuple)]:
                            seen.add(('aim', 'x')); pg.screenshot(path=f'{OUT}/05_phone_aim_{kname}.png')
                            other = [x for x in byname if x != kname][0]; byname[other].screenshot(path=f'{OUT}/05c_phone_guess.png')
                        pg.mouse.up(); tv.bring_to_front()
                        time.sleep(0.3)
                        if pg.is_visible('#kAim'): pg.screenshot(path=f'{OUT}/05d_phone_after.png')
                        tv.screenshot(path=f'{OUT}/05b_tv_aim.png')
            s = tv.evaluate('__rk.shot') if ph_ == 'shot' else None
            if s:
                key = ('shot', s['pid'], s['kick'], s['sd'])
                if key not in seen:
                    seen.add(key); shots += 1; results.append(s['result'])
                    if shots <= 6:
                        time.sleep(0.85); tv.screenshot(path=f'{OUT}/06_flight_{shots}_{s["result"]}.png')
                        time.sleep(0.75); tv.screenshot(path=f'{OUT}/07_result_{shots}_{s["result"]}.png')
                        if s['pid'] in [tv.evaluate(f"__rk.players.find(p=>p.name==='{n}').id") for n in byname]:
                            n = tv.evaluate(f"__rk.player('{s['pid']}').name"); byname[n].screenshot(path=f'{OUT}/08_phone_result_{shots}.png')
            if ph_ == 'between' and ('between', tv.evaluate('__rk.kick')) not in seen:
                seen.add(('between', tv.evaluate('__rk.kick'))); time.sleep(0.8); tv.screenshot(path=f'{OUT}/09_between_{tv.evaluate("__rk.kick")}.png'); phones[0].screenshot(path=f'{OUT}/09b_phone_between.png')
            if ph_ == 'sdIntro' and 'sd' not in seen:
                seen.add('sd'); time.sleep(0.8); tv.screenshot(path=f'{OUT}/10_sd.png')
            time.sleep(0.15)
        print('shots', shots, 'results', results, 'ERR', errors[:5])
        assert tv.evaluate('__rk.phase') == 'final', tv.evaluate('__rk.phase')
        for pl in tv.evaluate('__rk.players'):
            assert len(pl['res']) == 5, pl
        time.sleep(2.5); tv.screenshot(path=f'{OUT}/11_final.png')
        phones[0].screenshot(path=f'{OUT}/12_phone_final.png'); phones[1].screenshot(path=f'{OUT}/12b_desktop_final.png')
        print('standings', tv.evaluate("JSON.stringify(__rk.standings().map(p=>[p.name,p.pts,p.goals]))"))
        # العب مرة ثانية
        phones[1].click('#btnAgain'); time.sleep(1.5)
        assert tv.evaluate('__rk.phase') in ('intro', 'turn'), tv.evaluate('__rk.phase')
        assert all(len(pl['res']) == 0 for pl in tv.evaluate('__rk.players'))
        b.close()
finally:
    srv.terminate()
print('errors:', errors)
assert not errors
print('RUKLA BROWSER TEST OK')
