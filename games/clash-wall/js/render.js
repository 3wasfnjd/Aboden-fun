// رسم الحلبة على التلفزيون (1920×1080)
import { CFG, COLORS, WEAPONS, TEAMS } from './game.js?v=12';

export const W = 1920, H = 1080, CX = 960, CY = 540, S = 48;
const sx = x => CX + x * S, sy = y => CY + y * S;
const TAU = Math.PI * 2;
const colorOf = id => (COLORS.find(c => c.id === id) || COLORS[0]);

const IMG = {};
function img(name) {
  if (!IMG[name]) { const i = new Image(); i.src = new URL('../art/' + name + '.webp', import.meta.url).href; IMG[name] = i; }
  return IMG[name];
}
export function preload() { img('park'); img('box'); COLORS.forEach(c => img('car_' + c.id)); }
const okImg = i => i.complete && i.naturalWidth > 0;
// مربع بزوايا مدوّرة حول المركز
function rbox(g, cx, cy, hx, hy, rc, ccw = false) {
  const L = cx - hx, T = cy - hy, Rr = cx + hx, B = cy + hy;
  if (!ccw) { g.moveTo(L + rc, T); g.arcTo(Rr, T, Rr, B, rc); g.arcTo(Rr, B, L, B, rc); g.arcTo(L, B, L, T, rc); g.arcTo(L, T, Rr, T, rc); }
  else { g.moveTo(L + rc, T); g.arcTo(L, T, L, B, rc); g.arcTo(L, B, Rr, B, rc); g.arcTo(Rr, B, Rr, T, rc); g.arcTo(Rr, T, L, T, rc); }
  g.closePath();
}
// إطار الحلبة: Rpx نصف الارتفاع بالبكسل، d إزاحة ثابتة للخارج
const arena = (g, cx, cy, Rpx, d, rc, ccw) => rbox(g, cx, cy, Rpx * CFG.ASP + d, Rpx + d, rc, ccw);
const rcOf = R => Math.min(CFG.CORNER, R * 0.4) * S;

// ---------- الأرضية الثابتة (تنرسم مرة) ----------
let floor = null;
function buildFloor() {
  const R = CFG.R0 * S, RX = R * CFG.ASP, pad = 40;
  const c = document.createElement('canvas'); c.width = (RX + pad) * 2; c.height = (R + pad) * 2;
  const g = c.getContext('2d');
  g.translate(RX + pad, R + pad);
  const rg = g.createRadialGradient(0, -R * 0.3, R * 0.1, 0, 0, RX * 1.1);
  rg.addColorStop(0, '#26306b'); rg.addColorStop(0.7, '#151a45'); rg.addColorStop(1, '#0c0f2e');
  const rc = rcOf(CFG.R0);
  g.fillStyle = rg; g.beginPath(); arena(g, 0, 0, R, 0, rc); g.fill();
  g.save(); g.beginPath(); arena(g, 0, 0, R, 0, rc); g.clip();
  // سداسيات
  g.strokeStyle = 'rgba(120,140,255,.08)'; g.lineWidth = 2;
  const hs = 34, hw = hs * Math.sqrt(3);
  for (let row = -14; row <= 14; row++) for (let col = -20; col <= 20; col++) {
    const x = col * hw + (row % 2 ? hw / 2 : 0), y = row * hs * 1.5;
    g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(x + Math.cos(a) * hs, y + Math.sin(a) * hs); } g.closePath(); g.stroke();
  }
  // خطوط نيون من المركز
  const neon = ['#ff3fd0', '#38e8ff'];
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU, far = (k % 2 ? R * 1.12 : R * 0.84) * (1 + 0.75 * Math.abs(Math.cos(a)));
    g.strokeStyle = neon[k % 2]; g.lineWidth = 5; g.shadowColor = neon[k % 2]; g.shadowBlur = 18; g.globalAlpha = 0.5;
    g.beginPath(); g.moveTo(Math.cos(a) * R * 0.32, Math.sin(a) * R * 0.32); g.lineTo(Math.cos(a) * far, Math.sin(a) * far); g.stroke();
  }
  g.globalAlpha = 0.35; g.strokeStyle = '#38e8ff'; g.lineWidth = 3; g.shadowColor = '#38e8ff';
  g.beginPath(); arena(g, 0, 0, R * 0.62, 0, R * 0.12); g.stroke();
  g.globalAlpha = 0.3; g.strokeStyle = '#ff3fd0'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -R); g.lineTo(0, R); g.stroke();
  g.globalAlpha = 0.5; g.strokeStyle = '#7b6bff'; g.lineWidth = 4; g.shadowColor = '#7b6bff';
  g.beginPath(); g.arc(0, 0, R * 0.26, 0, TAU); g.stroke();
  g.globalAlpha = 1; g.shadowBlur = 0;
  // انعكاس أضواء
  const sh = g.createLinearGradient(-R, -R, R, R);
  sh.addColorStop(0, 'rgba(255,255,255,.07)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(255,255,255,.03)');
  g.globalAlpha = 1; g.fillStyle = sh; g.fillRect(-RX, -R, RX * 2, R * 2);
  g.restore();
  floor = c;
}

