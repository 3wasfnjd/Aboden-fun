import cv2, numpy as np
C=[(24.6875,46.6860),(24.694492,46.682496),(24.701491,46.678998),(24.708499,46.675501),(24.715497,46.672003)]
I=[cv2.imread(f'/tmp/city/m{k+1}.png') for k in range(5)]; print([i.shape for i in I])
M=156543.03392*np.cos(np.radians(24.7015))/2**17*1500/I[0].shape[1]; LA,LO=24.7015,46.6790; ky=111132.95-559.85*np.cos(2*np.radians(LA)); kx=111412.84*np.cos(np.radians(LA)); print('m/px',M)
c=[((lo-LO)*kx,(la-LA)*ky) for la,lo in C]
def sample(E,N):
    out=np.zeros(E.shape+(3,),np.uint8); ok=np.zeros(E.shape,bool); best=np.full(E.shape,1e9)
    for im,(e,n) in zip(I,c):
        x=((E-e)/M+675.5).astype(np.float32); y=(471-(N-n)/M).astype(np.float32); w=(x>2)&(x<1348)&(y>52)&(y<878)&~((x<318)&(y<97))&~((x>1311)&(y<377))&~((x<92)&(y>852)); d=np.abs(N-n); w&=d<best
        s=cv2.remap(im,x,y,cv2.INTER_LINEAR); out[w]=s[w]; best[w]=d[w]; ok|=w
    return out,ok
if __name__=='__main__':
    # محور الطريق: لون الوردي
    g=np.arange(-900,900.); E,N=np.meshgrid(g,np.arange(2050,-2050,-1.)); o,ok=sample(E,N); cv2.imwrite('/tmp/city/all.png',cv2.resize(o,None,fx=.35,fy=.35,interpolation=cv2.INTER_AREA))
    b=o.astype(int); pink=(abs(b[...,2]-232)<14)&(abs(b[...,1]-146)<18)&(abs(b[...,0]-162)<18); print('pink',pink.sum())
    P=[]; 
    for r in range(0,len(N),10):
        x=np.nonzero(pink[r])[0]
        if len(x)>12: P.append((N[r,0],np.median(E[r,x]),x.max()-x.min()))
    P=np.array(P); k=np.polyfit(P[:,0],P[:,1],1); print('slope',k,'angle',np.degrees(np.arctan(k[0])),'range N',P[0,0],P[-1,0]); res=P[:,1]-np.polyval(k,P[:,0]); print(np.round(res[::12],1)); np.save('/tmp/city/axis.npy',P)
