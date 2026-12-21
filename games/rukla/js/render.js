// رسم ملعب «ركلات الحارة» على كانفس 1920×1080
import { COLORS } from './game.js?v=3';

const W = 1920, H = 1080, TAU = Math.PI * 2;
// المرمى على الشاشة
export const GOAL = { L: 470, R: 1450, T: 318, G: 650 };
const BACK = { L: GOAL.L + 78, R: GOAL.R - 78, T: GOAL.T + 46, G: GOAL.G - 30 };
const SPOT = { x: 960, y: 935 };
const IMG = {};
const parts = [], fw = [];
let shake = 0, flash = 0, cheer = 0, ripple = null, lastT = 0;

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

export function zonePoint(zone) {
  const col = zone % 3, row = Math.floor(zone / 3);
  return { x: lerp(GOAL.L, GOAL.R, [0.15, 0.5, 0.85][col]), y: lerp(GOAL.T, GOAL.G, [0.24, 0.74][row]) };
}

// ---------- كاميرا الملعب (منظور حقيقي بالأمتار) ----------
// المرمى ٧٫٣٢×٢٫٤٤ م على بعد ١١ م من نقطة الجزاء، ومعايَر على صورة الملعب
const CAM = { F: 2732, Zc: 9.39, Hc: 2.02, cx: 960, cy: 379.5 };
const GW = 7.32, GH = 2.44, GZ = 11, BR = 0.11, GRAV = 9.8;
function proj(X, Y, Z) { const k = CAM.F / (Z + CAM.Zc); return { x: CAM.cx + X * k, y: CAM.cy - (Y - CAM.Hc) * k, k }; }
function unproj(x, y, Z) { const k = CAM.F / (Z + CAM.Zc); return { X: (x - CAM.cx) / k, Y: CAM.Hc - (y - CAM.cy) / k }; }
export function aimPoint(a) { const p = proj((a.u - 0.5) * GW, a.v * GH, GZ); return { x: p.x, y: p.y }; }

