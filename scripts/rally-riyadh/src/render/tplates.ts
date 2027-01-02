/** لوحات سيارات الشارع والدوريات بعد الصدمة: لوحة صلبة تجلس على الصدام المنبعج، بدل ما تبقى معلقة قدامه.
 * أول مرة: تحت كل نقطة من اللوحة نلقى مثلث الصدام اللي وراها. كل صورة: ننبعج بالمثلثات مثل crushed() في desert.wgsl، ونحط اللوحة على أبرزها. */
type P3 = [number, number, number]; interface Sample { t: [P3, P3, P3]; w: P3 }
/** لوحة كل موديل: بعدها وارتفاعها، قدام ثم ورا */ export const TPLATE: readonly (readonly [number, number, number, number])[] = [[2.505, .60, -2.505, .60], [2.61, .70, -2.60, .92], [2.65, .66, -2.675, .56], [2.62, .78, -2.60, .74]];
export interface Seat { x: number; y: number; z: number; /** لفة وميل */ yaw: number; pitch: number }
const sst = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
/** نفس crushed() في desert.wgsl: غيّر الاثنتين معًا. k = قدام، ورا، يسار، يمين */
export function crushed(q: P3, k: readonly number[]): P3 {
  const w = .72 + .28 * Math.sin(q[0] * 6.1 + q[2] * 9.3) + .16 * Math.sin(q[0] * 13.7 - q[2] * 5.1 + q[1] * 4), up = sst(.25, .6, q[2]), a = Math.abs(q[1]);
  const f = k[0] * sst(.7, 2.55, q[1]), b = k[1] * sst(.9, 2.6, -q[1]), l = k[2] * sst(.35, 1, -q[0]) * (1 - sst(.8, 2.4, a)) * up, g = k[3] * sst(.35, 1, q[0]) * (1 - sst(.8, 2.4, a)) * up;
  return [q[0] + (l - g) * .42 * w, q[1] - f * .96 * w + b * .84 * w, q[2] + up * f * (1 - sst(.8, 1.35, Math.abs(q[1] - 1.7) + .4)) * .32 * (.5 + .5 * Math.sin(q[0] * 3 + 1)) - f * .10 * sst(.9, 1.4, q[2])];
}
export class Plates {
  private seats: Sample[][] = [];
  /** tri(n) = مثلثات الموديل n: تسع أرقام لكل مثلث */
  constructor(tri: (n: number) => Float32Array) {
    TPLATE.forEach((T, n) => { const A = tri(n); for (const e of [1, -1]) { const z0 = e > 0 ? T[1] : T[3], out: Sample[] = [];
      for (const x of [-.165, -.06, .06, .165]) for (const z of [z0 - .07, z0, z0 + .07]) { let best = .9, hit: Sample | null = null; for (let i = 0; i < A.length; i += 9) {
        const ax = A[i], az = A[i + 2], bx = A[i + 3] - ax, bz = A[i + 5] - az, cx = A[i + 6] - ax, cz = A[i + 8] - az, D = bx * cz - cx * bz; if (Math.abs(D) < 1e-7) continue; const u = ((x - ax) * cz - cx * (z - az)) / D, v = (bx * (z - az) - (x - ax) * bz) / D; if (u < 0 || v < 0 || u + v > 1) continue;
        const y = (A[i + 1] * (1 - u - v) + A[i + 4] * u + A[i + 7] * v) * e; if (y > best) { best = y; hit = { t: [[A[i], A[i + 1], A[i + 2]], [A[i + 3], A[i + 4], A[i + 5]], [A[i + 6], A[i + 7], A[i + 8]]], w: [1 - u - v, u, v] }; } }
        if (hit) out.push(hit); } this.seats.push(out); } });
  }
  /** مكان اللوحة في السيارة: n الموديل، e = ١ قدام، −١ ورا */
  seat(n: number, e: number, crush: readonly number[]): Seat {
    const T = TPLATE[n], S = this.seats[n * 2 + (e > 0 ? 0 : 1)], y0 = e > 0 ? T[0] : T[2], z0 = e > 0 ? T[1] : T[3], k = crush.map(x => Math.round(Math.min(Math.max(x, 0), 1) * 15) / 15); if (S.length < 4) { const q = crushed([0, y0, z0], k); return { x: q[0], y: q[1], z: q[2], yaw: 0, pitch: 0 }; }
    const Q = S.map(s => { const o: P3 = [0, 0, 0]; s.t.forEach((p, i) => { const q = crushed(p, k); for (let j = 0; j < 3; j++) o[j] += q[j] * s.w[i]; }); return o; }), m = [0, 1, 2].map(j => Q.reduce((a, q) => a + q[j], 0) / Q.length);
    // أقرب مستوى للنقاط: y = a·x + b·z
    let xx = 1e-5, zz = 1e-5, xz = 0, xy = 0, zy = 0; for (const q of Q) { const x = q[0] - m[0], y = q[1] - m[1], z = q[2] - m[2]; xx += x * x; zz += z * z; xz += x * z; xy += x * y; zy += z * y; } const D = xx * zz - xz * xz, lim = (v: number) => Math.min(Math.max(v, -.55), .55), a = lim((xy * zz - zy * xz) / D), b = lim((zy * xx - xy * xz) / D);
    // المثلث اللي انطوى بعيد لداخل ما يسحب اللوحة معه: نجلس على أبرز نقطة
    let most = -1e9; for (const q of Q) most = Math.max(most, e * (q[1] - m[1] - a * (q[0] - m[0]) - b * (q[2] - m[2]))); return { x: m[0], y: m[1] + e * (most + .004), z: m[2], yaw: Math.atan(-a), pitch: -Math.atan(b) };
  }
}
