// اختبار منطق «زحمة الألعاب» (الحلبة الدوّارة)
import { readFileSync } from 'fs';
import * as M from '../../public/games/parking/js/loop.js';
import { WORLDS } from '../../public/games/parking/js/worlds.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const LV = JSON.parse(readFileSync(new URL('../../public/games/parking/levels.json', import.meta.url)));
const spec = s => ({ lanes: s.l, feed: s.f, cap: s.cap, frz: s.frz, hid: s.hid, hs: s.hs });

// ١) كل مرحلة تنحل بالحل المحفوظ وبسرعات تحديث مختلفة
ok(Object.keys(LV).length === 100, 'levels count 100');
for (const [i, s] of Object.entries(LV)) {
  const cars = s.l.flat().length + s.f.flat().length;
  const k = new Set([...s.l.flat(), ...s.f.flat()]).size;
  const W = WORLDS[Math.floor((i - 1) / 10)], p = W.levels((i - 1) % 10);
  ok(k === p.k && s.l.length === p.n && s.f.length === (p.feeds || 2) && s.cap === p.cap, `level ${i} matches world spec`);
  if (p.frozen) ok(Object.keys(s.frz || {}).length === p.frozen, `level ${i} frozen`);
  if (p.hidden) ok(s.hid > 0, `level ${i} hidden`);
  if (p.timed) ok(s.time > 10, `level ${i} has time`);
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
  // عمود مجمّد: ما ياخذ ولا ينضرب بالمطرقة، ويذوب بعد ما تختفي مجموعة
  const z = M.makeLot({ lanes: [[1, 0, 0, 0], [2, 3, 2, 3]], feed: [[0], [], []], cap: 4, frz: { 1: 1 } });
  ok(M.isFrozen(z, 1) && !M.hammer(z, 1), 'frozen blocks hammer');
  ok(M.gOf(z).feedX.length === 3, 'three feeds geometry');
  M.send(z, 0); let thaw = false; for (let t = 0; t < 1800 && !thaw; t++) { M.step(z, 1 / 60); M.settle(z); thaw = z.events.some(e => e.k === 'thaw'); z.events.length = 0; }
  ok(thaw && !M.isFrozen(z, 1), 'frozen thaws after a clear');
  // مخفية: تنكشف لما تصير فوق
  const hz = M.makeLot({ lanes: [[1, 2, 3, 0]], feed: [[0, 1, 2], []], cap: 4, hid: 1, hs: 5 });
  ok(hz.cars[hz.lanes[0][0]].h && !hz.cars[hz.lanes[0][3]].h && !hz.cars[hz.feed[0][0]].h && hz.cars[hz.feed[0][1]].h, 'hidden marks');
}
console.log(fail ? `❌ ${fail} failures` : '✅ parking sim ok');
process.exit(fail ? 1 : 0);
