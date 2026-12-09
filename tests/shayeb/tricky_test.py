"""اختبار التمويه + زر الرئيسية + لاعب يدخل متأخر"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shayeb_tricky'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8774'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
SENSOR_JS = """window.__ori={beta:35,gamma:0};setInterval(()=>{window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:__ori.beta,gamma:__ori.gamma,alpha:0}));
window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:0,y:6,z:7.5},acceleration:{x:0,y:0,z:0},rotationRate:{alpha:0,beta:0,gamma:0},interval:16}));},30);"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.goto('http://localhost:8774/shayeb/?tv&local=1'); time.sleep(4.2)
        code = tv.inner_text('#roomCode')
        A = ctx.new_page(); A.set_viewport_size({'width': 390, 'height': 844}); A.on('pageerror', lambda e: errors.append('A: ' + str(e)))
        A.goto(f'http://localhost:8774/shayeb/?room={code}&local=1'); A.evaluate(SENSOR_JS); A.fill('#inName', 'أبو ناصر'); A.click('#btnJoin')
        B = ctx.new_page(); B.set_viewport_size({'width': 390, 'height': 844}); B.on('pageerror', lambda e: errors.append('B: ' + str(e)))
        B.goto(f'http://localhost:8774/shayeb/?room={code}&local=1'); B.fill('#inName', 'خالد'); B.click('#btnJoin')
        time.sleep(2)
        tv.evaluate("__game._force=[{id:'stroopInk'},{id:'count'},{id:'labels'},{id:'opposite'},{id:'except'},{id:'math'},{id:'stroopWord'}]")
        A.click('#btnStart'); time.sleep(4.3)
        def wait_cmd(seq):
            for _ in range(80):
                if tv.evaluate('__game.phase') == 'command' and tv.evaluate('__game.cmd.seq') == seq: return
                time.sleep(0.1)
            raise Exception('no command ' + str(seq))
        def answer(page, cmd, right=True):
            if cmd.get('choices'):
                ids = [c['id'] for c in cmd['choices']]
                if cmd.get('avoid'): pick = [i for i in ids if (i != cmd['avoid']) == right][0]
                else: pick = cmd['target'] if right else [i for i in ids if i != cmd['target']][0]
                page.dispatch_event(f'.colors button[data-c="{pick}"]', 'pointerdown')
            elif cmd.get('count'):
                n = cmd['count'] if right else cmd['count'] + 1
                for _ in range(n): page.dispatch_event('#tapPad', 'pointerdown'); time.sleep(0.03)
                page.click('#countDone')
        for seq, name in enumerate(['stroopInk', 'count', 'labels', 'opposite', 'except', 'math'], start=1):
            wait_cmd(seq); time.sleep(0.5)
            cmd = tv.evaluate('JSON.parse(JSON.stringify(__game.cmd))')
            assert cmd['id'] == name, (cmd['id'], name)
            if seq in (1, 3):
                tv.screenshot(path=f'{OUT}/{seq:02d}_{name}_tv.png'); A.screenshot(path=f'{OUT}/{seq:02d}_{name}_phone.png')
            if name == 'opposite':
                A.evaluate('__ori.gamma = ' + ('-60' if cmd['detect'] == 'tiltL' else '60'))
                B.screenshot(path=f'{OUT}/04_opposite_nosensor.png')
                B.click(f'.colors.two button[data-d="{cmd["detect"]}"]')
                time.sleep(0.8); A.evaluate('__ori.gamma = 0')
            else:
                answer(A, cmd); answer(B, cmd)
            time.sleep(0.6)
            print(name, tv.evaluate('JSON.stringify(Object.values(__game.cmd.resp))'))
            if seq == 2:
                # لاعب يدخل متأخر
                C = ctx.new_page(); C.set_viewport_size({'width': 390, 'height': 844}); C.on('pageerror', lambda e: errors.append('C: ' + str(e)))
                C.goto(f'http://localhost:8774/shayeb/?room={code}&local=1'); C.fill('#inName', 'نايف'); C.click('#btnJoin')
        time.sleep(3)
        C.screenshot(path=f'{OUT}/07_late_joiner.png')
        print('late text:', C.inner_text('#ppState')[:60])
        assert 'القيم الجاي' in C.inner_text('#ppState')
        assert len(tv.evaluate('__game.alive()')) == 2, 'both should be alive'
        # زر الرئيسية من الجوال
        tv.screenshot(path=f'{OUT}/08_tv_home_button.png')
        B.click('.hb-phone'); time.sleep(0.3); B.screenshot(path=f'{OUT}/09_phone_home_confirm.png')
        B.click('.hb-yes'); time.sleep(0.6)
        assert tv.evaluate('__game.phase') == 'lobby'
        assert tv.evaluate('__game.connected().length') == 3
        # زر الرئيسية من التلفزيون (Escape)
        A.click('#btnStart'); time.sleep(1)
        tv.keyboard.press('Escape'); time.sleep(0.3); tv.screenshot(path=f'{OUT}/10_tv_home_confirm.png')
        tv.keyboard.press('Enter'); time.sleep(0.4)
        print('after TV Enter on default (لا):', tv.evaluate('__game.phase'))
        tv.keyboard.press('Escape'); time.sleep(0.3); tv.keyboard.press('ArrowRight'); tv.keyboard.press('Enter'); time.sleep(0.5)
        print('after choosing yes:', tv.evaluate('__game.phase'))
        assert tv.evaluate('__game.phase') == 'lobby'
        b.close()
finally:
    srv.terminate()
print('errors:', errors); assert not errors
print('TRICKY TEST OK')
