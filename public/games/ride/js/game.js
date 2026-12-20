// سباق الجسور — منطق اللعبة (بدون رسم) يشتغل في المتصفح وفي Node للاختبار

export const CFG = {
  PPU: 58,            // بكسل لكل وحدة عند تكبير ١
  VMAX: 11, ACC: 8.5, BRAKE: 16, BOOST_V: 16.5, BOOST_T: 1.5,
  TURN: 2.6, GRIP: 9, DRIFT_GRIP: 2.0, CAR_R: 0.78,
  NITRO_FILL: 16, NITRO_TAP: 0.05, NITRO_T: 1.8,
  JUMP_V: 6.4, GRAV: 22, JUMP_CD: 1.1,
  FALL_T: 1.35, GHOST_T: 1.7,
  RACES: 3, INTRO: 3.4, COUNT: 3.2, AFTER_FIRST: 12, RACE_MAX: 210, RESULTS: 6.5,
  MAX_PLAYERS: 8, POINTS: [10, 8, 6, 5, 4, 3, 2, 1],
};

export const COLORS = [
  { id: 'blue', n: 'أزرق', c: '#2fa8ff' }, { id: 'red', n: 'أحمر', c: '#ff3b3b' },
  { id: 'yellow', n: 'أصفر', c: '#ffd23a' }, { id: 'green', n: 'أخضر', c: '#3ddc5a' },
  { id: 'orange', n: 'برتقالي', c: '#ff8a1f' }, { id: 'purple', n: 'بنفسجي', c: '#a259ff' },
  { id: 'pink', n: 'وردي', c: '#ff4fa3' }, { id: 'cyan', n: 'تركوازي', c: '#2fe0d0' },
];

export const TRACK_NAMES = [
  { n: 'جسر الغروب', tint: 'sunset' }, { n: 'أبراج الضباب', tint: 'mist' }, { n: 'وادي الذهب', tint: 'gold' },
  { n: 'ممر الصدى', tint: 'mist' }, { n: 'حافة الريح', tint: 'sunset' },
];

const BOT_NAMES = ['زعيم', 'برق', 'صاروخ', 'فلتة', 'دعسة', 'طيارة', 'نمر', 'عاصفة'];

// ---------- أدوات ----------
export function rngOf(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const len = (x, y) => Math.hypot(x, y);
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// أنواع الأرضية: wall = حواف آمنة (ما تطيح)
export const KIND = {
  stone: { wall: true, w: 9 }, rope: { wall: true, w: 6.2 }, plank: { wall: false, w: 4.8 },
  pipe: { wall: true, w: 8.6 }, ramp: { wall: false, w: 5.2 }, gap: { wall: false, w: 5.2, hole: true },
};

// ---------- المضمار ----------
export const DS = 0.5;
export function buildTrack(seed) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const t = tryTrack(seed + attempt * 7919);
    if (t) return t;
  }
  throw new Error('track');
}

function tryTrack(seed) {
  const R = rngOf(seed);
  const xs = [], ys = [], ws = [], ks = [], hs = [];
  let x = 0, y = 0, h = -Math.PI / 2;
  const H0 = -Math.PI / 2;
  const barrels = [], helis = [], pads = [], checks = [];
  const push = (kind, w) => { xs.push(x); ys.push(y); ws.push(w); ks.push(kind); hs.push(h); };
  const ok = (w) => {
    const n = xs.length; const minBack = Math.round(36 / DS);
    for (let i = 0; i < n - minBack; i += 2) {
      const d = len(xs[i] - x, ys[i] - y);
      if (d < (ws[i] + w) / 2 + 7) return false;
    }
    return true;
  };
  // قطعة: طول + انحناء متغير ناعم
  const seg = (kind, L, curv, wOverride) => {
    const w0 = wOverride || KIND[kind].w;
    const steps = Math.round(L * (kind === 'ramp' || kind === 'gap' ? 1 : 1.3) / DS);
    const ph = R() * 6.28, f = 0.6 + R() * 1.2, side = R() < 0.5 ? -1 : 1;
    for (let i = 0; i < steps; i++) {
      const u = i / steps;
      let k = curv * side * Math.sin(ph + u * f * Math.PI * 2);
      // يرجع للاتجاه العام لفوق عشان ما يلف على نفسه
      const off = wrapA(h - H0);
      if (Math.abs(off) > 1.25) k -= Math.sign(off) * 0.05;
      h += k * DS;
      // انتقال ناعم للعرض بين القطع
      const prevW = ws.length ? ws[ws.length - 1] : w0;
      const w = prevW + clamp(w0 - prevW, -0.12, 0.12);
      x += Math.cos(h) * DS; y += Math.sin(h) * DS;
      if (!ok(w)) return false;
      push(kind, w);
    }
    return true;
  };
  const sNow = () => xs.length * DS;
  // البداية
  if (!seg('stone', 20, 0)) return null;
  const startS = 13;
  const pool = ['rope', 'plank', 'jump', 'pipe', 'barrels', 'heli', 'boost', 'rope', 'plank', 'jump'];
  // ترتيب عشوائي بدون تكرار متتالي
  const plan = [];
  let lastP = '';
  const order = ['rope', 'jump', 'barrels', 'pipe', 'plank', 'heli', 'boost', 'jump', 'rope', 'barrels', 'plank', 'heli', 'jump'];
  // نخلط بلطف
  for (let i = 0; i < order.length; i++) { const j = Math.min(order.length - 1, i + Math.floor(R() * 3)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const p of order) { if (p === lastP) continue; plan.push(p); lastP = p; }
  void pool;
  let ci = 0;
  for (const p of plan) {
    if (ci++ % 2 === 0) checks.push(sNow() + 1);
    if (p === 'rope') { if (!seg('rope', 34 + R() * 16, 0.07)) return null; }
    else if (p === 'plank') { if (!seg('plank', 26 + R() * 12, 0.045)) return null; }
    else if (p === 'pipe') { if (!seg('pipe', 36 + R() * 14, 0.085)) return null; }
    else if (p === 'boost') {
      const s0 = sNow();
      if (!seg('plank', 30, 0.035, 5.4)) return null;
      for (let k = 0; k < 3; k++) pads.push({ s: s0 + 6 + k * 9, lat: (k % 2 ? 1 : -1) * 0.9 * (R() < 0.5 ? 1 : -1) });
    } else if (p === 'jump') {
      if (!seg('plank', 9, 0.01, 5.2)) return null;
      if (!seg('ramp', 3, 0)) return null;
      if (!seg('gap', 5, 0)) return null;
      if (!seg('plank', 10, 0.01, 5.2)) return null;
    } else if (p === 'barrels') {
      const s0 = sNow();
      if (!seg('rope', 46 + R() * 10, 0.04, 6.6)) return null;
      barrels.push({ s0: s0 + 4, s1: sNow() - 2 });
    } else if (p === 'heli') {
      const s0 = sNow();
      if (!seg('plank', 44, 0.03, 7.2)) return null;
      helis.push({ s0: s0 + 6, s1: sNow() - 4 });
    }
  }
  checks.push(sNow() + 1);
  const finishS = sNow() + 8;
  if (!seg('stone', 26, 0)) return null;
  const N = xs.length;
  // مماسات ناعمة
  const tx = new Float32Array(N), ty = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 2), b = Math.min(N - 1, i + 2);
    const dx = xs[b] - xs[a], dy = ys[b] - ys[a], d = len(dx, dy) || 1;
    tx[i] = dx / d; ty[i] = dy / d;
  }
  return {
    seed, N, DS, x: Float32Array.from(xs), y: Float32Array.from(ys), w: Float32Array.from(ws), k: ks, tx, ty,
    length: N * DS, startS, finishS, barrels, helis, pads, checks,
  };
}

