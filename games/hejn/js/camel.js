// رسم الهجين (ناقة عربية بسنام واحد) بألوان الإبل المعروفة
export const COATS = [
  { id: 'majhum', n: 'مجهم',  base: '#2b2422', light: '#5a4c46', dark: '#141010', line: 'rgba(0,0,0,.55)',   lip: '#3a2e2a' },
  { id: 'wadha',  n: 'وضحا',  base: '#efe8da', light: '#fffaf0', dark: '#cfc3ab', line: 'rgba(90,70,45,.45)', lip: '#d9cdb5' },
  { id: 'shagha', n: 'شقحا',  base: '#e3d2b2', light: '#f4e8cf', dark: '#bea57c', line: 'rgba(90,65,35,.45)', lip: '#cdb48a' },
  { id: 'afra',   n: 'عفرا',  base: '#d3c6b0', light: '#e8dfcf', dark: '#a89a82', line: 'rgba(80,65,45,.45)', lip: '#b9aa90' },
  { id: 'shaala', n: 'شعلا',  base: '#c98a4e', light: '#e2ad72', dark: '#9a6131', line: 'rgba(70,35,10,.45)', lip: '#a8723f' },
  { id: 'safra',  n: 'صفرا',  base: '#b99357', light: '#d4b47c', dark: '#8a6a37', line: 'rgba(70,45,15,.45)', lip: '#9c7c48' },
  { id: 'hamra',  n: 'حمرا',  base: '#8f4528', light: '#b2643e', dark: '#62291a', line: 'rgba(50,15,5,.5)',   lip: '#7a3a22' },
];
export const coatById = id => COATS.find(c => c.id === id) || COATS[4];

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// قطعة رجل مستدقة
function seg(g, x1, y1, x2, y2, w1, w2, fill, line) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  g.beginPath();
  g.moveTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
  g.lineTo(x2 + nx * w2 / 2, y2 + ny * w2 / 2);
  g.arc(x2, y2, w2 / 2, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
  g.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2);
  g.arc(x1, y1, w1 / 2, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
  g.closePath();
  g.fillStyle = fill; g.fill();
  g.strokeStyle = line; g.lineWidth = 1.6; g.stroke();
}

// رجل بقطعتين مع ركبة/عرقوب ووطأة عريضة
function leg(g, x, y, ph, front, c, far) {
  const L1 = front ? 50 : 48, L2 = front ? 50 : 50;
  const swing = Math.sin(ph) * 0.6;
  const lift = Math.max(0, Math.cos(ph));
  const a1 = front ? swing : swing * 0.85 + 0.18;
  const a2 = front ? a1 - lift * 1.2 : a1 - 0.5 - lift * 0.8;
  const kx = x + Math.sin(a1) * L1, ky = y + Math.cos(a1) * L1;
  const fx = kx + Math.sin(a2) * L2, fy = ky + Math.cos(a2) * L2;
  const col = far ? c.dark : c.base;
  if (!front) seg(g, x, y - 6, kx, ky, 30, 11, col, c.line);   // فخذ عريض
  else seg(g, x, y, kx, ky, 22, 11, col, c.line);
  seg(g, kx, ky, fx, fy, 10, 7, col, c.line);
  if (front) { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(kx, ky, 4.5, 6, a1, 0, 7); g.fill(); }
  g.fillStyle = far ? '#3a2a20' : '#4a3628';
  g.beginPath(); g.ellipse(fx + 4, fy + 1.5, 10.5, 4.5, Math.sin(a2) * 0.35, 0, 7); g.fill();
  return { fx, fy };
}

/**
 * g: سياق الرسم، x,y: نقطة الأرض، s: الحجم، gait: طور المشي
 * opts: { coat, color (لون اللاعب), num, tilt, whip, time }
 */
