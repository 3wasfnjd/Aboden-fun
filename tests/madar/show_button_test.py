import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','tests/shared/serve.mjs','public/games','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(); pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844})
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8799/madar/'); pg.wait_for_timeout(3300)
    btn=lambda: pg.locator('#menu [data-act=show]').is_visible()
    print('1 first open, show visible:',btn()); pg.screenshot(path='/tmp/m4_a.png')
    pg.click('[data-act=go]'); pg.wait_for_timeout(800)
    for i in range(40):
      left=pg.evaluate("stars.filter(o=>!o.ready).length")
      if pg.evaluate("phase")!='collect' or left==0: break
      pg.evaluate("(()=>{const o=stars.find(o=>!o.ready);hero.x=o.x;hero.y=o.y})()"); pg.wait_for_timeout(120)
    print('2 runStars',pg.evaluate('runStars'),'phase',pg.evaluate('phase'),'lit26',pg.evaluate('db.lit26'))
    pg.wait_for_timeout(1500); pg.evaluate("reset(true)"); pg.wait_for_timeout(500)
    print('3 back home, show visible:',btn()); pg.screenshot(path='/tmp/m4_b.png')
    pg.reload(); pg.wait_for_timeout(3300); print('4 after reopen, show visible:',btn())
    pg.click('#menu [data-act=show]'); pg.wait_for_timeout(2500); print('5 show works, phase',pg.evaluate('phase'))
finally: srv.kill()
print('errors',errs)
