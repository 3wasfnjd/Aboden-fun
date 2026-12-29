"""رأس السائق المنحوت: مجسم MakeHuman (CC0) بملامح مضبوطة، ناعم، بعيون كرات حقيقية ولحية وحواجب بارزة. الألوان مرسومة بالمعادلات على المجسم، بدون أي صورة.
python3 face.py <makehuman/data> <خرج.npz>. الوحدة: متر، والأصل بين العينين، س يمين/يسار، ص فوق، ع قدام."""
import sys, numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
D, OUT = sys.argv[1] + '/', sys.argv[2]; K = .1125; S = 1024
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def obj(f):
    V, T, G, F, FT, cur = [], [], [], [], [], ''
    for l in open(f):
        q = l.split()
        if not q: continue
        if q[0] == 'v': V.append([float(x) for x in q[1:4]])
        elif q[0] == 'vt': T.append([float(x) for x in q[1:3]])
        elif q[0] == 'g': cur = q[1]
        elif q[0] == 'f':
            a = [x.split('/') for x in q[1:]]; i = [int(x[0]) - 1 for x in a]; t = [int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in a]
            if len(i) == 3: i.append(i[2]); t.append(t[2])
            F.append(i); FT.append(t); G.append(cur)
    return np.array(V), np.array(T), np.array(F), np.array(FT), np.array(G)
P, UVB, F, FT, G = obj(D + '3dobjs/base.obj')
MIX = {'macrodetails/caucasian-male-young': .62, 'macrodetails/asian-male-young': .12, 'macrodetails/african-male-young': .26, 'macrodetails/universal-male-young-averagemuscle-averageweight': 1.0,
 'nose/nose-hump-incr': .45, 'nose/nose-scale-vert-incr': .1, 'nose/nose-point-down': .1, 'nose/nose-scale-depth-decr': .12, 'eyebrows/eyebrows-trans-down': .15, 'eyebrows/eyebrows-trans-forward': .25, 'chin/chin-prominent-incr': .2, 'head/head-age-incr': .10, 'head/head-oval': .45,
 'cheek/l-cheek-bones-incr': .3, 'cheek/r-cheek-bones-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .2, 'head/head-fat-decr': .1, 'eyes/l-eye-height2-incr': .35, 'eyes/r-eye-height2-incr': .35, 'eyes/l-eye-scale-incr': .25, 'eyes/r-eye-scale-incr': .25, 'mouth/mouth-scale-horiz-incr': .15}
n0 = len(P); P = P.copy()
for k, w in MIX.items():
    for l in open(f'{D}targets/{k}.target'):
        q = l.split()
        if len(q) == 4 and q[0][0] != '#': P[int(q[0])] += w * np.array([float(x) for x in q[1:]])
eye = [P[np.unique(F[G == f'helper-{s}-eye'])] for s in 'lr']; EC = [(e.min(0) + e.max(0)) / 2 for e in eye]; ER = np.mean([np.ptp(e, 0).max() / 2 for e in eye]); O = np.array([0, (EC[0][1] + EC[1][1]) / 2, np.mean([c[2] for c in EC])]); P = (P - O) * K; EC = [(c - O) * K for c in EC]; ER *= K; print('eyes', np.round(EC, 4), 'r', round(ER, 4))
def cut(name, low=-9): b = (G == name) & (P[F][:, :, 1].min(1) > low); return F[b], FT[b]
F0, T0 = cut('body', -.205); c_ = P[F0].mean(1); k_ = ~((c_[:, 1] < -.125) & (np.abs(c_[:, 0]) > .064)); F0, T0 = F0[k_], T0[k_]
def subdivide(P, F, U, T):
    """Catmull-Clark مرة، ومعه إحداثيات الصورة"""
    def edges(F): e = np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2); s = np.sort(e, 1); u, inv, c = np.unique(s, axis=0, return_inverse=True, return_counts=True); return u, inv.reshape(-1, 4), c
    use = np.unique(F); re = np.full(len(P), -1); re[use] = np.arange(len(use)); P, F = P[use], re[F]; e, fe, c = edges(F); n, m = len(P), len(F); fp = P[F].mean(1); mid = P[e].mean(1); s = np.zeros_like(mid); np.add.at(s, fe.reshape(-1), np.repeat(fp, 4, 0)); ep = np.where(c[:, None] == 2, (P[e].sum(1) + s) / 4, mid)
    val = np.zeros(n); Q = np.zeros_like(P); Rm = np.zeros_like(P); np.add.at(val, F.reshape(-1), 1); np.add.at(Q, F.reshape(-1), np.repeat(fp, 4, 0)); ne = np.zeros(n); np.add.at(ne, e.reshape(-1), 1); np.add.at(Rm, e.reshape(-1), np.repeat(mid, 2, 0)); val_ = val[:, None]; new = (Q / val_ + 2 * Rm / ne[:, None] + (val_ - 3) * P) / val_
    rim = np.zeros(n, bool); be = e[c == 1]; rim[be] = True; B = np.zeros_like(P); cb = np.zeros(n); np.add.at(B, be.reshape(-1), P[be[:, ::-1]].reshape(-1, 3)); np.add.at(cb, be.reshape(-1), 1); new[rim] = np.where((cb[rim] == 2)[:, None], (6 * P[rim] + B[rim]) / 8, P[rim])
    V = np.concatenate([new, ep, fp]); a = np.arange(m)[:, None]; E = n + fe; C = n + len(e) + np.arange(m); NF = np.stack([np.stack([F[:, i], E[:, i], C, E[:, i - 1]], 1) for i in range(4)], 1).reshape(-1, 4)
    ut = np.unique(T); rt = np.full(len(U), -1); rt[ut] = np.arange(len(ut)); U, T = U[ut], rt[T]; te, tf, _ = edges(T); NU = np.concatenate([U, U[te].mean(1), U[T].mean(1)]); TE = len(U) + tf; TC = len(U) + len(te) + np.arange(m); NT = np.stack([np.stack([T[:, i], TE[:, i], TC, TE[:, i - 1]], 1) for i in range(4)], 1).reshape(-1, 4); return V, NF, NU, NT
