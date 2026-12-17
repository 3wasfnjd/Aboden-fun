// اختبار منطق «وش هذا؟»
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Guess, CFG, pickDeck, makeOptions } from '../../public/games/guess/js/game.js';
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const data = JSON.parse(readFileSync(new URL('../../public/games/guess/data/items.json', import.meta.url)));
const items = data.items;
assert.ok(items.length >= 40, 'enough images: ' + items.length);
assert.equal(new Set(items.map(i => i.id)).size, items.length, 'unique ids');
const cats = {}; items.forEach(i => cats[i.cat] = (cats[i.cat] || 0) + 1);
Object.entries(cats).forEach(([c, n]) => assert.ok(n >= 4, 'category ' + c + ' has 4+'));

// الخيارات: ٤ أسماء مختلفة، والصح بينها، ومن نفس الفئة غالباً
for (const it of items) {
  const { opts, correct } = makeOptions(it, items, seeded(7));
  assert.equal(opts.length, 4); assert.equal(new Set(opts).size, 4); assert.equal(opts[correct], it.ar);
}
// عدم التكرار: مباريات متتالية ما تعيد صورة لين تخلص المكتبة
{
  let seen = [], all = [];
  const rounds = Math.floor(items.length / CFG.ROUNDS);
  for (let m = 0; m < rounds; m++) {
    const { deck, reset } = pickDeck(items, seen, CFG.ROUNDS, seeded(m + 3));
    assert.equal(reset, false); assert.equal(new Set(deck.map(d => d.id)).size, CFG.ROUNDS);
    deck.forEach(d => { assert.ok(!seen.includes(d.id), 'no repeat ' + d.id); seen.push(d.id); all.push(d.id); });
  }
  const { deck, reset } = pickDeck(items, seen, CFG.ROUNDS, seeded(99));
  assert.equal(new Set(deck.map(d => d.id)).size, CFG.ROUNDS, 'no repeat within a match even on reset');
  const fresh = items.length - seen.length; if (fresh < CFG.ROUNDS) assert.equal(reset, true);
}
// مباراة كاملة
const dt = 1 / 30;
{
  const g = new Guess(items, { rng: seeded(5) });
  g.addPlayer('a', 'ناصر'); g.addPlayer('b', 'جود'); g.addPlayer('c', 'عبودي');
  assert.ok(g.start());
  const used = new Set();
  let guard = 0;
  while (g.phase !== 'final' && guard++ < 100000) {
    g.tick(dt);
    if (g.phase === 'ask' && g.q.t > 1 && !g.q.locked.size) {
      used.add(g.q.item.id);
      const wrong = (g.q.correct + 1) % 4;
      if (g.round % 3 === 0) { assert.equal(g.answer('a', wrong), false); assert.equal(g.answer('a', g.q.correct), null, 'locked after wrong'); }
      else if (g.round % 3 === 1) { g.answer('b', wrong); g.answer('c', g.q.correct); }
      else { g.answer('a', wrong); g.answer('b', wrong); g.answer('c', wrong); assert.equal(g.phase, 'reveal', 'all locked → reveal'); }
    }
  }
  assert.equal(g.phase, 'final'); assert.equal(used.size, CFG.ROUNDS);
  const st = g.standings(); assert.equal(st[0].id, 'c'); assert.ok(st[0].score >= 3 * CFG.BASE);
  assert.equal(g.viewFor('c').rank, 1);
}
// المهلة بدون جواب، والنقاط حسب السرعة
{
  const g = new Guess(items, { rng: seeded(11) });
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب'); g.start();
  for (let i = 0; i < 200; i++) g.tick(dt);
  assert.equal(g.phase, 'ask');
  const fast = (() => { const q = g.q; g.answer('a', q.correct); return q.pts; })();
  assert.equal(g.phase, 'reveal'); assert.equal(g.viewFor('a').won, true); assert.equal(g.viewFor('b').won, false);
  while (g.phase !== 'ask') g.tick(dt);
  let t = 0; while (g.phase === 'ask') { g.tick(dt); t += dt; }
  assert.ok(Math.abs(t - CFG.ASK) < 0.2, 'timeout'); assert.equal(g.q.winner, null);
  while (g.phase !== 'ask') g.tick(dt);
  for (let i = 0; i < 15 * 30; i++) g.tick(dt);
  g.answer('b', g.q.correct); assert.ok(g.q.pts < fast, 'slower gets fewer points');
  // لاعب ينضم بالنص يتفرج
  while (g.phase !== 'ask') g.tick(dt);
  g.addPlayer('late', 'متأخر');
  assert.equal(g.answer('late', g.q.correct), null, 'late joiner waits this question');
  while (g.phase === 'ask') g.tick(dt);
  while (g.phase !== 'ask') g.tick(dt);
  assert.equal(g.answer('late', g.q.correct), true, 'late joiner plays next question');
}
console.log('guess sim ok', items.length, 'images', JSON.stringify(cats));
