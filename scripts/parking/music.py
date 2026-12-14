# موسيقى «زحمة الألعاب»: ماريمبا وأجراس صغيرة وباص مرح — خفيفة ومرحة
import numpy as np, sys, subprocess
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100; BPM = 112; B = 60 / BPM
rng = np.random.default_rng(3)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BARS = 16; total = BARS * 4 * B + 3; N = int(total * SR)
L = np.zeros(N); R = np.zeros(N)
def add(sig, t, pan=0, g=1):
    i = int(t * SR); j = min(N, i + len(sig)); s = sig[:j - i] * g
    L[i:j] += s * np.sqrt((1 - pan) / 2); R[i:j] += s * np.sqrt((1 + pan) / 2)
def marimba(m, d=0.9):
    f = hz(m); t = np.arange(int(d * SR)) / SR
    s = np.sin(2*np.pi*f*t) * np.exp(-t*7) + 0.35*np.sin(2*np.pi*f*3.98*t)*np.exp(-t*30) + 0.12*np.sin(2*np.pi*f*9.9*t)*np.exp(-t*60)
    return s * np.minimum(1, t/0.002)
def bell(m, d=1.4):
    f = hz(m); t = np.arange(int(d * SR)) / SR
    s = np.sin(2*np.pi*f*t + 1.2*np.exp(-t*6)*np.sin(2*np.pi*f*3.5*t)) * np.exp(-t*3.2)
    return s * np.minimum(1, t/0.002)
def bass(m, d):
    f = hz(m); t = np.arange(int((d+0.1) * SR)) / SR
    s = np.sin(2*np.pi*f*t) + 0.3*np.sin(4*np.pi*f*t)
    return s * np.minimum(1, t/0.01) * np.exp(-t*2.5) * np.clip(1-(t-d)/0.1, 0, 1)
def shaker():
    t = np.arange(int(0.07*SR))/SR; n = rng.standard_normal(len(t))
    n = sosfilt(butter(2, 6000, 'high', fs=SR, output='sos'), n)
    return n * np.exp(-t*60)
def kick():
    t = np.arange(int(0.25*SR))/SR
    return np.sin(2*np.pi*(55*t + 60*(1-np.exp(-t*30))/30)) * np.exp(-t*14)
def clap():
    t = np.arange(int(0.18*SR))/SR; n = rng.standard_normal(len(t))
    n = sosfilt(butter(2, [900, 3000], 'band', fs=SR, output='sos'), n)
    return n * np.exp(-t*25)
# C major: C  Am  F  G
CH = [(48, [60,64,67,72]), (45, [57,60,64,69]), (41, [53,57,60,65]), (43, [55,59,62,67])]
MEL = [[(0,72),(1,76),(1.5,74),(2,72),(3,67)], [(0,69),(1,72),(2,76),(2.5,74),(3,72)],
       [(0,77),(1,76),(1.5,74),(2,72),(3,69)], [(0,71),(1,74),(2,79),(3,77),(3.5,74)]]
for bar in range(BARS):
    t0 = 0.3 + bar * 4 * B; b, ch = CH[bar % 4]; sec = bar // 4
    # باص مرح
    for k, (bt, dm) in enumerate([(0, 0), (1.5, 0), (2, 7), (3, 12)]):
        add(bass(b + dm, B * 0.45), t0 + bt * B, 0, 0.32)
    # ماريمبا: أربيج
    for k in range(8):
        add(marimba(ch[(k * 2 + bar) % 4] + (12 if k % 4 == 3 else 0)), t0 + k * B / 2 + 0.006 * (k % 2), -0.4 + 0.8 * (k % 2), 0.16)
    if sec in (1, 2):
        for bt, m in MEL[bar % 4]:
            add(bell(m + (0 if sec == 1 else 12)), t0 + bt * B, 0.2, 0.16 if sec == 1 else 0.11)
    if sec >= 1:
        for q in range(4): add(kick(), t0 + q * B, 0, 0.35)
        for q in (1, 3): add(clap(), t0 + q * B, 0.1, 0.12)
    for q in range(8): add(shaker(), t0 + q * B / 2, 0.5, 0.05 + 0.03 * (q % 2))
ir_n = int(1.4 * SR); ti = np.arange(ir_n) / SR
def ir():
    x = rng.standard_normal(ir_n) * np.exp(-ti * 4); x = sosfilt(butter(2, 5000, 'low', fs=SR, output='sos'), x); return x / np.sqrt((x**2).sum())
wl = fftconvolve(L, ir())[:N]; wr = fftconvolve(R, ir())[:N]
OL = L + wl * 0.25; OR = R + wr * 0.25
fi = int(0.05 * SR); fo = int(2.5 * SR)
for X in (OL, OR): X[:fi] *= np.linspace(0, 1, fi); X[-fo:] *= np.linspace(1, 0, fo)
st = np.stack([OL, OR], 1); st = np.tanh(st / np.abs(st).max() * 1.15) * 0.85
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
  '-c:a', 'libmp3lame', '-b:a', '112k', '-id3v2_version', '0', sys.argv[1]], input=(st * 32767).astype('<i2').tobytes(), check=True)
print('dur', N / SR)
