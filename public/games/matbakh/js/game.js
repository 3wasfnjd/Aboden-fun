// مطبخ أم ناصر — منطق اللعبة (يشتغل على التلفزيون فقط، الجوالات تستقبل العرض)

export const ING = {
  rice:     { n: 'رز',      e: '🍚' },
  chicken:  { n: 'دجاج',    e: '🍗' },
  meat:     { n: 'لحم',     e: '🥩' },
  onion:    { n: 'بصل',     e: '🧅' },
  tomato:   { n: 'طماطم',   e: '🍅' },
  cardamom: { n: 'هيل',     e: '🫛' },
  loomi:    { n: 'لومي',    e: '🍋' },
  ghee:     { n: 'سمن',     e: '🧈' },
  flour:    { n: 'طحين',    e: '🫓' },
  wheat:    { n: 'جريش',    e: '🌾' },
  honey:    { n: 'عسل',     e: '🍯' },
  milk:     { n: 'حليب',    e: '🥛' },
  yogurt:   { n: 'لبن',     e: '🥣' },
  dates:    { n: 'تمر',     e: '🌴' },
  saffron:  { n: 'زعفران',  e: '🌼' },
  pepper:   { n: 'فلفل',    e: '🌶️' },
  carrot:   { n: 'جزر',     e: '🥕' },
  water:    { n: 'ماء',     e: '💧' },
  egg:      { n: 'بيض',     e: '🥚' },
  garlic:   { n: 'ثوم',     e: '🧄' },
  salt:     { n: 'ملح',     e: '🧂' },
  wood:     { n: 'حطب',     e: '🪵' },
  banana:   { n: 'موز',     e: '🍌' },
  beans:    { n: 'فول',     e: '🫘' },
  tea:      { n: 'شاي',     e: '🍃' },
  mint:     { n: 'نعناع',   e: '🌿' },
  sugar:    { n: 'سكر',     e: '🍬' },
};

export const DISHES = [
  { id: 'luqaimat', n: 'لقيمات',      e: '🟤', tier: 1, ing: ['flour', 'milk', 'honey'] },
  { id: 'gahwa',    n: 'قهوة سعودية', e: '☕', tier: 1, ing: ['water', 'cardamom', 'saffron'] },
  { id: 'shakshuka',n: 'شكشوكة',      e: '🍳', tier: 1, ing: ['egg', 'tomato', 'onion', 'pepper'] },
  { id: 'jareesh',  n: 'جريش',        e: '🥘', tier: 2, ing: ['wheat', 'yogurt', 'onion', 'ghee'] },
  { id: 'hneini',   n: 'حنيني',       e: '🍮', tier: 2, ing: ['dates', 'flour', 'ghee', 'cardamom'] },
  { id: 'saleeg',   n: 'سليق',        e: '🍲', tier: 2, ing: ['rice', 'milk', 'chicken', 'ghee'] },
  { id: 'kabsa_c',  n: 'كبسة دجاج',   e: '🍛', tier: 2, ing: ['rice', 'chicken', 'onion', 'tomato', 'cardamom'] },
  { id: 'kabsa_m',  n: 'كبسة لحم',    e: '🍖', tier: 3, ing: ['rice', 'meat', 'onion', 'loomi', 'cardamom'] },
  { id: 'matazeez', n: 'مطازيز',      e: '🥟', tier: 3, ing: ['flour', 'meat', 'carrot', 'tomato', 'water'] },
  { id: 'margoog',  n: 'مرقوق',       e: '🫕', tier: 3, ing: ['flour', 'meat', 'garlic', 'tomato', 'onion'] },
  { id: 'shai',     n: 'شاي بالنعناع', e: '🍵', tier: 1, ing: ['water', 'tea', 'mint', 'sugar'] },
  { id: 'foul',     n: 'فول',          e: '🫘', tier: 1, ing: ['beans', 'tomato', 'onion', 'salt'] },
  { id: 'masoob',   n: 'معصوب',        e: '🍌', tier: 2, ing: ['flour', 'banana', 'honey', 'ghee'] },
  { id: 'areeka',   n: 'عريكة',        e: '🥮', tier: 2, ing: ['flour', 'dates', 'ghee', 'honey'] },
  { id: 'madhghoot',n: 'مضغوط',        e: '🍲', tier: 3, ing: ['rice', 'chicken', 'tomato', 'pepper', 'loomi'] },
  { id: 'sambosa',  n: 'سمبوسة',       e: '🥟', tier: 4, ing: ['flour', 'meat', 'onion', 'pepper', 'ghee'] },
  { id: 'mandi',    n: 'مندي',         e: '🍗', tier: 4, ing: ['rice', 'meat', 'cardamom', 'wood', 'salt'] },
  { id: 'mufattah', n: 'مفطّح',         e: '🐑', tier: 4, ing: ['rice', 'meat', 'ghee', 'saffron', 'onion', 'cardamom'], big: true },
];

