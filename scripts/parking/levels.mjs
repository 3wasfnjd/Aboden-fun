// يولّد مراحل «زحمة الألعاب» لكل العوالم (١٠ مراحل لكل عالم)
// كل مرحلة: الحلّال يلقى حل، ونعيده بسرعات مختلفة وبتأخير عشوائي مثل اللاعب الحقيقي
// الاستخدام: node levels.mjs out.json [من_عالم] [إلى_عالم]
import { makeSpec, playTimes, rng } from '../../public/games/parking/js/loop.js';
import { WORLDS, PER_WORLD } from '../../public/games/parking/js/worlds.js';
import { writeFileSync } from 'fs';
const [out, w0 = 0, w1 = WORLDS.length - 1] = [process.argv[2], +(process.argv[3] || 0), +(process.argv[4] ?? WORLDS.length - 1)];
const res = {};
for (let w = w0; w <= w1; w++) for (let i = 0; i < PER_WORLD; i++) {
  const L = w * PER_WORLD + i + 1, p = WORLDS[w].levels(i);
  let s = null; for (let t = 0; !s; t++) s = makeSpec(L * 7919 + 13 + t * 104729, p.k, p.n, p.cap, { feeds: p.feeds, hidden: p.hidden, frozen: p.frozen });
  const lv = { l: s.lanes, f: s.feed, cap: s.cap, s: s.sol };
  if (s.frz) lv.frz = s.frz;
  if (s.hid) { lv.hid = s.hid; lv.hs = s.hs; }
  if (p.timed) { const ts = playTimes({ ...s }, s.sol, rng(L)); const med = ts[Math.floor(ts.length / 2)] || 60; lv.time = Math.ceil((med * p.timed + 10) / 5) * 5; }
  res[L] = lv; process.stdout.write(String(L) + ' ');
  writeFileSync(out, JSON.stringify(res));
}
console.log('\ndone');
