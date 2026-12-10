"""اختبار متصفح البلوت: تلفزيون + جوالين، والباقي آلي"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/baloot'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8775'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []

def wait(cond, t=20):
    end = time.time() + t
    while time.time() < end:
        if cond(): return True
        time.sleep(0.15)
    return False

try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.goto('http://localhost:8775/baloot/?tv&local=1')
        time.sleep(1.2); tv.screenshot(path=f'{OUT}/01_splash.png'); time.sleep(3)
        code = tv.inner_text('#roomCode')
        phones = []
        for n in ['بو ناصر', 'خالد']:
            ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844})
            ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
            ph.goto(f'http://localhost:8775/baloot/?room={code}&local=1')
            ph.fill('#inName', n); ph.click('#btnJoin'); phones.append(ph); time.sleep(0.4)
        time.sleep(1.2)
        # خالد يجلس مقابل بو ناصر (خويّه)
        phones[1].click('.p-seat.q2'); time.sleep(0.6)
        tv.screenshot(path=f'{OUT}/02_lobby.png'); phones[0].screenshot(path=f'{OUT}/03_phone_lobby.png')
        seats = tv.evaluate('__game.seats.map(s=>s&&s.name)'); print('seats', seats)
        assert seats[0] == 'بو ناصر' and seats[2] == 'خالد', seats
        phones[0].click('#btnStart')
        assert wait(lambda: tv.evaluate('__game.phase') == 'bid', 5)
        assert tv.evaluate('__game.seats.filter(s=>s.bot).length') == 2
        time.sleep(1.0)
        tv.screenshot(path=f'{OUT}/04_bid_tv.png')
        # نلعب عدة جولات: الجوالات تختار أول خيار مسموح
        shots = set(); hands = 0
        def act(ph, idx):
            try:
                if ph.locator('[data-bid="pass"]').count():
                    if 'bidphone' not in shots: ph.screenshot(path=f'{OUT}/05_phone_bid.png'); shots.add('bidphone')
                    btn = '[data-bid="sun"]' if (hands % 2 == 0 and ph.locator('[data-bid="sun"]').count()) else '[data-bid="pass"]'
                    ph.click(btn); return
                if ph.locator('[data-dbl="0"]').count(): ph.click('[data-dbl="0"]'); return
                if ph.locator('.pg-hand.myturn').count():
                    legal = ph.locator('.pg-hand .pc:not(.dim)')
                    if legal.count():
                        if 'playphone' not in shots: ph.screenshot(path=f'{OUT}/06_phone_play.png'); shots.add('playphone')
                        seat = tv.evaluate(f"__game.seatOf('{ph.evaluate('window.__pid')}')")
                        good = tv.evaluate(f'__game.legalFor({seat})')
                        c = good[0]
                        loc = f'.pg-hand .pc[data-c="{c}"]'; last = ph.locator('.pg-hand .pc').last.get_attribute('data-c') == c
                        pos = None if last else {'x': 12, 'y': 50}
                        ph.click(loc, position=pos, timeout=4000); time.sleep(0.15); ph.click(loc, position=pos, timeout=4000)
            except Exception as e:
                errors.append('act: ' + str(e)[:300]); print('ACT ERR', str(e)[:300])
        end = time.time() + 150
        while time.time() < end and hands < 3:
            for i, ph in enumerate(phones): act(ph, i)
            ph_ = tv.evaluate('__game.phase')
            if ph_ == 'play' and 'tvplay' not in shots and tv.evaluate('__game.h.trick.length') >= 3:
                tv.screenshot(path=f'{OUT}/07_tv_play.png'); shots.add('tvplay')
            if ph_ == 'handEnd' and f'res{hands}' not in shots:
                time.sleep(1.6); tv.screenshot(path=f'{OUT}/08_result_{hands}.png'); phones[0].screenshot(path=f'{OUT}/09_phone_result_{hands}.png')
                shots.add(f'res{hands}'); hands += 1
                wait(lambda: tv.evaluate('__game.phase') != 'handEnd', 10)
            time.sleep(0.2)
        print('hands', hands, 'score', tv.evaluate('__game.score'), 'history', tv.evaluate('JSON.stringify(__game.history.map(h=>h.label))'))
        assert hands >= 2, 'too few hands played'
        # التقييد: لاعب يلعب ورقة غلط والآلي يقيّده
        tv.screenshot(path=f'{OUT}/10_tv_after.png')
        # لاعب ثالث يدخل متأخر مكان آلي
        ph3 = ctx.new_page(); ph3.set_viewport_size({'width': 390, 'height': 844})
        ph3.goto(f'http://localhost:8775/baloot/?room={code}&local=1')
        ph3.fill('#inName', 'نايف'); ph3.click('#btnJoin'); time.sleep(1.5)
        print('after late join', tv.evaluate('__game.seats.map(s=>s.name+(s.bot?"(آلي)":""))'))
        assert tv.evaluate("__game.seats.some(s=>s.name==='نايف' && !s.bot)")
        ph3.screenshot(path=f'{OUT}/11_late_phone.png')
        # صورة ورقة كبيرة لكل الرتب
        tv.evaluate("""(()=>{const d=document.createElement('div');d.id='deck';d.style.cssText='position:absolute;inset:0;z-index:99;background:#0d2a1f;display:flex;flex-wrap:wrap;gap:14px;padding:30px;align-content:flex-start';
          for(const s of 'SHDC')for(const r of 'AKQJT987'){d.insertAdjacentHTML('beforeend',window.__cardHTML(r+s))}document.getElementById('stage').appendChild(d)})()""")
        time.sleep(1.2)
        tv.screenshot(path=f'{OUT}/12_deck.png')
        b.close()
finally:
    srv.terminate()
print('errors:', errors)
sys.exit(1 if errors else 0)
