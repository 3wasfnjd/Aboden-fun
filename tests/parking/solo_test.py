"""اختبار «العب لحالي» (الحلبة الدوّارة) على مقاس جوال، ويسجل فيديو"""
import subprocess, time, sys, os, glob
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/psolo'
LEVELS = [int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else '1,2,3,8,20,40').split(',')]
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8784'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errors = []; results = {}
QUIET = """(()=>{const l=__solo.lot,per=__soloF.G.per;const cs=Object.values(l.cars);
  if(l.stuck)return 'stuck'; if(cs.some(c=>c.st==='feed'||c.st==='enter'||c.st==='exit')||Object.keys(l.clearing||{}).length)return 0;
  return cs.filter(c=>c.st==='loop').every(c=>(c.d||0)>=per+0.5)?1:0})()"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2, record_video_dir=OUT, record_video_size={'width': 390, 'height': 844})
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        ph = ctx.new_page(); ph.on('pageerror', lambda e: errors.append(str(e)))
        ph.goto('http://localhost:8784/parking/'); time.sleep(0.8); ph.screenshot(path=f'{OUT}/00_splash.png')
        time.sleep(3.2); ph.screenshot(path=f'{OUT}/00_poster.png'); ph.click('#pStart', force=True); time.sleep(0.6); ph.screenshot(path=f'{OUT}/01_map.png'); ph.click('#mPlay', force=True); time.sleep(0.8)
        if ph.is_visible('#wGo'): ph.click('#wGo')
        for lvl in LEVELS:
            ph.evaluate(f'__solo.load({lvl})'); time.sleep(0.6)
            if ph.is_visible('#wGo'): ph.screenshot(path=f'{OUT}/L{lvl:02d}_intro.png'); ph.click('#wGo'); time.sleep(0.3)
            ph.screenshot(path=f'{OUT}/L{lvl:02d}_a.png')
            sol = ph.evaluate(f'__solo.levels[{lvl}].s')
            t = time.time(); i = 0; shot = False
            while time.time() - t < 150 and not ph.evaluate('__solo.done'):
                q = ph.evaluate(QUIET)
                if q == 'stuck': break
                if q == 1 and i < len(sol):
                    # نضغط فعلياً على الطابور بالشاشة
                    xy = ph.evaluate(f"(()=>{{const F=__soloF,G=F.G;return [F.X(G.feedX[{sol[i]}]),F.Y(G.feedY0)]}})()")
                    box = ph.locator('#scv').bounding_box(); ph.mouse.click(box['x'] + xy[0], box['y'] + xy[1]); i += 1
                    if i == 2 and not shot: time.sleep(0.9); ph.screenshot(path=f'{OUT}/L{lvl:02d}_b.png'); shot = True
                time.sleep(0.08)
            results[lvl] = ph.evaluate('__solo.done')
            time.sleep(1.4); ph.screenshot(path=f'{OUT}/L{lvl:02d}_c.png')
            ph.evaluate("document.getElementById('sWin').classList.add('hidden');document.getElementById('sFail').classList.add('hidden')")
        ph.click('#sBack'); time.sleep(0.6); ph.screenshot(path=f'{OUT}/map.png')
        ph.click('#mShop'); time.sleep(0.3); ph.click('#buyHam'); time.sleep(0.3); ph.screenshot(path=f'{OUT}/shop.png')
        ctx.close()
finally:
    srv.terminate()
print('results', results); print('errors:', errors[:6])
sys.exit(1 if errors or not all(results.values()) else 0)