export function sampleAt(tr, s) {
  const f = clamp(s / tr.DS, 0, tr.N - 1.001), i = Math.floor(f), u = f - i;
  const j = Math.min(tr.N - 1, i + 1);
  return {
    i, x: tr.x[i] + (tr.x[j] - tr.x[i]) * u, y: tr.y[i] + (tr.y[j] - tr.y[i]) * u,
    tx: tr.tx[i] + (tr.tx[j] - tr.tx[i]) * u, ty: tr.ty[i] + (tr.ty[j] - tr.ty[i]) * u, w: tr.w[i], k: tr.k[i],
  };
}
export function pointAt(tr, s, lat) {
  const p = sampleAt(tr, s); const d = len(p.tx, p.ty) || 1; const nx = -p.ty / d, ny = p.tx / d;
  return { x: p.x + nx * lat, y: p.y + ny * lat, a: Math.atan2(p.ty, p.tx), p };
}
// أقرب نقطة على المضمار مع تلميح للبحث المحلي
export function project(tr, x, y, hint) {
  let best = hint ?? 0, bd = 1e18;
  const lo = hint == null ? 0 : Math.max(0, hint - 30), hi = hint == null ? tr.N - 1 : Math.min(tr.N - 1, hint + 40);
  for (let i = lo; i <= hi; i++) { const d = (tr.x[i] - x) ** 2 + (tr.y[i] - y) ** 2; if (d < bd) { bd = d; best = i; } }
  const i = best, nx = -tr.ty[i], ny = tr.tx[i];
  const dx = x - tr.x[i], dy = y - tr.y[i];
  const along = dx * tr.tx[i] + dy * tr.ty[i];
  return { i, s: i * tr.DS + along, lat: dx * nx + dy * ny, w: tr.w[i], k: tr.k[i] };
}

// ---------- اللعبة ----------
export class Race {
  constructor(opts = {}) {
    this.rng = opts.rng || Math.random;
    this.players = []; this.cars = []; this.fx = [];
    this.phase = 'lobby'; this.t = 0; this.race = 0; this.bots = 0;
    this.track = null; this.cam = { s: 0, zoom: 1, a: -Math.PI / 2, x: 0, y: 0 };
    this.barrels = []; this.helis = [];
    this.results = []; this.trackName = null;
  }
  emit(f) { this.fx.push(f); }
  takeFx() { const f = this.fx; this.fx = []; return f; }
  player(id) { return this.players.find(p => p.id === id); }
  car(id) { return this.cars.find(c => c.pid === id); }