function camelVector(g, x, y, s, gait, opts = {}) {
  const c = coatById(opts.coat);
  const color = opts.color || '#c9a24b';
  const time = opts.time || 0;
  g.save(); g.translate(x, y); g.scale(s, s);
  if (opts.tilt) g.rotate(opts.tilt);
  const bob = Math.abs(Math.sin(gait)) * 6;
  const pitch = Math.sin(gait * 2) * 0.025;

  // ظل
  g.fillStyle = 'rgba(50,25,10,.3)'; g.beginPath(); g.ellipse(4, 3, 78, 11, 0, 0, 7); g.fill();

  // الأرجل البعيدة (مشية الهجن: الرجلين من نفس الجهة مع بعض)
  leg(g, 34, -92 - bob, gait + Math.PI, true, c, true);
  leg(g, -34, -94 - bob, gait + Math.PI, false, c, true);

  // الأرجل القريبة (قبل الجسم عشان يغطي أعلاها)
  const f1 = leg(g, 30, -90 - bob, gait, true, c, false);
  const f2 = leg(g, -38, -92 - bob, gait, false, c, false);

  g.save(); g.translate(0, -bob); g.rotate(pitch);

  // الذيل
  g.strokeStyle = c.dark; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-58, -104); g.quadraticCurveTo(-70, -88 + Math.sin(gait * 2) * 5, -64, -70); g.stroke();
  g.fillStyle = c.dark; g.beginPath(); g.ellipse(-64, -68, 3.5, 7, 0.2, 0, 7); g.fill();

  // الرقبة (تنزل لقدام ثم تطلع) — ترسم قبل الجسم عشان تندمج
  const nk = Math.sin(gait) * 3;
  const neckGrad = g.createLinearGradient(50, -150, 90, -90);
  neckGrad.addColorStop(0, c.light); neckGrad.addColorStop(1, c.base);
  g.fillStyle = neckGrad; g.strokeStyle = c.line; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(36, -122);
  g.bezierCurveTo(62, -122, 78, -118, 90, -132 + nk);
  g.bezierCurveTo(96, -142 + nk, 98, -150 + nk, 100, -158 + nk);
  g.lineTo(116, -154 + nk);
  g.bezierCurveTo(114, -136 + nk, 108, -116 + nk, 96, -104);
  g.bezierCurveTo(82, -96, 64, -90, 46, -92);
  g.closePath(); g.fill(); g.stroke();

  // الجسم والسنام
  const bodyGrad = g.createLinearGradient(0, -160, 0, -74);
  bodyGrad.addColorStop(0, c.light); bodyGrad.addColorStop(0.55, c.base); bodyGrad.addColorStop(1, c.dark);
  g.fillStyle = bodyGrad;
  g.beginPath();
  g.moveTo(-60, -100);
  g.bezierCurveTo(-62, -116, -50, -124, -34, -124);     // الكفل
  g.bezierCurveTo(-26, -150, -6, -164, 8, -160);         // ظهر السنام
  g.bezierCurveTo(22, -156, 30, -136, 36, -126);         // مقدمة السنام
  g.bezierCurveTo(48, -122, 58, -112, 56, -98);          // الصدر
  g.bezierCurveTo(54, -84, 40, -80, 26, -80);
  g.bezierCurveTo(6, -76, -20, -78, -38, -82);           // البطن
  g.bezierCurveTo(-52, -84, -60, -90, -60, -100);
  g.closePath(); g.fill(); g.stroke();
  // لمعة على السنام والظهر
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(-30, -126); g.bezierCurveTo(-20, -148, -2, -158, 12, -154); g.stroke();
  // عضلة الفخذ
  g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-48, -110); g.quadraticCurveTo(-30, -96, -34, -84); g.stroke();

  // الراس
  g.save(); g.translate(108, -160 + nk); g.rotate(0.22 + Math.sin(gait) * 0.05); g.scale(1.15, 1.15);
  const hg = g.createLinearGradient(0, -12, 0, 12);
  hg.addColorStop(0, c.light); hg.addColorStop(1, c.base);
  g.fillStyle = hg; g.strokeStyle = c.line; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-10, -9);
  g.bezierCurveTo(4, -14, 22, -10, 30, -4);
  g.bezierCurveTo(34, 0, 33, 6, 28, 8);
  g.bezierCurveTo(18, 11, 4, 12, -6, 9);
  g.bezierCurveTo(-14, 6, -15, -5, -10, -9);
  g.closePath(); g.fill(); g.stroke();
  // الشفة السفلى المتدلية
  g.fillStyle = c.lip; g.beginPath(); g.ellipse(24, 9, 7, 3.5, 0.2, 0, 7); g.fill();
  // الأذن
  g.fillStyle = c.dark; g.beginPath(); g.ellipse(-8, -11, 3, 6, -0.6, 0, 7); g.fill();
  // العين والمنخر
  g.fillStyle = '#120c08'; g.beginPath(); g.ellipse(5, -4, 3, 2.4, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(6, -5, 0.9, 0, 7); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(26, -3); g.lineTo(30, -1); g.stroke();
  // الرسن بلون اللاعب
  g.strokeStyle = color; g.lineWidth = 3;
  g.beginPath(); g.moveTo(14, -12); g.lineTo(12, 11); g.stroke();
  g.beginPath(); g.moveTo(12, 2); g.lineTo(30, 3); g.stroke();
  g.restore();

  // شداد السباق والرقم
  g.fillStyle = color;
  g.beginPath(); g.moveTo(-40, -124); g.quadraticCurveTo(-34, -132, -22, -132); g.lineTo(-18, -100); g.lineTo(-46, -100); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-46, -104, 28, 4);
  rr(g, 14, -116, 30, 24, 4); g.fillStyle = '#fff'; g.fill();
  g.strokeStyle = color; g.lineWidth = 3; rr(g, 14, -116, 30, 24, 4); g.stroke();
  if (opts.num) { g.fillStyle = '#1a1a1a'; g.font = '900 18px Alexandria, Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(opts.num, 29, -103); g.textBaseline = 'alphabetic'; }
  // حبل الحزام
  g.strokeStyle = 'rgba(40,25,15,.7)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(-30, -130); g.lineTo(-30, -82); g.stroke();

  // الهجّان الآلي (ورا السنام)
  g.save(); g.translate(-30, -132);
  g.fillStyle = '#2b2b2b'; rr(g, -10, -24, 22, 24, 4); g.fill();
  g.fillStyle = color; rr(g, -8, -22, 18, 9, 2); g.fill();
  g.fillStyle = '#9aa0a6'; g.fillRect(-6, -10, 14, 3);
  g.strokeStyle = '#2b2b2b'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(0, -24); g.lineTo(-6, -46); g.stroke();
  g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(-6, -47, 3, 0, 7); g.fill();
  const w = opts.whip ? Math.sin(time * 28) * 0.9 : 0.35;
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(10, -16); g.lineTo(10 + 34 * Math.cos(w), -16 - 30 * Math.sin(w)); g.stroke();
  g.restore();

  g.restore(); // bob/pitch

  g.restore();
  return [x + (f1.fx) * s, y + f1.fy * s, x + f2.fx * s, y + f2.fy * s];
}


