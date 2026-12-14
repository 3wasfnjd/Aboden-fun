// منطق «زحمة الألعاب» على التلفزيون: سباق (٢–٤ لاعبين) أو فرق (فريقين حتى ٨ لاعبين)
import { makePuzzle, move, movable, laneDone, solved, doneCount, progress, clone, CAP } from './lot.js?v=1';

export const ROUNDS = [
  { k: 4, hidden: 0, label: 'تحمية' },
  { k: 5, hidden: 0.3, label: 'سيارات مخفية' },
  { k: 6, hidden: 0.45, label: 'الزحمة الكبرى' },
];
export const T = { count: 3200, round: 210000, grace: 25000, result: 7000, cone: 6500 };
export const PCOL = ['#ff4d4d', '#3d8bff', '#2fc451', '#ffb81a', '#a259ff', '#ff8a1f', '#ff5fb2', '#3a3d48'];
export const PCAR = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'pink', 'black'];
export const TEAMS = [{ name: 'الفريق الأحمر', col: '#ff4d4d' }, { name: 'الفريق الأزرق', col: '#3d8bff' }];
const POINTS = [5, 3, 2, 1];
const MAX = 8, MAX_SOLO = 4;

export class Parking {
  constructor() {
    this.players = new Map(); this.events = []; this.now = 0;
    this.home();
  }
  home() {
    this.phase = 'lobby'; this.mode = 'auto'; this.round = 0; this.lots = new Map(); this.scores = new Map();
    this.t0 = 0; this.firstDone = 0; this.order = []; this.endAt = 0;
    for (const p of this.players.values()) { p.sel = -1; p.lot = null; }
    this.events.push({ type: 'home' });
  }
  get effMode() {
    const n = [...this.players.values()].filter(p => !p.away).length;
    if (this.mode === 'team') return 'team';
    if (this.mode === 'solo') return n > MAX_SOLO ? 'team' : 'solo';
    return n > MAX_SOLO ? 'team' : 'solo';
  }
  addPlayer(id, name) {
    let p = this.players.get(id);
    if (p) { p.away = false; p.name = name || p.name; return true; }
    if (this.players.size >= MAX) {
      const gone = [...this.players.values()].find(q => q.away);
      if (!gone) return false;
      this.players.delete(gone.id);
    }
    const used = new Set([...this.players.values()].map(q => q.color));
    const color = PCOL.find(c => !used.has(c)) || PCOL[0];
    const t = [0, 1].map(i => [...this.players.values()].filter(q => q.team === i).length);
    p = { id, name: String(name || 'لاعب').slice(0, 12), color, car: PCAR[PCOL.indexOf(color)], team: t[0] <= t[1] ? 0 : 1, sel: -1, lot: null, away: false, joinedAt: this.now };
    this.players.set(id, p);
    // دخل أثناء اللعب: في الفرق ينضم لفريقه فوراً، في السباق ينتظر الجولة الجاية
    if (this.phase !== 'lobby' && this.phase !== 'end' && this.lots.has('T' + p.team) && this.modeNow === 'team') p.lot = 'T' + p.team;
    this.events.push({ type: 'join', id });
    return true;
  }
  setAway(id) { const p = this.players.get(id); if (p) { p.away = true; p.sel = -1; } }
  setMode(m) { if (this.phase === 'lobby' || this.phase === 'end') this.mode = m; }
  switchTeam(id) { const p = this.players.get(id); if (p && (this.phase === 'lobby' || this.phase === 'end')) p.team = 1 - p.team; }
  active() { return [...this.players.values()].filter(p => !p.away); }

