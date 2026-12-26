// @ts-nocheck
/** المحطة: دخول وخروج بدون مطبات، والوقفة تصلح السيارة */
import { WORLD } from '../src/map.ts';
import { World, highwayX, STOP_Y } from '../src/world/world.ts';
import { Game } from '../src/game/game.ts';
void WORLD; const W = new World(), G = new Game(W as never), B = G.body, H = W.highway; G.input.poll = () => {}; G.police!.step = () => {};
const I = G.input.drive as any, s0 = H.project(highwayX(STOP_Y), STOP_Y).s; G.start();
function follow(name: string, path: [number, number][], v: number) {
  const p0 = H.point(s0 + path[0][0], path[0][1]); G.put(p0.y, p0.x, v, p0.h); G.traffic.cars.forEach(c => { c.s += 4000; }); let k = 1, up = 0, bump = 0, n = 0, lz = 0, hit = 0, soft = 0; const w0 = G.damage.state.wear;
  while (k < path.length && n++ < 6000) { const q = H.point(s0 + path[k][0], path[k][1]), dx = q.x - B.pos[0], dy = q.y - B.pos[1]; if (Math.hypot(dx, dy) < (v < 8 ? 6 : 9)) { k++; continue; } let e = Math.atan2(dx, dy) - B.yaw; e -= Math.round(e / 6.2831853) * 6.2831853; I.steer = Math.max(-1, Math.min(1, e * 2)); I.throttle = B.speed < v ? .7 : 0; I.brake = 0; G.update(1 / 60); G.events.length = 0; const z = B.pos[2] - W.ground(B.pos[0], B.pos[1]); if (n > 30) { up = Math.max(up, Math.abs(z - lz)); if (G.car.wheels.some(w => w.soft > .5)) soft++; } lz = z; }
  console.log(name, 'reached', k, '/', path.length, 'dz', up.toFixed(3), 'on sand', soft, 'wear +', (G.damage.state.wear - w0).toFixed(2)); if (k < path.length) process.exitCode = 1;
}
follow('ذهاب وخروج', [[-190, 5.4], [-130, 10], [-85, 19], [-45, 32], [0, 39], [45, 32], [85, 19], [130, 10], [190, 5.4]], 15);
follow('بين المضخات', [[-190, 5.4], [-130, 10], [-85, 20], [-45, 30.4], [0, 30.4], [45, 30], [85, 19], [130, 9]], 12);
follow('الدرايف ثرو', [[-190, 5.4], [-130, 10], [-90, 18], [-60, 22], [-44, 22], [-34, 22], [-26, 21.5], [-16, 18], [0, 17], [30, 17], [70, 15], [130, 8]], 7);
follow('طرف المدخل', [[-200, 5.4], [-140, 12], [-100, 21], [-70, 32], [-45, 45], [-20, 47]], 12);
follow('على الخط', [[-300, 5.4], [-150, 5.4], [0, 5.4], [150, 5.4], [300, 5.4]], 45);
{ const w = W.ways.find(v => v.name === 'stop')!, c = W.on('stop', w.s[w.n - 1] / 2), x = c.x - Math.sin(c.h) * 33.8 - Math.cos(c.h) * 16.4, y = c.y - Math.cos(c.h) * 33.8 + Math.sin(c.h) * 16.4; G.put(y, x, 0, c.h); I.throttle = I.steer = 0; I.brake = 0; let say = ''; for (let k = 0; k < 150; k++) { G.update(1 / 60); if (G.hud.say) { say += G.hud.say.text + '|'; G.hud.say = null; } } console.log('الشباك:', say); if (!say) process.exitCode = 1; }
const p = H.point(s0 - 60, 8.5); /* صدمة حقيقية بمبنى التموينات */ const q = H.point(s0, 40); const w = H.point(s0, 54); W.addSolid(w.x, w.y, 1.2, 4.5, 'thing', 'fixed', 9000); G.put(q.y, q.x, 16, q.h + 1.57); I.steer = 0; I.throttle = 1; for (let k = 0; k < 90; k++) G.update(1 / 60); const before = G.damage.state.wear; console.log('v', B.speed.toFixed(1), 'at', B.pos.map(v => v.toFixed(0)).join(), 'any', G.damage.state.any); I.throttle = 0; I.brake = 0; G.hud.say = null; let say = ''; for (let k = 0; k < 240; k++) { G.update(1 / 60); if (G.hud.say) { say = G.hud.say.text; G.hud.say = null; } }
console.log('صدمة', before.toFixed(2), 'بعد الوقفة', G.damage.state.wear.toFixed(2), say); if (!(before > .02 && G.damage.state.wear < .02)) process.exitCode = 1; void p;
