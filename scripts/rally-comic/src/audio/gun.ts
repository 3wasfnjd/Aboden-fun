/** طلقات الدوريات: تسجيلات حقيقية لمسدسات عيار ٩ و٤٥ ورشاش كلاشنكوف، ورصاص يضرب الصاج والقزاز ويرتدّ عن الأسفلت (assets/audio/guns.pack، يجهزه tools/sound/guns.py) */
import { parsePack } from '../core/pack.ts';
export type Hit = '' | 'body' | 'glass' | 'tyre';
interface Meta { rate: number; at: Record<string, [number, number][]> }

export class Gun {
  private c: BaseAudioContext | null = null; private out!: GainNode; private echo!: DelayNode; private bank: Record<string, AudioBuffer[]> = {}; private raw: { pcm: Int16Array; m: Meta } | null = null; private last: Record<string, number> = {};
  /** ملف التسجيلات */ async give(b: Uint8Array) { if (!b.length) return; const p = parsePack<Meta>(b, 'guns'); this.raw = { pcm: await p.get<Int16Array>('pcm'), m: p.meta }; if (this.c) this.fill(this.c); }
  private build(c: BaseAudioContext) {
    this.c = c; this.bank = {}; this.out = c.createGain(); this.out.connect(c.destination);
    // صدى الشارع: ارتداد واحد مكتوم يخف
    const d = this.echo = c.createDelay(.5), f = c.createBiquadFilter(), g = c.createGain(); d.delayTime.value = .19; f.type = 'lowpass'; f.frequency.value = 1300; g.gain.value = .3; d.connect(f).connect(g).connect(this.out); this.fill(c);
  }
  private fill(c: BaseAudioContext) { const r = this.raw; if (!r) return; for (const [k, L] of Object.entries(r.m.at)) this.bank[k] = L.map(([a, n]) => { const b = c.createBuffer(1, n, r.m.rate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = r.pcm[a + i] / 32768; return b; }); }
  /** للتسجيل */ ready(c: BaseAudioContext) { if (this.c !== c) this.build(c); return this.out; }
  /** يسكت على طول وقت الإيقاف */ hush() { if (this.c) this.out.gain.setTargetAtTime(0, this.c.currentTime, .02); }
  private play(kind: string, gain: number, pan: number, cut: number, late: number, rate: number, echo = false) {
    const c = this.c!, L = this.bank[kind]; if (!L?.length) return; let i = Math.floor(Math.random() * L.length); if (i === this.last[kind]) i = (i + 1) % L.length; this.last[kind] = i;   // ما تتكرر نفس الطلقة مرتين ورا بعض
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = L[i]; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .4; g.gain.value = gain; p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(this.out); if (echo) g.connect(this.echo); s.start(c.currentTime + late); s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); p.disconnect(); };
  }
  /** m = الكاميرا، (x, y) = الدورية. البعيدة تنكتم حدتها ويبقى دويّها */
  fire(c: BaseAudioContext | null, m: ArrayLike<number>, x: number, y: number, hit: Hit, volume: number, auto = false) {
    if (!c || volume <= 0) return; if (this.c !== c) this.build(c); this.out.gain.cancelScheduledValues(c.currentTime); this.out.gain.setTargetAtTime(1, c.currentTime, .003); const dx = x - m[12], dy = y - m[13], l = Math.hypot(dx, dy) || 1, side = Math.max(-.7, Math.min(.7, (dx * m[0] + dy * m[1]) / l)), front = -(dx * m[8] + dy * m[9]) / l;
    this.play(auto ? 'rifle' : 'shot', volume * (auto ? .8 : .95) / (1 + (l / 45) ** 1.3), side, (front < 0 ? 9000 : 13000) / (1 + l / 55), 0, .97 + .06 * Math.random(), true); this.play(hit || 'miss', volume * (hit === 'tyre' ? .75 : hit ? .6 : .2 + .14 * Math.random()), hit ? side * .3 : side * .5, 12000, .012, .94 + .12 * Math.random());
  }
}
