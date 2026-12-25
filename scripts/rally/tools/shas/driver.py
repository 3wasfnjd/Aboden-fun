"""رأس السائق بالشماغ والعقال، وثوبه: python3 driver.py <real> <work> <assets>. الموديل: "Arab man wearing arab clothes" من ASYKIN، ‏CC BY 4.0."""
import io, json, gzip, struct, sys, ctypes, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
REAL, W, OUT = sys.argv[1:4]; unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-20)
C = ctypes.CDLL(os.path.join(W, 'trace.so')); ptr = lambda a: a.ctypes.data_as(ctypes.c_void_p)
def texels(uv, S, grow): uv = np.ascontiguousarray(uv.reshape(-1, 6), np.float32); idt = np.full((S, S), -1, np.int32); bar = np.zeros((S, S, 2), np.float32); C.cover(len(uv), ptr(uv), S, ctypes.c_float(grow), ptr(idt), ptr(bar)); return idt, bar
def oct_(n): n = n / np.abs(n).sum(1, keepdims=True); f = n[:, :2].copy(); b = n[:, 2] < 0; s = np.where(n[:, :2] >= 0, 1, -1); f[b] = (1 - np.abs(n[b][:, [1, 0]])) * s[b]; return f
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# ---- الموديل
d = open(f'{REAL}/man_bisht_lo.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(b, t, a['count'] * k, o).reshape(-1, k)
p = j['meshes'][0]['primitives'][0]; P, N, UV, I = [acc(p['attributes'][k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')] + [acc(p['indices']).reshape(-1, 3).astype(np.int64)]
node = [q for q in j['nodes'] if 'mesh' in q][0]; print('node', {k: v for k, v in node.items()}, P.min(0), P.max(0)); im = j['images'][0]; v = j['bufferViews'][im['bufferView']]; T = np.asarray(Image.open(io.BytesIO(b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')); print('picture', T.shape)
P = P.astype(np.float64); keep = (P[I][:, :, 1].min(1) > 1.335) & (np.abs(P[I][:, :, 0]).max(1) < .235); I = I[keep]; print('triangles', len(I)); u, inv = np.unique(I, return_inverse=True); P, N, UV, I = P[u], N[u], UV[u] % 1.0, inv.reshape(-1, 3)
# ---- الصورة: كل نقطة تعرف مكانها على الرأس
S = 1024; idt, bar = texels(UV[I], S, 2.5); on = idt >= 0; t, q = idt[on], bar[on]; w = 1 - q.sum(1); F = lambda a: a[I[t, 0]] * w[:, None] + a[I[t, 1]] * q[:, :1] + a[I[t, 2]] * q[:, 1:]; X, M = F(P), unit(F(N)); at = F(UV)
src = np.asarray(Image.fromarray(T).filter(ImageFilter.GaussianBlur(1.0))).astype(np.float32) / 255; far = np.asarray(Image.fromarray(T).filter(ImageFilter.GaussianBlur(14))).astype(np.float32) / 255
pick = lambda A: np.stack([nd.map_coordinates(A[..., c], [at[:, 1] * A.shape[0] - .5, at[:, 0] * A.shape[1] - .5], order=1, mode='nearest') for c in range(3)], 1)
c, soft = pick(src), pick(far); lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4); lum = c @ [.3, .59, .11]; sl = soft @ [.3, .59, .11]; sat = (soft.max(1) - soft.min(1)) / (soft.max(1) + 1e-3)
zc = P[:, 2].mean(); r2 = (X[:, 0] / .066) ** 2 + ((X[:, 1] - 1.572) / .098) ** 2 + 6 * np.maximum(X[:, 1] - 1.634, 0) / .05; front = X[:, 2] > .035; face = front * (1 - step(.90, 1.08, r2)) * (X[:, 1] < 1.652); hue_skin = step(.02, .07, c[:, 0] - c[:, 1]) * step(-.02, .03, c[:, 1] - c[:, 2] * .92)
tilt = 1.655 - .10 * (.09 - X[:, 2]); band = X[:, 1] - (1.668 + .05 * (np.abs(X[:, 0]) - .05) * 0); agal = step(.0165, .0135, np.abs(band)); cord = step(.0025, .0, np.abs(band)); outer = agal > .5
low = X[:, 1] < 1.47 - 0; cloth_low = step(.24, .36, sat); robe = np.where((X[:, 1] < 1.47) & (np.abs(X[:, 0]) > .15) & (X[:, 2] > -.02), 1 - cloth_low, 0) * (1 - face)
a = np.arctan2(X[:, 0], X[:, 2] - .0); rad = .105; pu, pv = a * rad / .0115, X[:, 1] / .0115
def tooth(u, v):                                   # نقشة الشماغ: مربعات حمراء متشابكة على أبيض
    fu, fv = u % 1, v % 1; box = (np.abs(fu - .5) < .34) & (np.abs(fv - .5) < .34); d1 = np.abs((fu + fv) % 1 - 0) ; d1 = np.minimum(d1, 1 - d1) < .13; return np.where(box | d1, 1.0, 0.0)
pat = np.zeros(len(X)); 
for du in (-.25, .25):
    for dv in (-.25, .25): pat += tooth(pu + du * .5, pv + dv * .5) / 4
hem = step(1.352, 1.347, X[:, 1]) ; pat = pat * (1 - hem) + hem * .1; WHITE, RED = np.array([.80, .775, .745]), np.array([.47, .022, .028]); g = WHITE * (1 - pat[:, None]) + RED * pat[:, None]; fold = np.clip((sl / np.median(sl)) ** .5, .72, 1.18) * np.clip(1 + (M[:, 1] * .04), .9, 1.1); ghutra = g * fold[:, None]
thobe = np.array([.80, .79, .76]) * np.clip(.55 + .6 * lum, .6, 1.05)[:, None]; skin = lin(c) * np.array([1.05, .98, .92]); black = (np.array([.012, .012, .013]) * (1 - .75 * cord[:, None])) * np.ones((len(X), 1))
col = ghutra * (1 - robe[:, None]) + thobe * robe[:, None]; col = col * (1 - agal[:, None]) + black * agal[:, None]; col = col * (1 - face[:, None]) + skin * face[:, None]; col = np.clip(col, 0, 1)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); base = np.zeros((S, S, 3), np.uint8); base[on] = np.round(srgb(col) * 255); ok = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); base = base[ok[0], ok[1]]; orm = np.zeros((S, S, 3), np.uint8); orm[on, 1] = np.round((.86 - .36 * face - .1 * agal) * 255); orm = orm[ok[0], ok[1]]
os.makedirs(f'{OUT}/shas', exist_ok=True); Image.fromarray(base).save(f'{OUT}/shas/shemagh_base.avif', quality=80, subsampling='4:4:4', speed=4); Image.fromarray(orm).resize((256, 256)).save(f'{OUT}/shas/shemagh_orm.avif', quality=70); Image.new('RGB', (4, 4), (128, 128, 205)).save(f'{OUT}/shas/shemagh_nrm.avif', quality=90); Image.fromarray(base).save(f'{W}/head/base.png')
# ---- إلى فضاء السيارة: رقبة السائق
P = P + N * (.007 * step(.019, .012, np.abs(P[:, 1] - 1.668)))[:, None]; K = 1.03; V = np.stack([-P[:, 0] * K - .365, (P[:, 2] - zc) * K - .405, (P[:, 1] - 1.72) * K + 1.312], 1); NV = unit(np.stack([-N[:, 0], N[:, 2], N[:, 1]], 1).astype(np.float64)); m = len(V)
np.savez(f'{W}/head/mesh.npz', V=V, N=NV, uv=UV, I=I); e1, e2 = V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]; print('outward', float((np.cross(e1, e2) * NV[I[:, 0]]).sum(1).__gt__(0).mean()), V.min(0), V.max(0)); A = unit(np.cross(NV, np.where(np.abs(NV[:, 2:3]) < .9, (0, 0, 1), (1, 0, 0))))
lo, hi = V.min(0), V.max(0); pos = np.zeros((m, 4), np.uint16); pos[:, :3] = np.round((V - lo) / (hi - lo) * 65535); vb = np.zeros((m, 20), np.uint8); u8 = lambda x: np.ascontiguousarray(x).view(np.uint8).reshape(m, -1); vb[:, :8] = u8(pos); vb[:, 8:12] = u8(np.round(oct_(NV) * 32767).astype(np.int16)); vb[:, 12:14] = u8(np.round(oct_(A) * 127).astype(np.int8)); vb[:, 14] = 127; vb[:, 16:] = u8(np.round(np.clip(UV, 0, 1) * 65535).astype(np.uint16)); ib = I.astype(np.uint32).reshape(-1)
r = lambda x: [round(float(v), 6) for v in x]; meta = dict(set='shemagh', atlas=S, plain=True, nodes=[dict(name='head', parent=None, lo=r(lo), size=r(hi - lo), pivot=[-.365, -.43, 1.012], axes=[[1, 0, 0], [0, 1, 0], [0, 0, 1]], draws=[dict(kind='opaque', first=0, count=len(ib), hero=0, lod=0, name='shemagh')])]); H, blobs, off = {}, [], 0
for k, x, ty in (('vb', vb, 'u8'), ('ib', ib, 'u32')): z = gzip.compress(x.tobytes(), 9); H[k] = dict(dtype=ty, shape=list(x.shape), codec='gz', offset=off, bytes=len(z), rawBytes=x.nbytes); z += b'\0' * (-len(z) % 8); blobs.append(z); off += len(z)
h = json.dumps(dict(meta=meta, arrays=H)).encode(); h += b' ' * (-(8 + len(h)) % 8); open(f'{OUT}/shas/shemagh.pack', 'wb').write(b'VPK1' + struct.pack('<I', len(h)) + h + b''.join(blobs))
# ---- الثوب: نفس لباس السائق بلون أبيض، والقفازات بلون اليد
def pack(p): b = open(p, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; return json.loads(b[8:8 + n]), b[8 + n:]
h, raw = pack(f'{OUT}/car/driver.pack'); a = h['arrays']; q = a['vb']; vb = np.frombuffer(gzip.decompress(raw[q['offset']:q['offset'] + q['bytes']]), np.uint8).reshape(-1, 20); uv = vb[:, 16:].copy().view('<u2').astype(np.float32) / 65535
np.save(f'{W}/head/driver_uv.npy', uv)
D = np.fromfile(f'{W}/head/driver_ib.bin', np.uint32).reshape(-1, 3).astype(np.int64); base = np.asarray(Image.open(f'{OUT}/car/driver_base.avif' if not os.path.exists(f'{W}/head/driver_base0.avif') else f'{W}/head/driver_base0.avif').convert('RGB'))
if not os.path.exists(f'{W}/head/driver_base0.avif'): import shutil; shutil.copy(f'{OUT}/car/driver_base.avif', f'{W}/head/driver_base0.avif')
S = base.shape[0]; part = np.zeros(len(D), int)
for nd_ in h['meta']['nodes']:
    for x in nd_['draws']: part[x['first'] // 3:(x['first'] + x['count']) // 3] = {'cloth': 1, 'gloves': 2, 'body': 1, 'head': 0, 'lead': 0}[nd_['name']]
idt, _ = texels(uv[D], S, 2.5); k = np.where(idt >= 0, part[np.maximum(idt, 0)], 1); g = lin(base.astype(np.float32) / 255) @ [.21, .72, .07]; loc = nd.gaussian_filter(g, 5); det = np.clip((g + .02) / (loc + .02), .8, 1.12)[..., None]
new = np.where(k[..., None] == 2, np.array([.36, .20, .125]) * det, np.array([.76, .75, .72]) * det); Image.fromarray(np.round(srgb(np.clip(new, 0, 1)) * 255).astype(np.uint8)).save(f'{OUT}/car/driver_base.avif', quality=62, speed=4)
