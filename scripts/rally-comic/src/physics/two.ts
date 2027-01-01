/** المشي على كفرين: السيارة ترتفع على جنب وتتوازن فوق كفرين. الوزن فوق نقطة التلامس مثل عصا واقفة: تميل زيادة تنقلب، وتنقص ترجع على الأربع.
 *  الدركسون يوازنها: تلف لجهة الكفرين اللي على الأرض فتنزل، وتلف عكسها فترتفع. وهي تلف فعلاً مع الدركسون، فلازم تصلّح الخط كل شوي. */
import { DT, G } from './params.ts';
import { atan2, cos, sin } from './num.ts';
import type { Car, Controls } from './car.ts';
import { VEHICLE } from '../vehicle.ts';
import { setup } from './setup.ts';
/** السيارات اللي تقدر */ export const LIFTS = new Set(['lj70']);
/** زاوية التوازن، وأقل زاوية قبل ما ترجع، وأكبر زاوية قبل ما تنقلب */ export const EVEN = .86, LOW = .34, HIGH = 1.30;
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
/** حافة الكفر من الموديل نفسه: بعدها عن وسط الكفر، وارتفاعها فوق أسفله. وبعدها أعرض نقاط الهيكل: بعدها عن وسط السيارة، وارتفاعها */
const EDGE = [.014, -.001, .059, -.001, .086, .001, .106, .010, .119, .025, .129, .066, .133, .16], FLANK = [.748, .24, .939, .331, .965, .517];
/** كم يرتفع وسط قاعدة السيارة عشان أوطى نقطة فيها تلمس الأرض بالضبط */
export function rise(half: number, heave: number, th: number) { const s = sin(th), c = cos(th); let h = -9; for (let i = 0; i < EDGE.length; i += 2) h = Math.max(h, s * (half + EDGE[i]) - c * (EDGE[i + 1] + heave)); for (let i = 0; i < FLANK.length; i += 2) h = Math.max(h, s * FLANK[i] - c * FLANK[i + 1]); return h; }
export class TwoWheels {
  on = false; /** الجهة اللي على الأرض: يمين +١ */ side = 1; th = 0; om = 0; /** من بداية الرفعة: ثواني وأمتار */ time = 0; dist = 0; /** مساعدة التوازن ٠ … ١ */ help = .5; /** كيف انتهت آخر مرة */ ended: '' | 'down' | 'flip' | 'hit' = '';
  /** انقلبت على جنبها: ثواني، ٠ = لا */ fallen = 0; /** موزونة على كفرين واللاعب متحكم */ get up() { return this.on && !this.fallen; } private rising = false; private down = false; private vz = 0; /** فرق حافة الكفر عن نقطة الارتكاز. ينطرح كل خطوة، وإلا يتجمع وترتفع السيارة لحالها */ private up_ = 0; private keep = NaN; private line = 0; /** سرعة خط الكفرين، وآخر سرعة أعطيناها للسيارة: الفرق صدمة */ private v = 0; private was = [0, 0]; /** لفة مستمرة تتوازن معها السيارة لحالها */ private lean = 0; private sd = { s: 0, d: 0 };
  /** وزنية الكفرين: ميزان حقيقي من ارتفاع الثقل وعرض السيارة، بدون رفع جاهز */ real = false; /** مساعدة القيادة من الإعدادات ٠ … ١ */ aid = .5; even = EVEN; low = LOW; high = HIGH; private slip = 0;
  reset() { this.on = this.rising = this.down = this.real = false; this.even = EVEN; this.low = LOW; this.high = HIGH; this.slip = 0; this.fallen = this.th = this.om = this.time = this.dist = 0; this.ended = ''; }
  get able() { return LIFTS.has(VEHICLE.id) && !setup().tune.ski; }
  can(c: Car) { return this.able && !this.on && c.speed > 8 && c.speed < 35 && c.air < .05 && c.R[8] > .93 && !c.wheel.back && Math.abs(c.sideSpeed) < 5; }
  /** زر الرفع: ترفع، أو تنزل على مهلها إذا كانت مرفوعة. turn = الدركسون */
  ask(c: Car, turn: number) { if (this.on) { if (!this.fallen) this.down = true; return true; } if (!this.can(c)) return false; this.reset(); this.on = this.rising = true; this.side = turn > .15 ? -1 : 1; this.th = Math.max(.02, this.side * c.roll); this.om = 1.2; this.vz = 0; this.up_ = 0; this.v = c.speed; this.was[0] = c.vel[0]; this.was[1] = c.vel[1]; this.lean = 0; this.keep = NaN; c.emit('liftOff', .35); return true; }
  /** خطوة كاملة بدل فيزياء الأربع كفرات */
  step(c: Car, u: Controls) {
    const p = c.p, g = c.track, R = c.R, W = c.wheel, e = this.side, hx = e * (p.trackHalf + .10), ym = (p.yFront + p.yRear) / 2, L = p.wheelbase, lx = hx, ly = ym - p.cgY, lz = -p.cgZ;
    const x0 = c.pos[0], y0 = c.pos[1], z0 = c.pos[2]; let px = x0 + R[0] * lx + R[3] * ly + R[6] * lz, py = y0 + R[1] * lx + R[4] * ly + R[7] * lz; const pz = z0 + R[2] * lx + R[5] * ly + R[8] * lz - this.up_; let yaw = c.yaw, v = this.v + (c.vel[0] - this.was[0]) * sin(yaw) + (c.vel[1] - this.was[1]) * cos(yaw);
    // ---- السرعة والاتجاه
    let kick = W.gas > .02 ? W.gas * c.fit * c.kick * 4.2 * clamp((33 - v) / 6, 0, 1) : -.55; if (this.fallen) kick = this.th > 1.45 ? v > .15 ? -6.5 : -v / DT : -1; v = Math.max(0, v + (kick - (this.fallen ? 0 : W.stop * 5) - .0012 * v * v) * DT); const turn = this.fallen ? 0 : clamp(W.turn, -1, 1); let r = turn * (this.real ? .50 * Math.min(1, v / 8) * Math.min(1, 15 / Math.max(v, 1)) : .20 * Math.min(1, v / 10)) + c.pull * 2; const side = v * r;
    // على الطريق: تمشي مع خطه لحالها، والدركسون يبعدها عنه شوي ويوازنها
    { const q = (g as unknown as { along?(x: number, y: number, yaw: number): { h: number; d: number } | null }).along?.(px, py, yaw); if (q) { if (this.keep !== this.keep || Math.abs(q.d - this.keep) > 6) this.keep = this.line = q.d; this.keep += (turn * 1.2 + (this.line - this.keep) * .3) * DT; r += clamp(q.h * 1.1 - (q.d - this.keep) * .05, -.22, .22) * (this.real ? .5 * this.aid : this.help * 2); } else this.keep = NaN; } yaw += r * DT; px += sin(yaw) * v * DT; py += cos(yaw) * v * DT; if (this.slip) { px += cos(yaw) * this.slip * DT; py -= sin(yaw) * this.slip * DT; this.slip *= 1 - DT * 5; if (Math.abs(this.slip) < .01) this.slip = 0; }
    // ---- الميلان
    const off = this.th - this.even; this.lean += (turn - this.lean) * DT / 1.1; let a: number; if (this.fallen) { this.fallen += DT; a = this.th < 1.5 ? 6 : 0; if (this.th >= 1.5 && this.om > 0) { if (this.om > .6) c.emit('hit', .7, this.side); this.om = 0; this.th = 1.505; } } else if (this.down || v < 5) a = 5 * (-1.25 - this.om); else if (this.rising) { a = 9 * (Math.min(1.5, 2.6 * (EVEN - this.th) + .04) - this.om); if (this.th > EVEN - .05) this.rising = false; }
    else if (this.real) {
      // عصا واقفة على حافة الكفر: الجاذبية تبعدها عن التوازن، واللفة ترجعها. R = بعد الثقل عن الحافة، k2 = تربيع نصف قطر دوران الهيكل حول طوله
      const R = Math.hypot(p.trackHalf, p.cgZ), k2 = p.Iroll / (p.bodyMass + 4 * p.cornerMass), K = R / (R * R + k2); a = K * (G * sin(off) * (1 - .62 * this.aid) - e * side * cos(off)) - (.35 + 1.1 * this.aid) * this.om + .05 * sin(this.time * 1.27 + e);
    } else a = (1.2 - 1.7 * this.help) * off - e * (turn - .65 * this.lean) * 1.9 - (.6 + .8 * this.help) * this.om + .11 * sin(this.time * 1.27 + e) + .07 * sin(this.time * 2.9 + 1); this.om = clamp(this.om + a * DT, -2.6, 2.6); this.th = Math.max(0, this.th + this.om * DT);
    // ---- الأرض تحت الكفرين
    const cs = cos(yaw), sn = sin(yaw), at = (k: number) => { const x = px + sn * L / 2 * k, y = py + cs * L / 2 * k, i = (k > 0 ? 0 : 2) + (e > 0 ? 1 : 0); g.project(x, y, c.ws[i], this.sd); c.ws[i] = this.sd.s; c.wd[i] = this.sd.d; const z = g.height(this.sd.s, this.sd.d), q = c.look(this.sd.s, this.sd.d); c.cx[i] = x; c.cy[i] = y; c.cz[i] = z; c.soft[i] = q.soft; c.dirt[i] = q.dirt; c.water[i] = q.water; return z; }, hF = at(1), hR = at(-1), z = (hF + hR) / 2, fly = pz + (this.vz - G * DT) * DT, over = z < fly - .03, nz = over ? fly : Math.min(z, pz + Math.max(.6, v * .30) * DT + Math.max(0, z - pz - .12));   // درجة صغيرة في الأسفلت تنصعد بهدوء، ما ترمي السيارة
    if (over) this.vz -= G * DT; else this.vz += (clamp((nz - pz) / DT, -v * .4, v * .22) - this.vz) * Math.min(1, DT / .08);
    c.attitude(yaw, atan2(hF - hR, L), e * this.th); c.pos[0] = px - R[0] * lx - R[3] * ly - R[6] * lz; c.pos[1] = py - R[1] * lx - R[4] * ly - R[7] * lz; this.up_ = rise(p.trackHalf, c.heave[e > 0 ? 1 : 0], this.th) - Math.abs(hx) * sin(this.th); c.pos[2] = nz + this.up_ - R[2] * lx - R[5] * ly - R[8] * lz; c.vel[0] = clamp((c.pos[0] - x0) / DT, -60, 60); c.vel[1] = clamp((c.pos[1] - y0) / DT, -60, 60); c.vel[2] = clamp((c.pos[2] - z0) / DT, -9, 9); this.v = v; this.was[0] = c.vel[0]; this.was[1] = c.vel[1]; c.rot[0] = -R[2] * r; c.rot[1] = e * this.om - R[5] * r; c.rot[2] = -R[8] * r; c.acc.fill(0);
    // ---- الكفرات: اللي على الأرض شايلة الوزن، واللي فوق مرتخية وتدور لحالها
    for (let i = 0; i < 4; i++) { const low = (i & 1 ? 1 : -1) === e, h = low ? .045 : -.095; c.heaveV[i] = 0; c.heave[i] += (h - c.heave[i]) * .012; c.load[i] = low ? 2 * c.load0(i) : 0; c.slipX[i] = 0; c.slipY[i] = low ? .4 * Math.abs(turn) * v * .2 : 0; c.spinV[i] = low ? v / p.tyreR : c.spinV[i] * .99985; c.spin[i] += c.spinV[i] * DT; if (!low) { c.soft[i] = c.dirt[i] = c.water[i] = 0; } }
    void u; if (this.fallen) return; this.time += DT; this.dist += v * DT;
    if (over && pz - z > .25) this.end(c, 'down'); else if ((!this.rising || this.down || v < 5) && this.th < this.low && this.om <= 0) this.end(c, 'down'); else if (this.th > this.high) this.fall('flip');
  }
  /** ارتفعت لحالها من اللفة: نكمل من نفس الميلان وسرعته وسرعة السيارة */
  take(c: Car, e: number) { const p = c.p; this.reset(); this.on = this.real = true; this.side = e; this.th = e * c.roll; this.om = clamp(e * c.rot[1], 0, 2.2); this.vz = 0; this.up_ = rise(p.trackHalf, c.heave[e > 0 ? 1 : 0], this.th) - (p.trackHalf + .10) * sin(this.th); this.v = Math.max(0, c.speed); this.slip = c.sideSpeed; this.was[0] = c.vel[0]; this.was[1] = c.vel[1]; this.lean = 0; this.keep = NaN; this.even = atan2(p.trackHalf, p.cgZ); this.low = .10; this.high = Math.min(1.34, this.even + .62); c.emit('liftOff', .3); }
  private fall(why: 'flip') { this.ended = why; this.fallen = DT; this.rising = this.down = false; this.om = Math.max(this.om, .5); }
  end(c: Car, why: 'down' | 'hit') { this.on = this.rising = this.down = false; this.ended = why; for (let i = 0; i < 4; i++) c.bendX[i] = c.bendY[i] = 0; }
}