V, Q, U, QT = subdivide(P, F0, UVB, T0)
tri = lambda q: np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
I, IT = tri(Q), tri(QT); keep = (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2]); I, IT = I[keep], IT[keep]
def normals(V, I): n = np.zeros_like(V); f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); [np.add.at(n, I[:, k], f) for k in range(3)]; return unit(n)
N = normals(V, I); e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(V),) * 2).tocsr(); A.data[:] = 1; A = coo_matrix(A); deg = np.asarray(A.sum(1)).ravel(); W = coo_matrix((A.data / deg[A.row], (A.row, A.col)), A.shape).tocsr()
cav = ((W @ V - V) * N).sum(1); [cav := .5 * cav + .5 * (W @ cav) for _ in range(2)]; cav /= np.percentile(np.abs(cav), 95)           # + = مكان داخل
# ---- معالم الوجه بوحدة النحت (dm × K)
u = K; ax = lambda p: np.abs(p[:, 0]) / u; yy = lambda p: p[:, 1] / u; zz = lambda p: p[:, 2] / u
front = V[(np.abs(V[:, 0]) < .004) & (V[:, 2] > .0)]; o = np.argsort(front[:, 1]); prof = front[o]; print('profile', [(round(a / u, 2), round(b / u, 2)) for _, a, b in prof[::3]][:40])
def beard(p, r):                                      # 0..1
    x, y, z = ax(p), yy(p), zz(p); line = np.interp(x, [0, .28, .42, .55, .64, .74, .9], [-.62, -.62, -.60, -.50, -.34, .02, .05]) + .02 * r; low = np.interp(x, [0, .4, .7], [-1.20, -1.10, -.86]); b = step(line + .03, line - .05, y) * step(low - .06, low + .06, y + .02 * r)
    e_ = -.475 - .55 * np.maximum(x - .08, 0) ** 1.25; m = step(.40, .34, x) * step(-.80, -.76, y) * step(e_ + .02, e_ - .03, y + .012 * r); lips = lip(p, .03); b = np.maximum(b, m) * (1 - lips); bald = np.exp(-((x - .16) / .06) ** 2 - ((y + .86) / .035) ** 2) * .55; return np.clip(b * (1 - bald), 0, 1) * step(-.62, -.40, z)