  // ---- اللاعبين ----
  freeColor() { return (COLORS.find(c => !this.players.some(p => p.color === c.id)) || COLORS[0]).id; }
  addPlayer(id, name) {
    const ex = this.player(id);
    if (ex) { ex.connected = true; if (name) ex.name = name; this.emit({ k: 'join', pid: id }); return true; }
    const humans = this.players.filter(p => !p.bot);
    if (humans.length >= CFG.MAX_PLAYERS) return false;
    // لو مليانة بوتات نشيل بوت
    if (this.players.length >= CFG.MAX_PLAYERS) { const b = this.players.findLast(p => p.bot); if (b) this.removePlayer(b.id); else return false; }
    this.players.push({ id, name: String(name || 'لاعب').slice(0, 12), color: this.freeColor(), pts: 0, connected: true, bot: false, assist: true, spect: this.phase !== 'lobby' });
    this.emit({ k: 'join', pid: id });
    return true;
  }
  removePlayer(id) { this.players = this.players.filter(p => p.id !== id); this.cars = this.cars.filter(c => c.pid !== id); }
  setDisconnected(id) { const p = this.player(id); if (!p) return; if (this.phase === 'lobby') this.removePlayer(id); else p.connected = false; }
  setColor(id, c) {
    const p = this.player(id); if (!p || !COLORS.some(x => x.id === c)) return;
    const other = this.players.find(q => q.color === c && q.id !== id);
    if (other && !other.bot) return;
    if (other) other.color = p.color;
    p.color = c;
  }
  setBots(n) {
    if (this.phase !== 'lobby') return;
    n = clamp(n, 0, CFG.MAX_PLAYERS - this.players.filter(p => !p.bot).length);
    let bots = this.players.filter(p => p.bot);
    while (bots.length > n) { this.removePlayer(bots.pop().id); }
    let i = 0;
    while (this.players.filter(p => p.bot).length < n) {
      const id = 'bot' + (++i) + '_' + Math.floor(this.rng() * 1e6);
      const used = new Set(this.players.map(p => p.name));
      const nm = BOT_NAMES.find(b => !used.has('🤖 ' + b)) || 'بوت';
      this.players.push({ id, name: '🤖 ' + nm, color: this.freeColor(), pts: 0, connected: true, bot: true, skill: 0.75 + this.rng() * 0.25 });
    }
    this.bots = n;
  }

  // ---- التحكم ----
  input(id, steer, brake) { const c = this.car(id); if (!c) return; c.tin = clamp(+steer || 0, -1, 1); c.brake = !!brake; }
  // زر التيربو: يتعبّى مع الوقت ويعطي دفعة قوية
  nitro(id) {
    const c = this.car(id); if (!c || this.phase !== 'race' || c.fin || c.nitro < 1) return false;
    // لو السيارة دايخة أو طايحة نخزّن الضغطة وتنطلق أول ما ترجع
    if (c.fall > 0 || c.stun > 0) { c.nitroQ = true; return false; }
    c.nitroQ = false;
    c.nitro = 0; c.boost = CFG.NITRO_T; c.ram = CFG.NITRO_T;
    this.emit({ k: 'nitro', pid: c.pid });
    return true;
  }
  // ضغط متكرر يعبّي التيربو (حد أعلى للسرعة عشان ما ينغش)
  tap(id, n) {
    const c = this.car(id); if (!c || this.phase !== 'race' || c.fall > 0 || c.fin || c.ram > 0) return;
    n = clamp(Math.floor(+n || 0), 0, 3);
    const now = this.t; c.tapWin = c.tapWin || { t: now, n: 0 };
    if (now - c.tapWin.t > 1) c.tapWin = { t: now, n: 0 };
    n = Math.min(n, 13 - c.tapWin.n); if (n <= 0) return;
    c.tapWin.n += n;
    c.nitro = Math.min(1, (c.nitro || 0) + n * CFG.NITRO_TAP);
  }
  // مساعدة القيادة: السيارة تمشي مع المسار، والتحكم يحدد مكانها يمين/يسار الطريق
  setAssist(id, on) { const p = this.player(id); if (!p) return; p.assist = !!on; const c = this.car(id); if (c) c.assist = !!on; }
  jump(id) {
    const c = this.car(id); if (!c || this.phase !== 'race' || c.fall > 0 || c.fin) return;
    if (c.z <= 0 && c.jcd <= 0 && c.stun <= 0) { c.vz = CFG.JUMP_V; c.z = 0.001; c.jcd = CFG.JUMP_CD; this.emit({ k: 'jump', pid: c.pid }); }
  }

  // ---- المراحل ----
  startGame() {
    if (this.phase !== 'lobby' && this.phase !== 'final') return;
    if (!this.players.length) return;
    this.players.forEach(p => { p.pts = 0; p.spect = false; });
    this.race = 0; this.startRace();
  }
  home() { this.phase = 'lobby'; this.cars = []; this.track = null; this.players = this.players.filter(p => p.bot || p.connected); this.players.forEach(p => { p.pts = 0; p.spect = false; }); this.emit({ k: 'home' }); }
  next() { if (this.phase === 'final') this.startGame(); else if (this.phase === 'results') this.afterResults(); }

