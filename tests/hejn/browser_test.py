"""اختبار متصفح لسباق الهجن: تلفزيون + ٣ جوالات (وضع local)"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hejn'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8771'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.on('console', lambda m: m.type == 'error' and errors.append('tv console: ' + m.text))
        tv.goto('http://localhost:8771/hejn/?tv&local=1')
        time.sleep(1.2); tv.screenshot(path=f'{OUT}/01_splash.png')
        time.sleep(3); tv.keyboard.press('Shift')
        code = tv.inner_text('#roomCode')
        phones = []
        for n in ['أبو ناصر', 'خالد', 'نايف']:
            ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844})
            ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
            ph.goto(f'http://localhost:8771/hejn/?room={code}&local=1')
            ph.fill('#inName', n); ph.click('#btnJoin'); phones.append(ph); time.sleep(0.3)
        time.sleep(0.8)
        phones[1].click('.coat[data-coat="majhum"]'); phones[2].click('.coat[data-coat="wadha"]'); phones[0].click('.coat[data-coat="hamra"]')
        time.sleep(0.8)
        coats = tv.evaluate('__derby.players.map(p=>p.coat)'); print('coats:', coats)
        assert coats == ['hamra', 'majhum', 'wadha'], coats
        tv.screenshot(path=f'{OUT}/02_lobby.png')
        phones[0].screenshot(path=f'{OUT}/03_phone_wait.png')
        print('audio ready:', tv.evaluate('__audioReady()'))
        phones[0].click('#btnStart')
        time.sleep(1.2); tv.screenshot(path=f'{OUT}/04_intro.png')
        time.sleep(5.2)
        assert tv.evaluate('__derby.phase') == 'race'
        rates = [12, 8, 5]
        t0 = time.time(); shot = False
        while tv.evaluate('__derby.phase') == 'race' and time.time() - t0 < 40:
            for i, ph in enumerate(phones):
                for _ in range(max(1, rates[i] // 4)):
                    ph.dispatch_event('#pad', 'pointerdown')
            time.sleep(0.25)
            if not shot and time.time() - t0 > 5:
                tv.screenshot(path=f'{OUT}/05_race.png'); phones[1].screenshot(path=f'{OUT}/06_phone_race.png'); shot = True
            if tv.evaluate('__derby.finished.length') == 1 and not os.path.exists(f'{OUT}/07_finish.png'):
                time.sleep(0.3); tv.screenshot(path=f'{OUT}/07_finish.png')
        assert tv.evaluate('__derby.phase') == 'result', tv.evaluate('__derby.phase')
        time.sleep(1.0); tv.screenshot(path=f'{OUT}/08_result.png'); phones[0].screenshot(path=f'{OUT}/09_phone_result.png')
        order = tv.evaluate('__derby.finished.map(r=>__derby.player(r.pid).name)')
        print('race 1 order:', order)
        assert order[0] == 'أبو ناصر', order
        # الشوط الثاني: تحمّل — نستعجل
        tv.evaluate('__derby.resultT = 0.1'); time.sleep(6.6)
        assert tv.evaluate('__derby.phase') == 'race' and tv.evaluate('__derby.raceIdx') == 1
        for _ in range(14):
            for _ in range(5): phones[0].dispatch_event('#pad', 'pointerdown')
            time.sleep(0.1)
        time.sleep(0.4)
        tv.screenshot(path=f'{OUT}/10_stamina_tv.png'); phones[0].screenshot(path=f'{OUT}/11_phone_stamina.png')
        print('stumbled:', tv.evaluate("__derby.runners[0].stun > 0 || __derby.runners[0].stam < 0.6"))
        # الطاسة
        tv.evaluate('__derby.endRace()'); tv.evaluate('__derby.resultT = 0.1'); time.sleep(6.6)
        assert tv.evaluate('__derby.raceIdx') == 2
        tv.evaluate('__derby.signal.next = 0.01'); time.sleep(0.3)
        tv.screenshot(path=f'{OUT}/12_signal_tv.png'); phones[2].screenshot(path=f'{OUT}/13_phone_signal.png')
        phones[2].dispatch_event('#grab', 'pointerdown'); time.sleep(0.3)
        print('boost winner:', tv.evaluate('__derby.signal.winner') == phones[2].evaluate('window.__pid'))
        # النهائي ثم التتويج
        tv.evaluate('__derby.endRace()'); tv.evaluate('__derby.resultT = 0.1'); time.sleep(6.6)
        tv.evaluate('__derby.endRace()'); tv.evaluate('__derby.resultT = 0.1'); time.sleep(2.5)
        assert tv.evaluate('__derby.phase') == 'final'
        tv.screenshot(path=f'{OUT}/14_podium.png'); phones[0].screenshot(path=f'{OUT}/15_phone_final.png')
        phones[1].click('#btnNext'); time.sleep(0.5)
        assert tv.evaluate('__derby.phase') == 'lobby'
        b.close()
finally:
    srv.terminate()
bad = [e for e in errors if 'Failed to load resource' not in e]
print('errors:', bad)
assert not bad
print('HEJN BROWSER TEST OK')
