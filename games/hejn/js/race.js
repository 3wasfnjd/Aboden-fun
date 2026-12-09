// سباق الهجن — منطق السباق (يشتغل على التلفزيون)

export const RACES = [
  { id: 'free',    n: 'الشوط الأول',  sub: 'ضغط حر — الأسرع يوصل أول', stamina: false, signals: false, len: 1 },
  { id: 'stamina', n: 'الشوط الثاني', sub: 'التحمّل — لا تهلك هجينك، ريّحه وقت التعب', stamina: true, signals: false, len: 1 },
  { id: 'signal',  n: 'الشوط الثالث', sub: 'الطاسة — اضغط الزر الذهبي أول ما يلمع', stamina: false, signals: true, len: 1 },
  { id: 'final',   n: 'الشوط النهائي', sub: 'كل شي مع بعض: تحمّل وطاسة', stamina: true, signals: true, len: 1.3 },
];
export const COLORS = ['#e63946', '#f4b400', '#2a9d8f', '#4361ee', '#f77f00', '#9b5de5', '#06d6a0', '#ff70a6'];
export const POINTS = [10, 7, 5, 4, 3, 2, 1, 1];
export const MAX_PLAYERS = 8;
export const COAT_IDS = ['majhum', 'wadha', 'shagha', 'afra', 'shaala', 'safra', 'hamra'];

const K = 0.03;          // دفعة كل ضغطة
const VMAX = 0.13;       // السرعة القصوى (كل ما زادت السرعة قلّت فايدة الضغطة)
const DAMP = 2.2;        // تباطؤ طبيعي
const RATE = 14;         // أقصى ضغطات بالثانية (ضد الغش)

export class Derby {
  constructor(opts = {}) {
    this.rng = opts.rng || Math.random;
    this.players = [];
    this.phase = 'lobby';
    this.raceIdx = 0;
    this.runners = [];
    this.fx = [];
    this.t = 0;
  }
  rand(a, b) { return a + this.rng() * (b - a); }
  emit(f) { this.fx.push(f); }
  takeFx() { const f = this.fx; this.fx = []; return f; }
  get race() { return RACES[this.raceIdx]; }
  connected() { return this.players.filter(p => p.connected); }
  player(id) { return this.players.find(p => p.id === id); }
  runner(id) { return this.runners.find(r => r.pid === id); }

  addPlayer(id, name) {
    name = String(name || '').trim().slice(0, 12) || 'هجّان';
    let p = this.player(id);
    if (p) { p.connected = true; p.name = name; }
    else {
      if (this.players.length >= MAX_PLAYERS) {
        const gone = this.players.find(q => !q.connected);
        if (!gone) return null;
        this.players.splice(this.players.indexOf(gone), 1);
      }
      const used = new Set(this.players.map(q => q.color));
      p = { id, name, color: COLORS.find(c => !used.has(c)) || COLORS[0], connected: true, score: 0, wins: 0,
        coat: COAT_IDS[(this.players.length * 3 + 4) % COAT_IDS.length], num: 0 };
      this.players.push(p);
    }
    this.emit({ k: 'join', pid: id });
    return p;
  }
  setCoat(id, coat) {
    const p = this.player(id);
    if (!p || !COAT_IDS.includes(coat) || (this.phase !== 'lobby' && this.phase !== 'final')) return;
    p.coat = coat;
    this.emit({ k: 'coat', pid: id });
  }
  setDisconnected(id) {
    const p = this.player(id);
    if (!p) return;
    if (this.phase === 'lobby') this.players.splice(this.players.indexOf(p), 1);
    else p.connected = false;
    this.emit({ k: 'leave', pid: id });
  }

  startGame() {
    if (!this.connected().length) return false;
    this.players = this.players.filter(p => p.connected);
    this.players.forEach((p, i) => { p.score = 0; p.wins = 0; p.num = i + 1; });
    this.startRace(0);
    return true;
  }

  startRace(i) {
    this.raceIdx = i;
    this.runners = this.connected().map((p, lane) => ({
      pid: p.id, lane, x: 0, v: 0, stam: 1, stun: 0, fin: null, place: 0, bucket: RATE, taps: 0, pts: 0, gait: 0,
    }));
    this.finished = [];
    this.t = 0;
    this.introT = 6;
    this.signal = { on: false, t: 0, next: this.rand(4, 6.5), winner: null };
    this.endT = null;
    this.leader = null;
    this.phase = 'intro';
    this.emit({ k: 'intro', race: i });
  }