// ---------- خطة الركلة (كل التوقيتات من لحظة بداية الحركة) ----------
export const KICK_AT = 0.62;
export function planShot(s) {
  const r = mulberry(s.seed);
  const tp = s.aim ? aimPoint(s.aim) : zonePoint(s.zone);
  const jx = s.aim ? 0 : (r() - 0.5) * 60, jy = s.aim ? 0 : (r() - 0.5) * 34;
  let end = { x: tp.x + jx, y: tp.y + jy };
  const dur = s.perfect ? 0.36 : s.weak ? 0.8 : s.strong ? 0.4 : 0.5;
  const plan = { dur, end, after: null, keeper: null, impact: KICK_AT + dur };
  if (s.aim && (s.result === 'over' || s.result === 'wide' || s.result === 'post')) {
    plan.end = { x: tp.x, y: tp.y }; plan.flyOut = s.result !== 'post';
    if (s.result === 'post') plan.after = { x: plan.end.x + (plan.end.x < 960 ? -260 : 260) * (0.6 + r() * 0.6), y: GOAL.G + 120 + r() * 80, t: 0.7 };
  }
  else if (s.result === 'over') { plan.end = { x: tp.x + jx * 0.5, y: GOAL.T - 150 }; plan.flyOut = true; }
  else if (s.result === 'wide') { plan.end = { x: s.col === 0 ? GOAL.L - 90 : s.col === 2 ? GOAL.R + 90 : (r() < 0.5 ? GOAL.L - 90 : GOAL.R + 90), y: GOAL.G - 60 }; plan.flyOut = true; }
  else if (s.result === 'post') {
    if (s.row === 0 && (s.col === 1 || r() < 0.5)) plan.end = { x: tp.x, y: GOAL.T + 4 };
    else plan.end = { x: s.col === 2 ? GOAL.R - 4 : GOAL.L + 4, y: tp.y };
    plan.after = { x: plan.end.x + (plan.end.x < 960 ? -260 : 260) * (0.6 + r() * 0.6), y: GOAL.G + 120 + r() * 80, t: 0.7 };
  } else if (s.result === 'goal') {
    plan.net = { x: lerp(end.x, 960, 0.12), y: end.y + 26 };
  } else if (s.result === 'save') {
    plan.catch = s.keep.col === 1 && s.weak || (s.keep.col === 1 && s.row === 1);
    if (!plan.catch) plan.after = { x: end.x + (end.x < 960 ? -320 : 320), y: s.row === 0 ? GOAL.T - 120 : GOAL.G + 140, t: 0.6 };
  }
  // الحارس: وين يطير
  const k = s.keep, kp = zonePoint(k.row * 3 + k.col);
  if (s.result === 'save') { kp.x = plan.end.x; kp.y = plan.end.y; }
  plan.keeper = { col: k.col, row: k.row, x: k.col === 1 ? 960 : lerp(960, kp.x, 0.92), y: kp.y, catch: plan.catch };
  return plan;
}
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- الخلفية ----------
const LIGHTS = [[165, 154], [510, 371], [1387, 371], [1753, 154]];
function drawStadium(ctx, t) {
  const bg = IMG.stadium;
  if (!ok(bg)) { ctx.fillStyle = '#0b1730'; ctx.fillRect(0, 0, W, H); return; }
  ctx.drawImage(bg, 0, 0, W, H);
  // الجمهور ينط مع الأهداف
  if (cheer > 0.02) {
    const dy = -Math.abs(Math.sin(t * 15)) * 7 * cheer;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 250, W, 400); ctx.clip();
    ctx.drawImage(bg, 0, 250 * bg.naturalHeight / H, bg.naturalWidth, 400 * bg.naturalHeight / H, 0, 250 + dy, W, 400);
    ctx.restore();
  }
  // أضواء الكشافات
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  LIGHTS.forEach(([x, y], i) => {
    const p = 0.75 + 0.25 * Math.sin(t * 1.7 + i * 1.3);
    const g = ctx.createRadialGradient(x, y, 4, x, y, 170 * p);
    g.addColorStop(0, 'rgba(255,250,225,.55)'); g.addColorStop(0.3, 'rgba(255,230,170,.18)'); g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 200, y - 200, 400, 400);
  });
  // فلاشات كاميرات الجمهور
  for (let i = 0; i < 26; i++) {
    const ph = (t * (0.3 + (i % 7) * 0.05) + i * 0.37) % 1;
    if (ph > 0.06) continue;
    const x = (i * 733) % W, y = 270 + ((i * 197) % 300);
    const a = 1 - ph / 0.06, gg = ctx.createRadialGradient(x, y, 0, x, y, 14);
    gg.addColorStop(0, `rgba(255,255,255,${a})`); gg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gg; ctx.fillRect(x - 14, y - 14, 28, 28);
  }
  ctx.restore();
  // ضباب الإضاءة
  const fog = ctx.createLinearGradient(0, 200, 0, 700);
  fog.addColorStop(0, 'rgba(11,23,48,0)'); fog.addColorStop(0.7, 'rgba(255,220,160,.05)'); fog.addColorStop(1, 'rgba(11,23,48,0)');
  ctx.fillStyle = fog; ctx.fillRect(0, 200, W, 500);
}

// خطوط منطقة الجزاء أمام المرمى
function drawPitchMarks(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  // منطقة المرمى الصغيرة
  ctx.beginPath(); ctx.moveTo(GOAL.L - 140, GOAL.G + 4); ctx.lineTo(GOAL.L - 230, GOAL.G + 110); ctx.lineTo(GOAL.R + 230, GOAL.G + 110); ctx.lineTo(GOAL.R + 140, GOAL.G + 4); ctx.stroke();
  // خط المرمى
  ctx.beginPath(); ctx.moveTo(0, GOAL.G + 2); ctx.lineTo(W, GOAL.G + 2); ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
  // نقطة الجزاء
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(SPOT.x, SPOT.y + 22, 22, 7, 0, 0, TAU); ctx.fill();
  ctx.restore();
  // ظل المرمى على العشب
  const g = ctx.createLinearGradient(0, GOAL.G - 10, 0, GOAL.G + 40);
  g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(GOAL.L - 20, GOAL.G - 6, GOAL.R - GOAL.L + 40, 46);
}

