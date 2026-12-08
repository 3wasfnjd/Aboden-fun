// رسم ميدان السباق على Canvas: سماء الغروب، كثبان، مدرجات، هجن تركض، غبار
const W = 1920, H = 1080;
export const TRACK = 5600;           // طول المضمار بالبكسل
const START_X = 260;                 // خط البداية على الشاشة عند بداية السباق
const TOP = 600, BOTTOM = 1010;

let ctx, cv, camX = 0, time = 0;
const dust = [], confetti = [], fxText = [];
let crowd = [], tents = [], palms = [], dunes = [];

export function init(canvas) {
  cv = canvas; ctx = cv.getContext('2d');
  cv.width = W; cv.height = H;
  const R = mulberry(42);
  for (let i = 0; i < 520; i++) crowd.push({ x: i * 13 + R() * 8, row: Math.floor(R() * 4), c: pick(R, ['#f5f0e6', '#f5f0e6', '#f5f0e6', '#d9443a', '#1f1f1f', '#c9a24b', '#3d5a80']), ph: R() * 6.28, h: 0.8 + R() * 0.4 });
  for (let i = 0; i < 14; i++) tents.push({ x: i * 520 + R() * 200, w: 160 + R() * 90 });
  for (let i = 0; i < 26; i++) palms.push({ x: i * 300 + R() * 160, s: 0.7 + R() * 0.5 });
  for (let l = 0; l < 3; l++) { const pts = []; for (let i = 0; i < 40; i++) pts.push(R()); dunes.push(pts); }
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pick(R, a) { return a[Math.floor(R() * a.length)]; }

export function laneY(lane, n) {
  const h = Math.min(105, (BOTTOM - TOP) / Math.max(n, 1));
  const used = h * n;
  const top = TOP + (BOTTOM - TOP - used) / 2;
  const scale = (0.82 + 0.22 * (n > 1 ? lane / (n - 1) : 1)) * (n > 5 ? 0.82 : 1);
  return { y: top + h * (lane + 0.85), h, scale };
}
export const worldX = x => START_X + x * TRACK;
export const screenX = wx => wx - camX;

export function updateCamera(targetWX, dt, snap) {
  const want = Math.max(0, Math.min(worldX(1) + 520 - W, targetWX - 1180));
  camX = snap ? want : camX + (want - camX) * Math.min(1, dt * 3);
}
export function getCam() { return camX; }

// ---------------- الخلفية ----------------
function sky() {
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#1b1f4a'); g.addColorStop(0.45, '#7a3550'); g.addColorStop(0.75, '#e2774a'); g.addColorStop(1, '#f6c27a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 600);
  // الشمس
  const sx = 1500 - camX * 0.02, sy = 455;
  const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 260);
  sg.addColorStop(0, 'rgba(255,240,190,1)'); sg.addColorStop(0.18, 'rgba(255,214,140,.9)'); sg.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = sg; ctx.fillRect(sx - 270, sy - 270, 540, 540);
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(sx, sy, 62, 0, 7); ctx.fill();
  // غيوم رفيعة
  ctx.fillStyle = 'rgba(255,200,170,.25)';
  for (let i = 0; i < 6; i++) {
    const x = ((i * 420 - camX * 0.05 + time * 6) % 2400) - 200;
    ctx.beginPath(); ctx.ellipse(x, 140 + i * 38, 220, 10, 0, 0, 7); ctx.fill();
  }
}

function duneLayer(i, par, base, amp, color) {
  const pts = dunes[i];
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, H);
  const span = 260;
  const off = camX * par;
  for (let x = -span; x <= W + span; x += 20) {
    const wx = x + off;
    const k = Math.floor(wx / span), f = (wx / span) - k;
    const a = pts[((k % 40) + 40) % 40], b = pts[(((k + 1) % 40) + 40) % 40];
    const s = (1 - Math.cos(f * Math.PI)) / 2;
    ctx.lineTo(x, base - (a + (b - a) * s) * amp);
  }
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
}

