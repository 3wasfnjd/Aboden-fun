/** صفارة الدوريات: نغمة تطلع وتنزل، وتقصر لما تقرب، وتخفت مع البعد وتميل للجهة اللي هي فيها. مركبة بالصوت المباشر بدون ملف. */
export interface Heard { x: number; y: number; vx: number; vy: number }
export class Siren {
  private c: AudioContext | null = null; private osc!: OscillatorNode; private osc2!: OscillatorNode; private lfo!: OscillatorNode; private gain!: GainNode; private pan!: StereoPannerNode; private low!: BiquadFilterNode;
  private build(c: AudioContext, out: AudioNode) {
    this.c = c; const o = this.osc = c.createOscillator(), o2 = this.osc2 = c.createOscillator(), l = this.lfo = c.createOscillator(), d = c.createGain(), d2 = c.createGain(), mix = c.createGain(), shape = c.createWaveShaper(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 880; o2.frequency.value = 884; l.type = 'triangle'; l.frequency.value = .28; d.gain.value = d2.gain.value = 330; l.connect(d).connect(o.frequency); l.connect(d2).connect(o2.frequency); mix.gain.value = .32; const k = new Float32Array(257); for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 2.2); shape.curve = k;
    this.low = c.createBiquadFilter(); this.low.type = 'bandpass'; this.low.Q.value = .8; this.low.frequency.value = 1500; this.gain = c.createGain(); this.gain.gain.value = 0; this.pan = c.createStereoPanner(); o.connect(mix); o2.connect(mix); mix.connect(shape).connect(this.low).connect(this.gain).connect(this.pan).connect(out); o.start(); o2.start(); l.start();
  }
  /** m = مصفوفة الكاميرا، near = أقرب دورية شغالة */
  update(c: AudioContext | null, out: AudioNode | null, m: ArrayLike<number>, near: Heard | null, volume: number) {
    if (!c || !out) return; if (!this.c) { if (!near) return; this.build(c, out); } if (this.c !== c) return; const t = c.currentTime; if (!near) { this.gain.gain.setTargetAtTime(0, t, .25); return; }
    const dx = near.x - m[12], dy = near.y - m[13], l = Math.hypot(dx, dy) || 1, side = (dx * m[0] + dy * m[1]) / l, to = -(near.vx * dx + near.vy * dy) / l; this.gain.gain.setTargetAtTime(volume * .34 / (1 + (l / 20) ** 1.35), t, .12); this.pan.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, side * .8)), t, .1); this.low.frequency.setTargetAtTime(700 + 1500 / (1 + l / 70), t, .2); const doppler = 1200 * Math.log2(343 / (343 - Math.max(-60, Math.min(60, to)))); this.osc.detune.setTargetAtTime(doppler, t, .1); this.osc2.detune.setTargetAtTime(doppler, t, .1); this.lfo.frequency.setTargetAtTime(l < 28 ? 2.6 : .28, t, .4);
  }
}
