"""Matbakh: synthesize sound effects and Khaleeji music loops to MP3.
Usage: python3 make_sfx.py OUT_DIR"""
import sys, os, subprocess, tempfile
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
rng = np.random.default_rng(7)
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)


def t(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.005, r=None, curve=4.0):
    e = np.ones(n)
    na = max(1, int(SR * a)); e[:na] = np.linspace(0, 1, na)
    if r is None:
        e *= np.exp(-curve * np.linspace(0, 1, n))
    return e
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, order=2): return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)
def noise(d): return rng.uniform(-1, 1, int(SR * d))
def pad(x, d): return np.concatenate([x, np.zeros(max(0, int(SR * d) - len(x)))])
def mix(*parts):
    n = max(len(p) for p in parts); o = np.zeros(n)
    for p in parts: o[:len(p)] += p
    return o
def place(buf, x, at):
    i = int(SR * at); j = min(len(buf), i + len(x)); buf[i:j] += x[:j - i]
def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1; return x / m * peak

def save(name, x, peak=0.9, stereo_width=0.0):
    x = norm(x, peak)
    fd, wav = tempfile.mkstemp(suffix='.wav'); os.close(fd)
    from scipy.io import wavfile
    wavfile.write(wav, SR, (x * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-q:a', '4',
                    '-map_metadata', '-1', '-fflags', '+bitexact', os.path.join(OUT, name + '.mp3')], check=True)
    os.remove(wav)

# ---------- instruments ----------
def pluck(freq, dur, bright=0.5, decay=0.996):
    """Karplus-Strong oud-like pluck"""
    n = int(SR * dur); N = max(2, int(SR / freq))
    y = np.zeros(n + N + 1)
    exc = rng.uniform(-1, 1, N)
    exc = lp(exc, 1500 + 4000 * bright)
    y[:N] = exc
    i = N
    while i < n + N:
        k = min(N, n + N - i)
        y[i:i + k] = decay * 0.5 * (y[i - N:i - N + k] + y[i - N - 1:i - N - 1 + k] if i - N - 1 >= 0 else y[i - N:i - N + k])
        i += k
    out = y[N:N + n]
    body = bp(out, 180, 3500)
    return body * np.exp(-2.2 * np.linspace(0, 1, n))

def drum_dum(dur=0.35, f0=95):
    tt = t(dur); f = f0 * (1 + 1.2 * np.exp(-tt * 40))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-tt * 9) + 0.2 * lp(noise(dur), 400) * np.exp(-tt * 30)

def drum_tak(dur=0.12):
    tt = t(dur)
    return bp(noise(dur), 1800, 7000) * np.exp(-tt * 45) + 0.4 * np.sin(2 * np.pi * 420 * tt) * np.exp(-tt * 60)

def clap(dur=0.18):
    tt = t(dur); n = noise(dur)
    e = np.zeros_like(tt)
    for o in (0, 0.008, 0.017, 0.026):
        e += (tt >= o) * np.exp(-(tt - o).clip(0) * (60 if o < 0.02 else 18))
    return bp(n, 900, 3800) * e

def bell(freq, dur, partials=((1, 1), (2.76, .5), (5.4, .25), (8.9, .12))):
    tt = t(dur); o = np.zeros_like(tt)
    for r, a in partials:
        o += a * np.sin(2 * np.pi * freq * r * tt) * np.exp(-tt * (2.5 + r * 1.2))
    return o * env(len(tt), 0.002, curve=0)

# ---------- SFX ----------
def sizzle_loop(d=6.0):
    n = noise(d + 1)
    base = hp(n, 3000) * 0.35
    cr = np.zeros_like(n)
    for _ in range(int(d * 90)):
        i = rng.integers(0, len(n) - 400)
        cr[i:i + 300] += rng.uniform(.3, 1) * rng.uniform(-1, 1, 300) * np.exp(-np.arange(300) / 40)
    x = base * (0.8 + 0.2 * np.sin(2 * np.pi * 0.7 * t(d + 1))) + hp(cr, 2000)
    L = int(SR * d); f = int(SR * 0.5)
    out = x[:L].copy()
    out[:f] = out[:f] * np.linspace(0, 1, f) + x[L:L + f] * np.linspace(1, 0, f)
    return out

def plop():
    tt = t(0.35); f = 600 * np.exp(-tt * 12) + 120
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 14)
    splash = bp(noise(0.35), 1500, 6000) * np.exp(-tt * 22) * 0.5
    bub = np.zeros_like(tt)
    for k in range(4):
        o = 0.06 + k * 0.05; ff = rng.uniform(500, 900)
        m = tt >= o; bub[m] += 0.25 * np.sin(2 * np.pi * ff * (1 + 3 * (tt[m] - o)) * (tt[m] - o)) * np.exp(-(tt[m] - o) * 40)
    return mix(s, splash, bub)

