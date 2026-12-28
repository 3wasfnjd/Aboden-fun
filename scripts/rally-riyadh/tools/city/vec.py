import cv2, numpy as np, sys, json; sys.path.insert(0,'/tmp/city'); from stitch import *
A=np.radians(24.732); al=np.array([-np.sin(A),np.cos(A)]); ri=np.array([np.cos(A),np.sin(A)]); O=np.array([-173.7*np.cos(A)**2, 173.7*np.cos(A)*np.sin(A)*-1])
O=np.array([-173.73,0.])   # نقطة على المحور عند N=0
V0,W=-960,1536; S=2; H=11520; U0=-2210
v=(np.arange(W*S)+.5)/S+V0; u=(np.arange(H*S)+.5)/S+U0; VV,UU=np.meshgrid(v,u); E=O[0]+al[0]*UU+ri[0]*VV; N=O[1]+al[1]*UU+ri[1]*VV
img=np.zeros((H*S,W*S,3),np.uint8); ok=np.zeros((H*S,W*S),bool)
for r in range(0,H*S,1024): a,b=sample(E[r:r+1024],N[r:r+1024]); img[r:r+1024]=a; ok[r:r+1024]=b
print('covered',ok.mean(), 'rows', np.nonzero(ok[:,int((0-V0)*S)])[0][[0,-1]]/S+U0)
PAL={ 'bld':(217,208,201),'line':(196,182,171),'land':(242,239,233),'resi':(224,223,223),'road':(255,255,255),'prim':(252,214,164),'sec':(247,250,191),'trunk':(232,146,162),'park':(200,250,204),'grass':(205,235,176),'lot':(238,238,238),'school':(255,255,229),'comm':(242,218,217),'ret':(255,214,209),'con':(199,199,180),'pool':(170,211,223),'pool2':(136,224,190),'ped':(221,221,232),'case':(187,187,187),'pcase':(168,125,50),'tcase':(220,42,103)}
K=list(PAL); P=np.array([PAL[k] for k in K],float); rgb=img[...,::-1].astype(np.float32); lab=np.zeros(ok.shape,np.uint8); DD=np.full(ok.shape,1e9,np.float32)
for i,p in enumerate(P): d=((rgb-p.astype(np.float32))**2).sum(2); m=d<DD; lab[m]=i; DD[m]=d[m]
lab[(DD>420)|~ok]=255; lab[np.isin(lab,[K.index('case'),K.index('pcase'),K.index('tcase')])]=255
np.savez_compressed('/tmp/city/lab.npz',lab=lab,ok=ok); 
for i,k in enumerate(K): print(k,round((lab==i).mean()*100,2),end=' | ')
cv2.imwrite('/tmp/city/rot.png',cv2.flip(cv2.resize(img,(W,H),interpolation=cv2.INTER_AREA),0)); cv2.imwrite('/tmp/city/rot_s.png',cv2.flip(cv2.resize(img,(512,3840),interpolation=cv2.INTER_AREA),0))
