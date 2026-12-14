// منطق «زحمة الألعاب» على التلفزيون: سباق (١–٤ لاعبين) أو فرق (فريقين حتى ٨ لاعبين)
import { makeLot, step, settle, send, hammer, trackCount, capOf } from './loop.js?v=3';

export const ROUNDS = [
  { label: 'تحمية' },
  { label: 'الزحمة تكبر' },
  { label: 'الزحمة الكبرى' },
];
export const T = { count: 3200, round: 180000, grace: 25000, result: 7000, cone: 6, fog: 8000 };
export const PCOL = ['#ff4d4d', '#3d8bff', '#2fc451', '#ffb81a', '#a259ff', '#ff8a1f', '#ff5fb2', '#19c4d8'];
export const PCAR = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'pink', 'cyan'];
export const TEAMS = [{ name: 'الفريق الأحمر', col: '#ff4d4d' }, { name: 'الفريق الأزرق', col: '#3d8bff' }];
const POINTS = [5, 3, 2, 1];
const MAX = 8, MAX_SOLO = 4, DT = 1 / 60;

// نسخة مختصرة من الموقف ترسل للجوال
export function snap(lot) {
  const st = { loop: 0, lane: 1, enter: 2, exit: 3, feed: 4, q: 5 };
  return {
    n: lot.n, cap: lot.cap, extra: lot.extra, t: +lot.t.toFixed(3), lanes: lot.lanes, feed: lot.feed,
    cars: Object.values(lot.cars).map(c => [c.id, c.c, st[c.st], +(c.st === 'loop' ? c.u : c.p || 0).toFixed(3), c.st === 'feed' ? c.col : c.lane ?? -1]),
    blocked: lot.blocked, stuck: lot.stuck, won: lot.won,
  };
}
export function unsnap(s) {
  const names = ['loop', 'lane', 'enter', 'exit', 'feed', 'q'];
  const cars = {};
  for (const [id, c, k, v, x] of s.cars) {
    const st = names[k];
    cars[id] = { id, c, st, u: st === 'loop' ? v : 0, p: st === 'loop' ? 0 : v, lane: st === 'feed' ? undefined : x, col: st === 'feed' ? x : undefined };
  }
  return { n: s.n, cap: s.cap, extra: s.extra, t: s.t, lanes: s.lanes, feed: s.feed, cars, blocked: s.blocked || {}, stuck: s.stuck, won: s.won, clearing: {}, events: [] };
}

export class Parking {
  constructor(levels) {
    this.levels = levels; this.players = new Map(); this.events = []; this.now = 0; this.acc = 0;
    this.home();
  }
  home() {
    this.phase = 'lobby'; this.mode = 'auto'; this.round = 0; this.lots = new Map(); this.scores = new Map();
    this.t0 = 0; this.firstDone = 0; this.order = []; this.endAt = 0;
    for (const p of this.players.values()) p.lot = null;
    this.events.push({ type: 'home' });
  }
  get effMode() {
    const n = this.active().length;
    if (this.mode === 'team') return 'team';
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
    p = { id, name: String(name || 'لاعب').slice(0, 12), color, car: PCAR[PCOL.indexOf(color)], team: t[0] <= t[1] ? 0 : 1, lot: null, away: false };
    this.players.set(id, p);
    if (this.phase !== 'lobby' && this.phase !== 'end' && this.modeNow === 'team' && this.lots.has('T' + p.team)) p.lot = 'T' + p.team;
    this.events.push({ type: 'join', id });
    return true;
  }
  setAway(id) { const p = this.players.get(id); if (p) p.away = true; }
  setMode(m) { if (this.phase === 'lobby' || this.phase === 'end') this.mode = m; }
  switchTeam(id) { const p = this.players.get(id); if (p && (this.phase === 'lobby' || this.phase === 'end')) p.team = 1 - p.team; }
  active() { return [...this.players.values()].filter(p => !p.away); }

