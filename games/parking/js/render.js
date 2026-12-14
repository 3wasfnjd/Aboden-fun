// رسم الحلبة الدوّارة: حلبة رمادية حول المواقف، وطابور تحتها، وسيارات ألعاب ممتلئة
import { geom, carPath, pathAt, CAR, COLORS, SPEED, trackCount, capOf } from './loop.js?v=3';

export const IMG = {};
export function loadArt(base) {
  const names = [...COLORS, 'mystery'].map(c => 'car_' + c).concat(['cone']);
  return Promise.all(names.map(n => new Promise(res => { const i = new Image(); i.onload = () => { IMG[n] = i; res(); }; i.onerror = res; i.src = base + 'art/' + n + '.webp'; })));
}
const HEX = ['#ff3b3b', '#2f6fff', '#ffc21a', '#22c34a', '#9b4dff', '#ff7a12', '#ff5fb2', '#19d3e6'];
export const colHex = c => HEX[c] || '#999';
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

// تحويل من وحدات الموقف إلى الشاشة
export function fit(n, x, y, w, h) {
  const G = geom(n);
  const k = Math.min(w / G.W, h / G.H);
  const ox = x + (w - G.W * k) / 2 - G.left * k, oy = y + (h - G.H * k) / 2 - G.top * k;
  return { G, k, ox, oy, n, X: ux => ox + ux * k, Y: uy => oy + uy * k, inv: (sx, sy) => [(sx - ox) / k, (sy - oy) / k] };
}
// وين ضغط اللاعب؟ (طابور يسار/يمين، أو عمود)
export function hit(F, sx, sy) {
  const [x, y] = F.inv(sx, sy), G = F.G;
  if (y > G.y1 + G.RW * 0.3) return { feed: x < 0 ? 0 : 1 };
  if (y > G.y0 - G.RW && Math.abs(x) < G.matW / 2 + 0.3) {
    const i = Math.round(x / G.LW + (G.n - 1) / 2);
    if (i >= 0 && i < G.n) return { lane: i };
  }
  return null;
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }

// الجوال يكمّل الحركة محلياً بين التحديثات
export function predict(lot, dt) {
  const G = geom(lot.n);
  lot.t = (lot.t || 0) + dt;
  for (const c of Object.values(lot.cars)) {
    if (c.st === 'loop') { c.u += SPEED.loop * dt; if (c.u >= G.per) c.u -= G.per; }
    else if (c.st === 'enter' || c.st === 'exit' || c.st === 'feed') c.p += (c.st === 'feed' ? SPEED.feed : SPEED.lane) * dt;
  }
}

export class LotView {
  constructor() { this.vis = {}; this.parts = []; this.shake = {}; this.glow = {}; }
  event(e, F, now) {
    const G = F.G;
    if (e.k === 'match') this.glow[e.lane] = { t: now, c: e.c };
    if (e.k === 'cleared') {
      const x = G.laneX(e.lane), y = G.slotY(1.5);
      const c = this.glow[e.lane] ? this.glow[e.lane].c : 0;
      for (let q = 0; q < 44; q++) { const a = Math.random() * Math.PI * 2, sp = 0.04 + Math.random() * 0.09; this.parts.push({ x, y: y + (Math.random() - 0.5) * 2.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.05, r: 0.08 + Math.random() * 0.08, life: 1100, t0: now, col: q % 3 ? colHex(c) : ['#fff', '#ffd24a'][q % 2], rot: Math.random() * 6 }); }
      delete this.glow[e.lane];
    }
  }
  bad(lane, now) { this.shake[lane] = now; }

