"""The pickup as a car of the game: python3 build.py <lc79.glb> <work folder> <assets/shas> [step]. Formats: docs/ASSETS.md of Trollvei 84, set `exterior`."""
import ctypes, gzip, io, json, os, struct, subprocess, sys, time
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); GLB, W, OUT = sys.argv[1:4]; STEP = sys.argv[4] if len(sys.argv) > 4 else 'geo,light,pictures'; os.makedirs(W, exist_ok=True); os.makedirs(OUT, exist_ok=True); T0 = time.time()
log = lambda *a: print(f'{time.time() - T0:6.0f} s', *a, flush=True)
C = ctypes.CDLL(os.path.join(W, 'trace.so')); ptr = lambda a: a.ctypes.data_as(ctypes.c_void_p); f4 = lambda a: np.ascontiguousarray(a, np.float32); i4 = lambda a: np.ascontiguousarray(a, np.int32); unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-20)
MID = .2; AXLE, HALF, R = 1.515, .745, .465; HUB = dict(fl=(-HALF, AXLE, R), fr=(HALF, AXLE, R), rl=(-HALF, -AXLE, R), rr=(HALF, -AXLE, R))
# name of the material -> colour (linear), roughness, metal, clear coat, inside of the car?
PAINT = (.60, .585, .54); LEATHER = (.23, .155, .095); MAT = {
 'body': (PAINT, .42, 0, 1, 0), 'carpaint': (PAINT, .42, 0, 1, 0), 'chrome': ((.56, .57, .58), .28, 1, 0, 0), 'chormes': ((.45, .45, .46), .35, 1, 0, 0), 'vehicle_generic_434tyrewallblack': ((.44, .45, .46), .38, .85, 0, 0), 'vehicle_generic_5tyrewallblack': ((.022, .022, .022), .82, 0, 0, 0),
 'PLASTIC': ((.024, .024, .025), .58, 0, 0, 0), 'dinghyblack': ((.017, .017, .018), .66, 0, 0, 0), 'black': ((.02, .02, .02), .6, 0, 0, 0), 'S6BAT_FRONT': ((.62, .63, .65), .2, .9, 0, 0), 'HEADLIGHT_ORANGE': ((.75, .20, .015), .25, 0, .6, 0), 's6bat_5lfy': ((.40, .02, .015), .25, .2, .5, 0),
 'Material_1466': ((.38, .012, .01), .2, 0, 1, 0), 'Material_1437': ((.55, .56, .58), .2, .5, 1, 0), 'Material_1439': ((.70, .22, .03), .25, 0, 1, 0), 'TOYOTA': ((.30, .31, .32), .4, .8, 0, 0), 'iT_mattmetal__PAINT_4': ((.30, .30, .31), .45, .9, 0, 0), 'vehicle_generic_detail2': ((.1, .1, .1), .6, .3, 0, 0),
 'material': ((.33, .27, .19), .7, 0, 0, 1), 'material_10': ((.30, .25, .19), .85, 0, 0, 1), 'material_14': ((.09, .075, .06), .7, 0, 0, 1), 'MRATB': (LEATHER, .62, 0, 0, 1), 'Material_364': ((.12, .035, .018), .4, 0, .4, 1), 'Material_1500': ((.5, .5, .5), .1, 1, 0, 0), 'SILVER': ((.3, .3, .3), .4, .8, 0, 1)}
OTHER = ((.05, .05, .05), .6, 0, 0, 1); GLASS = {'glass', 'window_glass', 'back_glass'}


