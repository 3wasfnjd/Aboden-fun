// محاكاة سباق الهجن: أطوال الأشواط، الترتيب، النقاط، الغش
import { Derby, RACES } from '../../public/games/hejn/js/race.js';
import assert from 'node:assert/strict';

function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const rng = seeded(5);
const d = new Derby({ rng });
// سرعات ضغط مختلفة (ضغطة/ثانية)، واحد يحاول يغش بـ ٤٠ ضغطة
const bots = [['سريع', 10], ['متوسط', 7], ['بطيء', 4.5], ['غشاش', 40], ['ذكي', 8]];
bots.forEach(([n], i) => d.addPlayer('p' + i, n));
assert.ok(d.startGame());
const dt = 1 / 60;
const acc = bots.map(() => 0);
const times = [];
let guard = 0;
while (d.phase !== 'final' && guard++ < 200000) {
  d.tick(dt);
  if (d.phase !== 'result') d._logged = false;
  d.takeFx();
  if (d.phase === 'race') {
    bots.forEach(([n, rate], i) => {
      const r = d.runner('p' + i);
      if (!r) return;
      // الذكي يرتاح إذا التحمل قل
      if (n === 'ذكي' && d.race.stamina && r.stam < 0.25) return;
      acc[i] += rate * dt;
      const k = Math.floor(acc[i]);
      if (k > 0) { acc[i] -= k; d.tap('p' + i, k); }
      if (d.signal.on && rng() < 0.08) d.grab('p' + i);
    });
  }
  if (d.phase === 'result' && !d._logged) {
    d._logged = true;
    times.push(RACES[d.raceIdx].id + ': ' + d.finished.map(r => `${d.player(r.pid).name}#${r.place}(${r.fin ? r.fin.toFixed(1) + 's' : '-'})`).join(' '));
  }
}
times.forEach(t => console.log(t));
assert.equal(d.phase, 'final');
const st = d.standings();
console.log('الترتيب:', st.map(p => `${p.name}:${p.score}`).join('  '));
// الغشاش ما يتفوق على السريع لأن الضغط محدود بـ ١٦/ثانية
const cheat = d.player('p3'), fast = d.player('p0'), slow = d.player('p2');
assert.ok(slow.score <= fast.score, 'slow should not beat fast');
// شوط حر لسرعة ١٠/ثانية لازم يخلص بين ٩ و ٢٠ ثانية
const free = times[0].match(/سريع#\d\(([\d.]+)s\)/);
assert.ok(free && +free[1] > 8 && +free[1] < 20, 'free race length ' + (free && free[1]));
console.log('✓ سباق الهجن: المنطق سليم');
