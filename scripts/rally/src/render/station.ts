/** ظل المحطة: صناديق بسيطة (المظلة والمباني) يقطعها شعاع الشمس. نفس الأرقام في desert.wgsl */
import type { World } from '../world/world';
import { KIOSK, PERIOD } from '../world/world';
/** على طول الخط، عرضه، نصف الطول، نصف العرض، من ارتفاع، إلى ارتفاع */
const BOXES = [[0, -8, 18, 8.5, 5.5, 6.7], [0, 21.5, 13.6, 4.7, 0, 5], [25, 19, 4, 4, 0, 4.2], [KIOSK[0], KIOSK[1], 3.6, 2.4, 0, 4.9], [KIOSK[0] - 3.2, KIOSK[1] - 1.3, .8, 1.15, 0, 7.3]];
export function stationAt(W: World): [number, number, number] { const w = W.ways.find(q => q.name === 'stop')!, c = W.on('stop', w.s[w.n - 1] / 2); return [c.x, c.y, c.h]; }
/** ١ شمس … ٠ ظل، لنقطة على أرض المحطة */
export function stationSun(at: number[], x: number, y: number, az: number, el: number): number {
  let ey = y - at[1]; ey -= Math.round(ey / PERIOD) * PERIOD; const ex = x - at[0]; if (ex * ex + ey * ey > 8100) return 1; const s = Math.sin(at[2]), c = Math.cos(at[2]), a = ex * s + ey * c, d = ex * c - ey * s, r = 1 / Math.tan(el), da = Math.cos(az - at[2]) * r, dd = Math.sin(az - at[2]) * r; let lit = 1;
  for (const [A, D, ha, hd, z0, z1] of BOXES) { let lo = z0, hi = z1; for (const [p, v, h] of [[a - A, da, ha], [d - D, dd, hd]]) { const q = Math.abs(v) < 1e-3 ? 1e-3 : v, t0 = (-h - p) / q, t1 = (h - p) / q; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); } lit = Math.min(lit, 1 - .88 * Math.max(0, Math.min(1, (hi - lo) / .3))); } return lit;
}
