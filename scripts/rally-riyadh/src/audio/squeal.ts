/** صرير الكفرات على الأسفلت: تسجيل حقيقي (assets/audio/skid.mp3)، صوت للمحور الخلفي وصوت للأمامي.
 *  القوة والحدّة من انزلاق كل كفر ووزنه، فالإعادة تسمع نفس التفحيط. الرمل يسكته والمطر يكتمه. */
import type { CarState, WheelState } from '../types';
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** سرعة احتكاك الكفر بالأرض، م/ث. المقفول بالهاند بريك يصرخ من أول لحظة */
const rub = (w: WheelState) => Math.hypot(w.slipLat, Math.max(0, Math.abs(w.slipLong) - 5) * (w.slipLong < 0 ? .58 : .85));
/** محور: كم يصرخ ٠ … ١، وسرعة احتكاكه */
export function axle(a: WheelState, b: WheelState): [number, number] { let k = 0, s = 0, all = 1e-6; for (const w of [a, b]) { if (!w.contact || w.load < 200) continue; const r = rub(w), q = sst(2.8, 7.6, r) * clamp(w.load / 4800, 0, 1.4) * (1 - clamp(w.soft * 2.2, 0, 1)) * (1 - .65 * sst(.0004, .003, w.water)); k += q; s += r * w.load; all += w.load; } return [clamp(k * .55, 0, 1), s / all]; }

interface Voice { src: AudioBufferSourceNode; ring: BiquadFilterNode; low: BiquadFilterNode; gain: GainNode }
export class Squeal {
  private file: Uint8Array | null = null; private c: BaseAudioContext | null = null; private out!: GainNode; private pan!: StereoPannerNode; private voices: Voice[] = []; private live = false;
  /** ملف التسجيل */ give(b: Uint8Array) { this.file = b; if (this.c && !this.live) this.start(this.c); }   // اللاعب ممكن يضغط قبل ما يوصل التسجيل
  private build(c: BaseAudioContext) {
    this.c = c; this.voices = []; this.live = false; this.out = c.createGain(); this.pan = c.createStereoPanner(); this.out.connect(this.pan).connect(c.destination); this.start(c);
  }
  private start(c: BaseAudioContext) {
    if (!this.file?.length) return;
    c.decodeAudioData(this.file.slice().buffer).then(b => {
      if (this.c !== c || this.live) return; const loop = seamless(b), a = c.createBuffer(1, loop.length, b.sampleRate); a.copyToChannel(loop, 0);
      for (const at of [0, .47]) { const src = c.createBufferSource(), ring = c.createBiquadFilter(), low = c.createBiquadFilter(), gain = c.createGain(); src.buffer = a; src.loop = true; ring.type = 'peaking'; ring.Q.value = 2.2; ring.gain.value = 5; ring.frequency.value = 1150; low.type = 'lowpass'; low.Q.value = .4; low.frequency.value = 3000; gain.gain.value = 0; src.connect(ring).connect(low).connect(gain).connect(this.out); src.start(0, at * a.duration); this.voices.push({ src, ring, low, gain }); } this.live = true;
    }).catch(e => console.warn('squeal:', String(e)));
  }
  /** للتسجيل */ ready(c: BaseAudioContext) { if (this.c !== c) this.build(c); return this.pan; }
  hush() { if (this.live) for (const v of this.voices) v.gain.gain.setTargetAtTime(0, this.c!.currentTime, .03); }
  /** m = الكاميرا، inside = من داخل السيارة، wet = المطر ٠ … ١ */
  update(c: BaseAudioContext | null, m: ArrayLike<number>, car: CarState, inside: boolean, wet: number, volume: number) {
    if (!c) return; if (this.c !== c) this.build(c); if (!this.live) return; const t = c.currentTime, w = car.wheels, dx = car.x - m[12], dy = car.y - m[13], l = Math.hypot(dx, dy, car.z - m[14]) || 1, far = 1 / (1 + (Math.max(0, l - 6) / 24) ** 1.35), dry = 1 - .7 * clamp(wet, 0, 1);
    this.pan.pan.setTargetAtTime(clamp((dx * m[0] + dy * m[1]) / l, -.7, .7) * .8, t, .06);
    [axle(w[2], w[3]), axle(w[0], w[1])].forEach(([k, s], i) => {
      const v = this.voices[i], loud = k * dry, up = loud > v.gain.gain.value; // يصرخ بسرعة ويهدأ على مهله، ونبرته ترتجف مع الشاص
      const shake = 1 + .025 * Math.sin(t * 11.3 + i * 2) * Math.sin(t * 4.1) + .018 * Math.sin(t * 23.7 + i), rate = (.80 + .30 * sst(4, 22, s)) * (i ? 1.13 : 1) * shake;
      v.gain.gain.setTargetAtTime(volume * loud * far * (i ? .40 : .68) * (inside ? .55 : 1), t, up ? .010 : .08); v.src.playbackRate.setTargetAtTime(rate, t, .03); v.ring.frequency.setTargetAtTime(1150 * rate, t, .05); v.low.frequency.setTargetAtTime((1700 + 5200 * loud) * (inside ? .5 : 1) * (.45 + .55 * far), t, .06);
    });
  }
}
/** آخره يذوب في أوله، فما تنسمع القطعة */
export function seamless(b: { length: number; sampleRate: number; numberOfChannels: number; getChannelData(k: number): Float32Array }): Float32Array<ArrayBuffer> {
  const skip = Math.round(.06 * b.sampleRate), n = b.length - 2 * skip, x = new Float32Array(n); for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) x[i] += d[i + skip] / b.numberOfChannels; } const m = Math.round(.35 * b.sampleRate), o = x.slice(0, n - m); let q = 0; for (let i = 0; i < m; i++) { const u = i / m; o[i] = x[i] * Math.sqrt(u) + x[n - m + i] * Math.sqrt(1 - u); } for (const v of o) q += v * v; q = Math.sqrt(q / o.length) || 1; for (let i = 0; i < o.length; i++) o[i] *= .22 / q; return o;
}
