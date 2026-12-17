// منطق «حلبة التصادم»: فيزياء السيارات، الصدمات، الأسلحة، الجولات، البوتات
// بدون أي رسم — يشتغل في المتصفح وفي اختبار Node

export const COLORS = [
  { id: 'red', n: 'أحمر', c: '#ff4b4b', hue: 0 },
  { id: 'blue', n: 'أزرق', c: '#3f8cff', hue: 218 },
  { id: 'yellow', n: 'أصفر', c: '#ffd23a', hue: 50 },
  { id: 'green', n: 'أخضر', c: '#3fdc6a', hue: 135 },
  { id: 'purple', n: 'بنفسجي', c: '#b05cff', hue: 275 },
  { id: 'orange', n: 'برتقالي', c: '#ff8a2a', hue: 28 },
  { id: 'pink', n: 'وردي', c: '#ff5cc0', hue: 320 },
  { id: 'cyan', n: 'سماوي', c: '#2fe0e6', hue: 183 },
];

export const WEAPONS = {
  bolt: { n: 'برق', i: '⚡', ammo: 3, w: 3 },
  bubble: { n: 'فقاعة', i: '🫧', ammo: 1, w: 2 },
  firework: { n: 'ألعاب نارية', i: '🎆', ammo: 1, w: 2 },
  laser: { n: 'ليزر', i: '🔴', ammo: 1, w: 2 },
  rocket: { n: 'صاروخ موجّه', i: '🚀', ammo: 1, w: 2 },
  lightning: { n: 'صاعقة', i: '🌩️', ammo: 1, w: 1 },
};
const WKEYS = Object.keys(WEAPONS);

export const CFG = {
  R0: 10.6, RMIN: 6, ASP: 1.78, CORNER: 2.4, SHRINK_AT: 55, SHRINK_RATE: 0.12, ROUND_MAX: 130,
  CAR_R: 1.05, MAX_V: 7.6, ACC: 16, TURN: 6.2, DRAG: 1.5, GRIP: 4.6,
  BOOST_V: 8.5, BOOST_T: 0.4, BOOST_CD: 2.6,
  RAM_MIN: 6.4, INVULN: 1.1, HEARTS: 6,
  BOXES: 4, BOX_EVERY: 3.5, BOX_R: 0.6,
  ROUNDS: 6, WIN_TO: 99, INTRO: 5.2, ROUND_END: 4.5,
  LAPS: 3, TRACK_W: 2.35, RACE_MAX: 160, CROWN_GOAL: 20, CROWN_MAX: 110, BOMB_MIN: 11, BOMB_MAX: 16,
  SUMO_AT: 6, SUMO_RATE: 0.09, SUMO_MIN: 4.2, BALL_R: 1.2, GOAL_H: 4.4, GOALS: 3, SOCCER_MAX: 100,
};

export const MODES = {
  battle: { n: 'المعركة', i: '💥', d: 'اصدم من الجنب وارمِ — آخر سيارة تبقى تفوز' },
  race: { n: 'السباق', i: '🏁', d: 'لفتين حول المضمار — أول واحد يقطع خط النهاية يفوز' },
  crown: { n: 'التاج', i: '👑', d: 'خذ التاج وخلّه معك ٢٠ ثانية — اصدم صاحبه وخذه منه' },
  sumo: { n: 'السومو', i: '🌊', d: 'دفّ الباقين للماء — آخر واحد على المنصة يفوز' },
  soccer: { n: 'كورة السيارات', i: '⚽', d: 'فريقين — أول فريق يسجّل ٣ أهداف يفوز' },
  bomb: { n: 'القنبلة الموقوتة', i: '💣', d: 'اللي معه القنبلة يصدم غيره ويعطيه إياها — لا تنفجر فيك!' },
};
export const MODE_KEYS = Object.keys(MODES);
export const TEAMS = [{ n: 'الأزرق', c: '#38b6ff' }, { n: 'البرتقالي', c: '#ff8a2a' }];

// مضمار السباق: نقاط تحكم تُنعَّم وتُقسَّم بالتساوي
const TRACK_CP = [[-13, -7.6], [0, -7.9], [13, -7.6], [15.8, -3.6], [13, -0.4], [6.5, 0.4], [4.4, 2.6], [8.5, 7.4], [0, 7.9], [-12.5, 7.7], [-15.8, 4], [-15.8, -3.8]];
export function buildTrack(N = 320) {
  const P = TRACK_CP, n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      raw.push([0, 1].map(j => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[cum.length - 1], pts = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const d = i / N * L;
    while (cum[j + 1] < d) j++;
    const a = raw[j], b = raw[(j + 1) % raw.length], f = (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
    pts.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f });
  }
  pts.forEach((p, i) => { const q = pts[(i + 1) % N], o = pts[(i - 1 + N) % N]; const dx = q.x - o.x, dy = q.y - o.y, m = Math.hypot(dx, dy) || 1; p.tx = dx / m; p.ty = dy / m; });
  return { pts, N, W: CFG.TRACK_W, L, pads: [Math.round(N * 0.06), Math.round(N * 0.66)] };
}
export function nearestOnTrack(tr, x, y, hint = -1) {
  let best = 0, bd = 1e9;
  const scan = (a, b) => { for (let k = a; k <= b; k++) { const i = ((k % tr.N) + tr.N) % tr.N, p = tr.pts[i], d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = i; } } };
  if (hint >= 0) scan(hint - 25, hint + 25); else scan(0, tr.N - 1);
  if (hint >= 0 && bd > 9) scan(0, tr.N - 1);
  return { i: best, d: Math.sqrt(bd) };
}

const TAU = Math.PI * 2;
const ang = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
const len = (x, y) => Math.hypot(x, y);
// الحلبة مستطيل بعرض التلفزيون بزوايا مدوّرة: R = نصف الارتفاع، ونصف العرض = R × ASP
export function wallInfo(x, y, R, r) {
  const HX = R * CFG.ASP, HY = R;
  const rc = Math.min(CFG.CORNER, R * 0.4);
  const ax = Math.abs(x), ay = Math.abs(y), sx = Math.sign(x) || 1, sy = Math.sign(y) || 1;
  const qx = ax - (HX - rc), qy = ay - (HY - rc);
  if (qx > 0 && qy > 0) {
    const d = Math.hypot(qx, qy), pen = d - (rc - r);
    return pen > 0 ? { nx: sx * qx / d, ny: sy * qy / d, pen } : null;
  }
  const px = ax - (HX - r), py = ay - (HY - r);
  if (px <= 0 && py <= 0) return null;
  return px > py ? { nx: sx, ny: 0, pen: px } : { nx: 0, ny: sy, pen: py };
}
export const inside = (x, y, R, m = 0) => !wallInfo(x, y, R, m);
const off2 = (i, n) => i / n * TAU + 0.4;
const BOT_NAMES = ['بوت ١', 'بوت ٢', 'بوت ٣', 'بوت ٤', 'بوت ٥', 'بوت ٦', 'بوت ٧'];

