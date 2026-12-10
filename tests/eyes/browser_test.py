"""اختبار متصفح تحدّى عيونك: تلفزيون + ٣ جوالات"""
import subprocess, time, sys, os, random
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/eyes'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8776'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context()
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
        tv = ctx.new_page(); tv.set_viewport_size({'width': 1920, 'height': 1080})
        tv.on('pageerror', lambda e: errors.append('tv: ' + str(e)))
        tv.goto('http://localhost:8776/eyes/?tv&local=1'); time.sleep(4)
        code = tv.inner_text('#roomCode')
        phones = []
        for n in ['عبودي', 'خالد', 'نايف']:
            ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844})
            ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
            ph.goto(f'http://localhost:8776/eyes/?room={code}&local=1'); ph.fill('#inName', n); ph.click('#btnJoin'); phones.append(ph); time.sleep(0.4)
        time.sleep(1)
        tv.screenshot(path=f'{OUT}/01_lobby.png'); phones[0].screenshot(path=f'{OUT}/02_phone_lobby.png')
        phones[0].click('#btnStart')
        time.sleep(1.2); tv.screenshot(path=f'{OUT}/03_intro.png')
        shots = set(); skill = [0.95, 0.7, 0.45]
        end = time.time() + 400
        while time.time() < end:
            ph_ = tv.evaluate('__game.phase')
            if ph_ == 'end': break
            st = tv.evaluate('({t:__game.ch&&__game.ch.type, r:__game.round, f:__game.finalRound, open:__game.canAnswer(), el:__game.phase==="show"?__game.elapsed():0, w:__game.ch?__game.ch.watchMs:0})')
            key = f"{st['t']}{st['r']}{st['f']}"
            if ph_ == 'show' and key not in shots and st['el'] > (st['w'] * 0.55 if st['w'] else 1800):
                shots.add(key); tv.screenshot(path=f'{OUT}/10_{st["r"]:02d}_{st["f"]}_{st["t"]}.png')
                if st['t'] in ('reverse', 'cups', 'count') and f'ph{st["t"]}' not in shots:
                    shots.add(f'ph{st["t"]}'); time.sleep(max(0, (st['w'] - st['el']) / 1000) + 0.3); phones[1].screenshot(path=f'{OUT}/20_phone_{st["t"]}.png')
            if ph_ == 'show' and st['open'] and st['el'] > st['w'] + 1500:
                for i, ph in enumerate(phones):
                    if random.random() > 0.5: continue
                    v = ph.evaluate('1')
                    pid = ph.evaluate('window.__pid')
                    info = tv.evaluate(f"(()=>{{const p=__game.players.get('{pid}');const c=__game.ch;return {{done:p.done,out:p.out,fz:__game.now<p.frozenUntil,right:c.type==='count'?c.options.indexOf(c.answer):c.answer,cells:c.cells}}}})()")
                    if info['done'] or info['out'] or info['fz']: continue
                    cell = info['right'] if random.random() < skill[i] else (info['right'] + 1) % info['cells']
                    btn = ph.locator(f'.pad-btn[data-c="{cell}"]')
                    if btn.count() and btn.is_enabled():
                        btn.click(timeout=2000)
                        if 'wrongph' not in shots and cell != info['right']: time.sleep(0.25); ph.screenshot(path=f'{OUT}/21_phone_frozen.png'); shots.add('wrongph')
            if ph_ == 'reveal' and f'rev{key}' not in shots and len([s for s in shots if s.startswith('rev')]) < 4:
                shots.add(f'rev{key}'); time.sleep(0.8); tv.screenshot(path=f'{OUT}/30_reveal_{key}.png'); phones[0].screenshot(path=f'{OUT}/31_phone_reveal_{key}.png')
            if ph_ == 'board' and 'board' not in shots: shots.add('board'); time.sleep(0.5); tv.screenshot(path=f'{OUT}/40_board.png')
            if ph_ == 'finalIntro' and 'fi' not in shots: shots.add('fi'); time.sleep(0.6); tv.screenshot(path=f'{OUT}/41_final_intro.png')
            time.sleep(0.12)
        print('phase', tv.evaluate('__game.phase'), 'rounds', tv.evaluate('__game.round'), 'final', tv.evaluate('__game.finalRound'))
        print('scores', tv.evaluate('JSON.stringify(__game.ranking().map(p=>[p.name,p.score,p.out]))'))
        assert tv.evaluate('__game.phase') == 'end'
        time.sleep(1); tv.screenshot(path=f'{OUT}/50_end.png'); phones[0].screenshot(path=f'{OUT}/51_phone_end.png')
        b.close()
finally:
    srv.terminate()
print('errors:', errors)
sys.exit(1 if errors else 0)
