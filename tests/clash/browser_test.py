"""اختبار متصفح حلبة التصادم: تلفزيون + جوالين + بوتات، مباراة كاملة"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/clash'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8781'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(has_touch=False)
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.on('console', lambda m: m.type == 'error' and errors.append('tvc: ' + m.text))
        tv.goto('http://localhost:8781/clash/?tv&local=1'); time.sleep(1.2)
        tv.screenshot(path=f'{OUT}/00_splash.png'); time.sleep(3)
        code = tv.inner_text('#roomCode')
        phones = []
        for n, vp in [('عبودي', (844, 390)), ('ناصر', (390, 844))]:
            ph = ctx.new_page(); ph.set_viewport_size({'width': vp[0], 'height': vp[1]})
            ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
            ph.goto(f'http://localhost:8781/clash/?room={code}&local=1'); ph.fill('#inName', n); ph.click('#btnJoin'); phones.append(ph); time.sleep(0.5)
        time.sleep(0.8)
        phones[1].click('.cc[data-c="blue"]'); time.sleep(0.3)
        phones[1].click('.cc[data-c="red"]')  # محجوز — ما يتغير
        phones[0].click('#botPlus'); time.sleep(0.2); phones[0].click('#botPlus'); time.sleep(0.6)
        assert tv.evaluate('__clash.players.length') == 4, tv.evaluate('__clash.players.length')
        assert tv.evaluate('__clash.player(__clash.humans()[1].id).color') == 'blue'
        tv.screenshot(path=f'{OUT}/01_lobby.png'); phones[1].screenshot(path=f'{OUT}/02_phone_lobby.png'); phones[0].screenshot(path=f'{OUT}/02b_phone_lobby_land.png')
        phones[1].click('#btnStart')
        time.sleep(1.5); tv.screenshot(path=f'{OUT}/03_intro.png'); phones[0].screenshot(path=f'{OUT}/04_phone_intro.png')
        time.sleep(2.6)
        assert tv.evaluate('__clash.phase') == 'fight'
        # قيادة حقيقية بالعصا من الجوال الأول
        pid0 = phones[0].evaluate('window.__pid')
        box = phones[0].locator('#pad').bounding_box()
        x0, y0 = box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.6
        start = tv.evaluate(f"(()=>{{const c=__clash.car('{pid0}');return [c.x,c.y]}})()")
        phones[0].mouse.move(x0, y0); phones[0].mouse.down(); phones[0].mouse.move(x0 + 80, y0, steps=5)
        time.sleep(0.4); phones[0].screenshot(path=f'{OUT}/05_phone_drive.png')
        time.sleep(0.8)
        end = tv.evaluate(f"(()=>{{const c=__clash.car('{pid0}');return [c.x,c.y,c.ix,c.iy]}})()")
        phones[0].mouse.up()
        print('drive', start, end)
        assert end[2] > 0.8, 'stick input reached TV'
        # دفعة وسلاح من الجوال
        tv.evaluate(f"(()=>{{const c=__clash.car('{pid0}');c.weapon='rocket';c.ammo=1;c.fireCd=0}})()"); time.sleep(0.3)
        phones[0].screenshot(path=f'{OUT}/06_phone_armed.png')
        phones[0].click('#btnFire'); time.sleep(0.15)
        assert tv.evaluate(f"__clash.car('{pid0}').weapon") is None, 'fire from phone'
        tv.screenshot(path=f'{OUT}/07_rocket.png')
        phones[0].click('#btnBoost'); time.sleep(0.15)
        assert tv.evaluate(f"__clash.car('{pid0}').boostCd") > 1, 'boost from phone'
        # بعدها الجوالات تسوق بالبوت حتى تنتهي المباراة
        tv.evaluate("__clash.cars.forEach(c=>{if(!c.bot)c.bot={t:0}})")
        shots, t_end = set(), time.time() + 420
        while time.time() < t_end:
            ph_ = tv.evaluate('__clash.phase')
            if ph_ == 'final': break
            if ph_ == 'intro': tv.evaluate("__clash.cars.forEach(c=>{if(!c.bot)c.bot={t:0}})")
            r = tv.evaluate('__clash.round')
            ev = tv.evaluate('({sh:__clash.shots.map(s=>s.k), bub:__clash.cars.some(c=>c.bubble>0), R:__clash.R, t:__clash.t})')
            for k in ev['sh']:
                if f's{k}' not in shots: shots.add(f's{k}'); tv.screenshot(path=f'{OUT}/10_shot_{k}.png')
            if ev['bub'] and 'bub' not in shots: shots.add('bub'); tv.screenshot(path=f'{OUT}/11_bubble.png')
            if ph_ == 'fight' and f'f{r}' not in shots and ev['t'] > 6: shots.add(f'f{r}'); tv.screenshot(path=f'{OUT}/12_fight_r{r}.png'); phones[1].screenshot(path=f'{OUT}/13_phone_fight_r{r}.png')
            if ph_ == 'roundEnd' and f'e{r}' not in shots: shots.add(f'e{r}'); time.sleep(0.7); tv.screenshot(path=f'{OUT}/14_round_end_r{r}.png'); phones[0].screenshot(path=f'{OUT}/15_phone_round_end_r{r}.png')
            time.sleep(0.15)
        assert tv.evaluate('__clash.phase') == 'final'
        print('rounds', tv.evaluate('__clash.round'), tv.evaluate('JSON.stringify(__clash.standings().map(p=>[p.name,p.wins,p.kos]))'))
        time.sleep(2.5); tv.screenshot(path=f'{OUT}/20_final.png'); phones[0].screenshot(path=f'{OUT}/21_phone_final.png')
        phones[0].click('#btnNext'); time.sleep(0.8)
        assert tv.evaluate('__clash.phase') == 'lobby'
        b.close()
finally:
    srv.terminate()
print('errors:', errors)
sys.exit(1 if errors else 0)
