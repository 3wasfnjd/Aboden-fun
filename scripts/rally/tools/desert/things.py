"""أشياء خرائط الرمل في ملف واحد بألوان على النقاط: python3 things.py <tatees folder> <work> <assets/desert>
المصادر (CC BY 4.0): Land Cruiser J200 و Hilux من David_Holiday، Patrol و Shas من DR1KING100K، الرجل من ASYKIN. الخيمة والشجيرات والأعلام من عبودين قيمز. والتريلة والأعمدة والحاجز بالكود هنا."""
import gzip, io, json, os, struct, subprocess, sys, math
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import seen
SRC, W, OUT = sys.argv[1:4]; HERE = os.path.dirname(os.path.abspath(__file__)); unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-20)
GL, GLOW, PAINT, SOLID = 0.0, .2, .5, 1.0
class G:
    def __init__(s, f): d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; s.j = json.loads(d[20:20 + n]); s.b = d[28 + n:]; s.img = {}
    def acc(s, i): a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or k * int(t[1]); q = np.frombuffer(s.b, np.uint8, (a['count'] - 1) * st + k * int(t[1]), o); return np.lib.stride_tricks.as_strided(q, (a['count'], k * int(t[1])), (st, 1)).copy().view(t).reshape(-1, k)
    def tex(s, t):
        i = s.j['textures'][t]['source']
        if i not in s.img: m = s.j['images'][i]; v = s.j['bufferViews'][m['bufferView']]; o = v.get('byteOffset', 0); s.img[i] = np.asarray(Image.open(io.BytesIO(s.b[o:o + v['byteLength']])).convert('RGB')).astype(np.float32) / 255
        return s.img[i]
    def tris(s, want=lambda n: True, rule=lambda m, c: (c, SOLID)):
        P, C = [], []
        def walk(ni, M):
            n = s.j['nodes'][ni]; L = np.eye(4)
            if 'matrix' in n: L = np.array(n['matrix']).reshape(4, 4).T
            else:
                x, y, z, w = n.get('rotation', [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]); L[:3, :3] = R * np.array(n.get('scale', [1, 1, 1])); L[:3, 3] = n.get('translation', [0, 0, 0])
            M = M @ L
            if 'mesh' in n and want(s.j['meshes'][n['mesh']]['name']):
                for p in s.j['meshes'][n['mesh']]['primitives']:
                    v = s.acc(p['attributes']['POSITION']) @ M[:3, :3].T + M[:3, 3]; i = s.acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(v)).reshape(-1, 3); m = s.j['materials'][p['material']]; b = m.get('pbrMetallicRoughness', {}); c = np.tile(np.array(b.get('baseColorFactor', [1, 1, 1, 1])[:3], float), (len(i), 1))
                    if 'baseColorTexture' in b and 'TEXCOORD_0' in p['attributes']: t = s.tex(b['baseColorTexture']['index']); uv = s.acc(p['attributes']['TEXCOORD_0'])[i].mean(1) % 1; q = t[(uv[:, 1] * t.shape[0]).astype(int) % t.shape[0], (uv[:, 0] * t.shape[1]).astype(int) % t.shape[1]]; c = c * np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4)
                    if 'COLOR_0' in p['attributes']: pass
                    r = rule(m['name'], c)
                    if r is None: continue
                    P.append(v[i]); C.append(np.concatenate([np.broadcast_to(r[0], (len(i), 3)), np.full((len(i), 1), r[1])], 1))
            for k in n.get('children', []): walk(k, M)
        for r in s.j['scenes'][s.j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
        P = np.concatenate(P); return np.stack([-P[..., 0], P[..., 2], P[..., 1]], -1), np.concatenate(C)
J = []
def slim(P, C, n, err=.01, tag=''):
    """تخفيف كل لون لوحده حتى لا تختلط الألوان"""
    key = np.round(C * 24).astype(int); u, g = np.unique(key, axis=0, return_inverse=True); g = g.reshape(-1); total = len(P); jobs = []
    for k in range(len(u)):
        t = P[g == k].reshape(-1, 3); w, ix = np.unique(np.round(t, 4), axis=0, return_inverse=True); ix = ix.reshape(-1, 3); ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])]; f = f'{W}/{tag}{k}'
        if not len(ix): jobs.append(None); continue
        w.astype('f4').tofile(f + '.v'); ix.astype('u4').tofile(f + '.i'); jobs.append(dict(v=f + '.v', i=f + '.i', o=f + '.o', target=max(36, int(len(ix) * n / total) * 3) if .1 < C[g == k][0][3] and abs(C[g == k][0][3] - PAINT) > .1 else int(min(len(ix), n * .5)) * 3, error=err, keep=bool(C[g == k][0][3] < .1 or abs(C[g == k][0][3] - PAINT) < .1), w=w, c=C[g == k].mean(0)))
    json.dump([{k: v for k, v in j.items() if k not in 'wc'} for j in jobs if j], open(f'{W}/{tag}.json', 'w')); subprocess.run(['node', f'{HERE}/simplify.mjs', f'{W}/{tag}.json'], check=True); A, B = [], []
    for j in jobs:
        if j: o = np.fromfile(j['o'], 'u4').reshape(-1, 3); A.append(j['w'][o]); B.append(np.tile(j['c'], (len(o), 1)))
    return np.concatenate(A), np.concatenate(B)
