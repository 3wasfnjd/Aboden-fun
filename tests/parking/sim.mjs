// اختبار منطق «زحمة الألعاب» (الحلبة الدوّارة)
import { readFileSync } from 'fs';
import * as M from '../../public/games/parking/js/loop.js';
import { Parking, ROUNDS, snap, unsnap } from '../../public/games/parking/js/game.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const LV = JSON.parse(readFileSync(new URL('../../public/games/parking/levels.json', import.meta.url)));
const spec = s => ({ lanes: s.l, feed: s.f, cap: s.cap });

// ١) كل مرحلة تنحل بالحل المحفوظ وبسرعات تحديث مختلفة
ok(LV.solo.length === 60 && LV.rounds.length === 3, 'levels count');
for (const [i, s] of [...LV.solo.entries(), ...LV.rounds.flat().map((s, i) => [100 + i, s])]) {
  const cars = s.l.flat().length + s.f.flat().length;
  const k = new Set([...s.l.flat(), ...s.f.flat()]).size;
  ok(cars === k * 4, `level ${i} cars multiple of 4`);
  for (const c of new Set(s.l.flat())) ok([...s.l.flat(), ...s.f.flat()].filter(x => x === c).length === 4, `level ${i} color ${c} x4`);
  ok(!s.l.some(l => l.every(c => c === l[0])), `level ${i} no pre-solved lane`);
  for (const dt of [1 / 60, 1 / 30]) ok(M.verify(spec(s), s.s, dt), `level ${i} solvable @${dt.toFixed(3)}`);
}
// ٢) قواعد أساسية
{
  const lot = M.makeLot({ lanes: [[1, 0, 0, 0]], feed: [[0], []], cap: 3 });
  ok(M.canSend(lot, 0) && !M.canSend(lot, 1), 'canSend');
  M.send(lot, 0);
  let t = 0; while (!lot.won && t < 30) { M.step(lot, 1 / 60); M.settle(lot); t += 1 / 60; }
  // السيارة الحمراء تدخل وتدف الزرقاء للحلبة، والأحمر ٤ يختفي، والزرقاء تلف للأبد = عالقة
  ok(lot.cleared === 1, 'match cleared');
  ok(lot.stuck, 'stuck with lone blue looping');
  ok(M.hammer(M.makeLot({ lanes: [[1, 2]], feed: [[], []], cap: 3 }), 0), 'hammer');
  const s = snap(lot), u = unsnap(JSON.parse(JSON.stringify(s)));
  ok(Object.keys(u.cars).length === Object.keys(lot.cars).length && u.n === lot.n, 'snap roundtrip');
}
// ٣) لعبة كاملة ببوتات تتبع الحل
function play(nP, mode) {
  const g = new Parking(LV); let now = 0; g.tick(now);
  for (let i = 0; i < nP; i++) g.addPlayer('p' + i, 'لاعب' + i);
  g.setMode(mode); g.start();
  const step = new Map(); let attacks = 0, rounds = 0, finishes = 0, guard = 0;
  while (g.phase !== 'end' && guard++ < 400000) {
    now += 1000 / 30; g.tick(now);
    for (const e of g.events.splice(0)) { if (e.type === 'attack') attacks++; if (e.type === 'result') { rounds++; step.clear(); } if (e.type === 'finish') finishes++; if (e.type === 'reset') step.set(e.key, 0); }
    if (g.phase !== 'play') continue;
    for (const L of g.lots.values()) {
      if (L.doneAt) continue;
      const lot = L.lot, G = M.geom(lot.n);
      const p = [...g.players.values()].find(q => q.lot === L.key);
      if (lot.stuck) { g.reset(p.id); continue; }
      const cs = Object.values(lot.cars);
      const quiet = !cs.some(c => c.st === 'enter' || c.st === 'exit' || c.st === 'feed') && !Object.keys(lot.clearing || {}).length && cs.filter(c => c.st === 'loop').every(c => (c.d || 0) >= G.per + 0.5);
      if (!quiet) continue;
      const i = step.get(L.key) || 0, sol = LV.rounds[g.round].find(s => s.l === L.spec.lanes)?.s || null;
      const pool = LV.rounds[g.round].find(s => JSON.stringify(s.l) === JSON.stringify(L.spec.lanes));
      const k = pool && i < pool.s.length ? pool.s[i] : (lot.feed[0].length ? 0 : 1);
      g.send(p.id, k); step.set(L.key, i + 1); void sol;
    }
  }
  ok(g.phase === 'end', `${mode}/${nP} end (${g.phase})`);
  ok(rounds === ROUNDS.length, 'rounds ' + rounds);
  for (const p of g.players.values()) { const v = g.viewFor(p.id); ok(v.phase === 'end' && v.place >= 1, 'view end'); }
  return { attacks, finishes, mode: g.modeNow, st: g.standings() };
}
const r1 = play(1, 'auto'); ok(r1.finishes >= 2, 'solo finishes ' + r1.finishes);
const r2 = play(2, 'solo'); ok(r2.attacks > 0, 'attacks in race');
const r4 = play(4, 'solo');
const r6 = play(6, 'auto'); ok(r6.mode === 'team', '6 → team');
const r8 = play(8, 'team'); ok(r8.st.length === 2, 'two teams');
console.log('finishes', r1.finishes, r2.finishes, r4.finishes, r8.finishes, 'attacks', r2.attacks, r4.attacks, r8.attacks);
// ٤) أوامر اللاعب
{
  const g = new Parking(LV); let now = 0; g.addPlayer('a', 'A'); g.addPlayer('b', 'B'); g.setMode('solo'); g.start();
  now = 4000; g.tick(now); ok(g.phase === 'play', 'play');
  const L = g.lots.get('a'); const before = L.lot.feed[0].length + L.lot.feed[1].length;
  g.send('a', 0); ok(L.lot.feed[0].length + L.lot.feed[1].length === before - 1, 'send');
  g.hammer('a', 0); ok(L.ham === 1, 'hammer used');
  g.plus('a'); ok(L.lot.extra === 1 && L.plus === 0, 'plus');
  g.reset('a'); ok(L.lot.feed[0].length + L.lot.feed[1].length === before, 'reset');
  g.addPlayer('c', 'C'); ok(g.viewFor('c').waiting, 'late waits');
  const v = g.viewFor('a'); ok(v.lot && v.lot.s && v.lot.s.cars.length > 0, 'view has lot');
}
console.log(fail ? `❌ ${fail} failures` : '✅ parking sim ok');
process.exit(fail ? 1 : 0);
