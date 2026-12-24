// منطق المباراة: الجلسات، التوزيع، الأدوار، الآلي — بدون رسم
import * as R from './rules.js';

export const COLORS = ['#e23b3b', '#2f7bf0', '#f2b624', '#21b26b', '#9b5cf0', '#ff7a2f', '#16c6d6', '#f0f0f0'];
export const TABLES = ['walnut', 'felt', 'marble', 'oak'];
export const BACKS = ['crimson', 'royal', 'emerald', 'onyx'];
export const STYLES = ['glass', 'pearl', 'metal', 'stone'];
const BOT_NAMES = ['أبو فهد', 'سلطانة', 'أبو نوره', 'مشاري'];
const keyOf = m => [m.k, m.id, m.n, m.id2, m.n2].join(',');

export class Jakaro {
  constructor(opts = {}) {
    this.rng = opts.rng || Math.random;
    this.speed = opts.speed || 1;
    this.seats = [null, null, null, null];
    this.cfg = { mode: 'normal', table: 'walnut', back: 'crimson', style: 'glass' };
    this.phase = 'lobby';
    this.events = [];
    this.M = R.newMarbles();
    this.hands = [[], [], [], []];
    this.deck = []; this.fire = [];
    this.wait = 0; this.now = 0;
  }
  ev(type, data = {}) { this.events.push({ type, ...data }); }
  humans() { return this.seats.filter(s => s && !s.bot).length; }
  seatOf(pid) { return this.seats.findIndex(s => s && s.pid === pid); }
  freeColor(skip) {
    const used = this.seats.map((s, i) => (s && i !== skip ? s.color : -1));
    return COLORS.findIndex((c, i) => !used.includes(i));
  }

  addPlayer(pid, name) {
    name = String(name || 'لاعب').slice(0, 14);
    const cur = this.seatOf(pid);
    if (cur >= 0) { const s = this.seats[cur]; s.name = name; s.away = false; this.ev('back', { seat: cur }); return cur; }
    let i = this.seats.findIndex(s => !s);
    if (i < 0) i = this.seats.findIndex(s => s && s.bot);
    if (i < 0) return -1;
    const old = this.seats[i];
    this.seats[i] = { pid, name, bot: false, away: false, color: old ? old.color : this.freeColor(i) };
    this.ev('join', { seat: i, name, late: !!(old && old.bot) });
    return i;
  }
  setAway(pid) {
    const i = this.seatOf(pid);
    if (i < 0) return;
    if (this.phase === 'lobby') { this.seats[i] = null; this.ev('leave', { seat: i }); }
    else { this.seats[i].away = true; this.ev('away', { seat: i }); }
  }
  sit(pid, seat) {
    if (this.phase !== 'lobby' || seat < 0 || seat > 3) return;
    const i = this.seatOf(pid);
    if (i >= 0 && i !== seat) { [this.seats[i], this.seats[seat]] = [this.seats[seat], this.seats[i]]; this.ev('seats'); }
  }
  setColor(pid, c) {
    const i = this.seatOf(pid);
    if (i < 0 || c < 0 || c >= COLORS.length || this.seats.some((s, j) => s && j !== i && s.color === c)) return;
    this.seats[i].color = c; this.ev('look');
  }
  setCfg(k, v) {
    const ok = { mode: ['normal', 'complex'], table: TABLES, back: BACKS, style: STYLES }[k];
    if (!ok || !ok.includes(v)) return;
    if (k === 'mode' && this.phase !== 'lobby' && this.phase !== 'matchEnd') return;
    this.cfg[k] = v; this.ev('look');
  }

  startMatch() {
    if (this.phase !== 'lobby' && this.phase !== 'matchEnd') return false;
    if (!this.humans()) return false;
    let b = 0;
    for (let i = 0; i < 4; i++) {
      if (!this.seats[i] || this.seats[i].bot) {
        this.seats[i] = { pid: null, name: BOT_NAMES[b++], bot: true, away: false, color: this.seats[i] ? this.seats[i].color : this.freeColor(i) };
      }
    }
    this.M = R.newMarbles();
    this.deck = R.newDeck(this.rng); this.fire = [];
    this.hands = [[], [], [], []];
    this.dealer = Math.floor(this.rng() * 4);
    this.burnNext = false; this.last = null; this.winner = -1;
    this.phase = 'play';
    this.ev('matchStart');
    this.deal();
    return true;
  }
  home() {
    this.phase = 'lobby';
    this.seats = this.seats.map(s => (s && !s.bot && !s.away ? s : null));
    this.M = R.newMarbles(); this.hands = [[], [], [], []]; this.fire = []; this.last = null;
    this.ev('home');
  }

  deal() {
    if (this.deck.length < 16) { this.deck = shuffle(this.fire, this.rng).concat(this.deck); this.fire = []; this.ev('reshuffle'); }
    this.dealer = (this.dealer + 1) % 4;
    for (let k = 0; k < 4; k++) for (let i = 1; i <= 4; i++) this.hands[(this.dealer + i) % 4].push(this.deck.pop());
    this.turn = (this.dealer + 1) % 4;
    this.ev('deal', { dealer: this.dealer });
    this.wait = this.now + 1800 / this.speed;
  }

  legal(seat) {
    const out = [];
    for (const c of this.hands[seat]) out.push({ card: c, moves: R.movesFor(this.M, seat, c, this.cfg.mode) });
    return out;
  }

