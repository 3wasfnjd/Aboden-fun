/** الجولة داخل اللعبة: سيارات اللاعبين الثانين تتحرك بين رسايلهم وتتصادم معك، والمسك بنفس شرط الدوريات: وقفت أو تلف مكانك وهي عندك. */
import type { Vehicle } from '../game/traffic.ts';
import type { Car } from '../physics/car.ts';
import type { CarState } from '../types.ts';
import { newCarState, turn } from '../physics/state.ts';
import { VEHICLES, type Vehicle as Kind } from '../vehicle.ts';
import { PERIOD, type World } from '../world/world.ts';
import type { Player, Team } from './room.ts';
import type { Dent } from '../damage/types.ts';

const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, near = (y: number, to: number) => y + Math.round((to - y) / PERIOD) * PERIOD, r2 = (x: number) => Math.round(x * 100) / 100, r3 = (x: number) => Math.round(x * 1000) / 1000;
const BRAKE = 1, HAND = 2, GAS = 4, SIREN = 8, SLIDE = 16, GROUND = 32, SAFE = 64, SOFT = 128, HAZARD = 256;

/** ثوابت المسك، نفس police.ts */ const CLOSE = 9.5, SLOW = 2.2, STOP = 2.4, ROUND = 6;
/** سيارة لاعب ثاني */
export interface Rival extends Vehicle { n: number; who: Player; kind: Kind; on: boolean; siren: boolean; wear: number; go: number; stun: number; slide: boolean; safe: boolean; hold: number; hazard: boolean; /** متى وصلت آخر رسالة، ملي ثانية */ at: number; /** للرسم */ car: CarState; dents: Dent[]; dentsAt: number; /** آخر رسالة */ wire: number[] | null }
interface Track { a: number[]; b: number[] | null; ex: number; ey: number; ez: number; eh: number; ax: number; ay: number }

export class Duel {
  readonly cars: Rival[] = []; private T = new Map<number, Track>(); /** ثواني الحماية بعد الرجوع للساحة */ shield = 0; hold = 0; caught = 0; by = -1; siren = true;
  /** أقرب خصم بالمتر، وكم منهم حولي */ close = 1e9; level = 0; rival: Rival | null = null; private ax = 0; private ay = 0; private still = 0; private power: [number, number] | null = null;
  /** فتح قائمة الاستراحة: اللعبة ما توقف */ menu = false;
  constructor(readonly me: () => Player | undefined, readonly now: () => number, public t0: number) {}
  private mate: Team = 'drift'; get team(): Team { return this.mate = this.me()?.team ?? this.mate; }
  /** غرفة جديدة: اللي كانوا معنا يجون من جديد */ empty() { this.cars.length = 0; this.T.clear(); this.hold = 0; this.back(5); }
  /** قبل البداية: الكل واقف، والشرطة تنطلق بعد المهجول */ head = 0;
  get wait() { return Math.max(0, this.t0 + (this.team === 'cop' ? this.head : 0) - this.now()) / 1000; }
  /** الشرطة عنده: ما يصلح ولا يرجع للطريق */ get cornered() { return this.team === 'drift' && this.close < 30; }
  /** النقاط دبل قدام الشرطة */ get dare() { return this.team === 'drift' && this.close < 45; }

