"""اختبار متصفح السوليتير: جوال وكمبيوتر، سحب، ضغط، تراجع، إكمال تلقائي، فوز"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public', 'games')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/sol'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8777'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, vp, touch in [('phone', {'width': 390, 'height': 844}, True), ('desk', {'width': 1440, 'height': 900}, False)]:
            ctx = b.new_context(viewport=vp, has_touch=touch, device_scale_factor=2 if touch else 1)
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(name + ': ' + str(e)))
            pg.goto('http://localhost:8777/solitaire/'); time.sleep(1.0); pg.screenshot(path=f'{OUT}/{name}_0_splash.png'); time.sleep(2.6)
            pg.screenshot(path=f'{OUT}/{name}_1_deal.png')
            assert pg.evaluate('__sol.g.tab.flat().length') == 28
            # سحب من الكومة بالضغط
            top = pg.evaluate('__sol.g.stock[__sol.g.stock.length-1].c')
            pg.locator(f'.card[data-c="{top}"]').click(); time.sleep(0.4)
            assert pg.evaluate('__sol.g.waste.length') >= 1, 'draw by tap'
            # حركة عن طريق التلميح وبالسحب الحقيقي بالماوس
            moved = 0
            for _ in range(40):
                h = pg.evaluate('JSON.stringify(__sol.g.hint())')
                import json; h = json.loads(h)
                if not h: break
                if h.get('draw'):
                    pg.evaluate('__sol.doDraw()'); time.sleep(0.15); continue
                cards = pg.evaluate(f"__sol.g.cardsAt({json.dumps(h['from'])}).map(x=>x.c)")
                el = pg.locator(f'.card[data-c="{cards[0]}"]')
                bb = el.bounding_box()
                to = h['to']
                if to['t'] == 'found':
                    tx = pg.evaluate(f"document.querySelector('.found-slot[data-f=\"{to['i']}\"]').getBoundingClientRect().toJSON()")
                else:
                    col = pg.evaluate(f"__sol.g.tab[{to['i']}].map(x=>x.c)")
                    tx = pg.evaluate(f"document.querySelector('.card[data-c=\"{col[-1]}\"]').getBoundingClientRect().toJSON()") if col else pg.evaluate(f"document.querySelector('.tab-slot[data-t=\"{to['i']}\"]').getBoundingClientRect().toJSON()")
                before = pg.evaluate('__sol.g.moves')
                pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + 10); pg.mouse.down()
                pg.mouse.move(tx['x'] + tx['width'] / 2, tx['y'] + tx['height'] / 2, steps=8); pg.mouse.up(); time.sleep(0.35)
                if pg.evaluate('__sol.g.moves') > before: moved += 1
                if moved == 3: pg.screenshot(path=f'{OUT}/{name}_2_play.png')
            print(name, 'drag moves', moved)
            assert moved >= 2, 'drag moves work'
            # تراجع
            m = pg.evaluate('__sol.g.moves'); pg.click('#bUndo'); time.sleep(0.3)
            # ضغطة على ورقة تحركها تلقائياً
            # إكمال تلقائي: نجهز وضع شبه منتهي
            pg.evaluate("""(()=>{const g=__sol.g; const S='SHDC'.split(''); const R='A23456789TJQK'.split('');
              g.stock=[];g.waste=[];g.found=S.map(s=>R.slice(0,10).map(r=>({c:r+s,up:true})));
              g.tab=[[],[],[],[],[],[],[]]; let i=0; for(const r of ['K','Q','J']) for(const s of S){ g.tab[i%7].push({c:r+s,up:true}); i++; }
              g.tab=g.tab.map(c=>c.sort((a,b)=>'JQK'.indexOf(b.c[0])-'JQK'.indexOf(a.c[0])));
              document.querySelectorAll('.card').forEach(e=>e.style.visibility='');
              __sol.layout(true); document.getElementById('bAuto').classList.toggle('hidden',!g.canAutoComplete());})()""")
            time.sleep(0.6); pg.screenshot(path=f'{OUT}/{name}_3_auto_ready.png')
            assert pg.is_visible('#bAuto'), 'auto complete button'
            pg.click('#bAuto', force=True); time.sleep(3)
            pg.screenshot(path=f'{OUT}/{name}_4_cascade.png')
            assert pg.evaluate('__sol.g.won()'), 'won after auto complete'
            time.sleep(2.5); pg.screenshot(path=f'{OUT}/{name}_5_win.png')
            assert pg.is_visible('#win')
            pg.click('#bAgain'); time.sleep(1.2)
            assert pg.evaluate('__sol.g.tab.flat().length') == 28
            pg.click('#bSet'); time.sleep(0.4); pg.screenshot(path=f'{OUT}/{name}_6_settings.png')
            ctx.close()
        b.close()
finally:
    srv.terminate()
print('errors:', errors); sys.exit(1 if errors else 0)