def burn():
    tt = t(1.4)
    whoosh = lp(noise(1.4), 900) * np.sin(np.pi * np.minimum(1, tt / 1.4)) ** 0.5 * np.exp(-tt * 1.5)
    hiss = hp(noise(1.4), 4000) * np.exp(-tt * 2.5) * 0.6
    thump = drum_dum(0.4, 60) * 0.9
    return mix(thump, whoosh * 1.2, hiss)

def serve():
    x = np.zeros(int(SR * 1.3))
    for i, f in enumerate((1047, 1319, 1568, 2093)):
        place(x, bell(f, 1.0) * (0.6 if i < 3 else 0.8), i * 0.07)
    place(x, coin() * 0.6, 0.3)
    return x

def coin():
    tt = t(0.5)
    a = np.sin(2 * np.pi * 2637 * tt) + 0.6 * np.sin(2 * np.pi * 3951 * tt)
    b = np.sin(2 * np.pi * 3520 * tt) + 0.5 * np.sin(2 * np.pi * 5274 * tt)
    e = np.exp(-tt * 9)
    x = a * e; place(x, (b * e)[:int(SR * 0.4)], 0.08)
    return x

def doorbell():
    x = np.zeros(int(SR * 1.6))
    place(x, bell(784, 1.2, ((1, 1), (2, .3), (3, .15))), 0)
    place(x, bell(622, 1.3, ((1, 1), (2, .3), (3, .15))), 0.42)
    return x

def angry():
    tt = t(0.9)
    slam = drum_dum(0.5, 55) + 0.6 * lp(noise(0.5), 1200) * np.exp(-t(0.5) * 25)
    x = np.zeros_like(tt); place(x, slam, 0.25)
    # grumble: low saw with vibrato
    g = t(0.3); f = 140 + 15 * np.sin(2 * np.pi * 9 * g)
    saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
    place(x, bp(saw, 200, 1200) * np.exp(-g * 5) * 0.5, 0)
    return x

def gas_off():
    tt = t(1.2)
    hiss = hp(noise(1.2), 2500) * np.exp(-tt * 3) * 0.5
    pop = drum_dum(0.25, 70)
    down = np.sin(2 * np.pi * np.cumsum(400 * np.exp(-tt * 2) + 50) / SR) * np.exp(-tt * 2.5) * 0.4
    return mix(pop, hiss, down)

def lighter():
    tt = t(0.12)
    click = bp(noise(0.12), 2500, 8000) * np.exp(-tt * 120)
    return click

def ignite():
    tt = t(1.0)
    x = np.zeros_like(tt); place(x, lighter(), 0)
    w = lp(noise(0.9), 1400) * (1 - np.exp(-t(0.9) * 12)) * np.exp(-t(0.9) * 2.5)
    place(x, w * 1.3, 0.05)
    return x

def meow():
    d = 0.75; tt = t(d)
    f = 520 + 380 * np.sin(np.pi * np.clip(tt / d * 1.15, 0, 1)) ** 1.5 - 140 * (tt / d)
    ph = np.cumsum(f) / SR
    src = 2 * (ph % 1) - 1
    w = np.clip(tt / d, 0, 1)
    out = (bp(src, 700, 1300) * (1 - w) + bp(src, 1100, 2200) * w + 0.4 * bp(src, 2500, 3800))
    e = np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 0.6
    return out * e

def swoosh():
    d = 0.6; tt = t(d)
    n = noise(d); x = np.zeros_like(n); seg = 512
    for i in range(0, len(n) - seg, seg):
        fc = 400 + 5000 * (i / len(n))
        x[i:i + seg] = bp(n[max(0, i - 2048):i + seg], fc * 0.7, min(fc * 1.4, 18000))[-seg:]
    return x * np.sin(np.pi * tt / d)

def knock():
    x = np.zeros(int(SR * 0.9))
    for o in (0, 0.18, 0.36):
        k = drum_dum(0.15, 160) * 0.7 + bp(noise(0.15), 300, 2000) * np.exp(-t(0.15) * 50)
        place(x, k, o)
    return x

def tap(): return drum_tak(0.08) * 0.6

def tick():
    tt = t(0.05); return np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt * 150)

def fanfare():
    notes = [(587, 0), (740, .14), (880, .28), (1175, .42), (880, .62), (1175, .76)]
    x = np.zeros(int(SR * 2.2))
    for f, o in notes: place(x, pluck(f, 0.8, 0.8), o)
    place(x, pluck(1175, 1.4, 0.9) * 1.2, 0.95); place(x, pluck(587, 1.4, 0.6), 0.95)
    for o in np.arange(0, 1.6, 0.2): place(x, clap() * 0.5, o)
    place(x, drum_dum(), 0); place(x, drum_dum(), 0.95)
    return x

