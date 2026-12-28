/** Between the game and src/audio: where the listener is, when to beep, when to be quiet. */
import type { HudState, Phase, Settings } from '../types';
import { Ears, GameAudio } from '../audio/index';
import { Siren } from '../audio/siren';
import { Gun, type Hit } from '../audio/gun';
import { Squeal } from '../audio/squeal';
import { Ambience } from '../audio/ambience';
import { Wind } from '../audio/wind';
import type { Loader } from '../core/loader';
import type { Moment } from './frame';

/** A moment of the game; its track knows what the car has run into. */
type Heard = Moment & {
  traffic?: { cars: { x: number; y: number; v: number; ours: boolean }[] } | null;
  police?: { cars: { on: boolean; siren: boolean; wear: number; x: number; y: number; side: number; v: number }[]; shots: { fires: { t: number; car: number; hit: Hit }[] } } | null; track?: { solids: ArrayLike<{ type: string }> } };

/** The drive behind the menu and behind the time card is heard from farther away. */
const BEHIND: Partial<Record<Phase, number>> = { menu: .4, finish: .6 };

/** أهدأ من الأصل حتى ما تزعج على سماعة الجوال */
const CALM = { engine: .42, effects: .55 };

export class Sound {
  private ambience?: Ambience;
  private siren = new Siren(); private wind = new Wind(); private gun = new Gun(); private squeal = new Squeal(); private heard = 0; private audio: GameAudio | null = null; private started = false; private ears = new Ears(); private stopped = false; private hidden = false; private count = 0; private splits = 0; private phase: Phase | '' = ''; private volumes = [.8, 1, 1];

  private startClips?: () => void;
  background() { this.startClips?.(); this.startClips = undefined; }

  async load(loader: Loader) {
    const a = new GameAudio();
    const crash = new Promise<Uint8Array>(resolve => {
      this.startClips = () => resolve(loader.bytes('audio/crash.pack'));
    });
    await a.load(loader.base, undefined, await loader.bytes('audio/audio.pack'), crash);
    this.audio = a;
    this.volume();
    this.siren.prepare();
    this.gun.prepare();
    this.squeal.give(await loader.bytes('audio/skid.mp3').catch(() => new Uint8Array()));
  }
  /** للتسجيل */ get out(): { context: AudioContext | null; nodes: AudioNode[] } { const o = this.audio?.out; return o?.context && o.node ? { context: o.context, nodes: [o.node, this.siren.ready(o.context), this.wind.ready(o.context), this.gun.ready(o.context), this.squeal.ready(o.context), ...(this.ambience ? [this.ambience.out] : [])] } : { context: null, nodes: [] }; }
  /** Browsers allow sound only after a key or a click. */
  unlock() { if (!this.audio || this.started) return; this.started = true; this.audio.start().catch(e => { this.started = false; console.warn('sound:', String(e)); }); }
  settings(s: Settings) { this.volumes = [s.volume, s.engineVolume, s.effectsVolume]; this.volume(); }
  private volume() { const [a, b, c] = this.volumes; this.audio?.setVolumes(a * (this.phase && BEHIND[this.phase] || 1), b * CALM.engine, c * CALM.effects); }
  /** the page cannot be seen */
  hide(hidden: boolean) { this.hidden = hidden; this.audio?.setPaused(this.stopped || hidden); if (hidden) { this.ambience?.hush(); this.siren.hush(); this.gun.hush(); this.squeal.hush(); } }

  /** Once per picture, after the game. held = the replay stands still. */
  update(g: Heard, hud: HudState, dt: number, held: boolean, wiperPhase?: number) {
    const A = this.audio, old = this.phase, ph = hud.phase; if (!A) return; if (ph !== old) { this.phase = ph; this.volume(); } const stop = ph === 'pause' || held; if (stop !== this.stopped) { this.stopped = stop; A.setPaused(stop || this.hidden); } this.wind.update(A.out.context as AudioContext | null, stop || this.hidden || ph === 'menu' ? 0 : g.weather.air?.dust ?? 0, this.volumes[0] * this.volumes[2]); if (stop) { this.ambience?.hush(); this.siren.hush(); this.gun.hush(); this.squeal.hush(); return; }
    const v = g.view, mode = v.mode === 'trackside' && v.shot === 'cabin' ? 'cockpit' : v.mode; if (v.cut) this.ears.look(mode, v.matrix, g.car, 0); A.setSolids(g.track?.solids ?? null); A.update(g.car, g.events, g.weather, this.ears.look(mode, v.matrix, g.car, dt, wiperPhase), dt, g.damage);
    { let near: Parameters<Siren['update']>[2] = null, best = 340; for (const o of g.police?.cars ?? []) { const l = o.on && o.siren && o.wear < 1 ? Math.hypot(o.x - v.matrix[12], o.y - v.matrix[13]) : 1e9; if (l < best) { best = l; near = { x: o.x, y: o.y, vx: Math.sin(o.side) * o.v - g.car.vx, vy: Math.cos(o.side) * o.v - g.car.vy }; } } this.siren.update(A.out.context as AudioContext | null, v.matrix, ph === 'menu' ? null : near, this.volumes[0] * this.volumes[2]); }
    const out = A.out;
    if (out.context && out.node && !this.hidden && ph !== 'menu') {
      this.ambience ??= new Ambience(out.context as AudioContext, out.node);
      this.ambience.update(g.car, g.weather, g.traffic?.cars, mode === 'cockpit',
        this.volumes[0] * this.volumes[2]);
    } else this.ambience?.hush();
    this.squeal.update(A.out.context as AudioContext | null, v.matrix, g.car, mode === 'cockpit', g.weather.wet ?? 0, ph === 'menu' ? 0 : this.volumes[0] * this.volumes[2]);
    // الطلقات بساعة اللعبة: نفسها في القيادة وفي الإعادة
    { const t = g.damage?.t ?? 0, from = this.heard; this.heard = t; if (t > from && t - from < .3 && ph !== 'menu') for (const f of g.police?.shots.fires ?? []) if (f.t > from && f.t <= t) { const o = g.police!.cars[f.car]; this.gun.fire(A.out.context as AudioContext | null, v.matrix, o.x, o.y, f.hit, this.volumes[0] * this.volumes[2]); } }
    // ---- the clock: five seconds, go, splits, finish
    if (ph === 'countdown') { const n = Math.max(0, Math.ceil(hud.countdown)); if (old === 'countdown' && n !== this.count) A.beep(n ? 'count' : 'go'); else if (n && old !== 'countdown' && old !== 'pause') A.beep('count'); this.count = n; }
    else if (ph === 'drive') { if (old === 'countdown' && this.count > 0) A.beep('go'); this.count = 0; if (hud.splits.length > this.splits) A.beep('split'); } else if (ph === 'finish' && old === 'drive') A.beep('finish'); this.splits = hud.splits.length;
  }
  dispose() { this.audio?.dispose(); this.audio = null; }
}
