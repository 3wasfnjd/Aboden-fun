"""اختبار «العب لحالي» على الجوال"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/psolo'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8781'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        ph = ctx.new_page(); ph.on('pageerror', lambda e: errors.append(str(e)))
        ph.goto('http://localhost:8781/parking/'); time.sleep(1.5)
        ph.screenshot(path=f'{OUT}/00_home.png')
        ph.click('#btnSolo'); time.sleep(1.2)
        ph.screenshot(path=f'{OUT}/01_level1.png')
        box = ph.locator('#scv').bounding_box()
        def tap(i):
            x, y = ph.evaluate(f'__soloTap({i})'); ph.mouse.click(box['x'] + x, box['y'] + y)
        def solve(shot=None):
            for step in range(80):
                if ph.evaluate('__solo.won'): return True
                mv = ph.evaluate("(()=>{const m=window.__lotm;return null})()")
                path = ph.evaluate("import('./js/lot.js?v=2').then(m=>{const p=m.solvePath(__solo.lanes,40000);return p&&p[0]})")
                if not path: return False
                tap(path[0]); time.sleep(0.05); tap(path[1]); time.sleep(0.25)
                if shot and step == 1: time.sleep(0.15); ph.screenshot(path=shot)
            return ph.evaluate('__solo.won')
        assert solve(f'{OUT}/02_moving.png'), 'level 1 solved'
        time.sleep(1.4); ph.screenshot(path=f'{OUT}/03_win.png')
        ph.click('#sNext'); time.sleep(0.8)
        assert ph.evaluate('__solo.level') == 2
        # تلميح + تراجع
        ph.click('#sHint'); time.sleep(0.4); ph.screenshot(path=f'{OUT}/04_hint.png')
        tap(0); time.sleep(0.05)
        ph.click('#sReset') if False else None
        for lv in (2, 3, 4, 5, 6, 7):
            ph.evaluate(f'__solo.load({lv})'); time.sleep(0.4)
            assert solve(f'{OUT}/05_l{lv}.png' if lv in (7,) else None), f'level {lv}'
            time.sleep(1.2)
            ph.evaluate("document.getElementById('sWin').classList.add('hidden')")
        ph.evaluate('__solo.load(16)'); time.sleep(0.6); ph.screenshot(path=f'{OUT}/06_l16.png')
        ph.click('#sLevels'); time.sleep(0.5); ph.screenshot(path=f'{OUT}/07_map.png')
        st = ph.evaluate("localStorage.getItem('park-solo')"); print('saved', st[:120])
        ph.reload(); time.sleep(0.5); ph.click('#btnSolo'); time.sleep(0.8)
        print('resume level', ph.evaluate('__solo.level'))
finally:
    srv.terminate()
print('errors:', errors[:8]); sys.exit(1 if errors else 0)
