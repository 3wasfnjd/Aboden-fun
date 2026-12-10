// تحدّى عيونك — منطق الجلسة (التلفزيون هو الحكم)
export const COLORS = ['#e8322b', '#1f6fe5', '#f2b705', '#12a150', '#8e3fd6', '#ff7a1a', '#0fb5c4', '#e8509a'];
export const TYPE_AR = {
  reverse: 'القرص العكسي', faster: 'القرص الأسرع', shade: 'الكرة المختلفة',
  blink: 'العين الغامزة', cups: 'وين الأرنب؟', count: 'عد العملات',
};
export const TYPE_HINT = {
  reverse: 'قرص واحد يدور بعكس الباقي', faster: 'كلها نفس الاتجاه… قرص أسرع', shade: 'وحدة من الكرات لونها مختلف شوي',
  blink: 'وحدة من العيون بتغمز لحظة', cups: 'تابع الأرنب تحت القبعة', count: 'كم عملة طاحت؟',
};

// خطة الجولات العادية (الصعوبة تزيد)
const PLAN = [
  { type: 'reverse', n: 3, lvl: 0 }, { type: 'faster', n: 3, lvl: 0 }, { type: 'shade', n: 4, lvl: 0 },
  { type: 'blink', n: 4, lvl: 0 }, { type: 'cups', k: 3, lvl: 0 }, { type: 'reverse', n: 4, lvl: 1 },
  { type: 'count', lvl: 0 }, { type: 'shade', n: 5, lvl: 1 }, { type: 'faster', n: 5, lvl: 1 },
  { type: 'cups', k: 4, lvl: 1 },
];
const FINAL_TYPES = ['reverse', 'shade', 'faster', 'blink', 'cups', 'count'];

export const T = { intro: 2600, limit: 13000, finalLimit: 10000, reveal: 4200, board: 4200, freeze: 2000 };

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// يبني تحدي كامل من نوع ومستوى
export function buildChallenge(spec, rng) {
  const c = { type: spec.type, lvl: spec.lvl, seed: Math.floor(rng() * 1e9) };
  const L = spec.lvl;
  if (spec.type === 'cups') {
    c.k = spec.k || 3;
    c.ball = Math.floor(rng() * c.k);
    c.swaps = [];
    const count = 5 + L * 4 + Math.floor(rng() * 2);
    for (let i = 0; i < count; i++) {
      const a = Math.floor(rng() * c.k); let b = Math.floor(rng() * (c.k - 1)); if (b >= a) b++;
      c.swaps.push([a, b]);
    }
    c.swapMs = Math.max(260, 520 - L * 110);
    // مكان الكرة بعد الخلط
    let pos = c.ball;
    for (const [a, b] of c.swaps) { if (pos === a) pos = b; else if (pos === b) pos = a; }
    c.answer = pos;
    c.cells = c.k;
    c.watchMs = 1600 + c.swaps.length * c.swapMs + 300; // يشوف الكرة ثم الخلط
    return c;
  }
  if (spec.type === 'count') {
    c.dots = 7 + Math.floor(rng() * 6) + L * 4;
    c.answer = c.dots;
    const opts = new Set([c.dots]);
    while (opts.size < 6) opts.add(c.dots + Math.floor(rng() * 9) - 4);
    c.options = [...opts].filter(x => x > 0).sort((a, b) => a - b);
    c.showMs = Math.max(900, 1500 - L * 250);
    c.watchMs = 900 + c.showMs;
    c.cells = c.options.length;
    return c;
  }
  c.n = spec.n || 3;
  c.cells = c.n * c.n;
  c.answer = Math.floor(rng() * c.cells);
  if (spec.type === 'faster') c.ratio = L >= 2 ? 1.28 : L === 1 ? 1.4 : 1.65;
  if (spec.type === 'shade') { c.hue = Math.floor(rng() * 360); c.delta = L >= 2 ? 5 : L === 1 ? 8 : 13; }
  if (spec.type === 'blink') { c.blinkAt = 1200 + Math.floor(rng() * 2600); c.blinkMs = L >= 2 ? 90 : L === 1 ? 130 : 180; c.watchMs = 0; }
  c.watchMs = c.watchMs || 0;
  return c;
}

