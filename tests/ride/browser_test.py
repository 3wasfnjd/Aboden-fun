"""اختبار متصفح سباق الجسور: تلفزيون + جوالين (إمالة ولمس) + بوتات"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ride'
FULL = '--full' in sys.argv
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8783'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
MOTION = "(([x,y,z])=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x,y,z}})))"
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.on('console', lambda m: m.type == 'error' and errors.append('tvc: ' + m.text))
        tv.goto('http://localhost:8783/ride/?tv&local=1'); time.sleep(1.2)
        tv.screenshot(path=f'{OUT}/00_splash.png'); time.sleep(3)
        code = tv.inner_text('#roomCode'); assert len(code) == 4, code
        phones = []
        for i, name in enumerate(['عبودي', 'ناصر']):
            ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844})
            ph.on('pageerror', lambda e, n=name: errors.append(n + ': ' + str(e)))
            ph.goto(f'http://localhost:8783/ride/?room={code}&local=1'); time.sleep(0.6)
            ph.fill('#inName', name); ph.click('#btnJoin'); time.sleep(1.0)
            assert not ph.is_hidden('#pWait'), 'phone in lobby'
            phones.append(ph)
        phones[0].screenshot(path=f'{OUT}/01_phone_lobby.png')
        p0 = phones[0]
        phones[1].click('#botPlus'); phones[1].click('#botPlus'); phones[1].click('#botPlus'); time.sleep(0.6)
        phones[1].click('.cc[data-c="red"]'); time.sleep(0.5)
        tv.screenshot(path=f'{OUT}/04_tv_lobby.png')
        assert len(tv.evaluate('__ride.players')) == 5
        phones[1].click('#btnStart'); time.sleep(1.3)
        tv.screenshot(path=f'{OUT}/05_intro.png'); phones[0].set_viewport_size({'width': 844, 'height': 390}); phones[1].set_viewport_size({'width': 844, 'height': 390})
        time.sleep(1.0); phones[0].screenshot(path=f'{OUT}/06_phone_intro.png')
        for _ in range(60):
            if tv.evaluate('__ride.phase') == 'count': break
            time.sleep(0.1)
        time.sleep(0.5); tv.screenshot(path=f'{OUT}/07_lights.png')
        for _ in range(60):
            if tv.evaluate('__ride.phase') == 'race': break
            time.sleep(0.1)
        ph = phones[1]; ph.bring_to_front()
        assert ph.locator('#btnJump').count() == 0 and ph.locator('#wheel').count() == 0
        tv.evaluate("__ride.car(__ride.players.find(p=>p.name==='ناصر').id).nitro=0")
        time.sleep(0.3)
        for i in range(22):
            ph.mouse.click(300 + (i % 3) * 20, 200); time.sleep(0.07)
        time.sleep(0.5)
        n = tv.evaluate("__ride.car(__ride.players.find(p=>p.name==='ناصر').id).nitro"); print('nitro after taps', n)
        assert n >= 0.99, n
        assert 'ready' in ph.get_attribute('#btnNitro', 'class')
        ph.screenshot(path=f'{OUT}/09_nitro_ready.png')
        print('el at btn', ph.evaluate("(()=>{const r=document.getElementById('btnNitro').getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e.id||e.className+' '+JSON.stringify([r.x,r.y,r.width])})()"))
        ph.click('#btnNitro', force=True); time.sleep(0.25)
        for _ in range(15):
            nb = tv.evaluate("(()=>{const c=__ride.car(__ride.players.find(p=>p.name==='ناصر').id);return [c.boost,c.ram,c.nitro]})()")
            if nb[2] < 0.2: break
            time.sleep(0.1)
        print('nitro', nb)
        assert nb[1] > 0.3 and nb[2] < 0.2
        ph.mouse.click(300, 200); time.sleep(0.3); ph.screenshot(path=f'{OUT}/09b_tapping.png')
        # نخلي البوت يسوق عن الجميع
        tv.evaluate("__ride.cars.forEach(c=>{c.bot=true;c.skill=0.92;c.blat=0;c.bt=0;c.wob=0})")
        shots = 0; t_end = time.time() + (400 if FULL else 70); seen = set()
        while time.time() < t_end:
            ph_ = tv.evaluate('__ride.phase')
            if ph_ == 'race':
                tv.evaluate("__ride.cars.forEach(c=>{if(!c.bot){c.bot=true;c.skill=0.92;c.blat=0;c.bt=0;c.wob=0}})")
                k = int(tv.evaluate('__ride.t') // 9)
                key = (tv.evaluate('__ride.race'), k)
                if key not in seen and k < 7:
                    seen.add(key); tv.screenshot(path=f'{OUT}/10_race{key[0]}_{k}.png')
                    if k == 2: phones[0].screenshot(path=f'{OUT}/11_phone_race{key[0]}.png')
            if ph_ == 'results' and ('r', tv.evaluate('__ride.race')) not in seen:
                seen.add(('r', tv.evaluate('__ride.race'))); time.sleep(1.2); tv.screenshot(path=f'{OUT}/12_results{tv.evaluate("__ride.race")}.png'); phones[0].screenshot(path=f'{OUT}/13_phone_results.png')
                if not FULL: break
            if ph_ == 'final':
                time.sleep(1.5); tv.screenshot(path=f'{OUT}/20_final.png'); phones[0].screenshot(path=f'{OUT}/21_phone_final.png'); break
            time.sleep(0.4)
        print('phase', tv.evaluate('__ride.phase'), 'race', tv.evaluate('__ride.race'))
        assert tv.evaluate('__ride.phase') in ('results', 'final', 'intro', 'count')
        b.close()
finally:
    srv.terminate()
print('errors:', errors)
assert not errors