def load():
    d = open(GLB, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride') or k * int(t[1]); q = np.frombuffer(b, np.uint8, (a['count'] - 1) * s + k * int(t[1]), o)
        return np.lib.stride_tricks.as_strided(q, (a['count'], k * int(t[1])), (s, 1)).copy().view(t).reshape(a['count'], k)
    V, N, M, G = [], [], [], []
    for m in j['meshes']:
        name = m['name']
        if name.startswith(('drkson', 'Mesh_0129', 'shasha')): continue            # the steering wheel comes from the driver's set
        for p in m['primitives']:
            q = acc(p['attributes']['POSITION']); nn = acc(p['attributes']['NORMAL']); i = acc(p['indices'])[:, 0].reshape(-1, 3); turn = lambda a: np.stack([-a[:, 0], a[:, 2], a[:, 1]], 1).astype(np.float64); q = turn(q); q[:, 1] -= MID; mat = j['materials'][p['material']]['name']; c = (q.min(0) + q.max(0)) / 2; g = 'body'
            if '_wheel_' in name:
                if c[1] < 0: continue
                g = 'wheel_fl' if c[0] < 0 else 'wheel_fr'
            t = i.astype(np.int64); V.append(q[t]); N.append(turn(nn)[t]); light = ''
            kind = 'glass' if mat in GLASS and 'signal' not in name and 'polySurface3' not in name else 'opaque'
            if mat == 'Material_1437': kind, light = 'lamp', 'head'
            if 'polySurface3' in name or 'signal_f_glass' in name: kind = 'glass'
            tri = np.full(len(t), f'{g}|{kind}|{light}|{mat}', dtype=object)
            if name.startswith('taillight_glass'): x = np.abs(q[t][:, :, 0].mean(1)); mx = (x.min() + x.max()) / 2; tri[:] = [f'{g}|lamp|{"rear" if a > mx else "brake"}|{mat}' for a in x]
            if name.startswith('BRAKE'): tri[:] = f'{g}|lamp|brake|Material_1466'
            G.append(tri)
    return np.concatenate(V), np.concatenate(N), np.concatenate(G)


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


def geometry():
    P, N, G = load(); names = sorted(set(G)); gid = np.array([names.index(g) for g in G]) if len(names) < 500 else None; fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ok = np.linalg.norm(fn, axis=1) > 1e-10; P, N, gid, fn = P[ok], N[ok], gid[ok], unit(fn[ok]); log(len(P), 'triangles', len(names), 'groups')
    glass = np.array(['|glass|' in n for n in names])[gid]; V0 = P.reshape(-1, 3); I0 = np.arange(len(V0)).reshape(-1, 3); solid, src = wheels_out(V0, I0[~glass], gid[~glass], names); soup(0, solid); c = f4(P.mean(1)); n = f4(fn); a, b = np.zeros(len(P), np.float32), np.zeros(len(P), np.float32); m = f4(-fn); C.exposure(len(P), ptr(c), ptr(n), 64, ptr(a)); C.exposure(len(P), ptr(c), ptr(m), 64, ptr(b))
    # sheets that hang on each other face the same way: the vote of the neighbours of a mesh is not needed, the open side wins
    front, back = a > .012, b > .012; both = front & back & ~glass & (np.minimum(a, b) > .06); flip = (b > a) & ~glass; seen = glass | front | back; log('never seen', int((~seen).sum()), 'turned', int((flip & seen).sum()), 'two sides', int((both & seen).sum()))
    def side(k, turned): q, w, f = P[k].copy(), N[k].copy(), fn[k].copy(); s = np.where(turned[k], -1.0, 1.0)[:, None]; r = turned[k]; q[r] = q[r][:, ::-1]; w[r] = w[r][:, ::-1]; f = f * s; d = np.sign((w * f[:, None]).sum(-1, keepdims=True)); w = w * np.where(d == 0, 1, d); return q, w, gid[k]
    A = side(seen, flip); B = side(seen & both, ~flip); B = (B[0] - unit(np.cross(B[0][:, 1] - B[0][:, 0], B[0][:, 2] - B[0][:, 0]))[:, None] * -.0004, B[1], B[2]); P, N, gid = [np.concatenate(x) for x in zip(A, B)]
    key = np.concatenate([np.round(P.reshape(-1, 3) * 2e4), np.round(unit(N.reshape(-1, 3)) * 40), np.repeat(gid, 3)[:, None]], 1).astype(np.int32); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); V, NV = P.reshape(-1, 3)[first], unit(N.reshape(-1, 3))[first]; I = inv.reshape(-1, 3); I_ok = (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2]); I, gid = I[I_ok], gid[I_ok]; log('welded', len(V), 'vertices', len(I), 'triangles')
    inside = lambda n: MAT.get(n.split('|')[3], OTHER)[4]; tol = lambda n: .004 if inside(n) else .0007 if 'wheel' in n else .0006 if '|body' in n else .001; I, gid = groups_simplify(V, NV * .02, I, gid, names, tol, lambda n: .02, 'a', [1, 1, 1])
    import xatlas
    size = np.ones(len(V)); vg = np.zeros(len(V), int); vg[I.reshape(-1)] = np.repeat(gid, 3); size = np.array([.35 if inside(n) else .8 if 'wheel' in n else 1.0 if 'body|opaque||body' in n else .7 for n in names])[vg]; sh = np.stack([vg * 20.0, vg * 0, vg * 0], 1); at = xatlas.Atlas(); at.add_mesh(f4(V * size[:, None]), I.astype(np.uint32), f4(NV)); co = xatlas.ChartOptions(); co.max_iterations = 2; po = xatlas.PackOptions(); po.resolution = 2048; po.padding = 5; po.create_image = False; po.bruteForce = False; at.generate(co, po); vm, ix, uv = at.get_mesh(0)
    log('atlas', at.width, at.height, 'charts', at.chart_count, 'used', round(float(at.utilization), 3), 'pages', at.atlas_count); V, NV = V[vm], NV[vm]; I = ix.astype(np.int64); uv = uv * [at.width, at.height] / max(at.width, at.height)
    J, gj = groups_simplify(V, np.concatenate([NV * .05, uv * .5], 1), I, gid, names, lambda n: .03 if inside(n) else .012 if 'wheel' in n else .02, lambda n: .10, 'b', [1, 1, 1, .3, .3], ['Prune']); np.savez(f'{W}/mesh.npz', V=V, N=NV, uv=uv, I=I, gid=gid, J=J, gj=gj, names=np.array(names)); log('mesh', len(V), 'vertices', len(I), len(J), 'triangles')