// ---------- الشبكة ----------
function netDisp(x, y, t) {
  if (!ripple) return [0, 0];
  const age = t - ripple.t; if (age > 2.4) { ripple = null; return [0, 0]; }
  const dx = x - ripple.x, dy = y - ripple.y, r = Math.hypot(dx, dy);
  const env = Math.exp(-r * r / (2 * 150 * 150)) * Math.exp(-age * 2.4);
  const w = Math.cos(r * 0.045 - age * 16);
  const a = ripple.a * env * w;
  return [dx / (r || 1) * a * 0.35, a * 0.8 + Math.abs(a) * 0.3];
}
function drawNet(ctx, t) {
  ctx.save();
  // عتمة خلف الشبكة
  ctx.fillStyle = 'rgba(5,10,25,.28)';
  ctx.beginPath(); ctx.moveTo(GOAL.L, GOAL.T); ctx.lineTo(GOAL.R, GOAL.T); ctx.lineTo(GOAL.R, GOAL.G); ctx.lineTo(GOAL.L, GOAL.G); ctx.fill();
  const lines = (pts, close) => { ctx.beginPath(); pts.forEach(([x, y], i) => { const [ox, oy] = netDisp(x, y, t); i ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy); }); if (close) ctx.closePath(); ctx.stroke(); };
  ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(235,240,255,.42)';
  const NX = 34, NY = 13;
  // الخلفية
  for (let i = 0; i <= NX; i++) { const x = lerp(BACK.L, BACK.R, i / NX); const pts = []; for (let j = 0; j <= NY; j++) pts.push([x, lerp(BACK.T, BACK.G, j / NY)]); lines(pts); }
  for (let j = 0; j <= NY; j++) { const y = lerp(BACK.T, BACK.G, j / NY); const pts = []; for (let i = 0; i <= NX; i++) pts.push([lerp(BACK.L, BACK.R, i / NX), y + Math.sin(i * 0.9) * 0.8]); lines(pts); }
  // السقف
  for (let i = 0; i <= NX; i++) { const u = i / NX; lines([[lerp(GOAL.L, GOAL.R, u), GOAL.T], [lerp(BACK.L, BACK.R, u), BACK.T]]); }
  for (let j = 1; j < 4; j++) { const v = j / 4; lines([[lerp(GOAL.L, BACK.L, v), lerp(GOAL.T, BACK.T, v)], [lerp(GOAL.R, BACK.R, v), lerp(GOAL.T, BACK.T, v)]]); }
  // الجوانب
  for (const [fx, bx] of [[GOAL.L, BACK.L], [GOAL.R, BACK.R]]) {
    for (let j = 0; j <= NY; j++) { const v = j / NY; lines([[fx, lerp(GOAL.T, GOAL.G, v)], [bx, lerp(BACK.T, BACK.G, v)]]); }
    for (let i = 1; i < 4; i++) { const u = i / 4; lines([[lerp(fx, bx, u), lerp(GOAL.T, BACK.T, u)], [lerp(fx, bx, u), lerp(GOAL.G, BACK.G, u)]]); }
  }
  // حوامل خلفية
  ctx.strokeStyle = 'rgba(200,205,215,.55)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(BACK.L, BACK.T); ctx.lineTo(BACK.L, BACK.G); ctx.moveTo(BACK.R, BACK.T); ctx.lineTo(BACK.R, BACK.G); ctx.moveTo(BACK.L, BACK.T); ctx.lineTo(BACK.R, BACK.T); ctx.stroke();
  ctx.restore();
}
function drawPosts(ctx) {
  const pw = 20;
  const post = (x, y, w, h) => {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#9aa3b5'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(0.7, '#e8ebf2'); g.addColorStop(1, '#8c94a6');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  };
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  post(GOAL.L - pw, GOAL.T - pw, pw, GOAL.G - GOAL.T + pw);
  post(GOAL.R, GOAL.T - pw, pw, GOAL.G - GOAL.T + pw);
  const g = ctx.createLinearGradient(0, GOAL.T - pw, 0, GOAL.T);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#e4e8f0'); g.addColorStop(1, '#9aa3b5');
  ctx.fillStyle = g; ctx.fillRect(GOAL.L - pw, GOAL.T - pw, GOAL.R - GOAL.L + pw * 2, pw);
  ctx.restore();
}

// ---------- الحارس ----------
const KH = 300; // طول الحارس واقف
function drawKeeper(ctx, game, st, t) {
  const sh = st.shot && st.plan;
  let pose = 'ready', x = 960 + Math.sin(t * 1.4) * 26, footY = GOAL.G + 6, rot = 0, flip = false, sc = 1, lift = 0;
  if (game.phase === 'aim' || game.phase === 'turn') { lift = Math.abs(Math.sin(t * 5)) * 8; }
  if (sh) {
    const k = st.plan.keeper, ta = st.t - KICK_AT + 0.05, d = clamp(ta / 0.42, 0, 1), e = easeOut(d);
    if (ta > 0) {
      if (k.col === 1 && k.catch) { pose = 'catch'; x = lerp(x, 960, e); }
      else if (k.col === 1 && k.row === 1) { pose = 'ready'; x = lerp(x, 960, e); lift = -10 * e; }
      else if (k.col === 1) { pose = 'jump'; x = 960; lift = Math.sin(Math.min(1, ta / 0.7) * Math.PI) * 70; }
      else {
        pose = 'dive'; flip = k.col === 2;
        x = lerp(960, k.x, e);
        const yy = k.row === 0 ? k.y + 70 : GOAL.G - 60;
        footY = lerp(GOAL.G + 6, yy, e); rot = (k.row === 0 ? -0.22 : 0.08) * e * (flip ? -1 : 1);
        // يطيح على الأرض بعد
        if (ta > 0.75) footY = lerp(yy, GOAL.G - 50, clamp((ta - 0.75) / 0.35, 0, 1));
      }
    }
    if (pose !== 'ready') st.keeperPose = pose;
  }
  // ظل
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, GOAL.G + 4, pose === 'dive' ? 170 : 80, 14, 0, 0, TAU); ctx.fill(); ctx.restore();
  const im = IMG['keeper_' + pose];
  if (!ok(im)) return;
  ctx.save();
  if (pose === 'dive') {
    const w = 430 * sc, h = w * im.naturalHeight / im.naturalWidth;
    ctx.translate(x, footY - h / 2); ctx.rotate(rot); if (!flip) ctx.scale(1, 1); else ctx.scale(-1, 1);
    // الصورة الأصلية يطير لليسار؛ نعكسها لليمين
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
  } else {
    const h = (pose === 'jump' ? KH * 1.08 : pose === 'catch' ? KH * 0.9 : KH) * sc, w = h * im.naturalWidth / im.naturalHeight;
    ctx.translate(x, footY - lift); ctx.drawImage(im, -w / 2, -h, w, h);
  }
  ctx.restore();
}

