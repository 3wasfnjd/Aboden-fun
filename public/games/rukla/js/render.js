// رسم ملعب «ركلات الحارة» على كانفس 1920×1080 — منظور حقيقي بالأمتار (scene.js)
import { COLORS } from './game.js?v=3';
import { GW, GH, GZ, BR, GRAV, camera, proj as P, aimWorld, drawPitch, drawNet as netDraw, drawPosts as postsDraw } from './scene.js?v=1';

const W = 1920, H = 1080, TAU = Math.PI * 2;
// كاميرا خلف نقطة الجزاء: المرمى بعيد ١١ م مثل البث الحقيقي
export const CAM = camera(1926, 7.55, 1.984, 960, 444);
const proj = (X, Y, Z) => P(CAM, X, Y, Z);
const BG_SHIFT = -45;                                  // نرفع المدرجات شوي عشان يكون فيه عشب ورا المرمى
export const GOAL = (() => { const a = proj(-GW / 2, GH, GZ), b = proj(GW / 2, 0, GZ); return { L: a.x, R: b.x, T: a.y, G: b.y }; })();
const SPOT = (() => { const p = proj(0, BR, 0); return { x: p.x, y: p.y, d: 2 * BR * p.k }; })();
const KZ = GZ - 0.25;                                  // الحارس واقف قدام الخط بشوي
const IMG = {};
const parts = [], fw = [];
let shake = 0, flash = 0, cheer = 0, ripple = null, lastT = 0, grain = null;

function img(n) { const i = new Image(); i.src = new URL('../art/' + n + '.webp?v=2', import.meta.url).href; return i; }
export function preload() {
  for (const n of ['stadium', 'keeper_ready', 'keeper_jump', 'keeper_catch', 'keeper_dive', 'ball', 'trophy']) IMG[n] = img(n);
  for (const c of COLORS) { IMG['kicker_' + c.id] = img('kicker_' + c.id); IMG['kick_' + c.id] = img('kick_' + c.id); }
}
const ok = i => i && i.complete && i.naturalWidth;
const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const colOf = id => (COLORS.find(c => c.id === id) || COLORS[0]).c;
const sgn = v => v < 0 ? -1 : 1;

export function aimPoint(a) { const w = aimWorld(a), p = proj(w.X, w.Y, GZ); return { x: p.x, y: p.y }; }

