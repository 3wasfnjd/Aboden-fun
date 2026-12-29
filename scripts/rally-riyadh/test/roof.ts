// @ts-nocheck
/** الكاميرا تحت المحطة والكباري: السقف ما يغطي السيارة في أي كاميرا */
import { World } from '../src/world/world.ts'; import { Game } from '../src/game/game.ts';
const W = new World(), I0 = () => {}; let bad = 0; const RUNS = [['station', 2570, 9419, 1, 0, 9, 14], ['station fast', 2530, 9419, 1, 0, 20, 9], ['station across', 2630, 9385, 0, 1, 7, 10], ['aruba deck', 6, 3380, 0, 1, 33, 9], ['ring deck', 6, 9340, 0, 1, 30, 9], ['mecca south', -6, 130, 0, -1, 25, 11]];
const slab = (x, y) => { const n = W.zq; W.zq = 1e9; const q = W.near(x, y), w = q.way; W.zq = n; if (Math.abs(x - 2620) < 18 && Math.abs(((y % 16384) + 16384) % 16384 - 9419) < 8.5) return [5.44, 6.77]; return w && w.air[q.i] && q.a < q.w ? [q.z - 1.6, q.z + .3] : null; };
for (const [name, x0, y0, dx, dy, v, T] of RUNS) for (const [mode, far] of [['chase', 0], ['chase', 1], ['chase', 2], ['cinema', 0]]) {
  const G = new Game(W); G.input.poll = I0; G.police.step = I0; G.traffic.step = I0; for (const k of G.traffic.cars) k.y = -1e5; G.start(); G.put(y0, x0, v, Math.atan2(dx, dy)); G.camera = mode; G.cams.far = far; let hid = 0;
  for (let t = 0; t < T * 60; t++) { const c = G.car; c.x = x0 + dx * v * t / 60; c.y = y0 + dy * v * t / 60; c.vx = dx * v; c.vy = dy * v; c.speed = v; c.yaw = Math.atan2(dx, dy); c.z = W.ground(c.x, c.y); c.vz = 0; c.pitch = c.roll = 0; W.zq = c.z + 1; G.cams.update(c, mode, G.settings ?? { fov: 62, cameraShake: 0 }, { yaw: 0, pitch: 0, back: false, zoom: 1 }, 1 / 60); const m = G.view.matrix, cz = c.z + .9; if (t < 60) continue;
    for (let k = 0; k <= 40; k++) { const u = k / 40, z = cz + (m[14] - cz) * u, s = slab(c.x + (m[12] - c.x) * u, c.y + (m[13] - c.y) * u); if (s && s[0] > c.z + 2 && z > s[0] && z < s[1]) { hid++; break; } } }
  if (hid) bad++; console.log(hid ? 'BAD' : 'ok ', name, mode, far, (hid / 60).toFixed(2) + 's');
}
console.log(bad ? bad + ' BAD' : 'ALL OK');