def fail():
    x = np.zeros(int(SR * 1.8))
    for i, f in enumerate((440, 415, 392, 294)):
        place(x, pluck(f, 0.9, 0.4) * (1.3 if i == 3 else 1), i * 0.28)
    place(x, drum_dum(0.5, 70), 0.84)
    return x

# ---------- music ----------
D, E_, F, G, A, Bb, C, C2 = 293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33  # D Hijaz
SC = [D, E_, F, G, A, Bb, C, C2]

def khaleeji_loop(bpm, bars, melody, lively=True):
    beat = 60 / bpm
    L = beat * 4 * bars
    x = np.zeros(int(SR * (L + 2)))
    # rhythm per bar (16 steps): khaleeji-style: dum on 0, tak, syncopated dum, claps 4/12
    dums = [0, 6, 10]; taks = [3, 8, 13, 15] if lively else [8]
    claps = [4, 12] + ([7, 14] if lively else [])
    step = beat / 4
    for b in range(bars):
        base = b * beat * 4
        for s in dums: place(x, drum_dum() * 0.9, base + s * step)
        for s in taks: place(x, drum_tak() * 0.5, base + s * step)
        for s in claps: place(x, clap() * (0.55 if s in (4, 12) else 0.3), base + s * step + rng.uniform(0, .006))
        # bass drone pluck
        place(x, pluck(D / 2 if b % 2 == 0 else A / 2, beat * 2, 0.3) * 0.7, base)
        place(x, pluck(A / 2 if b % 2 == 0 else D / 2, beat * 2, 0.3) * 0.5, base + beat * 2)
    # melody: list of (scale index, steps)
    pos = 0.0
    for idx, ln in melody:
        if pos >= L: break
        if idx is not None:
            f = SC[idx % 8] * (2 ** (idx // 8))
            n = pluck(f, max(0.35, ln * step * 1.6), 0.6) * 0.65
            place(x, n, pos)
            if ln >= 2:  # tremolo ornament like riqq-oud
                place(x, pluck(f, 0.25, 0.7) * 0.25, pos + step)
        pos += ln * step
    # make seamless: fold tail into head
    n = int(SR * L); out = x[:n].copy(); tail = x[n:n + int(SR * 2)]
    out[:len(tail)] += tail
    return out

MEL_PLAY = [(4, 2), (5, 1), (4, 1), (3, 2), (2, 2), (1, 1), (2, 1), (3, 2), (4, 4),
            (4, 1), (6, 1), (7, 2), (6, 1), (5, 1), (4, 2), (3, 1), (2, 1), (1, 2), (0, 4),
            (0, 1), (2, 1), (4, 2), (5, 2), (4, 1), (3, 1), (2, 2), (4, 2), (2, 2),
            (1, 2), (2, 1), (1, 1), (0, 4), (None, 4),
            (7, 2), (6, 1), (7, 1), (8, 2), (7, 2), (6, 2), (5, 2), (4, 4),
            (5, 1), (4, 1), (3, 2), (2, 2), (3, 1), (2, 1), (1, 2), (2, 2), (0, 4), (None, 4)]
MEL_LOBBY = [(0, 4), (2, 2), (3, 2), (4, 6), (None, 2), (5, 2), (4, 2), (3, 2), (2, 2), (1, 4), (0, 4), (None, 4),
             (4, 4), (5, 2), (6, 2), (7, 6), (None, 2), (6, 2), (5, 2), (4, 2), (3, 2), (2, 4), (1, 2), (0, 6), (None, 4)]

if __name__ == '__main__':
    sfx = {
        'sizzle': sizzle_loop(), 'plop': plop(), 'burn': burn(), 'serve': serve(), 'coin': coin(),
        'doorbell': doorbell(), 'angry': angry(), 'gas_off': gas_off(), 'lighter': lighter(), 'ignite': ignite(),
        'meow': meow(), 'swoosh': swoosh(), 'knock': knock(), 'tap': tap(), 'tick': tick(),
        'fanfare': fanfare(), 'fail': fail(),
    }
    for k, v in sfx.items():
        save(k, v, 0.6 if k == 'sizzle' else 0.9)
    save('music_play', khaleeji_loop(104, 8, MEL_PLAY, True), 0.8)
    save('music_fast', khaleeji_loop(124, 8, MEL_PLAY, True), 0.8)
    save('music_lobby', khaleeji_loop(84, 8, MEL_LOBBY, False), 0.75)
    print('ok', len(sfx) + 3, 'files')