// ---------------- الهجين المرسوم (صور حقيقية بإطارات ركض) ----------------
const N = 6;
const FW = 290, FH = 210, GROUND = 198, CX = 136;   // أبعاد الإطار ونقطة الأرض والمنتصف
const K = 0.78;                                       // حجم الصورة مقارنة بوحدات الرسم القديمة
const RUMP = [44, 39, 37, 46, 50, 50];                // ارتفاع الكفل بكل إطار (لمكان الهجّان)
const frames = [];
const tinted = new Map();
let loaded = 0;
const readyFns = [];
export const onCamelReady = fn => { if (loaded === N) fn(); else readyFns.push(fn); };
for (let i = 0; i < N; i++) {
  const im = new Image();
  im.onload = () => { if (++loaded === N) readyFns.splice(0).forEach(f => { try { f(); } catch (e) { /* */ } }); };
  im.src = new URL('../art/camel/f' + i + '.webp', import.meta.url).href;
  frames.push(im);
}

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// تلوين بخريطة تدرّج: الإضاءة الأصلية -> ألوان الوبر
function tint(coat) {
  if (tinted.has(coat.id)) return tinted.get(coat.id);
  const stops = [[0, [14, 9, 7]], [0.42, hex(coat.dark)], [0.72, hex(coat.base)], [1, hex(coat.light)]];
  const out = frames.map(im => {
    const c = document.createElement('canvas'); c.width = FW; c.height = FH;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    if (coat.id === 'wadha') return c;
    const d = x.getImageData(0, 0, FW, FH), p = d.data;
    for (let k = 0; k < p.length; k += 4) {
      if (!p[k + 3]) continue;
      let L = (0.3 * p[k] + 0.59 * p[k + 1] + 0.11 * p[k + 2]) / 235;
      L = Math.min(1, Math.max(0, L));
      let j = 1; while (j < stops.length - 1 && L > stops[j][0]) j++;
      const [t0, c0] = stops[j - 1], [t1, c1] = stops[j];
      const f = Math.min(1, Math.max(0, (L - t0) / (t1 - t0)));
      p[k] = c0[0] + (c1[0] - c0[0]) * f; p[k + 1] = c0[1] + (c1[1] - c0[1]) * f; p[k + 2] = c0[2] + (c1[2] - c0[2]) * f;
    }
    x.putImageData(d, 0, 0);
    return c;
  });
  tinted.set(coat.id, out);
  return out;
}

