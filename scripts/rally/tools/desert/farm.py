"""أشجار ومعدات الطريق الزراعي من مستودع Aboden-Assets: python3 farm.py <models> <imp.png> <assets/desert>. القريب مجسم مخفف، والبعيد صورة من ٨ جهات."""
import json, gzip, struct, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SRC, IMP, OUT = sys.argv[1:4]; rng = np.random.default_rng(3); unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-20)
def load(f):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride') or k * int(t[1]); q = np.frombuffer(b, np.uint8, (a['count'] - 1) * s + k * int(t[1]), o); q = np.lib.stride_tricks.as_strided(q, (a['count'], k * int(t[1])), (s, 1)).copy().view(t).reshape(a['count'], k); return q / {'u1': 255, 'u2': 65535}[t] if a.get('normalized') else q
    par = {c: i for i, x in enumerate(j['nodes']) for c in x.get('children', [])}; out = []
    def loc(x): X, Y, Z, W = x.get('rotation', [0, 0, 0, 1]); M = np.eye(4); M[:3, :3] = np.array([[1 - 2 * (Y * Y + Z * Z), 2 * (X * Y - Z * W), 2 * (X * Z + Y * W)], [2 * (X * Y + Z * W), 1 - 2 * (X * X + Z * Z), 2 * (Y * Z - X * W)], [2 * (X * Z - Y * W), 2 * (Y * Z + X * W), 1 - 2 * (X * X + Y * Y)]]) * np.array(x.get('scale', [1, 1, 1])); M[:3, 3] = x.get('translation', [0, 0, 0]); return np.array(x['matrix'], float).reshape(4, 4).T if 'matrix' in x else M
    for i, x in enumerate(j['nodes']):
        if 'mesh' not in x: continue
        M, k = np.eye(4), i
        while True:
            M = loc(j['nodes'][k]) @ M
            if k not in par: break
            k = par[k]
        for p in j['meshes'][x['mesh']]['primitives']: A = p['attributes']; P = acc(A['POSITION']) @ M[:3, :3].T + M[:3, 3]; m = j['materials'][p['material']]; col = np.array(m.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1]))[:3]; C = (acc(A['COLOR_0'])[:, :3] if 'COLOR_0' in A else np.ones((len(P), 3))) * col; out.append((m.get('name', ''), P, unit(acc(A['NORMAL']) @ M[:3, :3].T), C, acc(p['indices'])[:, 0].reshape(-1, 3).astype(np.int64)))
    return out
V, I, items = [], [], {}
def add(name, parts, size=1):
    first = sum(len(i) for i in I) * 3; n = 0
    for P, N, C, T, leaf in parts:
        m = len(P); q = np.zeros((m, 20), np.uint8); u8 = lambda x: np.ascontiguousarray(x).view(np.uint8).reshape(m, -1); f = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1); q[:, :8] = u8(np.concatenate([f(P) * size, np.ones((m, 1))], 1).astype(np.float16)); q[:, 8:12] = u8(np.round(np.concatenate([f(N), np.zeros((m, 1))], 1) * 127).astype(np.int8)); q[:, 12:16] = np.round(np.concatenate([np.clip(C, 0, 1), np.ones((m, 1))], 1) * 255).astype(np.uint8); q[:, 16:] = u8(np.stack([np.full(m, 1.0 if leaf else 0.0), np.zeros(m)], 1).astype(np.float16)); o = sum(len(v) for v in V); V.append(q); I.append(T + o); n += len(T) * 3
    items[name] = [first, n]; print(name, n // 3)
def thin(P, N, C, T, share, grow):                 # نبقي جزءًا من الأوراق ونكبّرها
    parent = np.arange(len(P)); key = np.unique(np.round(P * 1e4).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1); import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc; e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]]); n = key.max() + 1; lab = cc(sp.coo_matrix((np.ones(len(e)), (key[e[:, 0]], key[e[:, 1]])), (n, n)), directed=False)[1][key]; keep = rng.random(lab.max() + 1) < share; cen = np.stack([np.bincount(lab, P[:, k]) for k in range(3)], 1) / np.bincount(lab)[:, None]; P = cen[lab] + (P - cen[lab]) * grow; return P, N, C, T[keep[lab[T[:, 0]]]]
for name, share, grow in (('palm', .5, 1.5), ('athl', .66, 1.22), ('sidr', .72, 1.18)):
    parts = []
    for m, P, N, C, T in load(f'{SRC}/{name}.glb'):
        leaf = 'lea' in m or 'fruit' in m; r = np.hypot(P[:, 0], P[:, 2])
        if leaf and name != 'palm': P, N, C, T = thin(P, N, C, T, share, grow); C = C * np.clip(.45 + r * .22, .45, 1)[:, None]; N = unit(N * .35 + unit(P - np.array([0, P[:, 1].mean() * .8, 0])))
        elif leaf: C = C * np.clip(.45 + r * .22, .45, 1)[:, None]
        else: C = C * .85
        u, inv = np.unique(T, return_inverse=True); parts.append((P[u], N[u], C[u], inv.reshape(-1, 3), leaf))
    add('tree_' + name, parts)
for name in ('tb_pump', 'tb_water_tank', 'fence'): add(name, [(P, N, np.clip(C, 0, 1) * (.8 if name != 'fence' else np.array([.30, .20, .13])), T, False) for m, P, N, C, T in load(f'{SRC}/{name}.glb')])
v, i = np.concatenate(V), np.concatenate(I).astype(np.uint32).reshape(-1); H, blobs, off = {}, [], 0
for k, a, ty in (('vb', v, 'u8'), ('ib', i, 'u32')): z = gzip.compress(a.tobytes(), 9); H[k] = dict(dtype=ty, shape=list(a.shape), codec='gz', offset=off, bytes=len(z), rawBytes=a.nbytes); z += b'\0' * (-len(z) % 8); blobs.append(z); off += len(z)
h = json.dumps(dict(meta=dict(items=items), arrays=H)).encode(); h += b' ' * (-(8 + len(h)) % 8); open(f'{OUT}/farm.pack', 'wb').write(b'VPK1' + struct.pack('<I', len(h)) + h + b''.join(blobs)); print('MB', off / 1e6)
A = np.asarray(Image.open(IMP)).copy(); on = A[..., 3] > 90; q = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); A[..., :3] = A[..., :3][q[0], q[1]]; Image.fromarray(A).save(f'{OUT}/trees.webp', quality=88, method=6, exact=True)
