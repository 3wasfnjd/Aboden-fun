/** وقف الزمن: العالم واقف والكاميرا تتجول. جولة تمشي لحالها حول السيارة واللي حولها، أو بيدك: السحب يلف النظر والعصا تمشي.
 *  ما فيها شي من المتصفح، فتشتغل في الفحص بدون شاشة. */
import type { CarState } from '../types.ts';
import type { World } from '../world/world.ts';
import type { View } from './cameras.ts';
import { clamp, lookAt, sst } from './mat.ts';
import { turn } from '../physics/state.ts';

export interface Body { x: number; y: number; z: number; h: number }
/** محطات الجولة: الوقت، البعد، الارتفاع، فتحة العدسة، وكم تروح للسيارة الثانية ٠ … ١ */
const TOUR: readonly (readonly [number, number, number, number, number])[] = [[0, 6.0, 1.30, 56, 0], [5, 4.9, .50, 62, 0], [10, 5.2, .95, 54, 0], [15, 10.5, 5.8, 58, .15], [20, 12.5, 2.6, 52, .55], [25, 8.0, 1.0, 54, .2], [29, 6.0, 1.30, 56, 0]];
const LONG = TOUR[TOUR.length - 1][0], /** أبعد مكان عن السيارة */ FAR = 70, /** سرعة المشي م/ث */ WALK = 7.5;
/** منحنى ناعم يمر بالمحطات ويقفل على نفسه */
function along(t: number, k: number) {
  const n = TOUR.length - 1, q = ((t % LONG) + LONG) % LONG; let i = 0; while (i < n - 1 && q >= TOUR[i + 1][0]) i++; const at = (j: number) => TOUR[(j + n) % n][k], T = (j: number) => TOUR[(j + n) % n][0] + Math.floor(j / n) * LONG, a = T(i), b = T(i + 1), h = b - a, u = (q - a) / h, m0 = (at(i + 1) - at(i - 1)) / (b - T(i - 1)) * h, m1 = (at(i + 2) - at(i)) / (T(i + 2) - a) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * at(i) + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * at(i + 1) + (u3 - u2) * m1;
}

export class Roam {
  /** الجولة شغالة لحالها، أو بيد اللاعب */ tour = true;
  /** مقطع طولي: نبعد شوي حتى تبان السيارة كاملة */ tall = false;
  private x = 0; private y = 0; private z = 0; private yaw = 0; private pitch = 0; private fov = 56; private t = 0; private angle = 0; private from = { r: 7, h: 1.6, fov: 56, yaw: 0, pitch: 0 }; private near_ = 1; private fresh = true; private goYaw = 0; private goPitch = 0; private vx = 0; private vy = 0; private vz = 0; private sx = 0; private sy = 0; private other: Body | null = null; private ox = 0; private oy = 0; private oz = 0;
  constructor(private W: World) {}

