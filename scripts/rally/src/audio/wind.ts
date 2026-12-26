/** صوت الهواء وقت الغبار والعاصفة: ضجيج ناعم يعلى ويوطى */
export class Wind {
  private c: BaseAudioContext | null = null; private gain!: GainNode; private band!: BiquadFilterNode;
  private build(c: BaseAudioContext) { this.c = c; const n = 6 * 24000, b = c.createBuffer(1, n, 24000), o = b.getChannelData(0); let a = 0, s = 7; for (let i = 0; i < n; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; a += (s / 2147483648 - a) * .16; o[i] = a * 1.5; } for (let i = 0; i < 6000; i++) { const u = i / 6000; o[i] = o[i] * Math.sqrt(u) + o[n - 6000 + i] * Math.sqrt(1 - u); } const src = c.createBufferSource(); src.buffer = b; src.loop = true; src.loopEnd = (n - 6000) / 24000; this.band = c.createBiquadFilter(); this.band.type = 'bandpass'; this.band.Q.value = .8; this.gain = c.createGain(); this.gain.gain.value = 0; src.connect(this.band).connect(this.gain).connect(c.destination); src.start(); }
  ready(c: BaseAudioContext) { if (this.c !== c) this.build(c); return this.gain; }
  update(c: BaseAudioContext | null, k: number, volume: number) { if (!c) return; if (this.c !== c) { if (k < .05) return; this.build(c); } const t = c.currentTime, gust = .7 + .3 * Math.sin(t * .7) * Math.sin(t * .31 + 1); this.gain.gain.setTargetAtTime(volume * k * .30 * gust, t, .4); this.band.frequency.setTargetAtTime(320 + 420 * gust * k, t, .5); }
}
