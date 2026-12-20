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
        # معايرة الإمالة على الجوال الأول
        p0 = phones[0]
        p0.evaluate("window.__mt=setInterval(()=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:window.__gx||0,y:window.__gy||-9.6,z:window.__gz||1.5}})),16)")
        p0.bring_to_front()
        print('mt', p0.evaluate("(()=>{let n=0;addEventListener('devicemotion',()=>n++);return new Promise(r=>setTimeout(()=>r(n),500))})()"))
        p0.click('#btnCal'); time.sleep(0.8)
        print('ctl', p0.evaluate('JSON.stringify(window.__ctl)'), p0.evaluate('typeof DeviceMotionEvent.requestPermission'))
        assert 'الدركسون' in p0.inner_text('#calT'), p0.inner_text('#calT')
        p0.screenshot(path=f'{OUT}/02_cal1.png')
        p0.click('#calBtn'); time.sleep(0.3)
        p0.evaluate("window.__gx=5.0"); time.sleep(0.4)
        assert 'تمام' in p0.inner_text('#calT'), p0.inner_text('#calT')
        p0.screenshot(path=f'{OUT}/03_cal_done.png')
        p0.click('#calBtn'); time.sleep(0.3); p0.evaluate("window.__gx=0")
        assert 'إمالة' in p0.inner_text('#ctlState')
        # مساعدة القيادة شغالة افتراضياً ونقدر نطفيها
        time.sleep(0.4)
        assert tv.evaluate("__ride.players.find(p=>p.name==='عبودي').assist") is True
        p0.click('#btnAssist'); time.sleep(0.4)
        assert tv.evaluate("__ride.players.find(p=>p.name==='عبودي').assist") is False
        p0.click('#btnAssist'); time.sleep(0.4)
        assert tv.evaluate("__ride.players.find(p=>p.name==='عبودي').assist") is True
        p0.screenshot(path=f'{OUT}/03b_assist.png')
        # الثاني باللمس
        phones[1].click('#btnTouch'); time.sleep(0.2)
        assert 'سحب' in phones[1].inner_text('#ctlState')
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
        # إمالة يمين → التوجيه في التلفزيون يمين
        p0.evaluate("window.__gx=3.0"); time.sleep(0.5)
        tin = tv.evaluate("__ride.car(__ride.players.find(p=>p.name==='عبودي').id).tin"); print('tilt tin', tin)
        assert tin > 0.4, tin
        p0.screenshot(path=f'{OUT}/08_phone_tilt.png')
        p0.evaluate("window.__gx=-3.0"); time.sleep(0.4)
        tin = tv.evaluate("__ride.car(__ride.players.find(p=>p.name==='عبودي').id).tin"); print('tilt left tin', tin); assert tin < -0.4
        p0.evaluate("window.__gx=0"); time.sleep(0.3)
        # لمس على الجوال الثاني
        ph = phones[1]; ph.bring_to_front(); box = ph.locator('#touchZone').bounding_box()
        ph.mouse.move(box['x'] + 420, box['y'] + 200); ph.mouse.down(); ph.mouse.move(box['x'] + 520, box['y'] + 200, steps=5); time.sleep(0.3)
        tin2 = tv.evaluate("__ride.car(__ride.players.find(p=>p.name==='ناصر').id).tin"); print('touch tin', tin2); assert tin2 > 0.4
        ph.mouse.up(); time.sleep(0.2)
        assert ph.locator('#btnJump').count() == 0 and ph.locator('#btnBrake').count() == 0
        # التيربو: نعبّيه ونضغط الزر
        tv.evaluate("__ride.car(__ride.players.find(p=>p.name==='ناصر').id).nitro=1"); time.sleep(0.4)
        assert 'ready' in ph.get_attribute('#btnNitro', 'class')
        ph.screenshot(path=f'{OUT}/09_nitro_ready.png')
        ph.click('#btnNitro', force=True); time.sleep(0.2)
        nb = tv.evaluate("(()=>{const c=__ride.car(__ride.players.find(p=>p.name==='ناصر').id);return [c.boost,c.ram,c.nitro]})()"); print('nitro', nb)
        assert nb[0] > 0.5 and nb[2] < 0.2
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
