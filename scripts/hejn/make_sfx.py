"""Hejn (camel race): synthesize sound effects and music to MP3.
Usage: python3 make_sfx.py OUT_DIR   (reuses instruments from scripts/matbakh/make_sfx.py)"""
import os, sys, importlib.util
import numpy as np

OUT = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('mk', os.path.join(here, '..', 'matbakh', 'make_sfx.py'))
_argv = sys.argv; sys.argv = [_argv[0], OUT]
M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)
sys.argv = _argv
SR, t, noise, bp, lp, hp, place, save, pluck, drum_dum, drum_tak, clap, bell = (
    M.SR, M.t, M.noise, M.bp, M.lp, M.hp, M.place, M.save, M.pluck, M.drum_dum, M.drum_tak, M.clap, M.bell)
rng = np.random.default_rng(11)


def hoof():
    d = 0.09; tt = t(d)
    return lp(noise(d), 700) * np.exp(-tt * 70) + 0.6 * np.sin(2 * np.pi * 85 * tt) * np.exp(-tt * 45)

def gallop_loop(bpm=180, bars=4):
    # camel pace: 4 footfalls per stride, uneven spacing
    stride = 60 / bpm * 2
    L = stride * bars
    x = np.zeros(int(SR * (L + 0.5)))
    for b in range(bars):
        for off, a in ((0, 1), (0.18, .7), (0.5, .9), (0.66, .6)):
            place(x, hoof() * a * rng.uniform(.8, 1), b * stride + off * stride + rng.uniform(0, .01))
    dust = lp(noise(L + 0.5), 500) * 0.08
    x += dust
    n = int(SR * L); out = x[:n].copy(); out[:int(SR * .5)] += x[n:n + int(SR * .5)]
    return out

def crowd_loop(d=8.0, excite=0.5):
    n = noise(d + 1)
    base = bp(n, 300, 2500) * 0.5
    # random voices / whistles
    tt = t(d + 1)
    for _ in range(int(d * (6 + 20 * excite))):
        o = rng.uniform(0, d); ln = rng.uniform(.2, .7); f = rng.uniform(250, 600)
        g = t(ln); v = np.sin(2 * np.pi * f * (1 + 0.15 * np.sin(2 * np.pi * rng.uniform(3, 7) * g)) * g)
        v = bp(np.sign(v) * np.abs(v) ** .5, 400, 3000) * np.sin(np.pi * g / ln) * rng.uniform(.05, .18)
        place(base, v, o)
    for _ in range(int(d * excite * 2)):
        o = rng.uniform(0, d); g = t(.5)
        place(base, np.sin(2 * np.pi * (2400 + 600 * np.sin(2 * np.pi * 6 * g)) * g) * np.exp(-g * 3) * .08, o)
    env = 0.85 + 0.15 * np.sin(2 * np.pi * 0.23 * tt)
    x = base * env
    L = int(SR * d); f = int(SR * 0.8)
    out = x[:L].copy(); out[:f] = out[:f] * np.linspace(0, 1, f) + x[L:L + f] * np.linspace(1, 0, f)
    return out

def cheer():
    d = 3.0; tt = t(d)
    x = crowd_loop(d, 1.0) * np.minimum(1, tt / 0.3) * np.exp(-np.maximum(0, tt - 1.5) * 1.5) * 1.6
    for o in np.arange(0.1, 2.2, 0.12):
        place(x, M.clap() * rng.uniform(.2, .45), o + rng.uniform(0, .05))
    return x

def horn():
    d = 1.4; tt = t(d)
    f = 233
    saw = sum((1 / k) * np.sin(2 * np.pi * f * k * tt * (1 + 0.002 * np.sin(2 * np.pi * 5 * tt))) for k in range(1, 9))
    e = np.minimum(1, tt / .06) * np.exp(-np.maximum(0, tt - 1.0) * 8)
    return lp(saw, 2500) * e

def beep(f=880, d=0.25):
    tt = t(d); return (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt)) * np.exp(-tt * 6) * np.minimum(1, tt / .005)