// ---------- اللاعب ----------
function drawKicker(ctx, game, st, t) {
  const k = game.kicker(); if (!k) return;
  let x = 720, y = H + 40, s = 1.02, pose = 'kicker', a = 1;
  if (game.phase === 'intro' || game.phase === 'between' || game.phase === 'sdIntro' || game.phase === 'final') return;
  if (game.phase === 'turn') { const e = easeOut(clamp(game.t / 0.9, 0, 1)); x = lerp(560, 720, e); a = e; }
  if (st.shot) {
    const tt = st.t;
    const e = ease(clamp(tt / KICK_AT, 0, 1));
    x = lerp(720, 890, e); y = lerp(H + 40, H - 10, e); s = lerp(1.02, 0.9, e);
    if (tt > KICK_AT - 0.18) pose = 'kick';
    if (tt > KICK_AT + 1.2) a = clamp(1 - (tt - KICK_AT - 1.2) / 0.5, 0.35, 1);
  } else { y += Math.sin(t * 2.2) * 3; }
  const im = IMG[pose + '_' + k.color]; if (!ok(im)) return;
  const h = 470 * s, w = h * im.naturalWidth / im.naturalHeight;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y - 8, w * 0.42, 18, 0, 0, TAU); ctx.fill();
  ctx.drawImage(im, x - w / 2 + (pose === 'kick' ? 30 : 0), y - h, w, h);
  ctx.restore();
}