// ---------- آثار الكفرات (تبقى على الأرض وتبهت) ----------
let skid = null, skidCtx = null, skidRound = -1, skidFade = 0;
const lastWheel = new Map();
function skidLayer(game) {
  if (!skid) { skid = document.createElement('canvas'); skid.width = W / 2; skid.height = H / 2; skidCtx = skid.getContext('2d'); skidCtx.scale(0.5, 0.5); }
  if (game.round !== skidRound) { skidRound = game.round; skidCtx.clearRect(0, 0, W, H); lastWheel.clear(); }
  return skidCtx;
}
function markSkids(game, dt) {
  const g = skidLayer(game);
  skidFade += dt;
  if (skidFade > 0.25) { skidFade = 0; g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  for (const c of game.cars) {
    const k = c.pid;
    if (!c.alive || (c.slide || 0) < 1.6) { lastWheel.delete(k); continue; }
    const hx = Math.cos(c.h), hy = Math.sin(c.h), px = -hy, py = hx;
    const a = Math.min(0.55, ((c.slide || 0) - 1.6) / 4 + 0.2);
    const pts = [-1, 1].map(sd => [sx(c.x - hx * 0.55 + px * 0.42 * sd), sy(c.y - hy * 0.55 + py * 0.42 * sd)]);
    const prev = lastWheel.get(k);
    if (prev) {
      g.strokeStyle = `rgba(8,8,20,${a})`; g.lineWidth = 10; g.lineCap = 'round';
      for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(prev[i][0], prev[i][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }
    }
    lastWheel.set(k, pts);
    if (Math.random() < 0.5) { const p = pts[Math.random() < 0.5 ? 0 : 1]; smoke(p[0], p[1], 1, 'rgba(210,215,235,', 14, 0.7); }
  }
}

// ---------- جسيمات ومؤثرات ----------
const parts = [], rings = [], beams = [], texts = [];
let shake = 0;
export function addShake(v) { shake = Math.min(28, shake + v); }
function burst(x, y, n, cols, sp = 260, life = 0.7, size = 6, grav = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = sp * (0.3 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6), t: 0, c: cols[i % cols.length], s: size * (0.6 + Math.random() * 0.8), grav, kind: 'dot' });
  }
}
function confetti(x, y, n) {
  const cols = ['#ff4b4b', '#ffd23a', '#3fdc6a', '#3f8cff', '#ff5cc0', '#fff'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = 200 + Math.random() * 380;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4 + Math.random(), t: 0, c: cols[i % cols.length], s: 9, grav: 0, kind: 'conf', r: Math.random() * 6, vr: (Math.random() - .5) * 14 });
  }
}
function smoke(x, y, n = 1, c = 'rgba(200,200,220,', s = 14, life = 0.8) {
  for (let i = 0; i < n; i++) parts.push({ x: x + (Math.random() - .5) * 10, y: y + (Math.random() - .5) * 10, vx: (Math.random() - .5) * 40, vy: (Math.random() - .5) * 40, life, t: 0, c, s, kind: 'smoke' });
}
export function floatText(x, y, t, c = '#fff', size = 40) { texts.push({ x, y, t, c, size, life: 1.2, age: 0 }); }

