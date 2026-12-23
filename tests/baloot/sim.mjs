// محاكاة البلوت: قوانين، حساب، آلي، تقييد
import * as R from '../../public/games/baloot/js/rules.js';
import { Baloot, TARGET } from '../../public/games/baloot/js/game.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL:', m); } };
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- اختبارات القوانين ----------
ok(R.trickWinner([{ seat: 0, card: 'TS' }, { seat: 1, card: 'AS' }, { seat: 2, card: 'KS' }, { seat: 3, card: 'AH' }], 'sun') === 1, 'sun: ace wins');
ok(R.trickWinner([{ seat: 0, card: 'AS' }, { seat: 1, card: '7H' }, { seat: 2, card: 'KS' }, { seat: 3, card: 'TS' }], 'hokm', 'H') === 1, 'hokm: trump cuts');
ok(R.trickWinner([{ seat: 0, card: 'AH' }, { seat: 1, card: '9H' }, { seat: 2, card: 'JH' }, { seat: 3, card: 'TH' }], 'hokm', 'H') === 2, 'hokm: J highest trump');
ok(R.trickWinner([{ seat: 0, card: '7S' }, { seat: 1, card: 'AD' }, { seat: 2, card: '8S' }, { seat: 3, card: 'AC' }], 'sun') === 2, 'off-suit cannot win');
// اتباع اللون
ok(R.legalCards(['AS', '7H', 'KD'], [{ seat: 1, card: 'TS' }], 'sun', null, 2).join() === 'AS', 'must follow');
// الدق
ok(R.legalCards(['7H', 'KD'], [{ seat: 1, card: 'TS' }], 'hokm', 'H', 2).join() === '7H', 'must trump');
// الخوي ماسك: حر
ok(R.legalCards(['7H', 'KD'], [{ seat: 0, card: 'AS' }, { seat: 1, card: '7S' }], 'hokm', 'H', 2).length === 2, 'partner winning: free');
// التكبير في الحكم
ok(R.legalCards(['7H', 'JH'], [{ seat: 1, card: '9H' }], 'hokm', 'H', 2).join() === 'JH', 'must overtrump when trump led');
ok(R.legalCards(['7H', 'QH'], [{ seat: 1, card: '9H' }], 'hokm', 'H', 2).length === 2, 'cannot overtrump: any trump');
// المشاريع
const pj = R.findProjects(['7S', '8S', '9S', 'TS', 'AH', 'KH', 'QH', 'JD'], 'hokm');
ok(pj.length === 2 && pj[0].type === '50' && pj[1].type === 'sira', 'projects 50 + sira: ' + JSON.stringify(pj.map(p => p.type)));
ok(R.findProjects(['AS', 'AH', 'AD', 'AC', '7S'], 'sun')[0].type === '400', '400 in sun');
ok(R.findProjects(['AS', 'AH', 'AD', 'AC', '7S'], 'hokm')[0].type === '100', 'aces = 100 in hokm');
ok(R.findProjects(['AS', 'KS', 'QS', 'JS', 'TS', '9H'], 'sun')[0].type === '100', '5 seq = 100');
ok(R.findProjects(['AS', 'KS', 'JS', 'TS'], 'sun').length === 0, 'gap is not a seq');
// الحساب
let s = R.scoreHand({ mode: 'sun', buyer: 0, mult: 1, cardRaw: [80, 50], tricks: [5, 3], projRaw: [0, 0], baloot: [0, 0] });
ok(s.add[0] === 16 && s.add[1] === 10, 'sun made 16/10 ' + s.add);
s = R.scoreHand({ mode: 'sun', buyer: 0, mult: 1, cardRaw: [60, 70], tricks: [4, 4], projRaw: [0, 0], baloot: [0, 0] });
ok(s.add[0] === 0 && s.add[1] === 26, 'sun failed 0/26');
s = R.scoreHand({ mode: 'hokm', buyer: 1, mult: 1, cardRaw: [65, 97], tricks: [3, 5], projRaw: [0, 20], baloot: [2, 0] });
ok(s.add[1] === 10 + 2 && s.add[0] === 6 + 2, 'hokm made with sira + baloot ' + s.add);
s = R.scoreHand({ mode: 'hokm', buyer: 1, mult: 2, cardRaw: [70, 92], tricks: [3, 5], projRaw: [0, 0], baloot: [0, 0] });
ok(s.add[1] === 32 && s.add[0] === 0, 'double: winner takes 32');
s = R.scoreHand({ mode: 'sun', buyer: 0, mult: 1, cardRaw: [130, 0], tricks: [8, 0], projRaw: [0, 0], baloot: [0, 0] });
ok(s.add[0] === 44, 'kaboot sun 44');
s = R.scoreHand({ mode: 'hokm', buyer: 0, mult: 1, cardRaw: [100, 62], tricks: [5, 3], projRaw: [0, 0], baloot: [0, 0], forced: { winner: 1 } });
ok(s.add[1] === 16 && s.add[0] === 0, 'qayd gives all');