  draw(ctx, F, lot, o) {
    const now = o.now, G = F.G, k = F.k, X = F.X, Y = F.Y;
    ctx.save();
    // ---- طريق الطابور (تحت) ----
    const fw = 2.9, fx = -fw / 2, fyTop = G.y1, fyBot = G.feedY0 + G.feedSP * 3.4;
    ctx.save();
    ctx.shadowColor = 'rgba(30,15,0,.45)'; ctx.shadowBlur = 0.6 * k; ctx.shadowOffsetY = 0.15 * k;
    rr(ctx, X(fx), Y(fyTop), fw * k, (fyBot - fyTop) * k, 0.55 * k); ctx.fillStyle = '#54586f'; ctx.fill();
    ctx.restore();
    rr(ctx, X(fx + 0.1), Y(fyTop + 0.1), (fw - 0.2) * k, (fyBot - fyTop - 0.2) * k, 0.46 * k); ctx.lineWidth = 0.07 * k; ctx.strokeStyle = '#d9dbf3'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0), Y(G.feedY0 - 0.3)); ctx.lineTo(X(0), Y(fyBot - 0.35)); ctx.setLineDash([0.25 * k, 0.25 * k]); ctx.lineWidth = 0.05 * k; ctx.strokeStyle = 'rgba(220,222,245,.45)'; ctx.stroke(); ctx.setLineDash([]);
    // ---- الحلبة ----
    const R = G.r + G.RW / 2;
    const ring = (inset, rad) => rr(ctx, X(G.x0 - G.RW / 2 + inset), Y(G.y0 - G.RW / 2 + inset), (G.x1 - G.x0 + G.RW - inset * 2) * k, (G.y1 - G.y0 + G.RW - inset * 2) * k, Math.max(0.05, rad) * k);
    ctx.save();
    ctx.shadowColor = 'rgba(30,15,0,.5)'; ctx.shadowBlur = 0.9 * k; ctx.shadowOffsetY = 0.28 * k;
    ring(0, R); ctx.fillStyle = '#54586f'; ctx.fill();
    ctx.restore();
    const g1 = ctx.createLinearGradient(0, Y(G.y0), 0, Y(G.y1));
    g1.addColorStop(0, '#62667f'); g1.addColorStop(1, '#4f536b');
    ring(0, R); ctx.fillStyle = g1; ctx.fill();
    ring(0.13, R - 0.13); ctx.lineWidth = 0.15 * k; ctx.strokeStyle = '#e2e4f7'; ctx.stroke();
    rr(ctx, X(G.x0), Y(G.y0), (G.x1 - G.x0) * k, (G.y1 - G.y0) * k, G.r * k);
    ctx.setLineDash([0.3 * k, 0.42 * k]); ctx.lineWidth = 0.05 * k; ctx.strokeStyle = 'rgba(225,228,250,.42)'; ctx.stroke(); ctx.setLineDash([]);
    // ---- أرضية المواقف ----
    const mx = -G.matW / 2, my = -G.matH / 2;
    rr(ctx, X(mx - 0.11), Y(my - 0.11), (G.matW + 0.22) * k, (G.matH + 0.22) * k, 0.56 * k); ctx.fillStyle = '#e2e4f7'; ctx.fill();
    const g2 = ctx.createLinearGradient(0, Y(my), 0, Y(my + G.matH));
    g2.addColorStop(0, '#41445e'); g2.addColorStop(1, '#363950');
    rr(ctx, X(mx), Y(my), G.matW * k, G.matH * k, 0.48 * k); ctx.fillStyle = g2; ctx.fill();
    const t = lot.t || 0;
    for (let i = 0; i < G.n; i++) {
      const x = G.laneX(i);
      const sh = this.shake[i] && now - this.shake[i] < 350 ? Math.sin((now - this.shake[i]) / 22) * 0.12 * (1 - (now - this.shake[i]) / 350) : 0;
      const lx = x - G.LW / 2 + 0.08 + sh, ly = my + 0.12, lw = G.LW - 0.16, lh = G.matH - 0.24;
      const blocked = lot.blocked && lot.blocked[i] > t;
      rr(ctx, X(lx), Y(ly), lw * k, lh * k, 0.3 * k);
      ctx.fillStyle = blocked ? 'rgba(255,120,0,.28)' : o.hammer ? 'rgba(255,210,60,.16)' : 'rgba(18,20,34,.3)'; ctx.fill();
      if (o.hammer) { ctx.lineWidth = 0.07 * k; ctx.strokeStyle = `rgba(255,210,60,${0.6 + 0.4 * Math.sin(now / 150)})`; ctx.stroke(); }
      ctx.fillStyle = 'rgba(210,213,240,.75)';
      for (const ay of [my + 0.3, my + G.matH - 0.3]) { ctx.beginPath(); ctx.moveTo(X(x - 0.13), Y(ay - 0.07)); ctx.lineTo(X(x + 0.13), Y(ay - 0.07)); ctx.lineTo(X(x), Y(ay + 0.09)); ctx.closePath(); ctx.fill(); }
      // السيارات الواقفة (تنزل بنعومة)
      const L = lot.lanes[i], gl = this.glow[i];
      L.forEach((id, j) => {
        const c = lot.cars[id]; if (!c || c.st !== 'lane') return;
        const ty = G.slotY(j);
        const v = this.vis[id] || (this.vis[id] = { y: ty });
        v.y += (ty - v.y) * 0.25; if (Math.abs(ty - v.y) < 0.01) v.y = ty;
        const glowing = gl && j >= L.length - 4;
        drawCar(ctx, F, c.c, x + sh, v.y, Math.PI / 2, glowing ? 1 + 0.07 * Math.sin((now - gl.t) / 45) : 1, glowing ? (now - gl.t) / 550 : 0);
      });
      if (blocked) {
        const ci = IMG.cone, cw = 0.9;
        if (ci) { ctx.save(); ctx.translate(X(x), Y(my + 0.15)); ctx.rotate(Math.sin(now / 120) * 0.1); ctx.drawImage(ci, -cw * k / 2, -cw * k * 0.85, cw * k, cw * k * ci.height / ci.width); ctx.restore(); }
        ctx.font = `800 ${0.6 * k}px 'Baloo Bhaijaan 2',sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const tx = AR(Math.ceil(lot.blocked[i] - t));
        ctx.lineWidth = 0.15 * k; ctx.strokeStyle = '#7a3200'; ctx.strokeText(tx, X(x), Y(0.2)); ctx.fillStyle = '#fff'; ctx.fillText(tx, X(x), Y(0.2));
      }
    }
    // عدّاد الحلبة
    const tc = trackCount(lot), cap = capOf(lot), full = tc >= cap;
    ctx.save(); ctx.translate(X(G.x1 + 0.15), Y(G.y1 + 0.05)); ctx.rotate(0.16);
    rr(ctx, -0.66 * k, -0.42 * k, 1.32 * k, 0.84 * k, 0.24 * k); ctx.fillStyle = full ? '#e5342e' : '#2b2d3d'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.12 * k, 0.4 * k); ctx.lineTo(0.2 * k, 0.4 * k); ctx.lineTo(0.02 * k, 0.66 * k); ctx.closePath(); ctx.fill();
    ctx.font = `800 ${0.5 * k}px 'Baloo Bhaijaan 2',sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.direction = 'ltr'; ctx.fillText(`${tc}/${cap}`, 0, 0.04 * k);
    ctx.restore();
    // سيارات الطابور
    lot.feed.forEach((col, ci) => {
      col.forEach((id, j) => {
        const c = lot.cars[id]; if (!c) return;
        const ty = G.feedY0 + j * G.feedSP;
        const v = this.vis[id] || (this.vis[id] = { y: ty + 1.5 });
        v.y += (ty - v.y) * 0.2;
        if (v.y > fyBot - 0.25) return;
        const pulse = o.feedHint === ci && j === 0 ? 1 + 0.07 * Math.sin(now / 110) : 1;
        drawCar(ctx, F, o.fog && j > 0 ? -1 : c.c, G.feedX[ci], v.y, -Math.PI / 2, pulse);
      });
    });
    // السيارات اللي تمشي
    for (const c of Object.values(lot.cars)) {
      let p = null;
      if (c.st === 'loop') p = G.at(c.u);
      else if (c.st === 'enter' || c.st === 'exit' || c.st === 'feed') { p = pathAt(carPath(lot, c), c.p); if (c.st === 'exit') p[2] = Math.PI / 2; if (c.st === 'enter') p[2] = Math.PI / 2; if (c.st === 'feed') p[2] = -Math.PI / 2; }
      if (!p) continue;
      this.vis[c.id] = { y: p[1] };
      drawCar(ctx, F, c.c, p[0], p[1], p[2], 1.03);
      if (c.st === 'loop' && Math.random() < 0.12) this.parts.push({ x: p[0] - Math.cos(p[2]) * 0.55, y: p[1] - Math.sin(p[2]) * 0.55, vx: (Math.random() - 0.5) * 0.008, vy: (Math.random() - 0.5) * 0.008, r: 0.045 + Math.random() * 0.04, life: 320, t0: now, smoke: true });
    }
    // جزيئات
    this.parts = this.parts.filter(q => now - q.t0 < q.life);
    for (const q of this.parts) {
      const f = (now - q.t0) / q.life;
      q.x += q.vx; q.y += q.vy;
      if (q.smoke) { ctx.globalAlpha = 0.32 * (1 - f); ctx.fillStyle = '#eef0ff'; ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), q.r * k * (1 + f * 1.6), 0, 7); ctx.fill(); }
      else { q.vy += 0.004; q.rot += 0.2; ctx.globalAlpha = 1 - f * f; ctx.save(); ctx.translate(X(q.x), Y(q.y)); ctx.rotate(q.rot); ctx.fillStyle = q.col; ctx.fillRect(-q.r * k, -q.r * k * 0.5, q.r * k * 2, q.r * k); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

export function drawCar(ctx, F, c, x, y, ang, sc = 1, glow = 0) {
  const k = F.k, img = IMG['car_' + (c >= 0 ? COLORS[c] : 'mystery')];
  const w = CAR.w * k * sc, h = CAR.h * k * sc;
  ctx.save(); ctx.translate(F.X(x), F.Y(y)); ctx.rotate(ang + Math.PI / 2);
  ctx.fillStyle = 'rgba(10,10,30,.3)'; rr(ctx, -w * 0.44, -h * 0.4 + h * 0.07, w * 0.88, h * 0.88, w * 0.32); ctx.fill();
  if (glow > 0) { ctx.shadowColor = colHex(c); ctx.shadowBlur = 0.6 * k * Math.min(1, glow * 2); }
  if (img) ctx.drawImage(img, -w / 2, -h / 2, w, h);
  else { rr(ctx, -w / 2, -h / 2, w, h, w * 0.35); ctx.fillStyle = c >= 0 ? colHex(c) : '#aab'; ctx.fill(); }
  if (glow > 0) { ctx.shadowBlur = 0; ctx.globalAlpha = Math.min(0.85, glow); ctx.fillStyle = '#fff'; rr(ctx, -w * 0.45, -h * 0.45, w * 0.9, h * 0.9, w * 0.35); ctx.fill(); ctx.globalAlpha = 1; }
  if (c < 0) {
    ctx.rotate(-(ang + Math.PI / 2));
    ctx.beginPath(); ctx.arc(0, 0, w * 0.3, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.font = `900 ${w * 0.46}px 'Baloo Bhaijaan 2',sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#4a5260'; ctx.fillText('?', 0, w * 0.03);
  }
  ctx.restore();
}
