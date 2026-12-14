// رسم الموقف: حلبة ألعاب حول أعمدة المواقف، وسيارات تلف في الحلبة لين توصل مكانها
import { CAP, COLORS } from './lot.js?v=2';

export const IMG = {};
export function loadArt(base) {
  const names = [...COLORS, 'mystery'].map(c => 'car_' + c).concat(['cone']);
  return Promise.all(names.map(n => new Promise(res => { const i = new Image(); i.onload = () => { IMG[n] = i; res(); }; i.onerror = res; i.src = base + 'art/' + n + '.webp'; })));
}
const HEX = { red: '#ff3b3b', blue: '#2f7bff', green: '#22c34a', yellow: '#ffc21a', purple: '#9b4dff', orange: '#ff7a12', pink: '#ff4fae', black: '#3a3d48' };
export const colHex = c => HEX[COLORS[c]] || '#999';
const CAR_R = 250 / 150;

// المقاسات: كل شي متناسب مع عرض السيارة s
export function layout(n, x, y, w, h, compact = false) {
  const k = compact ? { lane: 1.3, pad: 0.22, road: 1.05, gap: 1.08 } : { lane: 1.42, pad: 0.3, road: 1.32, gap: 1.1 };
  const Wc = n * k.lane + k.pad * 2 + k.road * 2 + 0.2;
  const Hc = CAP * CAR_R * k.gap + k.pad * 2 + 0.55 + k.road * 2 + 0.2;
  const s = Math.min(w / Wc, h / Hc);
  const laneW = s * k.lane, pad = s * k.pad, R = s * k.road;
  const matW = n * laneW + pad * 2, matH = CAP * s * CAR_R * k.gap + pad * 2 + s * 0.55;
  const totW = matW + R * 2, totH = matH + R * 2;
  const mx = x + (w - totW) / 2 + R, my = y + (h - totH) / 2 + R;
  const G = { n, s, carW: s * 0.98, carL: s * 0.98 * CAR_R, laneW, pad, R, mat: { x: mx, y: my, w: matW, h: matH } };
  G.laneX = i => mx + pad + laneW * (i + 0.5);
  G.slotY = j => my + matH - pad - s * CAR_R * k.gap * (j + 0.5);
  // خط منتصف الحلبة (مستطيل بزوايا دائرية)
  const c = { x0: mx - R / 2, y0: my - R / 2, x1: mx + matW + R / 2, y1: my + matH + R / 2, r: R * 0.95 };
  G.ring = c;
  G.ringPts = ringPoints(c);
  return G;
}
function ringPoints(c) {
  // مع عقارب الساعة على الشاشة، نبدأ من بداية الضلع العلوي
  const P = [], seg = 14;
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; P.push([cx + Math.cos(a) * c.r, cy + Math.sin(a) * c.r]); } };
  P.push([c.x0 + c.r, c.y0]); P.push([c.x1 - c.r, c.y0]);
  arc(c.x1 - c.r, c.y0 + c.r, -Math.PI / 2, 0);
  P.push([c.x1, c.y1 - c.r]);
  arc(c.x1 - c.r, c.y1 - c.r, 0, Math.PI / 2);
  P.push([c.x0 + c.r, c.y1]);
  arc(c.x0 + c.r, c.y1 - c.r, Math.PI / 2, Math.PI);
  P.push([c.x0, c.y0 + c.r]);
  arc(c.x0 + c.r, c.y0 + c.r, Math.PI, Math.PI * 1.5);
  return P;
}
// مسار السيارة: تطلع من عمودها، تلف بالحلبة مع عقارب الساعة، وتنزل في العمود الجديد
function carPath(G, from, j0, to, j1) {
  const xa = G.laneX(from), xb = G.laneX(to), yT = G.ring.y0;
  const pts = [[xa, G.slotY(j0)], [xa, yT + G.R * 0.05]];
  const R = G.ringPts, top1 = R[1][0];
  if (xb > xa) pts.push([xb, yT]);
  else {
    pts.push([top1, yT]);
    for (let i = 2; i < R.length; i++) pts.push(R[i]);
    pts.push([xb, yT]);
  }
  pts.push([xb, yT + G.R * 0.05], [xb, G.slotY(j1)]);
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, L, len: L[L.length - 1] };
}
function at(path, d) {
  const { pts, L } = path;
  d = Math.max(0, Math.min(path.len, d));
  let i = 1; while (i < L.length - 1 && L[i] < d) i++;
  const a = pts[i - 1], b = pts[i], f = (d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
  // اتجاه ناعم: نطالع شوي لقدّام
  const ahead = Math.min(path.len, d + 6);
  let k = i; while (k < L.length - 1 && L[k] < ahead) k++;
  const c = pts[k - 1], e = pts[k], g = (ahead - L[k - 1]) / Math.max(1e-6, L[k] - L[k - 1]);
  const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
  const x2 = c[0] + (e[0] - c[0]) * g, y2 = c[1] + (e[1] - c[1]) * g;
  const ang = Math.hypot(x2 - x, y2 - y) > 0.01 ? Math.atan2(y2 - y, x2 - x) : (b[1] < a[1] ? -Math.PI / 2 : Math.PI / 2);
  return [x, y, ang];
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

export class LotView {
  constructor() { this.st = null; this.seq = -1; this.anims = []; this.parts = []; this.flash = {}; this.shake = {}; this.cache = null; this.lastDone = []; }
  // حالة جديدة من السيرفر
  update(st, G, now, onEvt) {
    const first = !this.st;
    const prevDone = this.lastDone;
    if (!first && st.seq > this.seq && st.last) {
      const fresh = st.last.filter(m => m.s > this.seq);
      if (fresh.length && fresh[0].s === this.seq + 1) {
        fresh.forEach((m, i) => this.addAnim(m, st, G, now + i * 120, fresh.length - 1 - i));
      } else this.anims = [];
    } else if (!first && st.seq !== this.seq) this.anims = [];
    this.st = st; this.seq = st.seq;
    this.lastDone = st.lanes.map(l => l.length === CAP && l.every(c => c >= 0 && c === l[0]));
    if (!first) this.lastDone.forEach((d, i) => { if (d && !prevDone[i]) { this.flash[i] = now; this.pendingConfetti = (this.pendingConfetti || []).concat([[i, now + 600]]); onEvt && onEvt('lane', i); } });
  }
  addAnim(m, st, G, t0, later) {
    // لو العمود المصدر فيه سيارات لسا ما وصلت، نخلّصها فوراً
    for (const a of this.anims) if (a.to === m.from) a.forceDone = true;
    const srcAfter = st.lanes[m.from].length + this.lanesDelta(st, m.from, later);
    const cars = [];
    const v = G.s * 0.05, gapT = (G.carL * 1.12) / v;
    for (let k = 0; k < m.n; k++) {
      const path = carPath(G, m.from, srcAfter + m.n - 1 - k, m.to, m.tLen + k);
      cars.push({ path, delay: k * gapT, dur: path.len / v });
    }
    this.anims.push({ ...m, t0, cars, v, puff: false });
  }
  lanesDelta() { return 0; }
  bad(lane, now) { this.shake[lane] = now; }
  pending(lane, now) {
    let p = 0;
    for (const a of this.anims) if (a.to === lane && !a.forceDone) for (const c of a.cars) if (now < a.t0 + c.delay + c.dur) p++;
    return p;
  }

  draw(ctx, G, o) {
    const now = o.now, st = this.st; if (!st) return;
    const s = G.s, m = G.mat, c = G.ring;
    // ظل اللوحة
    ctx.save();
    ctx.shadowColor = 'rgba(40,20,5,.55)'; ctx.shadowBlur = s * 0.9; ctx.shadowOffsetY = s * 0.35;
    rr(ctx, c.x0 - G.R / 2, c.y0 - G.R / 2, c.x1 - c.x0 + G.R, c.y1 - c.y0 + G.R, c.r + G.R / 2);
    ctx.fillStyle = '#3b3f4b'; ctx.fill();
    ctx.restore();
    // الطريق
    const rg = ctx.createLinearGradient(0, c.y0, 0, c.y1);
    rg.addColorStop(0, '#5a5e6b'); rg.addColorStop(1, '#41444f');
    rr(ctx, c.x0 - G.R / 2, c.y0 - G.R / 2, c.x1 - c.x0 + G.R, c.y1 - c.y0 + G.R, c.r + G.R / 2);
    ctx.fillStyle = rg; ctx.fill();
    // حواف حمراء وبيضاء
    ctx.save();
    const curb = (inset, rad) => {
      rr(ctx, c.x0 - G.R / 2 + inset, c.y0 - G.R / 2 + inset, c.x1 - c.x0 + G.R - inset * 2, c.y1 - c.y0 + G.R - inset * 2, rad);
      ctx.lineWidth = s * 0.16; ctx.strokeStyle = '#fff'; ctx.setLineDash([]); ctx.stroke();
      ctx.strokeStyle = '#e8343b'; ctx.setLineDash([s * 0.32, s * 0.32]); ctx.stroke();
    };
    curb(s * 0.08, c.r + G.R / 2 - s * 0.08);
    curb(G.R - s * 0.08, Math.max(4, c.r - G.R / 2 + s * 0.08));
    // خط الوسط
    rr(ctx, c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0, c.r);
    ctx.setLineDash([s * 0.35, s * 0.4]); ctx.lineWidth = s * 0.07; ctx.strokeStyle = 'rgba(255,236,160,.85)'; ctx.stroke();
    ctx.restore();
    // أرضية المواقف
    const mg = ctx.createLinearGradient(0, m.y, 0, m.y + m.h);
    mg.addColorStop(0, '#2f6fb7'); mg.addColorStop(1, '#245a98');
    rr(ctx, m.x, m.y, m.w, m.h, s * 0.35); ctx.fillStyle = mg; ctx.fill();
    ctx.save(); rr(ctx, m.x, m.y, m.w, m.h, s * 0.35); ctx.clip();
    // نقش خفيف مثل سجادة الألعاب
    ctx.globalAlpha = 0.08; ctx.fillStyle = '#fff';
    for (let yy = m.y; yy < m.y + m.h; yy += s * 0.5) for (let xx = m.x + ((yy / (s * 0.5)) % 2) * s * 0.25; xx < m.x + m.w; xx += s * 0.5) { ctx.beginPath(); ctx.arc(xx, yy, s * 0.05, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = s * 0.06; rr(ctx, m.x + s * 0.05, m.y + s * 0.05, m.w - s * 0.1, m.h - s * 0.1, s * 0.3); ctx.stroke();

    const n = G.n, lanes = st.lanes;
    const cones = new Map((st.cones || []).map(([i, t]) => [i, t]));
    for (let i = 0; i < n; i++) {
      const x = G.laneX(i), lx = x - G.laneW / 2 + s * 0.08, lw = G.laneW - s * 0.16;
      const ly = m.y + G.pad * 0.6, lh = m.h - G.pad * 1.2;
      const sh = this.shake[i] && now - this.shake[i] < 350 ? Math.sin((now - this.shake[i]) / 22) * s * 0.12 * (1 - (now - this.shake[i]) / 350) : 0;
      ctx.save(); ctx.translate(sh, 0);
      // اختيار
      const selCols = [];
      if (o.sel === i) selCols.push(o.selColor || '#fff');
      (o.mates || []).forEach(([l, col]) => { if (l === i) selCols.push(col); });
      const done = this.lastDone[i];
      rr(ctx, lx, ly, lw, lh, s * 0.25);
      ctx.fillStyle = done ? 'rgba(255,220,90,.22)' : selCols.length ? hexA(selCols[0], 0.28) : 'rgba(0,0,0,.16)'; ctx.fill();
      if (selCols.length) { ctx.lineWidth = s * 0.12; ctx.strokeStyle = selCols[0]; ctx.shadowColor = selCols[0]; ctx.shadowBlur = s * 0.6; ctx.stroke(); ctx.shadowBlur = 0; if (selCols[1]) { rr(ctx, lx + s * 0.12, ly + s * 0.12, lw - s * 0.24, lh - s * 0.24, s * 0.2); ctx.lineWidth = s * 0.07; ctx.strokeStyle = selCols[1]; ctx.stroke(); } }
      else if (done) { ctx.lineWidth = s * 0.09; ctx.strokeStyle = '#ffd24a'; ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = s * 0.5; ctx.stroke(); ctx.shadowBlur = 0; }
      else { ctx.lineWidth = s * 0.04; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([s * 0.18, s * 0.14]); ctx.stroke(); ctx.setLineDash([]); }
      // سهم المدخل على الحلبة
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.moveTo(x - s * 0.18, m.y - s * 0.12); ctx.lineTo(x + s * 0.18, m.y - s * 0.12); ctx.lineTo(x, m.y - s * 0.34); ctx.closePath(); ctx.fill();
      // السيارات الواقفة
      const lane = lanes[i];
      const show = lane.length - this.pending(i, now);
      let runN = 0;
      if (o.sel === i && lane.length) { const tc = lane[lane.length - 1]; for (let j = lane.length - 1; j >= 0 && lane[j] === tc && tc >= 0; j--) runN++; }
      for (let j = 0; j < show; j++) {
        const lifted = o.sel === i && j >= lane.length - runN;
        const bob = lifted ? -s * 0.22 - Math.sin(now / 140 + j) * s * 0.06 : 0;
        const pop = done && this.flash[i] && now - this.flash[i] < 600 ? Math.sin((now - this.flash[i]) / 600 * Math.PI) * 0.12 : 0;
        drawCar(ctx, lane[j], x, G.slotY(j) + bob, -Math.PI / 2, G, 1 + pop + (lifted ? 0.06 : 0));
      }
      if (done) drawStar(ctx, x, m.y + m.h - G.pad * 0.2, s * 0.32, now);
      ctx.restore();
      // مخروط: العمود مقفل
      if (cones.has(i)) {
        rr(ctx, lx, ly, lw, lh, s * 0.25); ctx.fillStyle = 'rgba(255,120,0,.22)'; ctx.fill();
        ctx.save(); ctx.setLineDash([s * 0.2, s * 0.2]); ctx.lineWidth = s * 0.1; ctx.strokeStyle = '#ff8a1f'; ctx.stroke(); ctx.restore();
        const ci = IMG.cone, cw = s * 1.05;
        const wob = Math.sin(now / 120) * 0.08;
        const up = G.rot ? -Math.PI / 2 : 0;
        if (ci) { ctx.save(); ctx.translate(x, m.y - s * 0.1 - (G.rot ? s * 0.3 : 0)); ctx.rotate(wob + up); ctx.drawImage(ci, -cw / 2, -cw * 0.6, cw, cw * ci.height / ci.width); ctx.restore(); }
        ctx.save(); ctx.translate(x, m.y + m.h * 0.5); ctx.rotate(up);
        ctx.font = `800 ${s * 0.7}px 'Baloo Bhaijaan 2',sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const cn = String(cones.get(i)).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
        ctx.lineWidth = s * 0.16; ctx.strokeStyle = '#7a3200'; ctx.strokeText(cn, 0, 0); ctx.fillStyle = '#fff'; ctx.fillText(cn, 0, 0); ctx.restore();
      }
    }
    // السيارات اللي تمشي
    for (const a of this.anims) {
      for (let k = a.cars.length - 1; k >= 0; k--) {
        const car = a.cars[k];
        const t = now - a.t0 - car.delay;
        if (a.forceDone || t >= car.dur) continue;
        if (t < 0) { // لسا بمكانه
          const [x, y] = car.path.pts[0]; drawCar(ctx, a.c, x, y, -Math.PI / 2, G, 1); continue;
        }
        const e = t < 160 ? (t * t) / 320 : t - 80; // تسارع بالبداية
        const [x, y, ang] = at(car.path, e * a.v);
        drawCar(ctx, a.c, x, y, ang, G, 1.04);
        if (Math.random() < 0.18) this.parts.push({ x: x - Math.cos(ang) * G.carL * 0.5, y: y - Math.sin(ang) * G.carL * 0.5, vx: (Math.random() - 0.5) * 0.02 * s, vy: (Math.random() - 0.5) * 0.02 * s, r: s * (0.07 + Math.random() * 0.07), life: 350, t0: now, smoke: true });
      }
    }
    this.anims = this.anims.filter(a => !a.forceDone && a.cars.some(c => now - a.t0 - c.delay < c.dur));
    // قصاصات احتفال
    if (this.pendingConfetti) {
      this.pendingConfetti = this.pendingConfetti.filter(([i, t]) => {
        if (now < t) return true;
        for (let q = 0; q < 34; q++) { const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = s * (0.04 + Math.random() * 0.07); this.parts.push({ x: G.laneX(i), y: m.y + m.h * 0.35, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: s * (0.07 + Math.random() * 0.07), life: 1300, t0: now, col: ['#ffd24a', '#ff4fae', '#2f7bff', '#22c34a', '#fff', '#ff7a12'][q % 6], rot: Math.random() * 6 }); }
        return false;
      });
    }
    this.drawParts(ctx, now, s);
  }
  drawParts(ctx, now, s) {
    const dt = 16;
    this.parts = this.parts.filter(p => now - p.t0 < p.life);
    for (const p of this.parts) {
      const f = (now - p.t0) / p.life;
      p.x += p.vx * dt / 16; p.y += p.vy * dt / 16;
      if (p.smoke) { ctx.globalAlpha = 0.35 * (1 - f); ctx.fillStyle = '#e9e4da'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + f * 1.5), 0, 7); ctx.fill(); }
      else { p.vy += s * 0.0028; p.rot += 0.2; ctx.globalAlpha = 1 - f * f; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawCar(ctx, c, x, y, ang, G, sc = 1) {
  const img = IMG['car_' + (c >= 0 ? COLORS[c] : 'mystery')];
  const w = G.carW * sc, h = G.carL * sc;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; rr(ctx, -w * 0.42 + w * 0.06, -h * 0.44 + h * 0.07, w * 0.84, h * 0.88, w * 0.3); ctx.fill();
  if (img) ctx.drawImage(img, -w / 2, -h / 2, w, h);
  else { rr(ctx, -w / 2, -h / 2, w, h, w * 0.3); ctx.fillStyle = c >= 0 ? colHex(c) : '#8a93a0'; ctx.fill(); }
  if (c < 0) {
    ctx.rotate(-(ang + Math.PI / 2) - (G.rot ? Math.PI / 2 : 0));
    ctx.beginPath(); ctx.arc(0, 0, w * 0.34, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = w * 0.06; ctx.strokeStyle = '#5b6470'; ctx.stroke();
    ctx.font = `900 ${w * 0.5}px 'Baloo Bhaijaan 2',sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#4a5260'; ctx.fillText('?', 0, w * 0.03);
  }
  ctx.restore();
}
function drawStar(ctx, x, y, r, now) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now / 500) * 0.15);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  ctx.closePath(); ctx.fillStyle = '#ffd24a'; ctx.shadowColor = '#ffb300'; ctx.shadowBlur = r; ctx.fill(); ctx.shadowBlur = 0;
  ctx.lineWidth = r * 0.14; ctx.strokeStyle = '#b26b00'; ctx.stroke(); ctx.restore();
}
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
export function laneAt(G, x) { const i = Math.floor((x - G.mat.x - G.pad) / G.laneW); return i >= 0 && i < G.n ? i : -1; }
