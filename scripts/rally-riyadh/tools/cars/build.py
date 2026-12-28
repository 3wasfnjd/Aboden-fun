"""أي سيارة GLB إلى سيارة في اللعبة: python3 build.py <id> <file.glb> <work> <assets/id> [step]. الأوصاف في cars.py."""
import ctypes, gzip, io, json, os, struct, subprocess, sys, time
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); ID, GLB, W, OUT = sys.argv[1:5]; STEP = sys.argv[5] if len(sys.argv) > 5 else 'geo,light,pictures,paint'; sys.path.insert(0, HERE); from cars import CARS; CAR = CARS[ID]; os.makedirs(W, exist_ok=True); os.makedirs(OUT, exist_ok=True); T0 = time.time()
log = lambda *a: print(f'{time.time() - T0:6.0f} s', *a, flush=True)
C = ctypes.CDLL(os.path.join(W, 'trace.so')); ptr = lambda a: a.ctypes.data_as(ctypes.c_void_p); f4 = lambda a: np.ascontiguousarray(a, np.float32); i4 = lambda a: np.ascontiguousarray(a, np.int32); unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-20)
MID, AXLE, HALF, R, WIDE, SCALE = [CAR[k] for k in ('mid', 'axle', 'half', 'r', 'wide', 'scale')]; HUB = dict(fl=(-HALF, AXLE, R), fr=(HALF, AXLE, R), rl=(-HALF, -AXLE, R), rr=(HALF, -AXLE, R))
PAINT = CAR.get('paint', (.60, .585, .54)); MAT = CAR['mat']; OTHER = ((.05, .05, .05), .6, 0, 0, 1); LIN = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)


