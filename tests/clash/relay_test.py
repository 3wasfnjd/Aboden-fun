"""اختبار الطريق الاحتياطي: جوال عادي + جوال عن طريق وسيط MQTT محلي"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..', 'public', 'games')
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8798'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
brk = subprocess.Popen(['node', os.path.join(HERE, '..', 'shared', 'mini_broker.mjs'), '8899'])
time.sleep(1.2); errors = []
R = 'relay=ws://localhost:8899'
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context()
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080}); tv.on('pageerror', lambda e: errors.append('tv ' + str(e)))
        tv.goto(f'http://localhost:8798/clash/?tv&local=1&{R}'); time.sleep(4)
        code = tv.inner_text('#roomCode')
        a = ctx.new_page(); a.goto(f'http://localhost:8798/clash/?room={code}&local=1'); a.fill('#inName', 'عادي'); a.click('#btnJoin'); time.sleep(1)
        ctx2 = b.new_context(); ctx2.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        r = ctx2.new_page(); r.set_viewport_size({'width': 844, 'height': 390}); r.on('pageerror', lambda e: errors.append('relay ' + str(e)))
        r.goto(f'http://localhost:8798/clash/?room={code}&local=1&{R}&relayonly=1'); r.fill('#inName', 'احتياطي'); r.click('#btnJoin'); time.sleep(3)
        names = tv.evaluate('__clash.players.map(p=>p.name)'); print('players', names)
        assert 'احتياطي' in names and 'عادي' in names
        assert not r.is_hidden('#pWait'), 'relay phone reached lobby'
        r.click('.cc[data-c="green"]'); time.sleep(1)
        rid = r.evaluate('window.__pid')
        assert tv.evaluate(f"__clash.player('{rid}').color") == 'green', 'relay phone message reached TV'
        tv.evaluate("__clash.setModes(['battle'])"); r.click('#btnStart')
        for _ in range(50):
            if tv.evaluate('__clash.phase') == 'fight': break
            time.sleep(0.2)
        assert tv.evaluate('__clash.phase') == 'fight'
        box = r.locator('#pad').bounding_box(); x0, y0 = box['x'] + box['width'] * .5, box['y'] + box['height'] * .6
        r.mouse.move(x0, y0); r.mouse.down(); r.mouse.move(x0 + 80, y0, steps=4); time.sleep(1)
        ix = tv.evaluate(f"__clash.car('{rid}').ix"); r.mouse.up(); print('relay input ix', ix)
        assert ix > 0.8
        tv.evaluate(f"(()=>{{const c=__clash.car('{rid}');c.weapon='laser';c.ammo=1;c.fireCd=0}})()"); time.sleep(0.6)
        assert 'ليزر' in r.inner_text('#ppWeap'), 'TV view reached relay phone'
        r.click('#btnFire'); time.sleep(0.6)
        assert tv.evaluate(f"__clash.car('{rid}').weapon") is None
        # الجوال العادي ما تأثر
        aid = a.evaluate('window.__pid'); assert tv.evaluate(f"!!__clash.car('{aid}')")
        r.screenshot(path='/tmp/relay_phone.png')
        b.close()
finally:
    srv.terminate(); brk.terminate()
print('errors', errors); sys.exit(1 if errors else 0)
