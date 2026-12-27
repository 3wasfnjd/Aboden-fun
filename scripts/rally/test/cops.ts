// @ts-nocheck
/** دوريات السير: تمشي مثل الناس، تلحق المسرع، السرية تتأخر ثم تكشف نفسها، والاتجاه الثاني ما يلحقك من فوق الحاجز */
import { World } from '../src/world/world.ts'; import { Game } from '../src/game/game.ts';
const W = new World(), G = new Game(W as never), B = G.body, P = G.police!, T = G.traffic, H = W.highway, I = G.input.drive as any; G.input.poll = () => {}; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', n, x); };
function run(v, cop, sec, only = true) {
  G.start(); G.spawn('highway'); P.reset(); P['calm'] = 0; P.quiet = false; for (const c of T.cars) c.cop = 0; const c = T.cars[cop === 1 ? 3 : 9]; c.cop = cop; if (!only) c.cop = 0; const p = H.point(1500, 5.6); G.put(p.y, p.x, v, p.h); T.reset(1500); c.s = 1540; c.lane = 2; c.d = 1.9; c.v = 26; P.cars[0].on = false; P['put'] ; let t0 = -1, jump = 0, at = null, look = -1; const roadside = P['watch'];
  for (let k = 0; k < sec * 60; k++) { P['cars'][0].on && !P.level && P['away'](P.cars[0]); const w = H.project(B.pos[0], B.pos[1]), a = H.point(w.s + 14 + B.speed * .7, 5.6); let e = Math.atan2(a.x - B.pos[0], a.y - B.pos[1]) - B.yaw; e -= Math.round(e / 6.2832) * 6.2832; I.steer = Math.max(-1, Math.min(1, e * 5)); I.throttle = B.speed < v ? 1 : 0; I.brake = 0; for (const o of T.cars) if (o !== c && o.ours) { o.d = 30; }
    const q = [c.x, c.y]; G.update(1 / 60); G.events.length = 0; if (P.level && t0 < 0) { t0 = k / 60; const h = P.cars.find(o => o.on && o.siren); if (h) { jump = Math.hypot(h.x - q[0], h.y - q[1]); look = h.look; } } if (t0 >= 0) break; }
  return { t: t0, jump: +jump.toFixed(2), look, say: G.hud.say?.text };
}
const m = run(48, 1, 14), s = run(48, 2, 14), slow = run(30, 1, 10), sl2 = run(30, 2, 10); console.log(m, s, slow, sl2);
ok('الرسمية تلحق المسرع', m.t >= 0 && m.look === 0 && m.jump < 2); ok('السرية تلحق بعد مراقبة', s.t > 0 && s.look > 0 && s.jump < 2); ok('بسرعة عادية ما أحد يلحقك', slow.t < 0 && sl2.t < 0);
{ for (const c of T.cars) c.cop = 0; const V = T.cars.filter(c => !c.ours); for (const c of V) c.cop = 1; const x = P['rolling'](B, 40, 80); ok('الاتجاه الثاني ما يلحق', x === null); }
ok('أرقام سليمة', P.cars.every(c => Number.isFinite(c.x + c.y + c.v))); process.exit(bad ? 1 : 0);
