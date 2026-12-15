# موسيقى «حلبة التصادم»: إلكترو مدينة ملاهي سريع — دورة تتكرر بدون قطع
import numpy as np, sys, subprocess
from scipy.signal import butter, sosfilt
SR = 44100; BPM = 128; B = 60 / BPM
rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BARS = 16; total = BARS * 4 * B; N = int(total * SR)
L = np.zeros(N + SR * 2); R = np.zeros(N + SR * 2)
def add(sig, t, pan=0, g=1):
    i = int(t * SR); j = min(len(L), i + len(sig)); s = sig[:j - i] * g
    L[i:j] += s * np.sqrt((1 - pan) / 2); R[i:j] += s * np.sqrt((1 + pan) / 2)
def env(n, a=0.003, d=8):
    t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t * d)
def saw(f, n):
    t = np.arange(n) / SR; ph = (f * t) % 1; return 2 * ph - 1
def sq(f, n, w=0.5):
    t = np.arange(n) / SR; return np.where((f * t) % 1 < w, 1.0, -1.0)
def lp(x, fc): return sosfilt(butter(2, fc, 'low', fs=SR, output='sos'), x)
def hp(x, fc): return sosfilt(butter(2, fc, 'high', fs=SR, output='sos'), x)
def kick():
    t = np.arange(int(0.3 * SR)) / SR
    return np.sin(2 * np.pi * (48 * t + 90 * (1 - np.exp(-t * 35)) / 35)) * np.exp(-t * 11) * 1.1
def clap():
    n = int(0.2 * SR); x = rng.standard_normal(n)
    x = sosfilt(butter(2, [1000, 4000], 'band', fs=SR, output='sos'), x)
    e = env(n, 0.001, 22); e[:int(0.01*SR)] *= 1 + 0.6*np.sin(np.arange(int(0.01*SR))*0.02)
    return x * e * 0.9
def hat(o=False):
    n = int((0.18 if o else 0.05) * SR); x = hp(rng.standard_normal(n), 8000)
    return x * env(n, 0.001, 18 if o else 70) * 0.35
def bass(m, d):
    n = int(d * SR); x = lp(saw(hz(m), n) + 0.5 * sq(hz(m) / 2, n), 700)
    return x * np.minimum(1, np.arange(n) / (0.004 * SR)) * np.clip((d - np.arange(n) / SR) / 0.03, 0, 1) * 0.42
def pluck(m, d=0.22, bright=3500):
    n = int(d * SR) + 2000; x = lp(sq(hz(m), n, 0.3) + 0.6 * saw(hz(m) * 1.005, n), bright)
    return x * env(n, 0.002, 9) * 0.22
def organ(ms, d):
    n = int(d * SR); x = sum(np.sin(2*np.pi*hz(m)*np.arange(n)/SR) + 0.4*np.sin(4*np.pi*hz(m)*np.arange(n)/SR) + 0.2*np.sin(6*np.pi*hz(m)*np.arange(n)/SR) for m in ms)
    return x * env(n, 0.005, 6) * 0.09
# Am F C G  (A minor — مرح وحماسي)
CH = [(45, [57, 60, 64]), (41, [53, 57, 60]), (48, [55, 60, 64]), (43, [55, 59, 62])]
ARP = [[69, 72, 76, 72, 81, 76, 72, 76], [65, 69, 72, 69, 77, 72, 69, 72], [67, 72, 76, 72, 79, 76, 72, 76], [67, 71, 74, 71, 79, 74, 71, 74]]
LEAD = [[(0, 76, 1), (1.5, 74, .5), (2, 72, 1), (3, 69, 1)], [(0, 72, 1.5), (1.5, 74, .5), (2, 76, 2)],
        [(0, 79, 1), (1, 76, 1), (2, 72, .5), (2.5, 74, .5), (3, 76, 1)], [(0, 74, 1.5), (1.5, 71, .5), (2, 74, 1), (3, 79, 1)]]
for bar in range(BARS):
    t0 = bar * 4 * B; root, ch = CH[bar % 4]; sec = bar // 4
    for b in range(4):
        add(kick(), t0 + b * B, 0, 0.9)
        if b in (1, 3): add(clap(), t0 + b * B, 0.05, 0.55)
        add(hat(b == 3), t0 + b * B + B / 2, 0.3, 1)
        add(hat(), t0 + b * B + B * 0.25, -0.3, 0.5); add(hat(), t0 + b * B + B * 0.75, -0.3, 0.5)
        # bass offbeat pump
        add(bass(root, B * 0.42), t0 + b * B + B / 2, 0, 1)
        add(bass(root + 12 if b == 3 else root, B * 0.2), t0 + b * B + B * 0.0 + B*0.02, 0, 0.5)
    for k, m in enumerate(ARP[bar % 4]):
        add(pluck(m + (12 if sec == 3 else 0), 0.2, 2500 + sec * 900), t0 + k * B / 2, (-0.4 if k % 2 else 0.4), 0.9 if sec else 0.6)
    if sec >= 1:
        for s in (0, 2): add(organ(ch, B * 1.6), t0 + s * B + B / 2, 0, 1)
    if sec in (2, 3):
        for (bt, m, d) in LEAD[bar % 4]:
            add(pluck(m + 12, d * B * 0.9, 5000) * 1.3, t0 + bt * B, 0, 1)
            add(pluck(m, d * B * 0.9, 3000) * 0.8, t0 + bt * B + 0.012, 0.2, 1)
# loop: fold the tail into the start
tail = len(L) - N
L[:tail] += L[N:]; R[:tail] += R[N:]; L = L[:N]; R = R[:N]
st = np.stack([L, R], 1); st = np.tanh(st / np.abs(st).max() * 1.3) * 0.85
out = sys.argv[1]
pcm = (st * 32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact',
                '-b:a', '128k', out], input=pcm, check=True)