export const DAYS = [
  { n: 'اليوم الأول', sub: 'افتتاح المطبخ', dur: 150, tiers: [1, 2], maxOrders: 2, patience: [65, 80],
    spawn: [12, 18], decoys: 0, events: [], eventGap: [999, 999], maxLost: 3, stars: [350, 800, 1300] },
  { n: 'اليوم الثاني', sub: 'العزيمة', dur: 170, tiers: [1, 2, 3], maxOrders: 3, patience: [45, 58],
    spawn: [9, 14], decoys: 2, events: ['cat', 'gas', 'rush', 'vip', 'smudge'], eventGap: [26, 36], maxLost: 3, stars: [400, 900, 1500] },
  { n: 'اليوم الثالث', sub: 'ليلة العيد', dur: 180, tiers: [2, 3, 4], maxOrders: 3, patience: [40, 52], ordered: 0.25,
    spawn: [8, 12], decoys: 3, events: ['cat', 'gas', 'rush', 'shuffle', 'vip', 'dark', 'change', 'smudge'], eventGap: [18, 26], maxLost: 3, stars: [400, 900, 1400] },
  { n: 'اليوم الرابع', sub: 'العرس الكبير', dur: 200, tiers: [3, 4], maxOrders: 4, patience: [44, 56], ordered: 0.35,
    spawn: [8, 12], decoys: 4, events: ['cat', 'gas', 'rush', 'shuffle', 'vip', 'dark', 'change', 'smudge', 'fire'], eventGap: [16, 24], maxLost: 4, stars: [400, 900, 1400] },
];

export const COLORS = ['#ff6b6b', '#4ecdc4', '#ffd93d', '#a29bfe', '#ff9ff3', '#54a0ff', '#1dd1a1', '#ff9f43'];
export const MAX_PLAYERS = 8;

export class Kitchen {
  constructor(opts = {}) {
    this.rng = opts.rng || Math.random;
    this.players = [];
    this.phase = 'lobby';
    this.dayIndex = 0;
    this.totalScore = 0;
    this.results = [];
    this.fx = [];
    this.seq = 0;
    this.readerIdx = 0;
    this.kitchenIngs = [];
    this.resetDay();
  }

  // ---------- أدوات ----------
  rand(a, b) { return a + this.rng() * (b - a); }
  pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  emit(f) { this.fx.push(f); }
  takeFx() { const f = this.fx; this.fx = []; return f; }
  get day() { return DAYS[this.dayIndex]; }
  connected() { return this.players.filter(p => p.connected); }
  player(id) { return this.players.find(p => p.id === id); }

  // ---------- اللاعبين ----------
  addPlayer(id, name) {
    name = String(name || '').trim().slice(0, 14) || 'طبّاخ';
    let p = this.player(id);
    if (p) {
      p.connected = true;
      p.name = name;
    } else {
      if (this.players.length >= MAX_PLAYERS) {
        // نعيد استخدام مكان لاعب انقطع
        const gone = this.players.find(q => !q.connected);
        if (!gone) return null;
        this.players.splice(this.players.indexOf(gone), 1);
      }
      const used = new Set(this.players.map(q => q.color));
      const color = COLORS.find(c => !used.has(c)) || COLORS[0];
      p = { id, name, color, ings: [], connected: true, adds: 0, wrongs: 0 };
      this.players.push(p);
    }
    if (this.phase === 'play' || this.phase === 'intro') {
      this.redistribute();
      if (this.orders[0] && !this.isConnected(this.orders[0].reader)) this.assignReader();
    }
    this.emit({ k: 'join', pid: id });
    return p;
  }

  isConnected(id) { const p = this.player(id); return !!(p && p.connected); }