def load():
    d = open(GLB, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride') or k * int(t[1]); q = np.frombuffer(b, np.uint8, (a['count'] - 1) * s + k * int(t[1]), o)
        return np.lib.stride_tricks.as_strided(q, (a['count'], k * int(t[1])), (s, 1)).copy().view(t).reshape(a['count'], k)
    if j.get('images') and CAR.get('texture'): im = j['images'][0]; v = j['bufferViews'][im['bufferView']]; Image.open(io.BytesIO(b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB').save(f'{W}/tex.png')
    par = {c: i for i, x in enumerate(j['nodes']) for c in x.get('children', [])}
    def local(x):
        if 'matrix' in x: return np.array(x['matrix'], float).reshape(4, 4).T
        M = np.eye(4); X, Y, Z, q = x.get('rotation', [0, 0, 0, 1]); M[:3, :3] = np.array([[1 - 2 * (Y * Y + Z * Z), 2 * (X * Y - Z * q), 2 * (X * Z + Y * q)], [2 * (X * Y + Z * q), 1 - 2 * (X * X + Z * Z), 2 * (Y * Z - X * q)], [2 * (X * Z - Y * q), 2 * (Y * Z + X * q), 1 - 2 * (X * X + Y * Y)]]) * np.array(x.get('scale', [1, 1, 1])); M[:3, 3] = x.get('translation', [0, 0, 0]); return M
    L = []
    for i, x in enumerate(j['nodes']):
        if 'mesh' not in x: continue
        M, k = np.eye(4), i
        while True:
            M = local(j['nodes'][k]) @ M
            if k not in par: break
            k = par[k]
        for p in j['meshes'][x['mesh']]['primitives']: L.append((x.get('name', ''), j['materials'][p['material']].get('name') if 'material' in p else '', acc(p['attributes']['POSITION']) @ M[:3, :3].T + M[:3, 3], acc(p['attributes']['NORMAL']) @ np.linalg.inv(M[:3, :3]) if 'NORMAL' in p['attributes'] else None, acc(p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else None, acc(p['indices'])[:, 0].reshape(-1, 3).astype(np.int64)))
    if CAR.get('turn'): R_ = np.array(CAR['turn'], float); L = [(q[0], q[1], q[2] @ R_.T, None if q[3] is None else q[3] @ R_.T, q[4], q[5]) for q in L]
    raw_all = np.concatenate([q[2] for q in L]) * SCALE
    if CAR.get('split_by'): L = CAR['split_by'](L, W)               # موديل بمادة وحدة: نقسمه من صورته ومكانه
    if CAR.get('named'): L = [(q[0], CAR['named'](q[0], q[1], q[2]), *q[2:]) for q in L]
    A = np.concatenate([q[2] for q in L]); lo, hi = A.min(0), A.max(0); mid = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]); V, N, G, U = [], [], [], []; turn = lambda a: np.stack([-a[:, 0], a[:, 2], a[:, 1]], 1).astype(np.float64)
    for name, mat, q, nn, uv, t in L:
        if any(name.startswith(k) for k in CAR.get('skip', ())) or mat in CAR.get('drop', ()): continue
        q = turn((q - mid) * SCALE); q[:, 1] -= MID; hub = lambda a, s: (np.hypot(a[..., 1] - s * AXLE, a[..., 2] - R) < R * CAR.get('cut', 1.05)) & (np.abs(np.abs(a[..., 0]) - HALF) < WIDE); T = q[t]
        if nn is None: f = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); TN = np.repeat(f[:, None], 3, 1)
        else: TN = unit(turn(nn))[t]
        fixed = mat in CAR.get('still', ()); front = hub(T, 1).all(1) & (not fixed); rear = hub(T, -1).all(1) & (not fixed)
        if not CAR.get('loose') and not (hub(q, 1) | hub(q, -1)).all(): front[:] = False; rear[:] &= mat in CAR.get('rearOff', ())
        kind = 'glass' if mat in CAR['glass'] or any(name.startswith(k) for k in CAR.get('panes', ())) else 'opaque'; light = CAR.get('lamps', {}).get(mat, ''); 
        for k, l in CAR.get('lampNodes', {}).items():
            if name.startswith(k): light = l
        if light: kind = 'lamp'
        g = np.where(front, np.where(T[:, :, 0].mean(1) < 0, 'wheel_fl', 'wheel_fr'), 'body').astype(object); keep = ~rear if not CAR.get('keepRear') else np.ones(len(T), bool); T, TN, g, t = T[keep], TN[keep], g[keep], t[keep]
        tri = np.array([f'{x}|{kind}|{light}|{mat}' for x in ('body', 'wheel_fl', 'wheel_fr')], dtype=object)[np.select([g == 'wheel_fl', g == 'wheel_fr'], [1, 2], 0)]
        if light == 'tail': x = np.abs(T[:, :, 0].mean(1)); tri = np.array([f'body|lamp|{"rear" if a > CAR.get("split", .62) else "brake"}|{mat}' for a in x], dtype=object)
        V.append(T); N.append(TN); G.append(tri); U.append(uv[t] if uv is not None else np.zeros((len(t), 3, 2)))
    V, N, G, U = [np.concatenate(q) for q in (V, N, G, U)]; own = np.array([str(g).startswith('wheel_') for g in G])
    for k in ('fl', 'fr'): q = np.array([str(g).startswith('wheel_' + k) for g in G]); np.savez(f'{W}/wheel_{k}.npz', V=V[q] - np.array(HUB[k]), N=N[q], G=G[q].astype(str), r=R)
    if CAR.get('wheels'):                                 # كفرات أدق من موديل ثاني، بنفس قطر وعرض كفرات هذه السيارة
        # بقايا الكفر القديم اللي ما دخلت في مقاس المحور
        for y in (AXLE, -AXLE): d = np.hypot(V[..., 1] - y, V[..., 2] - R); own |= (d < R * 1.14).all(1) & (d.max(1) > .13) & (np.abs(V[..., 0]) > HALF - .36).all(1) & (np.abs(V[..., 0]) < HALF + .3).all(1)
        V, N, G, U = [[q[~own]] for q in (V, N, G, U)]
        for k in ('fl', 'fr'): z = np.load(f"{W}/../{CAR['wheels'][0]}/wheel_{k}.npz"); m = R / float(z['r']); V.append(z['V'] * [m * CAR['wheels'][1], m, m] + np.array(HUB[k])); N.append(unit(z['N'] / [CAR['wheels'][1], 1, 1])); G.append(z['G'].astype(object)); U.append(np.zeros((len(z['V']), 3, 2)))
        V, N, G, U = [np.concatenate(q) for q in (V, N, G, U)]
    if CAR.get('tread'):                                  # جلد الكفر وحده من موديل أدق، والجنط يبقى جنط السيارة
        old, r0, r1, wide = CAR['tread']; q = np.array([str(g).startswith('wheel_') and str(g).split('|')[3] in old for g in G]); V, N, G, U = [[a[~q]] for a in (V, N, G, U)]
        for k in ('fl', 'fr'):
            z = np.load(f'{W}/../hilux09/wheel_{k}.npz'); t = np.array([g.endswith('|tyre') for g in z['G']]); v, n = z['V'][t].astype(np.float64), z['N'][t].astype(np.float64); d = np.hypot(v[..., 1], v[..., 2]); m = (r1 - r0) / (.364 - .215); to = (r0 + (d - .215) * m) / np.maximum(d, 1e-6); e = v[..., 1:] / np.maximum(d, 1e-6)[..., None]; along = (n[..., 1:] * e).sum(-1, keepdims=True); n[..., 1:] += e * along * (1 / m - 1); n[..., 0] /= wide; v[..., 1:] *= to[..., None]; v[..., 0] *= wide
            V.append(v + np.array(HUB[k])); N.append(unit(n)); G.append(np.array([str(g) for g in z['G'][t]], dtype=object)); U.append(np.zeros((len(v), 3, 2)))
        V, N, G, U = [np.concatenate(q) for q in (V, N, G, U)]
    if CAR.get('cabin'):                                  # موديل بدون داخلية: مقصورة من سيارة ثانية من نفس العائلة، وكنبة ورا وأرضية
        V, N, G, U = [V], [N], [G], [U]; dy, dz, back = CAR['cabin']; z = np.load(f'{W}/cabin.npz')
        for k, d in ((np.ones(len(z['V']), bool), 0), (z['seat'], back)): V.append(z['V'][k] + [0, dy + d, dz]); N.append(z['N'][k]); G.append(np.array([f'body|opaque||{m}' for m in z['m'][k]], dtype=object)); U.append(np.zeros((k.sum(), 3, 2)))
        V, N, G, U = [np.concatenate(q) for q in (V, N, G, U)]
    if CAR.get('slabs'):                                  # سطوح بسيطة: أرضية وبطانة
        V, N, G, U = [V], [N], [G], [U]
        def slab(a, b, c, d, n, mat='liner'): q = np.array([[a, b, c], [a, c, d]], float); V.append(q); N.append(np.tile(np.array(n, float), (2, 3, 1))); G.append(np.array([f'body|opaque||{mat}'] * 2, dtype=object)); U.append(np.zeros((2, 3, 2)))
        for q in CAR['slabs']: slab(*q)
        V, N, G, U = [np.concatenate(q) for q in (V, N, G, U)]
    return V, N, G, U


def groups_simplify(V, A, I, gid, names, tol, share, tag, weights, flags=()):
    J = []; os.makedirs(f'{W}/s', exist_ok=True)
    for k, n in enumerate(names):
        t = I[gid == k]
        if not len(t): continue
        u, inv = np.unique(t, return_inverse=True); f4(V[u]).tofile(f'{W}/s/{tag}{k}.v'); f4(A[u]).tofile(f'{W}/s/{tag}{k}.a'); inv.reshape(-1).astype(np.uint32).tofile(f'{W}/s/{tag}{k}.i'); u.astype(np.uint32).tofile(f'{W}/s/{tag}{k}.u'); J.append(dict(k=k, v=f'{tag}{k}.v', a=f'{tag}{k}.a', i=f'{tag}{k}.i', na=A.shape[1], weights=weights, target=share(n), error=tol(n), flags=list(flags), out=f'{tag}{k}.o'))
    json.dump(J, open(f'{W}/s/{tag}.json', 'w')); print(subprocess.run(['node', f'{HERE}/simplify.mjs', f'{W}/s/{tag}.json'], check=True, capture_output=True, text=True).stdout.strip()); T, K = [], []
    for g in J: u = np.fromfile(f'{W}/s/{tag}{g["k"]}.u', np.uint32); o = np.fromfile(f'{W}/s/{g["out"]}', np.uint32).reshape(-1, 3); T.append(u[o]); K.append(np.full(len(o), g['k']))
    return np.concatenate(T).astype(np.int64), np.concatenate(K)


def wheels_out(V, I, gid, names, only=None):
    """Triangles with all four wheels standing: positions, index into the source triangles."""
    nw = np.array([n.split('|')[0] for n in names])[gid]; P = V[I]; parts, src = [P[nw == 'body']], [np.nonzero(nw == 'body')[0]]
    for c, s in (('fl', 'fl'), ('fr', 'fr'), ('rl', 'fl'), ('rr', 'fr')): k = np.nonzero(nw == 'wheel_' + s)[0]; parts.append(P[k] + (np.array(HUB[c]) - HUB[s])); src.append(k)
    return np.concatenate(parts), np.concatenate(src)


def soup(k, P): v = f4(P.reshape(-1, 3)); i = i4(np.arange(len(v)).reshape(-1, 3)); C.build(k, ptr(v), ptr(i), len(i))


def far_mesh(V, NV, uv, I, gid, names):          # الشكل البعيد والظل: خطأ أصغر من إزاحة الظل حتى لا يتبقع الدهان
    inside = lambda n: MAT.get(n.split('|')[3], OTHER)[4]; return groups_simplify(V, np.concatenate([NV * .05, uv * .5], 1), I, gid, names, lambda n: .03 if inside(n) else .010 if 'wheel' in n else .006, lambda n: .08, 'b', [1, 1, 1, .3, .3], ['Prune'])


def relod():
    z = dict(np.load(f'{W}/mesh.npz')); names = [str(n) for n in z['names']]; z['J'], z['gj'] = far_mesh(z['V'], z['N'], z['uv'], z['I'], z['gid'], names); np.savez(f'{W}/mesh.npz', **z); log('far mesh', len(z['J']))


def geometry():
    P, N, G, U0 = load(); names = sorted(set(G)); gid = np.array([names.index(g) for g in G]) if len(names) < 500 else None; fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ok = np.linalg.norm(fn, axis=1) > 1e-10; P, N, gid, fn, U0 = P[ok], N[ok], gid[ok], unit(fn[ok]), U0[ok]; print({n: int((gid == k).sum()) for k, n in enumerate(names)}); log(len(P), 'triangles', len(names), 'groups')
    glass = np.array(['|glass|' in n for n in names])[gid]; V0 = P.reshape(-1, 3); I0 = np.arange(len(V0)).reshape(-1, 3); solid, src = wheels_out(V0, I0[~glass], gid[~glass], names); soup(0, solid); c = f4(P.mean(1)); n = f4(fn); a, b = np.zeros(len(P), np.float32), np.zeros(len(P), np.float32); m = f4(-fn); C.exposure(len(P), ptr(c), ptr(n), 64, ptr(a)); C.exposure(len(P), ptr(c), ptr(m), 64, ptr(b))
    # وسط المثلث وحده يخدع: مثلث كبير نصفه مغطى كان ينحذف ويترك فراغ. نفحص ست نقاط ثانية منه ونأخذ أكشفها
    area = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2; again = np.nonzero(~glass & (((np.maximum(a, b) <= .02) & (area > 4e-6)) | (area > 2e-4)))[0]
    for w in ((.8, .1, .1), (.1, .8, .1), (.1, .1, .8), (.45, .45, .1), (.45, .1, .45), (.1, .45, .45)):
        q = f4((P[again] * np.array(w)[None, :, None]).sum(1)); x, y = np.zeros(len(again), np.float32), np.zeros(len(again), np.float32); g1, g2 = f4(fn[again]), f4(-fn[again]); C.exposure(len(again), ptr(q), ptr(g1), 40, ptr(x)); C.exposure(len(again), ptr(q), ptr(g2), 40, ptr(y)); a[again] = np.maximum(a[again], x); b[again] = np.maximum(b[again], y)
    # sheets that hang on each other face the same way: the vote of the neighbours of a mesh is not needed, the open side wins
    front, back = a > .006, b > .006; both = front & back & ~glass & (np.minimum(a, b) > .06); flip = (b > a) & ~glass; seen = glass | front | back
    if CAR.get('shell'):                                  # هيكل حول الزجاج وداخل الرفارف: ينشاف من الوجهين
        c_ = P.mean(1); q_ = np.zeros(len(P), bool); mt = np.array([n.split('|')[3] for n in names])[gid]
        for m_, lo_, hi_ in CAR['shell']: q_ |= np.isin(mt, m_) & (c_ > lo_).all(1) & (c_ < hi_).all(1)
        seen |= q_; both |= q_
    if CAR.get('slabs'): l_ = np.array(['|liner' in n for n in names])[gid]; seen |= l_; flip &= ~l_; both &= ~l_   # الأرضية المضافة تبقى كاملة: كانت تنحذف أجزاؤها اللي ما تبان من نقاط الفحص
    log('never seen', int((~seen).sum()), 'turned', int((flip & seen).sum()), 'two sides', int((both & seen).sum()))
    def side(k, turned): q, w, f, u = P[k].copy(), N[k].copy(), fn[k].copy(), U0[k].copy(); s = np.where(turned[k], -1.0, 1.0)[:, None]; r = turned[k]; q[r] = q[r][:, ::-1]; w[r] = w[r][:, ::-1]; u[r] = u[r][:, ::-1]; f = f * s; d = np.sign((w * f[:, None]).sum(-1, keepdims=True)); w = w * np.where(d == 0, 1, d); return q, w, gid[k], u
    A = side(seen, flip); B = side(seen & both, ~flip); B = (B[0] - unit(np.cross(B[0][:, 1] - B[0][:, 0], B[0][:, 2] - B[0][:, 0]))[:, None] * (-np.where(q_[seen & both], .004, .0004)[:, None, None] if CAR.get('shell') else -.0004), B[1], B[2], B[3]); P, N, gid, U0 = [np.concatenate(x) for x in zip(A, B)]
    key = np.concatenate([np.round(P.reshape(-1, 3) * 2e4), np.round(unit(N.reshape(-1, 3)) * 40), np.repeat(gid, 3)[:, None], np.round(U0.reshape(-1, 2) * (2048 if CAR.get('texture') else 0))], 1).astype(np.int32); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); V, NV = P.reshape(-1, 3)[first], unit(N.reshape(-1, 3))[first]; UV0 = U0.reshape(-1, 2)[first]; I = inv.reshape(-1, 3); I_ok = (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2]); I, gid = I[I_ok], gid[I_ok]; log('welded', len(V), 'vertices', len(I), 'triangles')
    vgid = np.zeros(len(V), int); vgid[I.reshape(-1)] = np.repeat(gid, 3)
    inside = lambda n: MAT.get(n.split('|')[3], OTHER)[4]; tol = lambda n: .004 if inside(n) else .0007 if 'wheel' in n else .0006 if '|body' in n else .001; I, gid = groups_simplify(V, np.concatenate([NV * np.where(np.isin(vgid, [k for k, n in enumerate(names) if n.split('|')[3] in CAR.get('body', ()) + CAR.get('fine', ())]), .085, .02)[:, None], UV0 * (.35 if CAR.get('texture') else 0)], 1), I, gid, names, lambda n: tol(n) * (1 if n.split('|')[3] in CAR.get('body', ()) + CAR.get('fine', ()) else min(CAR.get('loss', 1), CAR.get('wheelLoss', 1)) if 'wheel' in n else CAR.get('loss', 1)), lambda n: .02, 'a', [1, 1, 1, 1, 1])
    import xatlas
    size = np.ones(len(V)); vg = np.zeros(len(V), int); vg[I.reshape(-1)] = np.repeat(gid, 3); size = np.array([.35 if inside(n) else .8 if 'wheel' in n else 1.0 if 'body|opaque||body' in n else .7 for n in names])[vg]; sh = np.stack([vg * 20.0, vg * 0, vg * 0], 1); at = xatlas.Atlas(); at.add_mesh(f4(V * size[:, None]), I.astype(np.uint32), f4(NV)); co = xatlas.ChartOptions(); co.max_iterations = 2; po = xatlas.PackOptions(); po.resolution = 2048; po.padding = 5; po.max_chart_size = CAR.get('chart', 0); po.create_image = False; po.bruteForce = False; at.generate(co, po); vm, ix, uv = at.get_mesh(0)
    log('atlas', at.width, at.height, 'charts', at.chart_count, 'used', round(float(at.utilization), 3), 'pages', at.atlas_count); V, NV, UV0 = V[vm], NV[vm], UV0[vm]; I = ix.astype(np.int64); uv = uv * [at.width, at.height] / max(at.width, at.height)
    J, gj = far_mesh(V, NV, uv, I, gid, names); np.savez(f'{W}/mesh.npz', uv0=UV0, V=V, N=NV, uv=uv, I=I, gid=gid, J=J, gj=gj, names=np.array(names)); log('mesh', len(V), 'vertices', len(I), len(J), 'triangles')


