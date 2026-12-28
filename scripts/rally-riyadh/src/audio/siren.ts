/** صفارة الدوريات السعودية: 16 ثانية تدور بدون قطعة. مبنية نغمة نغمة على تسجيل حقيقي لدوريات الرياض: ونّة طويلة، نبضات متقطعة، بوق غليظ، ثم نزلات سريعة. */
export interface Heard { x: number; y: number; vx: number; vy: number }
const LONG = 16;
/** ثانية، تردد. كل سطر صوت واحد متصل: [نوعه: 1 حاد مثل السماعة، 0 ناعم] */
const TUNES: [number, number[]][] = [
  [1, [0, 958, .2, 980, .4, 1000, .7, 1012, .85, 1000, 1, 947, 1.2, 861, 1.4, 797, 1.6, 752, 1.8, 700, 2, 646, 2.2, 593, 2.4, 560, 2.62, 528]],
  [.25, [6.03, 520, 6.2, 1600, 6.4, 1486, 6.6, 1389, 6.8, 1303, 7, 1190, 7.2, 1087, 7.4, 947, 7.6, 829, 7.8, 721, 8, 620, 8.2, 581, 8.6, 540]],
  [.25, [10.83, 520, 10.93, 1590, 11, 1561, 11.2, 1497, 11.4, 1400, 11.6, 1303, 11.8, 1206, 12, 1087, 12.2, 958, 12.4, 840, 12.6, 721, 12.75, 660]],
  [.25, [12.98, 520, 13.1, 1610, 13.2, 1593, 13.4, 1518, 13.6, 1443, 13.8, 1346, 14, 1238, 14.2, 1130, 14.4, 1012, 14.6, 883, 14.8, 743, 14.95, 640]],
  [1, [14.98, 590, 15.2, 775, 15.4, 851, 15.6, 890, 15.8, 937, 16, 958]]];
/** نبضات: من، إلى */ const BEATS = [[2.62, 3.45], [3.68, 3.8], [3.98, 4.28], [8.3, 10.25]], COMB = [614, .5, 818, 1, 1023, 1, 1227, .85, 1367, .3, 1916, .2, 2326, .12];
/** البوق الغليظ */ const HORNS = [[4.3, 5.35], [6.95, 7.6], [9.65, 10.6], [12.2, 12.5]];

/** الصوت كامل بمعدل rate */
export function score(rate: number): Float32Array<ArrayBuffer> {
  const n = LONG * rate, dry = new Float32Array(n), W = 2 * Math.PI / rate, ramp = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); let first = 0;
  for (const [hard, q] of TUNES) {
    const a = q[0], b = q[q.length - 2], i0 = Math.round(a * rate), i1 = Math.round(b * rate), open = a === 0, shut = b === LONG; let p = 0, k = 0, fix = 0; const f = (t: number) => { while (k < q.length - 4 && t > q[k + 2]) k += 2; const u = (t - q[k]) / (q[k + 2] - q[k]); return q[k + 1] + (q[k + 3] - q[k + 1]) * Math.min(1, u); };
    if (shut) { let all = 0; for (let i = i0; i < i1; i++) all += W * f(i / rate); fix = (first - all % (2 * Math.PI)) / (i1 - i0); k = 0; }      // آخر الصوت يلحم مع أوله
    for (let i = i0; i < i1; i++) { const t = i / rate, e = (open ? 1 : ramp((t - a) / .05)) * (shut ? 1 : ramp((b - t) / .16)); p += W * f(t) + fix; dry[i] += e * .62 * (Math.sin(p) + (.05 + .20 * hard) * Math.sin(3 * p) + .10 * hard * Math.sin(5 * p) + .05 * hard * Math.sin(7 * p) + .05 * Math.sin(2 * p)); }
  }
  for (const [a, b] of BEATS) for (let i = Math.round(a * rate); i < b * rate; i++) { const t = i / rate, u = (t - a) % .158, e = ramp(u / .012) * ramp((.112 - u) / .03) * ramp((b - t) / .02); if (e <= 0) continue; let s = 0; for (let k = 0; k < COMB.length; k += 2) s += COMB[k + 1] * Math.sin(W * COMB[k] * i); dry[i] += e * .23 * s; }
  for (const [a, b] of HORNS) for (let i = Math.round(a * rate); i < b * rate; i++) { const t = i / rate, e = ramp((t - a) / .04) * ramp((b - t) / .09); let s = 0; for (let h = 1; h < 16; h += 2) s += Math.sin(W * 64.6 * h * i) / h ** .75; dry[i] += e * .20 * s; }
  // صدى الشارع: يخفف حدته، ويلف مع الدورة فما تنسمع قطعة
  const out = new Float32Array(n); let low = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const w = (s: number) => dry[(i - Math.round(s * rate) + n) % n]; low += .35 * (.17 * w(.071) + .11 * w(.133) + .07 * w(.247) - low); out[i] = (dry[i] + low) * .6; }
  return out;
}

export class Siren {
  private c: BaseAudioContext | null = null; private src!: AudioBufferSourceNode; private gain!: GainNode; private pan!: StereoPannerNode; private low!: BiquadFilterNode;
  private tune: Float32Array<ArrayBuffer> | null = null;
  /** يتجهز مع التحميل حتى ما يقطع اللعب أول ما تجي الدورية */
  prepare() { this.tune ??= score(24000); }
  /** للتسجيل */ get out(): AudioNode | null { return this.c ? this.pan : null; }
  /** تجهز قبل التسجيل حتى تدخل فيه لو جت الدورية بعده */ ready(c: BaseAudioContext) { if (this.c !== c) this.build(c); return this.pan; }
  hush() { if (this.c) this.gain.gain.setTargetAtTime(0, this.c.currentTime, .08); }
  /** تُربط بمخرج الجوال مباشرة: عقدة صوت المحرك مصدر بلا مدخل، والصوت الذي يدخلها يضيع */
  build(c: BaseAudioContext) {
    this.c = c; this.prepare(); const b = c.createBuffer(1, LONG * 24000, 24000); b.copyToChannel(this.tune!, 0); this.src = c.createBufferSource(); this.src.buffer = b; this.src.loop = true;
    this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.Q.value = .5; this.low.frequency.value = 3600; this.gain = c.createGain(); this.gain.gain.value = 0; this.pan = c.createStereoPanner(); this.src.connect(this.low).connect(this.gain).connect(this.pan).connect(c.destination); this.src.start();
  }
  /** m = مصفوفة الكاميرا، near = أقرب دورية شغالة */
  update(c: BaseAudioContext | null, m: ArrayLike<number>, near: Heard | null, volume: number) {
    if (!c) return; if (this.c !== c) { if (!near) return; this.build(c); } const t = c.currentTime; if (!near) { this.gain.gain.setTargetAtTime(0, t, .25); return; }
    const dx = near.x - m[12], dy = near.y - m[13], l = Math.hypot(dx, dy) || 1, side = (dx * m[0] + dy * m[1]) / l, to = -(near.vx * dx + near.vy * dy) / l;
    this.gain.gain.setTargetAtTime(volume * .7 / (1 + (l / 45) ** 1.5), t, .15); this.pan.pan.setTargetAtTime(Math.max(-.6, Math.min(.6, side * .6)), t, .1); this.low.frequency.setTargetAtTime(1100 + 2600 / (1 + l / 60), t, .2); this.src.playbackRate.setTargetAtTime(343 / (343 - Math.max(-45, Math.min(45, to))), t, .12);
  }
}