  // ---------------------------------------------------------------- الرسايل
  /** حالتي: أرقام قليلة تكفي يرسمني الباقي ويصدموني */
  pack(c: CarState, wear: number, slide: boolean, hazard: boolean): number[] {
    const w = c.wheels, soft = w[2].soft > .5; return [Math.round(this.now()), r2(c.x), r2(((c.y % PERIOD) + PERIOD) % PERIOD), r2(c.z), r3(turn(0, c.yaw)), r3(c.pitch), r3(turn(0, c.roll)), r2(c.vx), r2(c.vy), r2(c.vz), r3(c.yawRate), r3(w[0].steer), Math.round(c.steerWheel), (c.brake > .05 ? BRAKE : 0) | (c.handbrake > .3 ? HAND : 0) | (c.throttle > .1 ? GAS : 0) | (this.team === 'cop' && this.siren ? SIREN : 0) | (slide ? SLIDE : 0) | (w.some(q => q.contact) ? GROUND : 0) | (this.shield > 0 ? SAFE : 0) | (soft ? SOFT : 0) | (hazard ? HAZARD : 0), r2(wear), r2(this.hold)];
  }
  move(n: number, who: Player, a: number[], y: number) {
    if (a.length < 16) return; let c = this.cars.find(q => q.n === n), t = this.T.get(n); if (!c || !t) { c = { s: 0, d: 0, v: 0, want: 0, lane: 0, side: 0, dv: 0, spin: 0, yaw: 0, hit: 0, model: 0, tint: 0, x: 0, y: -1e6, z: 0, pitch: 0, ours: false, braking: false, passed: false, crush: [0, 0, 0, 0], jolt: 0, cop: 9, n, who, kind: VEHICLES[0], on: false, siren: false, wear: 0, go: 9, stun: 0, slide: false, safe: false, hold: 0, hazard: false, at: 0, car: newCarState(), dents: [], dentsAt: 0, wire: null }; this.cars.push(c); t = { a, b: null, ex: 0, ey: 0, ez: 0, eh: 0, ax: 0, ay: 0 }; this.T.set(n, t); }
    this.dress(c, who); if (c.on && a[0] <= t.a[0]) return;   // رسالة قديمة وصلت متأخرة
    const was = c.on, x = c.x, Y = c.y, z = c.z, h = c.side, old = t.a, dt = (a[0] - old[0]) / 1000; t.a = a; if (was && dt > .01 && dt < .6) { t.ax = clamp((a[7] - old[7]) / dt, -12, 12); t.ay = clamp((a[8] - old[8]) / dt, -12, 12); } else t.ax = t.ay = 0;
    const f = a[13]; c.wire = a; c.siren = who.team === 'cop' && !!(f & SIREN); c.slide = !!(f & SLIDE); c.safe = !!(f & SAFE); c.hazard = !!(f & HAZARD); c.braking = !!(f & BRAKE); c.wear = a[14]; c.hold = a[15]; c.at = this.now(); c.on = true;
    // وين المفروض تكون الآن؟ الفرق عن اللي مرسومة يذوب على مهل بدل ما تنط
    this.guess(c, t, y); if (was) { const ex = x - c.x, ey = near(Y, c.y) - c.y; if (Math.hypot(ex, ey) < 14) { t.ex = ex; t.ey = ey; t.ez = z - c.z; t.eh = turn(c.side, h); } else t.ex = t.ey = t.ez = t.eh = 0; c.x += t.ex; c.y += t.ey; c.z += t.ez; c.side += t.eh; }
  }
  dress(c: Rival, who: Player) { c.who = who; if (c.kind.id !== who.car) c.kind = VEHICLES.find(v => v.id === who.car) ?? VEHICLES[0]; c.cop = who.team === 'cop' ? 0 : 9; }
  dent(n: number, d: number[][]) { const c = this.cars.find(q => q.n === n); if (!c) return; c.dents = d.filter(q => q.length === 17 && q.every(Number.isFinite)).map(q => ({ t0: 0, t1: 0, x: q[0], y: q[1], z: q[2], depth: Math.min(q[3], .8), nx: q[4], ny: q[5], nz: q[6], r: q[7], ux: q[8], uy: q[9], uz: q[10], top: q[11], sx: q[12], sy: q[13], sz: q[14], scratch: q[15] })); c.dentsAt++; }
  static dents(L: readonly Dent[]): number[][] { return [...L].sort((a, b) => b.depth - a.depth).slice(0, 12).map(q => [q.x, q.y, q.z, q.depth, q.nx, q.ny, q.nz, Math.min(q.r, 9), q.ux, q.uy, q.uz, Math.min(q.top, 9), q.sx, q.sy, q.sz, q.scratch, 0].map(r3)); }
  private guess(c: Rival, t: Track, y: number) {
    const a = t.a, u = clamp((this.now() - a[0]) / 1000, 0, .45); c.x = a[1] + a[7] * u + t.ax * u * u * .5; c.y = near(a[2], y) + a[8] * u + t.ay * u * u * .5; c.z = a[3] + a[9] * Math.min(u, .2); c.side = a[4] + a[10] * Math.min(u, .3); const vx = a[7] + t.ax * u, vy = a[8] + t.ay * u, s = Math.sin(c.side), o = Math.cos(c.side); c.v = vx * s + vy * o; c.dv = vx * o - vy * s; c.pitch = a[5]; c.yaw = 0;
  }

