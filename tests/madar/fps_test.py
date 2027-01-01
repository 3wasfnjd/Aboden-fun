import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','tests/shared/serve.mjs','public/games','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
F="new Promise(r=>{let n=0;const a=performance.now();function f(){n++;if(performance.now()-a<2500)requestAnimationFrame(f);else r((n/2.5).toFixed(1))}requestAnimationFrame(f)})"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(device_scale_factor=3); pg.set_viewport_size({'width':390,'height':844})
    pg.goto('file:///home/claude/madar_orig/index.html'); pg.wait_for_timeout(2000); print('ORIG home fps',pg.evaluate(F))
    pg.goto('http://localhost:8799/madar/'); pg.wait_for_timeout(3300); print('home fps',pg.evaluate(F))
    for off in ['tracksFx','nightLights','spark','intro','garland','drawFireworks','starPointer']:
      pg.evaluate(f"window._k=window.{off};window.{off}=function(){{}}"); print(' without',off,pg.evaluate(F)); pg.evaluate(f"window.{off}=window._k")
    pg.evaluate("reset(false,false,2)"); pg.wait_for_function('ny.phase==="birth"',timeout=15000); pg.wait_for_timeout(2000); print('birth fps',pg.evaluate(F))
    pg.wait_for_function('ny.phase==="fest"',timeout=15000); print('fest fps',pg.evaluate(F))
finally: srv.kill()
