/** انبعاج هيكل السيارة: شبكة صغيرة حول السيارة، كل خلية فيها كم اندفع المعدن وكم انقشر الدهان. نقطة الهيكل تقرأ منها مرة وحدة، فالتكلفة ثابتة مهما كثرت الصدمات. */
import { gives, grown, press } from '../damage/field';
import type { DamageNow, Dent } from '../damage/types';
import type { GL } from './gl';

export const GRID = [16, 40, 14] as const, LO = [-1.3, -3.1, -.05] as const, SIZE = [2.6, 6.2, 2.35] as const;
const [NX, NY, NZ] = GRID, CELLS = NX * NY * NZ, STEP = [SIZE[0] / NX, SIZE[1] / NY, SIZE[2] / NZ];
export class Crumple {
  readonly texture: WebGLTexture; /** ٠ = السيارة سليمة */ on = 0; private base = new Float32Array(CELLS * 4); private work = new Float32Array(CELLS * 4); private out = new Float32Array(CELLS * 4); private baked = new Set<Dent>(); private state: object | null = null; private version = -1; private t = -1; private rest = 0;
  constructor(private g: GL) { this.texture = g.createTexture()!; g.bindTexture(g.TEXTURE_3D, this.texture); g.texStorage3D(g.TEXTURE_3D, 1, g.RGBA16F, NX, NY, NZ); for (const [p, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_R, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_3D, p, v); }
  update(D: DamageNow | null | undefined) {
    if (!D || !D.state.dents.length) { this.on = 0; this.baked.clear(); this.base.fill(0); this.state = null; this.version = -1; return; }
    const S = D.state, t = D.t, back = this.state !== S || t < this.t - .001; if (back) { this.base.fill(0); this.baked.clear(); this.state = S; this.rest = 0; } else if (S.version === this.version && this.rest <= 0) { this.t = t; return; } this.t = t; if (S.version !== this.version) this.rest = 1; this.version = S.version;
    const live: Dent[] = []; for (const q of S.dents) { if (this.baked.has(q) || q.t0 > t) { if (q.t0 > t) this.rest = 1; continue; } if (t > q.t1 + .9) { this.add(this.base, q, q.depth); this.baked.add(q); } else live.push(q); }
    this.work.set(this.base); for (const q of live) this.add(this.work, q, q.depth * grown(q, t)); if (!live.length && !S.dents.some(q => q.t0 > t)) this.rest = 0; this.send();
  }
  private add(A: Float32Array, q: Dent, depth: number) {
    const far = 1.25 + depth, x0 = Math.min(q.x, q.x + q.sx) - far, x1 = Math.max(q.x, q.x + q.sx) + far, y0 = Math.min(q.y, q.y + q.sy) - far, y1 = Math.max(q.y, q.y + q.sy) + far, lim = (v: number, k: number, n: number) => Math.min(Math.max(Math.floor((v - LO[k]) / STEP[k]), 0), n - 1), a0 = lim(x0, 0, NX), a1 = lim(x1, 0, NX), b0 = lim(y0, 1, NY), b1 = lim(y1, 1, NY), ss = q.sx * q.sx + q.sy * q.sy + q.sz * q.sz;
    for (let c = 0; c < NZ; c++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const x = LO[0] + (a + .5) * STEP[0], y = LO[1] + (b + .5) * STEP[1], z = LO[2] + (c + .5) * STEP[2], o = ((c * NY + b) * NX + a) * 4, m = depth > .001 ? press(q, depth, x, y, z) : 0; if (m > 0) { const had = Math.max(0, A[o] * q.nx + A[o + 1] * q.ny + A[o + 2] * q.nz); if (m > had) { A[o] += q.nx * (m - had); A[o + 1] += q.ny * (m - had); A[o + 2] += q.nz * (m - had); } if (q.ny < -.7 && z > .78 && y > .7) { const f = m / depth; A[o + 2] = Math.max(A[o + 2], Math.min(m * 2.4 * f * (1 - f) * 1.3, .26)); } /* الكبوت ينطوي لفوق */ }
      if (q.scratch > .02) { let wx = x - q.x, wy = y - q.y, wz = z - q.z; if (ss > 1e-6) { const k = Math.min(Math.max((wx * q.sx + wy * q.sy + wz * q.sz) / ss, 0), 1); wx -= q.sx * k; wy -= q.sy * k; wz -= q.sz * k; } const l = Math.hypot(wx, wy, wz * .8), s = q.scratch * Math.max(0, 1 - l / (.34 + depth)); if (s > A[o + 3]) A[o + 3] = s; }
    }
  }
  private send() {
    const A = this.work, O = this.out; let any = 0; for (let c = 0, o = 0; c < NZ; c++) for (let b = 0; b < NY; b++) for (let a = 0; a < NX; a++, o += 4) { const l = Math.hypot(A[o], A[o + 1], A[o + 2]); let k = 1; if (l > .01) { k = Math.pow(1 + (l / gives(LO[0] + (a + .5) * STEP[0], LO[1] + (b + .5) * STEP[1], LO[2] + (c + .5) * STEP[2])) ** 4, -.25); any = 1; } O[o] = A[o] * k; O[o + 1] = A[o + 1] * k; O[o + 2] = A[o + 2] * k; O[o + 3] = A[o + 3]; if (A[o + 3] > 0) any = 1; }
    this.on = any; if (any) { const g = this.g; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_3D, this.texture); g.texSubImage3D(g.TEXTURE_3D, 0, 0, 0, 0, NX, NY, NZ, g.RGBA, g.FLOAT, O); }
  }
}
