// قال الشايب — منطق اللعبة (يشتغل على التلفزيون)

// kind: motion = يحتاج حساسات الجوال، screen = على الشاشة، still = لا تتحرك
export const COMMANDS = [
  { id: 'shake',   n: 'هزّوا الجوال!',            icon: '📳', kind: 'motion' },
  { id: 'flip',    n: 'اقلبوا الجوال على وجهه!',   icon: '🙃', kind: 'motion' },
  { id: 'upright', n: 'وقّفوا الجوال قدام وجيهكم!', icon: '📱', kind: 'motion' },
  { id: 'tiltR',   n: 'ميّلوا الجوال يمين!',       icon: '👉', kind: 'motion' },
  { id: 'tiltL',   n: 'ميّلوا الجوال يسار!',       icon: '👈', kind: 'motion' },
  { id: 'spin',    n: 'لفّوا الجوال دورة!',        icon: '🔄', kind: 'motion' },
  { id: 'jump',    n: 'انقزوا والجوال بيدكم!',     icon: '🦘', kind: 'motion' },
  { id: 'tap7',    n: 'اضغطوا ٧ مرات بسرعة!',      icon: '👆', kind: 'screen' },
  { id: 'red',     n: 'اضغطوا الأحمر!',            icon: '🔴', kind: 'screen', color: 'red' },
  { id: 'green',   n: 'اضغطوا الأخضر!',            icon: '🟢', kind: 'screen', color: 'green' },
  { id: 'blue',    n: 'اضغطوا الأزرق!',            icon: '🔵', kind: 'screen', color: 'blue' },
  { id: 'yellow',  n: 'اضغطوا الأصفر!',            icon: '🟡', kind: 'screen', color: 'yellow' },
  { id: 'freeze',  n: 'تجمّدوا! لا أحد يتحرك',     icon: '🗿', kind: 'still' },
];
export const COLORS = ['#e63946', '#f4b400', '#2a9d8f', '#4361ee', '#f77f00', '#9b5de5', '#06d6a0', '#ff70a6'];
export const MAX_PLAYERS = 8;

export class Game {
  constructor(opts = {}) {
    this.rng = opts.rng || Math.random;
    this.players = [];
    this.phase = 'lobby';
    this.round = 0;
    this.fx = [];
    this.cmd = null;
    this.outOrder = [];
  }
  rand(a, b) { return a + this.rng() * (b - a); }
  pick(a) { return a[Math.floor(this.rng() * a.length)]; }
  emit(f) { this.fx.push(f); }
  takeFx() { const f = this.fx; this.fx = []; return f; }
  player(id) { return this.players.find(p => p.id === id); }
  connected() { return this.players.filter(p => p.connected); }
  alive() { return this.players.filter(p => p.alive && p.connected); }

  addPlayer(id, name) {
    name = String(name || '').trim().slice(0, 12) || 'لاعب';
    let p = this.player(id);
    if (p) { p.connected = true; p.name = name; }
    else {
      if (this.players.length >= MAX_PLAYERS) {
        const gone = this.players.find(q => !q.connected);
        if (!gone) return null;
        this.players.splice(this.players.indexOf(gone), 1);
      }
      const used = new Set(this.players.map(q => q.color));
      p = { id, name, color: COLORS.find(c => !used.has(c)) || COLORS[0], connected: true,
        alive: this.phase === 'lobby', score: 0, rounds: 0, sensors: true };
      this.players.push(p);
    }
    this.emit({ k: 'join', pid: id });
    return p;
  }
  setDisconnected(id) {
    const p = this.player(id);
    if (!p) return;
    if (this.phase === 'lobby') this.players.splice(this.players.indexOf(p), 1);
    else { p.connected = false; if (p.alive) { p.alive = false; this.outOrder.push(p.id); } }
    this.emit({ k: 'leave', pid: id });
  }
  setSensors(id, ok) { const p = this.player(id); if (p) p.sensors = !!ok; }

  startGame() {
    if (!this.connected().length) return false;
    this.players = this.players.filter(p => p.connected);
    this.players.forEach(p => { p.alive = true; p.score = 0; p.rounds = 0; });
    this.round = 0;
    this.outOrder = [];
    this.lastCmd = null;
    this.phase = 'intro';
    this.timer = 4;
    this.emit({ k: 'intro' });
    return true;
  }

  windowFor(round) { return Math.max(1.9, 4.2 - round * 0.13); }