  startRace() {
    this.race++;
    this.players.forEach(p => { p.spect = false; });
    const seed = Math.floor(this.rng() * 1e9);
    this.track = buildTrack(seed);
    this.trackName = TRACK_NAMES[(seed >>> 3) % TRACK_NAMES.length];
    this.barrels = []; this.helis = this.track.helis.map(z => ({ z, st: 'idle', t: 0, s: z.s0, lat: 0, alt: 3, cd: 2 }));
    this.barrelCd = 0;
    // الشبكة
    const ps = this.players.slice();
    for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [ps[i], ps[j]] = [ps[j], ps[i]]; }
    // اللي نقاطه أقل يبدأ قدام
    ps.sort((a, b) => a.pts - b.pts);
    this.cars = ps.map((p, idx) => {
      const row = Math.floor(idx / 3), col = idx % 3;
      const s = this.track.startS - 2.2 - row * 2.6, lat = (col - 1) * 2.4 + (row % 2 ? 0.6 : 0);
      const P = pointAt(this.track, s, lat);
      return {
        pid: p.id, bot: p.bot, skill: p.skill || 1, x: P.x, y: P.y, h: P.a, vx: 0, vy: 0, z: 0, vz: 0,
        tin: 0, st: 0, brake: false, jcd: 0, stun: 0, spin: 0, boost: 0, fall: 0, ghost: 0,
        ti: P.p.i, s, lat, safeS: s, fin: 0, finT: 0, lagT: 0, place: idx + 1, onKind: 'stone', drift: 0,
        nitro: 0.35, ram: 0, blat: 0, bt: 0, wob: this.rng() * 6.28, assist: true, aLat: lat, tapAcc: 0,
      };
    });
    this.phase = 'intro'; this.t = 0; this.firstFin = 0; this.finCount = 0;
    this.cam = { s: this.track.startS - 4, zoom: 1, a: Math.atan2(this.track.ty[0], this.track.tx[0]), x: 0, y: 0 };
    this.updateCam(1, true);
    this.emit({ k: 'intro', race: this.race, name: this.trackName.n });
  }

  tick(dt) {
    this.t += dt;
    if (this.phase === 'intro') {
      this.updateCam(dt);
      if (this.t >= CFG.INTRO) { this.phase = 'count'; this.t = 0; this.lastCount = 4; }
    } else if (this.phase === 'count') {
      const n = Math.ceil(CFG.COUNT - this.t);
      if (n !== this.lastCount && n > 0) { this.lastCount = n; this.emit({ k: 'count', n }); }
      this.updateCam(dt);
      if (this.t >= CFG.COUNT) { this.phase = 'race'; this.t = 0; this.emit({ k: 'go' }); }
    } else if (this.phase === 'race') {
      this.stepRace(dt);
    } else if (this.phase === 'results') {
      this.updateCam(dt);
      if (this.t >= CFG.RESULTS) this.afterResults();
    }
  }

  afterResults() {
    if (this.phase !== 'results') return;
    if (this.race >= CFG.RACES) { this.phase = 'final'; this.t = 0; this.emit({ k: 'final' }); }
    else this.startRace();
  }

  // ---- الكاميرا (وحدة للكل) ----
  view() { const z = this.cam.zoom; const H = 1080 / (CFG.PPU * z); return { H, behind: H * 0.25, fwd: H * 0.75 }; }
  updateCam(dt, snap) {
    const tr = this.track; if (!tr) return;
    const act = this.cars.filter(c => c.fall <= 0 && !c.finOut);
    let lead = -1e9, min = 1e9, sum = 0;
    for (const c of act) { lead = Math.max(lead, c.s); min = Math.min(min, c.s); sum += c.s; }
    if (!act.length) { lead = min = sum = this.cam.s; }
    const avg = act.length ? sum / act.length : this.cam.s;
    const spread = lead - min;
    const zt = clamp(1 - (spread - 7) / 30, 0.55, 1);
    const k = snap ? 1 : 1 - Math.exp(-1.6 * dt);
    this.cam.zoom += (zt - this.cam.zoom) * k;
    const v = this.view();
    let target = Math.max(avg + 1.5, lead - v.fwd + 6);
    target = Math.min(target, tr.length - v.fwd * 0.5);
    const k2 = snap ? 1 : 1 - Math.exp(-2.6 * dt);
    this.cam.s += (target - this.cam.s) * k2;
    // الاتجاه: متوسط المماس قدام الكاميرا
    let ax = 0, ay = 0;
    for (let d = -2; d <= 10; d += 2) { const p = sampleAt(tr, this.cam.s + d); ax += p.tx; ay += p.ty; }
    const ta = Math.atan2(ay, ax);
    const k3 = snap ? 1 : 1 - Math.exp(-1.5 * dt);
    this.cam.a += wrapA(ta - this.cam.a) * k3;
    const p = sampleAt(tr, this.cam.s);
    this.cam.x = p.x; this.cam.y = p.y;
  }

  // ---- السباق ----
  stepRace(dt) {
    const tr = this.track;
    this.updateCam(dt);
    const v = this.view(), rear = this.cam.s - v.behind + 1.2;
    for (const c of this.cars) {
      if (!c.fin) this.autoDrive(c, dt);
      this.stepCar(c, dt, tr);
      // متأخر برا الشاشة؟ نسحبه
      if (!c.fin && c.fall <= 0 && c.s < rear) { c.lagT += dt; if (c.lagT > 0.5) { this.respawn(c, rear + 3.5, true); c.lagT = 0; } }
      else c.lagT = 0;
    }
    this.collideCars();
    this.stepBarrels(dt, tr);
    this.stepHelis(dt, tr);
    // الترتيب
    const ord = this.cars.slice().sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.s - a.s);
    ord.forEach((c, i) => { c.place = i + 1; });
    const humansLeft = this.cars.some(c => !c.fin && !c.bot && this.player(c.pid)?.connected);
    const allDone = this.cars.every(c => c.fin);
    if (allDone || (this.firstFin && this.t - this.firstFin > CFG.AFTER_FIRST) || (this.firstFin && !humansLeft && this.t - this.firstFin > 3) || this.t > CFG.RACE_MAX) this.endRace();
  }

  stepCar(c, dt, tr) {
    c.jcd = Math.max(0, c.jcd - dt); c.ghost = Math.max(0, c.ghost - dt); c.boost = Math.max(0, c.boost - dt); c.ram = Math.max(0, (c.ram || 0) - dt);
    if (c.nitroQ && c.fall <= 0 && c.stun <= 0) this.nitro(c.pid);
    if (this.phase === 'race' && c.fall <= 0 && !c.fin && c.ram <= 0) c.nitro = Math.min(1, (c.nitro || 0) + dt / CFG.NITRO_FILL);
    if (c.fall > 0) {
      c.fall -= dt;
      if (c.fall <= 0) this.respawn(c, c.safeS - 2);
      return;
    }
    // التوجيه بنعومة (يخفف تقطع الشبكة)
    let want = c.tin;
    if (c.assist && !c.fin) want = this.assistSteer(c, dt);
    c.st += (want - c.st) * (1 - Math.exp(-16 * dt));
    const air = c.z > 0;
    let fx = Math.cos(c.h), fy = Math.sin(c.h);
    let vF = c.vx * fx + c.vy * fy;
    if (c.stun > 0) {
      c.stun -= dt; c.h += c.spin * dt; c.spin *= Math.exp(-2 * dt);
    } else if (!c.fin || true) {
      const sp = clamp(Math.abs(vF) / 5, 0, 1);
      const drifting = c.brake && !air;
      c.h += c.st * CFG.TURN * sp * (air ? 0.45 : 1) * (drifting ? 1.3 : 1) * dt;
    }
    fx = Math.cos(c.h); fy = Math.sin(c.h);
    const rx = -fy, ry = fx;
    vF = c.vx * fx + c.vy * fy; let vL = c.vx * rx + c.vy * ry;
    let target = c.boost > 0 ? CFG.BOOST_V : CFG.VMAX;
    if (c.brake) target = 5;
    if (c.stun > 0) target = 0;
    if (this.phase !== 'race') target = 0;
    if (c.fin) target = 4;
    if (!air) {
      if (vF < target) vF = Math.min(target, vF + (c.boost > 0 ? CFG.ACC * 2.2 : CFG.ACC) * dt);
      else vF = Math.max(target, vF - (c.brake || c.stun > 0 ? CFG.BRAKE : 5) * dt);
    }
    const grip = air ? 0.4 : c.stun > 0 ? 1.2 : c.brake ? CFG.DRIFT_GRIP : CFG.GRIP;
    vL *= Math.exp(-grip * dt);
    c.drift = Math.abs(vL);
    c.vx = fx * vF + rx * vL; c.vy = fy * vF + ry * vL;
    c.x += c.vx * dt; c.y += c.vy * dt;
    // القفز
    if (c.z > 0 || c.vz > 0) {
      c.vz -= CFG.GRAV * dt; c.z += c.vz * dt;
      if (c.z <= 0) { c.z = 0; c.vz = 0; this.emit({ k: 'land', pid: c.pid, x: c.x, y: c.y }); }
    }
    // الموقع على المضمار
    const pr = project(tr, c.x, c.y, c.ti);
    c.ti = pr.i; c.s = pr.s; c.lat = pr.lat;
    const kind = pr.k, K = KIND[kind], hw = pr.w / 2;
    c.onKind = kind;
    if (c.z <= 0) {
      if (kind === 'ramp' && vF > 2) {
        // المنحدر يعطي دفعة تكفي تعدّي الفجوة
        const nv = Math.max(vF, 10.5); c.vx += fx * (nv - vF); c.vy += fy * (nv - vF);
        c.vz = 8.8; c.z = 0.001; this.emit({ k: 'ramp', pid: c.pid });
      } else if (c.assist && !K.wall && !K.hole && Math.abs(pr.lat) > hw - 0.55 && Math.abs(pr.lat) < hw + 0.25) {
        // مساعدة: حافة مغناطيسية خفيفة تمنع الطيحة إلا بدفة قوية
        const sg = Math.sign(pr.lat), nx = -tr.ty[pr.i] * sg, ny = tr.tx[pr.i] * sg;
        const vn = c.vx * nx + c.vy * ny;
        if (vn > 0) { c.vx -= nx * vn * 0.85; c.vy -= ny * vn * 0.85; }
        const push = Math.min(Math.abs(pr.lat) - (hw - 0.55), 2.2 * dt);
        c.x -= nx * push; c.y -= ny * push;
        c.safeS = Math.max(c.safeS, pr.s);
      } else if (K.hole || (!K.wall && Math.abs(pr.lat) > hw + 0.25)) {
        this.startFall(c); return;
      } else if (K.wall && Math.abs(pr.lat) > hw - CFG.CAR_R * 0.8) {
        // حافة آمنة: ارتداد
        const sg = Math.sign(pr.lat), nx = -tr.ty[pr.i] * sg, ny = tr.tx[pr.i] * sg;
        const push = Math.abs(pr.lat) - (hw - CFG.CAR_R * 0.8);
        c.x -= nx * push; c.y -= ny * push;
        const vn = c.vx * nx + c.vy * ny;
        if (vn > 0) { c.vx -= nx * vn * 1.5; c.vy -= ny * vn * 1.5; c.vx *= 0.96; c.vy *= 0.96; if (vn > 2.5) this.emit({ k: 'wall', pid: c.pid, x: c.x, y: c.y, v: vn, kind }); }
      } else if (kind !== 'gap' && kind !== 'ramp') c.safeS = Math.max(c.safeS, pr.s);
      // وسادات السرعة
      for (const p of tr.pads) {
        if (Math.abs(pr.s - p.s) < 1.1 && Math.abs(pr.lat - p.lat) < 1.4 && c.boost < CFG.BOOST_T - 0.3) { c.boost = CFG.BOOST_T; this.emit({ k: 'pad', pid: c.pid }); }
      }
    }
    // خط النهاية
    if (!c.fin && c.s >= tr.finishS && this.phase === 'race') {
      this.finCount++; c.fin = this.finCount; c.finT = this.t;
      if (!this.firstFin) this.firstFin = this.t;
      this.emit({ k: 'finish', pid: c.pid, place: c.fin });
    }
  }

  startFall(c) {
    c.fall = CFG.FALL_T; c.stun = 0; c.boost = 0;
    this.emit({ k: 'fall', pid: c.pid, x: c.x, y: c.y, h: c.h, vx: c.vx, vy: c.vy });
  }
  respawn(c, s, pulled) {
    const tr = this.track;
    s = clamp(s, 2, tr.finishS - 1);
    // ما نرجعه فوق فجوة أو منحدر
    let i = Math.round(s / tr.DS);
    while (i > 0 && (tr.k[i] === 'gap' || tr.k[i] === 'ramp')) i--;
    if (tr.k[Math.min(tr.N - 1, i + 2)] === 'ramp') i = Math.max(0, i - 8);
    s = i * tr.DS;
    // مكان فاضي عرضياً
    const hw = tr.w[i] / 2 - 1;
    let lat = 0;
    for (const cand of [0, -1.6, 1.6, -hw, hw]) {
      if (!this.cars.some(o => o !== c && o.fall <= 0 && Math.abs(o.s - s) < 2 && Math.abs(o.lat - cand) < 1.4)) { lat = clamp(cand, -hw, hw); break; }
    }
    const P = pointAt(tr, s, lat);
    c.x = P.x; c.y = P.y; c.h = P.a; c.ti = P.p.i; c.s = s; c.lat = lat; c.safeS = s;
    const v0 = pulled ? 7 : 4;
    c.vx = Math.cos(c.h) * v0; c.vy = Math.sin(c.h) * v0; c.z = 0; c.vz = 0;
    c.fall = 0; c.stun = 0; c.ghost = CFG.GHOST_T; c.st = 0;
    this.emit({ k: pulled ? 'pull' : 'respawn', pid: c.pid, x: c.x, y: c.y });
  }

  collideCars() {
    const cs = this.cars.filter(c => c.fall <= 0 && c.ghost <= 0);
    const R2 = CFG.CAR_R * 2;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j];
      if (Math.abs(a.z - b.z) > 0.7) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = len(dx, dy);
      if (d >= R2 || d < 1e-4) continue;
      const nx = dx / d, ny = dy / d, ov = R2 - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) {
        const imp = -rv * 0.8;
        a.vx -= nx * imp / 2; a.vy -= ny * imp / 2; b.vx += nx * imp / 2; b.vy += ny * imp / 2;
        if (imp > 2) this.emit({ k: 'bump', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: imp, a: a.pid, b: b.pid });
        // صدمة التيربو: تدف اللي قدامك جنب
        for (const [r, o, sg] of [[a, b, 1], [b, a, -1]]) {
          if (r.ram > 0 && o.ram <= 0 && o.stun <= 0) {
            o.vx += nx * sg * 5; o.vy += ny * sg * 5; o.stun = 0.5; o.spin = (this.rng() < 0.5 ? -1 : 1) * 6;
            this.emit({ k: 'ram', pid: r.pid, other: o.pid, x: o.x, y: o.y });
          }
        }
      }
    }
  }

  // ---- البراميل ----
  stepBarrels(dt, tr) {
    const cs = this.cam.s;
    const zone = tr.barrels.find(z => cs > z.s0 - 22 && cs < z.s1);
    this.barrelCd -= dt;
    if (zone && this.barrelCd <= 0) {
      const v = this.view();
      const s = Math.min(zone.s1, cs + v.fwd + 3);
      if (s > cs + 6) {
        const w = sampleAt(tr, s).w / 2 - 0.9;
        this.barrels.push({ s, lat: (this.rng() * 2 - 1) * w, vs: -(4.5 + this.rng() * 2), x: 0, y: 0, rot: 0, alive: true, out: 0 });
      }
      this.barrelCd = 1.0 + this.rng() * 0.9;
    }
    for (const b of this.barrels) {
      if (b.hit) { b.out -= dt; b.x += b.dx * dt; b.y += b.dy * dt; b.rot += dt * 8; continue; }
      b.s += b.vs * dt; b.rot += b.vs * dt * 1.6;
      const P = pointAt(tr, b.s, b.lat); b.x = P.x; b.y = P.y; b.a = P.a;
      const k = sampleAt(tr, b.s).k;
      if (k === 'gap' || b.s < 1) { b.alive = false; continue; }
      for (const c of this.cars) {
        if (c.fall > 0 || c.ghost > 0 || c.z > 0.55) continue;
        const d = len(c.x - b.x, c.y - b.y);
        if (d < CFG.CAR_R + 0.65) {
          c.stun = 0.85; c.spin = (this.rng() < 0.5 ? -1 : 1) * 9;
          c.vx *= 0.3; c.vy *= 0.3;
          b.hit = true; b.out = 0.9; const ang = Math.atan2(b.y - c.y, b.x - c.x); b.dx = Math.cos(ang) * 9; b.dy = Math.sin(ang) * 9;
          this.emit({ k: 'barrel', pid: c.pid, x: b.x, y: b.y });
          break;
        }
      }
    }
    this.barrels = this.barrels.filter(b => b.alive && !(b.hit && b.out <= 0) && b.s > cs - 30);
  }

  // ---- الهليكوبتر ----
  stepHelis(dt, tr) {
    const cs = this.cam.s, v = this.view();
    for (const H of this.helis) {
      const z = H.z;
      const active = cs > z.s0 - v.fwd && cs < z.s1 + 4;
      H.t += dt;
      if (!active) { H.st = 'idle'; H.alt = 4; continue; }
      if (H.st === 'idle') { H.st = 'hover'; H.t = 0; H.cd = 1.2 + this.rng() * 1.4; H.s = Math.min(z.s1, cs + v.fwd * 0.75); }
      if (H.st === 'hover') {
        H.alt += (2.6 - H.alt) * (1 - Math.exp(-2 * dt));
        const want = clamp(cs + v.fwd * 0.55, z.s0, z.s1);
        H.s += clamp(want - H.s, -6 * dt, 9 * dt);
        H.lat += (Math.sin(H.t * 0.9) * 1.6 - H.lat) * dt;
        if (H.t > H.cd && H.s < z.s1 - 2 && H.s > cs + 3) {
          H.st = 'warn'; H.t = 0;
          const w = sampleAt(tr, H.s).w / 2 - 1.8;
          H.lat = (this.rng() * 2 - 1) * w;
          this.emit({ k: 'heliWarn', s: H.s });
        }
      } else if (H.st === 'warn') {
        H.alt += (0.25 - H.alt) * (1 - Math.exp(-2.4 * dt));
        if (H.t > 1.3) { H.st = 'land'; H.t = 0; H.alt = 0; this.emit({ k: 'heliLand', x: H.x, y: H.y }); }
      } else if (H.st === 'land') {
        if (H.t > 1.6) { H.st = 'lift'; H.t = 0; }
      } else if (H.st === 'lift') {
        H.alt += 3 * dt;
        if (H.t > 1) { H.st = 'hover'; H.t = 0; H.cd = 1 + this.rng() * 1.6; }
      }
      const P = pointAt(tr, H.s, H.lat); H.x = P.x; H.y = P.y; H.a = P.a;
      // الهوا والعائق
      for (const c of this.cars) {
        if (c.fall > 0 || c.ghost > 0) continue;
        const dx = c.x - H.x, dy = c.y - H.y, d = len(dx, dy) || 0.01;
        const wind = H.alt < 1.2 ? (H.st === 'land' ? 7 : 4) : 0;
        if (wind && d < 4.6 && c.z <= 0.3) { const f = wind * (1 - d / 4.6) * dt; c.vx += dx / d * f; c.vy += dy / d * f; }
        if (H.st === 'land' && d < 1.45 + CFG.CAR_R && c.z < 1) {
          const nx = dx / d, ny = dy / d, ov = 1.45 + CFG.CAR_R - d;
          c.x += nx * ov; c.y += ny * ov;
          const vn = c.vx * nx + c.vy * ny; if (vn < 0) { c.vx -= nx * vn * 1.7; c.vy -= ny * vn * 1.7; }
          if (c.stun <= 0 && vn < -3) { c.stun = 0.45; c.spin = 6; this.emit({ k: 'heliHit', pid: c.pid, x: c.x, y: c.y }); }
        }
      }
    }
  }

  assistSteer(c, dt) {
    const tr = this.track, p = sampleAt(tr, c.s);
    const hw = p.w / 2, edge = Math.max(0, hw - (KIND[p.k].wall ? 0.9 : 1.05));
    // الإمالة = مكانك على عرض الطريق (الوسط = نص الطريق)
    const target = clamp(c.tin * 1.15, -1, 1) * edge;
    c.aLat += clamp((target - c.aLat) * (1 - Math.exp(-4.5 * dt)), -6 * dt, 6 * dt);
    c.aLat = clamp(c.aLat, -edge, edge);
    const sp = Math.hypot(c.vx, c.vy);
    const P = pointAt(tr, c.s + 2.4 + Math.max(3, sp) * 0.3, c.aLat);
    const ang = Math.atan2(P.y - c.y, P.x - c.x);
    return clamp(wrapA(ang - c.h) * 2.2, -1, 1);
  }

  // ---- البوت ----
  autoDrive(c, dt) {
    const tr = this.track;
    c.bt -= dt;
    const pr = sampleAt(tr, c.s), hw = pr.w / 2;
    const edge = Math.max(0.01, hw - (KIND[pr.k].wall ? 0.9 : 1.05));
    if (c.bt <= 0) { c.bt = 1.6 + this.rng() * 2.2; c.blat = (this.rng() * 2 - 1) * edge * 0.6; }
    let tl = c.blat;
    for (const b of this.barrels) {
      if (b.hit) continue;
      const ds = b.s - c.s;
      if (ds > 0 && ds < 8 && Math.abs(b.lat - c.lat) < 1.6) tl = b.lat > c.lat ? b.lat - 2.3 : b.lat + 2.3;
    }
    for (const H of this.helis) {
      if ((H.st === 'warn' || H.st === 'land') && H.s - c.s > -1 && H.s - c.s < 11 && Math.abs(H.lat - tl) < 2.9) tl = H.lat > 0 ? H.lat - 3.3 : H.lat + 3.3;
    }
    c.tin = clamp(tl / (edge * 1.15), -1, 1);
    c.brake = false;
    if (c.bot) {
      // البوت "يضغط" بسرعة حسب مهارته ويستخدم التيربو أول ما يتعبّى غالباً
      c.tapAcc += dt * (3.5 + c.skill * 4);
      const n = Math.floor(c.tapAcc); if (n) { c.tapAcc -= n; this.tap(c.pid, n); }
      if (c.nitro >= 1 && this.rng() < dt * 1.5) this.nitro(c.pid);
    }
  }
  botThink(c, dt) {
    const tr = this.track;
    c.bt -= dt;
    const pr = sampleAt(tr, c.s);
    const hw = pr.w / 2;
    if (c.bt <= 0) { c.bt = 1.2 + this.rng() * 1.8; c.blat = (this.rng() * 2 - 1) * Math.max(0, hw - 1.6) * 0.7; }
    let tl = c.blat;
    const look = 2.6 + Math.max(4, Math.hypot(c.vx, c.vy)) * 0.35;
    // تفادي البراميل
    for (const b of this.barrels) {
      if (b.hit) continue;
      const ds = b.s - c.s;
      if (ds > 0 && ds < 7 && Math.abs(b.lat - c.lat) < 1.5) {
        tl = b.lat > c.lat ? b.lat - 2.2 : b.lat + 2.2;
      }
    }
    for (const H of this.helis) {
      if ((H.st === 'warn' || H.st === 'land') && H.s - c.s > -1 && H.s - c.s < 10 && Math.abs(H.lat - tl) < 2.8) tl = H.lat > 0 ? H.lat - 3.2 : H.lat + 3.2;
    }
    tl = clamp(tl, -hw + 1, hw - 1);
    const P = pointAt(tr, c.s + look, tl);
    const want = Math.atan2(P.y - c.y, P.x - c.x);
    c.wob += dt * 1.3;
    const err = (1 - c.skill) * Math.sin(c.wob) * 0.5;
    c.tin = clamp(wrapA(want - c.h) * 2.4 + err, -1, 1);
    // فرامل في المنعطفات الحادة
    const p1 = sampleAt(tr, c.s + 6), p0 = sampleAt(tr, c.s);
    const turn = Math.abs(wrapA(Math.atan2(p1.ty, p1.tx) - Math.atan2(p0.ty, p0.tx)));
    c.brake = turn > 0.75 && Math.hypot(c.vx, c.vy) > 8;
    if (c.nitro >= 1 && turn < 0.3 && this.rng() < dt * 0.8) this.nitro(c.pid);
  }

  endRace() {
    if (this.phase !== 'race') return;
    const ord = this.cars.slice().sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.s - a.s);
    this.results = ord.map((c, i) => {
      const p = this.player(c.pid); const pts = CFG.POINTS[i] || 0;
      if (p) p.pts += pts;
      return { pid: c.pid, name: p ? p.name : '?', color: p ? p.color : 'blue', place: i + 1, pts, fin: !!c.fin, time: c.fin ? c.finT : 0 };
    });
    this.emit({ k: 'results', t: this.t });
    this.phase = 'results'; this.t = 0;
  }

  standings() {
    return this.players.slice().sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));
  }

  viewFor(id) {
    const p = this.player(id);
    const v = { phase: this.phase, race: this.race, races: CFG.RACES, bots: this.bots, n: this.players.length };
    if (!p) return v;
    v.me = { name: p.name, color: p.color, pts: p.pts, spect: !!p.spect, assist: p.assist !== false };
    if (this.phase === 'lobby') {
      v.taken = this.players.filter(q => q.id !== id && !q.bot).map(q => q.color);
      v.list = this.players.map(q => ({ name: q.name, color: q.color, bot: q.bot }));
    }
    if (this.phase === 'intro') v.track = this.trackName && this.trackName.n;
    if (this.phase === 'count') v.count = Math.ceil(CFG.COUNT - this.t);
    const c = this.car(id);
    if (c && this.track) {
      v.car = {
        place: c.place, of: this.cars.length, prog: Math.round(clamp(c.s / this.track.finishS, 0, 1) * 100),
        fall: c.fall > 0 ? 1 : 0, stun: c.stun > 0 ? 1 : 0, air: c.z > 0 ? 1 : 0, jr: c.jcd <= 0 ? 1 : 0,
        fin: c.fin, boost: c.boost > 0 ? 1 : 0, nitro: Math.round((c.nitro || 0) * 20) / 20,
      };
    }
    if (this.phase === 'results' || this.phase === 'final') {
      const st = this.standings();
      v.rank = st.findIndex(q => q.id === id) + 1;
      v.res = this.results.find(r => r.pid === id) || null;
      v.top = st.slice(0, 3).map(q => ({ name: q.name, pts: q.pts }));
    }
    return v;
  }
}