def whole(P, C, n, err, tag):
    """تخفيف الشكل كله مرة واحدة، ثم يأخذ كل مثلث لون أقرب مثلثات الأصل"""
    from scipy.spatial import cKDTree
    Q, _ = slim(P, np.zeros_like(C) + 1, n, err, tag); c = Q.mean(1); f = unit(np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])); g = unit(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])); w = .05; _, i = cKDTree(np.concatenate([P.mean(1), g * w], 1)).query(np.concatenate([c, f * w], 1), k=1); return Q, C[i]
def smooth(P, deg=38):
    f = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); fn = unit(f); v = np.round(P.reshape(-1, 3), 3); _, ix = np.unique(v, axis=0, return_inverse=True); ix = ix.reshape(-1); order = np.argsort(ix); N = np.zeros((len(v), 3)); s = 0; lim = math.cos(math.radians(deg)); fi = np.repeat(np.arange(len(P)), 3); b = np.nonzero(np.diff(ix[order]))[0] + 1
    for q in np.split(order, b): a = fn[fi[q]]; w = (a @ a.T) > lim; N[q] = w @ f[fi[q]]
    return unit(N).reshape(-1, 3, 3)
def box(lo, hi, c, a=SOLID): lo, hi = np.array(lo, float), np.array(hi, float); q = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]) * (hi - lo) + lo; F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]; t = np.array([[f[0], f[1], f[2]] for f in F] + [[f[0], f[2], f[3]] for f in F]); return q[t], np.tile([*c, a], (12, 1)).astype(float)
def hexa(q, c, a=SOLID): q = np.array(q, float); F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]; t = np.array([[f[0], f[1], f[2]] for f in F] + [[f[0], f[2], f[3]] for f in F]); return q[t], np.tile([*c, a], (12, 1)).astype(float)
def tube(p, q, r, c, n=10, r2=None, a=SOLID): p, q = np.array(p, float), np.array(q, float); d = unit(q - p); x = unit(np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0])); y = np.cross(d, x); an = np.arange(n) * 2 * np.pi / n; ring = np.cos(an)[:, None] * x + np.sin(an)[:, None] * y; A, B = p + ring * r, q + ring * (r if r2 is None else r2); k = (np.arange(n) + 1) % n; T = [np.stack([A, A[k], B[k]], 1), np.stack([A, B[k], B], 1), np.stack([np.tile(q, (n, 1)), B, B[k]], 1), np.stack([np.tile(p, (n, 1)), A[k], A], 1)]; T = np.concatenate(T); return T, np.tile([*c, a], (len(T), 1)).astype(float)
def join(*a): return np.concatenate([x[0] for x in a]), np.concatenate([x[1] for x in a])
items = {}
def put(name, P, C, uv=None, deg=38): items[name] = (P, smooth(P, deg), C, np.zeros((len(P), 3, 2)) if uv is None else uv); print(name, len(P), P.reshape(-1, 3).min(0).round(2), P.reshape(-1, 3).max(0).round(2))
DARK, TYRE, CHROME, RED = (.022, .022, .024), (.02, .02, .021), (.45, .46, .47), (.42, .012, .010)
def lc(n, c):
    if n == 'body': return (.5, .5, .5), PAINT
    if n in ('material', 'tinted_window'): return None   # غلاف أسود مكرر فوق الدهان
    if n in ('tinted_window', 'windows', 'Material__1498', 'Material__1440', 'Material__1572'): return (0, 0, 0), GL
    if n in ('Material__1409', 'Material__1400', 'Material__1460', 'Material__1567', 'Material__1410'): return RED, GLOW
    return c ** 2.0 * .8, SOLID
