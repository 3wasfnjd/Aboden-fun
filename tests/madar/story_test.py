import subprocess,time,math
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','tests/shared/serve.mjs','public/games','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[];shots=[]
def snap(pg,n): pg.screenshot(path=f'/tmp/m1_{n}.png'); shots.append(n)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); pg.set_viewport_size({'width':390,'height':844})
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8799/madar/'); pg.wait_for_timeout(900); snap(pg,'0splash')
    pg.wait_for_timeout(2600); snap(pg,'1home')
    pg.click('[data-act=ny]'); pg.wait_for_timeout(1500); snap(pg,'2night')
    for i in range(26):
      pg.evaluate(f"(()=>{{const o=stars.find(s=>s.part==={i});hero.x=o.x-C(theta)*30;hero.y=o.y-S(theta)*30}})()")
      pg.wait_for_timeout(260)
      if i==12: pg.wait_for_timeout(900); snap(pg,'3half')
    print('got',pg.evaluate('ny.got'),'phase',pg.evaluate('ny.phase'))
    pg.mouse.move(195,420); pg.mouse.down()
    for k in range(50):
      pg.mouse.move(195+70*math.cos(k/5),420+70*math.sin(k/5)); pg.wait_for_timeout(100)
      if k==30: snap(pg,'4count')
    pg.mouse.up()
    pg.wait_for_function('ny.phase==="birth"',timeout=15000)
    pg.wait_for_timeout(600); snap(pg,'5crack')
    pg.wait_for_timeout(1100); snap(pg,'6seven')
    pg.wait_for_timeout(2200); snap(pg,'7text')
    pg.wait_for_function('ny.phase==="fest"',timeout=15000); pg.wait_for_timeout(2500)
    pg.mouse.move(195,420); pg.mouse.down()
    for k in range(40): pg.mouse.move(195+70*math.cos(k/4),420+70*math.sin(k/4)); pg.wait_for_timeout(100)
    pg.mouse.up(); snap(pg,'8fest')
    print('score',pg.evaluate('score'),'seen',pg.evaluate('db.nySeen'))
finally: srv.kill()
print('errors',errs[:6])
