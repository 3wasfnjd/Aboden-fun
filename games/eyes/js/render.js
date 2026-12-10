// رسم التحديات على لوحة مربعة — ستايل الفن البصري (أبيض وأسود + أحمر)
import { mulberry } from './game.js';

const INK = '#111', PAPER = '#f4f1ea', RED = '#e8322b';
const TAU = Math.PI * 2;

function rngFor(ch, salt = 0) { return mulberry((ch.seed + salt * 7919) >>> 0); }

function gridCells(n, S, pad = 40) {
  const cell = (S - pad * 2) / n, out = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push({ x: pad + cell * (c + 0.5), y: pad + cell * (r + 0.5), s: cell });
  return out;
}

// قرص حلزوني (أذرع تبين اتجاه الدوران بوضوح)
function spiralDisc(g, x, y, R, ang) {
  g.save(); g.translate(x, y);
  g.fillStyle = PAPER; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  g.rotate(ang);
  g.fillStyle = INK;
  const arms = 3;
  for (let a = 0; a < arms; a++) {
    g.save(); g.rotate((a / arms) * TAU);
    g.beginPath();
    const steps = 26;
    for (let i = 0; i <= steps; i++) { const t = i / steps; const r = t * R * 0.96; const th = t * 2.4; const w = 0.05 + t * 0.32; g.lineTo(r * Math.cos(th - w), r * Math.sin(th - w)); }
    for (let i = steps; i >= 0; i--) { const t = i / steps; const r = t * R * 0.96; const th = t * 2.4; const w = 0.05 + t * 0.32; g.lineTo(r * Math.cos(th + w), r * Math.sin(th + w)); }
    g.closePath(); g.fill();
    g.restore();
  }
  g.restore();
  g.lineWidth = Math.max(3, R * 0.07); g.strokeStyle = INK;
  g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
  g.fillStyle = PAPER; g.beginPath(); g.arc(x, y, R * 0.12, 0, TAU); g.fill();
  g.fillStyle = INK; g.beginPath(); g.arc(x, y, R * 0.06, 0, TAU); g.fill();
}

// هدف حلقات (للوميض)
function rings(g, x, y, R, inv) {
  for (let i = 5; i >= 1; i--) {
    g.fillStyle = (i % 2 === 1) !== !!inv ? INK : PAPER;
    g.beginPath(); g.arc(x, y, (R * i) / 5, 0, TAU); g.fill();
  }
}

function label(g, x, y, s, num) {
  g.fillStyle = 'rgba(17,17,17,.38)';
  g.font = `700 ${Math.max(16, s * 0.15)}px "Reem Kufi", Alexandria, sans-serif`;
  g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillText(String(num), x - s / 2 + s * 0.06, y - s / 2 + s * 0.03);
}

function highlight(g, x, y, R, t) {
  const p = 1 + 0.06 * Math.sin(t / 120);
  g.lineWidth = 10; g.strokeStyle = RED;
  g.beginPath(); g.arc(x, y, R * 1.12 * p, 0, TAU); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * 1.26 * p, 0, TAU); g.stroke();
}

// cupPositions: حساب مكان كل فنجال (رقم المكان) في لحظة t
function cupState(ch, t) {
  const slots = [...Array(ch.k).keys()]; // slots[i] = رقم الفنجال اللي في المكان i
  const tStart = 1600;
  let moving = null;
  if (t > tStart) {
    const done = Math.min(ch.swaps.length, Math.floor((t - tStart) / ch.swapMs));
    for (let i = 0; i < done; i++) { const [a, b] = ch.swaps[i]; [slots[a], slots[b]] = [slots[b], slots[a]]; }
    if (done < ch.swaps.length) { const f = ((t - tStart) % ch.swapMs) / ch.swapMs; moving = { a: ch.swaps[done][0], b: ch.swaps[done][1], f }; }
  }
  return { slots, moving };
}

function cup(g, x, y, w, lift) {
  const h = w * 0.95;
  g.save(); g.translate(x, y - lift);
  // فنجال قهوة مقلوب بخطوط
  g.fillStyle = INK;
  g.beginPath(); g.moveTo(-w * 0.5, 0); g.lineTo(w * 0.5, 0); g.lineTo(w * 0.36, -h); g.lineTo(-w * 0.36, -h); g.closePath(); g.fill();
  g.strokeStyle = PAPER; g.lineWidth = w * 0.035;
  for (let i = 1; i <= 4; i++) { const yy = -h * (i / 5); const ww = w * 0.5 - (w * 0.14) * (i / 5); g.beginPath(); g.moveTo(-ww, yy); g.lineTo(ww, yy); g.stroke(); }
  g.fillStyle = RED; g.fillRect(-w * 0.5, -w * 0.06, w, w * 0.06);
  g.restore();
}

