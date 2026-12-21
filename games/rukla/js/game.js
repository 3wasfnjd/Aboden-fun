// ركلات الحارة — منطق المباراة (بدون رسم) يشتغل في المتصفح وفي Node للاختبار

export const CFG = {
  KICKS: 5, MAX_PLAYERS: 6, MIN_TO_START: 1,
  INTRO: 4.2, TURN_IN: 2.6, AIM_T: 13, SHOT_T: 4.6, BETWEEN: 3.2, SD_IN: 3.4, SD_MAX: 6,
  PTS: { goal: 10, topCorner: 5, topMid: 2, lowCorner: 2, perfect: 3, panenka: 8, streak: 3, streakMax: 9, guess: 2 },
};

export const COLORS = [
  { id: 'orange', n: 'برتقالي', c: '#ff8a1f' }, { id: 'blue', n: 'أزرق', c: '#2f96ff' },
  { id: 'gold', n: 'ذهبي', c: '#ffc828' }, { id: 'green', n: 'أخضر', c: '#32c85a' },
  { id: 'red', n: 'أحمر', c: '#f03250' }, { id: 'purple', n: 'بنفسجي', c: '#965aff' },
];

// المرمى ٦ مناطق: الصف ٠ فوق، ١ تحت — العمود ٠ يسار، ١ وسط، ٢ يمين (من عين اللاعب)
export const ZONES = [0, 1, 2, 3, 4, 5].map(i => ({ i, row: Math.floor(i / 3), col: i % 3 }));
export const ZONE_AR = ['فوق يسار', 'فوق وسط', 'فوق يمين', 'تحت يسار', 'تحت وسط', 'تحت يمين'];
export const COL_AR = ['اليسار', 'الوسط', 'اليمين'];

// المنطقة الذهبية لعداد القوة حسب الصف (الزوايا العلوية أضيق وأخطر)
export function goldZone(row, kick = 1) {
  const shrink = Math.min(0.03, (kick - 1) * 0.008);
  return row === 0 ? [0.70 + shrink / 2, 0.80 - shrink / 2] : [0.64 + shrink / 2, 0.82 - shrink / 2];
}
export function meterSpeed(kick = 1) { return 0.85 + (kick - 1) * 0.11; } // دورات بالثانية

const LINES = {
  goal: ['يا سلااام! حطها مكان ما يبي 🔥', 'قووول! الحارة كلها وقفت على رجولها', 'ما شاء الله تبارك الله! هدف ولا أحلى', 'سكّنها في الشباك بكل برود 😎', 'الحارس ما شافها إلا بالشبكة!', 'هدف يستاهل قهوة وتمر ☕'],
  topCorner: ['في المقص! الزاوية الضيقة يا وحش 🎯', 'شالها من الزاوية العليا! خرافي', 'تحت العارضة بالضبط! دقة ليزر'],
  perfect: ['قوة مثالية! صاروخ أرض جو 🚀', 'الكورة ولّعت من قوتها 🔥'],
  panenka: ['بانينكا!! أعصاب من حديد 🧊', 'لعّبها لعب! بانينكا والحارس طاير'],
  streak: ['ثلاث على التوالي! أحد يوقفه؟', 'سلسلة نار! ما يرحم 🔥🔥', 'ماكينة أهداف اشتغلت'],
  save: ['صدّها الحارس! وش ذا الطيران 🧤', 'الحارس قراك يا بطل!', 'إيدين من حديد! ما دخلت', 'يا ساتر! الحارس لاقطها'],
  read: ['الحارس حفظك! غيّر زاويتك 🧠', 'تكرر نفس الزاوية؟ الحارس منتبه لك 👀'],
  over: ['طارت للسطوح! 😅', 'راحت لبيت الجيران 🏠', 'فوق العارضة… بقوة زايدة', 'الكورة في المدرجات! خفف شوي'],
  post: ['القائم!! يا حظك الطايح', 'طننن! العارضة رفضتها 😱', 'الخشبة أنقذت الحارس!'],
  wide: ['برا! طلعت جنب القائم', 'قريبة… بس برا المرمى'],
  weak: ['ضعيفة! مسكها الحارس بسهولة', 'تمريرة للحارس 😂 قوّها شوي'],
  embarrass: ['بانينكا… والحارس واقف! 😂 فشلة'],
  timeout: ['تأخرت! سدد على السريع'],
};

