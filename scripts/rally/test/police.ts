// @ts-nocheck
/** مطاردة بدون رسم: سواقة آلية على الخط، والدورية وراها */
import { WORLD } from '../src/map.ts';
import { World } from '../src/world/world.ts';
import { Game } from '../src/game/game.ts';
void WORLD; const W = new World(), G = new Game(W as never); const B = G.body, P = G.police!, H = W.highway;
function run(name: string, place: 'highway' | 'yard' | 'farm', sec: number, level: number, f: (t: number) => { v: number; lane?: number; stop?: boolean; hand?: number; steer?: number }) {
  G.start(); G.spawn(place); if (level) P.begin(level); const out: string[] = []; const I = G.input.drive as unknown as Record<string, number>; let bad = 0, close = 0, flips = 0, was = false, hits = 0, best = 0, base = B.vel.slice(), traps: Record<string, number> = {}, last: unknown = null, thrown = 0; const Q = P as any;
  for (let k = 0; k < sec * 60; k++) {
    const t = k / 60, q = f(t); let steer = q.steer; if (steer === undefined) { const w = H.project(B.pos[0], B.pos[1]), look = 14 + B.speed * .7, a = place === 'highway' ? H.point(w.s + look, q.lane ?? 0) : null; if (a) { let e = Math.atan2(a.x - B.pos[0], a.y - B.pos[1]) - B.yaw; e -= Math.round(e / 6.2832) * 6.2832; steer = Math.max(-1, Math.min(1, e * 5)); } else steer = 0; }
    (G.input as unknown as { poll: () => void }).poll = () => {}; I.steer = steer; I.throttle = q.stop ? 0 : B.speed < q.v ? 1 : 0; I.brake = q.stop && B.speed > .3 ? 1 : 0; I.handbrake = q.hand ?? 0; G.update(1 / 60); G.events.length = 0;
    for (const c of P.cars) if (c.on && !Number.isFinite(c.x + c.y + c.z + c.side + c.v)) bad++; if (P.near < 12) close++; { const over = B.R[8] < .3; if (over && !was) flips++; was = over; const j = Math.hypot(B.vel[0] - base[0], B.vel[1] - base[1]); base = B.vel.slice(); if (j > 2.5 && j < 40) hits++; if (j < 40) best = Math.max(best, j); if (Q.block && Q.block !== last) { last = Q.block; traps[Q.block.kind] = (traps[Q.block.kind] ?? 0) + 1; } thrown = Math.max(thrown, P.props.filter(p => p.free).length); } if (G.hud.say) { out.push(`[${t.toFixed(0)}s ${G.hud.say.text}]`); G.hud.say = null; } if (k % 300 === 299) out.push(`${Math.round(P.near)}m/${P.level}/${Math.round(B.speed * 3.6)}k·${P.cars.filter(c => c.on).map(c => Math.round(c.v * 3.6)).join(',')}`);
  }
  console.log(name, '| close', (close / 60).toFixed(0) + 's', '| bad', bad, '| hits', hits, 'max', best.toFixed(1), 'flips', flips, 'traps', JSON.stringify(traps), 'flying', thrown, '| wear', G.hud.wear!.toFixed(2), 'fit', B.fit.toFixed(2), 'dents', G.damage.state.dents.length, '\n  ', out.join(' ')); if (bad) process.exitCode = 1;
}
run('100 kmh', 'highway', 60, 1, t => ({ v: 28, lane: 0 }));
run('flat out', 'highway', 60, 1, t => ({ v: 70, lane: 5.6 }));
run('three, flat out', 'highway', 60, 3, t => ({ v: 70, lane: 5.6 }));
run('stop', 'highway', 25, 1, t => ({ v: 20, stop: t > 8 }));
run('watch then speed', 'highway', 60, 0, t => ({ v: 50, lane: 5.6 }));
run('yard donuts', 'yard', 75, 0, t => ({ v: 60, hand: 1, steer: 1 }));
run('desert', 'farm', 50, 2, t => ({ v: 30, steer: t > 4 && t < 5.2 ? 1 : .02 }));
run('two level 120', 'highway', 80, 2, t => ({ v: 33, lane: 1.8 }));