def texels(z, S, grow):
    uv = f4(z['uv'][z['I']].reshape(-1, 6)); idt = np.full((S, S), -1, np.int32); bar = np.zeros((S, S, 2), np.float32); C.cover(len(uv), ptr(uv), S, ctypes.c_float(grow), ptr(idt), ptr(bar)); return idt, bar


def places(z, t, b): i = z['I'][t]; w = 1 - b[:, 0] - b[:, 1]; f = lambda q: q[i[:, 0]] * w[:, None] + q[i[:, 1]] * b[:, :1] + q[i[:, 2]] * b[:, 1:]; return f4(f(z['V'])), f4(unit(f(z['N'])))


def spread(a, ok): i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); return a[i[0], i[1]]


def light():
    z = dict(np.load(f'{W}/mesh.npz')); names = [str(n) for n in z['names']]; gid = z['gid']; S = 1024; idt, bar = texels(z, S, 1.5); on = idt >= 0; t, b = idt[on], bar[on]; P, N = places(z, t, b); part = np.array([n.split('|')[0] for n in names])[gid]; glass = np.array(['|glass|' in n for n in names])[gid]; col = np.array([MAT.get(n.split('|')[3], OTHER)[0] for n in names]); grey = (col @ [.2126, .7152, .0722])[gid] * .92; log('texels', len(t), round(float(on.mean()), 3))
    uv = z['uv'][z['I']].reshape(-1, 6); all4, src = wheels_out(z['V'], z['I'][~glass], gid[~glass], names); src = np.nonzero(~glass)[0][src]; soup(0, all4); G = np.zeros((120 * 100, 24), np.float32); C.ground(512, ptr(G)); np.save(f'{W}/ground.npy', G); where = np.nonzero(on); L = np.zeros((S, S, 24), np.float32); have = None; tp = part[t]
    for r, spp in enumerate((48, 96, 320)):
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


