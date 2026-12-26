"""رأس السائق من موديل شماغ: python3 shemagh.py <shemagh.glb> <ref/face.jpg> <assets/man/رقم> <ارتفاع الرأس داخل القماش> [معاينة.glb]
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
W_, H_ = 2048, 2048                                   # الصورة: القماش فوق، وتحته البطانة والعقال أو الطرف يسار، والرأس يمين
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
    if 'normalTexture' in mat: x0, y0, w, h = 0, 0, 2048, 1024
    elif inner: x0, y0, w, h = 0, 1024, 1024, 512
    else: x0, y0, w, h = 512 * extra, 1536, 512, 512; extra += 1
    if mat.get('alphaMode') == 'MASK': on = a[..., 3] > 127; sdf = nd.gaussian_filter(np.clip(nd.distance_transform_edt(on) - nd.distance_transform_edt(~on), -40, 40), 1.4) - .8; rgb = bleed(a[..., :3], a[..., 3] > 200); P, N, U, I = clip(P, N, U, I, sdf)
    else: rgb = a[..., :3]
    r = np.clip(np.asarray(Image.fromarray(rgb).resize((w, h), Image.LANCZOS)).astype(np.float32) * fac, 0, 255); r = r if inner else np.clip(r + .75 * (r - nd.gaussian_filter(r, (1.6, 1.6, 0))), 0, 255); base[y0:y0 + h, x0:x0 + w] = r; rough[y0:y0 + h, x0:x0 + w] = round(255 * pb.get('roughnessFactor', .9)); L = lum_(r); far = nd.gaussian_filter(L, 44); cav = np.clip(225 * np.clip(nd.gaussian_filter(L, 10) / (far + 1), .72, 1.05), 0, 235)
    if 'normalTexture' in mat:
        nrm[y0:y0 + h, x0:x0 + w, :2] = np.asarray(pic(mat['normalTexture']).convert('RGB').resize((w, h), Image.BICUBIC))[..., :2]; nrm[y0:y0 + h, x0:x0 + w, 2] = cav; gold = step(38, 70, r[..., 0] - r[..., 2]) * (r[..., 1] > r[..., 0] * .62); rough[y0:y0 + h, x0:x0 + w] = np.round(235 - 105 * gold)
    else: nrm[y0:y0 + h, x0:x0 + w, 2] = 120 if inner else 215
    parts.append((name, P, N, np.stack([(np.clip(U[:, 0] * w, 3, w - 3) + x0) / W_, (np.clip(U[:, 1] * h, 3, h - 3) + y0) / H_], 1), I))
# ---- مقاس القماش: الموديلات مفصلة على راس أعرض بكثير. نضيّقه على راس السائق مع سنتي فراغ، والطرف النازل على الكتف يبقى أوسع
BIG, EYE, ROOM = 1.07, 1.600 - DY, .010              # تكبير الرأس، مستوى العين في فضاء القماش، سماكة الشعر والفراغ
ring = np.concatenate([p[1] for p in parts if 'lining' in p[0]]); inn = ring[np.abs(ring[:, 1] - EYE - .035) < .014]; lo_, hi_ = np.percentile(inn, 2, axis=0), np.percentile(inn, 98, axis=0); mid = (lo_ + hi_) / 2
WANT = np.array([.152, 0, .1935]) * BIG + 2 * ROOM; sx, sz = min(WANT[0] / (hi_ - lo_)[0], .84), min(WANT[2] / (hi_ - lo_)[2], .90); sy = np.clip((.122 * BIG + ROOM) / (ring[:, 1].max() - EYE), .92, 1.04); print('scale', round(sx, 3), round(sy, 3), round(sz, 3))
for i, (name, P, N, U, I) in enumerate(parts):
    k = step(-.10, -.26, P[:, 1] - EYE); ax, az = sx + (max(sx, .92) - sx) * k, sz + (max(sz, .97) - sz) * k; parts[i] = (name, np.stack([(P[:, 0] - mid[0] * (1 - k)) * ax, EYE + (P[:, 1] - EYE) * sy, (P[:, 2] - mid[2] * (1 - k)) * az + .0042 * (1 - k)], 1), unit(N / np.stack([ax, np.full(len(P), sy), az], 1)), U, I)
# ---- الرأس: منحوت بالمعادلات (جمجمة، أنف، عيون، شفايف، ذقن، أذن، رقبة) وعليه صورة وجه من الأمام. شبكة منتظمة
S = 1024; TOP, BOT = 1.722, 1.345; FACE = np.asarray(Image.open(MAN).convert('RGB')).astype(np.float64); MM = .0002944; px = lambda x: x / MM + 372; py = lambda y: (1.602 - y) / MM + 392
Yk = np.array([1.345, 1.40, 1.44, 1.462, 1.476, 1.488, 1.505, 1.526, 1.556, 1.60, 1.63, 1.655, 1.68, 1.70, 1.712, 1.7215]); Wk = np.array([.060, .056, .0545, .054, .053, .0535, .0565, .0630, .0705, .0745, .0760, .0745, .0650, .0480, .030, .002])
Fk = np.array([.040, .040, .041, .045, .058, .083, .0925, .0905, .0935, .0905, .0935, .0880, .0730, .0520, .032, .002]); Bk = np.array([.066, .062, .062, .063, .066, .070, .078, .086, .093, .100, .100, .095, .080, .056, .034, .002])
def surface(t, Y):                                    # t: صفر = قدام، ±π = ورا
    it = lambda q: np.interp(Y, Yk, nd.gaussian_filter1d(q, .55, mode='nearest')); w, fr, bk = it(Wk), it(Fk), it(Bk); s, c = np.sin(t), np.cos(t); jaw = step(1.52, 1.49, Y) * step(1.455, 1.475, Y); ex = .86 + .10 * jaw; x = w * np.sign(s) * np.abs(s) ** ex; z = np.where(c > 0, fr * np.abs(c) ** .88, -bk * np.abs(c) ** .92); f = step(.10, .45, c); g = lambda a, b, sx, sy: np.exp(-((x - a) / sx) ** 2 - ((Y - b) / sy) ** 2); ax = np.abs(x); h = lambda a, b, sx, sy: np.exp(-((ax - a) / sx) ** 2 - ((Y - b) / sy) ** 2)
    ridge = np.interp(Y, [1.548, 1.5535, 1.560, 1.568, 1.585, 1.600, 1.612, 1.63], [0, .008, .0185, .0215, .0150, .0085, .0035, 0]); sig = np.interp(Y, [1.55, 1.565, 1.585, 1.61], [.0105, .0100, .0075, .0085]); d = ridge * np.exp(-(x / sig) ** 2) + .0065 * h(.0125, 1.5585, .0058, .0058)
    d = d - .0095 * h(.0310, 1.6015, .0150, .0105) + .0042 * h(.0312, 1.6015, .0095, .0062) + .0035 * h(.030, 1.6200, .020, .0065) + .0030 * h(.046, 1.578, .014, .012) + .0042 * g(0, 1.5385, .017, .0040) + .0048 * g(0, 1.5290, .0150, .0046) - .0028 * g(0, 1.5338, .021, .0014) - .0030 * g(0, 1.5195, .017, .0050) + .0045 * g(0, 1.500, .017, .011) + .0020 * g(0, 1.545, .016, .006); z = z + d * f
    a = np.abs(t); ea = (a - 1.72) / .235; ey = (Y - (1.578 - .010 * ea)) / .031; er = np.hypot(ea, ey); out = .0125 * step(1.06, .74, er) * (.62 + .38 * np.clip(ea, -1, 1)) - .0070 * np.exp(-((ea + .15) ** 2 + (ey + .08) ** 2) / .14); return np.sign(s) * (np.abs(x) + out), z - .3 * out, er, f
uu, vv = np.meshgrid((np.arange(S) + .5) / S * 2 - 1, (np.arange(S) + .5) / S); U2A = lambda u: np.sign(u) * np.where(np.abs(u) < .80, np.abs(u) / .80 * 1.70, 1.70 + (np.abs(u) - .80) / .20 * (np.pi - 1.70)); T_ = U2A(uu); Y = TOP - vv * (TOP - BOT); X, Zz, er, _ = surface(T_, Y); ab = np.abs(T_)
rng = np.random.default_rng(5); grab = lambda x, y, A=FACE: np.stack([nd.map_coordinates(A[..., k], [np.clip(py(y), 0, 991), np.clip(px(x), 0, 743)], order=1) for k in range(3)], -1); photo = grab(X, Y)
SK = np.median(FACE[430:520, 300:345].reshape(-1, 3), 0) * [.84, .85, .84]; jawx = np.interp(Y, [1.485, 1.492, 1.505, 1.526, 1.556, 1.60, 1.64, 1.67], [.018, .030, .044, .0555, .0635, .0660, .0640, .0560]); m = step(1.0, .86, np.abs(X) / jawx) * step(1.483, 1.490, Y + .06 * np.abs(X) * 0) * (np.cos(T_) > .05)
edge = grab(np.sign(X) * np.minimum(np.abs(X), jawx * .84), np.maximum(Y, 1.492), nd.gaussian_filter(FACE, (5, 5, 0))); grain = nd.gaussian_filter(rng.normal(size=(S, S)), (5.0, .9), mode='wrap'); grain /= grain.std(); pore = nd.gaussian_filter(rng.normal(size=(S, S)), 1.2); pore /= pore.std()
beard = step(1.560, 1.535, Y + .012 * np.cos(ab * 1.6)) * step(1.478, 1.490, Y) * step(1.62, 1.35, ab); skin = SK * (1 + .02 * pore[..., None]); side = skin * (1 - .62 * (beard * np.clip(.75 + .25 * grain, 0, 1))[..., None]); fade = step(1.0, 1.35, np.abs(X) / jawx + np.maximum(1.0 - np.cos(T_) * 3, 0))[..., None]; col = edge * (1 - fade) + side * fade
hair = np.clip(step(1.664, 1.672, Y + .002 * grain) + step(1.612, 1.625, Y + .003 * grain) * step(1.18, 1.32, ab) + step(1.40, 1.48, ab) * step(1.555, 1.570, Y) * step(1.60, 1.50, ab) + step(1.95, 2.08, ab) * step(1.500, 1.520, Y + .004 * grain), 0, 1)[..., None]; col = col * (1 - hair) + np.array([24., 20, 18]) * (1 + .28 * grain[..., None]) * hair
col = photo * m[..., None] + col * (1 - m[..., None]); neck = step(1.487, 1.480, Y)[..., None]; col = col * (1 - neck) + skin * .92 * neck; ear = step(1.10, .92, er)[..., None]; col = col * (1 - ear) + skin * (1.04 - .42 * np.exp(-(((ab - 1.72) / .235 + .15) ** 2 + ((Y - 1.578) / .031 + .08) ** 2) / .18) - .22 * step(.74, .58, er) * step(.32, .5, er))[..., None] * ear
base[S:, S:] = np.clip(col, 0, 255); rough[S:, S:] = np.round(138 + 75 * np.maximum(hair[..., 0], .5 * beard) - 0 * ear[..., 0])
NU, NV_ = 97, 89; ui = np.linspace(-1, 1, NU); vi = np.linspace(0, 1, NV_); gu, gv = np.meshgrid(ui, vi); tg, yg = U2A(gu), TOP - gv * (TOP - BOT); hx, hz, _, _ = surface(tg, yg); hx[:, -1] = hx[:, 0]
HP = np.stack([hx * BIG, EYE + (yg - DY - EYE) * BIG, (hz + .0075) * BIG], -1)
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
ao = (ao / np.maximum(cnt, 1e-6)).reshape(NV_, NU); ao = nd.map_coordinates(nd.gaussian_filter(ao, .7), [vv * (NV_ - 1), (uu + 1) / 2 * (NU - 1)], order=1); nrm[S:, S:, 2] = np.clip(225 * (.22 + .78 * ao ** .7), 0, 235); base[S:, S:] = np.clip(base[S:, S:] * (.55 + .45 * np.clip(ao * 1.25, 0, 1))[..., None], 0, 255)
parts.append(('head', H, HN, np.stack([(np.clip(HUV[:, 0] * S, 3, S - 3) + S) / W_, (np.clip(HUV[:, 1] * S, 3, S - 3) + S) / H_], 1), HI))
# ---- إلى فضاء السيارة
Zo, Yo = DY - .394 - (.010 if DY < 1.55 else .020), -.398; VB, IB, draws, first, o = [], [], [], 0, 0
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
Image.fromarray(base).save(f'{OUT}/shemagh_base.avif', quality=84, subsampling='4:4:4', speed=4); sv(nrm, (1024, 1024), 80, 'nrm'); sv(orm, (256, 256), 60, 'orm'); print(lo, hi, {f: os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
if PRE:
    import trimesh; from trimesh.visual.material import PBRMaterial
    sc = trimesh.Scene()
    for k, p in enumerate(parts): uv = p[3].copy(); uv[:, 1] = 1 - uv[:, 1]; sc.add_geometry(trimesh.Trimesh(p[1], p[4], vertex_normals=p[2], process=False, visual=trimesh.visual.TextureVisuals(uv=uv, material=PBRMaterial(baseColorTexture=Image.fromarray(base), roughnessFactor=.9, metallicFactor=0))), node_name=f'{k}')
    sc.export(PRE)