  start() {
    const act = this.active();
    if (!act.length || !(this.phase === 'lobby' || this.phase === 'end')) return;
    this.modeNow = this.effMode;
    this.scores = new Map(); this.round = 0;
    if (this.modeNow === 'team') {
      const t = [0, 1].map(i => act.filter(p => p.team === i));
      if (act.length > 1 && (!t[0].length || !t[1].length)) act.forEach((p, i) => p.team = i % 2);
    }
    this.nextRound();
  }
  nextRound() {
    const pool = this.levels.rounds[this.round];
    const s = pool[Math.floor(Math.random() * pool.length)];
    const spec = { lanes: s.l, feed: s.f, cap: s.cap };
    this.lots = new Map(); this.order = []; this.firstDone = 0; this.endAt = 0;
    const act = this.active();
    const mk = (key, name, col) => this.lots.set(key, { key, name, col, spec, lot: makeLot(spec), doneAt: 0, rank: 0, ham: 2, plus: 1, hit: null, fog: 0, evq: [], evn: 0 });
    if (this.modeNow === 'team') {
      for (const i of [0, 1].filter(i => act.some(p => p.team === i))) mk('T' + i, TEAMS[i].name, TEAMS[i].col);
      for (const p of this.players.values()) p.lot = this.lots.has('T' + p.team) ? 'T' + p.team : null;
    } else {
      for (const p of act) mk(p.id, p.name, p.color);
      for (const p of this.players.values()) p.lot = this.lots.has(p.id) ? p.id : null;
    }
    for (const k of this.lots.keys()) if (!this.scores.has(k)) this.scores.set(k, 0);
    this.phase = 'count'; this.t0 = this.now;
    this.events.push({ type: 'count', round: this.round });
  }
  lotOf(id) { const p = this.players.get(id); return p && p.lot && this.phase === 'play' ? this.lots.get(p.lot) : null; }

  send(id, col) {
    const L = this.lotOf(id); if (!L || L.doneAt) return;
    const lot = L.lot;
    if (!lot.feed[col] || !lot.feed[col].length) col = 1 - col;
    if (!lot.feed[col] || !lot.feed[col].length) { this.bad(L, id, 'empty'); return; }
    if (trackCount(lot) >= capOf(lot)) { this.bad(L, id, 'full'); return; }
    send(lot, col);
  }
  hammer(id, lane) {
    const L = this.lotOf(id); if (!L || L.doneAt || L.ham <= 0) return;
    if (hammer(L.lot, lane)) { L.ham--; this.events.push({ type: 'hammer', key: L.key }); }
    else this.bad(L, id, 'hammer');
  }
  plus(id) {
    const L = this.lotOf(id); if (!L || L.doneAt || L.plus <= 0) return;
    L.plus--; L.lot.extra++; L.lot.stuck = false;
  }
  reset(id) {
    const L = this.lotOf(id); if (!L || L.doneAt) return;
    L.lot = makeLot(L.spec); L.ham = Math.max(L.ham, 1); L.evq = [];
    this.events.push({ type: 'reset', key: L.key });
  }
  bad(L, id, why) { this.events.push({ type: 'bad', key: L.key, id, why }); }