function tentsAndPalms() {
  // بيوت شعر
  for (const t of tents) {
    const x = t.x - camX * 0.35;
    const xx = ((x % 7300) + 7300) % 7300 - 300;
    if (xx < -300 || xx > W + 100) continue;
    const y = 520;
    ctx.fillStyle = '#2b1b1e';
    ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + t.w * 0.15, y - 42); ctx.lineTo(xx + t.w * 0.5, y - 50);
    ctx.lineTo(xx + t.w * 0.85, y - 42); ctx.lineTo(xx + t.w, y); ctx.fill();
    ctx.fillStyle = '#c9a24b'; ctx.fillRect(xx + t.w * 0.1, y - 30, t.w * 0.8, 3);
  }
  for (const p of palms) {
    const x = p.x - camX * 0.5;
    const xx = ((x % 7800) + 7800) % 7800 - 300;
    if (xx < -200 || xx > W + 200) continue;
    palm(xx, 548, p.s);
  }
}
function palm(x, y, s) {
  ctx.strokeStyle = '#3a2416'; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 10 * s, y - 60 * s, x + 4 * s, y - 120 * s); ctx.stroke();
  ctx.fillStyle = '#2f3b1f';
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.45 + Math.sin(time * 1.3 + i) * 0.03;
    ctx.save(); ctx.translate(x + 4 * s, y - 120 * s); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(34 * s, 0, 38 * s, 7 * s, 0.25, 0, 7); ctx.fill(); ctx.restore();
  }
}

function stands() {
  // مدرج
  const y0 = 530, y1 = 598;
  ctx.fillStyle = '#5b1a24'; ctx.fillRect(0, y0, W, y1 - y0);
  ctx.fillStyle = '#7d2a35';
  for (let r = 0; r < 4; r++) ctx.fillRect(0, y0 + 6 + r * 15, W, 3);
  // الجمهور
  for (const c of crowd) {
    const x = ((c.x - camX * 0.9) % 6760 + 6760) % 6760 - 40;
    if (x < -20 || x > W + 20) continue;
    const y = y0 + 12 + c.row * 15 - Math.abs(Math.sin(time * (3 + excite * 6) + c.ph)) * (2 + excite * 6);
    ctx.fillStyle = c.c;
    ctx.beginPath(); ctx.arc(x, y, 5.5 * c.h, 0, 7); ctx.fill();
    ctx.fillRect(x - 6 * c.h, y + 4, 12 * c.h, 8);
  }
  // شريط سدو
  saduBand(y1 - 4, 14);
  // سياج
  ctx.fillStyle = '#f2ece0'; ctx.fillRect(0, 604, W, 6);
  for (let wx = Math.floor(camX / 120) * 120; wx < camX + W + 120; wx += 120) { ctx.fillRect(wx - camX, 600, 5, 22); }
}

export function saduBand(y, h) {
  ctx.fillStyle = '#f4ead7'; ctx.fillRect(0, y, W, h);
  ctx.fillStyle = '#a3222c';
  const off = -(camX * 0.9) % (h * 2);
  for (let x = off - h * 2; x < W + h * 2; x += h * 2) {
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + h, y); ctx.lineTo(x + h * 2, y + h); ctx.fill();
  }
  ctx.fillStyle = '#1a1a1a';
  for (let x = off - h * 2; x < W + h * 2; x += h * 2) {
    ctx.beginPath(); ctx.moveTo(x + h * 0.6, y + h); ctx.lineTo(x + h, y + h * 0.45); ctx.lineTo(x + h * 1.4, y + h); ctx.fill();
  }
}

function track(n, gates = true) {
  const g = ctx.createLinearGradient(0, 610, 0, H);
  g.addColorStop(0, '#d9b47c'); g.addColorStop(1, '#c39058');
  ctx.fillStyle = g; ctx.fillRect(0, 610, W, H - 610);
  // آثار الرمل
  ctx.strokeStyle = 'rgba(120,80,40,.12)'; ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const y = 630 + i * 24;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 60) ctx.lineTo(x, y + Math.sin((x + camX) * 0.01 + i) * 3);
    ctx.stroke();
  }
  // خطوط الحارات
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.setLineDash([26, 22]);
  for (let l = 1; l < n; l++) {
    const a = laneY(l - 1, n), y = a.y + a.h * 0.15;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.setLineDash([]);
  // لوحات المسافة
  for (let k = 1; k < 5; k++) {
    const sx = screenX(worldX(k / 5));
    if (sx < -100 || sx > W + 100) continue;
    ctx.fillStyle = '#5b1a24'; ctx.fillRect(sx - 4, 560, 8, 60);
    ctx.fillStyle = '#5b1a24'; roundRect(sx - 58, 520, 116, 44, 8); ctx.fill();
    ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 3; roundRect(sx - 58, 520, 116, 44, 8); ctx.stroke();
    ctx.fillStyle = '#f6e7c1'; ctx.font = '900 26px Cairo, Tahoma'; ctx.textAlign = 'center';
    ctx.fillText(((5 - k) * 400) + ' م', sx, 551);
  }
  if (gates) { gate(screenX(worldX(0)) - 30, false); gate(screenX(worldX(1)), true); }
}

