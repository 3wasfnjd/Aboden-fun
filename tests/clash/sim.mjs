// اختبار منطق «حلبة التصادم»: جولات كاملة بالبوتات، الصدمات، الأسلحة، النهاية
import assert from 'node:assert/strict';
import { Clash, CFG, WEAPONS, wallInfo, MODE_KEYS } from '../../public/games/clash/js/game.js';
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const dt = 1 / 60;
const H = CFG.HEARTS;

// ١) مباراة كاملة: لاعب واحد (يكمّل بوتات) + كل البقية بوتات، ونحوّل اللاعب لبوت عشان يلعب
let totals = { rounds: 0, len: 0, hits: {}, kos: 0, draws: 0, fires: {} };
for (let seed = 1; seed <= 12; seed++) {
  const g = new Clash({ rng: seeded(seed * 97) });
  g.addPlayer('h1', 'عبود');
  if (seed % 3 === 0) { g.addPlayer('h2', 'ناصر'); g.setBots(4 + seed % 3); }
  assert.ok(g.startGame());
  g.cars.forEach(c => { if (!c.bot) c.bot = { t: 0 }; });
  let guard = 0, rStart = 0;
  while (g.phase !== 'final' && guard++ < 60 * 60 * 15) {
    g.tick(dt);
    for (const f of g.takeFx()) {
      if (f.k === 'hit') totals.hits[f.kind] = (totals.hits[f.kind] || 0) + 1;
      if (f.k === 'fire') totals.fires[f.w] = (totals.fires[f.w] || 0) + 1;
      if (f.k === 'ko') totals.kos++;
      if (f.k === 'go') rStart = g.t;
      if (f.k === 'roundEnd') { totals.rounds++; totals.len += g.t; if (!f.pid) totals.draws++; }
      if (f.k === 'intro') g.cars.forEach(c => { if (!c.bot) c.bot = { t: 0 }; });
    }
    for (const c of g.cars) { assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y)); if (c.alive && g.phase === 'fight' && g.mode !== 'sumo') assert.ok(Math.abs(c.x) <= g.R * CFG.ASP + 0.3 && Math.abs(c.y) <= g.R + 0.3, 'inside ' + JSON.stringify([c.x, c.y, c.alive, g.R, g.phase])); }
  }
  assert.equal(g.phase, 'final', 'match ends seed ' + seed);
  const st = g.standings();
  assert.ok(st[0].wins >= 1);
  assert.ok(g.round <= CFG.ROUNDS);
}
console.log('rounds', totals.rounds, 'avg len', (totals.len / totals.rounds).toFixed(1) + 's', 'draws', totals.draws, 'kos', totals.kos);
console.log('hits', JSON.stringify(totals.hits));
console.log('fires', JSON.stringify(totals.fires));
for (const k of ['ram', ...Object.keys(WEAPONS).filter(k => k !== 'bubble')]) assert.ok(totals.hits[k] > 0, 'damage by ' + k);
assert.ok(totals.len / totals.rounds > 12 && totals.len / totals.rounds < 120, 'round length sane');

