"""ثوب السائق: يلف لباس سائق الرالي (وفيه الأحزمة) بسطح قماش أملس، ويبقي نفس الحركة: python3 body.py <driver_rally.pack مفكوك> <out folder> [preview.glb]"""
import sys, json, gzip, struct, os, io
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import xatlas
SRC, OUT = sys.argv[1:3]; PRE = sys.argv[3] if len(sys.argv) > 3 else None; os.makedirs(OUT, exist_ok=True)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def welded(V, I, w):                               # نقاط متطابقة لها اتجاه واحد
    fn = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); N = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(N, w[I[:, k]], fn)
    return unit(N)[w]
def oct_(n): n = n / np.abs(n).sum(1, keepdims=True); f = n[:, :2].copy(); b = n[:, 2] < 0; s = np.where(n[:, :2] >= 0, 1, -1); f[b] = (1 - np.abs(n[b][:, [1, 0]])) * s[b]; return f
b = open(SRC, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); raw = b[8 + n:]; meta = h['meta']; A = {k: gzip.decompress(raw[q['offset']:q['offset'] + q['bytes']]) for k, q in h['arrays'].items()}
vb = np.frombuffer(A['vb'], np.uint8).reshape(-1, 20); ib = np.frombuffer(A['ib'], '<u4').astype(np.int64); pos4 = np.frombuffer(vb[:, :8].tobytes(), '<u2').reshape(-1, 4); code = pos4[:, 3].astype(int); P = np.zeros((len(vb), 3)); own = np.full(len(vb), '', 'U8'); T = {}
for nd_ in meta['nodes']:
    t = np.concatenate([ib[d['first']:d['first'] + d['count']] for d in nd_['draws']]).reshape(-1, 3); T[nd_['name']] = t; u = np.unique(t); P[u] = pos4[u, :3] / 65535 * nd_['size'] + nd_['lo']; own[u] = nd_['name']
