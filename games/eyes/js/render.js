// رسم التحديات على خشبة مسرح الخدع
// يستخدم الرسومات الحقيقية إذا موجودة (art/*.webp) وإلا يرسم بديل بالكود بنفس الأسلوب
import { mulberry } from './game.js?v=3';

const TAU = Math.PI * 2;
const GOLD = '#e7c26a', CREAM = '#fff3d0';
const art = {};
['disc', 'hat', 'rabbit', 'eye_open', 'eye_closed', 'crystal', 'coin'].forEach(n => {
  const im = new Image();
  im.onload = () => { art[n] = im; };
  im.src = new URL('../art/' + n + '.webp', import.meta.url).href;
});
const rngFor = (ch, salt = 0) => mulberry((ch.seed + salt * 7919) >>> 0);
const AR = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

function gridCells(n, S, pad = 30) {
  const cell = (S - pad * 2) / n, out = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push({ x: pad + cell * (c + 0.5), y: pad + cell * (r + 0.5), s: cell });
  return out;
}

function medalAt(g, mx, my, r, num) {
  const gr = g.createLinearGradient(0, my - r, 0, my + r); gr.addColorStop(0, '#f6dd8e'); gr.addColorStop(1, '#b8892f');
  g.fillStyle = gr; g.strokeStyle = '#5b2410'; g.lineWidth = Math.max(2, r * 0.14);
  g.beginPath(); g.arc(mx, my, r, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#3a1708'; g.font = `400 ${r * 1.15}px Rakkas, Alexandria, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(AR(num), mx, my + r * 0.08);
}
const medal = (g, x, y, s, num) => medalAt(g, x + s * 0.36, y - s * 0.36, Math.max(15, s * 0.11), num);

function star(g, x, y, r, c) {
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2; const rr = i % 2 ? r * 0.4 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
function highlight(g, x, y, R, t) {
  const p = 1 + 0.05 * Math.sin(t / 130);
  const gr = g.createRadialGradient(x, y, R * 0.6, x, y, R * 1.6);
  gr.addColorStop(0, 'rgba(255,230,150,0)'); gr.addColorStop(0.55, 'rgba(255,215,110,.45)'); gr.addColorStop(1, 'rgba(255,215,110,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, R * 1.6, 0, TAU); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 8; g.beginPath(); g.arc(x, y, R * 1.1 * p, 0, TAU); g.stroke();
  for (let i = 0; i < 6; i++) { const a = t / 600 + (i / 6) * TAU, rr = R * 1.28 * p; star(g, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 9, '#fff4c2'); }
}
function shadow(g, x, y, w) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y, w, w * 0.18, 0, 0, TAU); g.fill(); }

function disc(g, x, y, R, ang) {
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(4, 10, R, 0, TAU); g.fill();
  g.rotate(ang);
  if (art.disc) {
    g.drawImage(art.disc, -R, -R, R * 2, R * 2);
    g.strokeStyle = '#c99a3f'; g.lineWidth = R * 0.075; g.beginPath(); g.arc(0, 0, R * 0.965, 0, TAU); g.stroke();
    g.strokeStyle = '#f6dd8e'; g.lineWidth = R * 0.02; g.beginPath(); g.arc(0, 0, R * 0.94, 0, TAU); g.stroke();
  } else {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#b3141f' : CREAM; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, (i / 16) * TAU, ((i + 1) / 16) * TAU); g.closePath(); g.fill(); }
    g.strokeStyle = GOLD; g.lineWidth = R * 0.06; g.beginPath(); g.arc(0, 0, R * 0.97, 0, TAU); g.stroke();
  }
  g.restore();
}

function crystal(g, x, y, R, hue, L) {
  const by = y + R * 0.78;
  const gb = g.createLinearGradient(0, by, 0, by + R * 0.5); gb.addColorStop(0, '#f6dd8e'); gb.addColorStop(1, '#8a5a1c');
  g.fillStyle = gb;
  g.beginPath(); g.moveTo(x - R * 0.55, by + R * 0.45); g.lineTo(x + R * 0.55, by + R * 0.45); g.lineTo(x + R * 0.36, by); g.lineTo(x - R * 0.36, by); g.closePath(); g.fill();
  const gr = g.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
  gr.addColorStop(0, `hsl(${hue},70%,${Math.min(96, L + 30)}%)`);
  gr.addColorStop(0.45, `hsl(${hue},62%,${L}%)`);
  gr.addColorStop(1, `hsl(${hue},62%,${Math.max(8, L - 22)}%)`);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - R * 0.38, y - R * 0.42, R * 0.22, R * 0.12, -0.6, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R * 0.98, 0, TAU); g.stroke();
}