  /** تبدأ من مكان الكاميرا الحالي؛ ومن داخل السيارة تبدأ من وراها */
  begin(v: View, c: CarState, cars: readonly Body[], tour = true) {
    const m = v.matrix, inside = !!v.inCar || Math.hypot(m[12] - c.x, m[13] - c.y) < 2.2; if (inside) { const a = c.yaw + Math.PI - .35; this.x = c.x + Math.sin(a) * 7; this.y = c.y + Math.cos(a) * 7; this.z = c.z + 1.9; this.yaw = Math.atan2(c.x - this.x, c.y - this.y); this.pitch = -.12; this.fov = 58; } else { this.x = m[12]; this.y = m[13]; this.z = m[14]; this.yaw = Math.atan2(-m[8], -m[9]); this.pitch = Math.asin(clamp(-m[10], -1, 1)); this.fov = v.fov; }
    this.vx = this.vy = this.vz = this.sx = this.sy = 0; this.goYaw = this.yaw; this.goPitch = this.pitch; this.follow(c, cars, tour); return inside;
  }
  /** الجولة تكمل من مكان الكاميرا الآن، بدون قفزة */
  follow(c: CarState, cars: readonly Body[], on = true) {
    this.tour = on; this.goYaw = this.yaw; this.goPitch = this.pitch; if (!on) return; this.t = 0; this.fresh = true; this.angle = Math.atan2(this.x - c.x, this.y - c.y); const f = this.from, tx = c.x, ty = c.y, tz = c.z + .8, d = Math.hypot(tx - this.x, ty - this.y); f.r = d; f.h = this.z - c.z; f.fov = this.fov; f.yaw = turn(Math.atan2(tx - this.x, ty - this.y), this.yaw); f.pitch = this.pitch - Math.atan2(tz - this.z, Math.max(d, .5));
    // أقرب سيارة حولنا: دورية أو من الزحمة
    let best = 42; this.other = null; for (const o of cars) { const l = Math.hypot(o.x - c.x, o.y - c.y); if (l > 4 && l < best && Math.abs(o.z - c.z) < 5 && !this.W.city.blocked(c.x, c.y, o.x, o.y)) { best = l; this.other = o; } } const o = this.other; this.ox = o ? o.x - c.x : 0; this.oy = o ? o.y - c.y : 0; this.oz = o ? o.z - c.z : 0; const l = Math.hypot(this.ox, this.oy), k = l > 20 ? 20 / l : 1; this.ox *= k; this.oy *= k; this.oz *= k;
  }
  /** السحب على الشاشة، راديان */
  look(yaw: number, pitch: number) { if (this.tour) this.hand(); this.goYaw += yaw; this.goPitch = clamp(this.goPitch + pitch, -1.35, 1.2); }
  /** العصا: يمين وقدام، −١ … ١ */
  glide(x: number, y: number) { if (this.tour && Math.hypot(x, y) > .05) this.hand(); this.sx = x; this.sy = y; }
  private hand() { this.tour = false; this.goYaw = this.yaw; this.goPitch = this.pitch; }

