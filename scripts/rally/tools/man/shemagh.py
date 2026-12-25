"""رأس السائق من موديل شماغ: python3 shemagh.py <shemagh.glb> <man_bisht.glb> <assets/man/رقم> <ارتفاع الرأس داخل القماش> [معاينة.glb]
الموديلات بارتفاع 0.167 ارتفاعها 1.582، والأولى بارتفاع 0.22 ارتفاعها 1.500"""
import io, json, gzip, struct, sys, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
from scipy.spatial import cKDTree
SRC, MAN, OUT = sys.argv[1:4]; DY = float(sys.argv[4]); PRE = sys.argv[5] if len(sys.argv) > 5 else None; os.makedirs(OUT, exist_ok=True)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def oct_(n): n = n / np.abs(n).sum(1, keepdims=True); f = n[:, :2].copy(); b = n[:, 2] < 0; s = np.where(n[:, :2] >= 0, 1, -1); f[b] = (1 - np.abs(n[b][:, [1, 0]])) * s[b]; return f
def load(f):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(b, t, a['count'] * k, o).reshape(-1, k)
    M = [[acc(p['attributes'][k]).astype(np.float64) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')] + [acc(p['indices']).reshape(-1, 3).astype(np.int64), m.get('name') or '', j['materials'][p['material']]] for m in j['meshes'] for p in m['primitives']]
    def img(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(b[o:o + v['byteLength']]))
    return M, lambda t: img(j['textures'][t['index']]['source'])
W_, H_ = 1024, 1024                                   # الصورة: القماش فوق، وتحته البطانة والعقال أو الطرف يسار، والرأس يمين
base = np.zeros((H_, W_, 3), np.uint8); nrm = np.full((H_, W_, 3), (128, 128, 230), np.uint8); rough = np.full((H_, W_), 235, np.uint8)
def bleed(rgb, on): q = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); return rgb[q[0], q[1]]
def clip(P, N, U, I, sdf, dim=None):
    """يقص المثلثات على حافة الشفافية بالضبط، فلا نحتاج شفافية وقت الرسم"""
    DIM = [sdf.shape[1], sdf.shape[0]]; V = np.concatenate([P, N, U], 1)
    for _ in range(1):                                # نقسم مثلثات الحافة قبل القص حتى تكون الحافة ناعمة
        val = lambda V: nd.map_coordinates(sdf, [V[:, 7] * sdf.shape[0] - .5, V[:, 6] * sdf.shape[1] - .5], order=1, mode='nearest')
        s = val(V)[I]; size = np.linalg.norm(V[I][:, [1, 2, 0], 6:8] * DIM - V[I][:, :, 6:8] * DIM, axis=2).max(1); cut = (np.abs(s).min(1) < size * 1.05) & (size > 2); T = V[I[cut]]; m = (T + T[:, [1, 2, 0]]) / 2; o = len(V); n = len(T); V = np.concatenate([V, T.reshape(-1, 8), m.reshape(-1, 8)]); a = o + np.arange(n)[:, None] * 3 + [0, 1, 2]; b = a + n * 3
        I = np.concatenate([I[~cut], np.stack([a[:, 0], b[:, 0], b[:, 2]], 1), np.stack([b[:, 0], a[:, 1], b[:, 1]], 1), np.stack([b[:, 2], b[:, 1], a[:, 2]], 1), b])
    s = val(V); out = [I[(s[I] > 0).all(1)]]; X = []; k = len(V)
    for t in I[((s[I] > 0).sum(1) > 0) & ((s[I] > 0).sum(1) < 3)]:
        poly = []
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if s[a] > 0: poly.append(a)
            if (s[a] > 0) != (s[b] > 0): f = s[a] / (s[a] - s[b]); X.append(V[a] + (V[b] - V[a]) * f); poly.append(k); k += 1
        out.append(np.array([[poly[0], poly[i], poly[i + 1]] for i in range(1, len(poly) - 1)]))
    V = np.concatenate([V, np.array(X)]); I = np.concatenate(out); key = np.round(V * [2e5] * 1, 0); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); V = V[first]; I = inv.reshape(-1)[I]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; u, i = np.unique(I, return_inverse=True); return V[u, :3], unit(V[u, 3:6]), V[u, 6:8], i.reshape(-1, 3)