// ---------- الكورة ----------
function ballAt(st) {
  const p = st.plan, tt = st.t;
  if (!st.shot || tt < KICK_AT) return { x: SPOT.x, y: SPOT.y, d: 64, gx: SPOT.x, gy: SPOT.y + 22, h: 0, rot: 0 };
  const f = (tt - KICK_AT) / p.dur;
  const s = st.shot;
  // طيران حقيقي: جاذبية + لفّة جانبية (نفس فكرة دحروج)، والمنظور يصغّر الكورة مع البعد
  const t2 = tt - KICK_AT - p.dur;
  if (f <= 1 || (p.flyOut && t2 < p.dur * 0.9)) {
    const b = flight(st, Math.min(tt - KICK_AT, p.dur * 1.9));
    if (f > 1) b.fade = clamp(1 - t2 / (p.dur * 0.9), 0, 1);
    return b;
  }
  if (s.result === 'goal' && p.net) {
    const a = clamp(t2 / 0.16, 0, 1), b = clamp((t2 - 0.16) / 0.5, 0, 1);
    let x = lerp(p.end.x, p.net.x, a), y = lerp(p.end.y, p.net.y, a);
    y = lerp(y, BACK.G - 12, b * b); const d = lerp(28, 22, a);
    return { x, y, d, gx: x, gy: BACK.G, h: BACK.G - y, rot: 14 + t2 * 6 };
  }
  if (p.flyOut) return null;
  if (p.after) {
    const a = clamp(t2 / p.after.t, 0, 1);
    const x = lerp(p.end.x, p.after.x, a), y = lerp(p.end.y, p.after.y, a) - Math.sin(a * Math.PI) * 120;
    return { x, y, d: lerp(28, 46, a), gx: x, gy: lerp(GOAL.G, p.after.y, a), h: 40, rot: 14 - t2 * 10, fade: clamp(1 - (t2 - p.after.t) / 0.4, 0, 1) };
  }
  if (p.catch) return null; // في حضن الحارس
  return null;
}
function flight(st, t) {
  const p = st.plan, s = st.shot;
  if (!p.fl) {
    const T = unproj(p.end.x, p.end.y, GZ), ft = p.dur;
    const c = s.aim ? s.aim.c : 0;
    const ax = -c * 22, ay = -GRAV;                 // الانحناء يطلع بنفس جهة الخط المرسوم
    p.fl = { ft, ax, ay, vx: (T.X - 0.5 * ax * ft * ft) / ft, vy: (T.Y - BR - 0.5 * ay * ft * ft) / ft, vz: GZ / ft };
  }
  const F = p.fl;
  const X = F.vx * t + 0.5 * F.ax * t * t, Y = Math.max(BR, BR + F.vy * t + 0.5 * F.ay * t * t), Z = F.vz * t;
  const c = proj(X, Y, Z), g = proj(X, 0, Z);
  return { x: c.x, y: c.y, d: Math.max(9, 2 * BR * c.k), gx: g.x, gy: g.y, h: (g.y - c.y), rot: t * 26 };
}
function drawBall(ctx, b) {
  if (!b) return;
  const im = IMG.ball;
  ctx.save(); ctx.globalAlpha = b.fade == null ? 1 : b.fade;
  if (b.h < 600) {
    const sa = clamp(0.45 - b.h / 900, 0.08, 0.45);
    ctx.fillStyle = `rgba(0,0,0,${sa})`; ctx.beginPath(); ctx.ellipse(b.gx, b.gy, b.d * 0.6, b.d * 0.18, 0, 0, TAU); ctx.fill();
  }
  ctx.translate(b.x, b.y); ctx.rotate(b.rot);
  if (ok(im)) ctx.drawImage(im, -b.d / 2, -b.d / 2, b.d, b.d);
  else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, b.d / 2, 0, TAU); ctx.fill(); }
  ctx.restore();
}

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
      ripple = { x: p.end.x, y: p.end.y, t: st.now, a: 34 };
      shake = 16; flash = 0.5; cheer = 1;
      const col = colOf(st.color);
      burst(p.end.x, p.end.y, 90, [col, '#ffd23a', '#ffffff', '#ff8a1f'], 900, 2.2, 9);
      burst(960, 200, 60, [col, '#ffd23a', '#ffffff'], 700, 2.6, 8);
    } else if (s.result === 'post') { shake = 10; burst(p.end.x, p.end.y, 26, ['#fff', '#ffe08a'], 520, 0.5, 4, 'spark', 300); }
    else if (s.result === 'save') { shake = 6; burst(p.end.x, p.end.y, 18, ['#fff', '#ff8a1f'], 380, 0.4, 4, 'spark', 200); cheer = 0.35; }
  }
  if (kind === 'kick') burst(SPOT.x, SPOT.y + 20, 14, ['rgba(180,220,140,1)', 'rgba(255,255,255,1)'], 220, 0.5, 6, 'puff', 300);
}

