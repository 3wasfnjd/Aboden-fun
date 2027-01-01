/** صوت وقف الزمن: نفس هواء ينسحب وينكتم، ومعه نزلة عميقة خفيفة. وعند الرجوع العكس. بدون صفير ولا موسيقى */
export class Halt {
  private c: BaseAudioContext | null = null; private bus!: GainNode; private air!: AudioBuffer;
  ready(c: BaseAudioContext) { if (this.c !== c) { this.c = c; this.bus = c.createGain(); this.bus.connect(c.destination); const n = 48000, b = this.air = c.createBuffer(1, n, 24000), o = b.getChannelData(0); let a = 0, s = 11; for (let i = 0; i < n; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; a += (s / 2147483648 - a) * .35; o[i] = a; } } return this.bus; }
  play(c: BaseAudioContext | null, stop: boolean, volume: number) {
    if (!c || volume <= 0) return; this.ready(c); const t = c.currentTime + .01, long = stop ? 1.15 : .75, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), h = c.createGain(); n.buffer = this.air; f.type = 'lowpass'; f.Q.value = .8; o.type = 'sine';
    if (stop) { f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(110, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55 * volume, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + long); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(34, t + long); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(.32 * volume, t + .04); h.gain.exponentialRampToValueAtTime(.001, t + long); }
    else { f.frequency.setValueAtTime(140, t); f.frequency.exponentialRampToValueAtTime(4200, t + long); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.38 * volume, t + long * .8); g.gain.linearRampToValueAtTime(0, t + long); o.frequency.setValueAtTime(36, t); o.frequency.exponentialRampToValueAtTime(80, t + long); h.gain.setValueAtTime(.001, t); h.gain.exponentialRampToValueAtTime(.2 * volume, t + long * .8); h.gain.linearRampToValueAtTime(0, t + long); }
    n.connect(f).connect(g).connect(this.bus); o.connect(h).connect(this.bus); n.start(t); o.start(t); n.stop(t + long + .05); o.stop(t + long + .05); n.onended = () => { g.disconnect(); h.disconnect(); };
  }
}
