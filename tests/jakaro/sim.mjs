import { Jakaro } from '../../public/games/jakaro/js/game.js';
import * as R from '../../public/games/jakaro/js/rules.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
function match(seed, mode) {
  const g = new Jakaro({ rng: rng(seed), speed: 1000 });
  g.addPlayer('p0', 'x'); g.cfg.mode = mode; g.startMatch(); g.seats[0].bot = true;
  const st = { turns: 0, kills: 0, burns: 0, swaps: 0, splits: 0, discards: 0, kpath: 0, back4: 0, five: 0 };
  let now = 0;
  while (g.phase === 'play' && st.turns < 6000) {
    now += 50; g.tick(now);
    for (const e of g.events.splice(0)) {
      if (e.type === 'play') {
        st.turns++; st.kills += e.res.kills.length; if (e.mv.k === 'burn') st.burns++; if (e.mv.k === 'swap') st.swaps++; if (e.mv.k === 'split') st.splits++;
        if (e.mv.kill && e.res.kills.length > 1) st.kpath++; if (e.mv.n === -4) st.back4++; if (e.card[0] === '5' && R.owner(e.mv.id) !== e.seat && R.owner(e.mv.id) !== (e.seat + 2) % 4) st.five++;
      }
      if (e.type === 'discard') { st.turns++; st.discards++; }
    }
    const pos = g.M.filter(p => p !== R.HOME);
    ok(new Set(pos).size === pos.length, 'two marbles on one cell');
    ok(g.M.every(p => p === -1 || (p >= 0 && p < 76) || (p >= 100 && p <= 115)), 'bad position');
    for (let id = 0; id < 16; id++) if (g.M[id] >= 100) ok(((g.M[id] - 100) >> 2) === R.owner(id), 'safe cell belongs to owner');
    const cards = g.deck.length + g.fire.length + g.hands.reduce((a, h) => a + h.length, 0);
    ok(cards === 52 || cards === 104, 'card count ' + cards);
    if (fails > 5) process.exit(1);
  }
  return { ...st, won: g.phase === 'matchEnd' };
}
for (const mode of ['normal', 'complex']) {
  const tot = {}; let wins = 0;
  for (let i = 1; i <= 120; i++) { const r = match(i * 7919, mode); wins += r.won; for (const k in r) tot[k] = (tot[k] || 0) + (+r[k]); }
  console.log(mode, JSON.stringify(tot));
  ok(wins === 120, mode + ' all matches finish');
  ok(tot.kills > 0 && tot.swaps > 0 && tot.splits > 0 && tot.back4 > 0, mode + ' features used');
  if (mode === 'complex') ok(tot.burns > 0 && tot.kpath > 0 && tot.five > 0, 'complex features used');
  else ok(!tot.burns && !tot.kpath && !tot.five, 'normal has no complex moves');
}
// قواعد محددة
{ const M = R.newMarbles(); M[0] = R.baseOf(0); M[4] = R.baseOf(1);
  ok(!R.walk(M, 0, 19), 'cannot land on guarded base'); ok(!R.walk(M, 0, 21), 'cannot pass guarded base');
  M[4] = R.baseOf(1) + 1; ok(R.walk(M, 0, 20), 'can kill unguarded'); }
{ const M = R.newMarbles(); M[0] = R.baseOf(0); const p = R.walk(M, 0, -4); ok(p && p.length === 4, 'back 4 from base');
  M[0] = (R.baseOf(0) - 4 + 76) % 76; const q = R.walk(M, 0, 6); ok(q && q[q.length - 1] === 102, 'enter safe ' + (q && q[q.length - 1])); ok(!R.walk(M, 0, 9), 'no overshoot'); }
{ const M = R.newMarbles(); M[0] = 101; M[1] = (R.baseOf(0) + 70) % 76; ok(!R.walk(M, 1, 9), 'no jump in safe') ; }
{ const M = R.newMarbles(); for (let k = 0; k < 4; k++) M[k] = 100 + k; M[8] = R.baseOf(2); ok(R.movers(M, 0) === 2, 'finished plays partner'); ok(R.movesFor(M, 0, '3S').every(m => R.owner(m.id) === 2), 'moves partner marbles'); }
console.log(fails ? 'FAILED ' + fails : 'ALL OK');
process.exit(fails ? 1 : 0);