mo = meta['morph']; ANG, CNT, GF, GC = len(mo['angles']), mo['count'], mo['grip']['first'], mo['grip']['count']; mp = np.frombuffer(A['morph_pos'], '<i2').reshape(-1, 4)[:, :3].astype(np.float64); steer = mp[:ANG * CNT].reshape(ANG, CNT, 3); grips = mp[ANG * CNT:].reshape(3, GC, 3); print('rest', np.abs(steer[11]).max(), 'gloves', (own[GF:GF + GC] == 'gloves').mean())
# ---- الثوب: سطح واحد يُبنى حول الهيكل العظمي (صدر وأكتاف وأكمام وتنورة) مع كسرات عند الكوع والبطن
rng = np.random.default_rng(3); CX = -.365; H = .0065; lo = np.array([-.76, -.62, .22]); dim = np.array([122, 176, 140]); G = np.stack(np.meshgrid(*[lo[k] + (np.arange(dim[k]) + .5) * H for k in range(3)], indexing='ij'), -1)
def cone(a, b, ra, rb): a, b = np.array(a), np.array(b); d = b - a; t_ = np.clip(((G - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(G - a - t_[..., None] * d, axis=-1) - (ra + (rb - ra) * t_), t_
def join(a, b, k): h_ = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h_) + a * h_ - k * h_ * (1 - h_)
Z = np.array([.36, .45, .56, .70, .82, .90, .955, .985, 1.005, 1.03, 1.056]); CY = np.interp(G[..., 2], Z, [-.33, -.33, -.345, -.365, -.39, -.40, -.412, -.416, -.416, -.414, -.411]); RX = np.interp(G[..., 2], Z, [.175, .185, .182, .170, .178, .183, .160, .120, .085, .066, .0635]); RY = np.interp(G[..., 2], Z, [.12, .135, .138, .128, .125, .118, .095, .078, .069, .064, .0625]); e = np.sqrt(((G[..., 0] - CX) / RX) ** 2 + ((G[..., 1] - CY) / RY) ** 2); torso = np.maximum((e - 1) * np.minimum(RX, RY), np.maximum(G[..., 2] - 1.056, .34 - G[..., 2])); dist = torso
noise = lambda sc: (lambda q: q / q.std())(nd.gaussian_filter(rng.normal(size=dim), sc)); arms = []
for sd in (1, -1):
    m_ = lambda p: [CX + sd * (p[0] - CX), p[1], p[2]]; S_, E_2, W_ = m_([-.172, -.425, .922]), m_([-.098, -.172, .778]), m_([-.176, .032, .844])
    dist = join(dist, cone([CX + sd * .06, -.415, .968], S_, .052, .066)[0], .035); u_, tu_ = cone(S_, E_2, .069, .061); f_, tf_ = cone(E_2, W_, .060, .047); arm = join(u_, f_, .03); el = np.exp(-((np.linalg.norm(G - np.array(E_2), axis=-1)) / .085) ** 2); arm = arm + .0042 * el * np.sin((G @ unit(np.array(W_) - np.array(S_))) * 210) + .0022 * noise((3, 5, 3)); arm = np.maximum(arm, (G - np.array(W_)) @ unit(np.array(W_) - np.array(E_2)) - .004); dist = join(dist, arm, .028)
    hip, knee, ank = ([-.277, -.33, .43], [-.262, .08, .52], [-.274, .43, .36]) if sd > 0 else ([-.453, -.33, .43], [-.476, .075, .53], [-.470, .42, .36]); leg = join(cone(hip, knee, .098, .082)[0], cone(knee, ank, .080, .072)[0], .04); dist = join(dist, leg, .07)
web = np.maximum(np.maximum(np.abs(G[..., 0] - CX) - .095, np.abs(G[..., 2] - np.interp(G[..., 1], [-.33, .08, .43], [.47, .555, .39])) - .035), np.maximum(-.33 - G[..., 1], G[..., 1] - .40)); dist = join(dist, web, .05); dist = dist + .0032 * noise((9, 3.2, 9)) * step(.995, .95, G[..., 2]) + .0022 * noise((3.5, 9, 2.6)) * step(.95, .75, G[..., 2])
V, I, _, _ = marching_cubes(nd.gaussian_filter(dist, .6), 0); V = V * H + lo + H / 2; print('shell', len(V), len(I))
try:
    import fast_simplification as fs; V, I = fs.simplify(V.astype(np.float32), I.astype(np.int32), target_count=15000)
except ImportError:
    np.savez('/tmp/shell.npz', V=V.astype(np.float32), I=I.astype(np.uint32)); import subprocess; open('/tmp/v.bin', 'wb').write(V.astype(np.float32).tobytes()); open('/tmp/i.bin', 'wb').write(I.astype(np.uint32).tobytes()); js = "import fs from 'fs';import {MeshoptSimplifier as S} from 'meshoptimizer/simplifier';await S.ready;const v=new Float32Array(new Uint8Array(fs.readFileSync('/tmp/v.bin')).buffer),i=new Uint32Array(new Uint8Array(fs.readFileSync('/tmp/i.bin')).buffer);const [o,e]=S.simplify(i,v,3,45000,.02,[]);console.log(o.length/3,e);fs.writeFileSync('/tmp/o.bin',new Uint8Array(o.buffer,o.byteOffset,o.byteLength));"; f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_s.mjs'); open(f, 'w').write(js); print(subprocess.run(['node', f], capture_output=True, text=True)); os.remove(f); I = np.fromfile('/tmp/o.bin', np.uint32).reshape(-1, 3).astype(np.int64); u, inv = np.unique(I, return_inverse=True); V = V[u]; I = inv.reshape(-1, 3)
V = V.astype(np.float64); I = np.asarray(I, np.int64); fn = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
if (fn * (V[I].mean(1) - V.mean(0))).sum() < 0: I = I[:, ::-1]
def normals(V, I):
    fn = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, I[:, k], fn)
    return unit(N)
# الرقبة مفتوحة: نشيل الغطاء فوق حلق الثوب
cx, cy = -.365, -.411; top = 1.056; print('neck top', top)
# ---- الحركة من أقرب نقاط اللباس الأصلي
su = np.unique(np.concatenate([T['cloth'], T['body']])); su = su[(code[su] >> 13) > 0]; tree = cKDTree(P[su]); d, j = tree.query(V, 10); w = 1 / (d + .004) ** 2; j = su[j]; ch, pl = code[j] >> 13, (code[j] & 8191) / 1024; vote = np.stack([(w * (ch == c)).sum(1) for c in range(8)], 1); c0 = vote.argmax(1); same = ch == c0[:, None]; ww = w * same; place = (ww * pl).sum(1) / ww.sum(1)
E_ = np.unique(np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1), axis=0)
def relax(x, ok, times):
    for _ in range(times):
        s, c = x.copy(), np.ones(len(x)); a, b_ = E_[ok].T; np.add.at(s, a, x[b_]); np.add.at(s, b_, x[a]); np.add.at(c, a, 1); np.add.at(c, b_, 1); x = s / (c.reshape(-1, *[1] * (x.ndim - 1)))
    return x
