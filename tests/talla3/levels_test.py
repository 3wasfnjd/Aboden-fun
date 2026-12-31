import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','tests/shared/serve.mjs','public/games','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8799/talla3/'); pg.wait_for_timeout(3300); pg.click('#levels'); pg.wait_for_timeout(600)
    seen=set(); tabs=pg.locator('.worlds button')
    for k in range(tabs.count()):
      tabs.nth(k).click(); pg.wait_for_timeout(300)
      for t in pg.locator('.map button span').all_inner_texts(): seen.add(t)
      if k==tabs.count()-1: pg.screenshot(path='/tmp/t4_map.png')
    print('tabs',tabs.count(),'distinct levels',len(seen))
    last=pg.locator('.map button').last; last.click(); pg.wait_for_timeout(1500); pg.screenshot(path='/tmp/t4_last.png')
    print('now on', pg.inner_text('#levelNum'), pg.inner_text('#name'))
finally: srv.kill()
print('errors',errs)
