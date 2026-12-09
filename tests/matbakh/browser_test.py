"""اختبار متصفح: تلفزيون + ٣ جوالات في وضع local (BroadcastChannel)"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765'], cwd=ROOT,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.on('console', lambda m: m.type == 'error' and errors.append('tv console: ' + m.text))
        tv.goto('http://localhost:8765/matbakh/?tv&local=1')
        time.sleep(1.0)
        tv.screenshot(path=f'{OUT}/01_splash.png')
        time.sleep(3)
        tv.keyboard.press('Enter')
        time.sleep(0.5)
        print('audio ready:', tv.evaluate('__audioReady()'), '|', tv.inner_text('#soundState'))
        code = tv.inner_text('#roomCode')
        assert len(code) == 4, code
        names = ['ناصر', 'جود', 'نجد']
        phones = []
        for n in names:
            ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844})
            ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
            ph.goto(f'http://localhost:8765/matbakh/?room={code}&local=1')
            ph.evaluate("localStorage.clear()")
            ph.fill('#inName', n)
            ph.click('#btnJoin')
            phones.append(ph)
            time.sleep(0.4)
        time.sleep(0.8)
        tv.screenshot(path=f'{OUT}/02_lobby.png')
        phones[0].screenshot(path=f'{OUT}/03_phone_wait.png')
        assert tv.evaluate('__kitchen.connected().length') == 3
        phones[0].click('#btnStart')
        time.sleep(1.5)
        tv.screenshot(path=f'{OUT}/04_intro.png')
        time.sleep(3.5)
        assert tv.evaluate('__kitchen.phase') == 'play'
        ids = tv.evaluate('__kitchen.players.map(p=>p.id)')
        pid_page = {}
        for ph in phones:
            pid = ph.evaluate("window.__pid")
            pid_page[pid] = ph

        def add_next(correct=True):
            info = tv.evaluate("""(c)=>{const k=__kitchen,o=k.orders[0]; if(!o||k.smokeT>0||k.gasOff) return null;
              let ing = c ? o.dish.ing.find(x=>!k.pot.includes(x)) : k.kitchenIngs.find(x=>!o.dish.ing.includes(x));
              if(!ing) return null; const p=k.players.find(p=>p.ings.includes(ing)); return {ing, pid:p.id}}""", correct)
            if not info: return False
            pid_page[info['pid']].dispatch_event(f".ing[data-ing=\"{info['ing']}\"]", 'pointerdown')
            return True

        add_next(); time.sleep(0.3); add_next(); time.sleep(0.15)
        tv.screenshot(path=f'{OUT}/05_cooking.png')
        reader = tv.evaluate('__kitchen.orders[0].reader')
        pid_page[reader].screenshot(path=f'{OUT}/06_phone_recipe.png')
        other = [ph for pid, ph in pid_page.items() if pid != reader][0]
        other.screenshot(path=f'{OUT}/07_phone_ings.png')
        served0 = tv.evaluate('__kitchen.served')
        for _ in range(12):
            add_next(); time.sleep(0.25)
        served1 = tv.evaluate('__kitchen.served')
        assert served1 > served0, 'no dish served'
        # خطأ متعمد
        tv.evaluate('__kitchen.day.decoys')
        if add_next(False):
            time.sleep(0.3)
            tv.screenshot(path=f'{OUT}/08_burn.png')
        time.sleep(2.6)
        # انقطاع الغاز
        tv.evaluate("__kitchen.fireEvent('gas')")
        time.sleep(0.5)
        tv.screenshot(path=f'{OUT}/09_gas_tv.png')
        phones[1].screenshot(path=f'{OUT}/10_gas_phone.png')
        need = tv.evaluate('__kitchen.gasNeed')
        for i in range(need + 2):
            phones[i % 3].dispatch_event('#gasBtn', 'pointerdown')
            time.sleep(0.03)
        time.sleep(0.4)
        assert tv.evaluate('__kitchen.gasOff') is False, 'gas still off'
        tv.evaluate("__kitchen.fireEvent('cat')")
        time.sleep(1.2)
        tv.screenshot(path=f'{OUT}/11_cat.png')
        # تحديات جديدة
        time.sleep(1.4)
        tv.evaluate("__kitchen.fireEvent('vip')"); time.sleep(0.8)
        tv.evaluate("__kitchen.orders[0].ordered = true"); tv.evaluate("__kitchen.fireEvent('smudge')"); time.sleep(0.6)
        rd = tv.evaluate('__kitchen.orders[0].reader')
        pid_page[rd].screenshot(path=f'{OUT}/11b_phone_smudge_ordered.png')
        tv.evaluate("__kitchen.fireEvent('dark')"); time.sleep(0.8)
        tv.screenshot(path=f'{OUT}/11c_dark_vip.png')
        tv.evaluate("__kitchen.darkT = 0.05"); time.sleep(0.4)
        tv.evaluate("__kitchen.fireEvent('fire')"); time.sleep(0.6)
        tv.screenshot(path=f'{OUT}/11d_fire_tv.png'); phones[0].screenshot(path=f'{OUT}/11e_fire_phone.png')
        for ph in phones:
            for _ in range(3): ph.dispatch_event('#fireBtn', 'pointerdown'); time.sleep(0.05)
        time.sleep(0.5)
        assert tv.evaluate('__kitchen.fireOn') is False, 'fire still on'
        before = tv.evaluate('__kitchen.orders[0] && __kitchen.orders[0].dish.id')
        tv.evaluate("__kitchen.fireEvent('change')"); time.sleep(0.6)
        assert tv.evaluate('__kitchen.orders[0].dish.id') != before
        tv.screenshot(path=f'{OUT}/11f_change.png')
        print('awake TV:', tv.evaluate("import('/shared/keepawake.js').then(m=>JSON.stringify(m.awakeState())).catch(e=>'n/a')"))
        # نهاية اليوم
        tv.evaluate('__kitchen.score = 900; __kitchen.timeLeft = 0.5')
        time.sleep(2.2)
        assert tv.evaluate('__kitchen.phase') == 'dayEnd'
        tv.screenshot(path=f'{OUT}/12_dayend.png')
        phones[2].screenshot(path=f'{OUT}/13_phone_end.png')
        phones[2].click('#btnNext')
        time.sleep(0.6)
        assert tv.evaluate('__kitchen.phase') == 'intro' and tv.evaluate('__kitchen.dayIndex') == 1
        print('served', served1, 'stars day1', tv.evaluate('__kitchen.results[0].stars'))
        b.close()
finally:
    srv.terminate()
print('errors:', errors)
assert not [e for e in errors if 'Failed to load resource' not in e], errors
print('BROWSER TEST OK')