parts = []; M, pic = load(SRC); extra = 0
lum_ = lambda a: a.astype(np.float32) @ [.3, .59, .11]
for P, N, U, I, name, mat in M:
    pb = mat['pbrMetallicRoughness']; im = pic(pb['baseColorTexture']).convert('RGBA'); a = np.asarray(im); U = U / np.maximum(np.ceil(U.max(0) - .01), 1); fac = np.array(pb.get('baseColorFactor', [1, 1, 1, 1])[:3]); fac = np.where(fac < 1, fac ** .5 * .9, 1); inner = 'lining' in name
    if 'normalTexture' in mat: x0, y0, w, h = 0, 0, 1024, 512
    elif inner: x0, y0, w, h = 0, 512, 512, 256
    else: x0, y0, w, h = 256 * extra, 768, 256, 256; extra += 1
    if mat.get('alphaMode') == 'MASK': on = a[..., 3] > 127; sdf = nd.gaussian_filter(np.clip(nd.distance_transform_edt(on) - nd.distance_transform_edt(~on), -40, 40), 1.4) - .8; rgb = bleed(a[..., :3], a[..., 3] > 200); P, N, U, I = clip(P, N, U, I, sdf)
    else: rgb = a[..., :3]
    r = np.clip(np.asarray(Image.fromarray(rgb).resize((w, h), Image.LANCZOS)).astype(np.float32) * fac, 0, 255); base[y0:y0 + h, x0:x0 + w] = r; rough[y0:y0 + h, x0:x0 + w] = round(255 * pb.get('roughnessFactor', .9)); L = lum_(r); far = nd.gaussian_filter(L, 22); cav = np.clip(225 * np.clip(nd.gaussian_filter(L, 5) / (far + 1), .72, 1.05), 0, 235)
    if 'normalTexture' in mat:
        nrm[y0:y0 + h, x0:x0 + w, :2] = np.asarray(pic(mat['normalTexture']).convert('RGB').resize((w, h), Image.BICUBIC))[..., :2]; nrm[y0:y0 + h, x0:x0 + w, 2] = cav; gold = step(38, 70, r[..., 0] - r[..., 2]) * (r[..., 1] > r[..., 0] * .62); rough[y0:y0 + h, x0:x0 + w] = np.round(235 - 105 * gold)
    else: nrm[y0:y0 + h, x0:x0 + w, 2] = 120 if inner else 215
    parts.append((name, P, N, np.stack([(np.clip(U[:, 0] * w, 3, w - 3) + x0) / W_, (np.clip(U[:, 1] * h, 3, h - 3) + y0) / H_], 1), I))
