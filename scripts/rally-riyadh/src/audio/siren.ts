/** صفارة الدوريات السعودية: تسجيل حقيقي لدوريات الرياض من الشارع (assets/audio/siren.mp3)، ١٦ ثانية تدور بدون قطعة. يجهزها tools/sound/siren.py */
export interface Heard { x: number; y: number; vx: number; vy: number }
const LONG = 16, FROM = .15;
export class Siren {
  private c: BaseAudioContext | null = null; private src: AudioBufferSourceNode | null = null; private gain!: GainNode; private pan!: StereoPannerNode; private low!: BiquadFilterNode; private file: Uint8Array | null = null;
  /** ملف التسجيل */ give(b: Uint8Array) { this.file = b; if (this.c && !this.src) this.start(this.c); }
  /** للتسجيل */ get out(): AudioNode | null { return this.c ? this.pan : null; }
  /** تجهز قبل التسجيل حتى تدخل فيه لو جت الدورية بعده */ ready(c: BaseAudioContext) { if (this.c !== c) this.build(c); return this.pan; }
  hush() { if (this.c) this.gain.gain.setTargetAtTime(0, this.c.currentTime, .08); }
  /** قطع فوري: بداية الإعادة ونهايتها، فما يبقى صوت لحظة ثانية */ cut() { if (this.c) { const g = this.gain.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0, t); } }
  /** تُربط بمخرج الجوال مباشرة: عقدة صوت المحرك مصدر بلا مدخل، والصوت الذي يدخلها يضيع */
  build(c: BaseAudioContext) {
    this.c = c; this.src = null; this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.Q.value = .5; this.low.frequency.value = 3600; this.gain = c.createGain(); this.gain.gain.value = 0; this.pan = c.createStereoPanner(); this.low.connect(this.gain).connect(this.pan).connect(c.destination); this.start(c);
  }
  private start(c: BaseAudioContext) { if (!this.file?.length) return; c.decodeAudioData(this.file.slice().buffer as ArrayBuffer).then(b => { if (this.c !== c || this.src) return; const s = this.src = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = FROM; s.loopEnd = FROM + LONG; s.connect(this.low); s.start(0, FROM); }).catch(e => console.warn('siren:', String(e))); }
  /** m = مصفوفة الكاميرا، near = أقرب دورية شغالة */
  update(c: BaseAudioContext | null, m: ArrayLike<number>, near: Heard | null, volume: number) {
    if (!c) return; if (this.c !== c) { if (!near) return; this.build(c); } const t = c.currentTime; if (!near) { this.gain.gain.setTargetAtTime(0, t, .25); return; }
    const dx = near.x - m[12], dy = near.y - m[13], l = Math.hypot(dx, dy) || 1, side = (dx * m[0] + dy * m[1]) / l, to = -(near.vx * dx + near.vy * dy) / l;
    this.gain.gain.setTargetAtTime(volume * .7 / (1 + (l / 45) ** 1.5), t, .15); this.pan.pan.setTargetAtTime(Math.max(-.6, Math.min(.6, side * .6)), t, .1); this.low.frequency.setTargetAtTime(1300 + 5200 / (1 + l / 45), t, .2); this.src?.playbackRate.setTargetAtTime(343 / (343 - Math.max(-45, Math.min(45, to))), t, .12);
  }
}
