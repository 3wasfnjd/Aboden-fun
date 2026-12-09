// محاكاة «قال الشايب»: الفخ، التجمد، الإقصاء، الفائز
import { Game } from '../../public/games/shayeb/js/shayeb.js';
import assert from 'node:assert/strict';

function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// قواعد أساسية
{
  const g = new Game({ rng: seeded(9) });
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب'); g.addPlayer('c', 'ج');
  g.startGame(); g.tick(4.1);
  assert.equal(g.phase, 'command');
  // أمر عادي: a نفذ، b ما نفذ، c غلط
  g.cmd.trap = false; g.cmd.kind = 'motion';
  g.report('a', g.cmd.seq, 'done'); g.report('c', g.cmd.seq, 'fail');
  g.tick(10);
  assert.deepEqual(g.last.passed, ['a']);
  assert.ok(!g.player('b').alive && !g.player('c').alive);
  console.log('✓ أمر عادي');
}
{
  const g = new Game({ rng: seeded(4) });
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب');
  g.startGame(); g.tick(4.1);
  g.cmd.trap = true; g.cmd.said = false; g.cmd.kind = 'motion';
  g.report('a', g.cmd.seq, 'done'); // تحرك في الفخ
  g.tick(10);
  assert.ok(!g.player('a').alive && g.player('b').alive, 'trap');
  console.log('✓ الفخ (ما قال الشايب)');
}
{
  const g = new Game({ rng: seeded(5) });
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب');
  g.startGame(); g.tick(4.1);
  g.cmd.trap = true; g.cmd.kind = 'motion';
  g.report('a', g.cmd.seq, 'done'); g.report('b', g.cmd.seq, 'done');
  g.tick(10);
  assert.ok(g.player('a').alive && g.player('b').alive, 'all failed -> saved');
  assert.ok(g.last.saved);
  console.log('✓ إذا الكل غلط ما أحد يطلع');
}
{
  const g = new Game({ rng: seeded(6) });
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب');
  g.startGame(); g.tick(4.1);
  g.cmd.trap = false; g.cmd.kind = 'still';
  g.report('a', g.cmd.seq, 'fail');
  g.tick(10);
  assert.ok(!g.player('a').alive && g.player('b').alive, 'freeze');
  console.log('✓ التجمد');
}

// لعبة كاملة: لاعبين بدقة مختلفة
const rng = seeded(21);
const g = new Game({ rng });
const skill = { p0: 0.97, p1: 0.9, p2: 0.82, p3: 0.7, p4: 0.6 };
Object.keys(skill).forEach((id, i) => g.addPlayer(id, 'لاعب' + i));
g.startGame();
let guard = 0, seen = -1;
const dt = 0.05;
const plan = {};
while (g.phase !== 'final' && guard++ < 100000) {
  g.tick(dt);
  g.takeFx();
  if (g.phase === 'command' && g.cmd.seq !== seen) {
    seen = g.cmd.seq;
    for (const p of g.alive()) {
      const right = rng() < skill[p.id];
      plan[p.id] = { at: g.cmd.T - g.cmd.left + 0.4 + rng() * 1.2, right };
    }
  }
  if (g.phase === 'command') {
    const el = g.cmd.T - g.cmd.left;
    for (const p of g.alive()) {
      const pl = plan[p.id];
      if (!pl || pl.used || el < pl.at) continue;
      pl.used = true;
      const c = g.cmd;
      if (c.trap) { if (!pl.right) g.report(p.id, c.seq, 'done'); }
      else if (c.kind === 'still') { if (!pl.right) g.report(p.id, c.seq, 'fail'); }
      else g.report(p.id, c.seq, pl.right ? 'done' : 'fail');
    }
  }
}
const st = g.standings();
console.log('الجولات:', g.round, '| الترتيب:', st.map(p => `${p.name}(${p.rounds}ج،${p.score}ن)`).join(' '));
assert.equal(g.phase, 'final');
assert.ok(g.round >= 5 && g.round < 80, 'rounds ' + g.round);
assert.equal(st[0].id, g.players.find(p => p.alive) ? g.players.find(p => p.alive).id : st[0].id);
console.log('✓ قال الشايب: المنطق سليم');
