// رسم الورق على canvas: الوجه (أرقام وأشكال ورسومات الشايب والبنت والولد) والظهر بأربع تصاميم
import { RED, rankLabel } from './rules.js';

export const CW = 360, CH = 504;
const SUIT = {
  H: 'M50 90C22 68 5 51 5 31 5 16 17 6 30 6c9 0 16 5 20 13 4-8 11-13 20-13 13 0 25 10 25 25 0 20-17 37-45 59z',
  D: 'M50 3Q68 28 91 50 68 72 50 97 32 72 9 50 32 28 50 3z',
  S: 'M50 4c12 19 44 35 44 57 0 15-12 24-24 24-9 0-15-5-18-10 1 10 5 17 14 21H34c9-4 13-11 14-21-3 5-9 10-18 10-12 0-24-9-24-24C6 39 38 23 50 4z',
  C: 'M50 6a19 19 0 0 1 15 31 19 19 0 1 1-9 33c1 10 5 18 13 23H31c8-5 12-13 13-23a19 19 0 1 1-9-33A19 19 0 0 1 50 6z',
};
const P2 = {}; const path = s => P2[s] || (P2[s] = new Path2D(SUIT[s]));
const INK = s => (RED[s] ? '#b3141d' : '#16161c');
const COURT = { K: 'king', Q: 'queen', J: 'jack' };
const imgs = {};
function art(name) {
  if (!imgs[name]) { const im = new Image(); im.src = new URL('../art/' + name + '.webp', import.meta.url).href; imgs[name] = new Promise(r => { im.onload = () => r(im); im.onerror = () => r(null); }); }
  return imgs[name];
}
export const preload = () => Promise.all(['king', 'queen', 'jack'].flatMap(n => [art(n + '_r'), art(n + '_k')]));

function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function pip(c, s, x, y, size, flip = false) {
  c.save(); c.translate(x, y); if (flip) c.rotate(Math.PI); c.scale(size / 100, size / 100); c.translate(-50, -50);
  c.fillStyle = INK(s); c.fill(path(s)); c.restore();
}
function paper(c, w, h) {
  rr(c, 0, 0, w, h, 26); c.save(); c.clip();
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#fffdf7'); g.addColorStop(1, '#f1ecdf'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(120,100,60,${Math.random() * 0.035})`; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  c.restore();
}

// مواقع الأشكال لكل رقم: [x,y] بنسبة من مساحة الوسط
const C3 = [0.2, 0.5, 0.8];
const LAY = {
  2: [[1, 0], [1, 1]], 3: [[1, 0], [1, 0.5], [1, 1]], 4: [[0, 0], [2, 0], [0, 1], [2, 1]],
  5: [[0, 0], [2, 0], [1, 0.5], [0, 1], [2, 1]], 6: [[0, 0], [2, 0], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  7: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  8: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [1, 0.75], [0, 1], [2, 1]],
  9: [[0, 0], [2, 0], [0, 1 / 3], [2, 1 / 3], [1, 0.5], [0, 2 / 3], [2, 2 / 3], [0, 1], [2, 1]],
  T: [[0, 0], [2, 0], [1, 1 / 6], [0, 1 / 3], [2, 1 / 3], [0, 2 / 3], [2, 2 / 3], [1, 5 / 6], [0, 1], [2, 1]],
};

