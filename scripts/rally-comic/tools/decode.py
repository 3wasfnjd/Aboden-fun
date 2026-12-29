# صور الأصل إلى خام: tools/raw/name.bin (عرض، ارتفاع، ثم RGB)
import sys,struct,os
from PIL import Image
os.makedirs('/tmp/raw',exist_ok=True)
A='/home/claude/riyadh/public/assets/'
L=[(c,f'{A}{c}/exterior_{k}.avif',f'{c}_{k}') for c in 'j79 lj70 hilux83 hilux09 lexus landcruiser gmc'.split() for k in ('base','fill')]+[(m,f'{A}man/{m}/shemagh_base.avif',f'man_{m}_base') for m in ('white','navy','brown')]
for _,f,n in L:
    im=Image.open(f).convert('RGB'); im=im.resize((min(im.width,2048),min(im.height,2048)),Image.BOX); open(f'/tmp/raw/{n}.bin','wb').write(struct.pack('<II',*im.size)+im.tobytes()); print(n,im.size)
import gzip,numpy as np
b=np.frombuffer(gzip.decompress(open(A+'city/ground.bin','rb').read()),np.uint8).reshape(3840,512,4)
os.makedirs('/home/claude/comic/public/assets/city',exist_ok=True)
Image.fromarray(b[:,:,[0,1,3]].copy()).save('/home/claude/comic/public/assets/city/ground.avif',quality=88,subsampling='4:4:4',speed=3)
r=np.asarray(Image.open('/home/claude/comic/public/assets/city/ground.avif').convert('RGB')).astype(int); print('ground',os.path.getsize('/home/claude/comic/public/assets/city/ground.avif'),np.abs(r-b[:,:,[0,1,3]].astype(int)).mean(axis=(0,1)),np.abs(r-b[:,:,[0,1,3]].astype(int)).max())