export function draw(ctx, game, st, now) {
  const dt = Math.min(0.05, lastT ? now - lastT : 0.016); lastT = now;
  st.now = now;
  shake *= Math.exp(-7 * dt); flash = Math.max(0, flash - dt * 2.2); cheer = Math.max(0, cheer - dt * 0.35);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // تقريب سينمائي وقت الركلة
  let zoom = 1;
  if (st.shot) zoom = 1 + 0.06 * ease(clamp(st.t / (KICK_AT + st.plan.dur), 0, 1)) - 0.03 * clamp((st.t - 2.2) / 1.5, 0, 1);
  const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
  ctx.translate(960 + sx, 520 + sy); ctx.scale(zoom, zoom); ctx.translate(-960, -520);
  drawStadium(ctx, now);
  drawPitchMarks(ctx);
  drawNet(ctx, now);
  const b = ballAt(st);
  const behind = b && st.shot && st.shot.result === 'goal' && st.t > KICK_AT + st.plan.dur;
  if (behind) drawBall(ctx, b);
  drawKeeper(ctx, game, st, now);
  drawPosts(ctx);
  if (!behind) drawBall(ctx, b);
  drawKicker(ctx, game, st, now);
  // الحارس قرأ اللاعب
  if (st.shot && st.shot.keep.read && st.t > KICK_AT - 0.3 && st.t < KICK_AT + 2.6) {
    const k = clamp((st.t - KICK_AT + 0.3) / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = k; ctx.translate(st.plan.keeper.x, GOAL.T - 46 - k * 10);
    ctx.fillStyle = 'rgba(11,23,48,.88)'; ctx.strokeStyle = '#F5C04A'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-92, -30, 184, 60, 30) : ctx.rect(-92, -30, 184, 60); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '700 30px Alexandria, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🧠 حفظك!', 0, 2); ctx.restore();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  stepParts(ctx, dt);
  // تظليل الأطراف
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.42, W / 2, H * 0.55, W * 0.7);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(5,10,25,.6)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (flash > 0) { ctx.fillStyle = `rgba(255,250,230,${flash * 0.6})`; ctx.fillRect(0, 0, W, H); }
}
export function celebrate() { cheer = 1; }
export function trophyImg() { return IMG.trophy; }
