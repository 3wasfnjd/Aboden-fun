"""Smaller pictures for phones: python3 -I shrink_textures.py <assets in> <assets out>"""
import os, sys, shutil
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
SRC, DST = sys.argv[1], sys.argv[2]
KEEP = ('sun/', 'stage/ground_light', 'car/ground_ao', 'stage/tex/road_agg')
FULL = ('car/exterior_base', 'car/exterior_nrm', 'car/exterior_orm', 'stage/tex/tile_', 'stage/tex/road_crack', 'stage/props_', 'veg/')   # صور قريبة من العين: المقاس الأصلي، بضغط أعلى
def factor(p):
    if p.startswith(KEEP + FULL): return 1
    if p.startswith(('car/cabin', 'car/driver')): return 4
    return 2
def quality(p): return 72 if any(k in p for k in ('_nrm', '_n.', 'noise')) else 66
def job(p):
    a, b, f = os.path.join(SRC, p), os.path.join(DST, p), factor(p)
    os.makedirs(os.path.dirname(b), exist_ok=True)
    if p.startswith(KEEP): shutil.copyfile(a, b); return p, os.path.getsize(a), os.path.getsize(b)
    im = Image.open(a); w, h = im.size
    x = np.asarray(im)
    if x.ndim == 2: x = x[..., None]
    if f > 1:
        c = x.shape[2]; y = np.zeros((h // f, w // f, c), np.uint8)
        srgb = any(k in p for k in ('_base', '_emit', '_agg_c', 'tile_c'))
        for k in range(c):
            q = x[..., k].astype(np.float32) / 255
            if srgb and k < 3: q = np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4).astype(np.float32)
            q = q[:h // f * f, :w // f * f].reshape(h // f, f, w // f, f).mean((1, 3))
            if srgb and k < 3: q = np.where(q <= .0031308, q * 12.92, 1.055 * np.maximum(q, 1e-9) ** (1 / 2.4) - .055)
            y[..., k] = np.clip(q * 255 + .5, 0, 255)
        x = y
    out = Image.fromarray(x[..., 0] if x.shape[2] == 1 else x)
    out.save(b, quality=quality(p), subsampling='4:4:4', speed=5)
    if f == 1 and os.path.getsize(b) > os.path.getsize(a): shutil.copyfile(a, b)
    return p, os.path.getsize(a), os.path.getsize(b)
if __name__ == '__main__':
    todo = []
    for d, _, fs in os.walk(SRC):
        for n in fs:
            p = os.path.relpath(os.path.join(d, n), SRC)
            if n.endswith('.avif') and p.startswith(tuple(sys.argv[3:]) or '') and not p.startswith(('rain/', 'ui/')): todo.append(p)
    A = B = 0
    with ProcessPoolExecutor(2) as ex:
        for p, a, b in ex.map(job, sorted(todo)): A += a; B += b
    print(len(todo), 'pictures', A / 1e6, '->', B / 1e6, 'MB')
