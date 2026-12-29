"""صفارة الدوريات من تسجيل الشارع نفسه، مقصوصة على دورة تلف بدون قطعة. python3 siren.py video out.mp3"""
import sys,subprocess,numpy as np
SR=44100; y=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',sys.argv[1],'-vn','-ac','1','-ar',str(SR),'-af','highpass=f=110,afftdn=nr=10:nf=-32','-f','f32le','-'],stdout=subprocess.PIPE,check=True).stdout,np.float32)
A=int(.12*SR); W=int(.09*SR); a=y[A:A+W]; best=(-9,0)
for L in range(int(14.8*SR),int(17.1*SR)):
    b=y[A+L:A+L+W]
    if len(b)<W: break
    if L%4 and best[1] and abs(L-best[1])>8: continue
    c=float(a@b/np.sqrt((a@a)*(b@b)+1e-9))
    if c>best[0]: best=(c,L)
c,L=best; print('loop %.3f s, match %.3f'%(L/SR,c)); t=np.linspace(0,1,W); loop=y[A:A+L].copy(); loop[:W]=y[A+L:A+L+W]*np.cos(t*np.pi/2)**2+loop[:W]*np.sin(t*np.pi/2)**2
# توازن: المقاطع الهادية ترتفع شوي حتى ما تضيع بين المحرك
e=np.sqrt(np.convolve(np.r_[loop[-8820:],loop,loop[:8820]]**2,np.ones(17641)/17641,'valid'))[:L]; g=(e.mean()/np.maximum(e,.02))**.45; loop=loop*g; loop=np.tanh(loop/np.abs(loop).max()*1.25)*.8
P=int(.25*SR); z=np.r_[loop[-P:],loop,loop[:P]].astype(np.float32); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k','-map_metadata','-1',sys.argv[2]],input=z.tobytes(),check=True); print('LOOP =',L/SR)