  update(dt: number, c: CarState, cars: readonly Body[], v: View) {
    const px = this.x, py = this.y, pz = this.z; if (this.tour) this.circle(dt, c); else this.walk(dt, c); const wx = this.x, wy = this.y; this.above = this.tour ? -1e9 : pz; this.out(c.x, c.y, c.z, c.yaw); for (const o of cars) if (Math.abs(o.x - this.x) < 7 && Math.abs(o.y - this.y) < 7) this.out(o.x, o.y, o.z, o.h); this.keep(c);
    // الخروج من السيارة ما يدخلنا في جدار: الأولى الجدار
    if (this.inWall()) { if (this.tour) { this.x = wx; this.y = wy; } else { /* محشورة بين سيارة وجدار: ترتفع وتطلع */ this.x = px; this.y = py; this.z = pz + dt * 6; this.vz = 0; } }
    if (this.tour) { const s = 1 - sst(0, 2.2, this.t), f = this.from, tx = this.tx, ty = this.ty, tz = this.tz; this.yaw = Math.atan2(tx - this.x, ty - this.y) + f.yaw * s; this.pitch = clamp(Math.atan2(tz - this.z, Math.max(Math.hypot(tx - this.x, ty - this.y), .5)) + f.pitch * s, -1.4, 1.3); }
    const cp = Math.cos(this.pitch); lookAt(this.x, this.y, this.z, this.x + Math.sin(this.yaw) * cp, this.y + Math.cos(this.yaw) * cp, this.z + Math.sin(this.pitch), 0, v.matrix); v.fov = this.fov; v.mode = 'free'; v.inCar = null; v.shot = ''; v.distance = Math.hypot(this.x - c.x, this.y - c.y, this.z - c.z);
  }
  private tx = 0; private ty = 0; private tz = 0;
  private circle(dt: number, c: CarState) {
    this.t += dt; const t = this.t, s = sst(0, 2.8, t), f = this.from, mix = (a: number, b: number) => a + (b - a) * s, w = this.other ? clamp(along(t, 4), 0, 1) * s : 0, r = mix(f.r, along(t, 1) * (this.tall ? 1.35 : 1) + w * 2), h = mix(f.h, along(t, 2)); this.angle += dt * sst(-.3, 1.6, t) * .62 / Math.sqrt(Math.max(r, 4) / 5); this.fov = mix(f.fov, along(t, 3));
    const x = this.tx = c.x + this.ox * w, y = this.ty = c.y + this.oy * w, z = this.tz = c.z + .8 + this.oz * w, bx = x + Math.sin(this.angle) * r, by = y + Math.cos(this.angle) * r, bz = c.z + h + this.oz * w;
    // مبنى في الطريق: نقرب على نفس خط النظر قبل ما نوصله، وإذا ضاق المكان نرتفع فوق السيارة
    const C = this.W.city, free = (a: number) => C.reach(x, y, z + .4, x + Math.sin(a) * r, y + Math.cos(a) * r, bz); const k = free(this.angle); let ahead = k; for (let i = 1; i <= 8; i++) ahead = Math.min(ahead, free(this.angle + i * .11)); if (this.fresh) { this.fresh = false; this.near_ = k; } this.near_ = ahead < this.near_ ? ahead + (this.near_ - ahead) * Math.exp(-dt * 4.5) : this.near_ + (ahead - this.near_) * (1 - Math.exp(-dt * 1.6)); const q = clamp(Math.min(this.near_, k), .04, 1), l = r * q, up = Math.max(0, 4 - l) * 1.4 * (1 - w); this.x = x + (bx - x) * q; this.y = y + (by - y) * q; this.z = Math.max(bz, z + (bz - z) * q) + up;
  }
  private walk(dt: number, c: CarState) {
    const e = 1 - Math.exp(-dt * 14), g = 1 - Math.exp(-dt * 5); this.yaw += (this.goYaw - this.yaw) * e; this.pitch += (this.goPitch - this.pitch) * e; this.fov += (58 - this.fov) * (1 - Math.exp(-dt * 1.5)); const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), l = Math.hypot(this.sx, this.sy), q = l > 1 ? 1 / l : 1, a = this.sx * q * WALK, b = this.sy * q * WALK; this.vx += (sn * cp * b + cs * a - this.vx) * g; this.vy += (cs * cp * b - sn * a - this.vy) * g; this.vz += (sp * b - this.vz) * g;
    const C = this.W.city, solid = (x: number, y: number) => { const B = C.at(x, y); return !!B && B.h > this.z - .45; }, x0 = this.x, y0 = this.y, nx = x0 + this.vx * dt, ny = y0 + this.vy * dt, m = .45, ax = Math.sign(this.vx) * m, ay = Math.sign(this.vy) * m; { const B = C.at(x0, y0), z1 = this.z + this.vz * dt; this.z = B && this.z >= B.h + .44 ? Math.max(z1, B.h + .5) : z1; } if (!solid(nx + ax, y0)) this.x = nx; else this.vx = 0; if (!solid(this.x, ny + ay)) this.y = ny; else this.vy = 0;
    const d = Math.hypot(this.x - c.x, this.y - c.y); if (d > FAR) { this.x = c.x + (this.x - c.x) * FAR / d; this.y = c.y + (this.y - c.y) * FAR / d; }
  }
  /** ما تدخل في جسم سيارة: بيضاوي حولها، والخروج منه سلس */
  private out(x: number, y: number, z: number, h: number) { const up = (this.z - z) / 2.35; if (up > 1 || up < -.5) return; const sn = Math.sin(h), cs = Math.cos(h), dx = this.x - x, dy = this.y - y, k = Math.sqrt(Math.max(1 - Math.max(up, 0) ** 4, 0)), A = 1.55 * k, B = 3.25 * k, a = dx * cs - dy * sn, b = dx * sn + dy * cs, l = Math.hypot(a / A, b / B); if (this.above > z + 2.08 && Math.abs(a) < 1.35 && Math.abs(b) < 2.95) { this.z = Math.max(this.z, z + 2.1); this.vz = Math.max(this.vz, 0); return; } if (l >= 1 || k < .05) return; const q = 1 / Math.max(l, .05), a1 = l < .05 ? A : a * q, b1 = b * q; this.x = x + a1 * cs + b1 * sn; this.y = y - a1 * sn + b1 * cs; }
  /** ارتفاع الكاميرا قبل هذي الخطوة: إذا كانت فوق السقف تمشي عليه وما تغوص */ private above = -1e9;
  private inWall() { const B = this.W.city.at(this.x, this.y); return !!B && B.h > this.z; }
  /** فوق الأرض وتحت السقف */
  private keep(c: CarState) { const W = this.W, g = W.ground(this.x, this.y) + .32, top = Math.min(W.lid(this.x, this.y, c.z + 1) - .5, c.z + 45); this.z = Math.max(Math.min(this.z, top), g); }
}