  setDisconnected(id) {
    const p = this.player(id);
    if (!p) return;
    if (this.phase === 'lobby') {
      this.players.splice(this.players.indexOf(p), 1);
    } else {
      p.connected = false;
      this.redistribute();
      if (this.orders[0] && this.orders[0].reader === id) this.assignReader();
    }
    this.emit({ k: 'leave', pid: id });
  }

  // ---------- الأيام ----------
  resetDay() {
    this.orders = [];
    this.pot = [];
    this.score = 0;
    this.served = 0;
    this.lost = 0;
    this.mistakes = 0;
    this.combo = 0;
    this.timeLeft = 0;
    this.spawnT = 0;
    this.eventT = 999;
    this.introT = 0;
    this.gasOff = false;
    this.gasTaps = 0;
    this.gasNeed = 0;
    this.smokeT = 0;
    this.darkT = 0;
    this.smudgeT = 0;
    this.fireOn = false;
    this.fireTaps = {};
    this.result = null;
  }

  startGame() {
    if (!this.connected().length) return false;
    this.totalScore = 0;
    this.results = [];
    this.startDay(0);
    return true;
  }

  startDay(i) {
    this.dayIndex = i;
    this.resetDay();
    this.timeLeft = this.day.dur;
    this.phase = 'intro';
    this.introT = 4;
    this.distribute();
    this.emit({ k: 'intro', day: i });
  }

  dishPool() { return DISHES.filter(d => this.day.tiers.includes(d.tier)); }

  distribute() {
    const need = new Set();
    this.dishPool().forEach(d => d.ing.forEach(x => need.add(x)));
    const rest = this.shuffle(Object.keys(ING).filter(x => !need.has(x)));
    const all = [...need, ...rest.slice(0, this.day.decoys)];
    this.kitchenIngs = this.shuffle(all);
    this.redistribute();
  }

  redistribute(reshuffle = false) {
    if (reshuffle) this.kitchenIngs = this.shuffle(this.kitchenIngs);
    const cp = this.connected();
    this.players.forEach(p => { p.ings = []; });
    if (!cp.length) return;
    const order = this.shuffle(cp);
    this.kitchenIngs.forEach((ing, i) => order[i % order.length].ings.push(ing));
  }

  // ---------- الطلبات ----------
  spawnOrder(force = false, vip = false) {
    if (!force && this.orders.length >= this.day.maxOrders) return;
    if (this.orders.length >= 5) return;
    const pool = this.dishPool();
    const last = this.orders.length ? this.orders[this.orders.length - 1].dish.id : this.lastDish;
    let dish = this.pick(pool);
    if (dish.id === last && pool.length > 1) dish = this.pick(pool.filter(d => d.id !== last));
    this.lastDish = dish.id;
    let patience = this.rand(this.day.patience[0], this.day.patience[1]) + dish.ing.length * 3;
    if (vip) patience *= 0.6;
    const ordered = !vip && this.rng() < (this.day.ordered || 0);
    const o = { id: ++this.seq, dish, patience, max: patience, reader: null, vip, ordered };
    this.orders.push(o);
    this.emit({ k: 'order', id: o.id });
    if (this.orders.length === 1) this.activate();
  }

  activate() {
    this.pot = [];
    if (this.orders[0]) this.assignReader();
  }

  assignReader() {
    const o = this.orders[0];
    const cp = this.connected();
    if (!o || !cp.length) return;
    // الوصفة تروح لأحد غير اللي كانت عنده آخر مرة لو أمكن
    let p = cp[this.readerIdx % cp.length];
    this.readerIdx++;
    if (cp.length > 1 && p.id === this.lastReader) { p = cp[this.readerIdx % cp.length]; this.readerIdx++; }
    o.reader = p.id;
    this.lastReader = p.id;
    this.emit({ k: 'reader', pid: p.id });
  }

