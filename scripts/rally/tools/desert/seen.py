"""ما يُرى من الخارج فقط، وصورة سريعة للفحص."""
import ctypes, os, subprocess, tempfile
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); so = os.path.join(tempfile.gettempdir(), 'rally_seen.so'); subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', f'{H}/seen.c', '-o', so, '-lm'], check=True); L = ctypes.CDLL(so)
def run(P, D, res=.006, w=1100, h=800):
    P = np.ascontiguousarray(P.reshape(-1, 9), 'f4'); D = np.ascontiguousarray(D, 'f4'); hits = np.zeros(len(P), 'i4'); idb = np.zeros(w * h, 'i4'); z = np.zeros(w * h, 'f4'); p = lambda a: a.ctypes.data_as(ctypes.c_void_p); L.seen(p(P), len(P), p(D), len(D), ctypes.c_float(res), w, h, p(hits), p(idb), p(z)); return hits, idb.reshape(h, w)
def around():
    D = [[0, 0, 1]]
    for e, n in ((2, 24), (14, 24), (32, 16), (58, 10)): a = np.arange(n) * 2 * np.pi / n + e; e = np.radians(e); D += [[np.cos(e) * np.sin(q), np.cos(e) * np.cos(q), np.sin(e)] for q in a]
    return np.array(D)
def outside(P, least=3): return run(P, around())[0] >= least
def picture(P, C, az, el, res=.006, w=1000, h=480):
    a, e = np.radians(az), np.radians(el); i = run(P, np.array([[np.cos(e) * np.sin(a), np.cos(e) * np.cos(a), np.sin(e)]]), res, w, h)[1]; n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; s = .35 + .65 * np.abs(n @ np.array([.45, .35, .82])); c = np.where(np.abs(C[:, 3:] - .5) < .1, .75, C[:, :3]) * s[:, None]; o = np.full((h, w, 3), .55); o[i >= 0] = c[i[i >= 0]]; return (np.clip(o, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
