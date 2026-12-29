/** صدمة بعد لحظة: وين بتكون السيارات بعد t ثانية، وهل تلمس بعض أو تلمس جدار أو عمود. الصوت يبدأ منها بدل ما ينتظر اللمسة.
 *  المدة أقصر من أي ردة فعل (أقل من ربع ثانية)، فاللي يبان أنه بيصدم يصدم. */
import type { Car } from '../physics/car.ts';
import type { World } from '../world/world.ts';
import { WALL } from '../map.ts';
import { medianOpen } from '../world/world.ts';
import { MADE } from '../audio/controls.ts';
import type { Vehicle } from './traffic.ts';
const near: { x: number; y: number; r: number; kind: string; top: number }[] = [];
export function soon(W: World, B: Car, cars: readonly Vehicle[], cops: readonly Vehicle[], t: number): { v: number; what: number; side: number } | null {
  const R = B.R, v = B.vel, sp = Math.hypot(v[0], v[1]), px = B.pos[0], py = B.pos[1], z = B.pos[2]; if (R[8] < .5) return null;
  for (const L of [cops, cars]) for (const o of L) {
    const dx = o.x - px, dy = o.y - py; if (dx * dx + dy * dy > 260 || Math.abs(o.z - z) > 2.4) continue; const big = o.model === 4, h = o.side + o.yaw, fx = Math.sin(h), fy = Math.cos(h), s = Math.sin(o.side), c = Math.cos(o.side), rx = v[0] - s * o.v - c * o.dv, ry = v[1] - c * o.v + s * o.dv, m = big ? 2.15 : 1.86; let now = 9, then = 9, nx = 0, ny = 0;
    for (const a of [-1.75, 0, 1.6]) for (const b of big ? [-8.3, -6.4, -4.5, -2.6, -.7, 1.2, 3.3] : [-1.6, 0, 1.6]) { const ex = px + R[3] * a - o.x - fx * b, ey = py + R[4] * a - o.y - fy * b, l0 = Math.hypot(ex, ey), gx = ex + rx * t, gy = ey + ry * t, l = Math.hypot(gx, gy); now = Math.min(now, l0 - m); if (l - m < then) { then = l - m; nx = ex / l0; ny = ey / l0; } }
    if (now < .02 || then > -.06) continue; const into = -(rx * nx + ry * ny) * (big ? .82 : L === cops ? .7 : .6); if (into > 2.2) return { v: into, what: MADE.metal, side: clamp(-(R[0] * nx + R[1] * ny) * 1.2) };
  }
  if (sp < 4) return null; const p = B.p, f = v[0] * R[3] + v[1] * R[4] > 0 ? p.nose : p.tail;
  for (const k of [-1, 0, 1]) {
    const x = px + R[0] * k * p.halfW + R[3] * (f - p.cgY), y = py + R[1] * k * p.halfW + R[4] * (f - p.cgY), X = x + v[0] * t, Y = y + v[1] * t, side = clamp(k + 0); if (Math.abs(px) < 4500 && !W.city.at(x, y)) { const q = W.city.push(X, Y); if (q && q.d > .05) { const into = -(v[0] * q.x + v[1] * q.y); if (into > 2.5) return { v: into, what: MADE.stone, side }; } }
    const a = x - WALL, b = X - WALL; if (Math.abs(a) < 12 && !medianOpen(Y) && Math.abs(z - W.ground(WALL, Y)) < 2.5 && a * Math.sign(a) > .32 && b * Math.sign(a) < .26 && Math.abs(v[0]) > 2.5) return { v: Math.abs(v[0]), what: MADE.stone, side };
  }
  { const l = sp * t + 3, ux = v[0] / sp, uy = v[1] / sp; for (const o of W.solidsNear(px + ux * l * .5, py + uy * l * .5, 3 + l * .5, near as never) as unknown as typeof near) { if (o.kind !== 'fixed' || o.top < z) continue; const inside = (x: number, y: number) => { const dx = o.x - x, dy = o.y - y, a = dx * R[0] + dy * R[1], b = dx * R[3] + dy * R[4] + p.cgY; return Math.hypot(Math.max(Math.abs(a) - p.halfW, 0), Math.max(b - p.nose, p.tail - b, 0)) - o.r; }; if (inside(px, py) > .02 && inside(px + v[0] * t, py + v[1] * t) < -.03) { const a = (o.x - px) * R[0] + (o.y - py) * R[1]; return { v: sp * .8, what: MADE.metal, side: clamp(a) }; } } }
  return null;
}
const clamp = (x: number) => x < -1 ? -1 : x > 1 ? 1 : x;