export class Clash {
  constructor({ rng = Math.random } = {}) {
    this.rng = rng;
    this.players = [];   // {id,name,color,connected,bot,wins,kos}
    this.cars = [];
    this.shots = [];
    this.boxes = [];
    this.fx = [];
    this.phase = 'lobby';
    this.round = 0;
    this.t = 0; this.phaseT = 0; this.boxT = 0;
    this.R = CFG.R0;
    this.bots = 0;
    this.roundWinner = null; this.roundWinners = [];
    this.modesOn = MODE_KEYS.slice(); this.order = []; this.mode = 'battle'; this.track = null;
  }

  // ---------- اللاعبين ----------
  humans() { return this.players.filter(p => !p.bot); }
  connected() { return this.players.filter(p => p.bot || p.connected); }
  player(id) { return this.players.find(p => p.id === id); }
  car(id) { return this.cars.find(c => c.pid === id); }
  freeColor(pref) {
    const used = new Set(this.players.map(p => p.color));
    if (pref && !used.has(pref)) return pref;
    return (COLORS.find(c => !used.has(c.id)) || COLORS[0]).id;
  }
  addPlayer(id, name) {
    const ex = this.player(id);
    if (ex) { ex.connected = true; if (name) ex.name = name; return true; }
    if (this.phase !== 'lobby') {
      // يدخل متفرّج حتى تنتهي المباراة
      if (this.players.length >= 8) return false;
    }
    // بوت يطلع إذا امتلأت الحلبة
    if (this.players.length >= 8 && this.phase !== 'lobby') return false;
    if (this.players.length >= 8) {
      const b = this.players.findIndex(p => p.bot);
      if (b < 0) return false;
      this.players.splice(b, 1); this.bots--;
    }
    this.players.push({ id, name: name || 'لاعب', color: this.freeColor(), connected: true, bot: false, wins: 0, kos: 0, spectator: this.phase !== 'lobby' });
    this.emit({ k: 'join', pid: id });
    return true;
  }
  setDisconnected(id) {
    const p = this.player(id); if (!p) return;
    p.connected = false;
    const c = this.car(id); if (c) { c.ix = 0; c.iy = 0; }
    if (this.phase === 'lobby') this.players = this.players.filter(x => x !== p);
  }
  setColor(id, color) {
    const p = this.player(id); if (!p || this.phase !== 'lobby') return;
    if (!COLORS.some(c => c.id === color)) return;
    if (this.players.some(x => x !== p && x.color === color)) return;
    p.color = color; this.emit({ k: 'color', pid: id });
  }
  setBots(n) {
    if (this.phase !== 'lobby') return;
    n = Math.max(0, Math.min(8 - this.humans().length, n | 0));
    this.players = this.players.filter(p => !p.bot);
    for (let i = 0; i < n; i++) this.players.push({ id: 'bot' + i, name: BOT_NAMES[i], color: this.freeColor(), connected: true, bot: true, wins: 0, kos: 0 });
    this.bots = n;
  }
  setModes(list) {
    if (this.phase !== 'lobby' || !Array.isArray(list)) return;
    const ok = MODE_KEYS.filter(k => list.includes(k));
    if (ok.length) { this.modesOn = ok; this.emit({ k: 'modes' }); }
  }
  input(id, x, y) {
    const c = this.car(id); if (!c) return;
    const m = len(x, y);
    if (!(m >= 0)) return;
    if (m > 1) { x /= m; y /= m; }
    c.ix = x; c.iy = y;
  }

  // ---------- المباراة ----------
  startGame() {
    if (this.phase !== 'lobby') return false;
    if (this.humans().filter(p => p.connected).length === 0) return false;
    if (this.connected().length < 2) this.setBots(3);
    this.players.forEach(p => { p.wins = 0; p.kos = 0; p.spectator = false; });
    this.round = 0;
    // كل جولة نمط، بترتيب عشوائي (بدون تكرار حتى تخلص الأنماط)
    const a = this.modesOn.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    this.order = a; this.rounds = Math.max(CFG.ROUNDS, a.length);
    while (this.order.length < this.rounds) this.order.push(a[this.order.length % a.length]);
    this.startRound();
    return true;
  }
  startRound() {
    this.round++;
    // اللي دخلوا أثناء المباراة يلعبون من الجولة الجاية
    this.players.forEach(p => { if (p.spectator && p.connected) p.spectator = false; });
    const ps = this.connected().filter(p => !p.spectator);
    const n = ps.length;
    const off = this.rng() * TAU;
    this.mode = this.order.length ? this.order[(this.round - 1) % this.order.length] : 'battle';
    if (this.mode === 'race' && !this.track) this.track = buildTrack();
    this.cars = ps.map((p, i) => {
      const a = off + i / n * TAU, r = n > 4 ? 6.8 : 6.2;
      return {
        pid: p.id, x: Math.cos(a) * r * 1.9, y: Math.sin(a) * r, vx: 0, vy: 0, h: a + Math.PI, stun: 0,
        ix: 0, iy: 0, hearts: CFG.HEARTS, alive: true, inv: 0, boostT: 0, boostCd: 0,
        weapon: null, ammo: 0, bubble: 0, hitT: 0, lastBy: null, deadT: 0, place: 0, fireCd: 0,
        bot: p.bot ? { t: 0, tx: 0, ty: 0, wantFire: 0 } : null,
      };
    });
    this.shots = []; this.boxes = []; this.boxT = 1.2; this.R = CFG.R0;
    this.t = 0; this.phase = 'intro'; this.phaseT = CFG.INTRO; this.roundWinner = null; this.roundWinners = []; this.deadOrder = [];
    this.setupMode();
    this.emit({ k: 'intro', round: this.round, mode: this.mode });
  }
  setupMode() {
    const m = this.mode, cs = this.cars, n = cs.length;
    this.crown = null; this.bomb = null; this.ball = null; this.score = null;
    if (m === 'race') {
      const tr = this.track;
      cs.forEach((c, i) => {
        const row = Math.floor(i / 2), side = i % 2 ? 1 : -1;
        const idx = (tr.N - 6 - row * 9) % tr.N, p = tr.pts[idx];
        c.x = p.x - p.ty * side * 1.05; c.y = p.y + p.tx * side * 1.05; c.h = Math.atan2(p.ty, p.tx);
        c.ti = idx; c.dist = idx - tr.N; c.fin = 0; c.padCd = 0;
      });
    } else if (m === 'crown') {
      this.crown = { x: 0, y: 0, holder: null, cd: 0 };
      cs.forEach(c => { c.crownT = 0; });
    } else if (m === 'bomb') {
      this.bomb = { holder: null, t: 0, pass: 0, wait: 1.5 };
    } else if (m === 'sumo') {
      this.R = CFG.R0 * 0.9;
      cs.forEach((c, i) => { const a = off2(i, n); c.x = Math.cos(a) * 5.4 * 1.9; c.y = Math.sin(a) * 5.4; c.h = a + Math.PI; });
    } else if (m === 'soccer') {
      this.score = [0, 0]; this.goalT = 0;
      cs.forEach((c, i) => { c.team = i % 2; });
      this.kickoff();
    }
  }
  kickoff() {
    this.ball = { x: 0, y: 0, vx: 0, vy: 0 };
    const t0 = this.cars.filter(c => c.team === 0), t1 = this.cars.filter(c => c.team === 1);
    [t0, t1].forEach((team, ti) => team.forEach((c, k) => {
      const sgn = ti === 0 ? -1 : 1, rows = team.length;
      c.x = sgn * (7 + (k % 2) * 4.5); c.y = (k - (rows - 1) / 2) * 3.6; c.vx = c.vy = 0; c.h = ti === 0 ? 0 : Math.PI; c.stun = 0;
    }));
  }
  home() {
    this.phase = 'lobby'; this.cars = []; this.shots = []; this.boxes = [];
    this.players = this.players.filter(p => p.bot || p.connected);
    this.players.forEach(p => { p.wins = 0; p.kos = 0; p.spectator = false; });
    this.emit({ k: 'lobby' });
  }
  next() { if (this.phase === 'final') this.home(); }