function gate(x, finish) {
  if (x < -300 || x > W + 300) return;
  // الخط
  if (finish) {
    const s = 18;
    for (let y = 612, r = 0; y < H; y += s, r++) for (let c = 0; c < 3; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
      ctx.fillRect(x - s * 1.5 + c * s, y, s, s);
    }
  } else { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x - 3, 612, 6, H - 612); }
  // القوس
  ctx.fillStyle = '#5b1a24';
  ctx.fillRect(x - 10, 360, 20, 260);
  ctx.fillStyle = '#3e1018'; ctx.fillRect(x + 6, 360, 4, 260);
  const bw = finish ? 300 : 220;
  ctx.fillStyle = '#5b1a24'; roundRect(x - bw / 2, 330, bw, 70, 12); ctx.fill();
  ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 5; roundRect(x - bw / 2, 330, bw, 70, 12); ctx.stroke();
  ctx.fillStyle = '#f3d27a'; ctx.font = '900 40px Cairo, Tahoma'; ctx.textAlign = 'center';
  ctx.fillText(finish ? 'خط النهاية' : 'البداية', x, 380);
  if (finish) for (let i = 0; i < 2; i++) {
    const fx = x + (i ? 1 : -1) * (bw / 2 + 10);
    ctx.fillStyle = '#c9a24b'; ctx.fillRect(fx - 3, 300, 6, 100);
    ctx.fillStyle = i ? '#a3222c' : '#1f6e4a';
    ctx.beginPath(); ctx.moveTo(fx + 3, 302);
    ctx.quadraticCurveTo(fx + 40, 310 + Math.sin(time * 5 + i) * 6, fx + 70, 316); ctx.lineTo(fx + 3, 340); ctx.fill();
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------------- الهجين ----------------
function leg(x, y, ph, len, far) {
  const a1 = Math.sin(ph) * 0.55;
  const a2 = a1 - 0.25 - Math.max(0, Math.cos(ph)) * 0.9;
  const kx = x + Math.sin(a1) * len * 0.52, ky = y + Math.cos(a1) * len * 0.52;
  const fx = kx + Math.sin(a2) * len * 0.52, fy = ky + Math.cos(a2) * len * 0.52;
  ctx.strokeStyle = far ? '#8a5a30' : '#b07a44';
  ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
  ctx.fillStyle = far ? '#5e3c20' : '#6e4626';
  ctx.beginPath(); ctx.ellipse(fx + 3, fy + 2, 7, 3.5, 0, 0, 7); ctx.fill();
  return { fx, fy };
}

export function camel(x, y, s, gait, color, opts = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (opts.tilt) ctx.rotate(opts.tilt);
  const bob = Math.abs(Math.sin(gait)) * 5;
  // ظل
  ctx.fillStyle = 'rgba(60,30,10,.28)'; ctx.beginPath(); ctx.ellipse(0, 4, 70, 11, 0, 0, 7); ctx.fill();
  // الأرجل البعيدة (مشية الهجن: نفس الجهة مع بعض)
  leg(-30, -60 - bob, gait + Math.PI, 66, true);
  leg(28, -60 - bob, gait + Math.PI, 66, true);
  ctx.translate(0, -bob);
  // الذيل
  ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-50, -78); ctx.quadraticCurveTo(-64, -66 + Math.sin(gait * 2) * 6, -60, -50); ctx.stroke();
  // الجسم
  const bg = ctx.createLinearGradient(0, -110, 0, -50);
  bg.addColorStop(0, '#d9a868'); bg.addColorStop(1, '#a8723f');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-54, -72);
  ctx.bezierCurveTo(-54, -96, -36, -104, -22, -106);
  ctx.bezierCurveTo(-12, -140, 22, -140, 30, -104);
  ctx.bezierCurveTo(46, -100, 56, -92, 56, -76);
  ctx.bezierCurveTo(56, -58, 30, -52, 0, -54);
  ctx.bezierCurveTo(-30, -54, -54, -56, -54, -72);
  ctx.fill();
  // الرقبة والراس
  ctx.beginPath();
  ctx.moveTo(44, -92);
  ctx.bezierCurveTo(66, -96, 70, -120, 78, -140);
  ctx.lineTo(92, -136);
  ctx.bezierCurveTo(86, -112, 80, -86, 56, -72);
  ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(90, -144); ctx.rotate(0.18 + Math.sin(gait) * 0.04);
  ctx.beginPath(); ctx.ellipse(8, 0, 22, 10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a26'; ctx.beginPath(); ctx.ellipse(-6, -9, 4, 6, -0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#1b120c'; ctx.beginPath(); ctx.arc(4, -3, 2.4, 0, 7); ctx.fill();
  // الرسن بلون اللاعب
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(10, 1, 9, -1, 2.2); ctx.stroke();
  ctx.restore();
  // الشداد والبطانية بلون اللاعب
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-24, -100); ctx.quadraticCurveTo(6, -128, 34, -100); ctx.lineTo(30, -76); ctx.lineTo(-20, -76); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(-20, -84, 50, 4);
  ctx.fillStyle = '#c9a24b'; ctx.fillRect(-20, -78, 50, 3);
  // الهجّان الآلي
  ctx.fillStyle = '#2a2a2a'; roundRect(-2, -142, 22, 20, 4); ctx.fill();
  ctx.fillStyle = color; roundRect(0, -140, 18, 8, 2); ctx.fill();
  ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(10, -142); ctx.lineTo(4, -164); ctx.stroke();
  const whip = opts.whip ? Math.sin(time * 30) * 0.8 : 0.3;
  ctx.beginPath(); ctx.moveTo(18, -134); ctx.lineTo(18 - 30 * Math.cos(whip), -134 - 26 * Math.sin(whip)); ctx.stroke();
  ctx.fillStyle = '#ff4040'; ctx.beginPath(); ctx.arc(4, -166, 3, 0, 7); ctx.fill();
  // الأرجل القريبة
  ctx.translate(0, bob);
  const f1 = leg(-28, -60 - bob, gait, 66, false);
  const f2 = leg(30, -60 - bob, gait, 66, false);
  ctx.restore();
  return [x + f1.fx * s, y + f1.fy * s, x + f2.fx * s, y + f2.fy * s];
}

