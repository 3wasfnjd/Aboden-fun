# موسيقى هادئة للسوليتير: هارب + بيانو كهربائي ناعم + وسادة أوتار + باص، مع صدى
import numpy as np, sys, subprocess
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100; BPM = 64; B = 60 / BPM
rng = np.random.default_rng(7)
def hz(m): return 440 * 2 ** ((m - 69) / 12)

CH = [  # (bass, arp, pad, melody)
  (38, [50,57,60,62,64,65,69,64], [57,60,64,65]),   # Dm9
  (34, [46,53,57,62,65,69,65,62], [57,62,65,69]),   # Bbmaj7
  (31, [43,50,53,57,58,62,58,57], [53,57,58,62]),   # Gm9
  (27, [39,46,50,55,57,62,57,55], [55,57,62,58]),   # Ebmaj7#11
]
MEL = [
  [(0,69,1.5),(1.5,72,.5),(2,74,2.5),(5,76,1),(6,74,2)],
  [(0,77,3),(3,76,1),(4,74,2),(6,69,2)],
  [(0,70,1.5),(1.5,69,.5),(2,67,2),(4,65,1),(5,67,1),(6,69,2)],
  [(0,67,2),(2,69,1),(3,70,1),(4,69,4)],
]
REPS = 4; SEG = 8 * B
total = REPS * 4 * SEG + 7
N = int(total * SR)
L = np.zeros(N); R = np.zeros(N)

def add(sig, t, pan=0.0, gain=1.0):
    i = int(t * SR); j = min(N, i + len(sig)); s = sig[:j - i] * gain
    L[i:j] += s * np.sqrt((1 - pan) / 2); R[i:j] += s * np.sqrt((1 + pan) / 2)

def harp(m, dur=3.2, bright=1.0):
    f = hz(m); t = np.arange(int(dur * SR)) / SR; out = np.zeros_like(t)
    for n in range(1, 9):
        fn = f * n * (1 + 0.0004 * n * n)
        if fn > 9000: break
        a = (1 / n ** 1.6) * (bright if n > 2 else 1)
        out += a * np.sin(2 * np.pi * fn * t + rng.random()) * np.exp(-t * (1.3 + 0.9 * n))
    att = np.minimum(1, t / 0.004)
    return out * att

def epiano(m, dur):
    f = hz(m); d = dur + 2.5; t = np.arange(int(d * SR)) / SR
    idx = 1.4 * np.exp(-t * 3) + 0.25
    env = np.exp(-t * 0.9) * np.minimum(1, t / 0.006)
    rel = np.clip(1 - (t - dur) / 1.2, 0, 1)
    s = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t))
    s += 0.08 * np.sin(2 * np.pi * f * 7.02 * t) * np.exp(-t * 12)
    return s * env * rel

def oud(m, dur):
    f = hz(m); d = dur + 1.5; t = np.arange(int(d * SR)) / SR; out = np.zeros_like(t)
    for n in range(1, 12):
        fn = f * n
        if fn > 10000: break
        a = (1 / n) * (1 - 0.5 * np.cos(n * 1.1))
        out += a * np.sin(2 * np.pi * fn * t) * np.exp(-t * (2.2 + 1.1 * n))
    rel = np.clip(1 - (t - dur) / 0.6, 0, 1)
    return out * rel * np.minimum(1, t / 0.003)

def pad(notes, dur):
    d = dur + 3; t = np.arange(int(d * SR)) / SR; out = np.zeros_like(t)
    for m in notes:
        f = hz(m)
        for det in (-0.12, 0, 0.13):
            ff = f * 2 ** (det / 12)
            out += np.sin(2 * np.pi * ff * t + rng.random() * 6) + 0.18 * np.sin(4 * np.pi * ff * t)
    env = np.minimum(1, t / 2.2) * np.clip(1 - (t - dur) / 3, 0, 1)
    env *= 1 + 0.15 * np.sin(2 * np.pi * 0.12 * t)
    return out * env / (len(notes) * 3)

def bass(m, dur):
    f = hz(m); d = dur + 1; t = np.arange(int(d * SR)) / SR
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    env = np.minimum(1, t / 0.05) * np.exp(-t * 0.35) * np.clip(1 - (t - dur) / 0.8, 0, 1)
    return s * env

for r in range(REPS):
    for c in range(4):
        t0 = 0.5 + (r * 4 + c) * SEG
        b, arp, pd = CH[c]
        last = (r == REPS - 1 and c == 3)
        add(pad(pd, SEG + (4 if last else 0)), t0, 0, 0.22)
        if r in (1, 2) or (r == 3 and c < 2):
            add(bass(b, SEG * 0.95), t0, 0, 0.30)
        n8 = 8 if last else 16
        for k in range(n8):
            m = arp[k % 8] + (12 if (r == 2 and k % 4 == 3) else 0)
            vel = 0.55 + 0.25 * (k % 4 == 0) + rng.random() * 0.08
            swing = 0.012 * (k % 2)
            add(harp(m), t0 + k * B / 2 + swing, -0.5 + (k % 8) / 7, 0.17 * vel)
        if last:
            add(harp(arp[0] + 12, 6), t0 + 4 * B, 0.2, 0.15)
        if r in (1, 2):
            inst = epiano if r == 1 else oud
            for (bt, m, du) in MEL[c]:
                hum = rng.random() * 0.02
                add(inst(m - (0 if r == 1 else 12), du * B), t0 + bt * B + hum, 0.15, 0.20 if r == 1 else 0.26)

# صدى ستيريو
ir_n = int(3.6 * SR); ti = np.arange(ir_n) / SR
sos = butter(2, 4500, 'low', fs=SR, output='sos')
def ir():
    x = rng.standard_normal(ir_n) * np.exp(-ti * 1.9); x = sosfilt(sos, x); x[:int(.02 * SR)] = 0; return x / np.sqrt((x ** 2).sum())
wl = fftconvolve(L, ir())[:N]; wr = fftconvolve(R, ir())[:N]
hp = butter(1, 120, 'high', fs=SR, output='sos')
wl = sosfilt(hp, wl); wr = sosfilt(hp, wr)
OL = L * 0.8 + wl * 0.55; OR = R * 0.8 + wr * 0.55
# fade
fi = int(1.5 * SR); fo = int(6 * SR)
for X in (OL, OR):
    X[:fi] *= np.linspace(0, 1, fi); X[-fo:] *= np.linspace(1, 0, fo) ** 1.5
st = np.stack([OL, OR], 1); st = np.tanh(st / np.abs(st).max() * 1.1) * 0.82
pcm = (st * 32767).astype('<i2').tobytes()
out = sys.argv[1]
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-',
  '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libmp3lame', '-b:a', '112k', '-write_xing', '1', '-id3v2_version', '0', out], input=pcm, check=True)
print('dur', N / SR)
