# «العب هنا»: لكل لعبة، التلفزيون يفتح يد تحكم داخل الشاشة ويدخل لاعب
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','games')
GAMES=sys.argv[1:] or ['hejn','clash','ride','matbakh','shayeb','baloot','eyes','guess','rukla']
srv=subprocess.Popen([sys.executable,'-m','http.server','8782'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
bad=[]
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    for g in GAMES:
      ctx=b.new_context(viewport={'width':1920,'height':1080})
      ctx.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
      ctx.route('https://unpkg.com/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
      errs=[]
      tv=ctx.new_page(); tv.on('pageerror',lambda e,errs=errs:errs.append(str(e)))
      tv.goto(f'http://localhost:8782/{g}/?local=1'); time.sleep(1.5)
      tv.evaluate("document.getElementById('btnTv')&&document.getElementById('btnTv').click()")
      try:
        tv.wait_for_selector('.ph-btn:not(.hide)',timeout=12000)
        tv.click('.ph-btn')
        fr=tv.frame_locator('.ph-panel iframe')
        fr.locator('#inName').fill('عبودي',timeout=12000)
        fr.locator('#btnJoin').click(timeout=8000)
        time.sleep(2.5)
        time.sleep(3)
        ok=tv.evaluate("document.body.innerText.includes('عبودي')") or not fr.locator('#inName').is_visible()
        tv.screenshot(path=f'/tmp/ph_{g}.png')
        print(g,'joined' if ok else 'NOT SEEN', errs[:2])
        if not ok or errs: bad.append(g)
      except Exception as e:
        print(g,'FAIL',str(e)[:160],errs[:2]); bad.append(g); tv.screenshot(path=f'/tmp/ph_{g}.png')
      ctx.close()
    b.close()
finally:
  srv.terminate()
print('bad',bad); sys.exit(1 if bad else 0)