def texels(z, S, grow):
    uv = f4(z['uv'][z['I']].reshape(-1, 6)); idt = np.full((S, S), -1, np.int32); bar = np.zeros((S, S, 2), np.float32); C.cover(len(uv), ptr(uv), S, ctypes.c_float(grow), ptr(idt), ptr(bar)); return idt, bar


def places(z, t, b): i = z['I'][t]; w = 1 - b[:, 0] - b[:, 1]; f = lambda q: q[i[:, 0]] * w[:, None] + q[i[:, 1]] * b[:, :1] + q[i[:, 2]] * b[:, 1:]; return f4(f(z['V'])), f4(unit(f(z['N'])))


def spread(a, ok): i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); return a[i[0], i[1]]


def light():
    z = dict(np.load(f'{W}/mesh.npz')); names = [str(n) for n in z['names']]; gid = z['gid']; S = 1024; idt, bar = texels(z, S, 1.5); on = idt >= 0; t, b = idt[on], bar[on]; P, N = places(z, t, b); part = np.array([n.split('|')[0] for n in names])[gid]; glass = np.array(['|glass|' in n for n in names])[gid]; col = np.array([MAT.get(n.split('|')[3], OTHER)[0] for n in names]); grey = (col @ [.2126, .7152, .0722])[gid] * .92; log('texels', len(t), round(float(on.mean()), 3))
    uv = z['uv'][z['I']].reshape(-1, 6); all4, src = wheels_out(z['V'], z['I'][~glass], gid[~glass], names); src = np.nonzero(~glass)[0][src]; soup(0, all4); G = np.zeros((120 * 100, 24), np.float32); C.ground(512, ptr(G)); np.save(f'{W}/ground.npy', G); where = np.nonzero(on); L = np.zeros((S, S, 24), np.float32); have = None; tp = part[t]
    for r, spp in enumerate((48, 96, 200)):
        o = np.zeros((len(t), 24), np.float32); last = L.copy() if r else None
        k = np.nonzero(tp == 'body')[0]; soup(0, all4); q, m, e, u, g = P[k], N[k], np.zeros((len(k), 24), np.float32), f4(uv[src]), f4(grey[src]); C.light(ctypes.c_int64(len(k)), ptr(q), ptr(m), spp, ptr(u), ptr(g), S, ptr(last) if r else None, ptr(G), None, ptr(e), ctypes.c_uint64(r)); o[k] = e
        only = np.nonzero((part == 'body') & ~glass)[0]; soup(0, z['V'][z['I'][only]])
        for w in ('fl', 'fr'):
            k = np.nonzero(tp == 'wheel_' + w)[0]; c = np.array(HUB[w]); mine = np.nonzero(part == 'wheel_' + w)[0]; soup(1, z['V'][z['I'][mine]] - c); q, m, e, u, g = f4(P[k] - c), N[k], np.zeros((len(k), 24), np.float32), f4(uv[only]), f4(grey[only]); h = f4([HUB[w], HUB['r' + w[1]]]); C.light(ctypes.c_int64(len(k)), ptr(q), ptr(m), spp, ptr(u), ptr(g), S, ptr(last) if r else None, ptr(G), ptr(h), ptr(e), ctypes.c_uint64(r + 9)); o[k] = e
        L[where] = o; log('light round', r, 'mean open', round(float(o.sum(1).mean()), 3))
    # less noise: mean over neighbours on the same surface
    PP, NN = np.zeros((S, S, 3), np.float32), np.zeros((S, S, 3), np.float32); PP[where] = P; NN[where] = N; PP[~on] = 99
    for step in (1, 2):
        acc, ws = L.copy(), np.ones((S, S, 1), np.float32)
        for dy in (-step, 0, step):
            for dx in (-step, 0, step):
                if dx or dy: s = lambda a: np.roll(a, (dy, dx), (0, 1)); w = np.clip(((s(NN) * NN).sum(-1) - .93) / .07, 0, 1) * np.exp(-((s(PP) - PP) ** 2).sum(-1) / (.012 * step) ** 2); acc += s(L) * w[..., None]; ws += w[..., None]
        L = np.where(on[..., None], acc / ws, 0)
    L = spread(L, on); scale = np.maximum(np.percentile(L[on], 99.8, axis=0), 1e-4); q = np.sqrt(np.clip(L / scale, 0, 1))
    for k in range(8): Image.fromarray(np.round(q[..., k * 3:k * 3 + 3] * 255).astype(np.uint8)).save(f'{OUT}/exterior_prt{k}.avif', quality=74, subsampling='4:4:4', speed=5)
    json.dump([round(float(x), 5) for x in scale], open(f'{W}/scale.json', 'w')); log('light maps', scale.round(3))


