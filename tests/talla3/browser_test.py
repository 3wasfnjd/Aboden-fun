import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','tests/shared/serve.mjs','public/games','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); pg.set_viewport_size({'width':390,'height':844})
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8799/talla3/'); pg.wait_for_timeout(800); pg.screenshot(path='/tmp/t3_a.png')
    pg.wait_for_timeout(2600); pg.screenshot(path='/tmp/t3_b.png')
    bb=pg.locator('#board').bounding_box(); print('board',bb)
    pg.mouse.move(bb['x']+bb['width']*0.5,bb['y']+bb['height']*0.6); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']*0.3,bb['y']+bb['height']*0.5,steps=12); pg.mouse.up(); pg.wait_for_timeout(800)
    pg.click('#hint'); pg.wait_for_timeout(700); pg.screenshot(path='/tmp/t3_c.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    pg.click('#levels'); pg.wait_for_timeout(700); pg.screenshot(path='/tmp/t3_d.png'); print('level buttons', pg.locator('.map button').count())
    print('intro gone', pg.locator('#intro').count()==0)
finally: srv.kill()
print('errors',errs)
