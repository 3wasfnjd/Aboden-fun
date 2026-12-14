import { makePuzzle, movable, move, solved, clone, laneDone, CAP } from '../../public/games/parking/js/lot.js';
import { Parking, ROUNDS } from '../../public/games/parking/js/game.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };

function solvePath(lanes, limit = 200000) {
  const L = lanes.map(l => l.map(x => ({ c: x.c, h: false })));
  const seen = new Set(), path = []; let nodes = 0;
  const key = () => L.map(l => l.map(x => x.c).join('')).sort().join('|');
  const dfs = () => {
    if (solved(L)) return true; if (++nodes > limit) return false;
    const k = key(); if (seen.has(k)) return false; seen.add(k);
    for (let a = 0; a < L.length; a++) for (let b = 0; b < L.length; b++) {
      const n = movable(L, a, b); if (!n) continue;
      for (let i = 0; i < n; i++) L[b].push(L[a].pop()); path.push([a, b]);
      if (dfs()) return true;
      path.pop(); for (let i = 0; i < n; i++) L[a].push(L[b].pop());
    }
    return false;
  };
  return dfs() ? path : null;
}

// 1) التوزيعات
for (let s = 1; s <= 150; s++) {
  for (const R of ROUNDS) {
    const p = makePuzzle(s * 7 + R.k, R.k, R.hidden);
    ok(p.length === R.k + 2, 'lanes');
    ok(p.flat().length === R.k * CAP, 'cars');
    for (let c = 0; c < R.k; c++) ok(p.flat().filter(x => x.c === c).length === CAP, 'color count');
    ok(p.every(l => !l.length || !l[l.length - 1].h), 'tops visible');
    ok(!solved(p), 'not solved');
    const path = solvePath(p); ok(path, 'solvable');
    const L = clone(p).map(l => l.map(x => ({ c: x.c, h: false }))); for (const [a, b] of path) ok(move(L, a, b), 'move ok'); ok(solved(L), 'solved by path');
  }
}
// قواعد
{
  const L = [[{ c: 0, h: false }, { c: 1, h: false }, { c: 1, h: false }], [{ c: 2, h: false }], [], [{ c: 1, h: false }, { c: 1, h: false }, { c: 1, h: false }, { c: 0, h: false }]];
  ok(movable(L, 0, 1) === 0, 'mismatch');
  ok(movable(L, 0, 2) === 2, 'run of 2 to empty');
  ok(movable(L, 3, 1) === 0, 'mismatch2');
  const M = [[{ c: 1, h: false }], [{ c: 1, h: false }, { c: 1, h: false }, { c: 1, h: false }]];
  ok(movable(M, 0, 1) === 1, 'fill'); move(M, 0, 1); ok(laneDone(M[1]), 'done');
  ok(movable(M, 1, 0) === 0, 'no pick from done');
}

// 2) لعبة كاملة ببوتات (سباق ثم فرق)
function play(nPlayers, mode, sloppy = 0) {
  const g = new Parking(); let now = 0; g.tick(now);
  for (let i = 0; i < nPlayers; i++) g.addPlayer('p' + i, 'لاعب' + i);
  g.setMode(mode); g.start();
  const ev = []; let rounds = 0, attacks = 0, finishes = 0, guard = 0;
  while (g.phase !== 'end' && guard++ < 200000) {
    now += 50; g.tick(now);
    for (const e of g.events.splice(0)) { ev.push(e); if (e.type === 'attack') attacks++; if (e.type === 'result') rounds++; if (e.type === 'finish') finishes++; }
    if (g.phase !== 'play') continue;
    for (const p of g.players.values()) {
      if (Math.random() < 0.6) continue;
      const L = g.lots.get(p.lot); if (!L || L.doneAt) continue;
      if ((L.cones && Object.keys(L.cones).length)) { /* ننتظر */ }
      if (Math.random() < sloppy) { g.tap(p.id, Math.floor(Math.random() * L.lanes.length)); continue; }
      const path = solvePath(L.lanes, 30000); if (!path || !path.length) continue;
      const [a, b] = path[0];
      if (L.cones[a] > now || L.cones[b] > now) continue;
      p.sel = -1; g.tap(p.id, a); g.tap(p.id, b);
    }
  }
  ok(g.phase === 'end', `${mode}/${nPlayers} reached end (phase ${g.phase})`);
  ok(rounds === ROUNDS.length, 'rounds ' + rounds);
  const st = g.standings();
  ok(st.length === (g.modeNow === 'team' ? Math.min(2, nPlayers) : nPlayers), 'standings ' + st.length);
  for (const p of g.players.values()) { const v = g.viewFor(p.id); ok(v.phase === 'end' && v.place >= 1, 'view end'); }
  return { attacks, finishes, mode: g.modeNow, st };
}
const r1 = play(1, 'auto'); ok(r1.finishes >= 2, 'solo finishes ' + r1.finishes); 
const r2 = play(2, 'solo', 0.1); ok(r2.attacks > 0, 'attacks in race');
const r4 = play(4, 'solo', 0.2);
const r6 = play(6, 'auto'); ok(r6.mode === 'team', '6 → team');
const r8 = play(8, 'team', 0.15); ok(r8.st.length === 2, 'two teams');
console.log('race2 attacks', r2.attacks, 'race4', r4.attacks, 'team8', r8.attacks, r8.st.map(s => s.name + ':' + s.pts).join(' '));

// 3) التراجع + المخروط
{
  const g = new Parking(); let now = 0; g.addPlayer('a', 'A'); g.addPlayer('b', 'B'); g.setMode('solo'); g.start();
  now = 4000; g.tick(now); ok(g.phase === 'play', 'play');
  const L = g.lots.get('a'); const path = solvePath(L.lanes);
  const before = JSON.stringify(L.lanes.map(l => l.map(x => x.c)));
  g.tap('a', path[0][0]); g.tap('a', path[0][1]); ok(L.seq === 1, 'moved');
  g.undo('a'); ok(JSON.stringify(L.lanes.map(l => l.map(x => x.c))) === before && L.undoLeft === 2, 'undo');
  const B = g.lots.get('b'); B.cones[0] = now + 5000; g.tap('b', 0); ok(g.players.get('b').sel === -1, 'cone blocks');
  // دخول متأخر في السباق ينتظر
  g.addPlayer('c', 'C'); ok(g.viewFor('c').waiting, 'late waits');
}
console.log(fail ? `❌ ${fail} failures` : '✅ parking sim ok');
process.exit(fail ? 1 : 0);
