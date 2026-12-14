// يولّد مراحل مضمونة الحل لـ«زحمة الألعاب» (تتحفظ في levels.json)
// كل مرحلة: الحلّال يلقى حل، ونعيده بسرعات مختلفة وبتأخير عشوائي مثل اللاعب الحقيقي
import { makeSpec } from '../../public/games/parking/js/loop.js';
import { writeFileSync } from 'fs';
const curve = L => L <= 2 ? [3, 2, 5] : L <= 5 ? [4, 2, 5] : L <= 10 ? [5, 3, 5] : L <= 17 ? [6, 4, 5] : L <= 28 ? [7, 5, 6] : [8, 5, 7];
const pack = s => ({ l: s.lanes, f: s.feed, cap: s.cap, s: s.sol });
const N = +(process.argv[3] || 40);
const out = { solo: [] };
for (let L = 1; L <= N; L++) {
  const [k, n, cap] = curve(L);
  let s = null; for (let t = 0; !s; t++) s = makeSpec(L * 7919 + 13 + t * 104729, k, n, cap);
  out.solo.push(pack(s)); process.stdout.write('.');
  writeFileSync(process.argv[2], JSON.stringify(out));
}
console.log('\ndone');
