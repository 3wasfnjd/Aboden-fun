// محاكاة لعب بشري تقريبي لمعايرة الصعوبة والتأكد من المنطق
import { Kitchen, DAYS, ING } from '../../public/games/matbakh/js/game.js';
import assert from 'node:assert/strict';

function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function play(nPlayers, speed, wrongRate, seed) {
  const rng = seeded(seed);
  const k = new Kitchen({ rng });
  for (let i = 0; i < nPlayers; i++) k.addPlayer('p' + i, 'لاعب' + i);
  assert.ok(k.startGame());
  const out = [];
  let think = 0, guard = 0;
  const dt = 0.05;
  while (k.phase !== 'final' && guard++ < 200000) {
    k.tick(dt);
    k.takeFx();
    if (k.phase === 'play') {
      // كل مكوّن مطلوب موجود عند لاعب متصل
      const o = k.orders[0];
      if (o) for (const x of o.dish.ing) assert.ok(k.connected().some(p => p.ings.includes(x)), 'missing ' + x);
      if (k.gasOff) { if (rng() < nPlayers * 5 * dt) k.gasTap('p0'); continue; }
      if (k.fireOn) { const pp = k.connected()[Math.floor(rng() * nPlayers)]; if (rng() < nPlayers * 3 * dt) k.fireTap(pp.id); continue; }
      think -= dt;
      if (think <= 0 && o && k.smokeT <= 0) {
        think = speed * (0.7 + rng() * 0.6);
        let ing;
        if (rng() < wrongRate) {
          const all = k.connected().flatMap(p => p.ings).filter(x => !o.dish.ing.includes(x));
          ing = all.length ? all[Math.floor(rng() * all.length)] : null;
        }
        if (!ing) ing = o.ordered ? o.dish.ing[k.pot.length] : o.dish.ing.find(x => !k.pot.includes(x));
        const owner = k.connected().find(p => p.ings.includes(ing));
        k.addIngredient(owner.id, ing);
      }
    }
    if (k.phase === 'dayEnd') {
      out.push({ ...k.result });
      if (!k.result.passed && out.filter(r => r.day === k.result.day).length >= 2) break;
      k.next();
    }
  }
  return out;
}

// تأكد من القواعد الأساسية
{
  const k = new Kitchen({ rng: seeded(7) });
  k.addPlayer('a', 'أ'); k.addPlayer('b', 'ب');
  k.startGame();
  for (let i = 0; i < 100; i++) k.tick(0.05);
  assert.equal(k.phase, 'play');
  const o = k.orders[0];
  assert.ok(o.reader === 'a' || o.reader === 'b');
  assert.ok(k.viewFor(o.reader).recipe);
  const other = o.reader === 'a' ? 'b' : 'a';
  assert.equal(k.viewFor(other).recipe, null);
  const ing0 = o.dish.ing[0];
  const owner = k.players.find(p => p.ings.includes(ing0));
  const notOwner = k.players.find(p => p !== owner);
  assert.equal(k.addIngredient(notOwner.id, ing0), 'notyours');
  assert.equal(k.addIngredient(owner.id, ing0), 'ok');
  assert.equal(k.addIngredient(owner.id, ing0), 'dup');
  // انقطاع لاعب: مكوناته تنتقل
  k.setDisconnected(notOwner.id);
  assert.equal(k.players.find(p => p.id === owner.id).ings.length, k.kitchenIngs.length);
  assert.equal(k.orders[0].reader, owner.id);
  k.addPlayer(notOwner.id, 'رجع');
  assert.ok(k.players.find(p => p.id === notOwner.id).ings.length > 0);
  console.log('✓ قواعد أساسية');
}

// تحديات جديدة
{
  const k = new Kitchen({ rng: seeded(3) });
  k.addPlayer('a', 'أ'); k.addPlayer('b', 'ب');
  k.startDay(3); for (let i = 0; i < 100; i++) k.tick(0.05);
  // بالترتيب
  const o = k.orders[0]; o.ordered = true;
  const second = o.dish.ing[1], first = o.dish.ing[0];
  const own = x => k.players.find(p => p.ings.includes(x)).id;
  assert.equal(k.addIngredient(own(second), second), 'wrong');
  k.smokeT = 0;
  assert.equal(k.addIngredient(own(first), first), 'ok');
  // حريقة: لازم الكل
  k.fireEvent('fire'); assert.ok(k.fireOn);
  assert.equal(k.addIngredient(own(second), second), 'fire');
  for (let i = 0; i < 3; i++) k.fireTap('a');
  assert.ok(k.fireOn, 'fire needs everyone');
  for (let i = 0; i < 3; i++) k.fireTap('b');
  assert.ok(!k.fireOn);
  // تغيير الطلب
  const before = k.orders[0].dish.id; k.fireEvent('change'); assert.notEqual(k.orders[0].dish.id, before);
  // ضيف مستعجل نقاطه دبل
  k.orders = []; k.pot = []; k.fireEvent('vip'); const v = k.orders[0]; assert.ok(v.vip);
  const sc = k.score; for (const x of v.dish.ing) k.addIngredient(own(x), x);
  assert.ok(k.score - sc >= v.dish.ing.length * 20, 'vip double');
  // وصفة منوسخة
  k.spawnOrder(true); k.fireEvent('smudge'); const rd = k.orders[0].reader; assert.ok(k.viewFor(rd).recipe.hidden.some(Boolean));
  console.log('✓ تحديات جديدة');
}

const profiles = [
  ['فريق سريع', 0.9, 0.03],
  ['فريق متوسط', 1.6, 0.08],
  ['فريق بطيء', 2.6, 0.12],
];
for (const n of [1, 3, 6]) {
  for (const [label, speed, wr] of profiles) {
    const res = play(n, speed, wr, 11 + n);
    console.log(`${n} لاعب · ${label}:`, res.map(r => `ي${r.day + 1}:${r.score}ن ${r.stars}⭐${r.passed ? '' : '✗'} (${r.served}/${r.lost})`).join('  '));
  }
}
console.log('stars thresholds:', DAYS.map(d => d.stars.join('/')).join('  '));
