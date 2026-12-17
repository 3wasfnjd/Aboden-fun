# موسيقى «وش هذا؟»: جاز تحقيق هادي (باص ماشي، فرشاة طبول، بيانو كهربائي) — دورة بدون قطع
import numpy as np, sys, subprocess
from scipy.signal import butter, sosfilt
SR = 44100; BPM = 96; B = 60 / BPM
rng = np.random.default_rng(3)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BARS = 16; N = int(BARS * 4 * B * SR)
L = np.zeros(N + SR * 3); R = np.zeros(N + SR * 3)
def add(sig, t, pan=0, g=1):
    i = int(t * SR); j = min(len(L), i + len(sig)); s = sig[:j - i] * g
    L[i:j] += s * np.sqrt((1 - pan) / 2); R[i:j] += s * np.sqrt((1 + pan) / 2)
def lp(x, fc): return sosfilt(butter(2, fc, 'low', fs=SR, output='sos'), x)
def hp(x, fc): return sosfilt(butter(2, fc, 'high', fs=SR, output='sos'), x)
def bass(m, d):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    x = np.sin(2*np.pi*f*t) + 0.35*np.sin(4*np.pi*f*t) + 0.1*np.sin(6*np.pi*f*t)
    e = np.minimum(1, t/0.01) * np.exp(-t*3.2)
    return x * e * 0.5
def epiano(ms, d, vel=1):
    n = int(d * SR) + int(0.8*SR); t = np.arange(n) / SR; out = np.zeros(n)
    for m in ms:
        f = hz(m)
        out += (np.sin(2*np.pi*f*t + 0.8*np.sin(2*np.pi*f*t)*np.exp(-t*4)) ) * np.exp(-t*1.6)
    trem = 1 + 0.15*np.sin(2*np.pi*4.5*t)
    return lp(out*trem, 3000) * 0.07 * vel
def brush(d=0.25, g=0.12):
    n = int(d*SR); x = hp(rng.standard_normal(n), 2500)
    return x * np.exp(-np.arange(n)/SR*14) * g
def kick():
    t = np.arange(int(0.25*SR))/SR
    return np.sin(2*np.pi*(55*t + 40*(1-np.exp(-t*30))/30)) * np.exp(-t*12) * 0.5
def ride():
    n = int(0.6*SR); t = np.arange(n)/SR
    x = hp(rng.standard_normal(n), 6000) * 0.3 + sum(np.sin(2*np.pi*f*t) for f in (3170, 4400, 5230)) * 0.05
    return x * np.exp(-t*5) * 0.18
def vib(m, d):
    n = int(d*SR) + int(0.5*SR); t = np.arange(n)/SR; f = hz(m)
    x = (np.sin(2*np.pi*f*t) + 0.25*np.sin(2*np.pi*4*f*t)*np.exp(-t*6)) * np.exp(-t*2.2) * (1 + 0.2*np.sin(2*np.pi*5*t))
    return x * 0.09
# Dm9 - G13 - Cmaj9 - A7b9  (ii-V-I مع دوران)
CH = [(50, [53, 57, 60, 64]), (43, [53, 57, 59, 64]), (48, [52, 55, 59, 62]), (45, [55, 58, 61, 64])]
WALK = [[50, 53, 57, 55], [43, 47, 50, 49], [48, 52, 55, 57], [45, 49, 52, 51]]
MEL = [[(0, 69, 1.5), (2, 72, .5), (2.5, 71, .5), (3, 69, 1)], [(0.5, 67, 1), (2, 65, 2)],
       [(0, 64, 1), (1, 67, .5), (1.5, 71, 1.5), (3.5, 69, .5)], [(0, 70, 1.5), (2, 69, 1), (3, 67, 1)]]
for bar in range(BARS):
    t0 = bar*4*B; root, ch = CH[bar % 4]; sec = bar // 4
    for b in range(4):
        add(bass(WALK[bar % 4][b], B*0.95), t0 + b*B, -0.1, 1)
        add(ride(), t0 + b*B, 0.35, 1)
        if b % 2: add(ride(), t0 + b*B + B*0.66, 0.35, 0.6)
        add(brush(0.3, 0.07 if b % 2 == 0 else 0.11), t0 + b*B, 0.2, 1)
        if b == 0 and sec >= 1: add(kick(), t0, 0, 1)
    add(epiano(ch, B*1.4), t0 + B*0.0, -0.25, 1); add(epiano(ch, B*0.8, 0.7), t0 + B*2.66, -0.25, 1)
    if sec in (1, 3):
        for bt, m, d in MEL[bar % 4]: add(vib(m + 12, d*B), t0 + bt*B, 0.3, 1)
tail = len(L) - N; L[:tail] += L[N:]; R[:tail] += R[N:]; L = L[:N]; R = R[:N]
st = np.stack([L, R], 1); st = np.tanh(st/np.abs(st).max()*1.1)*0.8
pcm = (st*32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-b:a', '112k', sys.argv[1]], input=pcm, check=True)
