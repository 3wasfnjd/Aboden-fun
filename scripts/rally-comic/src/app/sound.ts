/** Between the game and src/audio: where the listener is, when to beep, when to be quiet. */
import type { HudState, Phase, Settings } from '../types';
import { Ears, GameAudio } from '../audio/index';
import { Siren } from '../audio/siren';
import { Gun, type Hit } from '../audio/gun';
import { Squeal } from '../audio/squeal';
import { Blow, type Soon } from '../audio/blow';
import { Ambience } from '../audio/ambience';
import { Halt } from '../audio/halt';
import { Wind } from '../audio/wind';
import type { Loader } from '../core/loader';
import type { Moment } from './frame';

/** A moment of the game; its track knows what the car has run into. */
type Heard = Moment & {
  traffic?: { cars: { x: number; y: number; side: number; v: number }[] } | null;
  online?: { cars: { on: boolean; siren: boolean; wear: number; x: number; y: number; side: number; v: number }[]; team: string; siren: boolean } | null; police?: { cars: { on: boolean; siren: boolean; wear: number; x: number; y: number; side: number; v: number }[]; shots: { fires: { t: number; car: number; hit: Hit; auto: boolean }[] } } | null; track?: { solids: ArrayLike<{ type: string }> }; /** صدمة بعد t ثانية */ soon?: (t: number) => Soon | null };

/** The drive behind the menu and behind the time card is heard from farther away. */
const BEHIND: Partial<Record<Phase, number>> = { menu: .4, finish: .6 };

/** أهدأ من الأصل حتى ما تزعج على سماعة الجوال */
const CALM = { engine: .42, effects: .55 };

export class Sound {
  private halt = new Halt(); private ice = false; private awake = false; private siren = new Siren(); private wind = new Wind(); private gun = new Gun(); private squeal = new Squeal(); private blow = new Blow(); private heard = 0; private audio: GameAudio | null = null; private started = false; private ears = new Ears(); private stopped = false; private hidden = false; private count = 0; private splits = 0; private phase: Phase | '' = ''; private volumes = [.8, 1, 1];

  private ambience?: Ambience;
  private sendCrashes?: (bytes: Promise<Uint8Array>) => void;

  async load(loader: Loader) {
    const audio = new GameAudio();
    audio.onClips = clips => this.blow.give(clips);
    const data = await loader.bytes('audio/audio.pack');
    const crashes = new Promise<Uint8Array>(resolve => { this.sendCrashes = resolve; });
    await audio.load(loader.base, undefined, data, crashes);
    this.audio = audio;
    this.volume();
    const optional = (path: string) => loader.bytes('audio/' + path).catch(() => new Uint8Array());
    const [siren, skid] = await Promise.all([optional('siren.mp3'), optional('skid.mp3')]);
    this.siren.give(siren);
    this.squeal.give(skid);
  }

  // Only the engine, tyres and siren block the menu.
  background(loader: Loader) {
    if (!this.sendCrashes) return;
    this.sendCrashes(loader.bytes('audio/crash.pack'));
    this.sendCrashes = undefined;
    loader.bytes('audio/guns.pack').then(bytes => this.gun.give(bytes))
      .catch(e => console.warn('guns:', String(e)));
  }
  /** للتسجيل */ get out(): { context: AudioContext | null; nodes: AudioNode[] } { const o = this.audio?.out; return o?.context && o.node ? { context: o.context, nodes: [o.node, ...(this.ambience ? [this.ambience.out] : []), this.siren.ready(o.context), this.wind.ready(o.context), this.gun.ready(o.context), this.squeal.ready(o.context), this.halt.ready(o.context), this.blow.ready(o.context)] } : { context: null, nodes: [] }; }
  /** Browsers allow sound only after a key or a click. */
  unlock() {
    if (!this.audio || this.hidden) return;
    if (this.started) {
      // A call or an OS audio interruption may suspend a previously unlocked tab.
      const context = this.audio.out.context;
      if (!this.stopped && context && context.state !== 'running' && context.state !== 'closed') {
        (context as AudioContext).resume().catch(() => {});
      }
      return;
    }
    this.started = true;
    this.audio.start().catch(e => {
      this.started = false;
      console.warn('sound:', String(e));
    });
  }
  settings(s: Settings) { this.volumes = [s.volume, s.engineVolume, s.effectsVolume]; this.volume(); }
  private volume() { const [a, b, c] = this.volumes; this.audio?.setVolumes(a * (this.phase && BEHIND[this.phase] || 1), b * CALM.engine, c * CALM.effects); }
  /** the page cannot be seen */
  hide(hidden: boolean) { this.hidden = hidden; this.audio?.setPaused(this.stopped || hidden); if (hidden) { this.ambience?.hush(); this.siren.hush(); this.gun.hush(); this.squeal.hush(); this.blow.hush(); } }