// ---------------- تأثيرات ----------------
export function kick(x, y, v, s) {
  if (Math.random() > v * 9) return;
  dust.push({ x: x + camX, y, vx: -40 - Math.random() * 80, vy: -20 - Math.random() * 40, r: (6 + Math.random() * 10) * s, life: 1 });
}
export function burst(wx, y, n = 30, color = 'rgba(210,170,120,') {
  for (let i = 0; i < n; i++) dust.push({ x: wx, y, vx: (Math.random() - .5) * 300, vy: -Math.random() * 160, r: 8 + Math.random() * 16, life: 1, c: color });
}
export function party(n = 220) {
  const cols = ['#c9a24b', '#a3222c', '#f4ead7', '#1f6e4a', '#ffffff'];
  for (let i = 0; i < n; i++) confetti.push({ x: Math.random() * W, y: -20 - Math.random() * 400, vx: (Math.random() - .5) * 80, vy: 120 + Math.random() * 160, r: Math.random() * 6.28, vr: (Math.random() - .5) * 8, c: cols[i % cols.length], w: 8 + Math.random() * 8 });
}
export function floatText(text, wx, y, color = '#fff') { fxText.push({ text, x: wx, y, life: 1.3, color }); }

let excite = 0;
export function setExcite(v) { excite = v; }