export function event(f, game) {
  const X = f.x !== undefined ? sx(f.x) : 0, Y = f.y !== undefined ? sy(f.y) : 0;
  switch (f.k) {
    case 'bump': burst(X, Y, 8 + Math.min(14, f.s * 1.5 | 0), ['#fff', '#ffe27a', '#9ff'], 200 + f.s * 25, 0.35, 5); rings.push({ x: X, y: Y, r: 10, max: 30 + f.s * 6, t: 0, life: 0.3, c: '#fff', w: 6 }); addShake(f.s * 0.6); break;
    case 'wall': burst(X, Y, 6, ['#fff', '#ff8080'], 160, 0.3, 4); break;
    case 'hit': { const p = game.player(f.pid); burst(X, Y, 26, ['#fff', '#ff5a5a', '#ffd23a'], 380, 0.55, 7); rings.push({ x: X, y: Y, r: 20, max: 110, t: 0, life: 0.35, c: '#ff5a5a', w: 10 });
      floatText(X, Y - 70, f.stun ? '💫' : '💔', '#fff', 54); addShake(f.stun ? 6 : 10); break; }
    case 'ko': { const p = game.player(f.pid); const col = p ? colorOf(p.color).c : '#fff';
      burst(X, Y, 60, ['#fff', '#ffd23a', '#ff7a2a', col], 520, 0.9, 9); confetti(X, Y, 50); smoke(X, Y, 14, 'rgba(60,60,70,', 30, 1.4);
      rings.push({ x: X, y: Y, r: 30, max: 220, t: 0, life: 0.5, c: '#ffd23a', w: 16 }); addShake(24); break; }
    case 'boost': smoke(X, Y, 6, 'rgba(255,190,90,', 18, 0.5); break;
    case 'pick': burst(X, Y, 24, ['#ffd23a', '#fff', '#ff5cc0', '#38e8ff'], 300, 0.6, 6); rings.push({ x: X, y: Y, r: 10, max: 80, t: 0, life: 0.4, c: '#ffe27a', w: 8 }); break;
    case 'box': rings.push({ x: X, y: Y, r: 60, max: 4, t: 0, life: 0.4, c: '#fff', w: 4 }); break;
    case 'spark': burst(X, Y, 12, ['#9ff', '#fff', '#ffe27a'], 260, 0.3, 5); break;
    case 'boom': burst(X, Y, f.big ? 70 : 34, f.big ? ['#ff3fd0', '#ffd23a', '#38e8ff', '#3fdc6a', '#fff'] : ['#ffd23a', '#ff7a2a', '#fff'], f.big ? 600 : 400, f.big ? 0.9 : 0.6, f.big ? 8 : 7);
      rings.push({ x: X, y: Y, r: 20, max: f.big ? 3 * S : 90, t: 0, life: 0.45, c: f.big ? '#ff9af0' : '#ffb347', w: 14 }); smoke(X, Y, 8, 'rgba(90,80,100,', 26, 1); addShake(f.big ? 16 : 10); break;
    case 'laser': beams.push({ pts: [{ x: sx(f.x1), y: sy(f.y1) }, { x: sx(f.x2), y: sy(f.y2) }], t: 0, life: 0.45, kind: 'laser' }); burst(sx(f.x2), sy(f.y2), 16, ['#ff5050', '#fff'], 300, 0.4, 6); addShake(6); break;
    case 'chain': beams.push({ pts: f.pts.map(p => ({ x: sx(p.x), y: sy(p.y) })), t: 0, life: 0.6, kind: 'bolt' }); f.pts.slice(1).forEach(p => burst(sx(p.x), sy(p.y), 14, ['#bdf', '#fff'], 260, 0.4, 5)); addShake(12); break;
    case 'trap': rings.push({ x: X, y: Y, r: 10, max: 70, t: 0, life: 0.4, c: '#b8f3ff', w: 6 }); break;
    case 'pop': burst(X, Y, 20, ['#d8fbff', '#fff', '#ff9af0'], 300, 0.4, 5); break;
    case 'goal': { const col = TEAMS[f.team].c; burst(X, Y, 90, [col, '#fff', '#ffd23a'], 700, 1.1, 9); confetti(X, Y, 80); rings.push({ x: X, y: Y, r: 20, max: 320, t: 0, life: 0.6, c: col, w: 18 }); addShake(22); break; }
    case 'kick': burst(X, Y, 6, ['#fff', '#cfe'], 180, 0.25, 4); break;
    case 'finish': { const c = game.car(f.pid); if (c) { confetti(sx(c.x), sy(c.y), 90); rings.push({ x: sx(c.x), y: sy(c.y), r: 20, max: 260, t: 0, life: 0.6, c: '#fff', w: 14 }); } break; }
    case 'lap': { const c = game.car(f.pid); if (c) floatText(sx(c.x), sy(c.y) - 90, '🏁', '#fff', 54); break; }
    case 'pad': { const c = game.car(f.pid); if (c) { smoke(sx(c.x), sy(c.y), 8, 'rgba(120,240,255,', 20, 0.5); burst(sx(c.x), sy(c.y), 14, ['#38e8ff', '#fff'], 260, 0.35, 5); } break; }
    case 'crown': { const c = game.car(f.pid); if (c) { burst(sx(c.x), sy(c.y) - 120, 40, ['#ffd23a', '#fff', '#ffb347'], 380, 0.7, 7); rings.push({ x: sx(c.x), y: sy(c.y), r: 20, max: 160, t: 0, life: 0.5, c: '#ffd23a', w: 12 }); } break; }
    case 'crownDrop': burst(X, Y, 24, ['#ffd23a', '#fff'], 260, 0.5, 6); break;
    case 'bombNew': case 'bombPass': { const c = game.car(f.pid); if (c) { burst(sx(c.x), sy(c.y), 26, ['#ff7a2a', '#ffd23a', '#fff'], 320, 0.45, 6); rings.push({ x: sx(c.x), y: sy(c.y), r: 20, max: 130, t: 0, life: 0.4, c: '#ff5a3a', w: 10 }); } addShake(5); break; }
    case 'fall': burst(X, Y, 50, ['#bfe8ff', '#fff', '#5ab8ff'], 420, 0.8, 8); rings.push({ x: X, y: Y, r: 20, max: 200, t: 0, life: 0.7, c: '#cfefff', w: 10 }); addShake(12); break;
    case 'crumble': addShake(8); break;
  }
}