  // ---------- الحلقة ----------
  tick(dt) {
    if (this.phase === 'intro') {
      this.introT -= dt;
      if (this.introT <= 0) {
        this.phase = 'play';
        this.spawnOrder();
        this.spawnT = this.rand(this.day.spawn[0], this.day.spawn[1]);
        this.eventT = this.day.events.length ? this.rand(this.day.eventGap[0], this.day.eventGap[1]) : 999;
        this.emit({ k: 'go' });
      }
      return;
    }
    if (this.phase !== 'play') return;

    this.timeLeft -= dt;
    this.smokeT = Math.max(0, this.smokeT - dt);
    if (this.darkT > 0) { this.darkT -= dt; if (this.darkT <= 0) this.emit({ k: 'light' }); }
    if (this.smudgeT > 0) { this.smudgeT -= dt; if (this.smudgeT <= 0) this.emit({ k: 'clean' }); }

    for (const o of this.orders) o.patience -= dt;
    let frontGone = false;
    for (let i = this.orders.length - 1; i >= 0; i--) {
      if (this.orders[i].patience <= 0) {
        const [o] = this.orders.splice(i, 1);
        if (i === 0) frontGone = true;
        this.lost++;
        this.combo = 0;
        this.emit({ k: 'angry', dish: o.dish.id });
      }
    }
    if (frontGone) this.activate();
    if (this.lost >= this.day.maxLost) return this.endDay(false);

    this.spawnT -= dt;
    if (!this.orders.length) this.spawnT = Math.min(this.spawnT, 1.5);
    if (this.spawnT <= 0) {
      this.spawnOrder();
      this.spawnT = this.rand(this.day.spawn[0], this.day.spawn[1]);
    }

    this.eventT -= dt;
    if (this.eventT <= 0 && !this.gasOff && !this.fireOn && this.darkT <= 0 && this.timeLeft > 12) {
      this.fireEvent(this.pick(this.day.events));
      this.eventT = this.rand(this.day.eventGap[0], this.day.eventGap[1]);
    }

    if (this.timeLeft <= 0) { this.timeLeft = 0; this.endDay(true); }
  }

  fireEvent(kind) {
    if (kind === 'gas') {
      this.gasOff = true;
      this.gasTaps = 0;
      this.gasNeed = Math.max(8, this.connected().length * 5);
      this.emit({ k: 'gas' });
    } else if (kind === 'cat') {
      const ing = this.pot.length ? this.pot.pop() : null;
      this.emit({ k: 'cat', ing });
    } else if (kind === 'rush') {
      this.spawnOrder(true);
      this.spawnOrder(true);
      this.emit({ k: 'rush' });
    } else if (kind === 'shuffle') {
      this.redistribute(true);
      this.emit({ k: 'shuffle' });
    } else if (kind === 'vip') {
      this.spawnOrder(true, true);
      this.emit({ k: 'vip' });
    } else if (kind === 'dark') {
      this.darkT = 8;
      this.emit({ k: 'dark' });
    } else if (kind === 'smudge') {
      if (!this.orders[0]) return;
      this.smudgeT = 10;
      this.emit({ k: 'smudge' });
    } else if (kind === 'change') {
      const o = this.orders[0];
      const pool = this.dishPool().filter(d => o && d.id !== o.dish.id && !d.big);
      if (!o || !pool.length) return;
      const from = o.dish.id;
      o.dish = this.pick(pool);
      o.patience = Math.min(o.max, o.patience + 8);
      this.pot = [];
      this.emit({ k: 'change', from, to: o.dish.id });
    } else if (kind === 'fire') {
      if (!this.connected().length) return;
      this.fireOn = true;
      this.fireTaps = {};
      this.pot = [];
      this.emit({ k: 'fire' });
    }
  }

  // حريقة: لازم كل لاعب يضغط الطفاية ٣ مرات
  fireTap(pid) {
    if (this.phase !== 'play' || !this.fireOn || !this.player(pid)) return;
    this.fireTaps[pid] = (this.fireTaps[pid] || 0) + 1;
    this.emit({ k: 'fireTap', pid });
    if (this.connected().every(p => (this.fireTaps[p.id] || 0) >= 3)) {
      this.fireOn = false;
      this.emit({ k: 'fireOut' });
    }
  }

  gasTap(pid) {
    if (this.phase !== 'play' || !this.gasOff || !this.player(pid)) return;
    this.gasTaps++;
    this.emit({ k: 'gasTap', pid });
    if (this.gasTaps >= this.gasNeed) {
      this.gasOff = false;
      this.emit({ k: 'gasOn' });
    }
  }

  addIngredient(pid, ing) {
    const p = this.player(pid);
    if (this.phase !== 'play' || !p) return 'idle';
    if (!p.ings.includes(ing)) return 'notyours';
    if (this.gasOff) return 'gas';
    if (this.fireOn) return 'fire';
    if (this.smokeT > 0) return 'smoke';
    const o = this.orders[0];
    if (!o) return 'noorder';
    p.adds++;
    if (this.pot.includes(ing)) { this.emit({ k: 'dup', pid, ing }); return 'dup'; }
    if (o.dish.ing.includes(ing) && (!o.ordered || o.dish.ing[this.pot.length] === ing)) {
      this.pot.push(ing);
      this.emit({ k: 'add', pid, ing, ok: true });
      if (this.pot.length === o.dish.ing.length) this.serve();
      return 'ok';
    }
    p.wrongs++;
    this.emit({ k: 'add', pid, ing, ok: false });
    this.burn();
    return 'wrong';
  }

