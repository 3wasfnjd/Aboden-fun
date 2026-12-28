/** طلقات الدوريات: فرقعة ودوي وصدى يبعد، ورنّة الصاج أو القزاز لما تصيب، وصفير لما تخطي. كلها محسوبة هنا بدون ملفات. */
export type Hit = '' | 'body' | 'glass' | 'tyre';
const RATE = 32000;
type Clip = Float32Array<ArrayBuffer>;
function maker(seed: number) { let s = seed; return () => { s = Math.imul(s, 1664525) + 1013904223 | 0; return s / 2147483648; }; }
/** يصفّي ضجيج بمرشح رنان: f تردد، q حدّة */
function band(seed: number, n: number, f: (t: number) => number, q: number) { const r = maker(seed), o = new Float32Array(n); let l = 0, b = 0; for (let i = 0; i < n; i++) { const k = 2 * Math.sin(Math.PI * Math.min(f(i / RATE), RATE / 6.5) / RATE); l += k * b; const h = r() - l - b / q; b += k * h; o[i] = b; } return o; }
function blast(seed: number): Clip {
  const n = Math.round(1.25 * RATE), o = new Float32Array(n), crack = band(seed, n, () => 3400, .8), body = band(seed + 9, n, t => 900 * Math.exp(-t * 14) + 260, 1.1), tail = band(seed + 21, n, t => 700 * Math.exp(-t * 3) + 160, .7); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / RATE; p += 2 * Math.PI * (52 + 120 * Math.exp(-t * 38)) / RATE; const up = Math.min(1, t / .0006); o[i] = Math.tanh(up * (crack[i] * 2.6 * Math.exp(-t * 95) + body[i] * 2.4 * Math.exp(-t * 24) + Math.sin(p) * 1.1 * Math.exp(-t * 20) + tail[i] * .34 * Math.exp(-t * 5.2)) * 1.5); }
  // ارتداد من الأرض والمباني
  for (const [s, g] of [[.083, .16], [.171, .10], [.29, .06]]) { const d = Math.round(s * RATE); for (let i = n - 1; i >= d; i--) o[i] += o[i - d] * g; } return fade(o);
}
function fade(o: Clip): Clip { const m = Math.round(.06 * RATE); for (let i = 0; i < m; i++) o[o.length - 1 - i] *= i / m; let top = 0; for (const x of o) top = Math.max(top, Math.abs(x)); for (let i = 0; i < o.length; i++) o[i] /= top || 1; return o; }
/** رنّة صاج: ترددات مو متناسقة مع نقرة */
function metal(): Clip { const n = Math.round(.42 * RATE), o = new Float32Array(n), k = band(3, n, () => 2600, 1); for (let i = 0; i < n; i++) { const t = i / RATE; let s = k[i] * 2.2 * Math.exp(-t * 120); for (const [f, g, d] of [[412, .5, 18], [873, .42, 24], [1390, .34, 30], [2210, .26, 42], [3480, .16, 60]]) s += g * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * d); o[i] = s; } return fade(o); }
function glass(): Clip { const n = Math.round(.5 * RATE), o = new Float32Array(n), r = maker(5); const k = band(8, n, () => 4600, 1.4); for (let i = 0; i < n; i++) o[i] = k[i] * 1.6 * Math.exp(-i / RATE * 60); for (let j = 0; j < 16; j++) { const at = Math.round((.01 + .22 * Math.abs(r()) ** 1.6) * RATE), f = 2600 + 3200 * Math.abs(r()), g = .28 * Math.abs(r()) + .06; for (let i = at; i < n; i++) { const t = (i - at) / RATE; o[i] += g * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 46); } } return fade(o); }
function pop(): Clip { const n = Math.round(.7 * RATE), o = new Float32Array(n), a = band(11, n, () => 520, .8), h = band(12, n, t => 3200 - 2400 * Math.min(1, t / .6), .9); for (let i = 0; i < n; i++) { const t = i / RATE; o[i] = Math.tanh(a[i] * 5 * Math.exp(-t * 30) + h[i] * .5 * Math.exp(-t * 5)); } return fade(o); }
function whizz(): Clip { const n = Math.round(.24 * RATE), o = band(14, n, t => 4200 - 9000 * t, 6) as Clip; for (let i = 0; i < n; i++) { const t = i / RATE; o[i] *= Math.sin(Math.PI * Math.min(1, t / .24)) ** 2; } return fade(o); }

export class Gun {
  private c: BaseAudioContext | null = null; private out!: GainNode; private bank: Record<string, AudioBuffer[]> = {}; private raw: Record<string, Clip[]> | null = null; private turn = 0;
  /** يتجهز مع التحميل */ prepare() { this.raw ??= { shot: [blast(41), blast(97), blast(163)], body: [metal()], glass: [glass()], tyre: [pop()], miss: [whizz()] }; }
  private build(c: BaseAudioContext) { this.c = c; this.prepare(); this.out = c.createGain(); this.out.connect(c.destination); for (const [k, L] of Object.entries(this.raw!)) this.bank[k] = L.map(x => { const b = c.createBuffer(1, x.length, RATE); b.copyToChannel(x, 0); return b; }); }
  /** للتسجيل */ ready(c: BaseAudioContext) { if (this.c !== c) this.build(c); return this.out; }
  /** يسكت على طول وقت الإيقاف */ hush() { if (this.c) this.out.gain.setTargetAtTime(0, this.c.currentTime, .02); }
  private play(kind: string, gain: number, pan: number, cut: number, late: number, rate: number) { const c = this.c!, L = this.bank[kind], s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = L[this.turn++ % L.length]; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .4; g.gain.value = gain; p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(this.out); s.start(c.currentTime + late); s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); p.disconnect(); }; }
  /** m = الكاميرا، (x, y) = الدورية. اللي ترمي وراك ينسمع صوتها مكتوم شوي من ورا */
  fire(c: BaseAudioContext | null, m: ArrayLike<number>, x: number, y: number, hit: Hit, volume: number) {
    if (!c || volume <= 0) return; if (this.c !== c) this.build(c); this.out.gain.cancelScheduledValues(c.currentTime); this.out.gain.setTargetAtTime(1, c.currentTime, .005); const dx = x - m[12], dy = y - m[13], l = Math.hypot(dx, dy) || 1, side = Math.max(-.7, Math.min(.7, (dx * m[0] + dy * m[1]) / l)), front = -(dx * m[8] + dy * m[9]) / l, late = Math.min(.12, l / 343), v = .94 + .12 * Math.random();
    this.play('shot', volume * .62 / (1 + (l / 38) ** 1.3), side, (front < 0 ? 5200 : 9000) / (1 + l / 70), late, v); this.play(hit || 'miss', volume * (hit === 'tyre' ? .55 : hit ? .42 : .14), hit ? 0 : side * .5, 9000, 0, .92 + .16 * Math.random());
  }
}