  // ---------------------------------------------------------------- مع خطوات الفيزياء
  /** ١٢٠ مرة في الثانية */
  step(dt: number, B: Car, W: World) {
    const x = B.pos[0], y = B.pos[1], pv = Math.hypot(B.vel[0], B.vel[1]), now = this.now(), k = Math.exp(-dt * 8), mine = this.team; let best = 1e9, n = 0, who: Rival | null = null;
    for (const c of this.cars) {
      const t = this.T.get(c.n)!; if (!c.on) continue; if (now - c.at > 6000 || c.who.away) { c.on = false; c.y = -1e6; continue; }
      this.guess(c, t, y); t.ex *= k; t.ey *= k; t.ez *= k; t.eh *= k; c.x += t.ex; c.y += t.ey; c.z += t.ez; c.side += t.eh; c.go += dt;
      if (c.who.team !== mine) { const l = Math.hypot(c.x - x, c.y - y); if (l < 160) n++; if (l < best) { best = l; who = c; } }
    }
    this.close = best; this.level = n; this.rival = who; this.shield = Math.max(0, this.shield - dt); void W;
    if (mine !== 'drift') { this.hold = 0; return; } if (Math.hypot(x - this.ax, y - this.ay) > 9) { this.ax = x; this.ay = y; this.still = 0; } else this.still += dt;
    if (!this.caught && this.shield <= 0 && this.wait <= 0 && best < CLOSE && who && Math.abs(who.z - (B.pos[2] - .6)) < 3.5 && (pv < SLOW || this.still > 5)) { this.hold += dt / (pv < SLOW ? STOP : ROUND); if (this.hold >= 1) { this.hold = 0; this.by = who.n; this.caught++; } } else this.hold = Math.max(0, this.hold - dt * .8);
  }
  /** سيارة الشرطة أسرع بشوي، مثل الدوريات الحالية */
  tune(B: Car) { const cop = this.team === 'cop'; if (cop && !this.power) { this.power = [B.top, B.kick]; B.top *= 1.05; B.kick *= 1.10; } else if (!cop) this.untune(B); }
  /** السيارة أو الوزنية تبدلت: أرقامها صارت جديدة */ retune(B: Car) { this.power = null; this.tune(B); }
  untune(B: Car) { if (this.power) [B.top, B.kick] = this.power; this.power = null; }
  back(sec = 8) { this.shield = sec; this.hold = 0; this.still = 0; this.ax = this.ay = 1e9; }

  /** مكان البداية: المهجول في الساحة، والشرطة على العليا قدامها */
  place(W: World, i: number, n: number): { x: number; y: number; h: number } {
    if (this.team === 'drift') { const q = W.on('yard', 14 + 14 * Math.floor(i / 4), (i % 4 - (Math.min(n, 4) - 1) / 2) * 6.5); return q; }
    const up = i % 2 === 0, q = W.on('العليا', 3896 + (up ? -1 : 1) * (70 + 9 * Math.floor(i / 2)), up ? -4 : 4); return { x: q.x, y: q.y, h: q.h + (up ? 0 : Math.PI) };
  }
}
