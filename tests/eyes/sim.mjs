import { Eyes, buildChallenge, mulberry, T } from '../../public/games/eyes/js/game.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL:', m); } };

// الكوب: الإجابة تطابق تتبع الخلط
for (let s = 1; s < 200; s++) {
  const r = mulberry(s);
  const c = buildChallenge({ type: 'cups', k: 3 + (s % 2), lvl: s % 3 }, r);
  let pos = c.ball; for (const [a, b] of c.swaps) { if (pos === a) pos = b; else if (pos === b) pos = a; }
  ok(pos === c.answer && c.answer < c.k, 'cups answer');
  const n = buildChallenge({ type: 'count', lvl: s % 3 }, r);
  ok(n.options.includes(n.answer) && n.options.length >= 5, 'count options contain answer');
  const g = buildChallenge({ type: 'reverse', n: 4, lvl: 1 }, r);
  ok(g.answer >= 0 && g.answer < 16, 'grid answer in range');
}

function play(seed, nPlayers, skill) {
  const rng = mulberry(seed);
  const g = new Eyes({ rng, speed: 50 });
  for (let i = 0; i < nPlayers; i++) g.addPlayer('p' + i, 'لاعب' + i);
  ok(g.start(), 'start');
  let t = 0, guard = 0, outs = 0, rounds = 0, finals = 0;
  while (g.phase !== 'end' && guard++ < 100000) {
    t += 4; g.tick(t);
    if (g.phase === 'show' && g.canAnswer()) {
      for (const [id, p] of g.players) {
        if (p.done || p.out || t < p.frozenUntil || rng() > 0.15) continue;
        const right = g.ch.type === 'count' ? g.ch.options.indexOf(g.ch.answer) : g.ch.answer;
        const cell = rng() < skill[id.slice(1) % skill.length] ? right : (right + 1) % g.ch.cells;
        g.answer(id, cell);
      }
    }
    for (const e of g.events.splice(0)) {
      if (e.type === 'intro') { rounds++; if (e.final) finals++; }
      if (e.type === 'reveal') outs += e.outNow.length;
    }
    // إذا الكل طالع ما ينفع
    if (g.final) ok(g.active().length >= 1, 'at least one alive in final');
  }
  ok(g.phase === 'end', `game ended seed=${seed}`);
  ok(g.winner, 'has winner');
  return { rounds, finals, outs, scores: g.ranking().map(p => p.score) };
}
const a = play(7, 4, [0.95, 0.7, 0.5, 0.3]);
console.log('4 players', JSON.stringify(a));
ok(a.rounds >= 10 && a.finals >= 1, 'normal + final rounds');
ok(a.scores[0] > a.scores[3], 'better eyes score more');
const solo = play(9, 1, [0.8]);
ok(solo.finals === 0, 'solo skips final');
for (let s = 0; s < 30; s++) play(100 + s, 2 + (s % 7), [0.9, 0.6, 0.4]);

// المحاولة الثانية بعد التجميد ونص النقاط
{
  const g = new Eyes({ rng: mulberry(3), speed: 1 });
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب'); g.start();
  let t = 0; while (g.phase !== 'show') { t += 50; g.tick(t); }
  while (!g.canAnswer()) { t += 50; g.tick(t); }
  const right = g.ch.answer;
  ok(g.answer('a', (right + 1) % g.ch.cells) === false, 'wrong answer');
  ok(g.answer('a', right) === null, 'frozen blocks answer');
  t += T.freeze + 10; g.tick(t);
  ok(g.answer('a', right) === true && g.players.get('a').lastGain < 200, 'second try half points');
  // متأخر
  const late = g.addPlayer('c', 'ج');
  ok(late.late && g.answer('c', right) === null, 'late joiner waits');
}
console.log(fails ? `${fails} FAILURES` : '✓ تحدّى عيونك: المنطق سليم');
process.exit(fails ? 1 : 0);