def hil(n, c):
    if 'carpaint' in n: return (.5, .5, .5), PAINT
    if n.endswith('_03') or n.endswith('_13'): return (0, 0, 0), GL
    if n.endswith('_09'): return RED, GLOW
    return c ** 2.0 * .8, SOLID
def pat(n, c):
    l = n.lower()
    if n == 'car_color': return (.5, .5, .5), PAINT
    if 'glasswindows' in l: return (0, 0, 0), GL
    if 'taillight' in l or n == 'glasred': return RED, GLOW
    if any(k in l for k in ('black', 'bla88', 'bla77', 'dingh', 'rafaf', 'tyre', 'tire', 'gauge', 'int')): return DARK, SOLID
    if any(k in l for k in ('chrome', 'rim', 'silver', 'disc', 'bage', 'logo', 'spec')): return CHROME, SOLID
    if 'orange' in l or 'indc' in l: return (.6, .22, .03), SOLID
    return (.55, .56, .57), SOLID
def sh(n, c):
    if n in ('body', 'carpaint'): return (.5, .5, .5), PAINT
    if 'glass' in n: return (0, 0, 0), GL
    if n in ('Material_1466', 's6bat_5lfy'): return RED, GLOW
    if n == 'HEADLIGHT_ORANGE': return (.6, .2, .02), SOLID
    if 'chrom' in n.lower() or '434' in n or n in ('S6BAT_FRONT', 'Material_1437', 'TOYOTA'): return CHROME, SOLID
    return DARK, SOLID
for name, file, rule, long in (('car0', 'landcruiser_lo', lc, 4.98), ('car1', 'patrol_lo', pat, 5.17), ('car2', 'hilux_lo', hil, 5.33), ('car3', 'lc79_lo', sh, 5.22)):
    P, C = G(f'{SRC}/real/{file}.glb').tris(rule=rule); a = P.reshape(-1, 3); P = P * (long / (a[:, 1].max() - a[:, 1].min())); a = P.reshape(-1, 3); P -= [(a[:, 0].min() + a[:, 0].max()) / 2, (a[:, 1].min() + a[:, 1].max()) / 2, a[:, 2].min()]
    if name == 'car0': P, C = join((P, C), hexa([[-.80, -2.12, 1.00], [.80, -2.12, 1.00], [.80, .98, 1.00], [-.80, .98, 1.00], [-.64, -1.92, 1.70], [.64, -1.92, 1.70], [.64, .50, 1.70], [-.64, .50, 1.70]], (0, 0, 0), GL))
    k = seen.outside(P); P, C = P[k], C[k]; put(name, *slim(P, C, 14000, .004, name)); put(name + '_far', *slim(P, C, 8000, .005, name + 'f'))