def calm():
    """نقاط سوداء أو مضيئة غلط (لوح تحت لوح، جزر صغيرة في الخريطة): كل نقطة تُقارن بجيرانها في الفراغ على نفس الميل، والشاذة تأخذ قيمتهم."""
    from scipy.spatial import cKDTree
    z = dict(np.load(f'{W}/mesh.npz')); names = [str(n) for n in z['names']]; S = 1024; idt, bar = texels(z, S, 1.5); on = idt >= 0; t, b = idt[on], bar[on]; P, N = places(z, t, b); part = np.array([n.split('|')[0] + ('|in' if MAT.get(n.split('|')[3], OTHER)[4] else '') for n in names])[z['gid']][t]; q = np.concatenate([np.asarray(Image.open(f'{OUT}/exterior_prt{k}.avif').convert('RGB')) for k in range(8)], 2).astype(np.float32) / 255; L = (q * q)[on]; sc = np.array(json.load(open(f'{W}/scale.json')), np.float32); wide = (L * sc).sum(1); out = L.copy(); n = 0
    for w in np.unique(part):
        k = np.nonzero((part == w) & ((wide > .10 * np.median(wide)) if CAR.get('shell') else True))[0]; X = np.concatenate([P[k], N[k] * .10], 1); tree = cKDTree(X); far = .075
        for a in range(0, len(k), 60000):
            m = k[a:a + 60000]; d, i = tree.query(X[a:a + 60000], k=40, distance_upper_bound=far, workers=-1); ok = i < len(k); j = k[np.where(ok, i, 0)]; v = np.where(ok, wide[j], np.nan); ref = np.nanpercentile(v, 68, axis=1); bad = (wide[m] < ref * .80) | ((wide[m] > ref * 1.45) & (not CAR.get('shell'))); good = ok & (v > ref[:, None] * .82) & ((v < ref[:, None] * 1.3) if not CAR.get('shell') else (v > wide[m][:, None] * .8)); g = good * np.exp(-(np.where(ok, d, 9) / .04) ** 2); mean = (L[j] * g[..., None]).sum(1) / (g.sum(1)[:, None] + 1e-9); full = g.sum(1) > .2; mix = np.where(bad, 1.0, .5) * full; out[m] = L[m] * (1 - mix[:, None]) + mean * mix[:, None]; n += int((bad & full).sum())
    R = np.zeros((S, S, 24), np.float32); R[on] = out; q = np.sqrt(np.clip(spread(R, on), 0, 1)); log('calm', n, 'of', len(t))
    for k in range(8): Image.fromarray(np.round(q[..., k * 3:k * 3 + 3] * 255).astype(np.uint8)).save(f'{OUT}/exterior_prt{k}.avif', quality=80, subsampling='4:4:4', speed=5)