function eye(g, x, y, R, closed) {
  g.fillStyle = '#2a0d07'; g.strokeStyle = GOLD; g.lineWidth = R * 0.1;
  g.beginPath(); g.ellipse(x, y, R, R * 0.78, 0, 0, TAU); g.fill(); g.stroke();
  const w = R * 0.78, h = R * 0.4;
  if (art.eye_open && art.eye_closed) { const im = closed ? art.eye_closed : art.eye_open; g.drawImage(im, x - w, y - w * 0.6, w * 2, w * 1.2); return; }
  g.save();
  g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - h * 2, x + w, y); g.quadraticCurveTo(x, y + h * 2, x - w, y); g.closePath();
  if (closed) {
    g.fillStyle = '#d9a37a'; g.fill();
    g.strokeStyle = '#3a1708'; g.lineWidth = R * 0.07; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + h * 0.9, x + w, y); g.stroke();
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(x + i * w * 0.25, y + h * 0.42 - Math.abs(i) * 2); g.lineTo(x + i * w * 0.3, y + h * 0.75); g.stroke(); }
  } else {
    g.fillStyle = '#fbf3e4'; g.fill(); g.clip();
    const ig = g.createRadialGradient(x, y, R * 0.05, x, y, R * 0.34); ig.addColorStop(0, '#2b1306'); ig.addColorStop(0.35, '#7a3f12'); ig.addColorStop(1, '#3a1708');
    g.fillStyle = ig; g.beginPath(); g.arc(x, y, R * 0.33, 0, TAU); g.fill();
    g.fillStyle = '#0b0503'; g.beginPath(); g.arc(x, y, R * 0.13, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - R * 0.1, y - R * 0.1, R * 0.06, 0, TAU); g.fill();
    g.restore(); g.save();
    g.strokeStyle = '#3a1708'; g.lineWidth = R * 0.06;
    g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - h * 2, x + w, y); g.stroke();
  }
  g.restore();
}