# التريلة: رأس بكبينة وخزان وحاوية
def truck():
    W2 = 1.24; o = [hexa([[-W2, 3.2, .75], [W2, 3.2, .75], [W2, 5.35, .75], [-W2, 5.35, .75], [-W2, 3.25, 3.55], [W2, 3.25, 3.55], [W2 * .97, 4.95, 3.45], [-W2 * .97, 4.95, 3.45]], (.5, .5, .5), PAINT), hexa([[-1.08, 5.30, 1.95], [1.08, 5.30, 1.95], [1.08, 5.36, 1.95], [-1.08, 5.36, 1.95], [-1.02, 5.03, 3.15], [1.02, 5.03, 3.15], [1.02, 5.09, 3.15], [-1.02, 5.09, 3.15]], (0, 0, 0), GL), box([-1.05, 5.3, .55], [1.05, 5.42, 1.15], CHROME), box([-1.0, 5.34, 1.2], [1.0, 5.40, 1.75], DARK), box([-1.2, 5.32, .8], [-.8, 5.43, 1.05], (.8, .8, .76)), box([.8, 5.32, .8], [1.2, 5.43, 1.05], (.8, .8, .76)), box([-1.26, 3.8, 2.0], [-1.235, 4.75, 2.95], (0, 0, 0), GL), box([1.235, 3.8, 2.0], [1.26, 4.75, 2.95], (0, 0, 0), GL), box([-1.62, 4.9, 2.0], [-1.45, 5.0, 2.8], DARK), box([1.45, 4.9, 2.0], [1.62, 5.0, 2.8], DARK),
        box([-1.27, -8.2, 1.25], [1.27, 2.75, 3.95], (.62, .60, .55)), box([-1.285, -8.21, 1.9], [1.285, 2.76, 2.15], (.05, .17, .32)), box([-1.285, -8.21, 2.22], [1.285, 2.76, 2.30], (.55, .32, .05)), box([-.5, -8.1, .85], [.5, 4.5, 1.2], DARK), box([-1.2, -8.35, .55], [1.2, -8.2, .75], RED, GLOW), box([-1.24, -8.24, .85], [-.8, -8.19, 1.05], RED, GLOW), box([.8, -8.24, .85], [1.24, -8.19, 1.05], RED, GLOW), box([-.02, -8.23, 1.3], [.02, -8.19, 3.9], DARK)]
    for k in range(11): y = -8 + k * 1.06; o += [box([-1.3, y, 1.25], [-1.26, y + .07, 3.95], (.45, .44, .42)), box([1.26, y, 1.25], [1.3, y + .07, 3.95], (.45, .44, .42))]
    for y in (4.45, 1.7, .45, -5.2, -6.4, -7.6):
        for s in (-1, 1): o += [tube([s * .92, y, .52], [s * 1.24, y, .52], .52, TYRE, 18), tube([s * 1.23, y, .52], [s * 1.26, y, .52], .27, CHROME, 12)]
    P, C = join(*o); return P - [0, 1.0, 0], C
put('car4', *truck()); put('car4_far', *truck())
# الخط: حاجز خرساني ٤ م، عمود إنارة بذراعين، لوحة، علامة كيلو، برج كهرب
sec = np.array([[-.30, -.3], [.30, -.3], [.30, .08], [.13, .33], [.085, .86], [-.085, .86], [-.13, .33], [-.30, .08]]); T = []
for k in range(8): a, b = sec[k], sec[(k + 1) % 8]; q = [[a[0], -2.01, a[1]], [b[0], -2.01, b[1]], [b[0], 2.01, b[1]], [a[0], 2.01, a[1]]]; T += [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]
T = np.array(T, float); T = T[:, ::-1] if np.cross(T[4][1] - T[4][0], T[4][2] - T[4][0])[0] < 0 else T; C = np.tile([.40, .385, .355, SOLID], (len(T), 1)); put('wall', *join((T, C), box([-.302, -.12, .10], [.302, .12, .20], (.75, .5, .05))), deg=20)
pole = [tube([0, 0, -.3], [0, 0, 11.5], .11, (.33, .34, .35), 8, .06)]
for s in (-1, 1): pole += [tube([0, 0, 11.3], [s * 2.6, 0, 11.9], .05, (.33, .34, .35), 6), box([s * 2.6 - .45 if s > 0 else s * 2.6 - .45, -.14, 11.86], [s * 2.6 + .45, .14, 11.99], (.5, .5, .5))]
put('lamp', *join(*pole))
def board(w, h, z, k, back=(.30, .31, .32), gantry=False):
    q = np.array([[-w / 2, -.04, z], [w / 2, -.04, z], [w / 2, -.04, z + h], [-w / 2, -.04, z + h]]); t = np.array([[q[0], q[1], q[2]], [q[0], q[2], q[3]]]); u0, v0, u1, v1 = k; uv = np.array([[[u0, v1], [u1, v1], [u1, v0]], [[u0, v1], [u1, v0], [u0, v0]]]) + 2; o = [box([-w / 2, .0, z], [w / 2, .05, z + h], back)]
    for x in ((-w * .32, w * .32) if w > 1.6 else (0,)): o.append(tube([x, .06, -.4], [x, .06, z + h], .06 if w > 1.6 else .035, (.32, .33, .34), 7))
    B = join((t, np.tile([1, 1, 1, SOLID], (2, 1)).astype(float)), *o); return B[0], B[1], np.concatenate([uv, np.zeros((len(B[0]) - 2, 3, 2))])
