/** الكاميرا السينمائية وقت اللعب: طيارة تصوير تطير حول السيارة وتبدل لقطاتها من نفسها.
 *  أغلب اللقطات من وراء ومن فوق والطريق قدامك واضح، واللقطات الجانبية والأمامية قصيرة، وما تجي إلا والطريق فاضي وتنقطع أول ما تلف أو تفرمل. */
import type { World } from '../world/world.ts';
import type { CarState } from '../types.ts';
import type { Solid, Track } from '../world/track.ts';
import { VEHICLE } from '../vehicle.ts';
import { turn } from '../physics/state.ts';
import type { Sights } from './sights.ts';
import { clamp, lookAt, nudge, sst, vnoise, type M4 } from './mat.ts';

/** زاوية حول السيارة بالدرجات (٠ = وراها، ٩٠ = يمينها)، بعد، ارتفاع، كم متر قدام السيارة تطالع، العدسة. القيمة الثانية نهاية اللقطة. */
export interface Take { name: string; a: [number, number]; r: [number, number]; h: [number, number]; ahead: [number, number]; fov: number; time: number; /** سرعة لحاق الكاميرا بالاتجاه */ hz: number; /** قطع بدل طيران */ cut?: boolean; /** الطريق ما يبان: لازم تكون قصيرة */ brief?: boolean }
export const TAKES: Take[] = [
  { name: 'drone', a: [-7, 9], r: [15, 19], h: [6.5, 9.5], ahead: [7, 9], fov: 58, time: 8, hz: .55 },
  { name: 'ground', a: [15, 5], r: [6.4, 7.0], h: [.62, .85], ahead: [3, 4], fov: 70, time: 6, hz: .95, cut: true },
  { name: 'crane', a: [-24, 6], r: [7.5, 21], h: [.9, 11], ahead: [2, 10], fov: 60, time: 8, hz: .7 },
  { name: 'eagle', a: [4, -6], r: [10, 13], h: [21, 27], ahead: [5, 6.5], fov: 56, time: 7, hz: .4 },
  { name: 'quarter', a: [46, 28], r: [7.4, 8.4], h: [1.5, 2.6], ahead: [3.5, 4.5], fov: 62, time: 6, hz: .8, cut: true },
  { name: 'sweep', a: [-52, 48], r: [12, 13], h: [4.2, 5.6], ahead: [3, 3], fov: 58, time: 9, hz: .6 },
  { name: 'dive', a: [14, -10], r: [23, 7.5], h: [17, 1.8], ahead: [11, 4], fov: 60, time: 8, hz: .55 },
  { name: 'side', a: [-96, -76], r: [6.4, 6.8], h: [.8, 1.1], ahead: [1.2, .4], fov: 54, time: 3, hz: 1, cut: true, brief: true },
  { name: 'front', a: [158, 196], r: [10.5, 8.6], h: [.8, 1.3], ahead: [.4, 0], fov: 44, time: 3, hz: 1, cut: true, brief: true },
  { name: 'heli', a: [112, 156], r: [19, 17], h: [8, 6.5], ahead: [1, 1], fov: 44, time: 3.6, hz: .8, cut: true, brief: true },
  // السيارة قدام والمعلم وراها: الزاوية تنحسب من مكان البرج
  { name: 'landmark', a: [0, 0], r: [8.4, 9.6], h: [.8, 1.5], ahead: [3, 3], fov: 72, time: 7, hz: .7 }];
const of = (n: string) => TAKES.find(t => t.name === n)!, D = Math.PI / 180;
/** وش يصير الحين في اللعب */
export interface Scene { /** تفحيط */ sliding: boolean; /** دورية تطارد */ chased: boolean; /** ما ينفع يغيب الطريق: تحدي أو زحمة */ busy: boolean; /** سيارات الخط: ما نخلي وحدة تغطي الصورة */ cars: readonly { x: number; y: number; z: number; side: number; yaw: number; model: number }[] }

class Soft { x = 0; v = 0; set(x: number) { this.x = x; this.v = 0; } step(goal: number, hz: number, dt: number) { const w = 2 * Math.PI * hz, e = Math.exp(-w * dt), d = this.x - goal, t = (this.v + w * d) * dt; this.v = (this.v - w * t) * e; this.x = goal + (d + t) * e; return this.x; } }   // خمود حرج، ثابت مع أي عدد صور