export class Eyes {
  constructor(opt = {}) {
    this.rng = opt.rng || Math.random;
    this.speed = opt.speed || 1;
    this.players = new Map();
    this.order = [];
    this.phase = 'lobby';
    this.events = [];
    this.round = 0; this.total = PLAN.length;
    this.final = false; this.finalRound = 0;
    this.ch = null; this.t0 = 0; this.now = 0; this.wait = 0; this.after = null;
    this.answers = [];
    this.winner = null;
  }
  ev(type, d = {}) { this.events.push({ type, ...d }); }
  later(ms, fn) { this.wait = this.now + ms / this.speed; this.after = fn; }

  addPlayer(id, name) {
    name = String(name || 'لاعب').slice(0, 12);
    let p = this.players.get(id);
    if (p) { p.name = name; p.away = false; return p; }
    if (this.players.size >= 8) return null;
    const used = new Set([...this.players.values()].map(x => x.color));
    p = {
      id, name, color: COLORS.find(c => !used.has(c)) || COLORS[0], score: 0, streak: 0, best: 0,
      away: false, out: this.final, late: this.phase !== 'lobby', tries: 0, frozenUntil: 0, done: false, gotIt: false, lastGain: 0, finds: 0,
    };
    this.players.set(id, p); this.order.push(id);
    this.ev('join', { id, name, late: p.late });
    return p;
  }
  setAway(id) {
    const p = this.players.get(id); if (!p) return;
    if (this.phase === 'lobby') { this.players.delete(id); this.order = this.order.filter(x => x !== id); }
    else p.away = true;
  }
  active() { return [...this.players.values()].filter(p => !p.away && !p.out && !p.late); }

  start() {
    if (this.phase !== 'lobby' && this.phase !== 'end') return false;
    if (!this.players.size) return false;
    for (const p of this.players.values()) Object.assign(p, { score: 0, streak: 0, best: 0, out: false, late: false, finds: 0 });
    this.round = 0; this.final = false; this.finalRound = 0; this.winner = null;
    this.ev('start');
    this.nextRound();
    return true;
  }

  home() { this.phase = 'lobby'; this.after = null; this.ch = null; for (const [id, p] of [...this.players]) if (p.away) this.players.delete(id); this.order = this.order.filter(id => this.players.has(id)); this.ev('home'); }

  nextRound() {
    // المتأخرين يدخلون من الجولة الجاية (إلا في عين الصقر)
    for (const p of this.players.values()) if (p.late && !this.final) p.late = false;
    let spec;
    if (!this.final) {
      if (this.round >= PLAN.length) return this.startFinal();
      spec = PLAN[this.round];
      this.round++;
    } else {
      const alive = this.active();
      if (alive.length <= 1 || this.finalRound >= 8) return this.finish();
      const type = FINAL_TYPES[this.finalRound % FINAL_TYPES.length];
      spec = { type, n: type === 'faster' || type === 'reverse' ? 5 : 5, k: 4, lvl: 2 };
      this.finalRound++;
    }
    this.ch = buildChallenge(spec, this.rng);
    this.answers = [];
    for (const p of this.players.values()) Object.assign(p, { tries: 0, frozenUntil: 0, done: false, gotIt: false, lastGain: 0 });
    this.phase = 'intro';
    this.ev('intro', { ctype: this.ch.type, round: this.round, final: this.final, finalRound: this.finalRound });
    this.later(T.intro, () => this.beginShow());
  }

  startFinal() {
    const alive = this.active();
    if (alive.length < 2) return this.finish();
    this.final = true; this.finalRound = 0;
    this.phase = 'finalIntro';
    this.ev('finalIntro');
    this.later(3600, () => this.nextRound());
  }

  beginShow() {
    this.phase = 'show';
    this.t0 = this.now;
    this.limit = (this.final ? T.finalLimit : T.limit) + this.ch.watchMs;
    this.ev('show');
  }

  elapsed() { return (this.now - this.t0) * this.speed; }
  canAnswer() { return this.phase === 'show' && this.elapsed() >= this.ch.watchMs; }

