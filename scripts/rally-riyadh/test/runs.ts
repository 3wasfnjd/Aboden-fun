// @ts-nocheck
/** تحديات الوصول ممكنة قبل الوقت */
import { World } from '../src/world/world.ts'; import { Game } from '../src/game/game.ts'; import { CHALLENGES } from '../src/game/challenges.ts';
const W = new World(), G = new Game(W as never), I = G.input.drive as any; G.input.poll = () => {}; G.start(); let bad = 0; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
for (const id of ['towers', 'olrun', 'kafdrun']) { const c = CHALLENGES.find(q => q.id === id)!; G.challenge(c); G.traffic!.step = () => {}; for (const q of G.traffic!.cars) q.y = -1e5; const T = { ...G.quests!.target }; let left = 0, k = 0; for (; k < 60 * 170 && G.quests!.active; k++) { const q = G.car, dir = T.y > q.y ? 1 : -1, lane = id !== 'olrun' ? 1.8 : 339.5, h = Math.atan2(lane - q.x, dir * 40); I.steer = Math.max(-1, Math.min(1, wrap(h - q.yaw) * 3)); I.throttle = 1; I.brake = 0; left = G.quests!.left; G.update(1 / 60); } const ok = !!G.quests!.last?.good; if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', id, 'باقي', left.toFixed(0), 'ث', G.quests!.last?.text); }
process.exit(bad);