def whip():
    d = 0.25; tt = t(d)
    return hp(noise(d), 2500) * np.exp(-((tt - 0.03) ** 2) / 0.0002) + 0.5 * bp(noise(d), 3000, 9000) * np.exp(-tt * 60)

def grunt():
    d = 0.9; tt = t(d)
    f = 95 + 25 * np.sin(np.pi * tt / d)
    ph = np.cumsum(f) / SR
    src = (2 * (ph % 1) - 1) + 0.4 * lp(noise(d), 600)
    v = bp(src, 150, 900) + 0.4 * bp(src, 900, 1800)
    v *= (1 + 0.6 * np.sin(2 * np.pi * 23 * tt)) * np.sin(np.pi * np.clip(tt / d, 0, 1)) ** .7
    thud = drum_dum(.4, 55)
    x = np.zeros(int(SR * 1.2)); place(x, thud, 0); place(x, v * .8, 0.15)
    return x

def boost():
    d = 0.8; tt = t(d)
    sweep = np.sin(2 * np.pi * np.cumsum(300 + 1500 * tt / d) / SR) * np.exp(-tt * 2.5) * .4
    w = bp(noise(d), 800, 6000) * np.sin(np.pi * tt / d) * .6
    x = sweep + w; place(x, bell(1568, .6) * .5, 0)
    return x

def signal():
    x = np.zeros(int(SR * .5))
    place(x, bell(1760, .45), 0); place(x, bell(2349, .4) * .7, .07)
    return x

def buzz():
    d = .35; tt = t(d)
    sq = np.sign(np.sin(2 * np.pi * 110 * tt)); return lp(sq, 1500) * np.exp(-tt * 5) * .6

def podium():
    x = np.zeros(int(SR * 4))
    seq = [(392, 0), (523, .18), (659, .36), (784, .54), (659, .9), (784, 1.08), (1047, 1.3)]
    for f, o in seq:
        place(x, pluck(f, 1.0, .8) * (1.4 if o >= 1.3 else 1), o)
        place(x, horn()[:int(SR * .3)] * 0, o)
    for o in np.arange(0, 3.2, .25): place(x, M.drum_dum() * (.9 if o % 1 == 0 else .5), o)
    place(x, cheer() * .8, 1.3)
    return x


# Khaleeji race music: faster tabl, hejini feel
D, E_, F, G, A, Bb, C, C2 = M.SC
MEL_RACE = [(4, 1), (4, 1), (5, 1), (4, 1), (3, 2), (2, 2), (4, 1), (4, 1), (5, 1), (6, 1), (7, 4),
            (7, 1), (6, 1), (5, 1), (4, 1), (3, 2), (4, 2), (2, 1), (1, 1), (2, 1), (3, 1), (0, 4),
            (0, 1), (2, 1), (4, 1), (2, 1), (5, 2), (4, 2), (3, 1), (2, 1), (1, 1), (2, 1), (0, 4),
            (7, 2), (8, 2), (7, 1), (6, 1), (5, 2), (4, 2), (5, 1), (4, 1), (3, 1), (2, 1), (0, 4)]

if __name__ == '__main__':
    items = {
        'gallop': gallop_loop(), 'crowd': crowd_loop(), 'cheer': cheer(), 'horn': horn(),
        'beep': beep(880), 'beep_go': beep(1320, .6), 'whip': whip(), 'grunt': grunt(), 'boost': boost(),
        'signal': signal(), 'buzz': buzz(), 'podium': podium(), 'tap': M.tap(), 'join': M.coin(),
    }
    for k, v in items.items():
        save(k, v, 0.55 if k in ('crowd', 'gallop') else 0.9)
    save('music_race', M.khaleeji_loop(132, 8, MEL_RACE, True), 0.8)
    save('music_lobby', M.khaleeji_loop(92, 8, M.MEL_LOBBY, False), 0.75)
    print('ok', len(items) + 2)