  emit(f) { this.fx.push(f); }
  takeFx() { const f = this.fx; this.fx = []; return f; }

  tick(dt) {
    if (this.phase === 'lobby' || this.phase === 'final') return;
    this.phaseT -= dt;
    if (this.phase === 'intro') {
      const before = Math.ceil(this.phaseT + dt), now = Math.ceil(this.phaseT);
      if (now !== before && now >= 1 && now <= 3) this.emit({ k: 'count', n: now });
      if (this.phaseT <= 0) { this.phase = 'fight'; this.emit({ k: 'go' }); }
      return;
    }
    if (this.phase === 'roundEnd') {
      this.stepWorld(dt, true);
      if (this.phaseT <= 0) this.afterRound();
      return;
    }
    // fight
    this.t += dt;
    if (this.mode !== 'battle') return this.tickMode(dt);
    if (this.t > CFG.SHRINK_AT) {
      const R = Math.max(CFG.RMIN, CFG.R0 - (this.t - CFG.SHRINK_AT) * CFG.SHRINK_RATE);
      if (this.R === CFG.R0) this.emit({ k: 'shrink' });
      this.R = R;
    }
    this.cars.forEach(c => { if (c.bot && c.alive) this.botThink(c, dt); });
    this.stepWorld(dt, false);
    const alive = this.cars.filter(c => c.alive);
    if (alive.length <= 1 || this.t >= CFG.ROUND_MAX) {
      let w = null;
      if (alive.length === 1) w = alive[0];
      else if (alive.length > 1) {
        const best = Math.max(...alive.map(c => c.hearts));
        const top = alive.filter(c => c.hearts === best);
        if (top.length === 1) w = top[0];
      }
      this.endRound(w ? [w.pid] : []);
    }
  }

