// يولّد مراحل مضمونة الحل لـ«زحمة الألعاب» (تتحفظ في levels.json)
import { makeSpec } from '../../public/games/parking/js/loop.js';
import { writeFileSync } from 'fs';
const curve = L => L <= 2 ? [3, 2, 5] : L <= 5 ? [4, 2, 5] : L <= 9 ? [5, 3, 5] : L <= 15 ? [6, 4, 5] : L <= 24 ? [7, 5, 6] : [8, 5, 7];
const pack = s => ({ l: s.lanes, f: s.feed, cap: s.cap, s: s.sol });
const out = { solo: [], rounds: [[], [], []] };
for (let L = 1; L <= 60; L++) {
  const [k, n, cap] = curve(L);
  let s = null; for (let t = 0; !s; t++) s = makeSpec(L * 7919 + 13 + t * 104729, k, n, cap);
  out.solo.push(pack(s)); process.stdout.write('.');
}
[[4, 2, 5], [5, 3, 5], [6, 4, 5]].forEach(([k, n, cap], r) => {
  for (let i = 0; i < 14; i++) { let s = null; for (let t = 0; !s; t++) s = makeSpec(900000 + r * 5000 + i * 131 + t * 7, k, n, cap); out.rounds[r].push(pack(s)); process.stdout.write('r'); }
});
writeFileSync(process.argv[2], JSON.stringify(out));
console.log('\ndone');