place = relax(place, c0[E_[:, 0]] == c0[E_[:, 1]], 4); newcode = np.where(c0 > 0, c0 * 8192 + np.clip(np.round(place * 1024), 0, 8191), 0).astype(np.uint16)
wa = w / w.sum(1, keepdims=True); M = np.zeros((ANG, len(V), 3)); isM = j < CNT
for a in range(ANG): M[a] = (np.where(isM[..., None], steer[a][np.minimum(j, CNT - 1)], 0) * wa[..., None]).sum(1)
M = relax(M.transpose(1, 0, 2).reshape(len(V), -1), np.ones(len(E_), bool), 3).reshape(len(V), ANG, 3).transpose(1, 0, 2)
# ---- الصورة: قماش أبيض، ياقة، وجيب أزرار، وكبك. ظل من أشعة
N = normals(V, I); at = xatlas.Atlas(); at.add_mesh(V.astype(np.float32), I.astype(np.uint32), N.astype(np.float32)); po = xatlas.PackOptions(); po.resolution = 1000; po.padding = 4; at.generate(xatlas.ChartOptions(), po); vm, ix, uv = at[0]; uv = uv * [at.width, at.height] / max(at.width, at.height); S = 1024; uv = uv * (S - 40) / S; print('atlas', at.width, at.height, at.chart_count)
V, N, M, newcode, I = V[vm], N[vm], M[:, vm], newcode[vm], ix.astype(np.int64); GL = int(np.where(own == 'gloves')[0].min()); g = np.arange(GL, CNT); GP = P[g]; gi = T['gloves'] - GL; gw = np.unique(np.round(GP * 4000).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1); GN = welded(GP, gi, gw)
def occluded(O, NN, B, dirs=48):
    e1, e2 = B[:, 1] - B[:, 0], B[:, 2] - B[:, 0]; D = unit(rng.normal(size=(dirs, 3))); ao, cnt = np.zeros(len(O)), np.zeros(len(O))
    for dd in D:
        idx = np.where(NN @ dd > .08)[0]; pv = np.cross(dd, e2); det = (e1 * pv).sum(1); inv = 1 / np.where(np.abs(det) < 1e-12, 1e-12, det); u1 = unit(np.cross(dd, [.3, .5, .81])); u2 = np.cross(dd, u1); bp = np.stack([B @ u1, B @ u2], -1); l2, h2 = bp.min(1), bp.max(1); o = O[idx] + NN[idx] * .004; op = np.stack([o @ u1, o @ u2], 1); hit = np.zeros(len(idx), bool)
        for s0 in range(0, len(idx), 300):
            r_, t_ = np.where(((op[s0:s0 + 300, None] >= l2) & (op[s0:s0 + 300, None] <= h2)).all(2)); tv = o[s0 + r_] - B[t_, 0]; u_ = (tv * pv[t_]).sum(1) * inv[t_]; qv = np.cross(tv, e1[t_]); v_ = qv @ dd * inv[t_]; tt = (qv * e2[t_]).sum(1) * inv[t_]; hit[s0 + r_[(u_ >= 0) & (v_ >= 0) & (u_ + v_ <= 1) & (tt > 0) & (tt < .5)]] = True
        c = NN[idx] @ dd; ao[idx] += ~hit * c; cnt[idx] += c
    return ao / np.maximum(cnt, 1e-6)