  nextCommand() {
    this.round++;
    const pool = COMMANDS.filter(c => c.id !== this.lastCmd);
    let c = this.pick(pool);
    // الألوان كثيرة: نقلل احتمالها
    if (c.color && this.rng() < 0.5) c = this.pick(pool.filter(x => !x.color));
    let forcedTrap = null;
    if (this._force && this._force.length) { const f = this._force.shift(); c = COMMANDS.find(x => x.id === f.id); forcedTrap = !!f.trap; }
    this.lastCmd = c.id;
    const trapChance = this.round <= 2 ? 0 : Math.min(0.38, 0.18 + this.round * 0.012);
    const trap = forcedTrap !== null ? forcedTrap : c.kind !== 'still' && this.rng() < trapChance;
    const win = this.windowFor(this.round);
    const T = trap ? Math.max(1.8, win * 0.8) : c.kind === 'still' ? win + 0.8 : win;
    this.cmd = { id: c.id, n: c.n, icon: c.icon, kind: c.kind, color: c.color || null, trap, said: !trap,
      seq: this.round, T, left: T, resp: {}, order: [], colorsOrder: shuffle(['red', 'green', 'blue', 'yellow'], this.rng) };
    this.phase = 'command';
    this.emit({ k: 'command', trap });
  }

  // الجوال يبلّغ: done (نفّذ) أو fail (غلط/تحرك)
  report(pid, seq, kind) {
    const p = this.player(pid), c = this.cmd;
    if (this.phase !== 'command' || !p || !p.alive || !c || c.seq !== seq || c.resp[pid]) return;
    if (kind === 'done') {
      if (c.trap) c.resp[pid] = 'fail';
      else if (c.kind === 'still') return;
      else { c.resp[pid] = 'ok'; c.order.push(pid); }
    } else if (kind === 'fail') c.resp[pid] = 'fail';
    else return;
    this.emit({ k: c.resp[pid] === 'ok' ? 'ok' : 'bad', pid });
    // إذا الكل ردّ في الأوامر العادية نختصر الوقت
    const al = this.alive();
    if (!c.trap && c.kind !== 'still' && al.every(q => c.resp[q.id])) c.left = Math.min(c.left, 0.35);
  }

  tick(dt) {
    if (this.phase === 'intro') {
      this.timer -= dt;
      if (this.timer <= 0) this.nextCommand();
      return;
    }
    if (this.phase === 'command') {
      this.cmd.left -= dt;
      if (this.cmd.left <= 0) this.judge();
      return;
    }
    if (this.phase === 'judge') {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.alive().length <= (this.soloMode ? 0 : 1)) this.finish();
        else this.nextCommand();
      }
    }
  }

  judge() {
    const c = this.cmd;
    const al = this.alive();
    const passed = [], failed = [];
    for (const p of al) {
      const r = c.resp[p.id];
      const ok = c.trap ? r !== 'fail' : c.kind === 'still' ? r !== 'fail' : r === 'ok';
      (ok ? passed : failed).push(p);
    }
    // إذا الكل غلط ما أحد يطلع (إلا لو لاعب واحد)
    const everyoneFailed = failed.length === al.length && al.length > 1;
    if (!everyoneFailed) {
      failed.forEach(p => { p.alive = false; this.outOrder.push(p.id); });
    }
    passed.forEach(p => {
      p.rounds++;
      const rank = c.order.indexOf(p.id);
      p.score += 10 + (rank === 0 ? 6 : rank === 1 ? 3 : rank === 2 ? 1 : 0) + (c.trap ? 4 : 0);
    });
    this.last = { passed: passed.map(p => p.id), failed: failed.map(p => p.id), saved: everyoneFailed, trap: c.trap, cmd: c.id };
    this.soloMode = this.players.length === 1;
    this.phase = 'judge';
    this.timer = failed.length && !everyoneFailed ? 2.4 : 1.4;
    this.emit({ k: 'judge', ...this.last });
  }

  finish() {
    this.phase = 'final';
    this.emit({ k: 'final' });
  }

  standings() {
    // الفائز = آخر واحد بقى، بعدين حسب ترتيب الخروج (الأخير أفضل)، وبعدين النقاط
    const outRank = id => { const i = this.outOrder.indexOf(id); return i < 0 ? 1e6 : i; };
    return this.players.slice().sort((a, b) => outRank(b.id) - outRank(a.id) || b.score - a.score);
  }

  next() {
    if (this.phase === 'final') {
      this.phase = 'lobby';
      this.players = this.players.filter(p => p.connected);
      this.players.forEach(p => { p.alive = true; });
      this.cmd = null;
      this.emit({ k: 'lobby' });
    }
  }

  viewFor(pid) {
    const p = this.player(pid), c = this.cmd;
    const v = { phase: this.phase, me: p ? { name: p.name, color: p.color, score: p.score, alive: p.alive } : null,
      alive: this.alive().length, total: this.players.length, round: this.round };
    if (c && (this.phase === 'command' || this.phase === 'judge')) {
      v.cmd = { seq: c.seq, id: c.id, n: c.n, icon: c.icon, kind: c.kind, color: c.color, said: c.said, colors: c.colorsOrder,
        resp: c.resp[pid] || null };
    }
    if (this.phase === 'judge' && this.last) v.result = this.last.passed.includes(pid) ? 'pass' : this.last.failed.includes(pid) ? (this.last.saved ? 'saved' : 'out') : null;
    if (this.phase === 'final') v.rank = this.standings().findIndex(q => q.id === pid) + 1;
    return v;
  }
}

function shuffle(a, rng) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
