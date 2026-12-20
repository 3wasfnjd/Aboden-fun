// رسم سباق الجسور على كانفس 1920×1080 — كاميرا وحدة تلف مع المضمار
import { CFG, COLORS, KIND, sampleAt, pointAt } from './game.js?v=5';

const W = 1920, H = 1080, AX = W / 2, AY = H * 0.75;
const TAU = Math.PI * 2;
const IMG = {};
let bgPat = null, strips = [], ready = false;
const skids = []; const parts = []; const falls = new Map();
let shake = 0, bgY = 0, bgX = 0, lastCamS = null;

function img(name) { const i = new Image(); i.src = new URL('../art/' + name + '.webp', import.meta.url).href; return i; }
export function preload() {
  for (const c of COLORS) IMG['car_' + c.id] = img('car_' + c.id);
  IMG.barrel = img('barrel'); IMG.heli = img('heli'); IMG.abyss = img('abyss'); IMG.planks = img('planks');
  const done = () => {
    if (!IMG.abyss.complete || !IMG.planks.complete || !IMG.abyss.naturalWidth || !IMG.planks.naturalWidth) return setTimeout(done, 100);
    // بلاط مرآة للخلفية عشان ما تبان الحواف
    const a = IMG.abyss, tw = a.naturalWidth, th = a.naturalHeight;
    const t = document.createElement('canvas'); t.width = tw * 2; t.height = th * 2;
    const g = t.getContext('2d');
    g.drawImage(a, 0, 0); g.save(); g.translate(tw * 2, 0); g.scale(-1, 1); g.drawImage(a, 0, 0); g.restore();
    g.save(); g.translate(0, th * 2); g.scale(1, -1); g.drawImage(a, 0, 0); g.restore();
    g.save(); g.translate(tw * 2, th * 2); g.scale(-1, -1); g.drawImage(a, 0, 0); g.restore();
    bgPat = t;
    // شرائح ألواح
    const p = IMG.planks, pw = p.naturalWidth, ph = p.naturalHeight;
    const ys = [0.06, 0.28, 0.56, 0.74];
    strips = ys.map((y, i) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 64; const cg = c.getContext('2d');
      cg.drawImage(p, (i * 137) % (pw / 2), y * ph, pw / 2, ph * 0.18, 0, 0, 512, 64);
      // حواف مظللة للوح
      const gr = cg.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, 'rgba(255,230,190,.22)'); gr.addColorStop(0.12, 'rgba(0,0,0,0)'); gr.addColorStop(0.82, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,8,0,.5)');
      cg.fillStyle = gr; cg.fillRect(0, 0, 512, 64);
      const gx = cg.createLinearGradient(0, 0, 512, 0);
      gx.addColorStop(0, 'rgba(20,8,0,.45)'); gx.addColorStop(0.05, 'rgba(0,0,0,0)'); gx.addColorStop(0.95, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(20,8,0,.45)');
      cg.fillStyle = gx; cg.fillRect(0, 0, 512, 64);
      return c;
    });
    ready = true;
  };
  done();
}

