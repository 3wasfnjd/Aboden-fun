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
  ROUNDS: 5, WIN_TO: 3, INTRO: 3.6, ROUND_END: 4.5,
};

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
    this.roundWinner = null;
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
    this.cars = ps.map((p, i) => {
      const a = off + i / n * TAU, r = n > 4 ? 6.8 : 6.2;
      return {
        pid: p.id, x: Math.cos(a) * r * 1.9, y: Math.sin(a) * r, vx: 0, vy: 0, h: a + Math.PI,
        ix: 0, iy: 0, hearts: CFG.HEARTS, alive: true, inv: 0, boostT: 0, boostCd: 0,
        weapon: null, ammo: 0, bubble: 0, hitT: 0, lastBy: null, deadT: 0, place: 0, fireCd: 0,
        bot: p.bot ? { t: 0, tx: 0, ty: 0, wantFire: 0 } : null,
      };
    });
    this.shots = []; this.boxes = []; this.boxT = 1.2; this.R = CFG.R0;
    this.t = 0; this.phase = 'intro'; this.phaseT = CFG.INTRO; this.roundWinner = null; this.deadOrder = [];
    this.emit({ k: 'intro', round: this.round });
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
      this.endRound(w);
    }
  }

  endRound(w) {
    this.phase = 'roundEnd'; this.phaseT = CFG.ROUND_END;
    this.roundWinner = w ? w.pid : null;
    if (w) { const p = this.player(w.pid); if (p) p.wins++; }
    // ترتيب الجولة
    const alive = this.cars.filter(c => c.alive).sort((a, b) => b.hearts - a.hearts);
    const order = [...alive, ...this.deadOrder.slice().reverse()];
    order.forEach((c, i) => { c.place = i + 1; });
    this.emit({ k: 'roundEnd', pid: this.roundWinner });
  }
  afterRound() {
    const ps = this.players;
    const top = Math.max(0, ...ps.map(p => p.wins));
    if (top >= CFG.WIN_TO || this.round >= CFG.ROUNDS) { this.phase = 'final'; this.emit({ k: 'final' }); }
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
      if (c.bubble > 0) {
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
      const sp = len(c.vx, c.vy), cap = c.boostT > 0 ? CFG.MAX_V + CFG.BOOST_V : CFG.MAX_V * 1.15;
      if (sp > cap) { c.vx *= cap / sp; c.vy *= cap / sp; }
      c.x += c.vx * dt; c.y += c.vy * dt;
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
    if (!c || !c.alive || this.phase !== 'fight' || c.boostCd > 0 || c.bubble > 0) return;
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
        const x = (this.rng() * 2 - 1) * (this.R * CFG.ASP - 2), y = (this.rng() * 2 - 1) * (this.R - 2);
        if (!inside(x, y, this.R, 1.5)) continue;
        if (cs.every(c => len(c.x - x, c.y - y) > 2.2) && this.boxes.every(b => len(b.x - x, b.y - y) > 2.5)) {
          this.boxes.push({ x, y, t: 0, id: Math.floor(this.rng() * 1e9) }); this.emit({ k: 'box', x, y }); break;
        }
      }
    }
    for (const b of this.boxes) b.t += dt;
    this.boxes = this.boxes.filter(b => {
      if (!inside(b.x, b.y, this.R, 1)) return false;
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
      const d = len(o.x - from.x, o.y - from.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  fire(id) {
    const c = this.car(id);
    if (!c || !c.alive || this.phase !== 'fight' || !c.weapon || c.fireCd > 0 || c.bubble > 0) return false;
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
      let tw = 0; while (tw < 40 && inside(c.x + hx * tw, c.y + hy * tw, this.R, 0)) tw += 0.1;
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
      if (!dead && !inside(s.x, s.y, this.R, 0.2)) {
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
    let tx, ty;
    const enemy = this.nearestEnemy(c);
    if (!c.weapon && this.boxes.length) {
      let bb = null, bd = 1e9;
      for (const b of this.boxes) { const d = len(b.x - c.x, b.y - c.y); if (d < bd) { bd = d; bb = b; } }
      if (bd < 7 || !enemy) { tx = bb.x; ty = bb.y; }
    }
    if (tx === undefined && enemy) {
      // يحاول يجي من الجنب: يستهدف نقطة جنب الخصم
      const side = (c.pid.charCodeAt(c.pid.length - 1) % 2) ? 1 : -1;
      tx = enemy.x + Math.cos(enemy.h + side * 1.57) * 0.8 + enemy.vx * 0.25;
      ty = enemy.y + Math.sin(enemy.h + side * 1.57) * 0.8 + enemy.vy * 0.25;
    }
    if (tx === undefined) { tx = 0; ty = 0; }
    // ابعد عن الجدار
    if (!inside(c.x, c.y, this.R, 2.4)) { tx = tx * 0.4 - c.x * 0.3; ty = ty * 0.4 - c.y * 0.3; }
    let ix = tx - c.x, iy = ty - c.y; const m = len(ix, iy) || 1;
    // تردد بسيط يخليه أقل مثالية
    if (B.t <= 0) { B.t = 0.4 + this.rng() * 0.6; B.wob = (this.rng() - 0.5) * 0.9; B.lazy = this.rng() < 0.18; }
    const a = Math.atan2(iy, ix) + (B.wob || 0) * 0.5;
    const pow = B.lazy ? 0.45 : 0.92;
    c.ix = Math.cos(a) * pow; c.iy = Math.sin(a) * pow;
    if (enemy) {
      const ed = len(enemy.x - c.x, enemy.y - c.y);
      const aim = Math.abs(ang(Math.atan2(enemy.y - c.y, enemy.x - c.x) - c.h));
      if (c.weapon && c.fireCd <= 0 && this.rng() < dt * 2.2) {
        const w = c.weapon;
        const ok = w === 'rocket' || (w === 'lightning' && ed < 9.5) || (aim < 0.22 && ed < (w === 'firework' ? 7 : w === 'bubble' ? 9 : 14));
        if (ok) this.fire(c.pid);
      }
      if (c.boostCd <= 0 && aim < 0.3 && ed < 4.2 && this.rng() < dt * 3) this.boost(c.pid);
    }
  }

  // ---------- عرض الجوال ----------
  viewFor(id) {
    const p = this.player(id);
    const c = this.car(id);
    const me = p ? { name: p.name, color: p.color, wins: p.wins, kos: p.kos } : null;
    const v = { phase: this.phase, me, round: this.round, rounds: CFG.ROUNDS, winTo: CFG.WIN_TO, bots: this.bots,
      n: this.connected().length, taken: this.players.map(x => x.color) };
    if (c) {
      v.car = { hearts: c.hearts, alive: c.alive, w: c.weapon, ammo: c.ammo, cd: +(c.boostCd / CFG.BOOST_CD).toFixed(2), bub: c.bubble > 0, hit: c.hitT > 0 };
      v.place = c.place;
    } else v.spec = true;
    if (this.phase === 'intro') v.count = Math.ceil(this.phaseT);
    if (this.phase === 'roundEnd') { v.won = this.roundWinner === id; v.wname = this.roundWinner ? (this.player(this.roundWinner) || {}).name : null; }
    if (this.phase === 'final') { const st = this.standings(); v.rank = st.findIndex(x => x.id === id) + 1; v.champ = st[0] ? st[0].name : ''; }
    return v;
  }
}