  /** Once per picture, after the game. held = the replay stands still. */
  update(g: Heard, hud: HudState, dt: number, held: boolean, wiperPhase?: number, /** ساكت لكن ساعته تمشي: وقت التسجيل لازم الصوت يبقى مع الصورة */ awake = false) {
    const A = this.audio, old = this.phase, ph = hud.phase; if (!A) return; if (ph !== old) { this.phase = ph; this.volume(); if (ph === 'replay' || old === 'replay') { this.siren.cut(); this.gun.hush(); this.squeal.hush(); this.blow.hush(); } } const stop = ph === 'pause' || held; if (stop !== this.stopped || (stop && awake !== this.awake)) { this.stopped = stop; A.setPaused(stop || this.hidden, awake && !this.hidden); } this.awake = awake; if (!!hud.frozen !== this.ice) { this.ice = !!hud.frozen; this.halt.play(A.out.context as AudioContext | null, this.ice, this.volumes[0] * this.volumes[2]); } this.wind.update(A.out.context as AudioContext | null, stop || this.hidden || ph === 'menu' ? 0 : g.weather.air?.dust ?? 0, this.volumes[0] * this.volumes[2]); if (stop || this.hidden) { this.ambience?.hush(); this.siren.hush(); this.gun.hush(); this.squeal.hush(); this.blow.hush(); return; }
    const v = g.view, mode = v.mode === 'trackside' && v.shot === 'cabin' ? 'cockpit' : v.mode;
    const out = A.out;
    if (out.context && out.node && out.context.state === 'running' && ph !== 'menu') {
      this.ambience ??= new Ambience(out.context as AudioContext, out.node);
      this.ambience.update(g.car, g.weather, g.online?.cars ?? g.traffic?.cars, mode === 'cockpit',
        this.volumes[0] * this.volumes[2], v.matrix);
    } else this.ambience?.hush();
    // الضربة أول شي في الصورة، وقبل وقتها بقد تأخير السماعة
    { const c = A.out.context as AudioContext | null, m = v.matrix; this.blow.update(c, dt, g.events, g.damage ?? null, g.car.d, g.track?.solids ?? null, ph === 'drive' ? g.soon?.(Blow.late(c) + Math.min(dt, .05) * .5) ?? null : null, mode === 'cockpit' || mode === 'bonnet', Math.hypot(g.car.x - m[12], g.car.y - m[13], g.car.z - m[14]), ph === 'menu' ? 0 : this.volumes[0] * this.volumes[2]); } if (v.cut) this.ears.look(mode, v.matrix, g.car, 0); A.setSolids(g.track?.solids ?? null); A.update(g.car, g.events, g.weather, this.ears.look(mode, v.matrix, g.car, dt, wiperPhase), dt, g.damage);
    { let near: Parameters<Siren['update']>[2] = null, best = 340; for (const o of g.online?.cars ?? g.police?.cars ?? []) { const l = o.on && o.siren && o.wear < 1 ? Math.hypot(o.x - v.matrix[12], o.y - v.matrix[13]) : 1e9; if (l < best) { best = l; near = { x: o.x, y: o.y, vx: Math.sin(o.side) * o.v - g.car.vx, vy: Math.cos(o.side) * o.v - g.car.vy }; } } /* سفتي سيارتي أنا: كأنه أبعد شوي حتى ما يغطي المكينة */ if (g.online?.team === 'cop' && g.online.siren && best > 45) near = { x: v.matrix[12] + v.matrix[8] * -45, y: v.matrix[13] + v.matrix[9] * -45, vx: 0, vy: 0 }; this.siren.update(A.out.context as AudioContext | null, v.matrix, ph === 'menu' ? null : near, this.volumes[0] * this.volumes[2]); }
    this.squeal.update(A.out.context as AudioContext | null, v.matrix, g.car, mode === 'cockpit' || mode === 'bonnet', g.weather.wet ?? 0, ph === 'menu' ? 0 : this.volumes[0] * this.volumes[2]);
    // الطلقات بساعة اللعبة: نفسها في القيادة وفي الإعادة
    { const t = g.damage?.t ?? 0, from = this.heard; this.heard = t; if (t > from && t - from < .3 && ph !== 'menu') for (const f of g.police?.shots.fires ?? []) if (f.t > from && f.t <= t) { const o = g.police!.cars[f.car]; this.gun.fire(A.out.context as AudioContext | null, v.matrix, o.x, o.y, f.hit, this.volumes[0] * this.volumes[2], f.auto); } }
    // ---- the clock: five seconds, go, splits, finish
    if (ph === 'countdown') { const n = Math.max(0, Math.ceil(hud.countdown)); if (old === 'countdown' && n !== this.count) A.beep(n ? 'count' : 'go'); else if (n && old !== 'countdown' && old !== 'pause') A.beep('count'); this.count = n; }
    else if (ph === 'drive') { if (old === 'countdown' && this.count > 0) A.beep('go'); this.count = 0; if (hud.splits.length > this.splits) A.beep('split'); } else if (ph === 'finish' && old === 'drive') A.beep('finish'); this.splits = hud.splits.length;
  }
  dispose() { this.audio?.dispose(); this.audio = null; }
}