# ---- الرأس: وجه من الموديل، والباقي (جنب، قفا، أذن، شعر، رقبة) سطح يكمله. شبكة منتظمة على زاوية وارتفاع
Mm, pm = load(MAN); P, N, U, I = Mm[0][:4]; U = U % 1.0; T = pm(Mm[0][5]['pbrMetallicRoughness']['baseColorTexture']).convert('RGB'); TT = np.asarray(T.filter(ImageFilter.GaussianBlur(.6))).astype(np.float64); c = P[I].mean(1); I = I[(c[:, 1] > 1.44) & (c[:, 1] < 1.68) & (c[:, 2] > -.01) & (np.abs(c[:, 0]) < .105)]
S = 512; AX = -.02; TOP, BOT = 1.722, 1.345; U2A = lambda u: np.sign(u) * np.where(np.abs(u) < .84, np.abs(u) / .84 * 1.75, 1.75 + (np.abs(u) - .84) / .16 * (np.pi - 1.75)); A2U = lambda a: np.sign(a) * np.where(np.abs(a) < 1.75, np.abs(a) / 1.75 * .84, .84 + (np.abs(a) - 1.75) / (np.pi - 1.75) * .16)
FU = np.stack([(A2U(np.arctan2(P[:, 0], P[:, 2] - AX)) + 1) / 2, (TOP - P[:, 1]) / (TOP - BOT)], 1); G = np.full((S, S), -1.0); face = np.zeros((S, S, 3))
for t in I:
    q = FU[t] * S - .5; lo = np.maximum(np.floor(q.min(0)).astype(int), 0); hi = np.minimum(np.ceil(q.max(0)).astype(int) + 1, S)
    if (hi <= lo).any(): continue
    xx, yy = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
    if abs(d) < 1e-9: continue
    a = ((xx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (yy - q[0, 1])) / d; b = ((q[1, 0] - q[0, 0]) * (yy - q[0, 1]) - (xx - q[0, 0]) * (q[1, 1] - q[0, 1])) / d; w = np.stack([1 - a - b, a, b], -1); ok = (w > -.02).all(-1); p = w @ P[t]; r = np.hypot(p[..., 0], p[..., 2] - AX); g = G[lo[1]:hi[1], lo[0]:hi[0]]; ok &= r > g
    uv = w @ U[t]; col = np.stack([nd.map_coordinates(TT[..., k], [uv[..., 1] * TT.shape[0] - .5, uv[..., 0] * TT.shape[1] - .5], order=1, mode='nearest') for k in range(3)], -1); g[ok] = r[ok]; face[lo[1]:hi[1], lo[0]:hi[0]][ok] = col[ok]
on = G > 0; q = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); G = G[q[0], q[1]]; face = face[q[0], q[1]]
uu, vv = np.meshgrid((np.arange(S) + .5) / S * 2 - 1, (np.arange(S) + .5) / S); th = U2A(uu); Y = TOP - vv * (TOP - BOT); ab = np.abs(th)
def shell(th, Y):                                     # الجمجمة والرقبة
    up = np.sqrt(np.clip(1 - (np.maximum(Y - 1.600, 0) / .1215) ** 2, 0, 1)); jaw = 1 - .20 * step(1.590, 1.500, Y); cx = np.cos(th); sx = np.sin(th); az = np.where(cx > 0, .104, .080); ax = .0765; head = 1 / np.sqrt((cx / az) ** 2 + (sx / ax) ** 2) * up * jaw; neck = .054 + .006 * step(1.44, 1.36, Y) + .012 * np.clip(-cx, 0, 1) * step(1.40, 1.50, Y); k = step(1.505 - .0 * cx, 1.462, Y) * step(-.4, .3, cx) + step(1.545, 1.480, Y) * (1 - step(-.4, .3, cx)); return np.maximum(head * (1 - k) + neck * k, 1e-4)