export function rngOf(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const BOT_NAMES = ['🤖 أبو فهد', '🤖 سحّاب', '🤖 الذيب', '🤖 مسعود', '🤖 الصقر'];

export class Match {
  constructor(opts = {}) {
    this.rng = opts.rng || Math.random;
    this.players = []; this.fx = [];
    this.phase = 'lobby'; this.t = 0; this.bots = 0;
    this.kick = 0; this.turn = 0; this.order = []; this.shot = null; this.sd = null; this.champion = null;
  }
  emit(f) { this.fx.push(f); }
  takeFx() { const f = this.fx; this.fx = []; return f; }
  player(id) { return this.players.find(p => p.id === id); }
  pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }

  // ---------- اللاعبين ----------
  freeColor() { return (COLORS.find(c => !this.players.some(p => p.color === c.id)) || COLORS[0]).id; }
  newPlayer(id, name, bot) {
    return { id, name, color: this.freeColor(), bot, skill: bot ? 0.55 + this.rng() * 0.35 : 1, connected: true,
      pts: 0, goals: 0, streak: 0, bestStreak: 0, res: [], hist: [], guessPts: 0, sdRes: [] };
  }
  addPlayer(id, name) {
    const ex = this.player(id);
    if (ex) { ex.connected = true; if (name) ex.name = String(name).slice(0, 12); this.emit({ k: 'join', pid: id }); return true; }
    if (this.players.filter(p => !p.bot).length >= CFG.MAX_PLAYERS) return false;
    if (this.players.length >= CFG.MAX_PLAYERS) {
      if (this.phase !== 'lobby') return false;
      const b = this.players.findLast(p => p.bot); if (!b) return false; this.removePlayer(b.id); this.bots = this.players.filter(p => p.bot).length;
    }
    const p = this.newPlayer(id, String(name || 'لاعب').slice(0, 12), false);
    // اللي يدخل وسط المباراة: يتفرج ويتوقع، ويلعب في المباراة الجاية
    p.spect = this.phase !== 'lobby' && this.phase !== 'final';
    this.players.push(p);
    this.emit({ k: 'join', pid: id });
    return true;
  }
  removePlayer(id) { this.players = this.players.filter(p => p.id !== id); this.order = this.order.filter(x => x !== id); }
  setDisconnected(id) { const p = this.player(id); if (!p) return; if (this.phase === 'lobby') this.removePlayer(id); else p.connected = false; }
  setColor(id, c) {
    const p = this.player(id); if (!p || !COLORS.some(x => x.id === c)) return;
    const o = this.players.find(q => q.color === c && q.id !== id);
    if (o && !o.bot) return;
    if (o) o.color = p.color;
    p.color = c;
  }
  setBots(n) {
    if (this.phase !== 'lobby') return;
    const humans = this.players.filter(p => !p.bot).length;
    n = clamp(n, 0, Math.min(4, CFG.MAX_PLAYERS - humans));
    while (this.players.filter(p => p.bot).length > n) { const b = this.players.findLast(p => p.bot); this.removePlayer(b.id); }
    let i = 0;
    while (this.players.filter(p => p.bot).length < n) {
      const used = new Set(this.players.map(p => p.name));
      const nm = BOT_NAMES.find(b => !used.has(b)) || '🤖 لاعب';
      this.players.push(this.newPlayer('bot' + (++i) + '_' + Math.floor(this.rng() * 1e6), nm, true));
    }
    this.bots = n;
  }

  // ---------- المراحل ----------
  start() {
    if (this.phase !== 'lobby' && this.phase !== 'final') return;
    if (this.players.length < CFG.MIN_TO_START) return;
    this.players.forEach(p => Object.assign(p, { pts: 0, goals: 0, streak: 0, bestStreak: 0, res: [], hist: [], guessPts: 0, sdRes: [], spect: false }));
    this.players = this.players.filter(p => p.bot || p.connected);
    this.order = this.players.map(p => p.id);
    // ترتيب عشوائي للدور
    for (let i = this.order.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
    this.kick = 1; this.turn = 0; this.sd = null; this.champion = null; this.shot = null;
    this.phase = 'intro'; this.t = 0;
    this.emit({ k: 'intro' });
  }
  home() { this.phase = 'lobby'; this.t = 0; this.shot = null; this.sd = null; this.players = this.players.filter(p => p.bot || p.connected); this.players.forEach(p => { p.spect = false; }); this.emit({ k: 'home' }); }
  again() { if (this.phase === 'final') this.start(); }

  kickerId() {
    if (this.sd) return this.sd.order[this.sd.turn];
    return this.order[this.turn];
  }
  kicker() { return this.player(this.kickerId()); }

  beginTurn() {
    // نتخطى اللي طلع من اللعبة
    const k = this.kicker();
    if (!k) { this.advance(); return; }
    this.phase = 'turn'; this.t = 0; this.shot = null;
    this.guesses = {};
    this.botT = 1.6 + this.rng() * 2.2;
    this.emit({ k: 'turn', pid: k.id, kick: this.kick, sd: !!this.sd });
  }

  tick(dt) {
    this.t += dt;
    switch (this.phase) {
      case 'intro': if (this.t >= CFG.INTRO) this.beginTurn(); break;
      case 'turn': if (this.t >= CFG.TURN_IN) { this.phase = 'aim'; this.t = 0; this.emit({ k: 'aim', pid: this.kickerId() }); } break;
      case 'aim': {
        const k = this.kicker();
        if (!k) { this.advance(); break; }
        // البوتات تتوقع
        for (const p of this.players) if (p.bot && p.id !== k.id && !(p.id in this.guesses) && this.t > 0.8 + (p.skill * 7 % 1.5)) this.guess(p.id, Math.floor(this.rng() * 3));
        if (k.bot && this.t >= this.botT) this.botShoot(k);
        else if (!k.bot && !k.connected && this.t >= 2.5) this.autoShoot(k);
        else if (this.t >= CFG.AIM_T) this.autoShoot(k);
        break;
      }
      case 'shot': if (this.t >= CFG.SHOT_T) this.advance(); break;
      case 'between': if (this.t >= CFG.BETWEEN) this.beginTurn(); break;
      case 'sdIntro': if (this.t >= CFG.SD_IN) this.beginTurn(); break;
    }
  }

  // ---------- التسديد ----------
  guess(id, col) {
    if (this.phase !== 'aim' && this.phase !== 'turn') return;
    const p = this.player(id); if (!p || id === this.kickerId() || !this.guesses || id in this.guesses) return;
    col = clamp(Math.floor(+col), 0, 2); if (!Number.isFinite(col)) return;
    this.guesses[id] = col;
    this.emit({ k: 'guess', pid: id });
  }
  shoot(id, zone, power, a) {
    if (this.phase !== 'aim' || id !== this.kickerId()) return false;
    let aim = null;
    if (a && typeof a === 'object') {
      // تسديدة مرسومة من الجوال: نقطة الوصول (u يسار→يمين، v أرض→عارضة) + الانحناء + القوة
      let u = +a.u, v = +a.v, c = clamp(+a.c || 0, -1, 1);
      if (!Number.isFinite(u) || !Number.isFinite(v)) return false;
      power = clamp(+a.p || 0, 0, 1);
      u = clamp(u, -0.6, 1.6); v = clamp(v, 0, 1.8);
      // القوة الزايدة تطيّش الكورة (غالباً لفوق)
      if (power > 0.9) { const e = (power - 0.9) / 0.1; u += (this.rng() - 0.5) * 0.36 * e; v += this.rng() * 0.32 * e; }
      aim = { u, v, c };
      const uc = clamp(u, 0, 1), vc = clamp(v, 0, 1);
      zone = (vc >= 0.5 ? 0 : 3) + (uc < 0.36 ? 0 : uc > 0.64 ? 2 : 1);
    } else {
      zone = Math.floor(+zone); if (!(zone >= 0 && zone <= 5)) return false;
      power = clamp(+power || 0, 0, 1);
    }
    this.resolve(this.kicker(), zone, power, false, aim);
    return true;
  }
  autoShoot(k) { this.resolve(k, Math.floor(this.rng() * 6), 0.25 + this.rng() * 0.5, true); }
  botShoot(k) {
    // البوت يحب يغير، وأحياناً يكرر
    let zone = Math.floor(this.rng() * 6);
    if (k.hist.length && this.rng() < 0.25) zone = k.hist[k.hist.length - 1].zone;
    const [g0, g1] = goldZone(Math.floor(zone / 3), this.kick);
    const mid = (g0 + g1) / 2, err = (1 - k.skill) * 0.5 + 0.05;
    const power = clamp(mid + (this.rng() * 2 - 1) * err, 0.05, 1);
    this.resolve(k, zone, power, false);
  }

  keeperDecide(k, zone) {
    const col = zone % 3, row = Math.floor(zone / 3);
    // يقرأ اللاعب: الأعمدة اللي كررها مؤخراً
    const recent = k.hist.slice(-4).map(h => h.zone % 3);
    const cnt = [0, 0, 0]; recent.forEach((c, i) => { cnt[c] += 1 + i * 0.35; });
    let pred = cnt.indexOf(Math.max(...cnt));
    const same = recent.filter(c => c === pred).length;
    const lastTwoSame = recent.length >= 2 && recent[recent.length - 1] === recent[recent.length - 2];
    let readP = recent.length ? 0.12 + 0.17 * Math.max(0, same - 1) + (lastTwoSame ? 0.18 : 0) : 0;
    readP = Math.min(0.82, readP + (this.sd ? 0.08 : 0));
    let kcol, read = false;
    if (this.rng() < readP) { kcol = pred; read = true; }
    else { const r = this.rng(); kcol = r < 0.4 ? 0 : r < 0.62 ? 1 : 2; }
    // الارتفاع
    let krow = this.rng() < 0.5 ? 0 : 1;
    if (read && this.rng() < 0.55) { const rows = k.hist.slice(-3).map(h => Math.floor(h.zone / 3)); krow = rows.filter(r => r === 0).length >= 2 ? 0 : 1; }
    void col; void row;
    return { col: kcol, row: krow, read };
  }

  resolve(k, zone, power, timeout, aim = null) {
    const col = zone % 3, row = Math.floor(zone / 3);
    const [g0, g1] = goldZone(row, this.kick);
    const keep = this.keeperDecide(k, zone);
    const perfect = power >= g0 && power <= g1;
    const weak = power < 0.32, strong = power > g1;
    let result = 'goal', panenka = false, why = '';
    const R = this.rng();
    if (aim) {
      // المكان المرسوم هو اللي يقرر: برا المرمى = برا
      const { u, v } = aim;
      if (u < 0 || u > 1) result = v > 1 ? 'over' : 'wide';
      else if (v > 1) result = 'over';
      else if ((u < 0.035 || u > 0.965 || v > 0.955) && R < 0.55) result = 'post';
    } else if (row === 0 && power > 0.9) result = 'over';
    else if (row === 1 && power > 0.95) result = R < 0.5 ? 'wide' : 'goal';
    else if (row === 0 && strong && R < 0.25) result = 'post';
    else if (col !== 1 && power > 0.86 && R < 0.15) result = 'post';
    if (result === 'goal') {
      if (col === 1 && weak) {
        // بانينكا: ناعمة في الوسط والحارس طاير لجنب
        if (keep.col !== 1) { panenka = true; }
        else { result = 'save'; why = 'embarrass'; }
      } else if (weak) {
        if (Math.abs(keep.col - col) <= 1 && this.rng() < 0.72) { result = 'save'; why = 'weak'; keep.col = col; }
      } else if (keep.col === 1 && col !== 1 && row === 1 && !perfect && this.rng() < 0.28) {
        // الحارس واقف بالنص ويمد رجله للزاوية الأرضية
        result = 'save'; keep.col = col;
      } else if (keep.col !== 1 && Math.abs(keep.col - col) === 1 && !perfect && this.rng() < 0.2) {
        // لمسة أطراف أصابع للكورة اللي بالنص
        result = 'save'; keep.col = col;
      } else if (keep.col === col) {
        let sp = row === 1 ? 0.82 : 0.56;
        sp += keep.row === row ? 0.12 : -0.22;
        if (perfect) sp -= 0.25;
        if (strong) sp -= 0.08;
        if (this.rng() < clamp(sp, 0.05, 0.9)) { result = 'save'; why = keep.read ? 'read' : ''; }
      }
    }
    if (result === 'save' && why !== 'weak' && why !== 'embarrass') keep.row = row;
    // النقاط
    const bonus = [];
    if (result === 'goal') {
      k.streak++; k.goals++; k.bestStreak = Math.max(k.bestStreak, k.streak);
      bonus.push({ k: 'goal', n: CFG.PTS.goal, t: 'هدف' });
      if (row === 0 && col !== 1) bonus.push({ k: 'topCorner', n: CFG.PTS.topCorner, t: 'زاوية عليا' });
      else if (row === 0) bonus.push({ k: 'topMid', n: CFG.PTS.topMid, t: 'تحت العارضة' });
      else if (col !== 1) bonus.push({ k: 'lowCorner', n: CFG.PTS.lowCorner, t: 'زاوية' });
      if (perfect) bonus.push({ k: 'perfect', n: CFG.PTS.perfect, t: 'قوة مثالية' });
      if (panenka) bonus.push({ k: 'panenka', n: CFG.PTS.panenka, t: 'بانينكا' });
      if (k.streak >= 2) bonus.push({ k: 'streak', n: Math.min(CFG.PTS.streakMax, CFG.PTS.streak * (k.streak - 1)), t: `سلسلة ×${k.streak}` });
    } else k.streak = 0;
    const pts = this.sd ? 0 : bonus.reduce((a, b) => a + b.n, 0);
    k.pts += pts;
    k.hist.push({ zone, power, result });
    if (this.sd) k.sdRes.push(result === 'goal'); else k.res.push(result === 'goal');
    // المتوقعين
    const right = [];
    for (const [pid, g] of Object.entries(this.guesses || {})) {
      if (g === col) { const p = this.player(pid); if (p) { if (!this.sd) { p.pts += CFG.PTS.guess; p.guessPts += CFG.PTS.guess; } right.push(pid); } }
    }
    // التعليق
    let pool = LINES[result];
    if (timeout) pool = LINES.timeout.concat(pool);
    if (result === 'goal') {
      if (panenka) pool = LINES.panenka; else if (k.streak >= 3) pool = LINES.streak; else if (row === 0 && col !== 1) pool = LINES.topCorner; else if (perfect && this.rng() < 0.6) pool = LINES.perfect;
    } else if (result === 'save') {
      if (why === 'read') pool = LINES.read; else if (why === 'weak') pool = LINES.weak; else if (why === 'embarrass') pool = LINES.embarrass;
    }
    aim = this.fitAim(aim, col, row, result);
    this.shot = { pid: k.id, zone, col, row, power, aim, perfect, weak, strong, result, keep, panenka, bonus, pts, line: this.pick(pool), right, timeout, kick: this.kick, sd: !!this.sd, seed: Math.floor(this.rng() * 1e6) };
    this.phase = 'shot'; this.t = 0;
    this.emit({ k: 'shot', shot: this.shot });
  }

  // نقطة الوصول على المرمى متوافقة مع النتيجة (للتسديد الآلي ولضربات القائم)
  fitAim(aim, col, row, result) {
    const R = () => this.rng();
    let a = aim ? { ...aim } : { u: [0.13, 0.5, 0.87][col] + (R() - 0.5) * 0.12, v: [0.8, 0.26][row] + (R() - 0.5) * 0.14, c: (R() - 0.5) * 0.7 };
    if (result === 'over' && a.v <= 1) a.v = 1.12 + R() * 0.2;
    if (result === 'wide' && a.u >= 0 && a.u <= 1) { a.u = col === 0 ? -0.1 : col === 2 ? 1.1 : (R() < 0.5 ? -0.1 : 1.1); a.v = Math.min(a.v, 0.5); }
    if (result === 'post') {
      if (a.v > 0.955 || (!aim && row === 0 && (col === 1 || R() < 0.5))) a.v = 1;
      else a.u = a.u < 0.5 ? 0 : 1;
    }
    if (result === 'goal' || result === 'save') { a.u = clamp(a.u, 0.04, 0.96); a.v = clamp(a.v, 0.06, 0.94); }
    a.u = Math.round(a.u * 1000) / 1000; a.v = Math.round(a.v * 1000) / 1000; a.c = Math.round(a.c * 100) / 100;
    return a;
  }

  // ---------- بعد الركلة ----------
  advance() {
    if (this.sd) return this.advanceSD();
    this.turn++;
    if (this.turn < this.order.length) return this.beginTurn();
    this.turn = 0;
    if (this.kick < CFG.KICKS) {
      this.kick++;
      this.phase = 'between'; this.t = 0;
      this.emit({ k: 'between', kick: this.kick });
      return;
    }
    this.finishRegular();
  }
  ranked() { return this.players.filter(p => this.order.includes(p.id)).sort((a, b) => b.pts - a.pts || b.goals - a.goals || b.bestStreak - a.bestStreak); }
  finishRegular() {
    const r = this.ranked();
    if (r.length >= 2 && r[0].pts === r[1].pts) {
      const tied = r.filter(p => p.pts === r[0].pts).map(p => p.id);
      this.sd = { order: tied, turn: 0, round: 1, alive: tied.slice() };
      this.phase = 'sdIntro'; this.t = 0;
      this.emit({ k: 'sd', ids: tied });
      return;
    }
    this.end(r[0] ? r[0].id : null);
  }
  advanceSD() {
    const s = this.sd;
    s.turn++;
    if (s.turn < s.order.length) return this.beginTurn();
    // نهاية جولة الموت المفاجئ
    const scored = s.order.filter(id => { const p = this.player(id); return p && p.sdRes[p.sdRes.length - 1]; });
    let next = scored.length ? scored : s.order;
    if (next.length === 1) return this.end(next[0]);
    if (s.round >= CFG.SD_MAX) {
      next = next.slice().sort((a, b) => this.player(b).goals - this.player(a).goals || this.rng() - 0.5);
      return this.end(next[0]);
    }
    s.order = next; s.turn = 0; s.round++;
    this.phase = 'sdIntro'; this.t = 0;
    this.emit({ k: 'sd', ids: next, round: s.round });
  }
  end(championId) {
    this.champion = championId;
    this.phase = 'final'; this.t = 0;
    this.emit({ k: 'final', pid: championId });
  }
  standings() {
    const r = this.ranked();
    if (this.champion) { const i = r.findIndex(p => p.id === this.champion); if (i > 0) r.unshift(r.splice(i, 1)[0]); }
    return r;
  }

  // ---------- عرض الجوال ----------
  viewFor(id) {
    const p = this.player(id);
    const v = { ph: this.phase, kick: this.kick, kicks: CFG.KICKS, bots: this.bots, sd: !!this.sd };
    if (!p) return v;
    v.me = { name: p.name, color: p.color, pts: p.pts, goals: p.goals, streak: p.streak, res: p.res, spect: !!p.spect };
    if (this.phase === 'lobby') {
      v.taken = this.players.filter(q => q.id !== id && !q.bot).map(q => q.color);
      v.n = this.players.length;
      return v;
    }
    const k = this.kicker();
    if (k) { v.kicker = { id: k.id, name: k.name, color: k.color }; v.mine = k.id === id; }
    if (this.phase === 'aim') {
      v.left = Math.max(0, Math.ceil(CFG.AIM_T - this.t));
      if (v.mine) { v.speed = meterSpeed(this.kick); v.golds = [goldZone(0, this.kick), goldZone(1, this.kick)]; }
    }
    if (this.phase === 'aim' || this.phase === 'turn') v.guess = this.guesses && id in this.guesses ? this.guesses[id] : null;
    if (this.phase === 'shot' && this.shot) {
      const s = this.shot;
      v.shot = { result: s.result, pts: s.pts, line: s.line, mine: s.pid === id, bonus: s.bonus.map(b => b.t + ' +' + b.n), right: s.right.includes(id), guessed: this.guesses && id in this.guesses, col: s.col, zone: s.zone };
    }
    if (this.phase === 'final' || this.phase === 'between' || this.phase === 'sdIntro') {
      const st = this.standings();
      v.rank = st.findIndex(q => q.id === id) + 1;
      v.top = st.slice(0, 3).map(q => ({ name: q.name, pts: q.pts }));
      v.champ = this.champion === id;
      if (this.sd) v.inSd = this.sd.order.includes(id);
    }
    return v;
  }
}
