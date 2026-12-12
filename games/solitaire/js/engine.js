// سوليتير كلونديك — منطق اللعبة بدون واجهة
export const SUITS = ['S', 'H', 'D', 'C'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'];
export const rankVal = c => RANKS.indexOf(c[0]) + 1;
export const suitOf = c => c[1];
export const isRed = c => c[1] === 'H' || c[1] === 'D';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Klondike {
  constructor(seed = Math.floor(Math.random() * 1e6), drawN = 1) {
    this.seed = seed; this.drawN = drawN;
    const r = rng(seed);
    const deck = [];
    for (const s of SUITS) for (const k of RANKS) deck.push(k + s);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    this.tab = [[], [], [], [], [], [], []];
    for (let i = 0; i < 7; i++) for (let j = i; j < 7; j++) this.tab[j].push({ c: deck.pop(), up: i === j });
    this.stock = deck.map(c => ({ c, up: false }));
    this.waste = [];
    this.found = [[], [], [], []];
    this.score = 0; this.moves = 0; this.passes = 0;
    this.history = [];
    this.events = [];
  }

  snap() { return JSON.stringify({ tab: this.tab, stock: this.stock, waste: this.waste, found: this.found, score: this.score, moves: this.moves, passes: this.passes }); }
  push() { this.history.push(this.snap()); if (this.history.length > 500) this.history.shift(); }
  undo() {
    const s = this.history.pop();
    if (!s) return false;
    Object.assign(this, JSON.parse(s));
    this.moves++;
    this.events.push({ type: 'undo' });
    return true;
  }
  addScore(n) { this.score = Math.max(0, this.score + n); }

  // ---- السحب من الكومة ----
  draw() {
    if (!this.stock.length && !this.waste.length) return false;
    this.push();
    if (this.stock.length) {
      const n = Math.min(this.drawN, this.stock.length);
      for (let i = 0; i < n; i++) { const x = this.stock.pop(); x.up = true; this.waste.push(x); }
      this.events.push({ type: 'draw', n });
    } else {
      this.stock = this.waste.reverse().map(x => ({ c: x.c, up: false }));
      this.waste = [];
      this.passes++;
      if (this.drawN === 1) this.addScore(-100);
      this.events.push({ type: 'recycle' });
    }
    this.moves++;
    return true;
  }

  // ---- التحقق ----
  pile(ref) {
    if (ref.t === 'tab') return this.tab[ref.i];
    if (ref.t === 'found') return this.found[ref.i];
    if (ref.t === 'waste') return this.waste;
    return this.stock;
  }
  // الأوراق اللي تنسحب من مكان معين
  cardsAt(from) {
    if (from.t === 'waste') return this.waste.length ? [this.waste[this.waste.length - 1]] : [];
    if (from.t === 'found') { const f = this.found[from.i]; return f.length ? [f[f.length - 1]] : []; }
    if (from.t === 'tab') {
      const col = this.tab[from.i];
      const k = from.k === undefined ? col.length - 1 : from.k;
      if (k < 0 || k >= col.length || !col[k].up) return [];
      const run = col.slice(k);
      for (let j = 1; j < run.length; j++) {
        const a = run[j - 1].c, b = run[j].c;
        if (isRed(a) === isRed(b) || rankVal(a) !== rankVal(b) + 1) return [];
      }
      return run;
    }
    return [];
  }
  canDrop(cards, to) {
    if (!cards.length) return false;
    const first = cards[0].c;
    if (to.t === 'found') {
      if (cards.length !== 1) return false;
      const f = this.found[to.i];
      if (!f.length) return rankVal(first) === 1;
      const top = f[f.length - 1].c;
      return suitOf(top) === suitOf(first) && rankVal(first) === rankVal(top) + 1;
    }
    if (to.t === 'tab') {
      const col = this.tab[to.i];
      if (!col.length) return rankVal(first) === 13;
      const top = col[col.length - 1];
      return top.up && isRed(top.c) !== isRed(first) && rankVal(top.c) === rankVal(first) + 1;
    }
    return false;
  }
  same(a, b) { return a.t === b.t && a.i === b.i; }

  move(from, to) {
    if (this.same(from, to)) return false;
    const cards = this.cardsAt(from);
    if (!this.canDrop(cards, to)) return false;
    this.push();
    const src = this.pile(from);
    src.splice(src.length - cards.length, cards.length);
    this.pile(to).push(...cards);
    // النقاط (طريقة ويندوز)
    if (to.t === 'found' && from.t !== 'found') this.addScore(10);
    if (from.t === 'waste' && to.t === 'tab') this.addScore(5);
    if (from.t === 'found' && to.t === 'tab') this.addScore(-15);
    let flipped = null;
    if (from.t === 'tab' && src.length && !src[src.length - 1].up) { src[src.length - 1].up = true; this.addScore(5); flipped = src[src.length - 1].c; }
    this.moves++;
    this.events.push({ type: 'move', from, to, cards: cards.map(x => x.c), flipped });
    if (this.won()) this.events.push({ type: 'win' });
    return true;
  }

  // ---- مساعدة ----
  // أفضل مكان لورقة/مجموعة عند الضغط عليها
  bestTarget(from) {
    const cards = this.cardsAt(from);
    if (!cards.length) return null;
    if (cards.length === 1 && from.t !== 'found') for (let i = 0; i < 4; i++) if (this.canDrop(cards, { t: 'found', i })) return { t: 'found', i };
    const opts = [];
    for (let i = 0; i < 7; i++) {
      if (from.t === 'tab' && from.i === i) continue;
      if (!this.canDrop(cards, { t: 'tab', i })) continue;
      const empty = !this.tab[i].length;
      // ما فيه فايدة ننقل شايب من عمود فاضي لعمود فاضي
      if (empty && from.t === 'tab' && (from.k === 0 || (from.k === undefined && this.tab[from.i].length === 1))) continue;
      opts.push({ i, empty });
    }
    opts.sort((a, b) => a.empty - b.empty);
    return opts.length ? { t: 'tab', i: opts[0].i } : null;
  }

  hint() {
    // ١) للأساس
    if (this.waste.length && this.bestTarget({ t: 'waste' }) && this.bestTarget({ t: 'waste' }).t === 'found') return { from: { t: 'waste' }, to: this.bestTarget({ t: 'waste' }) };
    for (let i = 0; i < 7; i++) {
      const col = this.tab[i]; if (!col.length) continue;
      for (let f = 0; f < 4; f++) if (this.canDrop(this.cardsAt({ t: 'tab', i }), { t: 'found', i: f })) return { from: { t: 'tab', i, k: col.length - 1 }, to: { t: 'found', i: f } };
    }
    // ٢) نقل يكشف ورقة مقلوبة
    for (let i = 0; i < 7; i++) {
      const col = this.tab[i];
      const k = col.findIndex(x => x.up);
      if (k < 0) continue;
      if (k === 0 && rankVal(col[0].c) === 13) continue;
      for (let j = 0; j < 7; j++) {
        if (j === i) continue;
        if (this.canDrop(this.cardsAt({ t: 'tab', i, k }), { t: 'tab', i: j })) {
          if (!this.tab[j].length && k === 0) continue;
          return { from: { t: 'tab', i, k }, to: { t: 'tab', i: j } };
        }
      }
    }
    // ٣) من المكشوفة للطاولة
    if (this.waste.length) { const t = this.bestTarget({ t: 'waste' }); if (t) return { from: { t: 'waste' }, to: t }; }
    // ٤) اسحب
    if (this.stock.length || this.waste.length) return { draw: true };
    return null;
  }

  canAutoComplete() {
    return !this.stock.length && !this.waste.length && this.tab.every(col => col.every(x => x.up)) && !this.won();
  }
  // خطوة وحدة من الإكمال التلقائي
  autoStep() {
    let best = null;
    for (let i = 0; i < 7; i++) {
      const col = this.tab[i]; if (!col.length) continue;
      const c = col[col.length - 1].c;
      for (let f = 0; f < 4; f++) if (this.canDrop([col[col.length - 1]], { t: 'found', i: f })) { if (!best || rankVal(c) < best.v) best = { from: { t: 'tab', i }, to: { t: 'found', i: f }, v: rankVal(c) }; }
    }
    if (this.waste.length) { const t = this.bestTarget({ t: 'waste' }); if (t && t.t === 'found') return this.move({ t: 'waste' }, t); }
    return best ? this.move(best.from, best.to) : false;
  }

  won() { return this.found.every(f => f.length === 13); }

  toJSON() { return { seed: this.seed, drawN: this.drawN, state: this.snap(), history: this.history.slice(-200) }; }
  static fromJSON(o) {
    const k = new Klondike(o.seed, o.drawN);
    Object.assign(k, JSON.parse(o.state));
    k.history = o.history || [];
    return k;
  }
}