  endRound(ws) {
    if (ws && !Array.isArray(ws)) ws = [ws.pid];
    ws = (ws || []).filter(Boolean);
    this.phase = 'roundEnd'; this.phaseT = CFG.ROUND_END;
    this.roundWinners = ws; this.roundWinner = ws[0] || null;
    ws.forEach(id => { const p = this.player(id); if (p) p.wins++; });
    const alive = this.cars.filter(c => c.alive).sort((a, b) => this.rankKey(b) - this.rankKey(a));
    const order = [...alive, ...this.deadOrder.slice().reverse()];
    order.forEach((c, i) => { c.place = i + 1; });
    this.emit({ k: 'roundEnd', pid: this.roundWinner, pids: ws, team: this.winTeam ?? null });
    this.winTeam = null;
  }
  timeLimit() { return { race: CFG.RACE_MAX, crown: CFG.CROWN_MAX, soccer: CFG.SOCCER_MAX }[this.mode] || CFG.ROUND_MAX; }
  rankKey(c) {
    if (this.mode === 'race') return c.fin ? 1e6 - c.fin : c.dist;
    if (this.mode === 'crown') return c.crownT || 0;
    if (this.mode === 'battle') return c.hearts;
    return 0;
  }
  // قوانين الأنماط
  tickMode(dt) {
    const m = this.mode;
    if (m === 'soccer' && this.goalT > 0) {
      this.goalT -= dt; this.stepWorld(dt, true);
      if (this.goalT <= 0) { this.kickoff(); this.emit({ k: 'kickoff' }); }
      return;
    }
    if (m === 'sumo' && this.t > CFG.SUMO_AT) {
      const R = Math.max(CFG.SUMO_MIN, CFG.R0 * 0.9 - (this.t - CFG.SUMO_AT) * CFG.SUMO_RATE);
      if (Math.floor(R * 2) !== Math.floor(this.R * 2)) this.emit({ k: 'crumble' });
      this.R = R;
    }
    this.cars.forEach(c => { if (c.bot && c.alive) this.botThink(c, dt); });
    this.stepWorld(dt, false);
    const alive = this.cars.filter(c => c.alive);
    if (m === 'race') {
      const fin = this.cars.filter(c => c.fin).sort((a, b) => a.fin - b.fin);
      if (fin.length) return this.endRound([fin[0].pid]);
      if (this.t >= CFG.RACE_MAX) { const best = alive.slice().sort((a, b) => b.dist - a.dist)[0]; return this.endRound(best ? [best.pid] : []); }
    } else if (m === 'crown') {
      const cr = this.crown; cr.cd = Math.max(0, cr.cd - dt);
      const h = cr.holder && this.car(cr.holder);
      if (h && h.alive) {
        h.crownT += dt; cr.x = h.x; cr.y = h.y;
        if (h.crownT >= CFG.CROWN_GOAL) return this.endRound([h.pid]);
      } else {
        cr.holder = null;
        if (cr.cd <= 0) { const c = alive.find(c => len(c.x - cr.x, c.y - cr.y) < CFG.CAR_R + 0.9 && (c.stun || 0) <= 0); if (c) { cr.holder = c.pid; this.emit({ k: 'crown', pid: c.pid }); } }
      }
      if (this.t >= CFG.CROWN_MAX) { const best = alive.slice().sort((a, b) => b.crownT - a.crownT)[0]; return this.endRound(best ? [best.pid] : []); }
    } else if (m === 'bomb') {
      const b = this.bomb; b.pass = Math.max(0, b.pass - dt);
      if (!b.holder) {
        b.wait -= dt;
        if (b.wait <= 0 && alive.length > 1) {
          const c = alive[Math.floor(this.rng() * alive.length)];
          b.holder = c.pid; b.t = CFG.BOMB_MIN + this.rng() * (CFG.BOMB_MAX - CFG.BOMB_MIN); b.pass = 1; this.emit({ k: 'bombNew', pid: c.pid });
        }
      } else {
        const h = this.car(b.holder);
        b.t -= dt;
        if (!h || !h.alive) { b.holder = null; b.wait = 1.5; }
        else if (b.t <= 0) {
          h.alive = false; h.deadT = 0; this.deadOrder.push(h);
          this.emit({ k: 'boom', x: h.x, y: h.y, big: 1 }); this.emit({ k: 'ko', pid: h.pid, by: null, x: h.x, y: h.y, bomb: 1 });
          b.holder = null; b.wait = 2.2;
        }
      }
      const al = this.cars.filter(c => c.alive);
      if (al.length <= 1) return this.endRound(al.length ? [al[0].pid] : []);
    } else if (m === 'sumo') {
      if (alive.length <= 1 || this.t >= CFG.ROUND_MAX) return this.endRound(alive.length === 1 ? [alive[0].pid] : []);
    } else if (m === 'soccer') {
      this.stepBall(dt);
      const [a, b2] = this.score;
      const done = a >= CFG.GOALS || b2 >= CFG.GOALS || this.t >= CFG.SOCCER_MAX;
      if (done) {
        const t = a === b2 ? -1 : (a > b2 ? 0 : 1);
        this.winTeam = t < 0 ? null : t;
        return this.endRound(t < 0 ? [] : this.cars.filter(c => c.team === t).map(c => c.pid));
      }
    }
  }
  stepBall(dt) {
    const B = this.ball, HX = this.R * CFG.ASP, HY = this.R, r = CFG.BALL_R;
    B.vx *= Math.exp(-0.55 * dt); B.vy *= Math.exp(-0.55 * dt);
    const sp = len(B.vx, B.vy); if (sp > 24) { B.vx *= 24 / sp; B.vy *= 24 / sp; }
    B.x += B.vx * dt; B.y += B.vy * dt;
    for (const c of this.cars) {
      if (!c.alive) continue;
      const dx = B.x - c.x, dy = B.y - c.y, d = len(dx, dy), min = r + CFG.CAR_R;
      if (d < min && d > 0) {
        const nx = dx / d, ny = dy / d;
        B.x = c.x + nx * min; B.y = c.y + ny * min;
        const rel = (B.vx - c.vx) * nx + (B.vy - c.vy) * ny;
        if (rel < 0) {
          const kick = (c.boostT > 0 ? 1.9 : 1.55);
          B.vx -= rel * nx * kick; B.vy -= rel * ny * kick;
          c.vx += rel * nx * 0.25; c.vy += rel * ny * 0.25;
          if (-rel > 4) this.emit({ k: 'kick', x: B.x, y: B.y, s: -rel });
        }
      }
    }
    // الزوايا ما تحبس الكورة: دفّة خفيفة للنص
    if (Math.abs(B.x) > HX - 4 && Math.abs(B.y) > HY - 4) { B.vx -= Math.sign(B.x) * 9 * dt; B.vy -= Math.sign(B.y) * 9 * dt; }
    if (Math.abs(B.y) > HY - r - 0.6) { B.vy -= Math.sign(B.y) * 5 * dt; if (Math.abs(B.vy) < 2.5) B.vy = -Math.sign(B.y) * 2.5; }
    if (Math.abs(B.y) > HY - r) { B.y = Math.sign(B.y) * (HY - r); B.vy *= -0.8; }
    if (Math.abs(B.x) > HX - r) {
      if (Math.abs(B.y) < CFG.GOAL_H) {
        if (Math.abs(B.x) > HX + 0.4) {
          const team = B.x > 0 ? 0 : 1; // الفريق ٠ يهاجم يمين
          this.score[team]++; this.goalT = 2.6;
          this.emit({ k: 'goal', team, x: B.x, y: B.y });
          B.vx = B.vy = 0;
        }
      } else { B.x = Math.sign(B.x) * (HX - r); B.vx *= -0.8; }
    }
  }
  afterRound() {
    if (this.round >= (this.rounds || CFG.ROUNDS)) { this.phase = 'final'; this.emit({ k: 'final' }); }
    else this.startRound();
  }
  standings() {
    return this.players.filter(p => !p.spectator || p.wins).slice().sort((a, b) => b.wins - a.wins || b.kos - a.kos);
  }

