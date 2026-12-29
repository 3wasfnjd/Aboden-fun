/** ضربة الحادث نفسها: تطلع من الصفحة على طول بدون المرور بخيط الصوت، ومع دويّ عميق كل ما زادت القوة.
 *  لو اللعبة عارفة إن الصدمة بعد لحظة (game/soon.ts)، يبدأ الصوت قبلها بقد تأخير السماعة، فيوصل للأذن مع الصورة.
 *  الاحتكاك والقزاز والقطع والسكون بعد الحادث تبقى في crash.ts. */
import type { CarEvent } from '../types.ts';
import type { DamageNow } from '../damage/types.ts';
import type { Clips } from './clips.ts';
import { lostIn, MADE, madeOf } from './controls.ts';
import { BASE, CRUMPLE, CRUSH, FOLD, FROM, HIT, loud } from './crash.ts';
import { db, sst } from './dsp.ts';
/** صدمة جاية: سرعتها م/ث، ومع وش، ومن أي جهة */ export interface Soon { v: number; what: number; side: number }

/** يجمع أحداث الصورة في ضربة وحدة، ويقرر وش ينسمع. بدون Web Audio، فيقدر الاختبار يشغله */
export class Judge {
  private load = 0; private quiet = 9; private tier = -1; private what = -1; private owed = 0; private wait = 0;
  /** ضربة جديدة أو أقوى: قوتها (م/ث)، ودرجتها، وهل هي بداية */ step(dt: number, events: readonly CarEvent[], damage: DamageNow | null, d: number, solids: ArrayLike<{ type: string }> | null, soon: Soon | null): { v: number; k: number; what: number; side: number; roof: boolean; fresh: boolean } | null {
    this.quiet += dt; this.load *= Math.exp(-dt / .25); this.wait -= dt; if (this.wait <= 0) this.owed = 0; let sum = 0, least = 0, top = 0, side = 0, what = -1, roof = false;
    for (const e of events) { if (e.type !== 'crunch' && e.type !== 'hit') continue; const w = madeOf(e, d, solids); if (w === MADE.soft || e.type === 'hit' && (w === MADE.thin || w === MADE.metal)) continue; const s = e.type === 'crunch' ? e.strength >= 1 ? lostIn(e.t, damage) : e.strength : e.strength * 9 / 16; if (e.type === 'crunch') sum += s; else least = Math.max(least, s); if (s > top) { top = s; side = e.side; what = w; roof = !!e.top; } }
    let s = Math.max(sum, least - this.load); const early = top <= 0 && !!soon && this.quiet > .3 && this.owed <= 0; if (early) { s = soon.v / 16; what = soon.what; side = soon.side; this.owed = s; this.wait = .3; } else if (top > 0 && this.owed > 0) { const k = Math.min(this.owed, s); this.owed -= k; s -= k; this.quiet = 0; what = this.what; }
    if (s < .01 || what < 0) return null; this.load = Math.min(this.load + s, 2.4); const v = 16 * this.load, k = v < FROM[1] ? 0 : v < FROM[2] ? 1 : 2, fresh = this.quiet > .12 || what !== this.what; this.quiet = 0; if (!fresh && k <= this.tier) return null; this.tier = k; this.what = what; return { v, k, what, side, roof, fresh };
  }
}