function hat(g, x, y, w, lift) {
  g.save(); g.translate(x, y - lift);
  if (art.hat) { const h = w * art.hat.height / art.hat.width; g.drawImage(art.hat, -w / 2, -h, w, h); g.restore(); return; }
  const h = w * 0.95;
  const gr = g.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, '#0c0c0f'); gr.addColorStop(0.35, '#3a3a44'); gr.addColorStop(0.6, '#15151a'); gr.addColorStop(1, '#050507');
  g.fillStyle = '#0a0a0c'; g.beginPath(); g.ellipse(0, -w * 0.06, w * 0.62, w * 0.12, 0, 0, TAU); g.fill();
  g.fillStyle = gr; g.beginPath(); g.moveTo(-w * 0.36, -w * 0.08); g.lineTo(-w * 0.32, -h); g.lineTo(w * 0.32, -h); g.lineTo(w * 0.36, -w * 0.08); g.closePath(); g.fill();
  g.fillStyle = '#26262c'; g.beginPath(); g.ellipse(0, -h, w * 0.32, w * 0.07, 0, 0, TAU); g.fill();
  g.fillStyle = '#a3121c'; g.fillRect(-w * 0.355, -w * 0.32, w * 0.71, w * 0.14);
  g.restore();
}
function rabbit(g, x, y, s) {
  if (art.rabbit) { const h = s * art.rabbit.height / art.rabbit.width; g.drawImage(art.rabbit, x - s / 2, y - h, s, h); return; }
  g.fillStyle = '#fbf7f0';
  g.beginPath(); g.ellipse(x, y - s * 0.28, s * 0.34, s * 0.28, 0, 0, TAU); g.fill();
  g.beginPath(); g.arc(x + s * 0.18, y - s * 0.55, s * 0.2, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(x + s * 0.12, y - s * 0.86, s * 0.06, s * 0.2, -0.2, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(x + s * 0.26, y - s * 0.86, s * 0.06, s * 0.2, 0.25, 0, TAU); g.fill();
  g.fillStyle = '#f2a7b5'; g.beginPath(); g.arc(x + s * 0.34, y - s * 0.53, s * 0.03, 0, TAU); g.fill();
  g.fillStyle = '#222'; g.beginPath(); g.arc(x + s * 0.24, y - s * 0.6, s * 0.03, 0, TAU); g.fill();
}
function coin(g, x, y, R, rot) {
  g.save(); g.translate(x, y); g.rotate(rot);
  if (art.coin) { g.drawImage(art.coin, -R, -R, R * 2, R * 2); g.restore(); return; }
  const gr = g.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R); gr.addColorStop(0, '#fff1b0'); gr.addColorStop(0.5, '#e2b043'); gr.addColorStop(1, '#8a5a1c');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  g.strokeStyle = '#7a4c14'; g.lineWidth = R * 0.1; g.beginPath(); g.arc(0, 0, R * 0.8, 0, TAU); g.stroke();
  star(g, 0, 0, R * 0.5, '#8a5a1c');
  g.restore();
}

function cupState(ch, t) {
  const slots = [...Array(ch.k).keys()];
  const tStart = 1600;
  let moving = null;
  if (t > tStart) {
    const done = Math.min(ch.swaps.length, Math.floor((t - tStart) / ch.swapMs));
    for (let i = 0; i < done; i++) { const [a, b] = ch.swaps[i]; [slots[a], slots[b]] = [slots[b], slots[a]]; }
    if (done < ch.swaps.length) { const f = ((t - tStart) % ch.swapMs) / ch.swapMs; moving = { a: ch.swaps[done][0], b: ch.swaps[done][1], f }; }
  }
  return { slots, moving };
}

export function drawChallenge(g, S, ch, t, mode = 'live') {
  g.clearRect(0, 0, S, S);
  if (!ch) return;
  const reveal = mode === 'reveal';
  const r = rngFor(ch);
  if (ch.type === 'reverse' || ch.type === 'faster') {
    const cells = gridCells(ch.n, S);
    const dir = r() < 0.5 ? 1 : -1;
    const base = 1.15 * dir;
    const tt = (reveal ? t * 0.45 : t) / 1000;
    cells.forEach((c, i) => {
      const ph = r() * TAU;
      let w = base;
      if (i === ch.answer) w = ch.type === 'reverse' ? -base : base * ch.ratio;
      const R = c.s * 0.42;
      if (reveal && i === ch.answer) highlight(g, c.x, c.y, R, t);
      disc(g, c.x, c.y, R, ph + w * tt);
      medal(g, c.x, c.y, c.s, i + 1);
    });
  } else if (ch.type === 'shade') {
    const cells = gridCells(ch.n, S);
    cells.forEach((c, i) => {
      const L = 46 + (i === ch.answer ? ch.delta : 0);
      const R = c.s * 0.3;
      const bob = Math.sin(t / 500 + i * 0.7) * c.s * 0.02;
      if (reveal && i === ch.answer) highlight(g, c.x, c.y - c.s * 0.05, R * 1.15, t);
      shadow(g, c.x, c.y + c.s * 0.4, R * 0.7);
      crystal(g, c.x, c.y - c.s * 0.08 + bob, R, ch.hue, L);
      medal(g, c.x, c.y, c.s, i + 1);
    });
  } else if (ch.type === 'blink') {
    const cells = gridCells(ch.n, S);
    const on = reveal ? (t % 900) < 260 : (t >= ch.blinkAt && t < ch.blinkAt + ch.blinkMs);
    cells.forEach((c, i) => {
      const R = c.s * 0.4;
      if (reveal && i === ch.answer) highlight(g, c.x, c.y, R, t);
      eye(g, c.x, c.y, R, on && i === ch.answer);
      medal(g, c.x, c.y, c.s, i + 1);
    });
  } else if (ch.type === 'cups') {
    const gap = (S - 60) / ch.k;
    const w = Math.min(230, gap * 0.78);
    const X = i => 30 + gap * (i + 0.5);
    const Y = S * 0.7;
    const st = reveal ? cupState(ch, 1e9) : cupState(ch, t);
    const showBall = !reveal && t < 1600;
    for (let slot = 0; slot < ch.k; slot++) {
      let x = X(slot), lift = 0;
      const id = st.slots[slot];
      if (st.moving && (slot === st.moving.a || slot === st.moving.b)) {
        const other = slot === st.moving.a ? st.moving.b : st.moving.a;
        const f = 0.5 - 0.5 * Math.cos(st.moving.f * Math.PI);
        x = X(slot) + (X(other) - X(slot)) * f;
        lift = Math.sin(st.moving.f * Math.PI) * 70 * (slot === st.moving.a ? 1 : -0.3);
      }
      shadow(g, x, Y + 4, w * 0.5);
      if ((showBall && id === ch.ball) || (reveal && slot === ch.answer)) {
        const up = reveal ? Math.min(1, t / 500) : (t < 1100 ? Math.min(1, t / 300) : Math.max(0, 1 - (t - 1100) / 400));
        if (reveal) highlight(g, x, Y - w * 0.3, w * 0.45, t);
        rabbit(g, x, Y, w * 0.62);
        hat(g, x, Y, w, up * w * 1.05);
      } else hat(g, x, Y, w, Math.max(0, lift));
      medalAt(g, X(slot), Y + 58, 26, slot + 1);
    }
  } else if (ch.type === 'count') {
    const show0 = 900, show1 = 900 + ch.showMs;
    const visible = reveal || (t >= show0 && t < show1);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!reveal && t < show0) {
      g.fillStyle = CREAM; g.font = `400 ${S * 0.2}px Rakkas, sans-serif`;
      g.fillText('استعد…', S / 2, S / 2);
    } else if (visible) {
      const pts = [];
      let tries = 0, minD = 105;
      while (pts.length < ch.dots && tries < 4000) {
        tries++; if (tries % 800 === 0) minD *= 0.85;
        const x = 90 + r() * (S - 180), y = 90 + r() * (S - 180);
        if (pts.every(p => Math.hypot(p[0] - x, p[1] - y) > minD)) pts.push([x, y, r() * TAU]);
      }
      const fall = reveal ? 1 : Math.min(1, (t - show0) / 260);
      pts.forEach(([x, y, a]) => coin(g, x, y - (1 - fall) * 120, 38, a));
      if (reveal) {
        g.fillStyle = 'rgba(40,6,8,.72)'; g.fillRect(0, S / 2 - 130, S, 260);
        g.fillStyle = '#ffd76a'; g.font = `400 220px Rakkas, sans-serif`;
        g.fillText(AR(ch.dots), S / 2, S / 2 + 10);
      }
    } else {
      const k = Math.min(1, (t - show1) / 700);
      for (let i = 0; i < 14; i++) {
        const x = S / 2 + Math.cos(i * 2.3) * (120 + k * 160), y = S / 2 + Math.sin(i * 1.7) * (80 + k * 120);
        g.fillStyle = `rgba(230,220,210,${0.18 * (1 - k * 0.6)})`; g.beginPath(); g.arc(x, y, 70 + k * 40, 0, TAU); g.fill();
      }
      g.fillStyle = '#ffd76a'; g.font = `400 ${S * 0.36}px Rakkas, sans-serif`; g.fillText('؟', S / 2, S / 2);
    }
  }
}
