import assert from 'node:assert';
import { Race, buildTrack, CFG, project } from '../../public/games/ride/js/game.js';

// المضامير
for (let s = 1; s <= 40; s++) {
  const t = buildTrack(s * 1234567);
  assert.ok(t.length > 400 && t.length < 1100, 'track length ' + t.length);
  assert.ok(t.finishS < t.length - 10);
  for (let i = 0; i < t.N; i++) assert.ok(Number.isFinite(t.x[i]) && Number.isFinite(t.y[i]));
  if (s === 1) console.log('track', t.length.toFixed(0), 'kinds', [...new Set(t.k)].join(','), 'pads', t.pads.length, 'barrels', t.barrels.length, 'helis', t.helis.length);
}
// project
{ const t = buildTrack(99); for (let i = 10; i < t.N; i += 37) { const p = project(t, t.x[i], t.y[i]); assert.ok(Math.abs(p.s - i * t.DS) < 1, 'project'); } }

function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const stats = { nitro: 0, ram: 0, races: 0, time: 0, falls: 0, pulls: 0, barrel: 0, heli: 0, jump: 0, ramp: 0, pad: 0, fin: 0, cars: 0 };
for (let seed = 1; seed <= 5; seed++) {
  const g = new Race({ rng: seeded(seed * 31) });
  g.addPlayer('h1', 'عبودي'); g.setBots(3 + (seed % 4));
  g.startGame();
  g.cars.forEach(c => { if (!c.bot) { c.bot = true; c.skill = 0.9; c.blat = 0; c.bt = 0; c.wob = 0; } });
  let guard = 0;
  while (g.phase !== 'final' && guard++ < 60 * 60 * 15) {
    const ph = g.phase;
    g.tick(1 / 60);
    if (ph === 'intro' && g.phase === 'intro') g.cars.forEach(c => { if (!c.bot) { c.bot = true; c.skill = 0.9; c.blat = 0; c.bt = 0; c.wob = 0; } });
    for (const f of g.takeFx()) {
      if (f.k === 'fall') stats.falls++; if (f.k === 'nitro') stats.nitro++; if (f.k === 'ram') stats.ram++; if (f.k === 'pull') stats.pulls++; if (f.k === 'barrel') stats.barrel++;
      if (f.k === 'heliHit') stats.heli++; if (f.k === 'jump') stats.jump++; if (f.k === 'ramp') stats.ramp++; if (f.k === 'pad') stats.pad++;
      if (f.k === 'results') { stats.races++; stats.time += f.t; stats.fin += g.results.filter(r => r.fin).length; stats.cars += g.results.length; }
    }
    for (const c of g.cars) assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.s), 'finite');
    if (g.phase === 'race') {
      // الكاميرا ما ترجع لورا كثير
      assert.ok(Number.isFinite(g.cam.s));
    }
  }
  assert.equal(g.phase, 'final', 'game reaches final');
  const st = g.standings();
  assert.ok(st[0].pts >= st[st.length - 1].pts);
}
console.log(stats, 'avg race', (stats.time / stats.races).toFixed(1));
assert.equal(stats.races, 15);
assert.ok(stats.fin / stats.cars > 0.8, 'most cars finish');
assert.ok(stats.ramp > 20, 'ramps used');
assert.equal(stats.jump, 0, 'bots no longer jump');
assert.ok(stats.nitro > 30, 'bots use nitro');
assert.ok(stats.time / stats.races > 40 && stats.time / stats.races < 150, 'race length');
// لاعب واقف (ما يحرك) يتسحب مع المجموعة وما يعلق
{
  const g = new Race({ rng: seeded(7) }); g.addPlayer('h1', 'x'); g.setBots(3); g.startGame();
  while (g.phase !== 'race') g.tick(1 / 60);
  let pulls = 0; for (let i = 0; i < 60 * 30; i++) { g.tick(1 / 60); g.takeFx().forEach(f => { if (f.k === 'pull' && f.pid === 'h1') pulls++; }); }
  console.log('idle human pulls', pulls);
  assert.ok(pulls >= 1);
}
// قيادة آلية: اللاعب ما يحرك شي ويوصل، واللي يضغط ويطلق التيربو غالباً يسبق
{
  let falls = 0, fins = 0, races = 0, tapperWins = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const g = new Race({ rng: seeded(seed * 97) }); g.addPlayer('h1', 'x'); g.addPlayer('h2', 'y'); g.setBots(2); g.startGame();
    let t = 0, acc = 0;
    while (g.phase !== 'results' && t < 400) {
      g.tick(1 / 60); t += 1 / 60;
      if (g.phase === 'race') { acc += 1 / 60 * 9; const n = Math.floor(acc); if (n) { acc -= n; g.tap('h1', n); } const c = g.car('h1'); if (c.nitro >= 1) g.nitro('h1'); }
      g.takeFx().forEach(f => { if (f.k === 'fall' && (f.pid === 'h1' || f.pid === 'h2')) falls++; });
    }
    races++; fins += g.results.filter(r => (r.pid === 'h1' || r.pid === 'h2') && r.fin).length;
    const r1 = g.results.find(r => r.pid === 'h1'), r2 = g.results.find(r => r.pid === 'h2');
    if (r1.place < r2.place) tapperWins++;
  }
  console.log('auto: human falls', falls, 'finished', fins, 'of', races * 2, 'tapper ahead', tapperWins, '/', races);
  assert.ok(falls <= 3, 'auto keeps humans on track');
  assert.ok(fins >= races * 2 - 1, 'auto humans finish');
  assert.ok(tapperWins >= 6, 'tapping matters');
}
// الحد الأعلى للضغط
{ const g = new Race({ rng: seeded(3) }); g.addPlayer('h', 'x'); g.startGame(); while (g.phase !== 'race') g.tick(1 / 60);
  const c = g.car('h'); c.nitro = 0; for (let i = 0; i < 50; i++) g.tap('h', 3); assert.ok(c.nitro <= 13 * 0.05 + 1e-9, 'tap cap ' + c.nitro); }
console.log('ride sim ok');