export class Blow {
  private c: BaseAudioContext | null = null; private out!: GainNode; private bus!: GainNode; private low!: BiquadFilterNode; private clips: Clips | null = null; private bank = new Map<string, AudioBuffer[]>(); private last: Record<string, number> = {}; private judge = new Judge(); private noise!: AudioBuffer; private playing: { g: GainNode; end: number }[] = [];
  give(c: Clips) { this.clips = c; if (this.c) this.fill(); }
  private fill() { const C = this.clips, c = this.c!; if (!C) return; this.bank.clear(); for (const n of new Set([...Object.values(HIT).flat(), ...CRUMPLE, ...CRUSH, 'crumple_tail'])) this.bank.set(n, (C.at[n] ?? []).map(([a, l]) => { const b = c.createBuffer(1, l, 48000), x = b.getChannelData(0); for (let i = 0; i < l; i++) x[i] = C.data[a + i] / 32767; return b; })); }
  private build(c: BaseAudioContext) {
    this.c = c; this.playing.length = 0; this.bus = c.createGain(); this.out = c.createGain(); this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 16000; this.low.Q.value = .4;
    // تشبّع ناعم بدل الضاغط: الضاغط يأخر الصوت
    const s = c.createWaveShaper(), n = 1025, y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = Math.tanh((i / (n - 1) * 2 - 1) * 2.2) * .98; s.curve = y; this.bus.gain.value = .62; this.bus.connect(s).connect(this.low).connect(this.out).connect(c.destination);
    const b = this.noise = c.createBuffer(1, 24000, 48000), x = b.getChannelData(0); let r = 9; for (let i = 0; i < x.length; i++) { r = r * 16807 % 2147483647; x[i] = r / 1073741824 - 1; } this.fill();
  }
  /** للتسجيل */ ready(c: BaseAudioContext) { if (this.c !== c) this.build(c); return this.out; }
  hush() { if (this.c) this.out.gain.setTargetAtTime(0, this.c.currentTime, .02); }
  /** كم يتأخر الصوت من هنا إلى السماعة، ث */ static late(c: AudioContext | null) { const o = c?.outputLatency; return Math.min(.2, Math.max(.02, (c?.baseLatency || .01) + (o && o < 1 ? o : .02))); }
  private play(name: string, gain: number, pan: number, rate: number, late = 0) {
    const L = this.bank.get(name), c = this.c!; if (!L?.length || gain < .002) return; let i = Math.floor(Math.random() * L.length); if (i === this.last[name]) i = (i + 1) % L.length; this.last[name] = i; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), t = c.currentTime + late; s.buffer = L[i]; s.playbackRate.value = rate * (.96 + .08 * Math.random()); g.gain.value = gain; p.pan.value = pan; s.connect(g).connect(p).connect(this.bus); s.start(t); this.playing.push({ g, end: t + L[i].duration }); s.onended = () => { s.disconnect(); g.disconnect(); p.disconnect(); };
  }
  /** دويّ الصدمة في الصدر: نغمة تهبط، وفوقها طقّة قصيرة */
  private thump(k: number) {
    const c = this.c!, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(34, t + .16 + .10 * k); g.gain.setValueAtTime(1.15 * k, t); g.gain.setTargetAtTime(0, t + .05, .07 + .11 * k); o.connect(g).connect(this.bus); o.start(t); o.stop(t + .9); o.onended = () => { o.disconnect(); g.disconnect(); };
    const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createGain(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(260, t + .22); h.gain.setValueAtTime(.55 * k, t); h.gain.setTargetAtTime(0, t + .012, .035 + .05 * k); s.connect(f).connect(h).connect(this.bus); s.start(t); s.stop(t + .5); s.onended = () => { s.disconnect(); f.disconnect(); h.disconnect(); };
  }
  /** far = بعد الكاميرا عن السيارة */
  update(c: BaseAudioContext | null, dt: number, events: readonly CarEvent[], damage: DamageNow | null, d: number, solids: ArrayLike<{ type: string }> | null, soon: Soon | null, inside: boolean, far: number, volume: number) {
    if (!c) return; if (this.c !== c) this.build(c); const t = c.currentTime, b = this.judge.step(dt, events, damage, d, solids, soon); if (!b || volume <= 0) return; if (this.playing.length) this.playing = this.playing.filter(q => q.end > t);
    this.out.gain.cancelScheduledValues(t); this.out.gain.setValueAtTime(volume / (1 + (Math.max(0, far - 9) / 40) ** 1.2), t); this.low.frequency.setTargetAtTime(inside ? 7000 : 16000, t, .01);
    const { v, k, what, side, roof, fresh } = b, g = db(loud(v) - BASE[k]), hard = sst(3, 15, v), deep = 1.03 - .12 * Math.min(v / 20, 1), sand = what === MADE.earth && !roof; if (!fresh) for (const q of this.playing) q.g.gain.setTargetAtTime(0, t, .02);   // نفس الضربة صارت أقوى: القوية تاخذ مكان الخفيفة
    const m = FOLD * sst(.4, 5, v) * 1.5; this.play(HIT[what][k], 1.5 * g, side * .5, deep); if (!sand) this.play((roof ? CRUSH : CRUMPLE)[k], 1.5 * g * m, side * .5, deep); if (hard > .02) this.thump(hard * (sand ? .5 : 1)); if (v > 8 && !sand) { this.play('crumple_tail', 1.6 * hard, side * .2, .92, .05); if (v > 13) this.play(CRUMPLE[2], .7 * hard, -side * .4, .80, .13); }
  }
}