R = shell(th, Y); fx = np.sin(th) * G; r2 = (fx / .063) ** 2 + ((Y - 1.570) / .098) ** 2 + (fx / .05) ** 2 * step(1.612, 1.630, Y) * .5 + 6 * np.maximum(Y - 1.630, 0) / .05; r2 = np.where(ab < 1.35, r2, 9); keep = 1 - step(.95, 1.75, r2); R = nd.gaussian_filter(R * (1 - keep) + np.where(ab < 1.35, G, R) * keep, 1.5, mode=['nearest', 'wrap'])
ea = (ab - 1.66) / .20; ey = (Y - (1.588 - .012 * ea)) / .031; er = np.hypot(ea, ey); R = R + .0165 * step(1.08, .70, er) * (.75 + .25 * np.clip(ea, -1, 1)) - .006 * np.exp(-((ea + .12) ** 2 + (ey + .1) ** 2) / .10)
m = (1 - step(.86, 1.06, r2))[..., None]; q = nd.distance_transform_edt(r2 > .88, return_distances=False, return_indices=True); far = nd.gaussian_filter(face[q[0], q[1]], (9, 9, 0)); SK = np.array([150., 106, 80]); beard = step(1.565, 1.545, Y + .010 * np.cos(ab * 2)) * step(1.462, 1.480, Y) * step(1.55, 1.25, ab); w = step(1.0, 2.4, r2)[..., None]; side = SK * (1 - .55 * beard[..., None]) * [1, 1, 1]; col = far * (1 - w) + side * w
rng = np.random.default_rng(5); grain = nd.gaussian_filter(rng.normal(size=(S, S)), (3.0, .7), mode='wrap'); grain /= grain.std(); hair = np.clip(step(1.615, 1.635, Y + .004 * grain) * step(.75, 1.0, ab) + step(1.40, 1.50, ab) * step(1.58, 1.60, Y) * step(1.62, 1.50, ab) + step(1.86, 2.02, ab) * step(1.500, 1.522, Y + .004 * grain) + step(1.650, 1.662, Y), 0, 1)[..., None]; col = col * (1 - hair) + (np.array([26., 22, 20]) * (1 + .22 * grain[..., None])) * hair; ear = step(1.15, .9, er)[..., None]; col = col * (1 - ear) + SK * (1.02 - .38 * np.exp(-((ea + .12) ** 2 + (ey + .1) ** 2) / .16) - .25 * step(.72, .55, er) * step(.30, .5, er))[..., None] * ear
col = face * m * [1.02, .99, .96] + col * (1 - m); base[512:, 512:] = np.clip(col, 0, 255); rough[512:, 512:] = np.round(132 + 80 * hair[..., 0])
NU, NV_ = 73, 45; ui = np.linspace(-1, 1, NU); vi = np.linspace(0, 1, NV_); gu, gv = np.meshgrid(ui, vi); tg, yg = U2A(gu), TOP - gv * (TOP - BOT); r = nd.map_coordinates(R, [gv * S - .5, (gu + 1) / 2 * S - .5], order=1, mode='nearest'); r[0] = 1e-4; r[:, -1] = r[:, 0]
HP = np.stack([np.sin(tg) * r, yg - DY, np.cos(tg) * r + AX + .012], -1)
# القماش يحد الرأس: ما يطلع منه شيء
Q = np.concatenate([p[1][p[4]].mean(1) for p in parts if 'tail' not in p[0] and 'iqal' not in p[0]]); Qa, Qr = np.arctan2(Q[:, 0], Q[:, 2] + .0), np.hypot(Q[:, 0], Q[:, 2]); tree = cKDTree(np.stack([Qa * .12, Q[:, 1]], 1)); H = HP.reshape(-1, 3); ha, hr = np.arctan2(H[:, 0], H[:, 2]), np.hypot(H[:, 0], H[:, 2]); d, k = tree.query(np.stack([ha * .12, H[:, 1]], 1), 16); lim = np.where(d < .011, Qr[k], 9).min(1) - .005; new = np.maximum(np.minimum(hr, lim), 1e-4); H = np.stack([np.sin(ha) * new, H[:, 1], np.cos(ha) * new], 1)
topc = Q[:, 1].max() - .010; H[:, 1] = np.minimum(H[:, 1], topc); k = np.arange(NU * NV_).reshape(NV_, NU); a, b, c_, d_ = k[:-1, :-1].ravel(), k[:-1, 1:].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(); HI = np.concatenate([np.stack([a, c_, b], 1), np.stack([b, c_, d_], 1)]); fn = np.cross(H[HI[:, 1]] - H[HI[:, 0]], H[HI[:, 2]] - H[HI[:, 0]]); HN = np.zeros_like(H)
for q in range(3): np.add.at(HN, HI[:, q], fn)
HN = HN.reshape(NV_, NU, 3); HN[:, 0] = HN[:, -1] = HN[:, 0] + HN[:, -1]; HN[0] = [0, 1, 0]; HN = unit(HN.reshape(-1, 3)); HN *= np.sign((HN * np.stack([np.sin(ha), 0 * ha, np.cos(ha)], 1)).sum()); HUV = np.stack([(gu.ravel() + 1) / 2, gv.ravel()], 1)
# ظل القماش على الرأس: كم من السماء يشوف كل مكان
B = np.concatenate([p[1][p[4]] for p in parts if 'lining' not in p[0]]); e1, e2 = B[:, 1] - B[:, 0], B[:, 2] - B[:, 0]; D = unit(rng.normal(size=(40, 3))); ao = np.zeros(len(H)); cnt = np.zeros(len(H))
for dd in D:
    front = HN @ dd > .1; pv = np.cross(dd, e2); det = (e1 * pv).sum(1); inv = 1 / np.where(np.abs(det) < 1e-12, 1e-12, det); up1 = unit(np.cross(dd, [.3, .5, .81])); up2 = np.cross(dd, up1); idx = np.where(front)[0]; O = H[idx] + HN[idx] * .003
    bp = np.stack([B @ up1, B @ up2], -1); lo2, hi2 = bp.min(1), bp.max(1); op = np.stack([O @ up1, O @ up2], 1); hit = np.zeros(len(idx), bool)
    for s0 in range(0, len(idx), 400):
        o_ = op[s0:s0 + 400]; near = ((o_[:, None] >= lo2) & (o_[:, None] <= hi2)).all(2); r_, t_ = np.where(near); tv = O[s0 + r_] - B[t_, 0]; u_ = (tv * pv[t_]).sum(1) * inv[t_]; qv = np.cross(tv, e1[t_]); v_ = qv @ dd * inv[t_]; tt = (qv * e2[t_]).sum(1) * inv[t_]; hit[s0 + r_[(u_ >= 0) & (v_ >= 0) & (u_ + v_ <= 1) & (tt > 0)]] = True
    ao[idx] += ~hit * (HN[idx] @ dd); cnt[idx] += HN[idx] @ dd