  answer(id, cell) {
    const p = this.players.get(id);
    if (!p || p.away || p.out || p.late || p.done || !this.canAnswer()) return null;
    if (this.now < p.frozenUntil) return null;
    if (!(cell >= 0 && cell < this.ch.cells)) return null;
    p.tries++;
    const correct = this.ch.type === 'count' ? this.ch.options[cell] === this.ch.answer : cell === this.ch.answer;
    if (correct) {
      const t = this.elapsed() - this.ch.watchMs;
      const lim = this.limit - this.ch.watchMs;
      const firstFinder = !this.answers.some(a => a.correct);
      let gain = 100 + Math.round(100 * Math.max(0, 1 - t / lim)) + (firstFinder ? 50 : 0);
      if (p.tries > 1) gain = Math.round(gain / 2);
      p.streak++; p.best = Math.max(p.best, p.streak);
      if (p.streak >= 3) gain *= 2;
      p.score += gain; p.lastGain = gain; p.done = true; p.gotIt = true; p.finds++;
      this.answers.push({ id, correct: true, t, gain, first: firstFinder });
      this.ev('correct', { id, gain, first: firstFinder, streak: p.streak });
    } else {
      p.streak = 0;
      this.answers.push({ id, correct: false, t: this.elapsed() });
      if (p.tries >= 2 || this.final) { p.done = true; this.ev('wrong', { id, last: true }); }
      else { p.frozenUntil = this.now + T.freeze / this.speed; this.ev('wrong', { id, last: false }); }
    }
    if (this.active().every(x => x.done)) this.endShow();
    return correct;
  }

  endShow() {
    if (this.phase !== 'show') return;
    this.phase = 'reveal';
    for (const p of this.active()) if (!p.gotIt) p.streak = 0;
    let outNow = [];
    if (this.final) {
      const alive = this.active();
      const failed = alive.filter(p => !p.gotIt);
      if (failed.length && failed.length < alive.length) { failed.forEach(p => { p.out = true; }); outNow = failed.map(p => p.id); }
    }
    this.ev('reveal', { answer: this.ch.answer, outNow, all: this.final && outNow.length === 0 && this.active().every(p => !p.gotIt) });
    this.later(T.reveal, () => {
      const showBoard = !this.final && (this.round % 3 === 0 || this.round === PLAN.length);
      if (showBoard) { this.phase = 'board'; this.ev('board'); this.later(T.board, () => this.nextRound()); }
      else this.nextRound();
    });
  }

  finish() {
    const ranked = this.ranking();
    const alive = this.active();
    this.winner = this.final && alive.length >= 1 ? alive.sort((a, b) => b.score - a.score)[0].id : (ranked[0] && ranked[0].id);
    this.phase = 'end';
    this.ev('end', { winner: this.winner });
  }

  ranking() { return [...this.players.values()].sort((a, b) => b.score - a.score); }

  tick(now) {
    this.now = now;
    if (this.after && now >= this.wait) { const f = this.after; this.after = null; f(); return; }
    if (this.phase === 'show' && this.elapsed() >= this.limit) this.endShow();
  }

  // للجوال
  viewFor(id) {
    const p = this.players.get(id);
    if (!p) return { phase: 'full' };
    const ch = this.ch;
    const v = {
      phase: this.phase, name: p.name, color: p.color, score: p.score, streak: p.streak, out: p.out, late: p.late,
      final: this.final, round: this.round, total: this.total, finalRound: this.finalRound,
      players: this.players.size,
    };
    if (ch && this.phase !== 'lobby' && this.phase !== 'end') {
      v.type = ch.type; v.cells = ch.cells; v.n = ch.n || 0; v.k = ch.k || 0; v.options = ch.options || null;
      v.open = this.canAnswer();
      v.watchLeft = Math.max(0, ch.watchMs - this.elapsed());
      v.frozen = Math.max(0, p.frozenUntil - this.now) * this.speed;
      v.done = p.done; v.gotIt = p.gotIt; v.gain = p.lastGain; v.tries = p.tries;
      if (this.phase === 'reveal') v.answer = ch.type === 'count' ? ch.options.indexOf(ch.answer) : ch.answer;
    }
    if (this.phase === 'end' || this.phase === 'board') {
      const r = this.ranking();
      v.rank = r.findIndex(x => x.id === id) + 1;
      v.won = this.winner === id;
    }
    return v;
  }
}

export { mulberry };
