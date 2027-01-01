import subprocess,time,math
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','tests/shared/serve.mjs','public/games','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
F="new Promise(r=>{let n=0;const a=performance.now();function f(){n++;if(performance.now()-a<2500)requestAnimationFrame(f);else r((n/2.5).toFixed(1))}requestAnimationFrame(f)})"
def drive(pg,n=30):
  pg.mouse.move(195,420); pg.mouse.down()
  for k in range(n): pg.mouse.move(195+70*math.cos(k/5),420+70*math.sin(k/5)); pg.wait_for_timeout(100)
  pg.mouse.up()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(device_scale_factor=3); pg.set_viewport_size({'width':390,'height':844})
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8799/madar/'); pg.wait_for_timeout(900); pg.screenshot(path='/tmp/m3_0.png')
    pg.wait_for_timeout(2600); pg.screenshot(path='/tmp/m3_1.png'); print('home fps',pg.evaluate(F))
    pg.click('[data-act=go]'); drive(pg); pg.screenshot(path='/tmp/m3_2.png'); print('play fps',pg.evaluate(F))
    pg.click('[data-act=pause]'); pg.wait_for_timeout(400); pg.screenshot(path='/tmp/m3_3.png')
    h=pg.locator('#panel [data-act=home]')
    if h.count(): h.click()
    else: pg.reload(); pg.wait_for_timeout(3300)
    pg.wait_for_timeout(600)
    pg.evaluate("db.lit26=1;reset(true)"); pg.wait_for_timeout(300)
    pg.click('#menu [data-act=show]'); pg.wait_for_timeout(2500); pg.screenshot(path='/tmp/m3_4.png'); pg.wait_for_timeout(3500); pg.screenshot(path='/tmp/m3_5.png'); print('show fps',pg.evaluate(F))
    pg.wait_for_timeout(6000); pg.screenshot(path='/tmp/m3_6.png')
finally: srv.kill()
print('errors',errs[:6])
