// @ts-nocheck
/** أسفلت المحطة: ما فيه رمل يطلع فوقه، ولا فراغ بين المدخل والساحة والخط */
import { World, highwayX, STOP_Y } from '../src/world/world.ts';
const W = new World(), H = W.highway, s0 = H.project(highwayX(STOP_Y), STOP_Y).s; let bad = 0, hole = 0; const rows: string[] = [];
for (let a = -190; a <= 190; a += 2) for (let d = 9; d <= 62; d += 1) { const p = H.point(s0 + a, d), n = W.near(p.x, p.y), e = n.way ? n.a - n.w : 9; if (e > 0) { if (d < 24 && Math.abs(a) < 100) { hole++; rows.push(`hole ${a},${d}`); } continue; } const z = n.z, l = W.land(p.x, p.y); if (l > z + .004) { bad++; rows.push(`sand ${a},${d} ${(l - z).toFixed(2)}`); } }
console.log('رمل فوق الأسفلت', bad, 'فراغ', hole); console.log(rows.slice(0, 60).join(' | ')); if (bad || hole) process.exitCode = 1;