// ---------- محاكاة كاملة ----------
function runMatch(seed, sloppy) {
  const r = rng(seed);
  const g = new Baloot({ rng: r, speed: 1000 });
  g.addPlayer('h1', 'لاعب');
  g.startMatch();
  g.seats[0].away = true; // الآلي يلعب عنه
  if (sloppy) g.seats[0].away = false;
  let t = 0, guard = 0;
  const stats = { hands: 0, qayd: 0, qaydOk: 0, redeal: 0, sun: 0, hokm: 0, dbl: 0, kaboot: 0, proj: 0, baloot: 0 };
  while (g.phase !== 'matchEnd' && guard++ < 200000) {
    t += 5; g.tick(t);
    // اللاعب المهمل: يلعب ورقة عشوائية وأحياناً غلط
    if (sloppy && g.h) {
      if (g.phase === 'bid' && g.h.turn === 0) g.bid(0, 'pass');
      if (g.phase === 'double' && g.dblTurn().includes(0)) g.double(0, false);
      if (g.phase === 'play' && g.h.turn === 0) {
        const hand = g.h.hands[0];
        const card = r() < 0.3 ? hand[Math.floor(r() * hand.length)] : g.legalFor(0)[0];
        const legalNow = g.legalFor(0).includes(card);
        if (g.play(0, card) && !legalNow) ok(false, 'illegal card was accepted');
        if (g.h && g.h.viol && g.h.viol.length) ok(false, 'violation recorded');
      }
    }
    for (const e of g.events.splice(0)) {
      if (e.type === 'handEnd') {
        stats.hands++;
        const res = e.result;
        if (res.kaboot >= 0) stats.kaboot++;
        if (res.mult > 1) stats.dbl++;
        stats[res.mode]++;
        // تحقق مجموع الأبناط لصكة عادية
        if (!res.forced && res.kaboot < 0) {
          const total = res.add[0] + res.add[1] - (g.h.baloot[0] + g.h.baloot[1]);
          const base = R.BASE[res.mode];
          const pj = R.rawToAbnat(res.projRaw[0], res.mode) + R.rawToAbnat(res.projRaw[1], res.mode);
          ok(total === (base + pj) * res.mult, `sum mismatch seed=${seed} ${JSON.stringify(res)}`);
          ok(res.cardRaw[0] + res.cardRaw[1] === (res.mode === 'sun' ? 130 : 162), `card raw total ${res.cardRaw}`);
        }
      }
      if (e.type === 'qayd') { stats.qayd++; if (e.ok) stats.qaydOk++; }
      if (e.type === 'redeal') stats.redeal++;
      if (e.type === 'proj') stats.proj++;
      if (e.type === 'baloot') stats.baloot++;
      if (e.type === 'card' && g.h) {
        // ما في ورقة مكررة
        ok(g.h.hands.every(h => !h.includes(e.card)), 'card still in a hand');
      }
    }
    // كل لاعب ٨ ورقات بعد الشراء
    if (g.phase === 'play' && g.h.trickNo === 0 && g.h.trick.length === 0) ok(g.h.hands.every(h => h.length === 8), 'eight cards each');
  }
  ok(g.phase === 'matchEnd', `match did not finish seed=${seed} phase=${g.phase}`);
  ok(g.score[g.matchWinner] >= TARGET || g.h.gahwa, 'winner reached target');
  return stats;
}

const tot = {};
for (let i = 1; i <= 300; i++) {
  const st = runMatch(i * 7919, i % 5 === 0);
  for (const k in st) tot[k] = (tot[k] || 0) + st[k];
}
console.log('stats', JSON.stringify(tot));
ok(tot.sun > 0 && tot.hokm > 0, 'both modes used');
ok(tot.qayd === 0, 'qayd disabled: nobody can call it');
{ const g = new Baloot({ rng: rng(3), speed: 1000 }); g.setQayd('manual'); ok(g.qaydMode === 'strict' && !g.canQayd(0), 'qayd cannot be switched on'); }
ok(tot.proj > 0 && tot.baloot > 0, 'projects and baloot happen');

// انضمام متأخر: لاعب يأخذ مكان آلي ويستلم ورقه
{
  const g = new Baloot({ rng: rng(5), speed: 1000 });
  g.addPlayer('a', 'أ'); g.startMatch();
  const seat = g.addPlayer('b', 'ب');
  ok(seat > 0 && !g.seats[seat].bot && g.viewFor('b').hand.length === 5, 'late joiner takes a bot seat with its cards');
}
// الأشكال: الورقة تروح للخوي
{
  const g = new Baloot({ rng: rng(9), speed: 1000 });
  g.addPlayer('a', 'أ'); g.startMatch();
  const first = g.h.turn;
  g.bid(first, 'pass'); g.bid((first + 1) % 4, 'pass');
  const third = (first + 2) % 4;
  ok(g.bidOptions(third).includes('ashkal'), 'ashkal offered to third');
  g.bid(third, 'ashkal');
  ok(g.h.buyer === (third + 2) % 4 && g.h.mode === 'sun' && g.h.hands[g.h.buyer].length === 8, 'ashkal gives card to partner');
}

console.log(fails ? `${fails} FAILURES` : 'all baloot tests passed');
process.exit(fails ? 1 : 0);
