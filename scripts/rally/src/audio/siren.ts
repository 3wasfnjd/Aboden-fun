/** صفارة الدوريات: نغمة طويلة تطلع وتنزل، ولما تقرب تصير سريعة متقطعة، ومعها بوق قصير عند بداية المطاردة. تخفت مع البعد وتميل للجهة اللي هي فيها. مركبة بالصوت المباشر بدون ملف. */
export interface Heard { x: number; y: number; vx: number; vy: number }
export class Siren {
  private c: BaseAudioContext | null = null; private osc!: OscillatorNode[]; private bend!: GainNode[]; private wail!: OscillatorNode; private yelp!: OscillatorNode; private wailG!: GainNode; private yelpG!: GainNode; private gain!: GainNode; private pan!: StereoPannerNode; private low!: BiquadFilterNode; private horn!: GainNode; private silent = 0;
  /** تُربط بمخرج الجوال مباشرة: عقدة صوت المحرك مصدر بلا مدخل، والصوت الذي يدخلها يضيع */
  build(c: BaseAudioContext) {
    this.c = c; const mix = c.createGain(), shape = c.createWaveShaper(), k = new Float32Array(513); for (let i = 0; i < 513; i++) k[i] = Math.tanh((i / 256 - 1) * 2.6); shape.curve = k; mix.gain.value = .30;
    this.wail = c.createOscillator(); this.wail.type = 'triangle'; this.wail.frequency.value = .24; this.yelp = c.createOscillator(); this.yelp.type = 'sawtooth'; this.yelp.frequency.value = -3.3; this.wailG = c.createGain(); this.yelpG = c.createGain(); this.yelpG.gain.value = 0; this.wail.connect(this.wailG); this.yelp.connect(this.yelpG);
    this.osc = [0, 1].map(n => { const o = c.createOscillator(); o.type = n ? 'square' : 'sawtooth'; o.frequency.value = n ? 1013 : 1010; o.connect(mix); return o; }); this.bend = this.osc.map(o => { const g = c.createGain(); g.gain.value = 430; this.wailG.connect(g); this.yelpG.connect(g); g.connect(o.frequency); return g; });
    this.horn = c.createGain(); this.horn.gain.value = 0; for (const f of [311, 370, 466]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(this.horn); o.start(); } this.horn.connect(mix);
    // سماعة بوق: قوية في الوسط، بدون بيس
    const hp = c.createBiquadFilter(), peak = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 480; peak.type = 'peaking'; peak.frequency.value = 1700; peak.Q.value = 1.1; peak.gain.value = 7; this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 5200; this.gain = c.createGain(); this.gain.gain.value = 0; this.pan = c.createStereoPanner(); const press = c.createDynamicsCompressor(); press.threshold.value = -10; press.ratio.value = 6;
    mix.connect(shape).connect(hp).connect(peak).connect(this.low).connect(this.gain).connect(this.pan).connect(press).connect(c.destination); for (const o of [...this.osc, this.wail, this.yelp]) o.start();
  }
  /** m = مصفوفة الكاميرا، near = أقرب دورية شغالة */
  update(c: BaseAudioContext | null, m: ArrayLike<number>, near: Heard | null, volume: number) {
    if (!c) return; if (this.c !== c) { if (!near) return; this.build(c); this.silent = -1; } const t = c.currentTime; if (!near) { this.gain.gain.setTargetAtTime(0, t, .25); if (this.silent >= 0) this.silent = t; else this.silent = t; return; }
    if (this.silent !== 0) { this.silent = 0; this.horn.gain.cancelScheduledValues(t); for (const [a, v] of [[0, .9], [.22, 0], [.34, .9], [.72, 0]]) this.horn.gain.setTargetAtTime(v, t + a, .012); }
    const dx = near.x - m[12], dy = near.y - m[13], l = Math.hypot(dx, dy) || 1, side = (dx * m[0] + dy * m[1]) / l, to = -(near.vx * dx + near.vy * dy) / l, fast = l < 32 ? 1 : 0; this.gain.gain.setTargetAtTime(Math.min(1, volume * .62 / (1 + (l / 45) ** 1.5)), t, .12); this.pan.pan.setTargetAtTime(Math.max(-.75, Math.min(.75, side * .75)), t, .1); this.low.frequency.setTargetAtTime(1300 + 4600 / (1 + l / 60), t, .2);
    this.wailG.gain.setTargetAtTime(1 - fast, t, .15); this.yelpG.gain.setTargetAtTime(fast, t, .15); const doppler = 1200 * Math.log2(343 / (343 - Math.max(-60, Math.min(60, to)))); for (const o of this.osc) o.detune.setTargetAtTime(doppler, t, .1);
  }
}