  start() {
    const act = this.active();
    if (!act.length || !(this.phase === 'lobby' || this.phase === 'end')) return;
    this.modeNow = this.effMode;
    this.scores = new Map(); this.round = 0;
    if (this.modeNow === 'team') {
      // نضمن ما فيه فريق فاضي
      const t = [0, 1].map(i => act.filter(p => p.team === i));
      if (act.length > 1 && (!t[0].length || !t[1].length)) act.forEach((p, i) => p.team = i % 2);
    }
    this.nextRound();
  }
  nextRound() {
    const R = ROUNDS[this.round];
    const seed = (Math.random() * 1e9) | 0;
    const base = makePuzzle(seed, R.k, R.hidden);
    this.lots = new Map(); this.order = []; this.firstDone = 0; this.endAt = 0;
    const act = this.active();
    const mk = (key, name, col) => this.lots.set(key, { key, name, col, base, lanes: clone(base), cones: {}, seq: 0, last: [], undo: [], undoLeft: 3, doneAt: 0, rank: 0, flash: {} });
    if (this.modeNow === 'team') {
      const teams = [0, 1].filter(i => act.some(p => p.team === i));
      for (const i of teams) mk('T' + i, TEAMS[i].name, TEAMS[i].col);
      for (const p of this.players.values()) p.lot = this.lots.has('T' + p.team) ? 'T' + p.team : null;
    } else {
      for (const p of act) mk(p.id, p.name, p.color);
      for (const p of this.players.values()) p.lot = this.lots.has(p.id) ? p.id : null;
    }
    for (const k of this.lots.keys()) if (!this.scores.has(k)) this.scores.set(k, 0);
    for (const p of this.players.values()) p.sel = -1;
    this.phase = 'count'; this.t0 = this.now;
    this.events.push({ type: 'count', round: this.round });
  }

  tap(id, lane) {
    const p = this.players.get(id);
    if (!p || this.phase !== 'play' || !p.lot) return;
    const L = this.lots.get(p.lot);
    if (!L || L.doneAt) return;
    const lanes = L.lanes;
    if (lane < 0 || lane >= lanes.length) return;
    const blocked = i => (L.cones[i] || 0) > this.now;
    if (p.sel < 0) {
      if (!lanes[lane].length || laneDone(lanes[lane])) { this.bad(L, lane, id); return; }
      if (blocked(lane)) { this.bad(L, lane, id, 'cone'); return; }
      p.sel = lane; this.events.push({ type: 'sel', id }); return;
    }
    if (p.sel === lane) { p.sel = -1; return; }
    const from = p.sel;
    if (blocked(lane) || blocked(from)) { p.sel = -1; this.bad(L, lane, id, 'cone'); return; }
    if (!lanes[from].length) { p.sel = -1; return; }
    const before = clone(lanes);
    const tLen = lanes[lane].length;
    const r = move(lanes, from, lane);
    if (!r) {
      // اختيار عمود ثاني بدل ما نعتبرها غلط
      if (lanes[lane].length && !laneDone(lanes[lane]) && !blocked(lane)) { p.sel = lane; this.bad(L, lane, id, 'soft'); }
      else { p.sel = -1; this.bad(L, lane, id); }
      return;
    }
    p.sel = -1;
    L.undo.push(before); if (L.undo.length > 12) L.undo.shift();
    L.seq++; L.last.push({ s: L.seq, from, to: lane, n: r.n, c: r.c, tLen, by: id }); if (L.last.length > 4) L.last.shift();
    // اللي اختارهم زميله صارت فاضية
    for (const q of this.players.values()) if (q.lot === L.key && q.sel >= 0 && (!lanes[q.sel].length || laneDone(lanes[q.sel]))) q.sel = -1;
    this.events.push({ type: 'move', key: L.key, ...r, from, to: lane });
    if (laneDone(lanes[lane])) {
      L.flash[lane] = this.now;
      this.events.push({ type: 'lane', key: L.key, lane, c: r.c });
      if (solved(lanes)) this.finish(L);
      else this.attack(L);
    }
  }
  bad(L, lane, id, kind = 'bad') { this.events.push({ type: 'bad', key: L.key, lane, id, kind }); }
  undo(id) {
    const p = this.players.get(id);
    if (!p || this.phase !== 'play' || !p.lot) return;
    const L = this.lots.get(p.lot);
    if (!L || L.doneAt || !L.undo.length || L.undoLeft <= 0) return;
    const prevDone = doneCount(L.lanes);
    const back = L.undo.pop();
    if (doneCount(back) < prevDone) { L.undo.push(back); return; } // ما نرجع عمود مكتمل (عشان الهجمات)
    L.lanes = back; L.undoLeft--; L.seq++; L.last = [];
    for (const q of this.players.values()) if (q.lot === L.key) q.sel = -1;
    this.events.push({ type: 'undo', key: L.key });
  }

