import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','games')
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/dive'
os.makedirs(OUT,exist_ok=True)
srv=subprocess.Popen([sys.executable,'-m','http.server','8797'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
errs=[]
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    ctx=b.new_context(viewport={'width':1920,'height':1080})
    ctx.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
    ctx.route('https://unpkg.com/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
    tv=ctx.new_page(); tv.on('pageerror',lambda e:errs.append('tv:'+str(e)))
    tv.goto('http://localhost:8797/tartasha/?local=1')
    tv.wait_for_function("document.querySelector('#code')?.textContent?.match(/^[A-Z]{4}$/)",timeout=15000)
    code=tv.eval_on_selector('#code','e=>e.textContent'); print('code',code)
    tv.wait_for_timeout(1500); tv.screenshot(path=f'{OUT}/01_tv_lobby.png')
    ph=[]
    for i,name in enumerate(['عبودي','نجد']):
      p=ctx.new_page(); p.set_viewport_size({'width':390,'height':844})
      p.on('pageerror',lambda e:errs.append('ph:'+str(e)))
      p.add_init_script("try{Object.keys(localStorage).filter(k=>k.startsWith('tartasha.key.')).forEach(k=>localStorage.removeItem(k))}catch(e){}")
      p.goto(f'http://localhost:8797/tartasha/?join={code}&local=1'); p.bring_to_front()
      p.wait_for_selector('#nick',timeout=20000)
      if i==0: p.screenshot(path=f'{OUT}/02_phone_join.png')
      p.fill('#nick',name); p.click('.btn')
      p.wait_for_selector('section.pad',timeout=10000)
      ph.append(p)
    tv.bring_to_front()
    tv.wait_for_function("document.querySelectorAll('.people bdi').length>=2 && [...document.querySelectorAll('.people bdi')].some(e=>e.textContent==='نجد')",timeout=10000)
    tv.screenshot(path=f'{OUT}/03_tv_lobby2.png'); ph[0].screenshot(path=f'{OUT}/04_phone_lobby.png')
    ph[0].click('[data-act=more]'); time.sleep(.4)
    ph[0].click('[data-act=start]'); tv.bring_to_front()
    tv.wait_for_function("__dive.phase!=='lobby'",timeout=20000)
    ph[0].wait_for_selector('.arrows',timeout=10000)
    # امسك يمين ثم يسار
    tv.wait_for_function("__dive.live",timeout=25000)
    for k in range(3):
      bx=ph[0].locator('[data-dir="1"]').bounding_box()
      ph[0].mouse.move(bx['x']+bx['width']/2,bx['y']+bx['height']/2); ph[0].mouse.down(); tv.bring_to_front(); time.sleep(.5)
      dv=tv.evaluate("__dive.players.find(p=>!p.bot&&p.name==='عبودي').dir")
      print('hold ->',dv); assert dv==1, dv
      ph[0].mouse.up(); time.sleep(.4)
      dv=tv.evaluate("__dive.players.find(p=>!p.bot&&p.name==='عبودي').dir"); assert dv==0, dv
    time.sleep(3)
    tv.screenshot(path=f'{OUT}/05_tv_race.png'); ph[0].screenshot(path=f'{OUT}/06_phone_race.png')
    sc=tv.evaluate("__dive.all.map(p=>p.name+':'+p.score).join(' ')")
    print('scores',sc)
    st=ph[0].evaluate("document.getElementById('state')?.textContent")
    print('phone state',st)
    b.close()
finally:
  srv.terminate()
print('errors',errs)
sys.exit(1 if errs else 0)