ALL = np.concatenate([V[I], GP[gi]]); ao = occluded(V, N, ALL); gao = occluded(GP, GN, ALL)
base = np.zeros((S, S, 3)); X = np.zeros((S, S, 3)); NX = np.zeros((S, S, 3)); AO = np.zeros((S, S)); on = np.zeros((S, S), bool)
for t_ in I:
    q = uv[t_] * S - .5; l = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); hh = np.minimum(np.ceil(q.max(0)).astype(int) + 2, S); xx, yy = np.meshgrid(np.arange(l[0], hh[0]), np.arange(l[1], hh[1])); D = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
    if abs(D) < 1e-9: continue
    a = ((xx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (yy - q[0, 1])) / D; c = ((q[1, 0] - q[0, 0]) * (yy - q[0, 1]) - (xx - q[0, 0]) * (q[1, 1] - q[0, 1])) / D; W = np.stack([1 - a - c, a, c], -1); ok = (W > -.03).all(-1); s = np.s_[l[1]:hh[1], l[0]:hh[0]]; X[s][ok] = (W @ V[t_])[ok]; NX[s][ok] = (W @ N[t_])[ok]; AO[s][ok] = (W @ ao[t_])[ok]; on[s][ok] = True
q = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); X, NX, AO = X[q[0], q[1]], NX[q[0], q[1]], np.clip(AO[q[0], q[1]], 0, 1)
WHITE = np.array([238., 236, 230]); col = WHITE * np.ones((S, S, 1)); front = NX[..., 1] > .1; dx = np.abs(X[..., 0] - cx); y, z = X[..., 1], X[..., 2]; rr = np.hypot(X[..., 0] - cx, y - cy)
cap = (z > top - .004) & (rr < .058); col[cap] = [70, 50, 40]; ring = ((z > 1.012) & (z < 1.0145)) * 1.0; col = col * (1 - .3 * ring[..., None])
line = lambda v, w: np.clip(1 - np.abs(v) / w, 0, 1)
pl_ = front & (z > .62) & (z < top); seam = np.maximum(line(dx - .021, .0016), 0) * pl_; col = col * (1 - .28 * seam[..., None]); but = np.zeros((S, S))
for z0 in np.arange(top - .06, .64, -.062): but = np.maximum(but, (np.hypot(X[..., 0] - cx, z - z0) < .0055) * front)
col = col * (1 - but[..., None]) + np.array([205., 200, 190]) * but[..., None]; pocket = (np.abs(X[..., 0] - (cx - .105)) < .058) & (z > .80) & (z < .925) & front; edge = pocket & ~((np.abs(X[..., 0] - (cx - .105)) < .056) & (z > .802) & (z < .923)); col = col * (1 - .25 * edge[..., None]); weave = nd.gaussian_filter(rng.normal(size=(S, S)), .8) * 6; col = np.clip(col + weave[..., None], 0, 255) * (.62 + .38 * np.clip(AO * 1.2, 0, 1))[..., None]
base[:] = col; nrm = np.full((S, S, 3), 128, np.uint8); fold = nd.gaussian_filter(rng.normal(size=(S, S)), (14, 5)); fold /= fold.std(); gy, gx = np.gradient(fold); nrm[..., 0] = np.clip(128 - gx * 95, 60, 196); nrm[..., 1] = np.clip(128 + gy * 95, 60, 196); nrm[..., 2] = np.clip(230 * (.25 + .75 * AO), 0, 235); rough = np.full((S, S), 215, np.uint8)
strip = S - 24; ramp = np.arange(S) / (S - 1); base[strip:] = (np.array([158., 112, 84]) * (.55 + .45 * ramp)[:, None])[None]; nrm[strip:] = np.stack([ramp * 0 + 128, ramp * 0 + 128, 230 * (.25 + .75 * ramp)], 1)[None]; rough[strip:] = 140
im = lambda a, s, q, n_: Image.fromarray(a.astype(np.uint8)).resize(s, Image.LANCZOS).save(f'{OUT}/driver_{n_}.avif', quality=q, subsampling='4:4:4', speed=4); im(base, (S, S), 78, 'base'); im(nrm, (S, S), 74, 'nrm'); orm = np.zeros((S, S, 3)); orm[..., 1] = rough; im(orm, (256, 256), 60, 'orm')
# ---- الملف
GU = np.stack([.004 + .992 * np.clip(gao, 0, 1), np.full(len(g), (S - 11) / S)], 1); VV = np.concatenate([V, GP]); NN = np.concatenate([N, GN]); UU = np.concatenate([uv, GU]); CC = np.concatenate([newcode, code[g]]); mv = len(V); n = len(VV); II = np.concatenate([I, gi + mv]); e1, e2 = VV[II[:, 1]] - VV[II[:, 0]], VV[II[:, 2]] - VV[II[:, 0]]; d1, d2 = UU[II[:, 1]] - UU[II[:, 0]], UU[II[:, 2]] - UU[II[:, 0]]; sg = np.sign(d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1])[:, None]; tu = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) * sg; tv = (e2 * d1[:, :1] - e1 * d2[:, :1]) * sg; TA, BI = np.zeros_like(VV), np.zeros_like(VV)
for k in range(3): np.add.at(TA, II[:, k], tu); np.add.at(BI, II[:, k], tv)
TA -= NN * (TA * NN).sum(1, keepdims=True); bad = np.linalg.norm(TA, axis=1) < 1e-9; TA[bad] = np.cross(NN[bad], [.1, .3, 1]); TA = unit(TA); hand = np.where((np.cross(NN, TA) * -BI).sum(1) >= 0, 127, -127).astype(np.int8)
nodes = []; pos = np.zeros((n, 4), np.uint16); pos[:, 3] = CC; first = 0
for name, a, z_, tri in (('cloth', 0, mv, I), ('gloves', mv, n, gi + mv)): l, h_ = VV[a:z_].min(0), VV[a:z_].max(0); pos[a:z_, :3] = np.round((VV[a:z_] - l) / (h_ - l) * 65535); r = lambda x: [round(float(v), 6) for v in x]; nodes.append(dict(name=name, parent=None, lo=r(l), size=r(h_ - l), pivot=[0, 0, 0], axes=[[1, 0, 0], [0, 1, 0], [0, 0, 1]], draws=[dict(kind='opaque', first=first, count=tri.size, hero=0, lod=0, name=name + '_opaque')])); first += tri.size
u8 = lambda x: np.ascontiguousarray(x).view(np.uint8).reshape(n, -1); vo = np.zeros((n, 20), np.uint8); vo[:, :8] = u8(pos); vo[:, 8:12] = u8(np.round(oct_(NN) * 32767).astype(np.int16)); vo[:, 12:14] = u8(np.round(oct_(TA) * 127).astype(np.int8)); vo[:, 14:15] = u8(hand); vo[:, 16:] = u8(np.round(np.clip(UU, 0, 1) * 65535).astype(np.uint16))
full = np.concatenate([M, steer[:, GL:CNT]], 1); SC = mo['scale']; mpos, mnrm = [], []
def add(off, a, z_, tri): mpos.append(off); NQ = normals(VV[a:z_] + off * SC, tri); mnrm.append(NQ)
wid = {}; key = np.round(V * 1e5).astype(np.int64); _, wi = np.unique(key, axis=0, return_inverse=True); wi = wi.reshape(-1)
for a in range(ANG):
    p_ = VV + full[a] * SC; nn = np.zeros_like(p_); nb = np.zeros((wi.max() + 1, 3)); f = np.cross(p_[I[:, 1]] - p_[I[:, 0]], p_[I[:, 2]] - p_[I[:, 0]])
    for k in range(3): np.add.at(nb, wi[I[:, k]], f)
    nn[:mv] = unit(nb)[wi]; nn[mv:] = welded(p_[mv:], gi, gw); mpos.append(full[a]); mnrm.append(nn)
