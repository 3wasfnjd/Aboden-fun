// @ts-nocheck
/** الكفرات على سطح الأرض بالضبط: واقفة، مسرعة، على ميلان النفود، وعلى كفرين. نقيس مصفوفة الرسم نفسها، لا الفيزياء */
import { VEHICLE as V } from '../src/vehicle.ts'; import { World } from '../src/world/world.ts'; import { Game } from '../src/game/game.ts';
const W = new World(), G = new Game(W as never), B = G.body, I = G.input.drive as any, T = B.two; G.input.poll = () => {}; G.police.step = () => {}; G.traffic.step = () => {}; G.traffic.cars.length = 0; G.start(); let bad = 0;
const tick = o => { Object.assign(I, { steer: 0, throttle: 0, brake: 0, handbrake: 0 }, o); G.update(1 / 60); G.events.length = 0; };
// أوطى نقطة من كل كفر: دائرة الكفر بحافتيه، من مصفوفة الرسم
const gaps = () => { const M = G.cams.view.car, s = G.car; return [0, 1, 2, 3].map(k => { const hx = k & 1 ? V.half : -V.half, hy = k < 2 ? V.axle : -V.axle, hz = V.tyre + Math.min(s.wheels[k].heave, .1); let m = 9; for (const e of [-1, 0, 1]) for (let a = 0; a < 6.28; a += .04) { const r = V.tyre - (e ? .012 : 0), x = hx + e * .118 * V.width / .27, y = hy + Math.sin(a) * r, z = hz - Math.cos(a) * r, X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14]; W.zq = Z + 1; m = Math.min(m, Z - W.height(Y, X)); } return m * 100; }); };
const say = (name, n, lim, f, pick = q => q) => { let lo = 99, hi = -99; for (let k = 0; k < n; k++) { tick(f(k)); if (B.air > 0) continue; const q = pick(gaps()); lo = Math.min(lo, ...q); hi = Math.max(hi, ...q); } const ok = lo > -lim && hi < lim; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', V.id, name, 'من', lo.toFixed(1), 'إلى', hi.toFixed(1), 'سم'); };
const put = (v) => { const p = W.highway.point(3600, 6); G.put(p.y, p.x, v, p.h); for (let k = 0; k < 40; k++) tick({}); };
put(0); say('واقفة', 60, 1, () => ({})); say('تتسارع', 300, 2.5, () => ({ throttle: 1 })); say('تلف', 90, 5, k => ({ throttle: .3, steer: k < 45 ? .4 : -.4 }));
if (T.able) { put(17); T.ask(B, 0); const side = T.side; for (let k = 0; k < 40; k++) tick({ throttle: .6 }); say('على كفرين', 500, 4, () => ({ throttle: .4, steer: Math.max(-1, Math.min(1, side * ((T.th - .86) * 2 + T.om * 1.4))) }), q => q.filter((_, i) => (i & 1 ? 1 : -1) === side)); }
process.exitCode = bad ? 1 : 0; process.exit();