const hash = i => { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const colOf = id => (COLORS.find(c => c.id === id) || COLORS[0]).c;

// ---------- الكاميرا ----------
let S = CFG.PPU, th = 0, cth = 1, sth = 0, CX = 0, CY = 0;
function setCam(cam) {
  S = CFG.PPU * cam.zoom; th = -Math.PI / 2 - cam.a; cth = Math.cos(th); sth = Math.sin(th); CX = cam.x; CY = cam.y;
}
function worldT(ctx) {
  const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
  ctx.setTransform(S * cth, S * sth, -S * sth, S * cth, AX + sx - S * (CX * cth - CY * sth), AY + sy - S * (CX * sth + CY * cth));
}
export function toScreen(x, y) {
  const dx = x - CX, dy = y - CY;
  return { x: AX + S * (dx * cth - dy * sth), y: AY + S * (dx * sth + dy * cth) };
}
// إزاحة الظل ثابتة على الشاشة
function shadowVec(px, py) { const ix = px / S, iy = py / S; return { x: ix * cth + iy * sth, y: -ix * sth + iy * cth }; }

// ---------- الخلفية ----------
const TINT = {
  sunset: { top: 'rgba(255,150,70,.30)', bot: 'rgba(40,20,60,.55)', fog: '255,190,150' },
  mist: { top: 'rgba(170,210,255,.28)', bot: 'rgba(10,30,50,.6)', fog: '200,225,255' },
  gold: { top: 'rgba(255,215,120,.30)', bot: 'rgba(40,30,10,.55)', fog: '255,225,170' },
};
function drawBackground(ctx, game, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1d2a2a'; ctx.fillRect(0, 0, W, H);
  if (bgPat) {
    // خلفية بعيدة تتحرك ببطء لتحت (إحساس عمق) — بلاط بانعكاس رأسي فقط
    const sc = W * 1.12 / (bgPat.width / 2), th2 = bgPat.height * sc;
    const oy = ((bgY % th2) + th2) % th2;
    ctx.save(); ctx.translate(W / 2 + Math.sin(bgX) * 30, 0); ctx.scale(sc, sc);
    const tw = bgPat.width / 2;
    for (let k = -1; k <= 1; k++) ctx.drawImage(bgPat, 0, 0, tw, bgPat.height, -tw / 2, (oy - th2) / sc + k * bgPat.height, tw, bgPat.height);
    ctx.restore();
  }
  // ضباب ولون الجو
  const tn = TINT[(game.trackName && game.trackName.tint) || 'sunset'];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, tn.top); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, tn.bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // سحب ضباب تتحرك
  for (let i = 0; i < 7; i++) {
    const px = ((hash(i) * 2400 + t * (14 + i * 4) - CX * 4) % 2600 + 2600) % 2600 - 340;
    const py = ((hash(i + 50) * 1300 - CY * 3) % 1400 + 1400) % 1400 - 160;
    const r = 260 + hash(i + 9) * 260;
    const rg = ctx.createRadialGradient(px, py, 10, px, py, r);
    rg.addColorStop(0, `rgba(${tn.fog},.20)`); rg.addColorStop(1, `rgba(${tn.fog},0)`);
    ctx.fillStyle = rg; ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

// ---------- المضمار ----------
function visRange(game) { const v = game.view(); return [game.cam.s - v.behind - 6, game.cam.s + v.fwd + 8]; }
function edges(tr, s0, s1, extra = 0) {
  const L = [], R = [];
  const i0 = Math.max(0, Math.floor(s0 / tr.DS)), i1 = Math.min(tr.N - 1, Math.ceil(s1 / tr.DS));
  for (let i = i0; i <= i1; i++) {
    const hw = tr.w[i] / 2 + extra, nx = -tr.ty[i], ny = tr.tx[i];
    L.push([tr.x[i] - nx * hw, tr.y[i] - ny * hw, i]); R.push([tr.x[i] + nx * hw, tr.y[i] + ny * hw, i]);
  }
  return { L, R };
}
// قطع متتالية من نفس النوع
function runs(tr, s0, s1, pred) {
  const out = []; let cur = null;
  const i0 = Math.max(0, Math.floor(s0 / tr.DS)), i1 = Math.min(tr.N - 1, Math.ceil(s1 / tr.DS));
  for (let i = i0; i <= i1; i++) {
    if (pred(tr.k[i], i)) { if (!cur) { cur = [i, i]; out.push(cur); } else cur[1] = i; }
    else cur = null;
  }
  return out;
}
function poly(ctx, tr, a, b, extra) {
  ctx.beginPath();
  for (let i = a; i <= b; i++) { const hw = tr.w[i] / 2 + extra; ctx.lineTo(tr.x[i] + tr.ty[i] * hw, tr.y[i] - tr.tx[i] * hw); }
  for (let i = b; i >= a; i--) { const hw = tr.w[i] / 2 + extra; ctx.lineTo(tr.x[i] - tr.ty[i] * hw, tr.y[i] + tr.tx[i] * hw); }
  ctx.closePath();
}

function drawTrack(ctx, game, t) {
  const tr = game.track; if (!tr) return;
  const [s0, s1] = visRange(game);
  const solid = runs(tr, s0, s1, k => k !== 'gap');
  // ظل الجسر على الضباب تحت
  const sv = shadowVec(46, 70);
  worldT(ctx);
  ctx.save(); ctx.translate(sv.x, sv.y);
  ctx.fillStyle = 'rgba(0,0,0,.26)';
  for (const [a, b] of solid) { poly(ctx, tr, a, b, 0.5); ctx.fill(); }
  ctx.translate(sv.x * 0.6, sv.y * 0.6); ctx.fillStyle = 'rgba(0,0,0,.12)';
  for (const [a, b] of solid) { poly(ctx, tr, a, b, 1.1); ctx.fill(); }
  ctx.restore();
  // الأعمدة الحاملة (تنزل للهاوية)
  worldT(ctx);
  const piv = Math.floor(s0 / 14) * 14;
  for (let s = piv; s < s1; s += 14) {
    const p = sampleAt(tr, s); if (p.k === 'gap' || p.k === 'pipe') continue;
    for (const sg of [-1, 1]) {
      const P = pointAt(tr, s, sg * (p.w / 2 - 0.2));
      const d = shadowVec(30, 140);
      const grd = ctx.createLinearGradient(P.x, P.y, P.x + d.x, P.y + d.y);
      grd.addColorStop(0, 'rgba(60,40,25,.9)'); grd.addColorStop(1, 'rgba(60,40,25,0)');
      ctx.strokeStyle = grd; ctx.lineWidth = 0.42; ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(P.x + d.x, P.y + d.y); ctx.stroke();
    }
  }
  // العوارض الطولية تحت الألواح
  for (const [a, b] of runs(tr, s0, s1, k => k !== 'gap' && k !== 'pipe')) {
    ctx.strokeStyle = '#3a2414'; ctx.lineWidth = 0.42; ctx.lineJoin = 'round';
    for (const sg of [-1, 1]) {
      ctx.beginPath();
      for (let i = a; i <= b; i++) { const hw = tr.w[i] / 2 - 0.45; ctx.lineTo(tr.x[i] - tr.ty[i] * hw * sg, tr.y[i] + tr.tx[i] * hw * sg); }
      ctx.stroke();
    }
  }
  // الأنبوب الخرساني
  for (const [a, b] of runs(tr, s0, s1, k => k === 'pipe')) drawPipe(ctx, tr, a, b);
  // الألواح
  if (strips.length) drawPlanks(ctx, tr, s0, s1);
  // حواف الفجوات: ألواح مكسورة
  for (const [a, b] of runs(tr, s0, s1, k => k === 'gap')) {
    for (const [i, dir] of [[a, 1], [b, -1]]) {
      for (let k = 0; k < 4; k++) {
        const lat = (k - 1.5) * (tr.w[i] / 4.2);
        const P = pointAt(tr, i * tr.DS + dir * (0.1 + hash(i * 7 + k) * 0.5), lat);
        ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(P.a + (hash(k + i) - 0.5) * 0.9);
        ctx.fillStyle = '#6b4526'; ctx.fillRect(-0.5, -0.12, 0.9 + hash(k * 3 + i) * 0.6, 0.24); ctx.restore();
      }
    }
  }
  // المنحدرات
  for (const [a, b] of runs(tr, s0, s1, k => k === 'ramp')) {
    poly(ctx, tr, a, b, 0.05);
    ctx.fillStyle = '#ffc928'; ctx.fill();
    ctx.save(); ctx.clip();
    for (let i = a; i <= b; i++) {
      const P = pointAt(tr, i * tr.DS, 0);
      ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(P.a);
      ctx.fillStyle = '#20160c';
      for (let k = -4; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(-0.1, k * 0.9); ctx.lineTo(0.35, k * 0.9 + 0.45); ctx.lineTo(0.15, k * 0.9 + 0.45); ctx.lineTo(-0.3, k * 0.9); ctx.fill(); }
      ctx.restore();
    }
    ctx.restore();
    // سهم ولمعة
    const P = pointAt(tr, (a + b) / 2 * tr.DS, 0);
    ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(P.a);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.moveTo(0.9, 0); ctx.lineTo(-0.4, -0.9); ctx.lineTo(-0.4, 0.9); ctx.fill();
    ctx.restore();
  }
  // الحبال
  for (const [a, b] of runs(tr, s0, s1, k => k === 'rope' || k === 'stone')) drawRopes(ctx, tr, a, b, t);
  // وسادات السرعة
  for (const p of tr.pads) {
    if (p.s < s0 || p.s > s1) continue;
    const P = pointAt(tr, p.s, p.lat);
    ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(P.a);
    ctx.fillStyle = 'rgba(10,30,50,.7)'; rr(ctx, -1.1, -1.25, 2.2, 2.5, 0.35); ctx.fill();
    for (let k = 0; k < 3; k++) {
      const ph = (t * 3 - k * 0.33) % 1; ctx.globalAlpha = 0.35 + 0.65 * (1 - ph);
      ctx.fillStyle = '#4ff0ff';
      const x = -0.75 + k * 0.6; ctx.beginPath(); ctx.moveTo(x, -0.9); ctx.lineTo(x + 0.55, 0); ctx.lineTo(x, 0.9); ctx.lineTo(x + 0.25, 0.9); ctx.lineTo(x + 0.8, 0); ctx.lineTo(x + 0.25, -0.9); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.restore();
  }
  // خط البداية والنهاية
  drawLine(ctx, tr, tr.startS, false);
  drawLine(ctx, tr, tr.finishS, true, t);
  // أعلام نقاط التفتيش
  for (const s of tr.checks) { if (s > s0 && s < s1) drawFlags(ctx, tr, s, t); }
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

function drawPlanks(ctx, tr, s0, s1) {
  const T = 0.6;
  const j0 = Math.floor(Math.max(0, s0) / T), j1 = Math.ceil(s1 / T);
  for (let j = j0; j <= j1; j++) {
    const s = j * T + T / 2;
    if (s > tr.length) break;
    const p = sampleAt(tr, s);
    if (p.k === 'gap' || p.k === 'pipe' || p.k === 'ramp') continue;
    const r1 = hash(j), r2 = hash(j + 999), r3 = hash(j * 3 + 7);
    const wide = p.k === 'stone' ? 0.9 : 0.35;
    const L = p.w + wide + (r1 - 0.5) * 0.5;
    const a = Math.atan2(p.ty, p.tx) + Math.PI / 2 + (r2 - 0.5) * 0.06;
    const off = (r3 - 0.5) * 0.3;
    ctx.save();
    ctx.translate(p.x + p.tx * 0, p.y); ctx.rotate(a);
    const st = strips[j % strips.length];
    ctx.drawImage(st, r1 * 120, 0, 380, 64, -L / 2 + off, -T / 2 + 0.03, L, T - 0.06);
    if (r2 > 0.82) { ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(-L / 2 + off, -T / 2 + 0.03, L, T - 0.06); }
    // مسامير
    ctx.fillStyle = 'rgba(25,20,18,.8)';
    for (const sg of [-1, 1]) { ctx.beginPath(); ctx.arc(sg * (p.w / 2 - 0.45), 0, 0.05, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}

function drawPipe(ctx, tr, a, b) {
  for (let i = a; i < b; i++) {
    const hw0 = tr.w[i] / 2 + 0.35, hw1 = tr.w[i + 1] / 2 + 0.35;
    const lx0 = tr.x[i] + tr.ty[i] * hw0, ly0 = tr.y[i] - tr.tx[i] * hw0, rx0 = tr.x[i] - tr.ty[i] * hw0, ry0 = tr.y[i] + tr.tx[i] * hw0;
    const lx1 = tr.x[i + 1] + tr.ty[i + 1] * hw1, ly1 = tr.y[i + 1] - tr.tx[i + 1] * hw1, rx1 = tr.x[i + 1] - tr.ty[i + 1] * hw1, ry1 = tr.y[i + 1] + tr.tx[i + 1] * hw1;
    const g = ctx.createLinearGradient(lx0, ly0, rx0, ry0);
    g.addColorStop(0, '#5f5348'); g.addColorStop(0.1, '#9c8c78'); g.addColorStop(0.3, '#c9b8a0'); g.addColorStop(0.5, '#d8c7ad');
    g.addColorStop(0.7, '#c9b8a0'); g.addColorStop(0.9, '#8f7f6c'); g.addColorStop(1, '#4e443b');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(lx0, ly0); ctx.lineTo(lx1, ly1); ctx.lineTo(rx1, ry1); ctx.lineTo(rx0, ry0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.04; ctx.stroke();
  }
  // شقوق وطحالب ولون الحافة
  ctx.lineCap = 'round';
  for (let i = a; i <= b; i += 3) {
    const r = hash(i * 13);
    if (r > 0.55) {
      const P = pointAt(tr, i * tr.DS, (hash(i) - 0.5) * tr.w[i] * 0.8);
      ctx.fillStyle = r > 0.8 ? 'rgba(80,110,40,.45)' : 'rgba(60,45,30,.25)';
      ctx.beginPath(); ctx.ellipse(P.x, P.y, 0.3 + r * 0.6, 0.2 + hash(i + 5) * 0.4, r * 3, 0, TAU); ctx.fill();
    }
  }
  for (const sg of [-1, 1]) {
    ctx.strokeStyle = '#ece0c8'; ctx.lineWidth = 0.18; ctx.beginPath();
    for (let i = a; i <= b; i++) { const hw = tr.w[i] / 2 + 0.3; ctx.lineTo(tr.x[i] - tr.ty[i] * hw * sg, tr.y[i] + tr.tx[i] * hw * sg); }
    ctx.stroke();
  }
  // خط وسط متقطع
  ctx.setLineDash([0.8, 1.2]); ctx.strokeStyle = 'rgba(255,190,40,.55)'; ctx.lineWidth = 0.12; ctx.beginPath();
  for (let i = a; i <= b; i++) ctx.lineTo(tr.x[i], tr.y[i]);
  ctx.stroke(); ctx.setLineDash([]);
}

function drawRopes(ctx, tr, a, b, t) {
  const posts = [];
  for (const sg of [-1, 1]) {
    // حبل مرتخي بين الأعمدة
    ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 0.13; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = a; i <= b; i++) {
      const hw = tr.w[i] / 2 + 0.12;
      const sag = Math.sin(((i * tr.DS) % 3) / 3 * Math.PI) * 0.14;
      const x = tr.x[i] - tr.ty[i] * (hw - sag) * sg, y = tr.y[i] + tr.tx[i] * (hw - sag) * sg;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,60,30,.5)'; ctx.lineWidth = 0.05; ctx.stroke();
    for (let i = a; i <= b; i++) if (Math.round(i * tr.DS * 10) % 30 === 0) posts.push([i, sg]);
  }
  for (const [i, sg] of posts) {
    const hw = tr.w[i] / 2 + 0.12;
    const x = tr.x[i] - tr.ty[i] * hw * sg, y = tr.y[i] + tr.tx[i] * hw * sg;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(x + 0.12, y + 0.16, 0.24, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a3a20'; ctx.beginPath(); ctx.arc(x, y, 0.22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a5e36'; ctx.beginPath(); ctx.arc(x - 0.04, y - 0.04, 0.13, 0, TAU); ctx.fill();
  }
  void t;
}

function drawLine(ctx, tr, s, finish, t = 0) {
  const p = sampleAt(tr, s), a = Math.atan2(p.ty, p.tx);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
  const hw = p.w / 2, cells = 12, cw = p.w / cells;
  for (let r = 0; r < 2; r++) for (let k = 0; k < cells; k++) { ctx.fillStyle = (k + r) % 2 ? '#111' : '#f4f4f4'; ctx.fillRect(-cw + r * cw, -hw + k * cw, cw, cw); }
  if (finish) {
    // بوابة النهاية: عمودين ولافتة
    const sv = shadowVec(34, 52);
    ctx.restore(); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.save(); ctx.rotate(-a); ctx.translate(sv.x, sv.y); ctx.rotate(a); ctx.fillRect(-0.45, -hw - 0.6, 0.9, p.w + 1.2); ctx.restore();
    const wave = Math.sin(t * 4) * 0.05;
    for (let k = 0; k < 16; k++) { ctx.fillStyle = k % 2 ? '#e8263f' : '#fff'; ctx.fillRect(-0.32 + wave, -hw - 0.5 + k * (p.w + 1) / 16, 0.64, (p.w + 1) / 16 + 0.01); }
    for (const sg of [-1, 1]) { ctx.fillStyle = '#3b3b48'; ctx.beginPath(); ctx.arc(0, sg * (hw + 0.55), 0.42, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(0, sg * (hw + 0.55), 0.22, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
function drawFlags(ctx, tr, s, t) {
  const p = sampleAt(tr, s);
  for (const sg of [-1, 1]) {
    const P = pointAt(tr, s, sg * (p.w / 2 + 0.25));
    ctx.save(); ctx.translate(P.x, P.y);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(0.1, 0.14, 0.16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(0, 0, 0.12, 0, TAU); ctx.fill();
    ctx.rotate(P.a + Math.PI + Math.sin(t * 6 + sg) * 0.25);
    for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#e8263f' : '#fff'; ctx.fillRect(0.1 + k * 0.28, -0.25, 0.28, 0.5); }
    ctx.restore();
  }
}

// ---------- السيارات والعوائق ----------
const CL = 2.15, CWD = CL * 0.68;
function drawCar(ctx, game, c, col, t) {
  if (c.fall > 0) return;
  const sc = 1 + c.z * 0.13;
  // ظل
  const sv = shadowVec(10 + c.z * 34, 16 + c.z * 50);
  ctx.save(); ctx.translate(c.x + sv.x, c.y + sv.y); ctx.rotate(c.h + Math.PI / 2);
  ctx.fillStyle = `rgba(0,0,0,${0.38 - Math.min(0.2, c.z * 0.06)})`; rr(ctx, -CWD * 0.46, -CL * 0.46, CWD * 0.92, CL * 0.92, 0.45); ctx.fill();
  ctx.restore();
  if (c.ghost > 0 && Math.floor(t * 12) % 2) ctx.globalAlpha = 0.4;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.h + Math.PI / 2); ctx.scale(sc, sc);
  // نار التيربو
  if (c.boost > 0) {
    const fl = 0.6 + Math.random() * 0.5;
    const g = ctx.createRadialGradient(0, CL * 0.55, 0.05, 0, CL * 0.55, fl);
    if (c.ram > 0) { g.addColorStop(0, 'rgba(255,255,220,.95)'); g.addColorStop(0.35, 'rgba(255,150,40,.9)'); g.addColorStop(1, 'rgba(255,60,20,0)'); }
    else { g.addColorStop(0, 'rgba(255,255,220,.95)'); g.addColorStop(0.35, 'rgba(80,230,255,.8)'); g.addColorStop(1, 'rgba(60,120,255,0)'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, CL * 0.55 + fl * 0.4, c.ram > 0 ? 0.6 : 0.4, c.ram > 0 ? fl * 1.6 : fl, 0, 0, TAU); ctx.fill();
  }
  const im = IMG['car_' + col];
  if (im && im.complete && im.naturalWidth) ctx.drawImage(im, -CWD / 2, -CL / 2, CWD, CL);
  else { ctx.fillStyle = colOf(col); rr(ctx, -CWD / 2, -CL / 2, CWD, CL, 0.4); ctx.fill(); }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawBarrel(ctx, b, t) {
  const im = IMG.barrel; if (!im.complete || !im.naturalWidth) return;
  const L = 1.9, Wd = L * im.naturalHeight / im.naturalWidth;
  const sv = shadowVec(12, 18);
  ctx.save(); ctx.translate(b.x + sv.x, b.y + sv.y); ctx.rotate(b.a + Math.PI / 2);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, -L / 2, -Wd / 2.4, L, Wd / 1.2, 0.3); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(b.x, b.y);
  const sc = b.hit ? 1 + (0.9 - b.out) * 0.6 : 1;
  ctx.rotate((b.a || 0) + Math.PI / 2 + (b.hit ? b.rot : Math.sin(b.rot) * 0.06)); ctx.scale(sc, sc * (b.hit ? 1 : 1 + Math.sin(b.rot * 2) * 0.04));
  if (b.hit) ctx.globalAlpha = Math.max(0, b.out / 0.9);
  ctx.drawImage(im, -L / 2, -Wd / 2, L, Wd);
  ctx.restore(); ctx.globalAlpha = 1;
}

function drawHeli(ctx, H, t, low) {
  if (H.st === 'idle' || H.x == null) return;
  const im = IMG.heli;
  // ظل ودائرة التحذير على الطريق
  const sv = shadowVec(20 + H.alt * 40, 30 + H.alt * 60);
  if (H.st === 'warn' || H.st === 'land') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 14);
    ctx.save(); ctx.translate(H.x, H.y);
    ctx.strokeStyle = `rgba(255,60,50,${0.55 + pulse * 0.4})`; ctx.lineWidth = 0.16; ctx.setLineDash([0.5, 0.35]);
    ctx.beginPath(); ctx.arc(0, 0, 2.1, t * 1.5, t * 1.5 + TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = `rgba(255,60,50,${0.12 + pulse * 0.12})`; ctx.beginPath(); ctx.arc(0, 0, 2.1, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.save(); ctx.translate(H.x + sv.x, H.y + sv.y); ctx.rotate(H.a - Math.PI / 2);
  ctx.fillStyle = `rgba(0,0,0,${0.32 - Math.min(0.18, H.alt * 0.05)})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 1.0, 2.2, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -0.4, 2.6, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fill();
  ctx.restore();
  if (low) return;
  const sc = 1 + H.alt * 0.16;
  ctx.save(); ctx.translate(H.x, H.y); ctx.rotate(H.a - Math.PI / 2); ctx.scale(sc, sc);
  const L = 5.2, Wd = L * im.naturalWidth / (im.naturalHeight || 1);
  if (im.complete && im.naturalWidth) ctx.drawImage(im, -Wd / 2, -L * 0.36, Wd, L);
  // المروحة
  ctx.translate(0, -L * 0.36 + L * 0.25);
  ctx.fillStyle = 'rgba(220,230,240,.10)'; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill();
  ctx.rotate(t * 28);
  for (let k = 0; k < 2; k++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = 'rgba(40,40,50,.55)'; rr(ctx, -2.6, -0.11, 5.2, 0.22, 0.1); ctx.fill(); }
  ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(0, 0, 0.22, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------- مؤثرات ----------
function burst(x, y, n, cols, sp, life, size, kind = 'dot', up = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.7);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: up ? Math.random() * 0.5 : 0, vz: up * (0.5 + Math.random()), life: life * (0.6 + Math.random() * 0.6), t: 0, c: cols[i % cols.length], s: size * (0.6 + Math.random() * 0.8), kind, r: Math.random() * 6 });
  }
}
function dust(x, y, n, col = '200,170,130') { for (let i = 0; i < n; i++) parts.push({ x: x + (Math.random() - 0.5) * 0.6, y: y + (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 1.5, vy: (Math.random() - 0.5) * 1.5, life: 0.6 + Math.random() * 0.5, t: 0, c: col, s: 0.35 + Math.random() * 0.4, kind: 'puff' }); }

export function event(f, game) {
  const c = f.pid && game.car(f.pid);
  switch (f.k) {
    case 'bump': burst(f.x, f.y, 10, ['#fff', '#ffd23a', '#ff9a3a'], 7, 0.35, 0.12); shake = Math.max(shake, 4); break;
    case 'wall': burst(f.x, f.y, 8, ['#ffe7a0', '#fff'], 6, 0.3, 0.1); break;
    case 'land': dust(f.x, f.y, 8); break;
    case 'ramp': if (c) dust(c.x, c.y, 6, '255,220,120'); break;
    case 'jump': if (c) dust(c.x, c.y, 5); break;
    case 'pad': if (c) burst(c.x, c.y, 14, ['#4ff0ff', '#fff'], 6, 0.4, 0.14); break;
    case 'nitro': if (c) { burst(c.x, c.y, 34, ['#ff6a1a', '#ffd23a', '#fff'], 9, 0.55, 0.18); shake = Math.max(shake, 5); } break;
    case 'ram': burst(f.x, f.y, 26, ['#ffd23a', '#ff6a1a', '#fff'], 10, 0.5, 0.16); shake = Math.max(shake, 12); break;
    case 'barrel': burst(f.x, f.y, 22, ['#d2541c', '#8a3a14', '#ffb070', '#555'], 9, 0.6, 0.2, 'chip', 6); shake = Math.max(shake, 10); break;
    case 'heliLand': burst(f.x || 0, f.y || 0, 24, ['rgba(255,255,255,.6)'], 7, 0.7, 0.4, 'puff'); shake = Math.max(shake, 6); break;
    case 'heliHit': burst(f.x, f.y, 12, ['#fff', '#ff5a4a'], 7, 0.4, 0.14); shake = Math.max(shake, 8); break;
    case 'fall': {
      const p = game.player(f.pid);
      falls.set(f.pid, { x: f.x, y: f.y, h: f.h, vx: f.vx * 0.5, vy: f.vy * 0.5, t: 0, col: p ? p.color : 'blue' });
      burst(f.x, f.y, 10, ['#c9a46a', '#8a5e36'], 4, 0.5, 0.14, 'chip'); break;
    }
    case 'respawn': case 'pull': if (c) { burst(c.x, c.y, 16, ['#fff', '#bff'], 5, 0.5, 0.12); falls.delete(f.pid); } break;
    case 'finish': if (c) { for (let i = 0; i < 3; i++) burst(c.x, c.y, 30, ['#ffd23a', '#ff4fa3', '#2fa8ff', '#3ddc5a', '#fff'], 10, 1.4, 0.22, 'conf', 5); } break;
    case 'intro': skids.length = 0; parts.length = 0; falls.clear(); break;
  }
}

function stepFx(ctx, game, dt) {
  // آثار الإطارات
  for (const c of game.cars) {
    if (c.fall > 0 || c.z > 0) { c._sk = null; continue; }
    const sliding = c.drift > 1.6 || c.stun > 0;
    if (sliding) {
      const rx = Math.cos(c.h + Math.PI / 2) * 0.48, ry = Math.sin(c.h + Math.PI / 2) * 0.48;
      const bx = c.x - Math.cos(c.h) * 0.7, by = c.y - Math.sin(c.h) * 0.7;
      const cur = [bx + rx, by + ry, bx - rx, by - ry];
      if (c._sk) skids.push({ a: c._sk, b: cur, life: 3.5 });
      c._sk = cur;
      if (Math.random() < 0.3) dust(bx, by, 1, '230,220,200');
    } else c._sk = null;
    if (c.boost > 0 && Math.random() < 0.6) parts.push({ x: c.x - Math.cos(c.h) * 1.2, y: c.y - Math.sin(c.h) * 1.2, vx: 0, vy: 0, life: 0.35, t: 0, c: '120,230,255', s: 0.3, kind: 'puff' });
  }
  for (let i = skids.length - 1; i >= 0; i--) { skids[i].life -= dt; if (skids[i].life <= 0) skids.splice(i, 1); }
  if (skids.length > 500) skids.splice(0, skids.length - 500);
  ctx.lineCap = 'round';
  for (const k of skids) {
    ctx.strokeStyle = `rgba(30,20,15,${Math.min(0.35, k.life * 0.12)})`; ctx.lineWidth = 0.2;
    ctx.beginPath(); ctx.moveTo(k.a[0], k.a[1]); ctx.lineTo(k.b[0], k.b[1]); ctx.moveTo(k.a[2], k.a[3]); ctx.lineTo(k.b[2], k.b[3]); ctx.stroke();
  }
}
function drawParts(ctx, dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.life) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-2.5 * dt); p.vy *= Math.exp(-2.5 * dt);
    if (p.vz) { p.z += p.vz * dt; p.vz -= 9 * dt; if (p.z < 0) { p.z = 0; p.vz = 0; } }
    const k = 1 - p.t / p.life;
    if (p.kind === 'puff') { ctx.fillStyle = `rgba(${p.c},${0.45 * k})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1.6 - k), 0, TAU); ctx.fill(); }
    else if (p.kind === 'conf' || p.kind === 'chip') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.t * 8); ctx.globalAlpha = k; ctx.fillStyle = p.c;
      const sc = 1 + (p.z || 0) * 0.3; ctx.fillRect(-p.s * sc, -p.s * 0.5 * sc, p.s * 2 * sc, p.s * sc); ctx.restore(); ctx.globalAlpha = 1;
    } else { ctx.globalAlpha = k; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  }
}
function drawFalls(ctx, dt) {
  for (const [id, f] of falls) {
    f.t += dt; if (f.t > 1.4) { falls.delete(id); continue; }
    f.x += f.vx * dt; f.y += f.vy * dt;
    const k = f.t / 1.4, sc = 1 - k * 0.75;
    const im = IMG['car_' + f.col];
    // تطيح لتحت: تتحرك باتجاه "تحت" الشاشة شوي وتصغر وتغمق
    const sv = shadowVec(0, 140 * k * k);
    ctx.save(); ctx.translate(f.x + sv.x, f.y + sv.y); ctx.rotate(f.h + Math.PI / 2 + f.t * 3.5); ctx.scale(sc, sc);
    ctx.globalAlpha = 1 - k * 0.7;
    if (im && im.complete) ctx.drawImage(im, -CWD / 2, -CL / 2, CWD, CL);
    ctx.fillStyle = `rgba(10,20,25,${k * 0.7})`; rr(ctx, -CWD / 2, -CL / 2, CWD, CL, 0.4); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  }
}

// ---------- الإطار ----------
let lastT = 0;
export function draw(ctx, game, t) {
  const dt = Math.min(0.1, lastT ? t - lastT : 0.016); lastT = t;
  shake *= Math.exp(-8 * dt); if (shake < 0.2) shake = 0;
  if (!game.track) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#10161a'; ctx.fillRect(0, 0, W, H); return; }
  if (lastCamS !== null) { const d = game.cam.s - lastCamS; if (Math.abs(d) < 5) bgY += d * S * 0.14; }
  lastCamS = game.cam.s; bgX = game.cam.a * 0.8;
  setCam(game.cam);
  drawBackground(ctx, game, t);
  // السيارات الطايحة تحت الجسر
  worldT(ctx); drawFalls(ctx, dt);
  drawTrack(ctx, game, t);
  worldT(ctx);
  stepFx(ctx, game, dt);
  for (const H of game.helis) drawHeli(ctx, H, t, true);
  for (const b of game.barrels) drawBarrel(ctx, b, t);
  const cars = game.cars.slice().sort((a, b) => a.z - b.z);
  for (const c of cars) { const p = game.player(c.pid); drawCar(ctx, game, c, p ? p.color : 'blue', t); }
  drawParts(ctx, dt);
  for (const H of game.helis) if (H.st !== 'land' && H.st !== 'idle') { drawHeli(ctx, H, t, false); }
  for (const H of game.helis) if (H.st === 'land') drawHeli(ctx, H, t, false);
  // أسماء فوق السيارات (على الشاشة، ما تلف)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const c of game.cars) {
    if (c.fall > 0) continue;
    const p = game.player(c.pid); if (!p) continue;
    const s = toScreen(c.x, c.y);
    if (s.y < -40 || s.y > H + 40) continue;
    tag(ctx, s.x, s.y - 78 * game.cam.zoom - c.z * 30 - 10, p.name, colOf(p.color), c.place, c.fin);
  }
  // سهم للي خارج الشاشة من فوق (بعيد قدام)
  for (const c of game.cars) {
    if (c.fall > 0) continue;
    const s = toScreen(c.x, c.y);
    if (s.y < 20) { const p = game.player(c.pid); ctx.fillStyle = colOf(p ? p.color : 'blue'); ctx.beginPath(); const x = Math.max(40, Math.min(W - 40, s.x)); ctx.moveTo(x, 14); ctx.lineTo(x - 18, 44); ctx.lineTo(x + 18, 44); ctx.fill(); }
  }
  // تظليل أطراف الشاشة
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.45, W / 2, H * 0.55, W * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function tag(ctx, x, y, name, col, place, fin) {
  ctx.font = '700 21px Changa, sans-serif';
  const txt = name; const w = ctx.measureText(txt).width + 50;
  ctx.fillStyle = 'rgba(12,14,22,.72)'; rr(ctx, x - w / 2, y - 16, w, 32, 16); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + w / 2 - 16, y, 12, 0, TAU); ctx.fill();
  ctx.fillStyle = '#111'; ctx.font = '900 19px Changa, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(fin ? '🏁' : String(place).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]), x + w / 2 - 16, y + 1);
  ctx.fillStyle = '#fff'; ctx.font = '700 20px Changa, sans-serif';
  ctx.fillText(txt, x - 10, y + 1);
  ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
}

export function isReady() { return ready; }