def lip(p, soft=.012):
    x, y = ax(p), yy(p); q = np.clip(x / .265, 0, 1); top = MY + .086 * (1 - q ** 1.7) - .016 * np.exp(-(x / .035) ** 2) + .010 * np.exp(-((x - .055) / .03) ** 2); bot = MY - .120 * (1 - q ** 2.1); return step(top + soft, top - soft, y) * step(bot - soft, bot + soft, y) * step(.275, .250, x) * (zz(p) > .15)
def brow(p, r):
    x, y = ax(p), yy(p); mid = BY + np.interp(x, [.08, .2, .36, .50, .60], [-.035, .005, .035, .010, -.055]); th = np.interp(x, [.06, .12, .3, .5, .60], [.012, .032, .034, .023, .008]); return step(1.25, .65, np.abs(y - mid) / th + .25 * r) * step(.05, .10, x + .02 * r) * step(.62, .55, x) * (zz(p) > .1)
# الفم: أعمق نقطة بين الشفتين
MY, BY = -.717, .195
rng = np.random.default_rng(4); h = nd.gaussian_filter
b_, w_ = beard(V, np.zeros(len(V))), brow(V, np.zeros(len(V))); jig = rng.normal(size=len(V)); jig = W @ jig; V = V + N * ((b_ * (.0012 + .0006 * jig) + w_ * .0011)[:, None]); N = normals(V, I)
# ---- صورة الوجه: نفصل خريطة المجسم ونرسم عليها
lo, hi = U[np.unique(IT)].min(0), U[np.unique(IT)].max(0); print('uv', lo.round(3), hi.round(3)); U = (U - lo) / (hi - lo).max(); U[:, 1] = 1 - U[:, 1]; U = U * .985 + .0075
def bake(I, IT, U, A, pad=6):
    out = np.zeros((S, S, A.shape[1])); on = np.zeros((S, S), bool)
    for t, k in zip(I, IT):
        q = U[k] * S; x0, y0 = np.maximum(np.floor(q.min(0) - 1).astype(int), 0); x1, y1 = np.minimum(np.ceil(q.max(0) + 1).astype(int), S - 1); d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
        if abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); b = ((gx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (gy - q[0, 1])) / d; c = ((q[1, 0] - q[0, 0]) * (gy - q[0, 1]) - (gx - q[0, 0]) * (q[1, 1] - q[0, 1])) / d; a = 1 - b - c; m = (a > -.02) & (b > -.02) & (c > -.02)
        if m.any(): out[y0:y1 + 1, x0:x1 + 1][m] = (a[..., None] * A[t[0]] + b[..., None] * A[t[1]] + c[..., None] * A[t[2]])[m]; on[y0:y1 + 1, x0:x1 + 1] |= m
    i = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); return out[i[0], i[1]], on
M, on = bake(I, IT, U, np.concatenate([V, N, cav[:, None]], 1)); p = M[..., :3].reshape(-1, 3); nn = unit(M[..., 3:6]).reshape(-1, 3); cv = np.clip(M[..., 6].reshape(-1), -1.6, 1.6)
def noise3(p, f, seed, st=(1, 1, 1)):                  # ضجيج في الفراغ: ما يبان فيه خط الوصلة
    r = np.random.default_rng(seed); L = r.normal(size=(64, 64, 64)).astype(np.float32); return nd.map_coordinates(L, (p * np.array(st) * f).T, order=1, mode='grid-wrap')
