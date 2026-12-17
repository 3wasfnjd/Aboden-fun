// منطق «وش هذا؟»: صورة مايكرو + ٤ خيارات، أول واحد يختار الصح يكسب
export const CFG = { ROUNDS: 10, INTRO: 2.6, ASK: 20, REVEAL: 6.5, BASE: 500, SPEED: 500, MAXP: 10 };
export const INK = ['#d9434f', '#2f86e8', '#e0a21c', '#2fae64', '#8a55d6', '#e8742a', '#d6489a', '#1fa7b0', '#6b7a2a', '#8a5a3a'];

export function shuffle(a, rng = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// يختار صور ما شافوها قبل؛ إذا خلصت يبدأ دورة جديدة (بدون تكرار داخل المباراة)
export function pickDeck(items, seen, n, rng = Math.random) {
  const seenSet = new Set(seen);
  const fresh = shuffle(items.filter(it => !seenSet.has(it.id)), rng);
  if (fresh.length >= n) return { deck: fresh.slice(0, n), reset: false };
  const old = shuffle(items.filter(it => seenSet.has(it.id)), rng);
  return { deck: fresh.concat(old).slice(0, n), reset: true };
}

export function makeOptions(item, items, rng = Math.random) {
  const ok = o => o.id !== item.id && o.ar !== item.ar && !(item.grp && o.grp === item.grp);
  const same = shuffle(items.filter(o => o.cat === item.cat && ok(o)), rng);
  const other = shuffle(items.filter(o => o.cat !== item.cat && ok(o)), rng);
  const names = [];
  for (const o of same.concat(other)) { if (names.length >= 3) break; if (!names.includes(o.ar)) names.push(o.ar); }
  const opts = shuffle([item.ar, ...names], rng);
  return { opts, correct: opts.indexOf(item.ar) };
}

export class Guess {
  constructor(items, { rng = Math.random, seen = [] } = {}) {
    this.items = items; this.rng = rng; this.seen = seen.slice();
    this.players = []; this.fx = [];
    this.phase = 'lobby'; this.round = 0; this.deck = []; this.q = null; this.phaseT = 0;
  }
  emit(f) { this.fx.push(f); }
  takeFx() { const f = this.fx; this.fx = []; return f; }
  player(id) { return this.players.find(p => p.id === id); }
  active() { return this.players.filter(p => p.connected); }

  addPlayer(id, name) {
    const ex = this.player(id);
    if (ex) { ex.connected = true; if (name) ex.name = name; this.emit({ k: 'join', pid: id, back: true }); return true; }
    if (this.players.length >= CFG.MAXP) return false;
    const used = new Set(this.players.map(p => p.ink));
    const ink = INK.find(c => !used.has(c)) || INK[0];
    this.players.push({ id, name: (name || 'محقق').slice(0, 12), ink, score: 0, solved: 0, connected: true, late: this.phase !== 'lobby' });
    this.emit({ k: 'join', pid: id });
    return true;
  }
  setDisconnected(id) {
    const p = this.player(id); if (!p) return;
    p.connected = false;
    if (this.phase === 'lobby') this.players = this.players.filter(x => x !== p);
    else if (this.phase === 'ask') this.checkAllLocked();
  }

  start() {
    if (this.phase !== 'lobby' && this.phase !== 'final') return false;
    if (!this.active().length) return false;
    const { deck, reset } = pickDeck(this.items, this.seen, CFG.ROUNDS, this.rng);
    if (reset) this.seen = [];
    this.deck = deck;
    this.players = this.players.filter(p => p.connected);
    this.players.forEach(p => { p.score = 0; p.solved = 0; p.late = false; });
    this.round = 0;
    this.nextQ();
    return true;
  }
  nextQ() {
    if (this.round >= this.deck.length) { this.phase = 'final'; this.emit({ k: 'final' }); return; }
    // اللي دخل أثناء المباراة يلعب من القضية الجاية
    this.players.forEach(p => { if (p.late && p.connected) p.late = false; });
    const item = this.deck[this.round++];
    this.seen.push(item.id);
    const { opts, correct } = makeOptions(item, this.items, this.rng);
    this.q = { item, opts, correct, locked: new Set(), picks: {}, winner: null, winT: 0, pts: 0, t: 0 };
    this.phase = 'intro'; this.phaseT = CFG.INTRO;
    this.emit({ k: 'intro', round: this.round });
  }
  answer(pid, idx) {
    const p = this.player(pid), q = this.q;
    if (!p || !q || this.phase !== 'ask' || p.late) return null;
    if (q.locked.has(pid) || !(idx >= 0 && idx < 4)) return null;
    q.picks[pid] = idx;
    if (idx === q.correct) {
      const left = Math.max(0, CFG.ASK - q.t);
      const pts = CFG.BASE + Math.round(CFG.SPEED * left / CFG.ASK / 10) * 10;
      p.score += pts; p.solved++;
      q.winner = pid; q.winT = q.t; q.pts = pts;
      this.emit({ k: 'right', pid, pts, idx });
      this.toReveal();
      return true;
    }
    q.locked.add(pid);
    this.emit({ k: 'wrong', pid, idx });
    this.checkAllLocked();
    return false;
  }
  checkAllLocked() {
    if (this.phase !== 'ask') return;
    const act = this.active().filter(p => !p.late);
    if (act.length && act.every(p => this.q.locked.has(p.id))) this.toReveal();
  }
  toReveal() { this.phase = 'reveal'; this.phaseT = CFG.REVEAL; this.emit({ k: 'reveal', pid: this.q.winner }); }
  home() { this.phase = 'lobby'; this.q = null; this.players = this.players.filter(p => p.connected); this.players.forEach(p => { p.score = 0; p.solved = 0; p.late = false; }); this.emit({ k: 'lobby' }); }

  tick(dt) {
    if (this.phase === 'intro') { this.phaseT -= dt; if (this.phaseT <= 0) { this.phase = 'ask'; this.phaseT = CFG.ASK; this.q.t = 0; this.emit({ k: 'ask' }); } }
    else if (this.phase === 'ask') {
      const before = Math.ceil(this.phaseT);
      this.phaseT -= dt; this.q.t += dt;
      const now = Math.ceil(this.phaseT);
      if (now !== before && now <= 5 && now >= 1) this.emit({ k: 'tick', n: now });
      if (this.phaseT <= 0) { this.emit({ k: 'timeout' }); this.toReveal(); }
    } else if (this.phase === 'reveal') { this.phaseT -= dt; if (this.phaseT <= 0) this.nextQ(); }
  }
  standings() { return this.players.slice().sort((a, b) => b.score - a.score || b.solved - a.solved); }

  viewFor(pid) {
    const p = this.player(pid), q = this.q;
    const v = { phase: this.phase, round: this.round, rounds: this.deck.length || CFG.ROUNDS, n: this.active().length };
    if (p) v.me = { name: p.name, ink: p.ink, score: p.score, late: p.late };
    if (q && (this.phase === 'ask' || this.phase === 'reveal')) {
      v.opts = q.opts; v.locked = q.locked.has(pid); v.pick = q.picks[pid] ?? null;
      if (this.phase === 'ask') v.left = +(this.phaseT / CFG.ASK).toFixed(2);
      if (this.phase === 'reveal') { v.correct = q.correct; v.won = q.winner === pid; v.pts = q.winner === pid ? q.pts : 0; v.wname = q.winner ? (this.player(q.winner) || {}).name : null; v.answer = q.item.ar; }
    }
    if (this.phase === 'final') { const st = this.standings(); v.rank = st.findIndex(x => x.id === pid) + 1; v.champ = st[0] ? st[0].name : ''; }
    return v;
  }
}
