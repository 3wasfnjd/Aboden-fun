# آخر حبّة: جوالين يدخلون ويختارون جهة ويشدّون
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
G=os.environ.get('G','kashkha')
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','games')
OUT=sys.argv[1] if len(sys.argv)>1 else f'/tmp/{G}'
os.makedirs(OUT,exist_ok=True)
srv=subprocess.Popen(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','shared','serve.mjs'),ROOT,'8799'])
time.sleep(1)
errs=[]
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1920,'height':1080})
    ctx.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(body='',content_type='text/javascript'))
    tv=ctx.new_page(); tv.on('pageerror',lambda e:errs.append('tv:'+str(e)))
    tv.goto(f'http://localhost:8799/{G}/?local=1')
    tv.wait_for_function("document.querySelector('#code')?.textContent?.match(/^[A-Z]{4}$/)",timeout=15000)
    code=tv.eval_on_selector('#code','e=>e.textContent'); print('code',code)
    tv.wait_for_timeout(1500); tv.screenshot(path=f'{OUT}/01_tv_lobby.png')
    ph=[]
    for i,name in enumerate(['عبودي','نجد']):
      p=ctx.new_page(); p.set_viewport_size({'width':390,'height':844})
      p.on('pageerror',lambda e:errs.append('ph:'+str(e)))
      p.add_init_script("try{Object.keys(localStorage).filter(k=>k.includes('.key.')).forEach(k=>localStorage.removeItem(k))}catch(e){}")
      p.goto(f'http://localhost:8799/{G}/?join={code}&local=1')
      p.wait_for_selector('#nick',timeout=20000)
      p.fill('#nick',name); p.click('.btn')
      p.wait_for_function("!document.querySelector('#nick')",timeout=10000)
      ph.append(p)
    tv.bring_to_front()
    tv.wait_for_function("__game.humans.length===2",timeout=10000)
    ph[0].click('[data-act=start]'); tv.bring_to_front()
    me=lambda: tv.evaluate("JSON.stringify(__game.players.find(p=>p.name==='عبودي'),(k,v)=>typeof v==='object'&&v&&!Array.isArray(v)&&k?undefined:v)")
    if G=='akher':
      tv.wait_for_function("__game.phase==='choose'",timeout=30000)
      ph[0].click('[data-act=right]'); tv.bring_to_front(); tv.wait_for_timeout(400)
      side=tv.evaluate("__game.players.find(p=>p.name==='عبودي').side"); print('side',side); assert side==1, side
      tv.wait_for_function("__game.phase==='pull'",timeout=15000)
      for k in range(12): ph[0].click('[data-act=pull]',force=True); ph[0].wait_for_timeout(90)
      tv.bring_to_front(); tv.wait_for_timeout(300)
      taps=tv.evaluate("__game.players.find(p=>p.name==='عبودي').taps"); print('taps',taps); assert taps>=3, taps
    else:
      tv.wait_for_function("__game.phase==='dress'",timeout=30000)
      before=tv.evaluate("JSON.stringify(__game.players.find(p=>p.name==='عبودي').look)")
      ok=False
      for k in range(12):
        ph[0].click('[data-act=take]',force=True); tv.bring_to_front(); tv.wait_for_timeout(700)
        after=tv.evaluate("JSON.stringify(__game.players.find(p=>p.name==='عبودي').look)")
        if after!=before: ok=True; break
      print('wear changed',ok); assert ok
    tv.wait_for_timeout(1500); tv.screenshot(path=f'{OUT}/05_tv_play.png'); ph[0].screenshot(path=f'{OUT}/06_phone_play.png')
    b.close()
finally:
  srv.terminate()
print('errors',errs)
sys.exit(1 if errs else 0)
