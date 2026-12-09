"""Shayeb (Simon says): synthesize sound effects and music. Usage: python3 make_sfx.py OUT_DIR"""
import os, sys, importlib.util
import numpy as np
OUT = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('mk', os.path.join(here, '..', 'matbakh', 'make_sfx.py'))
_a = sys.argv; sys.argv = [_a[0], OUT]; M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M); sys.argv = _a
SR, t, noise, bp, lp, hp, place, save, pluck, bell = M.SR, M.t, M.noise, M.bp, M.lp, M.hp, M.place, M.save, M.pluck, M.bell

def gong():
    x = np.zeros(int(SR * 1.2))
    place(x, M.drum_dum(0.5, 70) * 1.2, 0)
    place(x, bell(392, 1.1, ((1, 1), (2.4, .5), (3.9, .3), (5.2, .2))) * .8, 0)
    return x

def stick():  # ضربة عصا على الأرض
    tt = t(0.25)
    return M.drum_dum(0.25, 140) * .8 + bp(noise(.25), 800, 4000) * np.exp(-tt * 40) * .6

def ding():
    x = np.zeros(int(SR * .7)); place(x, bell(1319, .6), 0); place(x, bell(1760, .5) * .7, .08); return x

def buzz():
    d = .5; tt = t(d)
    sq = np.sign(np.sin(2 * np.pi * 98 * tt)) + .5 * np.sign(np.sin(2 * np.pi * 147 * tt))
    return lp(sq, 1800) * np.exp(-tt * 3) * .5

def slide_down():  # صفارة نازلة (طلع)
    d = 1.1; tt = t(d)
    f = 1400 * np.exp(-tt * 1.8) + 200
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 1.2) * .6

def laugh():  # ضحكة الشايب: نبضات صوتية
    x = np.zeros(int(SR * 1.4))
    for i in range(6):
        d = .13; tt = t(d); f = 260 - i * 12
        ph = np.cumsum(f * (1 + .08 * np.sin(2 * np.pi * 30 * tt))) / SR
        src = (2 * (ph % 1) - 1)
        v = (bp(src, 300, 1100) + .5 * bp(src, 1200, 2600)) * np.sin(np.pi * tt / d) ** .6
        place(x, v * (1 - i * .08), i * .17)
    return x

def oooh():  # الجمهور "أووه"
    d = 1.4; tt = t(d)
    out = np.zeros_like(tt)
    for k in range(10):
        f = np.random.default_rng(k).uniform(150, 260)
        fc = f * (1 + .1 * np.sin(2 * np.pi * .7 * tt + k))
        src = 2 * ((np.cumsum(fc) / SR) % 1) - 1
        out += bp(src, 250, 900) * .15
    return out * np.sin(np.pi * np.clip(tt / d, 0, 1)) ** .8

def tick():
    tt = t(.06); return np.sin(2 * np.pi * 2000 * tt) * np.exp(-tt * 120)

items = {'gong': gong(), 'stick': stick(), 'ding': ding(), 'buzz': buzz(), 'out': slide_down(), 'laugh': laugh(),
         'oooh': oooh(), 'tick': tick(), 'fanfare': M.fanfare(), 'join': M.coin(), 'tap': M.tap()}
for k, v in items.items(): save(k, v, .9)
save('music_lobby', M.khaleeji_loop(88, 8, M.MEL_LOBBY, False), .7)
save('music_game', M.khaleeji_loop(110, 8, M.MEL_PLAY, True), .75)
print('ok', len(items) + 2)
