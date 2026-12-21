import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(__file__),'..','..','public','games')
srv=subprocess.Popen([sys.executable,'-m','http.server','8771'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
errs=[]
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    ctx=b.new_context()
    ctx.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
    ctx.route('https://unpkg.com/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
    tv=ctx.new_page(); tv.set_viewport_size({'width':1600,'height':900})
    tv.on('pageerror',lambda e:errs.append('tv:'+str(e)))
    tv.goto('http://localhost:8771/yfajronak/?local=1')
    tv.wait_for_function("document.querySelector('.roomCode')?.textContent?.match(/^[A-Z]{4}$/)",timeout=15000)
    code=tv.eval_on_selector('.roomCode','e=>e.textContent'); print('code',code)
    tv.wait_for_timeout(1800); tv.screenshot(path='/tmp/yfj_tv.png')
    ph=[]
    for i,name in enumerate(['عبودي','نجد']):
      p=ctx.new_page(); p.set_viewport_size({'width':390,'height':844})
      p.on('pageerror',lambda e:errs.append('ph:'+str(e)))
      p.add_init_script("try{Object.keys(localStorage).filter(k=>k.startsWith('air.key.')).forEach(k=>localStorage.removeItem(k))}catch(e){}")
      p.goto(f'http://localhost:8771/yfajronak/?join={code}&local=1')
      p.bring_to_front()
      p.wait_for_selector('#choose:not([hidden])',timeout=20000,state='attached'); p.wait_for_timeout(600)
      p.screenshot(path='/tmp/yfj_choose.png'); p.fill('#nickname',name)
      p.click('#join')
      p.wait_for_selector('#remote:not([hidden])',timeout=10000,state='attached')
      ph.append(p)
    tv.bring_to_front()
    tv.wait_for_function("[...document.querySelectorAll('#roster .nameRow')].some(e=>e.textContent.includes('نجد'))",timeout=10000)
    print('roster', tv.eval_on_selector_all('#roster .nameRow','els=>els.map(e=>e.textContent)'))
    ph[0].screenshot(path='/tmp/yfj_phone_lobby.png')
    ph[0].click('#launch'); tv.bring_to_front()
    ph[0].wait_for_selector('#controls:not([hidden])',timeout=30000,state='attached')
    up=ph[0].locator('#up').bounding_box()
    for k in range(6):
      ph[0].mouse.move(up['x']+40,up['y']+40); ph[0].mouse.down(); tv.bring_to_front(); time.sleep(0.6); ph[0].mouse.up(); time.sleep(0.3)
    ph[0].click('#pull',force=True)
    tv.bring_to_front(); time.sleep(2)
    tv.screenshot(path='/tmp/yfj_play.png'); ph[0].screenshot(path='/tmp/yfj_phone_play.png')
    sc=tv.evaluate("document.querySelector(\"#leaders\").textContent"); print("leaders",sc)
    print('phase on phone ok; errors',errs)
    b.close()
finally:
  srv.terminate()
sys.exit(1 if errs else 0)