// ---------- خطة الركلة ----------
// النتيجة تجي من منطق اللعبة، وهنا نحوّلها لحركة فيزيائية: طيران بجاذبية ولفّة، وبعد الضربة ارتداد حقيقي
export const KICK_AT = 0.62;
export function planShot(s) {
  const r = mulberry(s.seed);
  const A = s.aim || { u: [0.13, 0.5, 0.87][s.col], v: [0.8, 0.26][s.row], c: 0 };
  const T = aimWorld(A);
  if (s.result === 'post') { if (A.v >= 0.95) T.Y = GH + 0.04; else T.X = sgn(T.X) * (GW / 2 + 0.02); }
  const power = clamp(s.power || 0.5, 0, 1);
  const ft = Math.hypot(GZ, T.X) / (13 + 17 * power);
  const ax = -(A.c || 0) * 22, ay = -GRAV;
  const fl = { ft, ax, ay, vx: (T.X - 0.5 * ax * ft * ft) / ft, vy: (T.Y - BR - 0.5 * ay * ft * ft) / ft, vz: GZ / ft };
  const endP = proj(T.X, T.Y, GZ);
  const plan = { dur: ft, impact: KICK_AT + ft, fl, T, end: { x: endP.x, y: endP.y } };
  plan.flyOut = s.result === 'over' || s.result === 'wide';

  // ---- الحارس ----
  const k = s.keep;
  let kt = { X: [-2.75, 0, 2.75][k.col], Y: k.row === 0 ? 1.95 : 0.5 };
  if (s.result === 'save') kt = { X: clamp(T.X, -3.45, 3.45), Y: T.Y };
  else if (s.result === 'goal' && k.col === s.col) {
    // نفس الجهة بس ما لحقها: أطراف الأصابع تفوت الكورة
    if (Math.abs(T.X) > 0.8) kt = { X: T.X - sgn(T.X) * (0.55 + r() * 0.3), Y: T.Y + (T.Y > 1.3 ? -0.45 : 0.35) };
    else kt = { X: T.X + (r() < 0.5 ? -0.9 : 0.9), Y: T.Y > 1.2 ? 0.5 : 1.9 };
  }
  let pose = Math.abs(kt.X) < 0.75 ? (kt.Y > 1.45 ? 'jump' : 'catch') : 'dive';
  if (pose === 'catch' && s.result !== 'save' && kt.Y < 1.45) pose = 'ready';
  const caught = s.result === 'save' && (pose === 'catch' || (power < 0.5 && r() < 0.6));
  plan.keeper = { X: kt.X, Y: kt.Y, pose, flip: kt.X > 0, catch: caught, col: k.col, row: k.row, x: proj(kt.X, 0, KZ).x };

  // ---- بعد الضربة: نحسب المسار مقدماً ----
  const v0 = { x: fl.vx + fl.ax * ft, y: fl.vy + fl.ay * ft, z: fl.vz };
  const pos = { x: T.X, y: T.Y, z: GZ }, v = { ...v0 };
  if (s.result === 'save' && !caught) {
    const side = Math.abs(T.X) < 0.3 ? (r() < 0.5 ? -1 : 1) : sgn(T.X);
    v.x = side * (2.4 + r() * 2.2) + v0.x * 0.15; v.y = T.Y > 1.4 ? 3 + r() * 2 : 1.2 + r() * 1.5; v.z = -Math.abs(v0.z) * (0.18 + r() * 0.12);
  } else if (s.result === 'post') {
    if (A.v >= 0.95) { v.x = v0.x * 0.6; v.y = -2.2 - r(); v.z = -Math.abs(v0.z) * 0.42; }
    else { v.x = sgn(T.X) * (2 + r() * 1.5); v.y = v0.y * 0.5; v.z = -Math.abs(v0.z) * 0.38; }
  }
  const path = [], dt = 1 / 120;
  for (let i = 0; i < 360; i++) {
    if (s.result === 'goal' && pos.z > GZ + 0.1) {
      const d = Math.exp(-9 * dt); v.z *= d; v.x *= Math.exp(-4 * dt); v.y *= Math.exp(-2 * dt);
      if (pos.z > GZ + 1.75) { pos.z = GZ + 1.75; v.z = Math.min(0, v.z); }
    }
    v.y -= GRAV * dt;
    pos.x += v.x * dt; pos.y += v.y * dt; pos.z += v.z * dt;
    if (pos.y < BR) { pos.y = BR; if (v.y < -1) v.y = -v.y * 0.5; else v.y = 0; v.x *= 0.85; v.z *= 0.85; }
    path.push({ x: pos.x, y: pos.y, z: pos.z });
  }
  plan.after = path;
  return plan;
}
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- الخلفية ----------
const LIGHTS = [[165, 154 + BG_SHIFT], [510, 371 + BG_SHIFT], [1387, 371 + BG_SHIFT], [1753, 154 + BG_SHIFT]];
const STANDS_Y = 612;   // وين تنتهي المدرجات بعد الرفع
function drawStadium(ctx, t) {
  const bg = IMG.stadium;
  ctx.fillStyle = '#0b1730'; ctx.fillRect(0, 0, W, H);
  if (ok(bg)) {
    ctx.drawImage(bg, 0, BG_SHIFT, W, H);
    if (cheer > 0.02) {
      const dy = -Math.abs(Math.sin(t * 15)) * 7 * cheer;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 250 + BG_SHIFT, W, 360); ctx.clip();
      ctx.drawImage(bg, 0, 250 * bg.naturalHeight / H, bg.naturalWidth, 360 * bg.naturalHeight / H, 0, 250 + BG_SHIFT + dy, W, 360);
      ctx.restore();
    }
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  LIGHTS.forEach(([x, y], i) => {
    const p = 0.75 + 0.25 * Math.sin(t * 1.7 + i * 1.3);
    const g = ctx.createRadialGradient(x, y, 4, x, y, 170 * p);
    g.addColorStop(0, 'rgba(255,250,225,.55)'); g.addColorStop(0.3, 'rgba(255,230,170,.18)'); g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 200, y - 200, 400, 400);
  });
  for (let i = 0; i < 26; i++) {
    const ph = (t * (0.3 + (i % 7) * 0.05) + i * 0.37) % 1;
    if (ph > 0.06) continue;
    const x = (i * 733) % W, y = 230 + ((i * 197) % 300);
    const a = 1 - ph / 0.06, gg = ctx.createRadialGradient(x, y, 0, x, y, 14);
    gg.addColorStop(0, `rgba(255,255,255,${a})`); gg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gg; ctx.fillRect(x - 14, y - 14, 28, 28);
  }
  ctx.restore();
  // لوحات إعلانات LED ورا المرمى
  const bz = 15.4, a = proj(-40, 0.62, bz), b = proj(40, 0, bz);
  const lg = ctx.createLinearGradient(0, a.y, 0, b.y);
  lg.addColorStop(0, '#1b3d7e'); lg.addColorStop(1, '#0c1d44');
  ctx.fillStyle = lg; ctx.fillRect(0, a.y, W, b.y - a.y);
  const seg = 300, off = (t * 30) % seg;
  ctx.font = `800 ${Math.round((b.y - a.y) * 0.55)}px Alexandria, sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  for (let x = -seg; x < W + seg; x += seg) {
    const i = Math.round((x + seg) / seg);
    ctx.fillStyle = i % 2 ? 'rgba(245,192,74,.55)' : 'rgba(255,255,255,.35)';
    ctx.fillText(i % 2 ? 'ركلات الحارة' : '⚽', x + off, (a.y + b.y) / 2 + 1);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + off + seg / 2, a.y, 2, b.y - a.y);
  }
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(0, a.y, W, 2);
  // العشب بمنظور حقيقي
  drawPitch(ctx, CAM, bz, -1.5, { c1: '#2f8e40', c2: '#287f38' });
  if (!grain) grain = makeGrain();
  ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, b.y, W, H - b.y); ctx.restore();
  // إضاءة الكشافات على العشب
  const lit = ctx.createRadialGradient(960, 700, 60, 960, 760, 1100);
  lit.addColorStop(0, 'rgba(255,245,200,.16)'); lit.addColorStop(1, 'rgba(0,10,20,.35)');
  ctx.fillStyle = lit; ctx.fillRect(0, b.y, W, H - b.y);
  // ظل المرمى
  const g0 = proj(-GW / 2, 0, GZ), g1 = proj(GW / 2, 0, GZ + 2);
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(960, (g0.y + g1.y) / 2 + 4, (g1.x - g0.x) * 0.55 + 40, 16, 0, 0, TAU); ctx.fill();
}
function makeGrain() {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const x = c.getContext('2d');
  for (let i = 0; i < 2600; i++) {
    const l = Math.random();
    x.fillStyle = l < 0.5 ? `rgba(10,40,12,${0.3 + Math.random() * 0.4})` : `rgba(160,220,120,${0.15 + Math.random() * 0.3})`;
    x.fillRect(Math.random() * 160, Math.random() * 160, 1 + Math.random() * 1.5, 2 + Math.random() * 3);
  }
  return c;
}

// ---------- الشبكة والقائمين ----------
function netDisp(x, y, t) {
  if (!ripple) return [0, 0];
  const age = t - ripple.t; if (age > 2.4) { ripple = null; return [0, 0]; }
  const dx = x - ripple.x, dy = y - ripple.y, r = Math.hypot(dx, dy);
  const env = Math.exp(-r * r / (2 * 110 * 110)) * Math.exp(-age * 2.4);
  const w = Math.cos(r * 0.06 - age * 16);
  const a = ripple.a * env * w;
  return [dx / (r || 1) * a * 0.35, a * 0.8 + Math.abs(a) * 0.3];
}

// ---------- الحارس ----------
// كل شي بالأمتار: الطول ١٫٩ م، والارتماءة توصل يدّه لنقطة الهدف بالضبط
function drawKeeper(ctx, game, st, t) {
  const sh = st.shot && st.plan;
  let pose = 'ready', X = Math.sin(t * 1.4) * 0.22, Y = 0, lift = 0;
  if (game.phase === 'aim' || game.phase === 'turn') lift = Math.abs(Math.sin(t * 5)) * 0.07;
  let dive = null;
  if (sh) {
    const k = st.plan.keeper, ft = st.plan.dur;
    const ta = st.t - KICK_AT + 0.06, reach = ft + 0.04, e = easeOut(clamp(ta / reach, 0, 1));
    const X0 = Math.sin((st.now - st.t + KICK_AT) * 1.4) * 0.22;
    if (ta > 0) {
      if (k.pose === 'dive') {
        const hx = lerp(X0 + sgn(k.X) * 0.4, k.X, e), hy = lerp(1.0, k.Y, e);
        // بعد ما يوصل: يطيح على الأرض
        const fall = clamp((ta - reach - 0.2) / 0.4, 0, 1);
        dive = { hx, hy: lerp(hy, Math.max(0.35, k.Y * 0.25), ease(fall)), flip: k.flip, tilt: clamp((k.Y - 0.9) * 0.28, -0.25, 0.4) * (1 - fall * 0.8) };
        pose = 'dive';
      } else if (k.pose === 'jump') { pose = 'jump'; X = lerp(X0, k.X, e); lift = Math.sin(clamp(ta / (reach * 2.2), 0, 1) * Math.PI) * Math.max(0.25, k.Y - 1.9); }
      else if (k.pose === 'catch') { pose = k.catch || ta < reach ? 'catch' : 'ready'; X = lerp(X0, k.X, e); }
      else { X = lerp(X0, k.X, e); lift = -0.06 * e; }
    } else X = X0;
    st.keeperPose = pose;
    st.keeperHands = dive ? { X: dive.hx, Y: dive.hy } : { X, Y: pose === 'catch' ? 0.95 : 1.9 + lift };
  }
  const im = IMG['keeper_' + pose];
  const gx = dive ? dive.hx + (dive.flip ? -1 : 1) * 1.0 : X;
  const sp = proj(gx, 0, KZ);
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(sp.x, sp.y + 2, (dive ? 1.15 : 0.45) * sp.k, 0.09 * sp.k, 0, 0, TAU); ctx.fill(); ctx.restore();
  if (!ok(im)) return;
  ctx.save();
  if (dive) {
    const k = proj(0, 0, KZ).k, w = 2.3 * k, h = w * im.naturalHeight / im.naturalWidth;
    const hp = proj(dive.hx, dive.hy, KZ);
    const dir = dive.flip ? -1 : 1, rot = dive.tilt * dir;
    // اليد قدّام الصورة (٥٪ من الطرف، ٧٢٪ من فوق)
    let ox = dir * (0.5 - 0.05) * w, oy = -(0.72 - 0.5) * h;
    const c = Math.cos(rot), s = Math.sin(rot);
    ctx.translate(hp.x + ox * c - oy * s, hp.y + ox * s + oy * c); ctx.rotate(rot); ctx.scale(dir, 1);
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
  } else {
    const hm = pose === 'jump' ? 2.3 : pose === 'catch' ? 1.6 : 1.9;
    const base = proj(X, Y + lift, KZ), h = hm * base.k, w = h * im.naturalWidth / im.naturalHeight;
    ctx.drawImage(im, base.x - w / 2, base.y - h, w, h);
  }
  ctx.restore();
}

// ---------- اللاعب ----------
function drawKicker(ctx, game, st, t) {
  const k = game.kicker(); if (!k) return;
  if (game.phase === 'intro' || game.phase === 'between' || game.phase === 'sdIntro' || game.phase === 'final') return;
  let X = -1.05, Z = -1.35, pose = 'kicker', a = 1;
  if (game.phase === 'turn') { const e = easeOut(clamp(game.t / 0.9, 0, 1)); X = lerp(-2.4, -1.05, e); a = e; }
  if (st.shot) {
    const tt = st.t, e = ease(clamp(tt / KICK_AT, 0, 1));
    X = lerp(-1.05, -0.42, e); Z = lerp(-1.35, -0.42, e);
    if (tt > KICK_AT - 0.18) pose = 'kick';
    if (tt > KICK_AT + 0.1) a = clamp(1 - (tt - KICK_AT - 0.1) / 0.35, 0.4, 1);   // يشف عشان ما يغطي المرمى
  }
  const im = IMG[pose + '_' + k.color]; if (!ok(im)) return;
  const f = proj(X, 0, Z), h = 1.5 * f.k * (pose === 'kick' ? 0.97 : 1), w = h * im.naturalWidth / im.naturalHeight;
  const bob = st.shot ? 0 : Math.sin(t * 2.2) * 3;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(f.x, f.y - 6, w * 0.4, 0.12 * f.k, 0, 0, TAU); ctx.fill();
  ctx.drawImage(im, f.x - w / 2 + (pose === 'kick' ? 0.08 * f.k : 0), f.y - h + bob, w, h);
  ctx.restore();
}

// ---------- الكورة ----------
function ballWorld(st) {
  const p = st.plan, tt = st.t;
  if (!st.shot || tt < KICK_AT) return { x: 0, y: BR, z: 0, rot: 0 };
  const t = tt - KICK_AT, F = p.fl;
  if (t <= F.ft) return { x: F.vx * t + 0.5 * F.ax * t * t, y: Math.max(BR, BR + F.vy * t + 0.5 * F.ay * t * t), z: F.vz * t, rot: t * 26 };
  const s = st.shot, t2 = t - F.ft;
  if (s.result === 'save' && p.keeper.catch) {
    const hnd = st.keeperHands || { X: p.T.X, Y: p.T.Y };
    return { x: hnd.X, y: Math.max(BR, hnd.Y - (st.keeperPose === 'dive' ? 0.05 : 0)), z: KZ - 0.15, rot: F.ft * 26, hold: true };
  }
  const i = clamp(Math.floor(t2 * 120), 0, p.after.length - 1), q = p.after[i];
  let fade = 1;
  if (p.flyOut) fade = clamp(1 - t2 / 0.9, 0, 1);
  else if (t2 > 2.2) fade = clamp(1 - (t2 - 2.2) / 0.5, 0, 1);
  return { x: q.x, y: q.y, z: q.z, rot: F.ft * 26 + t2 * 14, fade };
}
function drawBall(ctx, w) {
  if (!w || w.fade === 0) return;
  if (w.hold && st0 && st0.keeperPose === 'catch') return; // في حضن الحارس (الصورة فيها الكورة)
  const c = proj(w.x, w.y, w.z), g = proj(w.x, 0, w.z), d = Math.max(8, 2 * BR * c.k);
  const im = IMG.ball;
  ctx.save(); ctx.globalAlpha = w.fade == null ? 1 : w.fade;
  const hgt = w.y - BR, sa = clamp(0.45 - hgt * 0.12, 0.06, 0.45);
  ctx.fillStyle = `rgba(0,0,0,${sa})`; ctx.beginPath(); ctx.ellipse(g.x, g.y, d * (0.55 + hgt * 0.08), d * 0.16, 0, 0, TAU); ctx.fill();
  ctx.translate(c.x, c.y); ctx.rotate(w.rot);
  if (ok(im)) ctx.drawImage(im, -d / 2, -d / 2, d, d);
  else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, d / 2, 0, TAU); ctx.fill(); }
  ctx.restore();
}
let st0 = null;

// ---------- مؤثرات ----------
export function burst(x, y, n, cols, sp, life, size, kind = 'conf', grav = 600) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = sp * (0.35 + Math.random() * 0.65);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, life: life * (0.6 + Math.random() * 0.7), t: 0, c: cols[i % cols.length], s: size * (0.6 + Math.random() * 0.8), kind, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, g: grav });
  }
}
export function firework(x, y, col) {
  fw.push({ x, y: H + 20, tx: x, ty: y, t: 0, col, done: false });
}
function stepParts(ctx, dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
    p.vy += p.g * dt; p.vx *= Math.exp(-1.2 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    const k = 1 - p.t / p.life;
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.6); ctx.translate(p.x, p.y);
    if (p.kind === 'conf') { ctx.rotate(p.r); ctx.scale(1, Math.abs(Math.cos(p.r * 1.7)) + 0.2); ctx.fillStyle = p.c; ctx.fillRect(-p.s, -p.s * 0.5, p.s * 2, p.s); }
    else if (p.kind === 'spark') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(0, 0, p.s * k, 0, TAU); ctx.fill(); }
    else if (p.kind === 'puff') { ctx.fillStyle = p.c; ctx.globalAlpha = k * 0.5; ctx.beginPath(); ctx.arc(0, 0, p.s * (2 - k), 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  for (let i = fw.length - 1; i >= 0; i--) {
    const f = fw[i]; f.t += dt;
    if (!f.done) {
      const e = easeOut(clamp(f.t / 0.9, 0, 1)); const x = f.tx, y = lerp(H + 20, f.ty, e);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); ctx.restore();
      if (Math.random() < 0.7) parts.push({ x, y: y + 8, vx: (Math.random() - .5) * 30, vy: 40, life: 0.4, t: 0, c: '#ffcf7a', s: 3, kind: 'spark', r: 0, vr: 0, g: 0 });
      if (f.t >= 0.9) { f.done = true; burst(x, y, 70, [f.col, '#ffd23a', '#ffffff'], 520, 1.5, 4, 'spark', 160); }
    } else fw.splice(i, 1);
  }
}

// ---------- الإطار ----------
export function onShotEvent(kind, st) {
  const s = st.shot, p = st.plan;
  if (kind === 'impact') {
    if (s.result === 'goal') {
      const bk = proj(clamp(p.T.X, -GW / 2 + 0.3, GW / 2 - 0.3), Math.min(p.T.Y, GH - 0.3), GZ + 1.6);
      ripple = { x: bk.x, y: bk.y, t: st.now + 0.08, a: 30 };
      shake = 14; flash = 0.45; cheer = 1;
      const col = colOf(st.color);
      burst(p.end.x, p.end.y, 80, [col, '#ffd23a', '#ffffff', '#ff8a1f'], 800, 2.2, 8);
      burst(960, 200, 60, [col, '#ffd23a', '#ffffff'], 700, 2.6, 8);
    } else if (s.result === 'post') { shake = 10; burst(p.end.x, p.end.y, 24, ['#fff', '#ffe08a'], 460, 0.5, 4, 'spark', 300); }
    else if (s.result === 'save') { shake = 6; burst(p.end.x, p.end.y, 16, ['#fff', '#ff8a1f'], 340, 0.4, 4, 'spark', 200); cheer = 0.35; }
  }
  if (kind === 'kick') burst(SPOT.x, SPOT.y + SPOT.d * 0.4, 14, ['rgba(180,220,140,1)', 'rgba(255,255,255,1)'], 200, 0.5, 5, 'puff', 300);
}

export function draw(ctx, game, st, now) {
  const dt = Math.min(0.05, lastT ? now - lastT : 0.016); lastT = now;
  st.now = now; st0 = st;
  shake *= Math.exp(-7 * dt); flash = Math.max(0, flash - dt * 2.2); cheer = Math.max(0, cheer - dt * 0.35);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // تقريب سينمائي نحو المرمى وقت الركلة
  let zoom = 1;
  if (st.shot) zoom = 1 + 0.14 * ease(clamp(st.t / (KICK_AT + st.plan.dur), 0, 1)) - 0.08 * clamp((st.t - 2.2) / 1.5, 0, 1);
  const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
  const cy = lerp(540, (GOAL.T + GOAL.G) / 2 + 40, clamp((zoom - 1) / 0.14, 0, 1));
  ctx.translate(960 + sx, cy + sy); ctx.scale(zoom, zoom); ctx.translate(-960, -cy);
  drawStadium(ctx, now);
  netDraw(ctx, CAM, (x, y) => netDisp(x, y, now), 0.45);
  const b = ballWorld(st);
  const behind = b && b.z > GZ - 0.05;
  if (behind) drawBall(ctx, b);
  drawKeeper(ctx, game, st, now);
  postsDraw(ctx, CAM);
  if (!behind) drawBall(ctx, b);
  drawKicker(ctx, game, st, now);
  // الحارس قرأ اللاعب
  if (st.shot && st.shot.keep.read && st.t > KICK_AT - 0.3 && st.t < KICK_AT + 2.6) {
    const k = clamp((st.t - KICK_AT + 0.3) / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = k; ctx.translate(clamp(st.plan.keeper.x, GOAL.L + 60, GOAL.R - 60), GOAL.T - 50 - k * 10);
    ctx.fillStyle = 'rgba(11,23,48,.88)'; ctx.strokeStyle = '#F5C04A'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-92, -30, 184, 60, 30) : ctx.rect(-92, -30, 184, 60); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '700 30px Alexandria, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🧠 حفظك!', 0, 2); ctx.restore();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  stepParts(ctx, dt);
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.42, W / 2, H * 0.55, W * 0.7);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(5,10,25,.6)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (flash > 0) { ctx.fillStyle = `rgba(255,250,230,${flash * 0.6})`; ctx.fillRect(0, 0, W, H); }
}
export function celebrate() { cheer = 1; }
export function trophyImg() { return IMG.trophy; }