  // اللاعب يلعب ورقة بحركة (رقمها في قائمة الحركات) أو يرميها إذا ما عنده لعب
  play(seat, card, idx, key) {
    if (this.phase !== 'play' || seat !== this.turn || this.now < this.wait) return false;
    const h = this.hands[seat], ci = h.indexOf(card);
    if (ci < 0) return false;
    const moves = R.movesFor(this.M, seat, card, this.cfg.mode);
    if (idx === -1) {
      if (R.anyMove(this.M, seat, h, this.cfg.mode)) return false;
      h.splice(ci, 1); this.fire.push(card);
      this.last = { seat, card, k: 'discard' };
      this.ev('discard', { seat, card });
      this.wait = this.now + 900 / this.speed;
      return this.next(), true;
    }
    const mv = moves[idx];
    if (!mv || (key && key !== keyOf(mv))) return false;
    h.splice(ci, 1); this.fire.push(card);
    let res = { k: mv.k, steps: [], kills: [] };
    if (mv.k === 'burn') this.burnNext = true;
    else res = R.apply(this.M, seat, mv);
    this.last = { seat, card, k: mv.k, kill: res.kills.length };
    this.ev('play', { seat, card, mv, res });
    const cells = res.steps.reduce((a, s) => a + s.path.length, 0);
    this.wait = this.now + (1100 + 170 * cells + (res.kills.length ? 700 : 0)) / this.speed;
    for (let t = 0; t < 2; t++) if (R.teamDone(this.M, t)) { this.phase = 'matchEnd'; this.winner = t; this.ev('win', { team: t }); return true; }
    this.next();
    return true;
  }

  next() {
    this.turn = (this.turn + 1) % 4;
    if (this.hands.every(h => !h.length)) { this.deal(); }
    if (this.burnNext) {
      this.burnNext = false;
      const h = this.hands[this.turn];
      if (h.length) {
        const c = h.splice(Math.floor(this.rng() * h.length), 1)[0]; this.fire.push(c);
        this.ev('burned', { seat: this.turn, card: c });
        this.wait = Math.max(this.wait, this.now + 1400 / this.speed);
        this.next();
      }
    }
  }

  tick(now) {
    this.now = now;
    if (this.phase !== 'play' || now < this.wait) return;
    const s = this.seats[this.turn];
    if (!s) return;
    if (s.bot || s.away) {
      if (!this.thinkAt) { this.thinkAt = now + (650 + this.rng() * 600) / this.speed; return; }
      if (now < this.thinkAt) return;
      this.thinkAt = 0;
      const { card, idx } = botPick(this, this.turn);
      this.play(this.turn, card, idx);
    }
  }

  viewFor(pid) {
    const seat = this.seatOf(pid);
    const v = {
      phase: this.phase, seat, cfg: this.cfg, M: this.M, turn: this.turn,
      seats: this.seats.map(s => (s ? { name: s.name, bot: !!s.bot, away: !!s.away, color: s.color } : null)),
      counts: this.hands.map(h => h.length), last: this.last, winner: this.winner,
    };
    if (seat < 0) return v;
    v.hand = this.hands[seat];
    v.movers = R.movers(this.M, seat);
    if (this.phase === 'play' && this.turn === seat && this.now >= this.wait) {
      v.myTurn = true;
      v.legal = this.legal(seat).map(x => ({ card: x.card, moves: x.moves.map(m => ({ k: m.k, id: m.id, n: m.n, id2: m.id2, n2: m.n2, kill: !!m.kill, key: keyOf(m) })) }));
      v.mustDiscard = v.legal.every(x => !x.moves.length);
    }
    return v;
  }
}

function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------------- الآلي ----------------
function evalState(M, seat) {
  const my = R.team(seat);
  let v = 0;
  for (let id = 0; id < 16; id++) {
    const o = R.owner(id), p = M[id], sign = R.team(o) === my ? 1 : -0.9;
    let x = R.progress(M, id);
    if (p !== R.HOME) x += 14;
    if (p >= R.SAFE) x += 25 + R.safeIdx(p) * 9; // ادخل لآخر الأمان وفضّي المدخل
    if (R.guarded(M, id)) x -= 9; // القعدة على البيس تسد الطريق على الكل
    if (p >= 0 && p < R.TRACK && !R.guarded(M, id)) {
      // خطر: خصم وراك بمسافة يقدر يوصلها
      for (let e = 0; e < 16; e++) {
        if (R.team(R.owner(e)) === R.team(o) || M[e] < 0 || M[e] >= R.TRACK) continue;
        const d = (p - M[e] + R.TRACK) % R.TRACK;
        if (d >= 1 && d <= 13 && d !== 4) { x -= 5 + x * 0.06; break; }
      }
    }
    v += sign * x;
  }
  return v;
}
const KEEP = { A: 7, K: 7, '7': 4, J: 3, '4': 3, T: 2, '5': 2 };

export function botPick(g, seat) {
  const h = g.hands[seat];
  let best = null;
  for (const c of h) {
    R.movesFor(g.M, seat, c, g.cfg.mode).forEach((mv, idx) => {
      let sc;
      if (mv.k === 'burn') sc = evalState(g.M, seat) + 9;
      else { const M = g.M.slice(); R.apply(M, seat, mv); sc = evalState(M, seat); }
      sc -= (KEEP[c[0]] || 0) * 0.4;
      sc += g.rng() * 0.5;
      if (!best || sc > best.sc) best = { card: c, idx, sc };
    });
  }
  if (best) return best;
  const order = c => KEEP[c[0]] || 0;
  return { card: h.slice().sort((a, b) => order(a) - order(b))[0], idx: -1 };
}