R = noise3(p, 260, 1); strand = noise3(p, 900, 2, (1, .16, 1)) * .7 + noise3(p, 1500, 3, (1, .2, 1)) * .5; fine = noise3(p, 1400, 5); mid = noise3(p, 120, 6) + .6 * noise3(p, 300, 7); x, y, z = ax(p), yy(p), zz(p)
skin = np.array([178., 129, 97]) * (1 + .030 * mid + .035 * fine)[:, None]; blob = lambda a, b, sx, sy: np.exp(-((x - a) / sx) ** 2 - ((y - b) / sy) ** 2) * (z > 0)
red = .9 * blob(0, -.38, .13, .10) + .55 * blob(.42, -.30, .20, .16) + .5 * (x > .74) * (np.abs(y + .15) < .4) + .3 * blob(0, -.95, .2, .1); skin = skin * (1 + np.stack([.05 * red, -.07 * red, -.09 * red], 1)); dark = .20 * blob(.31, -.10, .17, .055) + .16 * blob(.13, .02, .06, .12) + .10 * blob(.30, .10, .2, .05); skin = skin * (1 - dark * [.8, 1, .95] if False else 1 - dark[:, None] * np.array([.8, 1.0, .95])); skin = skin * (1 + .06 * blob(0, .55, .4, .22))[:, None]
skin = skin * (1 - .17 * np.clip(cv, 0, 1.6) + .07 * np.clip(-cv, 0, 1.6))[:, None]
L_ = lip(p); lipc = np.array([158., 92, 82]) * (1 + .05 * noise3(p, 700, 8, (1, .15, 1)) - .18 * np.clip(cv, 0, 1.5) - .20 * (y > MY))[:, None]; col = skin * (1 - .82 * L_[:, None]) + lipc * .82 * L_[:, None]
bb = beard(p, R); st = np.clip(.86 + .38 * strand, .35, 1.25); hairc = np.array([30., 23, 19]) * (1 + .35 * np.clip(strand, -1, 1.6))[:, None]; k = np.clip(bb * 1.12 * st, 0, .97)[:, None]; col = col * (1 - k) + hairc * k
wb = np.clip(brow(p, R) * np.clip(.95 + .5 * strand, .3, 1.3), 0, .97)[:, None]; col = col * (1 - wb) + hairc * .85 * wb
line = np.interp(z, [-1.2, -.5, -.2, .05, .4, .9], [-.52, -.42, .10, .30, .62, .74]) + .03 * R; hair = (step(line, line + .06, y) * step(.05, -.02, np.where((x > .745) & (z > -1.15) & (z < -.45) & (y < .16), 1, 0)))[:, None]; col = col * (1 - hair) + hairc * hair
lash = np.zeros(len(p))
for c in EC: r_ = np.hypot(p[:, 0] - c[0], (p[:, 1] - c[1])); d_ = np.linalg.norm(p - c, axis=1); lash = np.maximum(lash, step(ER * 1.16, ER * 1.02, d_) * (p[:, 2] > c[2]) * step(-.15, .15, (p[:, 1] - c[1]) / ER + .3))
col = col * (1 - .72 * lash)[:, None]; inside = step(-.02, -.06, nn[:, 2] + (z > .3) * 1.0 - 1) * 0
col = np.clip(col, 0, 255).reshape(S, S, 3); rough = 150 - 32 * blob(0, .1, .16, .5) - 26 * blob(0, -.35, .1, .12) - 46 * L_ + 70 * np.maximum(bb, hair[:, 0]); rough = np.clip(rough, 60, 235).reshape(S, S)
# نتوءات صغيرة: مسام وشعر
H = (fine * .35 * (1 - bb) + strand * 1.5 * np.maximum(bb, np.maximum(wb[:, 0], hair[:, 0])) + noise3(p, 700, 8, (1, .15, 1)) * .8 * L_).reshape(S, S); H = h(H, .7); gy, gx = np.gradient(H); nx = np.clip(128 - gx * 34, 60, 196); ny = np.clip(128 - gy * 34, 60, 196)
# ---- العيون: كرات، وصورتها في أكبر مربع فاضي
free = nd.distance_transform_cdt(~nd.binary_dilation(on, iterations=4), 'chessboard'); free[[0, -1]] = 0; free[:, [0, -1]] = 0; pad = np.pad(~nd.binary_dilation(on, iterations=4), 1); free = nd.distance_transform_cdt(pad, 'chessboard')[1:-1, 1:-1]; cy_, cx_ = np.unravel_index(free.argmax(), free.shape); r_ = min(int(free.max()) - 2, 90); print('eye patch', cx_, cy_, r_)
gy, gx = np.mgrid[-r_:r_ + 1, -r_:r_ + 1] / r_; q = np.hypot(gx, gy); th = np.arctan2(gy, gx); ir = .43; ray = nd.gaussian_filter1d(rng.normal(size=720), 1.2, mode='wrap')[((th + np.pi) / 2 / np.pi * 719).astype(int)]; white = np.array([214., 205, 194]) * (1 - .20 * step(.62, 1, q))[..., None] * [1, .96, .94] ** np.array(1); iris = np.array([74., 43, 24]) * (.80 + .22 * ray + .75 * step(.24, .42, q) * step(.50, .40, q))[..., None]; c = np.where((q < ir)[..., None], iris, white); c = c * (1 - .72 * np.exp(-((q - ir) / .035) ** 2))[..., None]; c = np.where((q < .20)[..., None], 9., c); c = c * (1 - .45 * step(-.25, -.75, gy))[..., None]
spot = np.exp(-(((gx + .15) / .06) ** 2 + ((gy + .20) / .07) ** 2)) + .35 * np.exp(-(((gx - .2) / .05) ** 2 + ((gy - .22) / .05) ** 2)); c = c + (245 - c) * np.clip(spot * 1.1, 0, 1)[..., None]
sl = np.s_[cy_ - r_:cy_ + r_ + 1, cx_ - r_:cx_ + r_ + 1]; col[sl] = np.clip(c, 0, 255); rough[sl] = 40; nx[sl] = 128; ny[sl] = 128
def ball(c):
    a, b = np.meshgrid(np.linspace(0, np.pi * .55, 10), np.linspace(0, 2 * np.pi, 25)); d = np.stack([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)], -1).reshape(-1, 3); turn = np.array([0, -.02, 1]); bump = 1 + .035 * step(.55, .25, a.reshape(-1)); V = c + d * ER * .985 * bump[:, None]; rr = np.minimum(a.reshape(-1) / (np.pi / 2 * .86), 1) * .97; U = np.stack([(cx_ + .5 + rr * np.cos(b.reshape(-1)) * r_) / S, (cy_ + .5 - rr * np.sin(b.reshape(-1)) * r_) / S], 1); k = np.arange(250).reshape(25, 10); q = np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4); I = tri(q); f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); I = np.where(((f * (V[I[:, 0]] - c)).sum(1) < 0)[:, None], I[:, ::-1], I); return V, d, U, I