put('sign_big', *board(4.6, 2.3, 2.2, (0, 0, 1, .25))); put('sign_big2', *board(4.6, 2.3, 2.2, (0, .25, 1, .5))); put('sign_end', *board(4.6, 2.3, 2.2, (0, .5, 1, .75))); put('sign_speed', *board(1.15, 1.15, 1.7, (0, .75, .25, 1))); put('sign_camel', *board(1.25, 1.25, 1.7, (.25, .75, .5, 1))); put('sign_curve', *board(1.0, 1.25, 1.2, (.5, .75, .75, 1)))
put('km', *join(box([-.13, -.05, -.2], [.13, .05, .95], (.72, .72, .70)), box([-.131, -.055, .62], [.131, -.03, .80], (.6, .05, .03))))
py = []
for x, y in ((-1.7, -1.7), (1.7, -1.7), (1.7, 1.7), (-1.7, 1.7)): py.append(tube([x, y, -.5], [x * .22, y * .22, 21], .09, (.30, .31, .32), 5)); py.append(tube([x * .22, y * .22, 21], [0, 0, 27], .07, (.30, .31, .32), 5))
for k in range(7):
    a, b = 1.7 * (1 - .78 * k / 7), 1.7 * (1 - .78 * (k + 1) / 7)
    for (x, y), (p, q) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): py += [tube([x * a, y * a, 3 * k], [p * b, q * b, 3 * k + 3], .04, (.30, .31, .32), 4)]
for z, l in ((17.5, 5.2), (20.5, 4.2), (23.5, 3.2)): py += [tube([-l, 0, z + .5], [l, 0, z + .5], .07, (.30, .31, .32), 5), tube([-l, 0, z + .5], [0, 0, z + 1.6], .04, (.3, .31, .32), 4), tube([l, 0, z + .5], [0, 0, z + 1.6], .04, (.3, .31, .32), 4), tube([-l, 0, z + .5], [-l, 0, z - .7], .06, (.12, .06, .04), 5), tube([l, 0, z + .5], [l, 0, z - .7], .06, (.12, .06, .04), 5)]
put('pylon', *join(*py))
# النفود: خيمة، نار، شجيرات، رجال، علم
t = G(f'{SRC}/tatees.glb'); names = [m['name'] for m in t.j['meshes']]
for key, mesh, n in (('tent', 'proto_khaima', 5200), ('fire', 'proto_fire_pit', 1400), ('bush0', 'proto_arfaj', 1500), ('bush1', 'proto_thumam', 1300), ('elder', 'proto_shaib', 3200)):
    P, C = t.tris(want=lambda q: q == mesh, rule=lambda m, c: (((1, .30, .04), GLOW) if 'flame' in m or 'ember' in m else ((.14, .155, .075), SOLID) if 'leaves' in m else ((.24, .17, .11), SOLID) if 'wood.00' in m and key.startswith('bush') else ((.45, .12, .05), SOLID) if m == 'fruit' else ((.42, .25, .16), SOLID) if m == 'skin' else ((.05, .05, .05), SOLID) if m in ('dark', 'eye', 'ash') else (c, SOLID))); a = P.reshape(-1, 3); P = P - [(a[:, 0].min() + a[:, 0].max()) / 2, (a[:, 1].min() + a[:, 1].max()) / 2, a[:, 2].min()]; put(key, *(slim(P, C, n, .01, key) if key.startswith('bush') or key == 'fire' else whole(P, C, n, .008, key)))