  burn() {
    this.pot = [];
    this.smokeT = 2.5;
    this.mistakes++;
    this.combo = 0;
    if (this.orders[0]) this.orders[0].patience = Math.max(1, this.orders[0].patience - 5);
    this.emit({ k: 'burn' });
  }

  serve() {
    const o = this.orders.shift();
    const frac = Math.max(0, o.patience / o.max);
    const tip = Math.round(frac * 20);
    this.combo++;
    const bonus = this.combo >= 3 ? 10 : 0;
    const pts = (o.dish.ing.length * 10 + tip + bonus) * (o.vip ? 2 : 1) + (o.ordered ? 15 : 0);
    this.score += pts;
    this.served++;
    this.emit({ k: 'serve', dish: o.dish.id, pts, tip, combo: this.combo, vip: o.vip });
    this.activate();
    if (!this.orders.length) this.spawnT = Math.min(this.spawnT, 1.2);
  }

  endDay(survived) {
    const s = this.day.stars;
    let stars = 0;
    if (survived) stars = this.score >= s[2] ? 3 : this.score >= s[1] ? 2 : this.score >= s[0] ? 1 : 0;
    const passed = survived && stars >= 1;
    this.gasOff = false;
    this.fireOn = false;
    this.darkT = 0;
    this.smudgeT = 0;
    this.result = { day: this.dayIndex, survived, passed, stars, score: this.score, served: this.served,
      lost: this.lost, mistakes: this.mistakes, last: this.dayIndex === DAYS.length - 1 };
    if (passed) { this.totalScore += this.score; this.results[this.dayIndex] = this.result; }
    this.phase = 'dayEnd';
    this.emit({ k: 'dayEnd', passed });
  }

  next() {
    if (this.phase === 'dayEnd') {
      if (!this.result.passed) return this.startDay(this.dayIndex);
      if (this.dayIndex < DAYS.length - 1) return this.startDay(this.dayIndex + 1);
      this.phase = 'final';
      this.emit({ k: 'final' });
    } else if (this.phase === 'final') {
      this.phase = 'lobby';
      this.resetDay();
      this.players = this.players.filter(p => p.connected);
      this.players.forEach(p => { p.ings = []; p.adds = 0; p.wrongs = 0; });
      this.emit({ k: 'lobby' });
    }
  }

  home() {
    if (this.phase === 'lobby') return;
    this.phase = 'lobby';
    this.resetDay();
    this.players = this.players.filter(p => p.connected);
    this.players.forEach(p => { p.ings = []; p.adds = 0; p.wrongs = 0; });
    this.emit({ k: 'lobby' });
  }

  // ---------- العرض ----------
  viewFor(pid) {
    const p = this.player(pid);
    const o = this.orders[0];
    const v = {
      phase: this.phase,
      day: this.dayIndex,
      me: p ? { name: p.name, color: p.color } : null,
      players: this.connected().length,
      ings: p ? p.ings : [],
      recipe: null,
      gasOff: this.gasOff,
      gasPct: this.gasNeed ? Math.min(1, this.gasTaps / this.gasNeed) : 0,
      smoke: this.smokeT > 0,
      hasOrder: !!o,
      dark: this.darkT > 0,
      fire: this.fireOn,
      fireMine: this.fireOn ? Math.min(3, this.fireTaps[pid] || 0) : 0,
      fireLeft: this.fireOn ? this.connected().filter(q => (this.fireTaps[q.id] || 0) < 3).map(q => q.name) : [],
      result: this.result,
      totalScore: this.totalScore,
    };
    if (p && o && o.reader === pid) {
      const hidden = this.smudgeT > 0 ? o.dish.ing.map((_, i) => i % 2 === (o.id % 2)) : null;
      v.recipe = { n: o.dish.n, e: o.dish.e, ing: o.dish.ing, pot: this.pot.slice(), ordered: !!o.ordered, vip: !!o.vip, hidden };
    }
    return v;
  }
}
