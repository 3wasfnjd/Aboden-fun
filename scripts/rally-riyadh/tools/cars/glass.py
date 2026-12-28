"""زجاج أملس: اتجاهات نقاط كل لوح زجاج تُحسب من سطح منحنٍ واحد بدل مثلثاته الكبيرة، فلا تطلع انعكاسات مكسّرة: python3 glass.py <exterior.pack>"""
import sys, json, gzip, struct
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
f = sys.argv[1]; b = open(f, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); raw = b[8 + n:]; A = {}
for k, q in h['arrays'].items(): z = raw[q['offset']:q['offset'] + q['bytes']]; A[k] = gzip.decompress(z) if q.get('codec') == 'gz' else z
vb = np.frombuffer(A['vb'], np.uint8).reshape(-1, 20).copy(); ib = np.frombuffer(A['ib'], h['arrays']['ib']['dtype'].replace('u32', '<u4').replace('u16', '<u2')).astype(np.int64)
def dec(o): x, y = o[:, 0] / 32767, o[:, 1] / 32767; z = 1 - abs(x) - abs(y); t = np.maximum(-z, 0); v = np.stack([x - np.sign(x) * t, y - np.sign(y) * t, z], 1); return v / np.linalg.norm(v, axis=1, keepdims=True)
def enc(n): n = n / np.abs(n).sum(1, keepdims=True); f = n[:, :2].copy(); m = n[:, 2] < 0; s = np.where(n[:, :2] >= 0, 1, -1); f[m] = (1 - np.abs(n[m][:, [1, 0]])) * s[m]; return np.round(f * 32767).astype('<i2')
for nd in h['meta']['nodes']:
    for d in nd['draws']:
        if d['kind'] != 'glass': continue
        T = ib[d['first']:d['first'] + d['count']].reshape(-1, 3); u, t = np.unique(T, return_inverse=True); t = t.reshape(-1, 3); P = np.frombuffer(vb[u, :8].tobytes(), '<u2').reshape(-1, 4)[:, :3] / 65535 * nd['size'] + nd['lo']; N = dec(np.frombuffer(vb[u, 8:12].tobytes(), '<i2').reshape(-1, 2).astype(float))
        fn = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); ar = np.linalg.norm(fn, axis=1); fu = fn / (ar[:, None] + 1e-12); s = np.sign((fu * N[t].sum(1)).sum(1)); s[s == 0] = 1; fu *= s[:, None]
        _, w = np.unique(np.round(P * 2000), axis=0, return_inverse=True); w = w.reshape(-1); E = np.concatenate([w[t[:, [0, 1]]], w[t[:, [1, 2]]]]); m = w.max() + 1; c = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (m, m)), directed=False)[1][w[t[:, 0]]]; New = N.copy(); told = []
        for k in np.unique(c):
            q = c == k; area = ar[q].sum()
            if area < .02: continue
            C = (fu[q][:, :, None] * fu[q][:, None, :] * ar[q, None, None]).sum(0) / area; ew, ev = np.linalg.eigh(C); a = ev[:, 2]; L = 1.0
            if ew[2] < .80: told.append(('skip', int(q.sum()), round(float(area), 3), round(float(ew[2]), 2))); continue     # لوح واحد شبه مستوٍ، بوجه أو بوجهين
            z = a / L; x = np.cross([0, 1, .2], z); x /= np.linalg.norm(x); y = np.cross(z, x); vi = np.unique(t[q]); good = np.zeros(len(P), bool); good[t[q][np.abs(fu[q] @ z) > .5]] = True; vi = vi[good[vi]]; o = P[vi].mean(0); X, Y, Z = [(P[vi] - o) @ e for e in (x, y, z)]; M = np.stack([np.ones_like(X), X, Y, X * X, X * Y, Y * Y], 1); W = np.zeros(len(P)); np.add.at(W, t[q].ravel(), np.repeat(ar[q], 3)); sw = np.sqrt(W[vi] + 1e-9)[:, None]; k_, *_ = np.linalg.lstsq(np.concatenate([M * sw, np.diag([0, 0, 0, 1e-3, 1e-3, 1e-3])]), np.concatenate([Z * sw[:, 0], np.zeros(6)]), rcond=None); gx = k_[1] + 2 * k_[3] * X + k_[4] * Y; gy = k_[2] + k_[4] * X + 2 * k_[5] * Y; g = z - gx[:, None] * x - gy[:, None] * y; g /= np.linalg.norm(g, axis=1, keepdims=True); FS = np.zeros(len(P)); np.add.at(FS, t[q].ravel(), np.repeat((fu[q] @ z) * ar[q], 3)); side = np.sign(FS[vi]); side[side == 0] = 1; told.append((len(vi), round(float(np.abs(Z - M @ k_).max()), 3), round(float(np.degrees(np.arccos(np.clip(np.abs((N[vi] * g).sum(1)), 0, 1))).max()), 1))); New[vi] = g * side[:, None]
        vb[u, 8:12] = np.ascontiguousarray(enc(New)).view(np.uint8).reshape(-1, 4); print(nd['name'], d.get('name'), d.get('lod'), told)
A['vb'] = vb.tobytes(); out, off = [], 0
for k, q in h['arrays'].items(): z = gzip.compress(A[k], 9) if q.get('codec') == 'gz' else A[k]; q['offset'] = off; q['bytes'] = len(z); z += b'\0' * (-len(z) % 8); out.append(z); off += len(z)
j = json.dumps(h).encode(); j += b' ' * (-(8 + len(j)) % 8); open(f, 'wb').write(b[:4] + struct.pack('<I', len(j)) + j + b''.join(out))
