import subprocess,time,math
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','tests/shared/serve.mjs','public/games','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
def drive(pg,n=30):
  pg.mouse.move(195,420); pg.mouse.down()
  for k in range(n): pg.mouse.move(195+70*math.cos(k/5),420+70*math.sin(k/5)); pg.wait_for_timeout(100)
  pg.mouse.up()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); pg.set_viewport_size({'width':390,'height':844})
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8799/madar/'); pg.wait_for_timeout(3300)
    print('replay hidden first', pg.locator('#replayBtn').is_hidden())
    pg.click('[data-act=go]'); drive(pg); print('go mode ny', pg.evaluate('ny'), 'region', pg.evaluate('region'), 'holes', pg.evaluate('holes.length'), 'stars', pg.evaluate('stars.length')); pg.screenshot(path='/tmp/m2_go.png')
    pg.click('[data-act=pause]'); pg.wait_for_timeout(300); pg.click('[data-act=home]'); pg.wait_for_timeout(500)
    pg.click('[data-act=free]'); drive(pg,15); print('free ok', pg.evaluate('free'))
    pg.evaluate('db.nySeen=1;save()'); pg.click('[data-act=pause]'); pg.wait_for_timeout(300)
    print('pause has replay', pg.locator('#panel [data-act=replay]').count())
    pg.click('#panel [data-act=replay]'); pg.wait_for_timeout(800); print('replay phase', pg.evaluate('ny.phase'), 'got', pg.evaluate('ny.got'))
    drive(pg,40); pg.wait_for_function('ny.phase==="birth"',timeout=15000); print('replay reached birth')
    pg.reload(); pg.wait_for_timeout(3300); print('home replay shown', pg.locator('#replayBtn').is_visible())
    pg.set_viewport_size({'width':844,'height':390}); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/m2_land.png')
finally: srv.kill()
print('errors',errs)