def pictures():
    z = dict(np.load(f'{W}/mesh.npz')); names = [str(n) for n in z['names']]; S = 4096; idt, bar = texels(z, S, 3); on = idt >= 0; mats = [n.split('|') for n in names]; info = [MAT.get(m[3], OTHER) for m in mats]; col = np.array([i[0] for i in info], np.float32); prop = np.array([i[1:] for i in info], np.float32); kind = np.array([m[1] for m in mats]); lightn = np.array([m[2] for m in mats]); base, orm = np.zeros((S, S, 3), np.uint8), np.zeros((S, S, 3), np.uint8); emit = np.zeros((S, S, 3), np.uint8); srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); MUD = np.array([.36, .25, .15], np.float32); TEX = np.asarray(Image.open(f'{W}/tex.png')).astype(np.float32) / 255 if CAR.get('texture') else None; PM = np.zeros((S, S), np.uint8); painted = np.array([m[3] in CAR.get('body', ()) and m[1] == 'opaque' for m in mats])
    for y in range(0, S, 256):
        o = on[y:y + 256]; t, b = idt[y:y + 256][o], bar[y:y + 256][o]
        if not len(t): continue
        P, N = places(z, t, b); g = z['gid'][t]; n = np.zeros((len(t), 3), np.float32); C.noises(ctypes.c_int64(len(t)), ptr(P), ptr(n)); c, (rough, metal, coat, ins) = col[g].copy(), prop[g].T; wheel = np.array([m[0] != 'body' for m in mats])[g]; tyre = np.array([m[3] in CAR.get('tyres', ()) for m in mats])[g]; pm = painted[g].astype(np.float32)
        if TEX is not None:
            i = z['I'][t]; w0 = 1 - b.sum(1); at = z['uv0'][i[:, 0]] * w0[:, None] + z['uv0'][i[:, 1]] * b[:, :1] + z['uv0'][i[:, 2]] * b[:, 1:]; raw = np.stack([nd.map_coordinates(TEX[..., q], [(at[:, 1] % 1) * TEX.shape[0] - .5, (at[:, 0] % 1) * TEX.shape[1] - .5], order=1, mode='nearest') for q in range(3)], 1); kc, kr, km, kt = c, rough, metal, coat; c, rough, metal, coat, pm = CAR['texture'](LIN(raw).astype(np.float32), raw, P, N, wheel); c, rough, metal, coat = [np.asarray(q, np.float32) for q in (c, rough, metal, coat)]; flat = np.array([m[3] in CAR.get('flat', ()) for m in mats])[g]; c = np.where(flat[:, None], kc, c); rough, metal, coat, pm = [np.where(flat, u, v) for u, v in ((kr, rough), (km, metal), (kt, coat), (0, pm))]
        # mud thrown up by the wheels: thick below, behind the wheels higher, single splashes further up
        behind = np.maximum(np.exp(-((P[:, 1] - .75) / .55) ** 2), np.exp(-((P[:, 1] + 2.25) / .5) ** 2)); top = .80 + .30 * behind; h = 1 - step(top - .50, top + .12, P[:, 2]); m = step(.42, .80, h * .78 + (n[:, 0] - .5) * 1.0 + (n[:, 1] - .5) * .55); spots = step(.70 - .10 * h, .78 - .10 * h, n[:, 2]) * step(1.55, .5, P[:, 2]) * step(.40, .62, n[:, 0]) * .8; film = .16 * step(1.7, .4, P[:, 2]) * (.5 + n[:, 0]); d = np.maximum(np.maximum(m * .88, spots), film)
        d = np.where(wheel, np.where(tyre, .30 + .5 * step(.40, .62, n[:, 0]), .20 + .45 * step(.44, .66, n[:, 0] * .5 + n[:, 1] * .5)), d); d = np.where(ins > 0, .05, d); k = kind[g]; gl = k == 'glass'; d = np.where(gl, np.clip(.025 + .5 * d * step(1.45, 1.0, P[:, 2]), 0, .6), d); d = np.where(k == 'lamp', d * .3, d); d = (d * np.where(wheel, .45, .16))[:, None]
        mud = MUD * (.75 + .5 * n[:, 1:2]); c = np.where(gl[:, None], mud, c * (1 - d) + mud * d); w = (1 - n[:, 1:2]) * d; r = np.where(gl, d[:, 0], coat * np.clip(1 - 1.15 * d[:, 0], 0, 1)); q = rough * (1 - d[:, 0]) + (.62 + .3 * n[:, 1]) * d[:, 0]; base[y:y + 256][o] = np.round(np.clip(srgb(c), 0, 1) * 255); orm[y:y + 256][o] = np.round(np.clip(np.stack([r, q, metal * (1 - d[:, 0])], 1), 0, 1) * 255)
        red = np.isin(lightn[g], ['rear', 'brake']); emit[y:y + 256][o] = np.where(red[:, None], np.array([255, 26, 18]), 0); PM[y:y + 256][o] = np.round(np.clip(pm * (1 - .9 * d[:, 0]), 0, 1) * 255)
    for n, a, s in (('base', base, S), ('orm', orm, S), ('emit', emit, 1024)): a = spread(a, on) if n != 'emit' else a; Image.fromarray(a).resize((s, s), Image.BOX).save(f'{OUT}/exterior_{n}.avif', quality=70, subsampling='4:4:4', speed=5)
    Image.fromarray(np.full((64, 64, 3), (128, 128, 255), np.uint8)).save(f'{OUT}/exterior_nrm.avif', quality=95, subsampling='4:4:4'); Image.fromarray(np.repeat(spread(PM, on)[..., None], 3, 2)).resize((2048, 2048), Image.BOX).save(f'{OUT}/exterior_fill.avif', quality=72, speed=5); log('pictures')