  tick(dt) {
    if (this.phase === 'intro') {
      const before = Math.ceil(this.introT);
      this.introT -= dt;
      const now = Math.ceil(this.introT);
      if (now !== before && now <= 3 && now > 0) this.emit({ k: 'count', n: now });
      if (this.introT <= 0) { this.phase = 'race'; this.emit({ k: 'go' }); }
      return;
    }
    if (this.phase === 'result') {
      this.resultT -= dt;
      if (this.resultT <= 0) this.next();
      return;
    }
    if (this.phase !== 'race') return;
    this.t += dt;
    const R = this.race;

    // الطاسة
    if (R.signals) {
      const s = this.signal;
      if (s.on) {
        s.t -= dt;
        if (s.t <= 0) { s.on = false; s.next = this.rand(3.5, 6); this.emit({ k: 'signalOff' }); }
      } else if (!this.finished.length) {
        s.next -= dt;
        if (s.next <= 0) { s.on = true; s.t = 1.4; s.winner = null; this.emit({ k: 'signal' }); }
      }
    }

    for (const r of this.runners) {
      r.bucket = Math.min(RATE, r.bucket + RATE * dt);
      r.stun = Math.max(0, r.stun - dt);
      if (R.stamina) r.stam = Math.min(1, r.stam + dt * (r.stun > 0 ? 0.5 : 0.32));
      r.v *= Math.exp(-DAMP * dt);
      if (r.fin === null) {
        r.x += (r.v * dt) / R.len;
        if (r.x >= 1) {
          r.x = 1;
          r.fin = this.t;
          this.finished.push(r);
          r.place = this.finished.length;
          this.emit({ k: 'finish', pid: r.pid, place: r.place });
          if (r.place === 1) this.endT = this.t + 9;
        }
      } else r.x += (r.v * dt) / R.len * 0.3;
      r.gait += r.v * dt * 26;
    }

    // المتصدر
    const lead = this.runners.filter(r => r.fin === null).sort((a, b) => b.x - a.x)[0];
    if (lead && lead.x > 0.08 && this.leader !== lead.pid && !this.finished.length) {
      const second = this.runners.filter(r => r !== lead && r.fin === null).sort((a, b) => b.x - a.x)[0];
      if (!second || lead.x - second.x > 0.01) { this.leader = lead.pid; this.emit({ k: 'lead', pid: lead.pid }); }
    }

    const allDone = this.runners.every(r => r.fin !== null || !this.isOn(r.pid));
    if (allDone || (this.endT !== null && this.t >= this.endT) || this.t > 75) this.endRace();
  }

  isOn(pid) { const p = this.player(pid); return !!(p && p.connected); }

  tap(pid, n = 1) {
    const r = this.runner(pid);
    if (this.phase !== 'race' || !r || r.fin !== null || r.stun > 0) return;
    n = Math.min(n | 0, Math.floor(r.bucket));
    if (n <= 0) return;
    r.bucket -= n;
    r.taps += n;
    const R = this.race;
    for (let i = 0; i < n; i++) {
      if (R.stamina) {
        r.v += K * (0.45 + 0.55 * r.stam) * Math.max(0, 1 - r.v / VMAX);
        r.stam -= 0.03;
        if (r.stam <= 0) {
          r.stam = 0.3;
          r.stun = 1.4;
          r.v *= 0.25;
          this.emit({ k: 'stumble', pid });
          return;
        }
      } else r.v += K * Math.max(0, 1 - r.v / VMAX);
    }
  }

  grab(pid) {
    const r = this.runner(pid);
    if (this.phase !== 'race' || !r || r.fin !== null || !this.race.signals) return;
    const s = this.signal;
    if (s.on && !s.winner) {
      s.winner = pid;
      s.on = false;
      s.next = this.rand(3.5, 6);
      r.v += 0.16;
      r.stun = 0;
      this.emit({ k: 'boost', pid });
    } else if (!s.on) {
      r.stun = Math.max(r.stun, 1.0);
      r.v *= 0.5;
      this.emit({ k: 'early', pid });
    }
  }

  endRace() {
    const rest = this.runners.filter(r => r.fin === null).sort((a, b) => b.x - a.x);
    rest.forEach(r => { r.place = this.finished.length + 1; this.finished.push(r); });
    for (const r of this.finished) {
      r.pts = POINTS[r.place - 1] || 0;
      const p = this.player(r.pid);
      if (p) { p.score += r.pts; if (r.place === 1) p.wins++; }
    }
    this.signal.on = false;
    this.phase = 'result';
    this.resultT = 11;
    this.emit({ k: 'result' });
  }

  standings() { return this.players.slice().sort((a, b) => b.score - a.score || b.wins - a.wins); }

  next() {
    if (this.phase === 'result') {
      if (this.raceIdx < RACES.length - 1) this.startRace(this.raceIdx + 1);
      else { this.phase = 'final'; this.emit({ k: 'final' }); }
    } else if (this.phase === 'final') {
      this.phase = 'lobby';
      this.runners = [];
      this.players = this.players.filter(p => p.connected);
      this.emit({ k: 'lobby' });
    }
  }

  home() {
    if (this.phase === 'lobby') return;
    this.phase = 'lobby';
    this.runners = [];
    this.players = this.players.filter(p => p.connected);
    this.emit({ k: 'lobby' });
  }

  viewFor(pid) {
    const p = this.player(pid), r = this.runner(pid);
    const v = {
      phase: this.phase, race: this.raceIdx, me: p ? { name: p.name, color: p.color, score: p.score, coat: p.coat } : null,
      count: this.phase === 'intro' ? Math.ceil(this.introT) : 0,
      stamina: this.race ? this.race.stamina : false, signals: this.race ? this.race.signals : false,
      signal: !!(this.signal && this.signal.on),
    };
    if (r) {
      const order = this.runners.slice().sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.x - a.x);
      v.place = r.fin !== null ? r.place : order.indexOf(r) + 1;
      v.of = this.runners.length;
      v.stam = Math.round(r.stam * 100) / 100;
      v.stun = r.stun > 0;
      v.fin = r.fin !== null;
      v.pts = r.pts;
    }
    if (this.phase === 'final') v.rank = this.standings().findIndex(q => q.id === pid) + 1;
    return v;
  }
}
