"""اختبار متصفح «قال الشايب»: تلفزيون + ٣ جوالات (واحد بحساسات محاكاة)"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shayeb'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8773'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
SENSOR_JS = """
window.__ori = {beta: 35, gamma: 0};
setInterval(() => {
  window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {beta: __ori.beta, gamma: __ori.gamma, alpha: 0}));
  window.dispatchEvent(new DeviceMotionEvent('devicemotion', {accelerationIncludingGravity: {x: 0, y: 6, z: 7.5}, acceleration: {x: 0, y: 0, z: 0}, rotationRate: {alpha: 0, beta: 0, gamma: 0}, interval: 16}));
}, 30);
"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.on('console', lambda m: m.type == 'error' and errors.append('tv console: ' + m.text))
        tv.goto('http://localhost:8773/shayeb/?tv&local=1')
        time.sleep(1.2); tv.screenshot(path=f'{OUT}/01_splash.png'); time.sleep(3)
        code = tv.inner_text('#roomCode')
        phones = []
        for i, n in enumerate(['أبو ناصر', 'خالد', 'نايف']):
            ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844})
            ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
            ph.goto(f'http://localhost:8773/shayeb/?room={code}&local=1')
            if i == 0: ph.evaluate(SENSOR_JS)
            ph.fill('#inName', n); ph.click('#btnJoin'); phones.append(ph); time.sleep(0.3)
        time.sleep(2.0)
        print('sensor states:', [ph.inner_text('#sensorState') for ph in phones])
        tv.screenshot(path=f'{OUT}/02_lobby.png'); phones[0].screenshot(path=f'{OUT}/03_phone_wait.png'); phones[1].screenshot(path=f'{OUT}/03b_phone_nosensor.png')
        tv.evaluate("__game._force = [{id:'flip', trap:false}, {id:'shake', trap:true}]")
        phones[0].click('#btnStart'); tv.bring_to_front()
        time.sleep(1.5); tv.screenshot(path=f'{OUT}/04_intro.png')
        time.sleep(3.0)
        assert tv.evaluate('__game.phase') == 'command' and tv.evaluate('__game.cmd.id') == 'flip'
        time.sleep(0.4)
        tv.screenshot(path=f'{OUT}/05_command.png'); phones[1].screenshot(path=f'{OUT}/06_phone_cmd_fallback.png')
        phones[0].evaluate('__ori.beta = 172')     # قلب الجوال
        phones[1].click('#doneBtn')                # زر بديل
        time.sleep(1.2)
        resp = tv.evaluate('JSON.stringify(__game.cmd.resp)'); print('resp flip:', resp)
        tv.screenshot(path=f'{OUT}/07_responses.png')
        time.sleep(4)
        assert tv.evaluate('__game.phase') in ('judge', 'command'), tv.evaluate('__game.phase')
        alive = tv.evaluate('__game.alive().map(p=>p.name)'); print('alive after flip:', alive)
        assert 'نايف' not in alive and len(alive) == 2, alive
        # الفخ: ما قال الشايب
        while tv.evaluate('__game.phase') != 'command': time.sleep(0.2)
        phones[0].evaluate('__ori.beta = 35')
        time.sleep(0.5)
        tv.screenshot(path=f'{OUT}/08_trap.png'); phones[0].screenshot(path=f'{OUT}/09_phone_trap.png')
        phones[1].click('#doneBtn')                # خالد انخدع
        time.sleep(2.6)
        tv.screenshot(path=f'{OUT}/10_trap_verdict.png')
        time.sleep(2.5)
        assert tv.evaluate('__game.phase') == 'final', tv.evaluate('__game.phase')
        time.sleep(1.5)
        tv.screenshot(path=f'{OUT}/11_final.png'); phones[0].screenshot(path=f'{OUT}/12_phone_final.png')
        print('winner:', tv.evaluate('__game.standings()[0].name'))
        assert tv.evaluate('__game.standings()[0].name') == 'أبو ناصر'
        phones[2].click('#btnNext'); time.sleep(0.4)
        assert tv.evaluate('__game.phase') == 'lobby'
        b.close()
finally:
    srv.terminate()
bad = [e for e in errors if 'Failed to load resource' not in e]
print('errors:', bad)
assert not bad
print('SHAYEB BROWSER TEST OK')