export async function drawFace(card, canvas = document.createElement('canvas')) {
  const r = card[0], s = card[1], w = CW, h = CH;
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d');
  paper(c, w, h);
  c.strokeStyle = 'rgba(150,120,60,.35)'; c.lineWidth = 2; rr(c, 12, 12, w - 24, h - 24, 18); c.stroke();
  // الزوايا
  const idx = (flip) => {
    c.save(); if (flip) { c.translate(w, h); c.rotate(Math.PI); }
    c.fillStyle = INK(s); c.font = `700 ${r === 'T' ? 44 : 52}px "Times New Roman", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillText(rankLabel(r), 40, 66); pip(c, s, 40, 92, 32); c.restore();
  };
  idx(false); idx(true);
  if (LAY[r]) {
    const x0 = 112, x1 = w - 112, y0 = 100, y1 = h - 100;
    for (const [cx, cy] of LAY[r]) pip(c, s, x0 + (x1 - x0) * (cx / 2), y0 + (y1 - y0) * cy, r === 'T' || r === '9' ? 56 : 62, cy > 0.5);
  } else if (r === 'A') {
    c.save(); c.strokeStyle = RED[s] ? 'rgba(179,20,29,.35)' : 'rgba(22,22,28,.3)'; c.lineWidth = 2;
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 96, h / 2 + Math.sin(a) * 96); c.lineTo(w / 2 + Math.cos(a) * 122, h / 2 + Math.sin(a) * 122); c.stroke(); }
    c.beginPath(); c.arc(w / 2, h / 2, 88, 0, 7); c.stroke(); c.restore();
    pip(c, s, w / 2, h / 2, 132);
  } else {
    const im = await art(COURT[r] + (RED[s] ? '_r' : '_k'));
    const fx = 76, fy = 34, fw = w - 152, fh = h - 68;
    c.save(); rr(c, fx, fy, fw, fh, 10); c.clip();
    if (im) { const sc = Math.max(fw / im.width, fh / im.height); c.drawImage(im, fx + (fw - im.width * sc) / 2, fy, im.width * sc, im.height * sc); }
    c.restore();
    c.strokeStyle = INK(s); c.lineWidth = 3; rr(c, fx, fy, fw, fh, 10); c.stroke();
    c.lineWidth = 1; rr(c, fx + 6, fy + 6, fw - 12, fh - 12, 7); c.stroke();
    c.fillStyle = '#fffdf7'; c.beginPath(); c.arc(fx + fw - 2, fy + fh - 2, 30, 0, 7); c.fill(); c.strokeStyle = INK(s); c.lineWidth = 2; c.stroke();
    pip(c, s, fx + fw - 2, fy + fh - 2, 36);
  }
  return canvas;
}

// ---------------- ظهر الورق ----------------
export const BACK_AR = { crimson: 'أحمر كلاسيك', royal: 'كحلي ملكي', emerald: 'زمردي', onyx: 'أسود وذهبي' };
const BK = {
  crimson: { bg: ['#9d1420', '#5d0a12'], ink: 'rgba(255,240,230,.85)', line: 'rgba(255,230,220,.28)' },
  royal: { bg: ['#1d3a7a', '#0b1b40'], ink: '#e3c47a', line: 'rgba(227,196,122,.35)' },
  emerald: { bg: ['#0f6a48', '#063524'], ink: '#e9d08b', line: 'rgba(233,208,139,.32)' },
  onyx: { bg: ['#1b1b1f', '#050506'], ink: '#d9b25c', line: 'rgba(217,178,92,.4)' },
};
export function drawBack(kind, canvas = document.createElement('canvas')) {
  const k = BK[kind] || BK.crimson, w = CW, h = CH;
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d');
  rr(c, 0, 0, w, h, 26); c.fillStyle = '#fbf8f1'; c.fill();
  c.save(); rr(c, 16, 16, w - 32, h - 32, 16); c.clip();
  const g = c.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, h * 0.7); g.addColorStop(0, k.bg[0]); g.addColorStop(1, k.bg[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = k.line; c.lineWidth = 1.4;
  if (kind === 'crimson') {
    for (let i = -h; i < w + h; i += 18) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); }
  } else if (kind === 'royal') {
    for (let y = 30; y < h; y += 46) for (let x = (y / 46 % 2) * 23 + 10; x < w; x += 46) { c.beginPath(); for (let a = 0; a < 8; a++) { const q = a * Math.PI / 4; c.moveTo(x, y); c.lineTo(x + Math.cos(q) * 12, y + Math.sin(q) * 12); } c.stroke(); c.beginPath(); c.arc(x, y, 6, 0, 7); c.stroke(); }
  } else if (kind === 'emerald') {
    for (let r = 12; r < h; r += 12) { c.beginPath(); for (let a = 0; a <= 360; a += 3) { const q = a * Math.PI / 180, rr2 = r + 5 * Math.sin(q * 12); c.lineTo(w / 2 + Math.cos(q) * rr2, h / 2 + Math.sin(q) * rr2); } c.stroke(); }
  } else {
    for (let y = 0; y < h + 40; y += 34) for (let x = (Math.round(y / 34) % 2) * 34; x < w + 40; x += 68) for (let r = 10; r <= 34; r += 8) { c.beginPath(); c.arc(x, y, r, Math.PI, 2 * Math.PI); c.stroke(); }
  }
  c.restore();
  c.strokeStyle = k.ink; c.lineWidth = 3; rr(c, 26, 26, w - 52, h - 52, 12); c.stroke();
  c.lineWidth = 1.2; rr(c, 34, 34, w - 68, h - 68, 9); c.stroke();
  // الوسط: نجمة ثمانية
  c.save(); c.translate(w / 2, h / 2);
  c.fillStyle = k.bg[1]; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.fill();
  c.strokeStyle = k.ink; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.stroke();
  c.fillStyle = k.ink;
  for (const a of [0, Math.PI / 4]) { c.save(); c.rotate(a); c.fillRect(-36, -36, 72, 72); c.restore(); }
  c.fillStyle = k.bg[1]; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill();
  c.fillStyle = k.ink; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill();
  c.restore();
  return canvas;
}