  // كل ٤ تختفي ترسل «زحمة» لأقرب منافس
  attack(L) {
    const others = [...this.lots.values()].filter(o => o !== L && !o.doneAt);
    if (!others.length) return;
    others.sort((a, b) => b.lot.cleared - a.lot.cleared);
    const T2 = others[0];
    const kind = (L.lot.cleared % 2) ? 'cone' : 'fog';
    let lanes = [];
    if (kind === 'cone') {
      const open = T2.lot.lanes.map((l, i) => i).filter(i => T2.lot.lanes[i].length);
      if (!open.length) return;
      const lane = open[Math.floor(Math.random() * open.length)];
      T2.lot.blocked[lane] = T2.lot.t + T.cone; lanes = [lane];
    } else T2.fog = this.now + T.fog;
    T2.hit = { n: (T2.hit ? T2.hit.n : 0) + 1, kind, from: L.name };
    this.events.push({ type: 'attack', from: L.key, to: T2.key, kind, lanes });
  }
  finish(L) {
    L.doneAt = this.now; this.order.push(L.key); L.rank = this.order.length;
    if (!this.firstDone) this.firstDone = this.now;
    this.events.push({ type: 'finish', key: L.key, rank: L.rank });
  }
  endRound(reason) {
    const lots = [...this.lots.values()];
    const prog = L => L.lot.cleared * 10 - trackCount(L.lot);
    const rest = lots.filter(l => !l.doneAt).sort((a, b) => prog(b) - prog(a));
    const order = [...this.order.map(k => this.lots.get(k)), ...rest];
    const total = L => L.spec.lanes.length + Math.ceil((L.spec.feed[0].length + L.spec.feed[1].length) / 4);
    this.result = order.map((L, i) => {
      const pts = lots.length > 1 ? (POINTS[i] || 0) : (L.doneAt ? 5 : 0);
      this.scores.set(L.key, (this.scores.get(L.key) || 0) + pts);
      return { key: L.key, name: L.name, col: L.col, pts, done: !!L.doneAt, time: L.doneAt ? L.doneAt - this.t0 : 0, lanes: L.lot.cleared, total: total(L) };
    });
    this.phase = 'result'; this.t1 = this.now;
    this.events.push({ type: 'result', res: this.result, reason, last: this.round >= ROUNDS.length - 1 });
  }
  standings() {
    return [...this.scores.entries()].map(([key, pts]) => {
      const L = this.lots.get(key), p = this.players.get(key);
      const team = key[0] === 'T' && key.length === 2 ? TEAMS[+key[1]] : null;
      return { key, pts, name: L ? L.name : team ? team.name : p ? p.name : '؟', col: L ? L.col : team ? team.col : p ? p.color : '#888' };
    }).sort((a, b) => b.pts - a.pts);
  }

  tick(now) {
    const prev = this.now || now; this.now = now;
    if (this.phase === 'count' && now - this.t0 > T.count) { this.phase = 'play'; this.t0 = now; this.events.push({ type: 'go' }); }
    else if (this.phase === 'play') {
      this.acc = Math.min(0.25, this.acc + (now - prev) / 1000);
      while (this.acc >= DT) {
        this.acc -= DT;
        for (const L of this.lots.values()) {
          if (L.doneAt) continue;
          step(L.lot, DT); settle(L.lot);
          for (const e of L.lot.events.splice(0)) {
            L.evq.push({ ...e, n: ++L.evn }); if (L.evq.length > 10) L.evq.shift();
            this.events.push({ type: 'lot', key: L.key, e });
            if (e.k === 'cleared' && !L.lot.won) this.attack(L);
            if (e.k === 'win') this.finish(L);
          }
        }
      }
      const lots = [...this.lots.values()];
      const left = lots.filter(l => !l.doneAt).length;
      if ((!left || (lots.length > 1 && left <= 1)) && !this.endAt) this.endAt = now + 1500;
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

  viewFor(id) {
    const p = this.players.get(id);
    const act = this.active();
    const v = {
      phase: this.phase, name: p.name, color: p.color, car: p.car, team: p.team, mode: this.phase === 'lobby' ? this.effMode : this.modeNow,
      round: this.round, total: ROUNDS.length, label: ROUNDS[this.round].label,
      players: act.length, host: act[0] && act[0].id === id, time: Math.ceil(this.timeLeft() / 1000),
    };
    const L = p.lot && this.lots.get(p.lot);
    if (L && this.phase !== 'lobby') {
      v.lot = { key: L.key, s: snap(L.lot), ham: L.ham, plus: L.plus, done: !!L.doneAt, rank: L.rank, hit: L.hit, fog: L.fog > this.now, ev: L.evq, cleared: L.lot.cleared };
    } else if (this.phase !== 'lobby' && this.phase !== 'end') v.waiting = true;
    if (this.phase === 'result') { const i = this.result.findIndex(r => r.key === p.lot); v.res = i >= 0 ? { place: i + 1, pts: this.result[i].pts, of: this.result.length } : null; }
    if (this.phase === 'end') { const st = this.standings(); const i = st.findIndex(s => s.key === (this.modeNow === 'team' ? 'T' + p.team : id)); v.place = i + 1; v.of = st.length; v.won = i === 0; }
    if (this.phase !== 'lobby') { const st = this.standings(); const me = st.find(s => s.key === p.lot); v.score = me ? me.pts : 0; }
    return v;
  }
}