  // علقت؟ ترجع الموقف لأوله (والوقت يمشي)
  reset(id) {
    const p = this.players.get(id);
    if (!p || this.phase !== 'play' || !p.lot) return;
    const L = this.lots.get(p.lot);
    if (!L || L.doneAt) return;
    L.lanes = clone(L.base); L.undo = []; L.cones = {}; L.seq++; L.last = [];
    for (const q of this.players.values()) if (q.lot === L.key) q.sel = -1;
    this.events.push({ type: 'reset', key: L.key });
  }
  // كل عمود يكتمل يرسل «زحمة» لأقرب منافس
  attack(L) {
    const others = [...this.lots.values()].filter(o => o !== L && !o.doneAt);
    if (!others.length) return;
    others.sort((a, b) => progress(b.lanes) - progress(a.lanes));
    const T2 = others[0];
    const lanes = T2.lanes;
    const open = lanes.map((l, i) => i).filter(i => lanes[i].length && !laneDone(lanes[i]));
    if (!open.length) return;
    const kind = (L.seq + doneCount(L.lanes)) % 2 ? 'cone' : 'fog';
    if (kind === 'cone') {
      open.sort((a, b) => lanes[b].length - lanes[a].length);
      const lane = open[0];
      T2.cones[lane] = this.now + T.cone;
      for (const q of this.players.values()) if (q.lot === T2.key && q.sel === lane) q.sel = -1;
      T2.hit = { n: (T2.hit ? T2.hit.n : 0) + 1, kind, from: L.name };
      this.events.push({ type: 'attack', from: L.key, to: T2.key, kind, lanes: [lane] });
    } else {
      const cand = open.filter(i => lanes[i].length > 1);
      const pick = cand.sort(() => Math.random() - 0.5).slice(0, 2);
      if (!pick.length) return;
      for (const i of pick) for (let j = 0; j < lanes[i].length - 1; j++) lanes[i][j].h = true;
      T2.seq++; T2.hit = { n: (T2.hit ? T2.hit.n : 0) + 1, kind, from: L.name };
      this.events.push({ type: 'attack', from: L.key, to: T2.key, kind, lanes: pick });
    }
  }
  finish(L) {
    L.doneAt = this.now; this.order.push(L.key); L.rank = this.order.length;
    if (!this.firstDone) this.firstDone = this.now;
    this.events.push({ type: 'finish', key: L.key, rank: L.rank });
  }
  endRound(reason) {
    const lots = [...this.lots.values()];
    const rest = lots.filter(l => !l.doneAt).sort((a, b) => progress(b.lanes) - progress(a.lanes));
    const order = [...this.order.map(k => this.lots.get(k)), ...rest];
    const res = order.map((l, i) => {
      const pts = lots.length > 1 ? (POINTS[i] || 0) : (l.doneAt ? 5 : 0);
      this.scores.set(l.key, (this.scores.get(l.key) || 0) + pts);
      return { key: l.key, name: l.name, col: l.col, pts, done: !!l.doneAt, time: l.doneAt ? l.doneAt - this.t0 : 0, lanes: doneCount(l.lanes), total: l.lanes.filter(x => x.length).length };
    });
    this.result = res;
    this.phase = 'result'; this.t1 = this.now;
    this.events.push({ type: 'result', res, reason, last: this.round >= ROUNDS.length - 1 });
  }
  standings() {
    return [...this.scores.entries()].map(([key, pts]) => {
      const L = this.lots.get(key);
      const p = this.players.get(key);
      const team = key[0] === 'T' && key.length === 2 ? TEAMS[+key[1]] : null;
      return { key, pts, name: L ? L.name : team ? team.name : p ? p.name : '؟', col: L ? L.col : team ? team.col : p ? p.color : '#888' };
    }).sort((a, b) => b.pts - a.pts);
  }