ao = (ao / np.maximum(cnt, 1e-6)).reshape(NV_, NU); ao = nd.map_coordinates(nd.gaussian_filter(ao, .7), [vv * (NV_ - 1), (uu + 1) / 2 * (NU - 1)], order=1); nrm[512:, 512:, 2] = np.clip(225 * (.22 + .78 * ao ** .7), 0, 235); base[512:, 512:] = np.clip(base[512:, 512:] * (.55 + .45 * np.clip(ao * 1.25, 0, 1))[..., None], 0, 255)
parts.append(('head', H, HN, np.stack([(np.clip(HUV[:, 0] * S, 3, S - 3) + 512) / W_, (np.clip(HUV[:, 1] * S, 3, S - 3) + 512) / H_], 1), HI))
# ---- إلى فضاء السيارة
Zo, Yo = DY - .394, -.398; VB, IB, draws, first, o = [], [], [], 0, 0
allV = np.concatenate([np.stack([-p[1][:, 0] - .365, p[1][:, 2] + Yo, p[1][:, 1] + Zo], 1) for p in parts]); lo, hi = allV.min(0), allV.max(0)
n0 = first
if 1:
    for p in parts:
        _, P, N, UV, I = p; V = np.stack([-P[:, 0] - .365, P[:, 2] + Yo, P[:, 1] + Zo], 1); NV = unit(np.stack([-N[:, 0], N[:, 2], N[:, 1]], 1)); e1, e2 = V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]; fl = (np.cross(e1, e2) * NV[I[:, 0]]).sum(1).mean() < 0; I = I[:, ::-1] if fl else I
        e1, e2 = V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]; d1, d2 = UV[I[:, 1]] - UV[I[:, 0]], UV[I[:, 2]] - UV[I[:, 0]]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; sg = np.sign(det)[:, None]; tu = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) * sg; tv = (e2 * d1[:, :1] - e1 * d2[:, :1]) * sg; Ta, Bi, FN = np.zeros_like(V), np.zeros_like(V), np.zeros_like(V)
        for k in range(3): np.add.at(Ta, I[:, k], tu); np.add.at(Bi, I[:, k], tv); np.add.at(FN, I[:, k], np.cross(e1, e2))
        Ta = Ta - NV * (Ta * NV).sum(1, keepdims=True); bad = np.linalg.norm(Ta, axis=1) < 1e-9; Ta[bad] = np.cross(NV[bad], [0, .3, 1]); Ta = unit(Ta); w = np.sign((np.cross(NV, Ta) * -Bi).sum(1)); w[w == 0] = 1
        n = len(V); pos = np.zeros((n, 4), np.uint16); pos[:, :3] = np.round((V - lo) / (hi - lo) * 65535); vb = np.zeros((n, 20), np.uint8); u8 = lambda x: np.ascontiguousarray(x).view(np.uint8).reshape(n, -1); vb[:, :8] = u8(pos); vb[:, 8:12] = u8(np.round(oct_(NV) * 32767).astype(np.int16)); vb[:, 12:14] = u8(np.round(oct_(Ta) * 127).astype(np.int8)); vb[:, 14] = (w * 127).astype(np.int8).view(np.uint8); vb[:, 16:] = u8(np.round(np.clip(UV, 0, 1) * 65535).astype(np.uint16)); VB.append(vb); IB.append((I + o).reshape(-1)); o += n; first += I.size
    draws.append(dict(kind='opaque', first=n0, count=first - n0, hero=0, lod=0, name='shemagh')); print(OUT, 'triangles', (first - n0) // 3)
vb = np.concatenate(VB); ib = np.concatenate(IB).astype(np.uint32); r = lambda x: [round(float(v), 6) for v in x]; meta = dict(set='shemagh', atlas=W_, plain=True, nodes=[dict(name='head', parent=None, lo=r(lo), size=r(hi - lo), pivot=[-.365, -.43, 1.012], axes=[[1, 0, 0], [0, 1, 0], [0, 0, 1]], draws=draws)]); H, blobs, off = {}, [], 0
for k, x, ty in (('vb', vb, 'u8'), ('ib', ib, 'u32')): z = gzip.compress(x.tobytes(), 9); H[k] = dict(dtype=ty, shape=list(x.shape), codec='gz', offset=off, bytes=len(z), rawBytes=x.nbytes); z += b'\0' * (-len(z) % 8); blobs.append(z); off += len(z)
h = json.dumps(dict(meta=meta, arrays=H)).encode(); h += b' ' * (-(8 + len(h)) % 8); open(f'{OUT}/shemagh.pack', 'wb').write(b'VPK1' + struct.pack('<I', len(h)) + h + b''.join(blobs))
orm = np.zeros((H_, W_, 3), np.uint8); orm[..., 1] = rough; sv = lambda a, s, q, n: Image.fromarray(a).resize(s, Image.LANCZOS).save(f'{OUT}/shemagh_{n}.avif', quality=q, subsampling='4:4:4', speed=4)
Image.fromarray(base).save(f'{OUT}/shemagh_base.avif', quality=72, subsampling='4:4:4', speed=4); sv(nrm, (512, 512), 74, 'nrm'); sv(orm, (256, 256), 60, 'orm'); print(lo, hi, {f: os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
if PRE:
    import trimesh; from trimesh.visual.material import PBRMaterial
    sc = trimesh.Scene()
    for k, p in enumerate(parts): uv = p[3].copy(); uv[:, 1] = 1 - uv[:, 1]; sc.add_geometry(trimesh.Trimesh(p[1], p[4], vertex_normals=p[2], process=False, visual=trimesh.visual.TextureVisuals(uv=uv, material=PBRMaterial(baseColorTexture=Image.fromarray(base), roughnessFactor=.9, metallicFactor=0))), node_name=f'{k}')
    sc.export(PRE)