def oct_(v): v = v / np.abs(v).sum(1, keepdims=True); s = np.where(v[:, :2] >= 0, 1.0, -1.0); return np.where(v[:, 2:3] < 0, (1 - np.abs(v[:, 1::-1])) * s, v[:, :2])


def pack():
    z = dict(np.load(f'{W}/mesh.npz')); V, N, uv = z['V'], z['N'], z['uv']; names = [str(n) for n in z['names']]; I = np.vstack([z['I'], z['J']]); n = len(V)
    e1, e2 = V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]; a, b = uv[I[:, 1]] - uv[I[:, 0]], uv[I[:, 2]] - uv[I[:, 0]]; sg = np.sign(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0])[:, None]; tu, tv = unit((e1 * b[:, 1:2] - e2 * a[:, 1:2]) * sg), unit((e2 * a[:, 0:1] - e1 * b[:, 0:1]) * sg); A, Bv = np.zeros((n, 3)), np.zeros((n, 3))
    for k in range(3): np.add.at(A, I[:, k], tu); np.add.at(Bv, I[:, k], tv)
    A -= N * (A * N).sum(1, keepdims=True); l = np.linalg.norm(A, axis=1, keepdims=True); alt = np.cross(N, np.where(np.abs(N[:, 2:3]) < .9, (0, 0, 1), (1, 0, 0))); A = unit(np.where(l > 1e-9, A, alt)); hand = np.where((np.cross(N, A) * Bv).sum(1) >= 0, 127, -127)
    pos = np.zeros((n, 4), np.uint16); nodes, T, at = [], [], 0; vp = np.full(n, '', 'U9'); part = [q.split('|')[0] for q in names]; vp[z['I'].reshape(-1)] = np.repeat(np.array(part)[z['gid']], 3); r = lambda x: [round(float(v), 6) for v in x]
    for p in ('body', 'wheel_fl', 'wheel_fr'):
        k = vp == p; lo, hi = V[k].min(0), V[k].max(0); size = np.maximum(hi - lo, 1e-4); pos[k, :3] = np.round((V[k] - lo) / size * 65535); draws = []
        for lod, (ix, g) in enumerate(((z['I'], z['gid']), (z['J'], z['gj']))):
            D = {}
            for i, q in enumerate(names):
                pp, kd, li, mt = q.split('|')
                if pp == p: D.setdefault((kd, li, mt if kd == 'glass' else ''), []).append(i)
            for (kd, li, mt), ids in sorted(D.items()):
                t = ix[np.isin(g, ids)]
                if not len(t): continue
                t = t[np.lexsort(np.floor(V[t].mean(1) * 5).T)]; e = dict(kind=kd, first=at * 3, count=len(t) * 3, hero=0, lod=lod, name=f'{p}_{kd}{li}{mt}'); at += len(t); T.append(t)
                if li: e.update(light=li, strength=1)
                if kd == 'glass': e['tint'] = [.86, .93, .9]
                draws.append(e)
        nodes.append(dict(name=p, parent=None, lo=r(lo), size=r(size), pivot=r(HUB[p[-2:]] if p != 'body' else (0, 0, 0)), axes=[[1, 0, 0], [0, 1, 0], [0, 0, 1]], draws=draws))
        if p != 'body': q = json.loads(json.dumps(nodes[-1])); c = 'r' + p[-1]; q.update(name='wheel_' + c, lo=r(lo + np.array(HUB[c]) - HUB[p[-2:]]), pivot=r(HUB[c])); nodes.append(q)
    for c in HUB: nodes.append(dict(name='hub_' + c, parent=None, lo=[0, 0, 0], size=[1, 1, 1], pivot=r(HUB[c]), axes=[[1, 0, 0], [0, 1, 0], [0, 0, 1]], draws=[]))
    vb = np.zeros((n, 20), np.uint8); u8 = lambda x: np.ascontiguousarray(x).view(np.uint8).reshape(n, -1); vb[:, :8] = u8(pos); vb[:, 8:12] = u8(np.round(oct_(N) * 32767).astype(np.int16)); vb[:, 12:14] = u8(np.round(oct_(A) * 127).astype(np.int8)); vb[:, 14:15] = u8(hand.astype(np.int8)); vb[:, 16:] = u8(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)); ib = np.concatenate(T).astype(np.uint32).reshape(-1)
    meta = dict(set='exterior', atlas=4096, nodes=nodes, prtScale=json.load(open(f'{W}/scale.json')), emitScale=1, wheelRadius=R, triangles=dict(lod0=len(z['I']), lod1=len(z['J']))); H, blobs, off = {}, [], 0
    for k, a, ty in (('vb', vb, 'u8'), ('ib', ib, 'u32')): q = gzip.compress(a.tobytes(), 6); H[k] = dict(dtype=ty, shape=list(a.shape), codec='gz', offset=off, bytes=len(q), rawBytes=a.nbytes); q += b'\0' * (-len(q) % 8); blobs.append(q); off += len(q)
    j = json.dumps(dict(meta=meta, arrays=H)).encode(); j += b' ' * (-(8 + len(j)) % 8); os.makedirs(f'{W}/raw/car', exist_ok=True); open(f'{W}/raw/exterior.pack', 'wb').write(b'VPK1' + struct.pack('<I', len(j)) + j + b''.join(blobs)); log('pack', os.path.getsize(f'{W}/raw/exterior.pack') / 1e6, 'MB')