export function draw(dt, runners, n, extra = {}) {
  time += dt;
  ctx.clearRect(0, 0, W, H);
  sky();
  duneLayer(0, 0.12, 520, 70, '#c98a5c');
  duneLayer(1, 0.22, 545, 55, '#b97a4c');
  tentsAndPalms();
  stands();
  track(n);
  // الهجن من الخلف للأمام
  const order = runners.slice().sort((a, b) => a.lane - b.lane);
  for (const r of order) {
    const L = laneY(r.lane, n);
    const sx = screenX(worldX(r.x));
    if (sx < -200 || sx > W + 250) continue;
    const tilt = r.stunT > 0 ? Math.sin(time * 18) * 0.12 + 0.12 : 0;
    if (r.boostT > 0) {
      ctx.strokeStyle = 'rgba(243,210,122,.7)'; ctx.lineWidth = 4;
      for (let i = 0; i < 5; i++) { const yy = L.y - 30 - i * 22 * L.scale; ctx.beginPath(); ctx.moveTo(sx - 90 - Math.random() * 60, yy); ctx.lineTo(sx - 230 - Math.random() * 100, yy); ctx.stroke(); }
    }
    const feet = camel(sx, L.y, L.scale, r.gait, r.color, { tilt, whip: r.v > 0.03 });
    if (r.v > 0.005) { kick(feet[0], feet[1], r.v, L.scale); kick(feet[2], feet[3], r.v, L.scale); }
    // اسم اللاعب (ورا الهجين)
    ctx.font = `900 ${Math.round(24 * L.scale + 4)}px Cairo, Tahoma`; ctx.textAlign = 'center';
    const tw = ctx.measureText(r.name).width + 28, th = 26 * L.scale + 16;
    const lx = sx - 70 * L.scale - tw / 2 - 12, ly = L.y - 92 * L.scale;
    ctx.fillStyle = 'rgba(30,10,14,.85)'; roundRect(lx - tw / 2, ly - th / 2, tw, th, 10); ctx.fill();
    ctx.fillStyle = r.color; ctx.fillRect(lx + tw / 2 - 6, ly - th / 2, 6, th);
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(r.name, lx - 3, ly + 1); ctx.textBaseline = 'alphabetic';
    if (r.place && r.fin) {
      ctx.font = `900 ${Math.round(40 * L.scale)}px Cairo, Tahoma`;
      ctx.fillText(['🥇', '🥈', '🥉'][r.place - 1] || ('#' + r.place), sx + 20, L.y - 190 * L.scale);
    }
  }
  // مؤشر اللي ورا الكاميرا
  for (const r of order) {
    const sx = screenX(worldX(r.x));
    if (sx >= -60) continue;
    const L = laneY(r.lane, n);
    ctx.font = '900 26px Cairo, Tahoma'; ctx.textAlign = 'left';
    const tw = ctx.measureText(r.name).width + 70;
    ctx.fillStyle = 'rgba(30,10,14,.9)'; roundRect(14, L.y - 70, tw, 44, 22); ctx.fill();
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(38, L.y - 48, 12, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('◀ ' + r.name, 56, L.y - 39);
  }
  // غبار
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.life -= dt * 1.1; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 60 * dt; d.r += dt * 18;
    if (d.life <= 0) { dust.splice(i, 1); continue; }
    ctx.fillStyle = (d.c || 'rgba(214,176,124,') + (d.life * 0.45) + ')';
    ctx.beginPath(); ctx.arc(d.x - camX, d.y, d.r, 0, 7); ctx.fill();
  }
  // نصوص طايرة
  for (let i = fxText.length - 1; i >= 0; i--) {
    const f = fxText[i]; f.life -= dt; f.y -= 50 * dt;
    if (f.life <= 0) { fxText.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.font = '900 44px Cairo, Tahoma'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#2a0c12';
    ctx.strokeText(f.text, f.x - camX, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x - camX, f.y);
    ctx.globalAlpha = 1;
  }
  // قصاصات احتفال
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt;
    if (c.y > H + 30) { confetti.splice(i, 1); continue; }
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -3, c.w, 6); ctx.restore();
  }
  // تظليل سينمائي
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,5,10,.45)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (extra.flash > 0) { ctx.fillStyle = `rgba(255,245,220,${extra.flash})`; ctx.fillRect(0, 0, W, H); }
}

// منظر هادي للخلفية (الصالة والنتائج)
export function drawIdle(dt, n = 0) {
  time += dt;
  camX = (camX + dt * 40) % 3000;
  ctx.clearRect(0, 0, W, H);
  sky(); duneLayer(0, 0.12, 520, 70, '#c98a5c'); duneLayer(1, 0.22, 545, 55, '#b97a4c'); tentsAndPalms(); stands(); track(Math.max(1, n), false);
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt;
    if (c.y > H + 30) { confetti.splice(i, 1); continue; }
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -3, c.w, 6); ctx.restore();
  }
}
