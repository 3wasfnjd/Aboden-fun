/** قماش الشماغ: شبكة خيوط ٦ حول الراس × ٤ لتحت، كتل ونوابض (Verlet). تتأثر بالجاذبية وتسارع السيارة والهوا، وما تدخل في الرقبة. الشيدر يحرك أطراف القماش مع أقرب أربع عقد. */
import type { CarState } from '../types';
export const ACROSS = 6, DOWN = 4, TOP = 1.10, STEP = .075; const C = [-.365, -.43], R = [.115, .135];
export class Cloth {
  /** إزاحة كل عقدة عن مكانها، م */ readonly out = new Float32Array(ACROSS * DOWN * 4); private rest = new Float32Array(ACROSS * DOWN * 3); private p = new Float32Array(ACROSS * DOWN * 3); private q = new Float32Array(ACROSS * DOWN * 3); private left = 0; private t = 0;
  constructor() { for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) { const a = i / ACROSS * 6.283185, o = (j * ACROSS + i) * 3; this.rest[o] = C[0] + Math.sin(a) * R[0] * (1 + j * .10); this.rest[o + 1] = C[1] + Math.cos(a) * R[1] * (1 + j * .10); this.rest[o + 2] = TOP - j * STEP; } this.p.set(this.rest); this.q.set(this.rest); }
  /** open = الشباك مفتوح */
  step(c: CarState, dt: number, open: boolean) {
    this.left = Math.min(this.left + dt, .05); const h = 1 / 120, P = this.p, Q = this.q, Z = this.rest, v = Math.min(Math.abs(c.speed), 45); while (this.left >= h) {
      this.left -= h; this.t += h; const t = this.t, gust = .6 + .4 * Math.sin(t * 3.1) * Math.sin(t * 1.27 + 1), wind = (open ? .0105 : .0016) * v * v * gust; for (let j = 1; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
        const o = (j * ACROSS + i) * 3, w = j / (DOWN - 1), f = [-c.ax * 0 - clamp(c.ay, 12) * .9 + (open ? .5 : .12) * v * .1 * Math.sin(t * 17 + i * 1.7 + j), -clamp(c.ax, 12) * .9 - wind * w, -clamp(c.az, 16) * .55 + wind * .28 * w * (1 + Math.sin(t * 23 + i * 2.1))];
        for (let k = 0; k < 3; k++) { const x = P[o + k], stiff = 150 - 95 * w, a = f[k] + (Z[o + k] - x) * stiff; const nx = x + (x - Q[o + k]) * .955 + a * h * h; Q[o + k] = x; P[o + k] = nx; } }
      // الخيوط ما تتمدد: لتحت وعلى الجنب
      for (let n = 0; n < 3; n++) for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) { const o = j * ACROSS + i; if (j) this.tie(o - ACROSS, o, j === 1 ? 0 : .5); if (j) this.tie(o, j * ACROSS + (i + 1) % ACROSS, .5); }
      // ما تدخل في الرقبة
      for (let o = ACROSS * 3; o < P.length; o += 3) { const x = (P[o] - C[0]) / R[0], y = (P[o + 1] - C[1]) / R[1], l = Math.hypot(x, y); if (l < .93) { P[o] = C[0] + x / l * .93 * R[0]; P[o + 1] = C[1] + y / l * .93 * R[1]; } }
    }
    for (let n = 0; n < ACROSS * DOWN; n++) for (let k = 0; k < 3; k++) { const x = P[n * 3 + k] - Z[n * 3 + k]; this.out[n * 4 + k] = Number.isFinite(x) ? Math.max(-.09, Math.min(.09, x)) : 0; }
  }
  private tie(a: number, b: number, share: number) { const P = this.p, Z = this.rest; a *= 3; b *= 3; const want = Math.hypot(Z[a] - Z[b], Z[a + 1] - Z[b + 1], Z[a + 2] - Z[b + 2]), dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], l = Math.hypot(dx, dy, dz) || 1, e = (l - want) / l; if (e <= 0 && l > want * .8) return; const s = e * share, r = e * (1 - share); P[a] += dx * s; P[a + 1] += dy * s; P[a + 2] += dz * s; P[b] -= dx * r; P[b + 1] -= dy * r; P[b + 2] -= dz * r; }
}
const clamp = (x: number, m: number) => Math.max(-m, Math.min(m, x));