  tick(now) {
    this.now = now;
    if (this.phase === 'count' && now - this.t0 > T.count) { this.phase = 'play'; this.t0 = now; this.events.push({ type: 'go' }); }
    else if (this.phase === 'play') {
      for (const L of this.lots.values()) for (const k in L.cones) if (L.cones[k] <= now) { delete L.cones[k]; this.events.push({ type: 'coneOff', key: L.key }); }
      const lots = [...this.lots.values()];
      const left = lots.filter(l => !l.doneAt).length;
      if (!left || (lots.length > 1 && left <= 1)) { if (!this.endAt) this.endAt = now + 1400; }
      if (this.endAt && now >= this.endAt) { this.endAt = 0; this.endRound('all'); }
      else if (this.firstDone && now - this.firstDone > T.grace) this.endRound('grace');
      else if (now - this.t0 > T.round) this.endRound('time');
    } else if (this.phase === 'result' && now - this.t1 > T.result) {
      if (this.round >= ROUNDS.length - 1) { this.phase = 'end'; this.events.push({ type: 'end', standings: this.standings() }); }
      else { this.round++; this.nextRound(); }
    }
  }
  timeLeft() {
    if (this.phase !== 'play') return 0;
    const t = T.round - (this.now - this.t0);
    return Math.max(0, this.firstDone ? Math.min(t, T.grace - (this.now - this.firstDone)) : t);
  }

  lotView(L) {
    return {
      key: L.key, name: L.name, col: L.col,
      lanes: L.lanes.map(l => l.map(x => x.h ? -1 : x.c)),
      cones: Object.entries(L.cones).filter(([, t]) => t > this.now).map(([i, t]) => [+i, Math.ceil((t - this.now) / 1000)]),
      last: L.last, seq: L.seq, done: !!L.doneAt, hit: L.hit || null, lanesDone: doneCount(L.lanes), lanesAll: L.lanes.filter(x => x.length).length, rank: L.rank, undoLeft: L.undoLeft, canUndo: L.undo.length > 0 && L.undoLeft > 0,
    };
  }
  viewFor(id) {
    const p = this.players.get(id);
    const act = this.active();
    const v = {
      phase: this.phase, name: p.name, color: p.color, car: p.car, team: p.team, mode: this.phase === 'lobby' ? this.effMode : this.modeNow,
      modePick: this.mode, round: this.round, total: ROUNDS.length, label: ROUNDS[this.round].label,
      players: act.length, host: act[0] && act[0].id === id, sel: p.sel, time: Math.ceil(this.timeLeft() / 1000),
      teamCounts: [0, 1].map(i => act.filter(q => q.team === i).length),
    };
    const L = p.lot && this.lots.get(p.lot);
    if (L && this.phase !== 'lobby') {
      v.lot = this.lotView(L);
      v.mates = [...this.players.values()].filter(q => q.lot === L.key && q.id !== id && q.sel >= 0).map(q => [q.sel, q.color]);
    } else if (this.phase !== 'lobby' && this.phase !== 'end') v.waiting = true;
    if (this.phase === 'result') { const i = this.result.findIndex(r => r.key === p.lot); v.res = i >= 0 ? { place: i + 1, pts: this.result[i].pts, of: this.result.length } : null; }
    if (this.phase === 'end') { const st = this.standings(); const i = st.findIndex(s => s.key === (this.modeNow === 'team' ? 'T' + p.team : id)); v.place = i + 1; v.of = st.length; v.won = i === 0; }
    if (this.phase !== 'lobby') { const st = this.standings(); const me = st.find(s => s.key === p.lot); v.score = me ? me.pts : 0; }
    return v;
  }
}
export { CAP };
