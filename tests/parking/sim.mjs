// اختبار منطق «زحمة الألعاب» (الحلبة الدوّارة)
import { readFileSync } from 'fs';
import * as M from '../../public/games/parking/js/loop.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const LV = JSON.parse(readFileSync(new URL('../../public/games/parking/levels.json', import.meta.url)));
const spec = s => ({ lanes: s.l, feed: s.f, cap: s.cap });

// ١) كل مرحلة تنحل بالحل المحفوظ وبسرعات تحديث مختلفة
ok(LV.solo.length === 40, 'levels count');
for (const [i, s] of LV.solo.entries()) {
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
}
console.log(fail ? `❌ ${fail} failures` : '✅ parking sim ok');
process.exit(fail ? 1 : 0);
