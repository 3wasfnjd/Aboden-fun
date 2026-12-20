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
const stats = { races: 0, time: 0, falls: 0, pulls: 0, barrel: 0, heli: 0, jump: 0, ramp: 0, pad: 0, fin: 0, cars: 0 };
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
      if (f.k === 'fall') stats.falls++; if (f.k === 'pull') stats.pulls++; if (f.k === 'barrel') stats.barrel++;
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
assert.ok(stats.time / stats.races > 40 && stats.time / stats.races < 150, 'race length');
// لاعب واقف (ما يحرك) يتسحب مع المجموعة وما يعلق
{
  const g = new Race({ rng: seeded(7) }); g.addPlayer('h1', 'x'); g.setBots(3); g.startGame();
  while (g.phase !== 'race') g.tick(1 / 60);
  let pulls = 0; for (let i = 0; i < 60 * 30; i++) { g.tick(1 / 60); g.takeFx().forEach(f => { if (f.k === 'pull' && f.pid === 'h1') pulls++; }); }
  console.log('idle human pulls', pulls);
  assert.ok(pulls >= 1);
}
console.log('ride sim ok');