def pictures():
    z = dict(np.load(f'{W}/mesh.npz')); names = [str(n) for n in z['names']]; S = 4096; idt, bar = texels(z, S, 3); on = idt >= 0; mats = [n.split('|') for n in names]; info = [MAT.get(m[3], OTHER) for m in mats]; col = np.array([i[0] for i in info], np.float32); prop = np.array([i[1:] for i in info], np.float32); kind = np.array([m[1] for m in mats]); lightn = np.array([m[2] for m in mats]); base, orm = np.zeros((S, S, 3), np.uint8), np.zeros((S, S, 3), np.uint8); emit = np.zeros((S, S, 3), np.uint8); srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); MUD = np.array([.092, .070, .048], np.float32)
    for y in range(0, S, 256):
        o = on[y:y + 256]; t, b = idt[y:y + 256][o], bar[y:y + 256][o]
        if not len(t): continue
        P, N = places(z, t, b); g = z['gid'][t]; n = np.zeros((len(t), 3), np.float32); C.noises(ctypes.c_int64(len(t)), ptr(P), ptr(n)); c, (rough, metal, coat, ins) = col[g].copy(), prop[g].T; wheel = np.array([m[0] != 'body' for m in mats])[g]; tyre = np.array([m[3] == 'vehicle_generic_5tyrewallblack' for m in mats])[g]
        # mud thrown up by the wheels: thick below, behind the wheels higher, single splashes further up
        behind = np.maximum(np.exp(-((P[:, 1] - .75) / .55) ** 2), np.exp(-((P[:, 1] + 2.25) / .5) ** 2)); top = .80 + .30 * behind; h = 1 - step(top - .50, top + .12, P[:, 2]); m = step(.42, .80, h * .78 + (n[:, 0] - .5) * 1.0 + (n[:, 1] - .5) * .55); spots = step(.70 - .10 * h, .78 - .10 * h, n[:, 2]) * step(1.55, .5, P[:, 2]) * step(.40, .62, n[:, 0]) * .8; film = .16 * step(1.7, .4, P[:, 2]) * (.5 + n[:, 0]); d = np.maximum(np.maximum(m * .88, spots), film)
        d = np.where(wheel, np.where(tyre, .30 + .5 * step(.40, .62, n[:, 0]), .20 + .45 * step(.44, .66, n[:, 0] * .5 + n[:, 1] * .5)), d); d = np.where(ins > 0, .05, d); k = kind[g]; gl = k == 'glass'; d = np.where(gl, np.clip(.025 + .5 * d * step(1.45, 1.0, P[:, 2]), 0, .6), d); d = np.where(k == 'lamp', d * .3, d)[:, None]
        mud = MUD * (.75 + .5 * n[:, 1:2]); c = np.where(gl[:, None], mud, c * (1 - d) + mud * d); w = (1 - n[:, 1:2]) * d; r = np.where(gl, d[:, 0], coat * np.clip(1 - 1.15 * d[:, 0], 0, 1)); q = rough * (1 - d[:, 0]) + (.62 + .3 * n[:, 1]) * d[:, 0]; base[y:y + 256][o] = np.round(np.clip(srgb(c), 0, 1) * 255); orm[y:y + 256][o] = np.round(np.clip(np.stack([r, q, metal * (1 - d[:, 0])], 1), 0, 1) * 255)
        red = np.isin(lightn[g], ['rear', 'brake']); emit[y:y + 256][o] = np.where(red[:, None], np.array([255, 26, 18]), 0)
    for n, a, s in (('base', base, S), ('orm', orm, S), ('emit', emit, 1024)): a = spread(a, on) if n != 'emit' else a; Image.fromarray(a).resize((s, s), Image.BOX).save(f'{OUT}/exterior_{n}.avif', quality=70, subsampling='4:4:4', speed=5)
    Image.fromarray(np.full((64, 64, 3), (128, 128, 255), np.uint8)).save(f'{OUT}/exterior_nrm.avif', quality=95, subsampling='4:4:4'); log('pictures')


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


def paint():
    """exterior_fill: share of clean paint per texel, so that the game can change the colour."""
    z = dict(np.load(f'{W}/mesh.npz')); names = [str(n) for n in z['names']]; S = 2048; idt, _ = texels(z, S, 2.5); on = idt >= 0; ok = np.array([n.split('|')[1] == 'opaque' and n.split('|')[3] in ('body', 'carpaint') for n in names]); m = np.zeros((S, S), bool); m[on] = ok[z['gid'][idt[on]]]
    orm = np.asarray(Image.open(f'{OUT}/exterior_orm.avif').convert('RGB').resize((S, S), Image.BOX)).astype(np.float32) / 255; b = np.asarray(Image.open(f'{OUT}/exterior_base.avif').convert('RGB').resize((S, S), Image.BOX)).astype(np.float32) / 255; b = np.where(b <= .04045, b / 12.92, ((b + .055) / 1.055) ** 2.4)
    a, c = np.array(PAINT), np.array([.092, .070, .048]) * .95; k = np.clip(((b - c) * (a - c)).sum(-1) / ((a - c) ** 2).sum(), 0, 1); k = np.where(m, k, 0); full = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); k = k[full[0], full[1]]
    Image.fromarray(np.repeat(np.round(k * 255).astype(np.uint8)[..., None], 3, 2)).save(f'{OUT}/exterior_fill.avif', quality=72, speed=5); log('paint', round(float(k[m].mean()), 3))


if 'geo' in STEP: geometry()
if 'light' in STEP: light()
if 'pictures' in STEP: pictures()
if 'light' in STEP or 'pack' in STEP: pack()
if 'paint' in STEP: paint()
