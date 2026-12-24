# اختبار جاكارو: تلفزيون + جوال (BroadcastChannel)، الجوال يلعب عن طريق الواجهة نفسها
import subprocess, time, os, sys, json
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..', 'public', 'games')
OUT = os.environ.get('OUT', '/tmp')
srv = subprocess.Popen(['node', os.path.join(HERE, '..', 'shared', 'serve.mjs'), ROOT, '8799'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errs = []; plays = 0; kinds = set()
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = b.new_context(); ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='', content_type='text/javascript'))
    tv = ctx.new_page(); tv.set_viewport_size({'width': 1600, 'height': 900}); tv.on('pageerror', lambda e: errs.append('tv ' + str(e)))
    tv.goto('http://localhost:8799/jakaro/?tv&local=1'); tv.wait_for_timeout(5000)
    code = tv.inner_text('#roomCode')
    ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844}); ph.on('pageerror', lambda e: errs.append('ph ' + str(e)))
    ph.goto(f'http://localhost:8799/jakaro/?room={code}&local=1'); ph.fill('#inName', 'بو ناصر'); ph.click('#btnJoin'); ph.wait_for_timeout(1200)
    ph.click('.pc-sw[data-c="4"]'); ph.click('.po[data-k="mode"][data-v="complex"]'); ph.click('.po[data-k="table"][data-v="marble"]'); ph.wait_for_timeout(800)
    assert tv.evaluate('__game.cfg.mode') == 'complex' and tv.evaluate('__game.seats[0].color') == 4, 'settings from phone'
    ph.click('.po[data-k="table"][data-v="walnut"]'); ph.click('.po[data-k="mode"][data-v="normal"]')
    tv.evaluate('__game.speed = 3')
    ph.click('#btnStart'); tv.wait_for_timeout(2500)
    t0 = time.time(); shot = 0
    while time.time() - t0 < 150 and plays < 12 and tv.evaluate('__game.phase') == 'play':
      ph.wait_for_timeout(300)
      v = ph.evaluate('__jk.v()')
      if not v or not v.get('myTurn'): continue
      hand = v['hand']; legal = {x['card']: x['moves'] for x in v['legal']}
      if v.get('mustDiscard'):
        ph.click(f'.hc[data-c="{hand[0]}"]'); ph.wait_for_timeout(200); ph.click('.chip.big'); plays += 1; kinds.add('discard'); continue
      card = next(c for c in hand if legal.get(c))
      ph.click(f'.hc[data-c="{card}"]'); ph.wait_for_timeout(250)
      before = json.dumps(tv.evaluate('__game.M'))
      for step in range(4):
        chips = ph.query_selector_all('#pChips .chip:not(.ghost)')
        tg = ph.evaluate('__jk.targets()')
        if tg: ph.mouse.click(tg[0]['x'], tg[0]['y'])
        elif chips: chips[0].click()
        ph.wait_for_timeout(250)
        if not ph.evaluate('__jk.sel()'): break
      ph.wait_for_timeout(500)
      if tv.evaluate('__game.last && __game.last.seat') == 0 or json.dumps(tv.evaluate('__game.M')) != before:
        plays += 1; kinds.add(tv.evaluate('__game.last.k'))
        if shot < 2: tv.wait_for_timeout(700); tv.screenshot(path=f'{OUT}/jk_play{shot}.png'); ph.screenshot(path=f'{OUT}/jk_pplay{shot}.png'); shot += 1
    print('human plays', plays, 'kinds', sorted(kinds), 'phase', tv.evaluate('__game.phase'))
    assert plays >= 6, 'phone could play through the UI'
    # بقية المباراة بسرعة بالآلي
    tv.evaluate('__game.seats[0].bot = true; __game.speed = 1000')
    tv.evaluate('(() => { const g = __game; let n = g.now; for (let i = 0; i < 40000 && g.phase === "play"; i++) { n += 50; g.tick(n); if (g.events.length > 50) g.events.splice(0, g.events.length - 50); } g.now = performance.now(); g.wait = 0; })()')
    tv.wait_for_function('__game.phase === "matchEnd"', timeout=20000)
    tv.wait_for_timeout(2600); tv.screenshot(path=f'{OUT}/jk_win.png'); ph.screenshot(path=f'{OUT}/jk_pend.png')
    print('winner team', tv.evaluate('__game.winner'))
finally:
  srv.kill()
print('errors', errs[:8])
sys.exit(1 if errs else 0)