  // ---------- الفيزياء ----------
  stepWorld(dt, frozenInput) {
    const R = this.R;
    for (const c of this.cars) {
      if (!c.alive) { c.deadT += dt; continue; }
      c.inv = Math.max(0, c.inv - dt); c.boostT = Math.max(0, c.boostT - dt); c.boostCd = Math.max(0, c.boostCd - dt);
      c.hitT = Math.max(0, c.hitT - dt); c.fireCd = Math.max(0, c.fireCd - dt);
      if ((c.stun || 0) > 0) {
        c.stun -= dt; c.h += dt * 9;
        c.vx *= Math.exp(-2.5 * dt); c.vy *= Math.exp(-2.5 * dt);
      } else if (c.bubble > 0) {
        c.bubble -= dt;
        c.vx *= Math.exp(-3 * dt); c.vy *= Math.exp(-3 * dt);
        c.h += dt * 3;
        if (c.bubble <= 0) { c.bubble = 0; this.emit({ k: 'pop', pid: c.pid, x: c.x, y: c.y }); }
      } else if (!frozenInput) {
        // تنعيم الإدخال (الجوال يرسل ٢٠–٣٠ مرة بالثانية)
        const kIn = 1 - Math.exp(-14 * dt);
        c.sx = (c.sx || 0) + (c.ix - (c.sx || 0)) * kIn; c.sy = (c.sy || 0) + (c.iy - (c.sy || 0)) * kIn;
        const raw = Math.min(1, len(c.sx, c.sy));
        const m = raw < 0.1 ? 0 : Math.pow((raw - 0.1) / 0.9, 1.25);
        let target = 0, d = 0;
        if (m > 0) {
          d = ang(Math.atan2(c.sy, c.sx) - c.h);
          target = Math.max(-CFG.TURN, Math.min(CFG.TURN, d * 7)) * (0.6 + 0.4 * m);
        }
        // دوران ناعم بسرعة زاوية بدل القفز
        c.w = (c.w || 0) + (target - (c.w || 0)) * (1 - Math.exp(-11 * dt));
        c.h += c.w * dt;
        if (m > 0) {
          const fwd = Math.max(0, Math.cos(d)) * 0.8 + 0.2;
          c.vx += Math.cos(c.h) * CFG.ACC * m * fwd * dt;
          c.vy += Math.sin(c.h) * CFG.ACC * m * fwd * dt;
        }
        c.turnAmt = Math.min(1, Math.abs(c.w) / CFG.TURN);
      }
      // احتكاك جانبي: الالتفاف القوي بسرعة = دريفت (تنزلق السيارة)
      const hx = Math.cos(c.h), hy = Math.sin(c.h);
      const f = c.vx * hx + c.vy * hy, s = -c.vx * hy + c.vy * hx;
      const spd = len(c.vx, c.vy);
      const drift = Math.min(1, Math.max(0, ((c.turnAmt || 0) - 0.45) / 0.45)) * Math.min(1, Math.max(0, (spd - 3.5) / 3));
      const grip = CFG.GRIP * (1 - 0.78 * drift) + (c.boostT > 0 ? 0 : 0);
      const s2 = s * Math.exp(-grip * dt);
      c.vx = hx * f - hy * s2; c.vy = hy * f + hx * s2;
      c.slide = Math.abs(s2);
      c.driftT = Math.max(0, (c.driftT || 0) - dt);
      if (c.slide > 2.6 && c.driftT <= 0) { c.driftT = 0.7; this.emit({ k: 'drift', pid: c.pid, x: c.x, y: c.y }); }
      const drag = Math.exp(-CFG.DRAG * dt);
      c.vx *= drag; c.vy *= drag;
      const mult = (this.mode === 'bomb' && this.bomb && this.bomb.holder === c.pid) ? 1.12 : (this.mode === 'crown' && this.crown && this.crown.holder === c.pid) ? 0.9 : 1;
      const sp = len(c.vx, c.vy), cap = (c.boostT > 0 ? CFG.MAX_V + CFG.BOOST_V : CFG.MAX_V * 1.15) * mult;
      if (sp > cap) { c.vx *= cap / sp; c.vy *= cap / sp; }
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (this.mode === 'race') { this.trackWall(c, dt); continue; }
      if (this.mode === 'sumo') {
        if (wallInfo(c.x, c.y, R, -0.2) && !frozenInput) {
          c.alive = false; c.deadT = 0; c.fell = 1; this.deadOrder.push(c);
          this.emit({ k: 'fall', pid: c.pid, x: c.x, y: c.y });
          const p = this.player(c.lastBy); if (p && c.lastBy !== c.pid && c.lastHitT > this.t - 3) p.kos++;
        }
        continue;
      }
      // الجدار
      const wi = wallInfo(c.x, c.y, R, CFG.CAR_R);
      if (wi) {
        const nx = wi.nx, ny = wi.ny;
        c.x -= nx * wi.pen; c.y -= ny * wi.pen;
        const vn = c.vx * nx + c.vy * ny;
        if (vn > 0) {
          c.vx -= 1.75 * vn * nx; c.vy -= 1.75 * vn * ny;
          if (vn > 3) this.emit({ k: 'wall', x: c.x, y: c.y, s: vn });
        }
      }
    }
    // تصادم السيارات
    const cs = this.cars.filter(c => c.alive);
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) this.collide(cs[i], cs[j]);
    if (!frozenInput) { this.stepBoxes(dt, cs); this.stepShots(dt); }
    else this.stepShots(dt);
  }

  trackWall(c, dt) {
    const tr = this.track, n = nearestOnTrack(tr, c.x, c.y, c.ti);
    let d = n.i - c.ti; if (d < -tr.N / 2) d += tr.N; if (d > tr.N / 2) d -= tr.N;
    c.ti = n.i; c.dist += d;
    if (!c.fin && c.dist >= CFG.LAPS * tr.N) { c.fin = this.t; this.emit({ k: 'finish', pid: c.pid }); }
    const lapNow = Math.floor(c.dist / tr.N);
    if (lapNow > (c.lap ?? -1)) { if ((c.lap ?? -1) >= 0 && lapNow < CFG.LAPS) this.emit({ k: 'lap', pid: c.pid, lap: lapNow + 1 }); c.lap = lapNow; }
    const p = tr.pts[n.i], lim = tr.W - CFG.CAR_R * 0.7;
    if (n.d > lim) {
      const nx = (c.x - p.x) / n.d, ny = (c.y - p.y) / n.d;
      c.x = p.x + nx * lim; c.y = p.y + ny * lim;
      const vn = c.vx * nx + c.vy * ny;
      if (vn > 0) { c.vx -= 1.6 * vn * nx; c.vy -= 1.6 * vn * ny; if (vn > 3) this.emit({ k: 'wall', x: c.x, y: c.y, s: vn }); }
    }
    c.padCd = Math.max(0, (c.padCd || 0) - dt);
    for (const pi of tr.pads) {
      const q = tr.pts[pi];
      if (c.padCd <= 0 && len(c.x - q.x, c.y - q.y) < tr.W * 0.9) {
        c.padCd = 1.2; c.boostT = 0.7; c.vx += q.tx * 9; c.vy += q.ty * 9; this.emit({ k: 'pad', pid: c.pid, x: q.x, y: q.y });
      }
    }
  }
  collide(a, b) {
    let dx = b.x - a.x, dy = b.y - a.y, d = len(dx, dy);
    const min = CFG.CAR_R * 2;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    const push = (min - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const va = a.vx * nx + a.vy * ny, vb = b.vx * nx + b.vy * ny;
    const vn = va - vb;
    if (vn <= 0) return;
    const j = vn * 0.95 + 1.2;
    a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j;
    if (vn > 2.5) this.emit({ k: 'bump', x: a.x + nx * CFG.CAR_R, y: a.y + ny * CFG.CAR_R, s: vn });
    if (this.mode === 'bomb' && this.bomb && this.bomb.holder && this.bomb.pass <= 0) {
      const from = this.bomb.holder === a.pid ? a : this.bomb.holder === b.pid ? b : null;
      if (from) { const to = from === a ? b : a; this.bomb.holder = to.pid; this.bomb.pass = 0.9; this.emit({ k: 'bombPass', pid: to.pid, from: from.pid, x: to.x, y: to.y }); }
    }
    if (this.mode === 'sumo') { a.vx -= nx * j * 0.5; a.vy -= ny * j * 0.5; b.vx += nx * j * 0.5; b.vy += ny * j * 0.5; }
    // مين الصادم؟ اللي مقدّمته متجهة للثاني وسرعته باتجاهه أكبر
    const faceA = Math.cos(a.h) * nx + Math.sin(a.h) * ny;
    const faceB = -(Math.cos(b.h) * nx + Math.sin(b.h) * ny);
    const tryRam = (att, vic, sp, face, vicFace) => {
      const need = vic.bubble > 0 ? 3 : CFG.RAM_MIN;
      if (sp >= need && face > 0.7 && vicFace < 0.5) { this.damage(vic, att.pid, 'ram', -nx * (att === a ? -1 : 1), -ny * (att === a ? -1 : 1)); return true; }
      return false;
    };
    if (va >= -vb) { if (!tryRam(a, b, va, faceA, faceB)) tryRam(b, a, -vb, faceB, faceA); }
    else { if (!tryRam(b, a, -vb, faceB, faceA)) tryRam(a, b, va, faceA, faceB); }
  }

  damage(c, by, kind, kx = 0, ky = 0, kb = 0) {
    if (!c.alive) return false;
    if (kb) { c.vx += kx * kb; c.vy += ky * kb; }
    if (c.inv > 0) return false;
    if (by === c.pid) return false;
    if (this.mode !== 'battle') {
      c.inv = 0.9; c.hitT = 0.5; c.lastBy = by; c.lastHitT = this.t;
      if (c.bubble > 0) { c.bubble = 0; this.emit({ k: 'pop', pid: c.pid, x: c.x, y: c.y }); }
      if (this.mode === 'sumo') { c.vx += kx * (kb + 6); c.vy += ky * (kb + 6); c.stun = 0.35; }
      else c.stun = this.mode === 'race' ? 1.2 : 0.8;
      if (this.mode === 'crown' && this.crown && this.crown.holder === c.pid) {
        const att = this.car(by);
        if (kind === 'ram' && att && att.alive) { this.crown.holder = by; this.emit({ k: 'crown', pid: by, steal: 1 }); }
        else { this.crown.holder = null; this.crown.cd = 0.9; this.crown.x = c.x + kx * 2.5; this.crown.y = c.y + ky * 2.5;
          const W = this.R * CFG.ASP - 1.5; this.crown.x = Math.max(-W, Math.min(W, this.crown.x)); this.crown.y = Math.max(-this.R + 1.5, Math.min(this.R - 1.5, this.crown.y)); this.emit({ k: 'crownDrop', pid: c.pid, x: this.crown.x, y: this.crown.y }); }
      }
      this.emit({ k: 'hit', pid: c.pid, by, kind, x: c.x, y: c.y, stun: 1 });
      return true;
    }
    c.hearts--; c.inv = CFG.INVULN; c.hitT = 0.5; c.lastBy = by;
    if (c.bubble > 0) { c.bubble = 0; this.emit({ k: 'pop', pid: c.pid, x: c.x, y: c.y }); }
    this.emit({ k: 'hit', pid: c.pid, by, kind, x: c.x, y: c.y, hearts: c.hearts });
    if (c.hearts <= 0) {
      c.alive = false; c.deadT = 0; this.deadOrder.push(c);
      const p = this.player(by); if (p && by !== c.pid) p.kos++;
      this.emit({ k: 'ko', pid: c.pid, by, x: c.x, y: c.y });
    }
    return true;
  }

  boost(id) {
    const c = this.car(id);
    if (!c || !c.alive || this.phase !== 'fight' || c.boostCd > 0 || c.bubble > 0 || (c.stun || 0) > 0 || this.goalT > 0) return;
    c.boostT = CFG.BOOST_T; c.boostCd = CFG.BOOST_CD;
    c.vx += Math.cos(c.h) * CFG.BOOST_V; c.vy += Math.sin(c.h) * CFG.BOOST_V;
    this.emit({ k: 'boost', pid: id, x: c.x, y: c.y });
  }

  // ---------- الصناديق ----------
  stepBoxes(dt, cs) {
    this.boxT -= dt;
    if (this.boxT <= 0 && this.boxes.length < CFG.BOXES) {
      this.boxT = CFG.BOX_EVERY;
      for (let k = 0; k < 20; k++) {
        let x = (this.rng() * 2 - 1) * (this.R * CFG.ASP - 2), y = (this.rng() * 2 - 1) * (this.R - 2);
        if (this.mode === 'race') { const p = this.track.pts[Math.floor(this.rng() * this.track.N)], o = (this.rng() - 0.5) * 2.4; x = p.x - p.ty * o; y = p.y + p.tx * o; }
        else if (!inside(x, y, this.R, 1.5)) continue;
        if (this.mode === 'soccer' && Math.abs(x) > this.R * CFG.ASP - 4) continue;
        if (cs.every(c => len(c.x - x, c.y - y) > 2.2) && this.boxes.every(b => len(b.x - x, b.y - y) > 2.5)) {
          this.boxes.push({ x, y, t: 0, id: Math.floor(this.rng() * 1e9) }); this.emit({ k: 'box', x, y }); break;
        }
      }
    }
    for (const b of this.boxes) b.t += dt;
    this.boxes = this.boxes.filter(b => {
      if (this.mode !== 'race' && !inside(b.x, b.y, this.R, 1)) return false;
      const c = cs.find(c => c.weapon === null && len(c.x - b.x, c.y - b.y) < CFG.CAR_R + CFG.BOX_R);
      if (!c) return true;
      const w = this.pickWeapon();
      c.weapon = w; c.ammo = WEAPONS[w].ammo; c.fireCd = 0.25;
      this.emit({ k: 'pick', pid: c.pid, w, x: b.x, y: b.y });
      return false;
    });
  }
  pickWeapon() {
    const tot = WKEYS.reduce((a, k) => a + WEAPONS[k].w, 0);
    let r = this.rng() * tot;
    for (const k of WKEYS) { r -= WEAPONS[k].w; if (r < 0) return k; }
    return 'bolt';
  }

  // ---------- الأسلحة ----------
  nearestEnemy(c, maxD = 1e9, skip = null, from = c) {
    let best = null, bd = maxD;
    for (const o of this.cars) {
      if (o === c || !o.alive || (skip && skip.has(o))) continue;
      if (this.mode === 'soccer' && c.team !== undefined && o.team === c.team) continue;
      const d = len(o.x - from.x, o.y - from.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  fire(id) {
    const c = this.car(id);
    if (!c || !c.alive || this.phase !== 'fight' || !c.weapon || c.fireCd > 0 || c.bubble > 0 || (c.stun || 0) > 0) return false;
    const w = c.weapon;
    const hx = Math.cos(c.h), hy = Math.sin(c.h);
    const ox = c.x + hx * (CFG.CAR_R + 0.3), oy = c.y + hy * (CFG.CAR_R + 0.3);
    if (w === 'bolt') this.shots.push({ k: w, x: ox, y: oy, vx: hx * 22, vy: hy * 22, owner: id, t: 0, life: 1.2 });
    else if (w === 'bubble') this.shots.push({ k: w, x: ox, y: oy, vx: hx * 12, vy: hy * 12, owner: id, t: 0, life: 2 });
    else if (w === 'firework') this.shots.push({ k: w, x: ox, y: oy, vx: hx * 15, vy: hy * 15, owner: id, t: 0, life: 0.85 });
    else if (w === 'rocket') this.shots.push({ k: w, x: ox, y: oy, vx: hx * 12, vy: hy * 12, owner: id, t: 0, life: 4, h: c.h });
    else if (w === 'laser') {
      // شعاع فوري: أول سيارة في الطريق
      let best = null, bt = 1e9;
      for (const o of this.cars) {
        if (o === c || !o.alive) continue;
        const rx = o.x - c.x, ry = o.y - c.y, t = rx * hx + ry * hy;
        if (t <= 0) continue;
        const perp = Math.abs(-rx * hy + ry * hx);
        if (perp < CFG.CAR_R + 0.25 && t < bt) { bt = t; best = o; }
      }
      // طول الشعاع حتى الجدار
      const BR = this.mode === 'race' || this.mode === 'sumo' ? CFG.R0 : this.R;
      let tw = 0; while (tw < 40 && inside(c.x + hx * tw, c.y + hy * tw, BR, 0)) tw += 0.1;
      const t = best ? bt : tw;
      this.emit({ k: 'laser', pid: id, x1: ox, y1: oy, x2: c.x + hx * t, y2: c.y + hy * t });
      if (best) this.damage(best, id, 'laser', hx, hy, 7);
    } else if (w === 'lightning') {
      const pts = [{ x: c.x, y: c.y }];
      const hitSet = new Set();
      let from = c, first = this.nearestEnemy(c, 10);
      let cur = first;
      while (cur && hitSet.size < 4) {
        hitSet.add(cur); pts.push({ x: cur.x, y: cur.y, pid: cur.pid });
        this.damage(cur, id, 'lightning', (cur.x - from.x) / (len(cur.x - from.x, cur.y - from.y) || 1), (cur.y - from.y) / (len(cur.x - from.x, cur.y - from.y) || 1), 4);
        from = cur; cur = this.nearestEnemy(c, 7, hitSet, from);
      }
      this.emit({ k: 'chain', pid: id, pts });
    }
    this.emit({ k: 'fire', pid: id, w, x: ox, y: oy });
    c.ammo--; c.fireCd = w === 'bolt' ? 0.28 : 0.4;
    if (c.ammo <= 0) { c.weapon = null; c.ammo = 0; }
    // ارتداد خفيف
    c.vx -= hx * 1.2; c.vy -= hy * 1.2;
    return true;
  }

  stepShots(dt) {
    const keep = [];
    for (const s of this.shots) {
      s.t += dt;
      if (s.k === 'rocket') {
        const owner = this.car(s.owner);
        const tgt = this.nearestEnemy(owner || { x: s.x, y: s.y }, 1e9, null, s);
        if (tgt && s.t > 0.2) {
          const want = Math.atan2(tgt.y - s.y, tgt.x - s.x);
          const d = ang(want - s.h), turn = 3.2 * dt;
          s.h += Math.abs(d) < turn ? d : Math.sign(d) * turn;
        }
        const sp = Math.min(15, 12 + s.t * 2);
        s.vx = Math.cos(s.h) * sp; s.vy = Math.sin(s.h) * sp;
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      let dead = false;
      const nx = s.vx / (len(s.vx, s.vy) || 1), ny = s.vy / (len(s.vx, s.vy) || 1);
      for (const o of this.cars) {
        if (!o.alive || (o.pid === s.owner && s.t < 0.5)) continue;
        if (o.pid === s.owner && s.k !== 'rocket') continue;
        if (len(o.x - s.x, o.y - s.y) < CFG.CAR_R + 0.3) {
          if (s.k === 'bolt') { this.damage(o, s.owner, 'bolt', nx, ny, 5); this.emit({ k: 'spark', x: s.x, y: s.y }); }
          else if (s.k === 'bubble') {
            if (o.inv <= 0) { o.bubble = 2; o.vx = nx * 2; o.vy = ny * 2; this.emit({ k: 'trap', pid: o.pid, by: s.owner, x: o.x, y: o.y }); }
          } else if (s.k === 'rocket') { this.damage(o, s.owner, 'rocket', nx, ny, 11); this.emit({ k: 'boom', x: s.x, y: s.y, big: 0 }); }
          else if (s.k === 'firework') this.explode(s);
          dead = true; break;
        }
      }
      if (!dead && !inside(s.x, s.y, this.mode === 'race' || this.mode === 'sumo' ? CFG.R0 : this.R, 0.2)) {
        dead = true;
        if (s.k === 'firework') this.explode(s);
        else this.emit({ k: s.k === 'rocket' ? 'boom' : 'spark', x: s.x, y: s.y, big: 0 });
      }
      if (!dead && s.t > s.life) {
        dead = true;
        if (s.k === 'firework') this.explode(s); else this.emit({ k: 'spark', x: s.x, y: s.y });
      }
      if (!dead) keep.push(s);
    }
    this.shots = keep;
  }
  explode(s) {
    this.emit({ k: 'boom', x: s.x, y: s.y, big: 1 });
    for (const o of this.cars) {
      if (!o.alive) continue;
      const dx = o.x - s.x, dy = o.y - s.y, d = len(dx, dy) || 0.01;
      if (d < 3) {
        const k = (1 - d / 3) * 12 + 3;
        if (d < 2.1 && o.pid !== s.owner) this.damage(o, s.owner, 'firework', dx / d, dy / d, k);
        else { o.vx += dx / d * k; o.vy += dy / d * k; }
      }
    }
  }

  // ---------- البوت ----------
  botThink(c, dt) {
    const B = c.bot; B.t -= dt;
    if (c.bubble > 0) return;
    let tx, ty, pow0 = null;
    const enemy = this.nearestEnemy(c);
    const m = this.mode;
    if (m === 'race') {
      const tr = this.track, ahead = tr.pts[(c.ti + 11) % tr.N];
      const lane = ((c.pid.charCodeAt(c.pid.length - 1) % 3) - 1) * 0.9;
      tx = ahead.x - ahead.ty * lane; ty = ahead.y + ahead.tx * lane; pow0 = 1;
    } else if (m === 'crown') {
      const cr = this.crown;
      if (cr.holder === c.pid) {
        if (enemy) { const ax = c.x - enemy.x, ay = c.y - enemy.y, d = len(ax, ay) || 1; tx = c.x + ax / d * 6 - c.x * 0.25; ty = c.y + ay / d * 6 - c.y * 0.35; }
      } else { const h = cr.holder && this.car(cr.holder); tx = h ? h.x + h.vx * 0.3 : cr.x; ty = h ? h.y + h.vy * 0.3 : cr.y; }
    } else if (m === 'bomb') {
      const b = this.bomb, h = b.holder && this.car(b.holder);
      if (h === c) { if (enemy) { tx = enemy.x + enemy.vx * 0.3; ty = enemy.y + enemy.vy * 0.3; pow0 = 1; } }
      else if (h) { const ax = c.x - h.x, ay = c.y - h.y, d = len(ax, ay) || 1; tx = c.x + ax / d * 6 - c.x * 0.3; ty = c.y + ay / d * 6 - c.y * 0.4; }
    } else if (m === 'sumo') {
      if (enemy) { tx = enemy.x + enemy.x * 0.15; ty = enemy.y + enemy.y * 0.15; }
      if (!inside(c.x, c.y, this.R, 2.6)) { tx = 0; ty = 0; pow0 = 1; }
    } else if (m === 'soccer') {
      const B = this.ball, gx = (c.team === 0 ? 1 : -1) * (this.R * CFG.ASP + 1);
      const dx = gx - B.x, dy = -B.y, d = len(dx, dy) || 1;
      const bx = B.x - dx / d * 2, by = B.y - dy / d * 2;
      const behind = ((c.x - B.x) * dx + (c.y - B.y) * dy) < 0;
      if ((behind && len(c.x - bx, c.y - by) < 3) || (behind && len(c.x - B.x, c.y - B.y) < 3.5)) { tx = B.x + dx / d * 2; ty = B.y + dy / d * 2; } else { tx = bx; ty = by; }
      pow0 = 1;
    }
    if (m === 'battle' && !c.weapon && this.boxes.length) {
      let bb = null, bd = 1e9;
      for (const b of this.boxes) { const d = len(b.x - c.x, b.y - c.y); if (d < bd) { bd = d; bb = b; } }
      if (bd < 7 || !enemy) { tx = bb.x; ty = bb.y; }
    }
    if (tx === undefined && enemy && m === 'battle') {
      // يحاول يجي من الجنب: يستهدف نقطة جنب الخصم
      const side = (c.pid.charCodeAt(c.pid.length - 1) % 2) ? 1 : -1;
      tx = enemy.x + Math.cos(enemy.h + side * 1.57) * 0.8 + enemy.vx * 0.25;
      ty = enemy.y + Math.sin(enemy.h + side * 1.57) * 0.8 + enemy.vy * 0.25;
    }
    if (tx === undefined) { tx = 0; ty = 0; }
    if (m !== 'battle' && !c.weapon && this.boxes.length && m !== 'soccer') {
      let bb = null, bd = 1e9; for (const b of this.boxes) { const d = len(b.x - c.x, b.y - c.y); if (d < bd) { bd = d; bb = b; } }
      if (bd < 3.5) { tx = bb.x; ty = bb.y; }
    }
    // ابعد عن الجدار
    if (m !== 'race' && m !== 'soccer' && !inside(c.x, c.y, this.R, 2.4)) { tx = tx * 0.4 - c.x * 0.3; ty = ty * 0.4 - c.y * 0.3; }
    let ix = tx - c.x, iy = ty - c.y;
    // تردد بسيط يخليه أقل مثالية
    if (B.t <= 0) { B.t = 0.4 + this.rng() * 0.6; B.wob = (this.rng() - 0.5) * 0.9; B.lazy = this.rng() < 0.18; }
    const a = Math.atan2(iy, ix) + (B.wob || 0) * (pow0 ? 0.15 : 0.5);
    const pow = pow0 || (B.lazy ? 0.45 : 0.92);
    c.ix = Math.cos(a) * pow; c.iy = Math.sin(a) * pow;
    if (enemy) {
      const ed = len(enemy.x - c.x, enemy.y - c.y);
      const aim = Math.abs(ang(Math.atan2(enemy.y - c.y, enemy.x - c.x) - c.h));
      if (c.weapon && c.fireCd <= 0 && this.rng() < dt * 2.2) {
        const w = c.weapon;
        const ok = w === 'rocket' || (w === 'lightning' && ed < 9.5) || (aim < 0.22 && ed < (w === 'firework' ? 7 : w === 'bubble' ? 9 : 14));
        if (ok) this.fire(c.pid);
      }
      if (c.boostCd <= 0 && aim < 0.3 && ed < 4.2 && this.rng() < dt * 3 && m !== 'race' && !(m === 'bomb' && this.bomb.holder !== c.pid)) this.boost(c.pid);
      if (m === 'race' && c.boostCd <= 0 && Math.abs(c.w || 0) < 0.6 && this.rng() < dt * 0.8) this.boost(c.pid);
    }
  }

  // ---------- عرض الجوال ----------
  viewFor(id) {
    const p = this.player(id);
    const c = this.car(id);
    const me = p ? { name: p.name, color: p.color, wins: p.wins, kos: p.kos } : null;
    const v = { phase: this.phase, me, round: this.round, rounds: this.rounds || CFG.ROUNDS, bots: this.bots, mode: this.mode,
      n: this.connected().length, taken: this.players.map(x => x.color) };
    if (this.phase === 'lobby') v.modes = this.modesOn;
    if (c) {
      v.car = { hearts: c.hearts, alive: c.alive, w: c.weapon, ammo: c.ammo, cd: +(c.boostCd / CFG.BOOST_CD).toFixed(2), bub: c.bubble > 0, hit: c.hitT > 0, stun: (c.stun || 0) > 0 };
      v.place = c.place;
      if (this.mode === 'race') {
        const order = this.cars.slice().sort((a, b) => this.rankKey(b) - this.rankKey(a));
        v.race = { lap: Math.max(1, Math.min(CFG.LAPS, Math.floor((c.dist || 0) / this.track.N) + 1)), fin: !!c.fin, laps: CFG.LAPS, pos: order.indexOf(c) + 1, n: order.length };
      } else if (this.mode === 'crown' && this.crown) v.crown = { has: this.crown.holder === id, t: Math.floor(c.crownT || 0), goal: CFG.CROWN_GOAL };
      else if (this.mode === 'bomb' && this.bomb) v.bomb = { has: this.bomb.holder === id, t: this.bomb.holder === id ? Math.ceil(this.bomb.t) : 0 };
      else if (this.mode === 'soccer' && this.score) v.soccer = { team: c.team, score: this.score };
    } else v.spec = true;
    if (this.phase === 'intro') v.count = Math.ceil(this.phaseT);
    if (this.phase === 'roundEnd') { v.won = this.roundWinners.includes(id); v.wname = this.roundWinner ? (this.player(this.roundWinner) || {}).name : null; v.wteam = this.winTeam ?? null; }
    if (this.phase === 'final') { const st = this.standings(); v.rank = st.findIndex(x => x.id === id) + 1; v.champ = st[0] ? st[0].name : ''; }
    return v;
  }
}
