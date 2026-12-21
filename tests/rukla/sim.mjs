import assert from 'node:assert';
import { Match, CFG, goldZone } from '../../public/games/rukla/js/game.js';
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const tally = { goal: 0, save: 0, over: 0, post: 0, wide: 0 }; let sds = 0, panenka = 0, reads = 0, matches = 0;
for (let seed = 1; seed <= 60; seed++) {
  const g = new Match({ rng: seeded(seed * 77) });
  g.addPlayer('h1', 'عبودي'); if (seed % 2) g.addPlayer('h2', 'ناصر'); g.setBots(1 + seed % 3);
  g.start();
  let guard = 0;
  while (g.phase !== 'final' && guard++ < 60 * 60 * 30) {
    // البشر: يسددون بزاوية وقوة عشوائية بعد ثانيتين، ويتوقعون
    if (g.phase === 'aim') {
      for (const id of ['h1', 'h2']) if (g.player(id) && id !== g.kickerId()) g.guess(id, seed % 3);
      if (!g.kicker().bot && g.t > 2) { const z = Math.floor(Math.random() * 6); const [a, b] = goldZone(Math.floor(z / 3), g.kick); g.shoot(g.kickerId(), z, Math.random() < 0.6 ? (a + b) / 2 : Math.random()); }
    }
    g.tick(1 / 30);
    for (const f of g.takeFx()) {
      if (f.k === 'shot') { tally[f.shot.result]++; if (f.shot.panenka) panenka++; if (f.shot.line && f.shot.keep.read && f.shot.result === 'save') reads++; assert.ok(f.shot.line && f.shot.line.length > 3); }
      if (f.k === 'sd') sds++;
    }
  }
  assert.equal(g.phase, 'final', 'match ends');
  const st = g.standings(); assert.ok(st[0].id === g.champion, 'champion first');
  for (const p of g.players) assert.equal(p.res.length, CFG.KICKS, 'everyone took 5 kicks');
  matches++;
}
const total = Object.values(tally).reduce((a, b) => a + b, 0);
console.log('matches', matches, 'kicks', total, tally, 'goal%', (tally.goal / total * 100).toFixed(0), 'sd', sds, 'panenka', panenka, 'read-saves', reads);
assert.ok(tally.goal / total > 0.45 && tally.goal / total < 0.8, 'goal rate sensible');
assert.ok(tally.save > 0 && tally.over > 0 && tally.post > 0);

// الحارس يتعلم: لاعب يكرر نفس الزاوية دايم يتصد أكثر
function rate(repeat) {
  let goals = 0, n = 0;
  for (let s = 1; s <= 300; s++) {
    const g = new Match({ rng: seeded(s * 13 + (repeat ? 1 : 2)) }); g.addPlayer('a', 'x'); g.start();
    const r = seeded(s * 7);
    for (let k = 0; k < 5; k++) {
      while (g.phase !== 'aim') g.tick(0.05);
      const z = repeat ? 3 : Math.floor(r() * 6) % 3 + 3; const [a, b] = goldZone(1, g.kick);
      g.shoot('a', z, (a + b) / 2);
      if (k >= 2) { n++; if (g.shot.result === 'goal') goals++; }
      while (g.phase === 'shot') g.tick(0.05);
    }
  }
  return goals / n;
}
const rep = rate(true), varied = rate(false);
console.log('repeat same corner goal rate', rep.toFixed(2), 'varied', varied.toFixed(2));
assert.ok(rep < varied - 0.1, 'keeper punishes repetition');

// لاعب ما يسدد (مهلة الوقت) ما يعلق اللعبة
{ const g = new Match({ rng: seeded(5) }); g.addPlayer('a', 'x'); g.addPlayer('b', 'y'); g.start(); let t = 0; while (g.phase !== 'final' && t < 900) { g.tick(0.1); t += 0.1; g.takeFx(); } assert.equal(g.phase, 'final'); }
// انضمام متأخر: يتفرج ويقدر يتوقع
{ const g = new Match({ rng: seeded(9) }); g.addPlayer('a', 'x'); g.setBots(1); g.start(); while (g.phase !== 'aim') g.tick(0.05); g.addPlayer('late', 'z'); assert.ok(g.player('late').spect); g.guess('late', 1); assert.equal(g.guesses.late, 1); assert.ok(!g.order.includes('late')); }
console.log('rukla sim ok');
