import cv2, numpy as np
C=[(24.6875,46.6860),(24.694492,46.682496),(24.701491,46.678998),(24.708499,46.675501),(24.715497,46.672003)]
D=[(24.685719,46.683172),(24.692933,46.679535),(24.700156,46.675887),(24.707378,46.67225),(24.7146,46.668613),(24.721822,46.664965),(24.72905,46.66133),(24.73627,46.65769),(24.743494,46.654054),(24.750714,46.650406),(24.757934,46.646769),(24.765153,46.643132),(24.772371,46.639484),(24.77961,46.63584)]
LA,LO=24.7015,46.6790; ky=111132.95-559.85*np.cos(2*np.radians(LA)); kx=111412.84*np.cos(np.radians(LA)); BASE=156543.03392/2**17
L=[(cv2.imread(f'/tmp/city/m{k+1}.png'),c,1500/1351,(675.5,471),0) for k,c in enumerate(C)]+[(cv2.imread(f'/tmp/city/n/n{k:02d}.jpg'),c,1920/1527,(763.5,416),1) for k,c in enumerate(D)]
def sample(E,N):
    out=np.zeros(E.shape+(3,),np.uint8); ok=np.zeros(E.shape,bool); best=np.full(E.shape,1e9)
    for im,(la,lo),sc,(cx,cy),new in L:
        e,n=(lo-LO)*kx,(la-LA)*ky; 
        if n-700>N.max() or n+700<N.min(): continue
        M=BASE*np.cos(np.radians(la))*sc*ky/110772 if 0 else BASE*np.cos(np.radians(la))*sc; x=((E-e)/M+cx).astype(np.float32); y=(cy-(N-n)/M).astype(np.float32)
        if new: w=(x>2)&(x<1524)&(y>46)&(y<786)&~((x<282)&(y<86))&~((x>1492)&(y<332))&~((x<82)&(y>753))&~((x>1172)&(y>772))
        else: w=(x>2)&(x<1348)&(y>52)&(y<878)&~((x<318)&(y<97))&~((x>1311)&(y<377))&~((x<92)&(y>852))
        d=np.abs(N-n)+(2000 if new else 0); w&=d<best; s=cv2.remap(im,x,y,cv2.INTER_LINEAR); out[w]=s[w]; best[w]=d[w]; ok|=w
    return out,ok