// ---------- رسم ----------
export function draw(ctx, game, dt, now) {
  if (!floor) buildFloor();
  const t = now / 1000;
  ctx.save();
  if (shake > 0) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake = Math.max(0, shake - dt * 60); }
  const park = img('park');
  // وضع البروجكتر: الأسود ما يطلع ضوء، فالحلبة تبان طايرة على الجدار
  ctx.fillStyle = '#000'; ctx.fillRect(-20, -20, W + 40, H + 40);
  { const g0 = ctx.createRadialGradient(CX, CY, 200, CX, CY, 900); g0.addColorStop(0, 'rgba(40,60,140,.35)'); g0.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H); }
  // ظل حول الحلبة
  const R0 = CFG.R0 * S, R = game.R * S;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 90; ctx.fillStyle = 'rgba(5,5,20,.6)';
  ctx.beginPath(); arena(ctx, CX, CY, R0, 20, rcOf(CFG.R0) + 20); ctx.fill(); ctx.restore();
  const mode = game.phase === 'lobby' ? 'battle' : game.mode;
  if (mode === 'sumo') drawSumo(ctx, game, t);
  else ctx.drawImage(floor, CX - floor.width / 2, CY - floor.height / 2);
  if (mode === 'race') drawTrack(ctx, game, t);
  if (mode === 'soccer') drawPitch(ctx, game, t);
  // منطقة الخطر لما تضيق الحلبة
  if (mode === 'battle' && R < R0 - 1) {
    ctx.save();
    ctx.beginPath(); arena(ctx, CX, CY, R0, 0, rcOf(CFG.R0)); arena(ctx, CX, CY, R, 0, rcOf(game.R), true);
    ctx.fillStyle = `rgba(255,40,70,${0.28 + 0.1 * Math.sin(t * 6)})`; ctx.fill();
    ctx.clip('evenodd');
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 18;
    for (let k = -70; k < 70; k++) { ctx.beginPath(); ctx.moveTo(CX + k * 40 + (t * 40 % 40) - 1200, CY - 600); ctx.lineTo(CX + k * 40 + (t * 40 % 40), CY + 600); ctx.stroke(); }
    ctx.restore();
  }
  if (mode !== 'sumo') drawWall(ctx, mode === 'battle' ? R : R0, t, mode === 'battle' && R < R0 - 1);
  if (mode === 'soccer') drawGoals(ctx, game, t);
  if (game.phase === 'fight' || game.phase === 'roundEnd') markSkids(game, dt);
  if (skid) ctx.drawImage(skid, 0, 0, W, H);

  // الصناديق
  const box = img('box');
  for (const b of game.boxes) {
    const x = sx(b.x), y = sy(b.y), sc = Math.min(1, b.t * 4) * (1 + 0.05 * Math.sin(t * 5 + b.id));
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 26, 30 * sc, 10 * sc, 0, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x, y, 5, x, y, 70 * sc); g.addColorStop(0, 'rgba(255,230,120,.45)'); g.addColorStop(1, 'rgba(255,230,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 70 * sc, 0, TAU); ctx.fill();
    if (okImg(box)) { ctx.save(); ctx.translate(x, y - 6 + Math.sin(t * 3 + b.id) * 5); ctx.rotate(Math.sin(t * 1.7 + b.id) * 0.15); ctx.scale(sc, sc); ctx.drawImage(box, -32, -26, 64, 52); ctx.restore(); }
  }

  // ظلال ثم السيارات
  const cars = game.cars;
  for (const c of cars) if (c.alive || c.deadT < 1.4) { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(sx(c.x) + 8, sy(c.y) + 14, 68, 56, 0, 0, TAU); ctx.fill(); }
  for (const c of cars) drawCar(ctx, game, c, t, dt);

  if (mode === 'soccer' && game.ball) drawBall(ctx, game.ball, t);
  // الطلقات
  for (const s of game.shots) drawShot(ctx, s, t);

  // الأشعة
  for (let i = beams.length - 1; i >= 0; i--) {
    const b = beams[i]; b.t += dt; if (b.t > b.life) { beams.splice(i, 1); continue; }
    const a = 1 - b.t / b.life;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (b.kind === 'laser') {
      const [p, q] = b.pts;
      [[38, 'rgba(255,40,60,' + 0.25 * a + ')'], [18, 'rgba(255,70,90,' + 0.7 * a + ')'], [6, 'rgba(255,255,255,' + a + ')']].forEach(([w, c]) => {
        ctx.strokeStyle = c; ctx.lineWidth = w * (0.6 + a * 0.4); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); });
    } else {
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? `rgba(255,255,255,${a})` : `rgba(140,190,255,${0.6 * a})`; ctx.lineWidth = pass ? 4 : 14;
        ctx.shadowColor = '#8cf'; ctx.shadowBlur = pass ? 0 : 20;
        ctx.beginPath(); ctx.moveTo(b.pts[0].x, b.pts[0].y);
        for (let k = 1; k < b.pts.length; k++) {
          const p = b.pts[k - 1], q = b.pts[k], segs = 7;
          for (let j = 1; j <= segs; j++) {
            const f = j / segs, jit = j === segs ? 0 : 22;
            ctx.lineTo(p.x + (q.x - p.x) * f + (Math.random() - .5) * jit, p.y + (q.y - p.y) * f + (Math.random() - .5) * jit);
          }
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // الحلقات والجسيمات
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.t += dt; if (r.t > r.life) { rings.splice(i, 1); continue; }
    const f = r.t / r.life;
    ctx.strokeStyle = r.c; ctx.globalAlpha = 1 - f; ctx.lineWidth = r.w * (1 - f) + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r + (r.max - r.r) * f, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
    const f = p.t / p.life;
    p.vx *= Math.exp(-2.5 * dt); p.vy *= Math.exp(-2.5 * dt);
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'smoke') { ctx.fillStyle = p.c + (0.35 * (1 - f)) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1 + f * 1.5), 0, TAU); ctx.fill(); }
    else if (p.kind === 'conf') { p.r += p.vr * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = 1 - f * f; ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    else { ctx.globalAlpha = 1 - f; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1 - f * 0.6), 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // أسماء وقلوب فوق السيارات
  for (const c of cars) if (c.alive) drawTag(ctx, game, c, t);
  if (mode === 'crown' && game.crown) drawCrown(ctx, game, t);
  if (mode === 'bomb' && game.bomb) drawBomb(ctx, game, t);
  for (let i = texts.length - 1; i >= 0; i--) {
    const x = texts[i]; x.age += dt; if (x.age > x.life) { texts.splice(i, 1); continue; }
    const f = x.age / x.life;
    ctx.globalAlpha = 1 - f * f; ctx.font = `900 ${x.size * (1 + Math.min(.3, f * 2))}px Lalezar, Alexandria, sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(x.t, x.x, x.y - f * 60);
    ctx.fillStyle = x.c; ctx.fillText(x.t, x.x, x.y - f * 60);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawWall(ctx, R, t, danger) {
  const wall = 26, rc = rcOf(R / S);
  ctx.save();
  ctx.strokeStyle = danger ? '#ff3a5a' : '#38e8ff'; ctx.lineWidth = 6; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 30;
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * (danger ? 10 : 2));
  ctx.beginPath(); arena(ctx, CX, CY, R, wall + 4, rc + wall + 4); ctx.stroke();
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  // الحاجز المطاطي المخطط
  ctx.lineWidth = wall; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#f4f1ff'; ctx.beginPath(); arena(ctx, CX, CY, R, wall / 2 - 3, rc + wall / 2); ctx.stroke();
  ctx.strokeStyle = '#e8263f'; ctx.setLineDash([46, 46]); ctx.stroke(); ctx.setLineDash([]);
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); arena(ctx, CX, CY, R, 2, rc); ctx.stroke();
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); arena(ctx, CX, CY, R, wall - 4, rc + wall - 4); ctx.stroke();
  ctx.restore();
}

const CW = 150, CH = 94;
function drawCar(ctx, game, c, t, dt) {
  const p = game.player(c.pid); if (!p) return;
  const x = sx(c.x), y = sy(c.y), col = colorOf(p.color);
  if (!c.alive) {
    if (c.deadT > 1.6) return;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - c.deadT / 1.6); ctx.translate(x, y); ctx.rotate(c.h + c.deadT * 2);
    if (c.fell) { const k = Math.max(0.05, 1 - c.deadT / 1.2); ctx.scale(k, k); }
    ctx.filter = 'grayscale(1) brightness(.35)';
    const im = img('car_' + p.color); if (okImg(im)) ctx.drawImage(im, -CW / 2, -CH / 2, CW, CH);
    ctx.restore(); ctx.filter = 'none';
    if (Math.random() < 0.5) smoke(x, y, 1, 'rgba(50,50,60,', 16, 1);
    return;
  }
  // نار الدفعة
  if (c.boostT > 0) {
    for (let i = 0; i < 3; i++) parts.push({ x: x - Math.cos(c.h) * 72 + (Math.random() - .5) * 16, y: y - Math.sin(c.h) * 72 + (Math.random() - .5) * 16, vx: -Math.cos(c.h) * 300, vy: -Math.sin(c.h) * 300, life: 0.25, t: 0, c: ['#fff6b0', '#ffb347', '#ff5a3a'][i], s: 10, kind: 'dot' });
  }
  const sp = Math.hypot(c.vx, c.vy);
  if (sp > 5 && Math.random() < 0.3) smoke(x - Math.cos(c.h) * 40, y - Math.sin(c.h) * 40, 1, 'rgba(160,170,220,', 8, 0.5);
  // وضع الأرض: هالة ملونة تحت كل سيارة عشان كل واحد يعرف سيارته من أي جهة واقف
  { const pr = 1 + Math.sin(t * 4 + c.pid.length) * 0.06, hr = 92 * pr;
    const hg = ctx.createRadialGradient(x, y, 20, x, y, hr); hg.addColorStop(0, col.c + 'aa'); hg.addColorStop(0.6, col.c + '44'); hg.addColorStop(1, col.c + '00');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x, y, hr, 0, TAU); ctx.fill(); ctx.restore();
    ctx.save(); ctx.strokeStyle = col.c; ctx.lineWidth = 6; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x, y, 78, 0, TAU); ctx.stroke(); ctx.restore(); }
  const blink = c.inv > 0 && Math.floor(t * 14) % 2 === 0;
  ctx.save(); ctx.translate(x, y);
  if (c.bubble > 0) ctx.translate(0, -8 + Math.sin(t * 6) * 6);
  // هالة لون اللاعب تحت السيارة
  const halo = game.mode === 'soccer' && c.team !== undefined ? TEAMS[c.team].c : col.c;
  ctx.fillStyle = halo; ctx.globalAlpha = game.mode === 'soccer' ? 0.5 : 0.28; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  if (game.mode === 'soccer') { ctx.strokeStyle = halo; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 74, 0, TAU); ctx.stroke(); }
  ctx.rotate(c.h);
  // ضوء الكشافات على الأرض قدّام السيارة
  const beam = ctx.createLinearGradient(CW * 0.4, 0, CW * 1.55, 0);
  beam.addColorStop(0, 'rgba(255,245,190,.42)'); beam.addColorStop(1, 'rgba(255,245,190,0)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(CW * 0.42, -CH * 0.36); ctx.lineTo(CW * 1.55, -CH * 0.85); ctx.lineTo(CW * 1.55, CH * 0.85); ctx.lineTo(CW * 0.42, CH * 0.36); ctx.closePath(); ctx.fill();
  if (blink) ctx.globalAlpha = 0.45;
  const im = img('car_' + p.color);
  if (okImg(im)) ctx.drawImage(im, -CW / 2, -CH / 2, CW, CH);
  else { ctx.fillStyle = col.c; ctx.beginPath(); ctx.ellipse(0, 0, CW / 2, CH / 2, 0, 0, TAU); ctx.fill(); }
  // المقدمة: سهم أبيض + كشافات صفراء، والخلف: أضواء حمراء
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(CW * 0.33, 0); ctx.lineTo(CW * 0.17, -CH * 0.2); ctx.lineTo(CW * 0.17, -CH * 0.08); ctx.lineTo(CW * 0.06, -CH * 0.08); ctx.lineTo(CW * 0.06, CH * 0.08); ctx.lineTo(CW * 0.17, CH * 0.08); ctx.lineTo(CW * 0.17, CH * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = '#fff7c2'; ctx.shadowColor = '#ffe680'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.ellipse(CW * 0.4, sgn * CH * 0.27, 6, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff2a3a'; ctx.shadowColor = '#ff2a3a';
    ctx.beginPath(); ctx.ellipse(-CW * 0.41, sgn * CH * 0.3, 4, 8, 0, 0, TAU); ctx.fill();
  }
  ctx.shadowBlur = 0;
  // خوذة السائق
  const hx = -CW * 0.1;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, 0, 18, 0, TAU); ctx.fill();
  ctx.fillStyle = col.c; ctx.fillRect(hx - 18, -6, 36, 12);
  ctx.fillStyle = 'rgba(20,30,60,.85)'; ctx.beginPath(); ctx.arc(hx + 6, 0, 18, -0.9, 0.9); ctx.lineTo(hx + 6, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(hx - 4, -5, 4, 0, TAU); ctx.fill();
  // شرارة الهوائي
  const ax = -CW * 0.44;
  ctx.fillStyle = `rgba(255,240,150,${0.6 + 0.4 * Math.sin(t * 30 + c.x)})`; ctx.beginPath(); ctx.arc(ax, 0, 5 + Math.random() * 3, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  if (c.hitT > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,80,80,${c.hitT})`; ctx.beginPath(); ctx.ellipse(0, 0, CW / 2, CH / 2, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
  if (c.bubble > 0) {
    const r = 92 + Math.sin(t * 8) * 3, by = y - 8 + Math.sin(t * 6) * 6;
    const g = ctx.createRadialGradient(x - 20, by - 25, 5, x, by, r);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(160,230,255,.12)'); g.addColorStop(0.85, 'rgba(255,150,240,.22)'); g.addColorStop(1, 'rgba(150,220,255,.6)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, by, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, by, r, 3.6, 4.4); ctx.stroke();
  }
}

function drawTag(ctx, game, c, t) {
  const p = game.player(c.pid); if (!p) return;
  const x = sx(c.x), y = sy(c.y) - 100 - (c.bubble > 0 ? 16 : 0);
  const col = colorOf(p.color);
  ctx.font = '800 34px Alexandria, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const hearts = game.mode === 'battle' ? '❤️'.repeat(Math.max(0, c.hearts)) : game.mode === 'race' ? '' : game.mode === 'crown' ? (c.crownT >= 1 ? '👑 ' + String(Math.floor(c.crownT)).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : '') : '';
  const nm = p.name, w = Math.max(ctx.measureText(nm).width, 70) + 26;
  ctx.fillStyle = 'rgba(10,10,30,.88)'; rr(ctx, x - w / 2, y - 24, w, 48, 24); ctx.fill();
  ctx.strokeStyle = col.c; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillText(nm, x, y + 1);
  ctx.font = '30px sans-serif'; ctx.fillText(hearts, x, y + 44);
  if (c.weapon) {
    ctx.font = '30px sans-serif'; const bx = x + w / 2 + 22;
    ctx.fillStyle = 'rgba(13,15,46,.92)'; ctx.beginPath(); ctx.arc(bx, y, 22 + Math.sin(t * 8) * 2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(WEAPONS[c.weapon].i, bx, y + 2);
  }
  ctx.textBaseline = 'alphabetic';
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function drawShot(ctx, s, t) {
  const x = sx(s.x), y = sy(s.y), a = Math.atan2(s.vy, s.vx);
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1.45, 1.45);
  if (s.k === 'bolt') {
    const g = ctx.createLinearGradient(-60, 0, 14, 0); g.addColorStop(0, 'rgba(80,220,255,0)'); g.addColorStop(1, 'rgba(200,250,255,1)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(-22, 0, 40, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.shadowColor = '#5ef'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(8, 0, 9, 0, TAU); ctx.fill();
  } else if (s.k === 'bubble') {
    const r = 26 + Math.sin(t * 12) * 2;
    const g = ctx.createRadialGradient(-8, -8, 2, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.6, 'rgba(150,230,255,.25)'); g.addColorStop(1, 'rgba(255,150,240,.7)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  } else if (s.k === 'firework') {
    ctx.shadowColor = '#ff5cf0'; ctx.shadowBlur = 25;
    ctx.fillStyle = ['#ff5cf0', '#ffd23a', '#38e8ff'][Math.floor(t * 20) % 3]; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill();
    ctx.restore();
    burst(x, y, 2, ['#ffd23a', '#ff5cf0', '#fff'], 80, 0.35, 4);
    return;
  } else if (s.k === 'rocket') {
    ctx.fillStyle = '#d92c3a'; ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(-4, 0); ctx.lineTo(-18, 14); ctx.fill();
    ctx.fillStyle = '#f2f2f7'; ctx.beginPath(); ctx.ellipse(2, 0, 22, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d92c3a'; ctx.beginPath(); ctx.moveTo(16, -7); ctx.quadraticCurveTo(32, 0, 16, 7); ctx.fill();
    ctx.fillStyle = '#4ab4ff'; ctx.beginPath(); ctx.arc(6, 0, 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(-20, -5); ctx.lineTo(-34 - Math.random() * 14, 0); ctx.lineTo(-20, 5); ctx.fill();
    ctx.restore();
    smoke(x - Math.cos(a) * 26, y - Math.sin(a) * 26, 1, 'rgba(230,230,240,', 9, 0.7);
    return;
  }
  ctx.restore();
}

// ---------- رسومات الأنماط ----------
let trackCv = null;
function drawTrack(ctx, game, t) {
  const tr = game.track; if (!tr) return;
  if (!trackCv) {
    trackCv = document.createElement('canvas'); trackCv.width = W; trackCv.height = H;
    const g = trackCv.getContext('2d');
    // خارج المضمار أغمق
    g.fillStyle = 'rgba(4,6,20,.62)'; g.fillRect(0, 0, W, H);
    const path = () => { g.beginPath(); tr.pts.forEach((p, i) => i ? g.lineTo(sx(p.x), sy(p.y)) : g.moveTo(sx(p.x), sy(p.y))); g.closePath(); };
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.globalCompositeOperation = 'destination-out'; path(); g.lineWidth = tr.W * 2 * S + 30; g.stroke(); g.globalCompositeOperation = 'source-over';
    // الحواف (أحمر وأبيض)
    path(); g.lineWidth = tr.W * 2 * S + 26; g.strokeStyle = '#f4f1ff'; g.stroke();
    g.setLineDash([34, 34]); g.strokeStyle = '#e8263f'; g.stroke(); g.setLineDash([]);
    // الإسفلت
    path(); g.lineWidth = tr.W * 2 * S; g.strokeStyle = '#2a2f4a'; g.stroke();
    path(); g.lineWidth = tr.W * 2 * S - 10; g.strokeStyle = '#323858'; g.stroke();
    // خط الوسط
    path(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.25)'; g.setLineDash([26, 30]); g.stroke(); g.setLineDash([]);
    // خط البداية/النهاية (مربعات)
    const p0 = tr.pts[0], nx = -p0.ty, ny = p0.tx, cells = 8, cw = tr.W * 2 * S / cells;
    g.save(); g.translate(sx(p0.x), sy(p0.y)); g.rotate(Math.atan2(ny, nx));
    for (let k = 0; k < cells; k++) for (let r = 0; r < 2; r++) { g.fillStyle = (k + r) % 2 ? '#111' : '#fff'; g.fillRect(-tr.W * S + k * cw, -cw + r * cw, cw, cw); }
    g.restore();
    trackCv._pads = tr.pads;
  }
  ctx.drawImage(trackCv, 0, 0);
  // أسهم السرعة
  for (const pi of tr.pads) {
    const p = tr.pts[pi], a = Math.atan2(p.ty, p.tx);
    ctx.save(); ctx.translate(sx(p.x), sy(p.y)); ctx.rotate(a);
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = 0.45 + 0.55 * Math.max(0, Math.sin(t * 8 - k));
      ctx.fillStyle = '#38e8ff'; ctx.beginPath(); ctx.moveTo(-40 + k * 34, -38); ctx.lineTo(-10 + k * 34, 0); ctx.lineTo(-40 + k * 34, 38); ctx.lineTo(-26 + k * 34, 38); ctx.lineTo(4 + k * 34, 0); ctx.lineTo(-26 + k * 34, -38); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
}
function drawSumo(ctx, game, t) {
  // ماء متحرك
  const wg = ctx.createLinearGradient(0, 0, 0, H); wg.addColorStop(0, '#0b4f8a'); wg.addColorStop(1, '#06305c');
  ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(160,220,255,.18)'; ctx.lineWidth = 5;
  for (let y = 20; y < H; y += 46) { ctx.beginPath(); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, y + Math.sin(x / 70 + t * 2 + y) * 7); ctx.stroke(); }
  // المنصة
  const R = game.R * S;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#c9a26b'; ctx.beginPath(); arena(ctx, CX, CY, R, 14, rcOf(game.R) + 14); ctx.fill(); ctx.restore();
  ctx.save(); ctx.beginPath(); arena(ctx, CX, CY, R, 0, rcOf(game.R)); ctx.clip();
  ctx.drawImage(floor, CX - floor.width / 2, CY - floor.height / 2);
  ctx.restore();
  ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 8; ctx.setLineDash([22, 16]); ctx.beginPath(); arena(ctx, CX, CY, R, -6, rcOf(game.R)); ctx.stroke(); ctx.setLineDash([]);
}
function drawPitch(ctx, game, t) {
  const HX = CFG.R0 * CFG.ASP * S, HY = CFG.R0 * S;
  ctx.save(); ctx.beginPath(); arena(ctx, CX, CY, CFG.R0 * S, 0, rcOf(CFG.R0)); ctx.clip();
  const sw = HX * 2 / 12;
  for (let k = 0; k < 12; k++) { ctx.fillStyle = k % 2 ? 'rgba(40,150,70,.82)' : 'rgba(52,170,84,.82)'; ctx.fillRect(CX - HX + k * sw, CY - HY, sw + 1, HY * 2); }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(CX, CY - HY); ctx.lineTo(CX, CY + HY); ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 3.2 * S, 0, TAU); ctx.stroke();
  [-1, 1].forEach(sg => { ctx.strokeRect(sg < 0 ? CX - HX : CX + HX - 5 * S, CY - 6.5 * S, 5 * S, 13 * S); });
  ctx.restore();
}
function drawGoals(ctx, game, t) {
  const HX = CFG.R0 * CFG.ASP * S, gh = CFG.GOAL_H * S;
  [-1, 1].forEach(sg => {
    const team = sg > 0 ? 1 : 0; // مرمى الفريق
    const x = sg < 0 ? CX - HX - 34 : CX + HX - 4, col = TEAMS[team].c;
    ctx.fillStyle = 'rgba(10,12,30,.85)'; ctx.fillRect(x, CY - gh, 38, gh * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
    for (let k = 0; k < gh * 2; k += 14) { ctx.beginPath(); ctx.moveTo(x, CY - gh + k); ctx.lineTo(x + 38, CY - gh + k); ctx.stroke(); }
    ctx.strokeStyle = col; ctx.lineWidth = 10; ctx.shadowColor = col; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.moveTo(x + (sg < 0 ? 38 : 0), CY - gh); ctx.lineTo(x + (sg < 0 ? 0 : 38), CY - gh); ctx.lineTo(x + (sg < 0 ? 0 : 38), CY + gh); ctx.lineTo(x + (sg < 0 ? 38 : 0), CY + gh); ctx.stroke();
    ctx.shadowBlur = 0;
  });
}
function drawBall(ctx, B, t) {
  const x = sx(B.x), y = sy(B.y), r = CFG.BALL_R * S;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x + 6, y + 12, r, r * 0.8, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(1, '#cfd6e6');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  const rot = (B.x * 0.9 + B.y * 0.6);
  ctx.fillStyle = '#1b1f33';
  for (let k = 0; k < 6; k++) { const a = rot + k * TAU / 5, d = k ? r * 0.75 : 0; const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    ctx.beginPath(); for (let j = 0; j < 5; j++) { const b = a + j * TAU / 5; ctx.lineTo(px + Math.cos(b) * r * 0.28, py + Math.sin(b) * r * 0.28); } ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
}
function emoji(ctx, ch, x, y, size) { ctx.font = `${size}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, x, y); ctx.textBaseline = 'alphabetic'; }
function drawCrown(ctx, game, t) {
  const cr = game.crown, h = cr.holder && game.car(cr.holder);
  if (h) {
    const x = sx(h.x), y = sy(h.y) - 150 + Math.sin(t * 5) * 6;
    ctx.save(); ctx.shadowColor = '#ffd23a'; ctx.shadowBlur = 30; emoji(ctx, '👑', x, y, 64); ctx.restore();
    const f = Math.min(1, (h.crownT || 0) / CFG.CROWN_GOAL);
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(sx(h.x), sy(h.y), 82, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(sx(h.x), sy(h.y), 82, -Math.PI / 2, -Math.PI / 2 + f * TAU); ctx.stroke();
  } else {
    const x = sx(cr.x), y = sy(cr.y);
    const g = ctx.createRadialGradient(x, y, 5, x, y, 110); g.addColorStop(0, 'rgba(255,215,80,.6)'); g.addColorStop(1, 'rgba(255,215,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 110, 0, TAU); ctx.fill();
    ctx.save(); ctx.shadowColor = '#ffd23a'; ctx.shadowBlur = 30; emoji(ctx, '👑', x, y + Math.sin(t * 4) * 8, 84); ctx.restore();
  }
}
function drawBomb(ctx, game, t) {
  const b = game.bomb, h = b.holder && game.car(b.holder);
  if (!h) return;
  const x = sx(h.x), y = sy(h.y), danger = b.t < 4, pulse = danger ? 1 + 0.12 * Math.sin(t * 22) : 1 + 0.05 * Math.sin(t * 6);
  ctx.strokeStyle = danger ? 'rgba(255,60,60,.9)' : 'rgba(255,160,60,.7)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(x, y, 80 * pulse, 0, TAU); ctx.stroke();
  emoji(ctx, '💣', x, y - 140, 70 * pulse);
  ctx.font = '900 44px Lalezar, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#000'; ctx.fillStyle = danger ? '#ff5a5a' : '#fff';
  const txt = String(Math.max(0, Math.ceil(b.t))).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  ctx.strokeText(txt, x + 56, y - 150); ctx.fillText(txt, x + 56, y - 150);
  if (Math.random() < 0.5) parts.push({ x: x + 22, y: y - 172, vx: (Math.random() - .5) * 120, vy: -120 - Math.random() * 80, life: 0.4, t: 0, c: ['#ffd23a', '#ff7a2a', '#fff'][Math.floor(Math.random() * 3)], s: 5, kind: 'dot' });
}