# نقطة لكل زوج (مكان، صورة)
key = np.stack([I.reshape(-1), IT.reshape(-1)], 1); uq, inv = np.unique(key, axis=0, return_inverse=True); parts = [(V[uq[:, 0]], N[uq[:, 0]], U[uq[:, 1]], inv.reshape(-1, 3))] + [ball(c) for c in EC]
bx, by = np.unravel_index((np.where(on, col.sum(-1), 9e9)).argmin(), on.shape)[::-1]
for s in '':
    for k_ in '12':
        f, _ = cut(f'helper-{s}-eyelashes-{k_}'); i = tri(f); w = np.unique(i); re = np.full(len(P), -1); re[w] = np.arange(len(w)); i = re[i]; v = P[w]; parts.append((v, np.tile([0, .2, 1.], (len(v), 1)), np.tile([(bx + .5) / S, (by + .5) / S], (len(v), 1)), np.concatenate([i, i[:, ::-1]])))
Vs, Ns, Us, Is, o = [], [], [], [], 0
for v, n, t, i in parts: Vs.append(v); Ns.append(n); Us.append(t); Is.append(i + o); o += len(v)
np.savez_compressed(OUT, V=np.concatenate(Vs), N=np.concatenate(Ns), UV=np.concatenate(Us), I=np.concatenate(Is), col=np.round(col).astype(np.uint8), rough=np.round(rough).astype(np.uint8), nx=np.round(nx).astype(np.uint8), ny=np.round(ny).astype(np.uint8), eye=np.array(EC), skin=len(parts[0][0])); print('triangles', sum(len(i) for i in Is))