// ٢) قواعد أساسية
{
  const g = new Clash({ rng: seeded(3) });
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب');
  g.setModes(['battle']); g.startGame();
  g.tick(CFG.INTRO + 0.01); assert.equal(g.phase, 'fight');
  const A = g.car('a'), B = g.car('b');
  // صدمة جانبية قوية تنقص قلب
  Object.assign(A, { x: -2, y: 0, vx: 9, vy: 0, h: 0 }); Object.assign(B, { x: -0.5, y: 0, vx: 0, vy: 0, h: Math.PI / 2 });
  g.tick(dt); g.tick(dt);
  assert.equal(B.hearts, H - 1, 'side ram hurts'); assert.equal(A.hearts, H);
  // صدمة وجه لوجه ما تنقص
  Object.assign(A, { x: -1.2, y: 3, vx: 6, vy: 0, h: 0, inv: 0 }); Object.assign(B, { x: 1.2, y: 3, vx: -6, vy: 0, h: Math.PI, inv: 0 });
  for (let i = 0; i < 20; i++) g.tick(dt);
  assert.equal(B.hearts, H - 1, 'head-on no damage'); assert.equal(A.hearts, H);
  // الليزر
  Object.assign(A, { x: -4, y: 0, vx: 0, vy: 0, h: 0, weapon: 'laser', ammo: 1, fireCd: 0 }); Object.assign(B, { x: 3, y: 0.3, vx: 0, vy: 0, inv: 0 });
  assert.ok(g.fire('a')); assert.equal(B.hearts, H - 2, 'laser hits'); assert.equal(A.weapon, null);
  // الفقاعة تحبس
  Object.assign(A, { x: -4, y: 0, vx: 0, vy: 0, h: 0, weapon: 'bubble', ammo: 1, fireCd: 0 }); Object.assign(B, { x: 0, y: 0, vx: 0, vy: 0, inv: 0 });
  g.fire('a'); for (let i = 0; i < 30; i++) g.tick(dt);
  assert.ok(B.bubble > 0, 'bubble traps');
  g.input('b', 1, 0); const bx = B.x; for (let i = 0; i < 30; i++) g.tick(dt);
  assert.ok(Math.abs(B.x - bx) < 1, 'trapped cannot drive');
  // الضربة الأخيرة تنهي الجولة
  Object.assign(A, { x: -4, y: 0, vx: 0, vy: 0, h: 0, weapon: 'laser', ammo: 1, fireCd: 0 }); Object.assign(B, { x: 2, y: 0, vx: 0, vy: 0, inv: 0, bubble: 0, hearts: 1 });
  g.fire('a'); g.tick(dt);
  assert.equal(B.alive, false); assert.equal(g.phase, 'roundEnd'); assert.equal(g.roundWinner, 'a');
  assert.equal(g.player('a').wins, 1); assert.equal(g.player('a').kos, 1);
  // الصندوق يعطي سلاح
  g.tick(CFG.ROUND_END + 0.1); g.tick(CFG.INTRO + 0.1);
  const A2 = g.car('a'); g.boxes = [{ x: A2.x, y: A2.y, t: 0 }]; g.boxT = 99;
  g.tick(dt); assert.ok(A2.weapon, 'pick weapon');
  // الدفعة
  const B2 = g.car('b'); B2.vx = B2.vy = 0; g.boost('b'); assert.ok(Math.hypot(B2.vx, B2.vy) > 8); g.boost('b'); assert.ok(B2.boostCd > 2);
  // الجوال
  const v = g.viewFor('a'); assert.equal(v.phase, 'fight'); assert.equal(v.car.hearts, H);
}
// ٣) الصالة: الألوان والبوتات والانقطاع
{
  const g = new Clash();
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب');
  assert.notEqual(g.player('a').color, g.player('b').color);
  g.setColor('b', g.player('a').color); assert.notEqual(g.player('a').color, g.player('b').color, 'no color clash');
  g.setBots(10); assert.equal(g.players.length, 8);
  for (let i = 0; i < 8; i++) g.addPlayer('x' + i, 'x');
  assert.equal(g.players.length, 8); assert.equal(g.humans().length, 8);
  assert.equal(new Set(g.players.map(p => p.color)).size, 8);
  g.setDisconnected('a'); assert.equal(g.player('a'), undefined);
}
// الزوايا المدوّرة: سيارة مدفوعة للزاوية ترجع داخل
{
  const R = CFG.R0;
  assert.equal(wallInfo(0, 0, R, CFG.CAR_R), null);
  const w = wallInfo(R * CFG.ASP, 0, R, CFG.CAR_R); assert.ok(w && w.nx === 1 && w.pen > 0.9);
  const c = wallInfo(R * CFG.ASP - 0.5, R - 0.5, R, CFG.CAR_R); assert.ok(c && c.nx > 0.6 && c.ny > 0.6);
}
// لاعب يدخل أثناء المباراة: يتفرج ثم يلعب الجولة الجاية
{
  const g = new Clash({ rng: seeded(21) });
  g.addPlayer('a', 'أ'); g.addPlayer('b', 'ب'); g.setModes(['battle']); g.startGame(); g.tick(CFG.INTRO + 0.1);
  assert.ok(g.addPlayer('late', 'متأخر'));
  assert.equal(g.car('late'), undefined); assert.equal(g.viewFor('late').spec, true);
  g.endRound(g.car('a')); g.tick(CFG.ROUND_END + 0.1);
  assert.equal(g.phase, 'intro'); assert.ok(g.car('late'), 'late joiner gets a car next round');
}
// كل نمط لحاله: بوتات فقط، لازم الجولة تخلص وفيها أحداث النمط
for (const mode of MODE_KEYS) {
  const stats = { ends: 0, winners: 0, ev: {}, len: 0 };
  for (let seed = 1; seed <= 6; seed++) {
    const g = new Clash({ rng: seeded(seed * 131 + mode.length) });
    g.addPlayer('h', 'ح'); g.setBots(3 + seed % 4); g.setModes([mode]); g.startGame();
    g.cars.forEach(c => { if (!c.bot) c.bot = { t: 0 }; });
    let guard = 0;
    while (g.phase !== 'roundEnd' && guard++ < 60 * 200) {
      g.tick(1 / 60);
      for (const f of g.takeFx()) stats.ev[f.k] = (stats.ev[f.k] || 0) + 1;
      for (const c of g.cars) assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y), mode + ' finite');
    }
    assert.equal(g.phase, 'roundEnd', mode + ' round ends');
    stats.ends++; stats.len += g.t; if (g.roundWinners.length) stats.winners++;
  }
  console.log(mode, 'avg', (stats.len / stats.ends).toFixed(1) + 's', 'winners', stats.winners + '/' + stats.ends, JSON.stringify(Object.fromEntries(Object.entries(stats.ev).filter(([k]) => ['finish', 'lap', 'pad', 'crown', 'crownDrop', 'bombPass', 'goal', 'fall', 'ko', 'crumble'].includes(k)))));
  assert.ok(stats.winners >= 4, mode + ' usually has a winner');
  const need = { race: 'finish', crown: 'crown', bomb: 'bombPass', sumo: 'fall', soccer: 'goal', battle: 'ko' }[mode];
  assert.ok(stats.ev[need] > 0, mode + ' has ' + need);
}
console.log('clash sim ok');
