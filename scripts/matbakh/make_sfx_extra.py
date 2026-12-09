"""Matbakh: extra sound effects for the new challenges (power cut, fire alarm, extinguisher).
Usage: python3 make_sfx_extra.py OUT_DIR"""
import os, sys, importlib.util
import numpy as np
OUT = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('mk', os.path.join(here, 'make_sfx.py'))
_a = sys.argv; sys.argv = [_a[0], OUT]; M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M); sys.argv = _a
SR, t, noise, bp, lp, hp, place, save = M.SR, M.t, M.noise, M.bp, M.lp, M.hp, M.place, M.save

def power_down():
    d = 1.3; tt = t(d)
    f = 120 * np.exp(-tt * 1.6) + 30
    hum = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(f * 2) / SR)
    clunk = M.drum_dum(0.4, 50)
    x = hum * np.exp(-tt * 1.8) * 0.6; place(x, clunk, 0); place(x, hp(noise(.08), 3000) * np.exp(-t(.08) * 60), 0)
    return x

def power_up():
    d = 0.9; tt = t(d)
    f = 40 + 140 * (1 - np.exp(-tt * 4))
    hum = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, tt * 3) * np.exp(-np.maximum(0, tt - .6) * 8)
    x = hum * 0.6
    for o in (0.0, 0.12, 0.2): place(x, hp(noise(.05), 2500) * np.exp(-t(.05) * 80) * .6, o)
    return x

def alarm():
    d = 1.6; tt = t(d)
    f = 900 + 350 * np.sign(np.sin(2 * np.pi * 3 * tt))
    sq = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR))
    return lp(sq, 3000) * 0.5 * np.minimum(1, tt * 20)

def spray():
    d = 0.35; tt = t(d)
    return bp(noise(d), 1500, 9000) * np.minimum(1, tt * 40) * np.exp(-tt * 6)

for k, v in {'power_down': power_down(), 'power_up': power_up(), 'alarm': alarm(), 'spray': spray()}.items():
    save(k, v, 0.85)
print('ok')