def size():
    """مقاسات الهيكل لملف vehicle.ts"""
    z = dict(np.load(f'{W}/mesh.npz')); names = [str(n) for n in z['names']]; b = np.array([n.startswith('body|') for n in names])[z['gid']]; A = z['V'][z['I'][b]].reshape(-1, 3); Q = lambda k: [round(float(v), 3) for v in k]; mid = A[(np.abs(A[:, 0]) < .3)]; prof = [(round(float(y), 2), round(float(mid[np.abs(mid[:, 1] - y) < .06][:, 2].max()), 2)) for y in np.arange(A[:, 1].min() + .05, A[:, 1].max(), .2) if (np.abs(mid[:, 1] - y) < .06).any()]
    side = A[(A[:, 2] > .55) & (A[:, 2] < .95)]; out = dict(nose=Q([A[:, 1].max()]), tail=Q([A[:, 1].min()]), side=Q([np.abs(side[:, 0]).max()]), roof=Q([np.percentile(mid[:, 2], 99.9)]), floor=Q([np.percentile(A[:, 2], 1)]), profile=prof); 
    for l in ('head', 'rear', 'brake'):
        k = np.array([n.split('|')[2] == l for n in names])[z['gid']]
        if k.any(): L = z['V'][z['I'][k]].reshape(-1, 3); L = L[L[:, 0] > 0]; out[l] = Q((L.min(0) + L.max(0)) / 2) + Q(L.max(0) - L.min(0))
    print(json.dumps(out))


if 'geo' in STEP: geometry()
if 'lod' in STEP: relod()
if 'light' in STEP: light()
if 'calm' in STEP or 'light' in STEP: calm()
if 'pictures' in STEP: pictures()
if 'light' in STEP or 'pack' in STEP: pack()
if 'size' in STEP or 'geo' in STEP: size()
