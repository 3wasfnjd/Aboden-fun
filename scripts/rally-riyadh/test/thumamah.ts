// @ts-nocheck
/** تحديات الثمامة: كل واحد ينحل فعلًا بسيارته، من بدايته */
import { World } from '../src/world/world.ts'; import { Game } from '../src/game/game.ts'; import { CHALLENGES } from '../src/game/challenges.ts'; import { useVehicle, VEHICLES } from '../src/vehicle.ts';
let bad = 0; const wrap = a => a - Math.round(a / 6.283185307) * 6.283185307, W = new World();
for (const c of CHALLENGES.filter(q => q.place === 'thumamah')) for (const v of c.car ? [c.car] : c.kind === 'peaks' && c.goal === 1 ? VEHICLES.map(q => q.id) : ['shas']) {
  useVehicle(v); const G = new Game(W as never), I = G.input.drive as any; G.input.poll = () => {}; G.police!.step = () => {}; G.traffic!.step = () => {}; for (const k of G.traffic!.cars) k.y = -1e5; G.start(); G.challenge(c); for (const k of G.traffic!.cars) k.y = -1e5; let t = 0, back = 0; const Q = G.quests!;
  for (; t < 60 * 300 && Q.active; t++) { const p = G.car, g = Q.target ?? { x: 3790, y: 9530 }, e = wrap(Math.atan2(g.x - p.x, g.y - p.y) - p.yaw); if (Math.abs(p.speed) < 1 && t > 200 && back <= 0) back = 150; back--; I.steer = back > 0 ? 0 : Math.max(-1, Math.min(1, e * 2)); I.throttle = back > 0 ? 0 : 1; I.brake = back > 0 ? 1 : 0; G.update(1 / 60); }
  const good = Q.last?.good; if (!good) bad++; console.log(good ? 'ok ' : 'BAD', c.id, v, `${(t / 60).toFixed(0)} s`, Q.last?.text ?? 'still going', `left at ${G.car.x | 0},${G.car.y | 0}`);
}
console.log(bad ? `${bad} BAD` : 'ALL OK');
