# «العب بجوالك بس»: الشاشة فوق ويد التحكم تحت، والجوال يدخل تلقائياً
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','games')
GAMES=sys.argv[1:] or ['hejn','clash','ride','matbakh','shayeb','baloot','eyes','guess','rukla']
srv=subprocess.Popen([sys.executable,'-m','http.server','8783'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
bad=[]
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    for g in GAMES:
      ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
      ctx.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
      ctx.route('https://unpkg.com/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
      errs=[]
      p=ctx.new_page(); p.on('pageerror',lambda e,errs=errs:errs.append(str(e)))
      p.goto(f'http://localhost:8783/{g}/?local=1'); time.sleep(1)
      try:
        assert '🎮 العب هنا' in p.inner_text('#btnSolo'); p.click('#btnSolo',timeout=5000)
        p.wait_for_selector('.solo iframe:nth-of-type(2), .solo iframe + iframe',timeout=15000,state='attached')
        pad=p.frame_locator('.solo iframe >> nth=1')
        time.sleep(5)
        joined=not pad.locator('#inName').is_visible()
        tvtxt=p.frame_locator('.solo iframe >> nth=0').locator('body').inner_text(timeout=3000)
        p.screenshot(path=f'/tmp/solo_{g}.png')
        print(g,'joined' if joined else 'NOT JOINED','| tv sees player' if 'أنت' in tvtxt else '| (name not in tv text)',errs[:2])
        if not joined or errs: bad.append(g)
      except Exception as e:
        print(g,'FAIL',str(e)[:160],errs[:2]); bad.append(g); p.screenshot(path=f'/tmp/solo_{g}.png')
      ctx.close()
    b.close()
finally:
  srv.terminate()
print('bad',bad); sys.exit(1 if bad else 0)