export class Cinema {
  scene: Scene = { sliding: false, chased: false, busy: false, cars: [] }; take: Take = TAKES[0]; /** لقطة جديدة بقطع في هذي الصورة */ cut = true; fov = 60;
  private t = 0; private span = 8; private queue: Take[] = []; private since = 0; private seed = 5; private slide = 0; private hidden = 0; private behind = 0; private wants = false; private sharp = 0; private time = 0; private lastZ = 0; private flip = 1;
  private dir = new Soft(); private a = new Soft(); private r = new Soft(); private h = new Soft(); private ahead = new Soft(); private lens = new Soft(); private bob = new Soft(); private up = new Soft(); private roof = new Soft(); private bank = new Soft(); private near: Solid[] = []; private at = { s: 0, d: 0 };
  constructor(private track: Track, private sights: Sights | null = null) {}
  /** من متى ما صورنا معلم، ث */ private rest = 0; private gaze = new Soft();

  private rnd() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ this.seed >>> 13) >>> 0) / 4294967296; }
  private next(open: boolean): Take {
    if (open && this.since >= 2) { this.since = 0; const b = TAKES.filter(t => t.brief && t !== this.take); return b[Math.floor(this.rnd() * b.length)]; }
    if (!this.queue.length) { this.queue = TAKES.filter(t => !t.brief && t.name !== 'landmark'); for (let i = this.queue.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; } if (this.queue[this.queue.length - 1] === this.take) this.queue.reverse(); }
    this.since++; return this.queue.pop()!;
  }
  private go(t: Take, cut: boolean) { this.cut ||= cut || !!t.cut || !!this.take.brief; this.take = t; this.t = 0; this.hidden = this.sharp = 0; this.span = t.time * (.9 + .25 * this.rnd()); this.flip = t.brief || t.name === 'eagle' || this.rnd() < .5 ? 1 : -1; }

  /** أعلى شي فوق السيارة أو بينها وبين الكاميرا: كوبري أو مظلة المحطة. يرجع ارتفاع أسفله، أو كبير إذا السماء مفتوحة */
  private cover(x: number, y: number, z: number): number { const W = this.track as unknown as { zq?: number; near?: (x: number, y: number) => { way: { name: string; air: ArrayLike<number> } | null; z: number; a: number; w: number; i: number } }; if (!W.near) return 1e9; const q = W.zq!; W.zq = 1e9; const n = W.near(x, y), way = n.way; W.zq = q; if (!way) return 1e9; if (way.name === 'stop') return n.z + 4.6; return way.air[n.i] && n.a < n.w + 2 && n.z > z + 3 ? n.z - 1.6 : 1e9; }
  private hides(c: CarState, x: number, y: number, z: number): boolean { if (((this.track as unknown as World).city?.reach(c.x, c.y, c.z + 1.2, x, y, z) ?? 1) < .8) return true; const dx = c.x - x, dy = c.y - y, l = Math.hypot(dx, dy) || 1; for (const q of this.track.solidsNear(x + dx / 2, y + dy / 2, l / 2 + 1, this.near)) { if (q.kind !== 'fixed') continue; const t = ((q.x - x) * dx + (q.y - y) * dy) / l; if (t < -.5 || t > l - 2.6) continue; if (Math.abs((q.x - x) * dy - (q.y - y) * dx) / l < q.r + .25 && q.top > z + (c.z + 1 - z) * clamp(t / l, 0, 1)) return true; } return false; }

  /** سيارة أو شاحنة بين الكاميرا والسيارة، أو الكاميرا داخلها */
  private veiled(c: CarState, x: number, y: number, z: number): boolean {
    const dx = c.x - x, dy = c.y - y, l = Math.hypot(dx, dy) || 1; for (const o of this.scene.cars) { if (Math.abs(o.x - c.x) + Math.abs(o.y - c.y) > 60 || Math.abs(o.z - c.z) > 5) continue; const big = o.model === 4, top = o.z + (big ? 4 : 1.9), w = big ? 1.7 : 1.3, h = o.side + o.yaw; for (let k = big ? -5 : -1; k <= (big ? 5 : 1); k++) { const px = o.x + Math.sin(h) * k * 1.3 - x, py = o.y + Math.cos(h) * k * 1.3 - y, t = (px * dx + py * dy) / l; if (t < -1.2 || t > l - 2.4) continue; if (Math.abs(px * dy - py * dx) / l < w && top > z + (c.z + 1 - z) * clamp(t / l, 0, 1)) return true; } } return false;
  }

  update(c: CarState, look: { yaw: number; pitch: number; back: boolean; zoom: number }, dt: number, fresh: boolean, shake: number, out: M4) {
    const T = this.track, S = this.scene, sp = Math.hypot(c.vx, c.vy), moves = sp > 2.5, slip = moves ? turn(c.yaw, Math.atan2(c.vx, c.vy)) : 0, way = c.yaw + (c.speed < 0 && moves && c.gear <= 0 ? 0 : slip * .92 * sst(2.5, 9, sp)), ground = (x: number, y: number) => { T.project(x, y, c.s, this.at); return T.height(this.at.s, this.at.d); };
    this.time += dt; this.t += dt; this.cut = false; this.slide = clamp(this.slide + (S.sliding ? dt : -dt * 1.5), 0, 1.6); this.sharp = Math.abs(c.yawRate) > .3 && sp > 6 || Math.abs(c.steerWheel) > 95 || c.brake > .5 ? this.sharp + dt : 0;
    // ---- أي لقطة
    const calm = !S.busy && !S.chased && this.slide <= 0 && sp > 9 && this.sharp <= 0 && Math.abs(c.yawRate) < .07 && c.roll < .2; let now = this.take; const Q = this.sights, sight = Q && !S.chased ? Q.k : 0; this.rest = now.name === 'landmark' ? 0 : this.rest + dt;
    if (fresh) { this.queue = []; this.since = 0; this.rest = 99; this.go(of('drone'), true); }
    else if (now.name === 'landmark' && (sight < .25 || this.slide > .5) && this.t > 1) this.go(of('drone'), false);
    else if (now.name !== 'landmark' && sight > .55 && this.rest > 9 && this.t > 2.5 && this.slide <= 0 && !this.wants) this.go(of('landmark'), false);
    else if (this.wants) { this.go(of(now.name === 'drone' ? 'eagle' : 'drone'), true); this.wants = false; }
    else if (now.brief && (this.sharp > .12 || S.busy || S.chased || this.slide > .3)) this.go(of('quarter'), true);
    else if (this.slide > .9 && now.name !== 'sweep' && now.name !== 'eagle' && this.t > 1) this.go(of(this.rnd() < .65 ? 'sweep' : 'eagle'), false);
    else if (this.t > this.span) { const n = S.chased ? of((['drone', 'eagle', 'crane', 'quarter'] as const)[Math.floor(this.rnd() * 4)]) : this.slide > .5 ? of(now.name === 'sweep' ? 'eagle' : 'sweep') : this.next(calm); if (n === now) { this.t = 0; this.flip = -this.flip; } else this.go(n, false); }
    now = this.take; const cut = this.cut, u = clamp(this.t / this.span, 0, 1), e = u * u * (3 - 2 * u) * .5 + u * .5, mix = (p: [number, number]) => p[0] + (p[1] - p[0]) * e, big = Math.min(VEHICLE.chase, 1.35);
    // ---- سقف فوق: الكوبري أو المظلة، ننزل قبل ما نوصله
    let roof = 1e9; for (let k = -1; k < 8; k++) { const f = k < 0 ? 0 : k * .38 * Math.max(sp, 6), g = moves ? Math.atan2(c.vx, c.vy) : c.yaw; roof = Math.min(roof, this.cover(c.x + Math.sin(g) * f, c.y + Math.cos(g) * f, c.z)); } for (let k = 1; k < 6; k++) roof = Math.min(roof, this.cover(c.x + (out[12] - c.x) * k / 5, c.y + (out[13] - c.y) * k / 5, c.z));
    const low = roof < 1e8 ? 1 : 0; if (fresh) this.roof.set(low); const under = clamp(this.roof.step(low, low ? .7 : .45, dt), 0, 1), top = 1.9;
    // ---- الحركة كلها بوزن: مثل طيارة تصوير
    const G = { a: mix(now.a) * D * this.flip, r: mix(now.r) * big, h: mix(now.h) * (now.h[0] < 2 && now.h[1] < 3 ? 1 : big), f: mix(now.ahead), v: now.fov + 5 * sst(12, 45, sp) }, k = now.brief || now.cut ? 1.1 : .42, shows = now.name === 'landmark' && !!Q; if (shows) G.a = clamp(turn(this.dir.x, Q!.bearing), -.62, .62);
    if (cut) { this.a.set(G.a); this.r.set(G.r); this.h.set(G.h); this.ahead.set(G.f); this.lens.set(G.v); this.up.set(0); this.gaze.set(0); } if (fresh) { this.dir.set(way); this.bob.set(0); this.bank.set(0); this.lastZ = c.z; }
    let a = this.a.step(G.a, k, dt), r = this.r.step(G.r, k, dt), h = this.h.step(G.h, k, dt); const ahead = this.ahead.step(G.f, k, dt), dir = this.dir.step(this.dir.x + turn(this.dir.x, way), this.slide > .4 ? .22 : now.hz, dt);
    this.bob.x = clamp(this.bob.x + this.lastZ - c.z, -2.2, 2.2) * Math.exp(-dt * 5); this.lastZ = c.z; const z0 = c.z + this.bob.x;
    h += (Math.min(h, top) - h) * under; r += (Math.min(r, 8.5) - r) * under; a += (clamp(a, -.3, .3) - a) * under * (now.brief ? 0 : 1);
    const azimuth = dir + a + look.yaw + (look.back ? Math.PI : 0), pull = clamp(-look.pitch, -.6, 1), lift = Math.max(.5, h + pull * r * .8), px = c.x - Math.sin(azimuth) * r * look.zoom, py = c.y - Math.cos(azimuth) * r * look.zoom; let need = 0;
    const base = z0 + lift; for (let i = 0; i < 5; i++) { const t = i / 5, z = base + (c.z + 1.1 - base) * t; need = Math.max(need, (ground(px + (c.x - px) * t, py + (c.y - py) * t) + (i ? .35 : .55) - z) / (1 - t)); }
    if (cut) this.up.set(need); let pz = base + this.up.step(need, need > this.up.x ? 2.6 : .8, dt); pz = Math.max(pz, ground(px, py) + .35);
    // عمود أو شجرة تغطي السيارة: نقطع للقطة ثانية
    this.hidden = this.hides(c, px, py, pz) ? this.hidden + dt : 0; if (this.hidden > .45 && this.t > 1.2) { this.t = this.span + 1; this.hidden = 0; }
    this.behind = this.veiled(c, px, py, pz) ? this.behind + dt : 0; if (this.behind > .18 && now.name !== 'eagle') { this.behind = 0; this.queue = this.queue.filter(t => t.name !== 'drone'); this.wants = true; }
    const tx = c.x + Math.sin(dir) * ahead * (1 - .7 * under), ty = c.y + Math.cos(dir) * ahead * (1 - .7 * under), rise = clamp((ground(tx, ty) - c.z), -2.5, 2.5) * .6, n = (f: number, q: number) => vnoise(this.time * f, q * 3.1, q) * shake, tilt = this.bank.step(clamp(-c.yawRate * .11, -.09, .09) * sst(5, 14, sp) * (now.brief ? .3 : 1), .6, dt), air = sst(3, 9, h);
    const flat = Math.max(Math.hypot(tx - px, ty - py), 1), half = Math.atan(Math.tan(this.lens.x * Math.PI / 360) * 9 / 16), idle = Math.atan2(z0 + 1.05 + rise - pz, flat), more = this.gaze.step(shows && Q ? Math.max(0, Math.min(Q.top + .05 - half, half - Math.atan2(pz - c.z - .15, Math.max(Math.hypot(c.x - px, c.y - py) - 1.2, 2))) - idle) * (1 - under) * (look.back ? 0 : 1) : 0, .5, dt);
    lookAt(px, py, pz, tx, ty, pz + Math.tan(clamp(idle + more, -1.4, 1.2)) * flat, tilt * Math.cos(a), out); const w = .0018 + .0022 * (1 - air) * sst(6, 30, sp); nudge(out, .05 * n(.7, 51) * (1 + air), .05 * n(.6, 52) * (1 + air), 0, w * n(1.6 + 3 * (1 - air), 53) - (h < 2 ? .02 : 0), w * n(1.4 + 3 * (1 - air), 54), w * .7 * n(1.1, 55)); this.fov = this.lens.step(G.v, k, dt);
  }
}