P, C = G(f'{SRC}/real/man_bisht_lo.glb').tris(); c = P.mean(1); cloth = (c[:, 2] > 1.33) & ~((((c[:, 0]) / .068) ** 2 + ((c[:, 2] - 1.572) / .10) ** 2 < 1) & (c[:, 1] > .03)); band = np.abs(c[:, 2] - 1.668) < .014; C[cloth, :3] = (.60, .27, .25); C[cloth & band, :3] = .02; put('man', *whole(P, C, 4200, .004, 'man'))
g = 14; T, U = [], []
for i in range(g):
    for j in range(5):
        a = lambda x, y: [.06 + x / g * 2.2, 0, 5.6 + (y / 5 - .5) * 1.45 * (1 - .10 * x / g)]; u = lambda x: [x / g, 0]; T += [[a(i, j), a(i + 1, j), a(i + 1, j + 1)], [a(i, j), a(i + 1, j + 1), a(i, j + 1)]]; U += [[u(i), u(i + 1), u(i + 1)], [u(i), u(i + 1), u(i)]]
m = tube([0, 0, -.6], [0, 0, 6.5], .045, (.6, .6, .58), 8, .03); put('flag', np.concatenate([np.array(T, float), m[0]]), np.concatenate([np.tile([.5, .5, .5, PAINT], (len(T), 1)), m[1]]), np.concatenate([np.array(U, float), np.zeros((len(m[0]), 3, 2))]))
# ---- الملف: ٢٠ بايت لكل نقطة
V, I, meta, at, vat = [], [], {}, 0, 0
for name, (P, N, C, uv) in items.items():
    p = P.reshape(-1, 3); n = N.reshape(-1, 3); c = np.repeat(C, 3, 0); w = uv.reshape(-1, 2); q = np.zeros((len(p), 20), np.uint8); u8 = lambda x: np.ascontiguousarray(x).view(np.uint8).reshape(len(p), -1); q[:, :8] = u8(np.concatenate([p, np.ones((len(p), 1))], 1).astype(np.float16)); q[:, 8:11] = u8(np.round(n * 127).astype(np.int8)); q[:, 12:16] = u8(np.round(np.clip(c, 0, 1) * 255).astype(np.uint8)); q[:, 16:20] = u8(w.astype(np.float16)); k, ix = np.unique(q, axis=0, return_inverse=True); V.append(k); I.append(ix.reshape(-1) + vat); meta[name] = [at, len(ix)]; at += len(ix); vat += len(k)
vb, ib = np.concatenate(V), np.concatenate(I).astype(np.uint32); H, blobs, off = {}, [], 0
for k, x, ty in (('vb', vb, 'u8'), ('ib', ib, 'u32')): z = gzip.compress(x.tobytes(), 9); H[k] = dict(dtype=ty, shape=list(x.shape), codec='gz', offset=off, bytes=len(z), rawBytes=x.nbytes); z += b'\0' * (-len(z) % 8); blobs.append(z); off += len(z)
h = json.dumps(dict(meta=dict(items=meta), arrays=H)).encode(); h += b' ' * (-(8 + len(h)) % 8); open(f'{OUT}/things.pack', 'wb').write(b'VPK1' + struct.pack('<I', len(h)) + h + b''.join(blobs)); print('vertices', len(vb), 'MB', off / 1e6)
