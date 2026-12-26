import sys, numpy as np
sys.argv=['build.py','j79','/home/claude/find/m/j79.glb','/tmp/dj','/tmp/dj/out','none']; import os,shutil; os.makedirs('/tmp/dj/out',exist_ok=True); shutil.copy('/home/claude/cars/j79/trace.so','/tmp/dj/'); os.makedirs('/tmp/hilux09',exist_ok=True)
for k in ('fl','fr'): shutil.copy(f'/home/claude/cars/hilux09/wheel_{k}.npz','/tmp/hilux09/')
p='/home/claude/rally/tools/cars/build.py'; g={'__file__':p,'__name__':'d'}; exec(compile(open(p).read(),p,'exec'),g); V,N,G,U=g['load']()
m=np.array([str(x).split('|')[3] for x in G]); b=np.array([str(x).startswith('body|opaque') for x in G]); k=b&np.isin(m,('plastic_int','interior_fifth','interior_sixth','interior_third','wood','material','white','blue')); V,N,m=V[k],N[k],m[k]
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
_,i=np.unique(np.round(V.reshape(-1,3)*5e3).astype(int),axis=0,return_inverse=True); i=i.reshape(-1,3); n=i.max()+1; c=connected_components(coo_matrix((np.ones(len(i)*2),(np.r_[i[:,0],i[:,1]],np.r_[i[:,1],i[:,2]])),(n,n)))[1][i[:,0]]
print(len(V),'tris',c.max()+1)
keep=np.zeros(len(V),bool); seat=np.zeros(len(V),bool); big=[]
for q in np.unique(c):
    t=c==q; P=V[t].reshape(-1,3); lo,hi=P.min(0),P.max(0); s=t.sum()
    ok=abs(lo[0])<.735 and hi[0]<.735 and hi[2]<1.78 and lo[1]>-.50 and hi[1]<1.02 and not (min(abs(lo[0]),abs(hi[0]))>.60 and lo[0]*hi[0]>0)
    keep|=t if ok else False
    if ok and m[t][0]=='interior_third' and hi[1]<.46 and lo[1]<0: seat|=t
    if s>150: big.append((s,m[t][0],lo.round(2),hi.round(2),ok))
for q in sorted(big,key=lambda q:-q[0])[:45]: print(*q)
print('kept',keep.sum()); np.savez_compressed('/home/claude/cars/lj70/cabin.npz',V=V[keep],N=N[keep],m=m[keep],seat=seat[keep]); print('seat',seat.sum())