for k in range(3): mpos.append(grips[k]); p_ = GP.copy(); p_[GF - GL:] += grips[k] * SC; mnrm.append(welded(p_, gi, gw)[GF - GL:])
mpos = np.concatenate(mpos); mnrm = np.concatenate(mnrm); mq = np.zeros((len(mpos), 4), np.int16); mq[:, :3] = np.round(mpos); mnq = np.round(oct_(mnrm) * 127).astype(np.int8)
if len(mnq) % 2: mnq = np.concatenate([mnq, mnq[-1:]])
meta2 = dict(set='driver', atlas=S, plain=True, nodes=nodes, body=meta['body'], morph={**mo, 'nodes': ['cloth', 'gloves'], 'first': 0, 'count': n, 'grip': {**mo['grip'], 'first': mv + GF - GL, 'count': GC}}); Hh, blobs, off = {}, [], 0; ibo = np.concatenate([I.reshape(-1), (gi + mv).reshape(-1)]).astype(np.uint32)
for k, x, ty in (('vb', vo, 'u8'), ('ib', ibo, 'u32'), ('morph_pos', mq, 'i16'), ('morph_nrm', mnq, 'i8')): z = gzip.compress(x.tobytes(), 9); Hh[k] = dict(dtype=ty, shape=list(x.shape), codec='gz', offset=off, bytes=len(z), rawBytes=x.nbytes); z += b'\0' * (-len(z) % 8); blobs.append(z); off += len(z)
js = json.dumps(dict(meta=meta2, arrays=Hh)).encode(); js += b' ' * (-(8 + len(js)) % 8); open(f'{OUT}/driver.pack', 'wb').write(b'VPK1' + struct.pack('<I', len(js)) + js + b''.join(blobs)); print(mv, 'thobe', len(I), 'hands', len(gi), {f: os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
if PRE:
    import trimesh; from trimesh.visual.material import PBRMaterial; uq = UU.copy(); uq[:, 1] = 1 - uq[:, 1]; Y = lambda p: np.stack([-p[:, 0], p[:, 2], p[:, 1]], 1); trimesh.Trimesh(Y(VV), II, vertex_normals=Y(NN), process=False, visual=trimesh.visual.TextureVisuals(uv=uq, material=PBRMaterial(baseColorTexture=Image.fromarray(base.astype(np.uint8)), roughnessFactor=.85, metallicFactor=0))).export(PRE); u, inv = np.unique(np.concatenate([T['cloth'], T['body'], T['gloves'], T['lead']]), return_inverse=True); trimesh.Trimesh(Y(P[u]), inv.reshape(-1, 3), process=False).export(PRE.replace('.glb', '_old.glb'))