export function drawChallenge(g, S, ch, t, mode = 'live') {
  g.clearRect(0, 0, S, S);
  g.fillStyle = PAPER; g.fillRect(0, 0, S, S);
  if (!ch) return;
  const reveal = mode === 'reveal';
  const r = rngFor(ch);
  if (ch.type === 'reverse' || ch.type === 'faster') {
    const cells = gridCells(ch.n, S);
    const dir = r() < 0.5 ? 1 : -1;
    const base = 1.25 * dir;
    const tt = (reveal ? t * 0.45 : t) / 1000;
    cells.forEach((c, i) => {
      const ph = r() * TAU;
      let w = base;
      if (i === ch.answer) w = ch.type === 'reverse' ? -base : base * ch.ratio;
      const R = c.s * 0.4;
      spiralDisc(g, c.x, c.y, R, ph + w * tt);
      label(g, c.x, c.y, c.s, i + 1);
      if (reveal && i === ch.answer) highlight(g, c.x, c.y, R, t);
    });
  } else if (ch.type === 'shade') {
    const cells = gridCells(ch.n, S);
    cells.forEach((c, i) => {
      const L = 50 + (i === ch.answer ? ch.delta : 0);
      const R = c.s * 0.38 * (1 + 0.02 * Math.sin(t / 400 + i));
      g.fillStyle = `hsl(${ch.hue},62%,${L}%)`;
      g.beginPath(); g.arc(c.x, c.y, R, 0, TAU); g.fill();
      label(g, c.x, c.y, c.s, i + 1);
      if (reveal && i === ch.answer) highlight(g, c.x, c.y, R, t);
    });
  } else if (ch.type === 'blink') {
    const cells = gridCells(ch.n, S);
    const tb = reveal ? (t % 900) : t;
    const on = reveal ? tb < 260 : (t >= ch.blinkAt && t < ch.blinkAt + ch.blinkMs);
    cells.forEach((c, i) => {
      const R = c.s * 0.38;
      rings(g, c.x, c.y, R, on && i === ch.answer);
      label(g, c.x, c.y, c.s, i + 1);
      if (reveal && i === ch.answer) highlight(g, c.x, c.y, R, t);
    });
  } else if (ch.type === 'cups') {
    const w = Math.min(190, (S - 80) / ch.k * 0.7);
    const gap = (S - 80) / ch.k;
    const X = i => 40 + gap * (i + 0.5);
    const Y = S * 0.62;
    const st = reveal ? cupState(ch, 1e9) : cupState(ch, t);
    const ballCupShown = !reveal && t < 1600;
    // الأرضية
    g.fillStyle = '#e4dfd3'; g.fillRect(20, Y, S - 40, 14);
    for (let slot = 0; slot < ch.k; slot++) {
      let x = X(slot), lift = 0;
      const id = st.slots[slot];
      if (st.moving && (slot === st.moving.a || slot === st.moving.b)) {
        const other = slot === st.moving.a ? st.moving.b : st.moving.a;
        const f = 0.5 - 0.5 * Math.cos(st.moving.f * Math.PI);
        x = X(slot) + (X(other) - X(slot)) * f;
        lift = Math.sin(st.moving.f * Math.PI) * 60 * (slot === st.moving.a ? 1 : -0.35);
      }
      const hasBall = id === ch.ball;
      if (ballCupShown && hasBall) {
        const up = t < 1100 ? Math.min(1, t / 300) : Math.max(0, 1 - (t - 1100) / 400);
        g.fillStyle = RED; g.beginPath(); g.arc(x, Y - w * 0.22, w * 0.2, 0, TAU); g.fill();
        cup(g, x, Y, w, up * w * 0.9);
      } else if (reveal && slot === ch.answer) {
        g.fillStyle = RED; g.beginPath(); g.arc(x, Y - w * 0.22, w * 0.2, 0, TAU); g.fill();
        cup(g, x, Y, w, w * 0.9 * Math.min(1, t / 500));
      } else cup(g, x, Y, w, Math.max(0, lift));
      g.fillStyle = 'rgba(17,17,17,.5)'; g.font = `700 44px "Reem Kufi", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(String(slot + 1), X(slot), Y + 30);
    }
  } else if (ch.type === 'count') {
    const show0 = 900, show1 = 900 + ch.showMs;
    const visible = reveal || (t >= show0 && t < show1);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!reveal && t < show0) {
      g.fillStyle = INK; g.font = `700 ${S * 0.3}px "Reem Kufi", sans-serif`;
      g.fillText('استعد', S / 2, S / 2);
    } else if (visible) {
      const pts = [];
      let tries = 0, minD = 95;
      while (pts.length < ch.dots && tries < 4000) {
        tries++; if (tries % 800 === 0) minD *= 0.85;
        const x = 90 + r() * (S - 180), y = 90 + r() * (S - 180);
        if (pts.every(p => Math.hypot(p[0] - x, p[1] - y) > minD)) pts.push([x, y]);
      }
      g.fillStyle = INK;
      pts.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 30, 0, TAU); g.fill(); });
      if (reveal) {
        g.fillStyle = 'rgba(244,241,234,.75)'; g.fillRect(0, S / 2 - 120, S, 240);
        g.fillStyle = RED; g.font = `700 200px "Reem Kufi", sans-serif`; g.fillText(String(ch.dots), S / 2, S / 2 + 10);
      }
    } else {
      // بعد الإخفاء: شبكة ضجيج بصري خفيفة
      g.strokeStyle = 'rgba(17,17,17,.12)'; g.lineWidth = 2;
      for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(S / 2, S / 2, i * 28, 0, TAU); g.stroke(); }
      g.fillStyle = INK; g.font = `700 ${S * 0.4}px "Reem Kufi", sans-serif`; g.fillText('؟', S / 2, S / 2);
    }
  }
}

// زخرفة الخلفية (فن بصري): حلقات متحدة المركز تدور ببطء جداً
export function drawBackdrop(g, W, H, t) {
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(-120, H + 120);
  for (let i = 40; i > 0; i--) { g.fillStyle = i % 2 ? INK : PAPER; g.beginPath(); g.arc(Math.sin(t / 4000) * 6, 0, i * 22, 0, TAU); g.fill(); }
  g.restore();
  g.save();
  g.translate(W + 80, H + 80); g.rotate(t / 30000);
  for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? INK : PAPER; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 520, (i / 60) * TAU, ((i + 1) / 60) * TAU); g.closePath(); g.fill(); }
  g.restore();
}