export function camel(g, x, y, s, gait, opts = {}) {
  if (loaded < N) return camelVector(g, x, y, s, gait, opts);
  const c = coatById(opts.coat);
  const color = opts.color || '#c9a24b';
  const time = opts.time || 0;
  const imgs = tint(c);
  const t = (((gait / (Math.PI * 2)) * N * 2.8) % N + N) % N;
  const i = Math.floor(t), f = t - i, j = (i + 1) % N;
  g.save(); g.translate(x, y); g.scale(s, s);
  if (opts.tilt) g.rotate(opts.tilt);
  // ظل
  g.fillStyle = 'rgba(50,25,10,.28)'; g.beginPath(); g.ellipse(4, 2, 86, 10, 0, 0, 7); g.fill();
  g.save(); g.scale(K, K); g.translate(-CX, -GROUND);
  g.drawImage(imgs[i], 0, 0);
  if (f > 0.8) { g.globalAlpha = (f - 0.8) / 0.2; g.drawImage(imgs[j], 0, 0); g.globalAlpha = 1; }
  // مكان الكفل (ورا السنام) يتحرك مع الإطار
  const rumpY = RUMP[i] + (RUMP[j] - RUMP[i]) * f;
  g.translate(80, rumpY + 4);
  // شداد السباق بلون اللاعب
  g.fillStyle = color;
  g.beginPath(); g.moveTo(-16, -2); g.quadraticCurveTo(0, -10, 18, -4); g.lineTo(22, 26); g.lineTo(-20, 26); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-20, 22, 42, 4);
  // الرقم
  rr(g, -12, 4, 26, 18, 3); g.fillStyle = '#fff'; g.fill();
  if (opts.num) { g.fillStyle = '#1a1a1a'; g.font = '900 15px Changa, Alexandria, Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(opts.num, 1, 13.5); g.textBaseline = 'alphabetic'; }
  // الهجّان الآلي
  g.save(); g.translate(0, -4);
  g.fillStyle = '#2b2b2b'; rr(g, -11, -26, 22, 26, 4); g.fill();
  g.fillStyle = color; rr(g, -9, -24, 18, 9, 2); g.fill();
  g.fillStyle = '#9aa0a6'; g.fillRect(-7, -11, 14, 3);
  g.strokeStyle = '#2b2b2b'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(0, -26); g.lineTo(-7, -48); g.stroke();
  g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(-7, -49, 3, 0, 7); g.fill();
  const w = opts.whip ? Math.sin(time * 28) * 0.9 : 0.35;
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(10, -18); g.lineTo(10 + 36 * Math.cos(w), -18 - 32 * Math.sin(w)); g.stroke();
  g.restore();
  g.restore();
  g.restore();
  return [x - 50 * s, y, x + 60 * s, y];
}
