import { onVehicle, VEHICLE } from './vehicle';
/** ورشة الشاص: لون الدهان والاستكرات والكتابة على الزجاج الخلفي. تتغير مباشرة بدون إعادة تحميل. */
export interface Paint { color: string; sticker: string; /** اللوحة: أرقام من ١ إلى ٤، وثلاثة حروف */ digits: string; letters: string; /** تظليل القزاز: رقم من TINTS */ tint: number }
/** التظليل: الجوانب والخلفي، ثم الأمامي. من ٠ (شفاف) إلى ١ (أسود) */
export const TINTS: { title: string; side: number; front: number }[] = [{ title: 'بدون', side: 0, front: 0 }, { title: 'خفيف', side: .55, front: 0 }, { title: 'غامق', side: .86, front: .25 }, { title: 'كامل', side: .975, front: .95 }];
export const glassTint = (): [number, number] => { const t = TINTS[VEHICLE.closed ? 0 : paint.tint] ?? TINTS[0]; return [t.side, t.front]; };
/** حروف اللوحات السعودية وما يقابلها، ومعها التاء عشان الكلمات */
export const PLATE_LETTERS: Record<string, string> = { 'ا': 'A', 'ب': 'B', 'ت': 'T', 'ح': 'J', 'د': 'D', 'ر': 'R', 'س': 'S', 'ص': 'X', 'ط': 'T', 'ع': 'E', 'ق': 'G', 'ك': 'K', 'ل': 'L', 'م': 'Z', 'ن': 'N', 'ه': 'H', 'و': 'U', 'ى': 'V' };
export const plateDigits = (t: string) => t.replace(/[٠-٩]/g, q => String('٠١٢٣٤٥٦٧٨٩'.indexOf(q))).replace(/\D/g, '').slice(0, 4);
export const COLORS: { id: string; title: string; hex: string }[] = [
  { id: 'white', title: 'أبيض', hex: '#e6e4de' }, { id: 'beige', title: 'بيج', hex: '#cfb886' }, { id: 'sand', title: 'رملي غامق', hex: '#a07a4c' }, { id: 'red', title: 'أحمر', hex: '#a3161a' }, { id: 'maroon', title: 'عنابي', hex: '#4d1219' }, { id: 'orange', title: 'برتقالي', hex: '#d2601a' },
  { id: 'olive', title: 'زيتي', hex: '#4b5237' }, { id: 'sky', title: 'سماوي', hex: '#6fa3bd' }, { id: 'blue', title: 'كحلي', hex: '#17294f' }, { id: 'silver', title: 'فضي', hex: '#a3a8ab' }, { id: 'grey', title: 'رصاصي', hex: '#4d5154' }, { id: 'black', title: 'أسود', hex: '#101214' }];
export const STICKERS: { id: string; title: string }[] = [{ id: 'none', title: 'بدون' }, { id: 'factory', title: 'خطوط الوكالة' }, { id: 'classic', title: 'خطوط قديمة' }, { id: 'sadu', title: 'سدو' }, { id: 'race', title: 'رقم سباق' }, { id: 'sunset', title: 'غروب' }, { id: 'flame', title: 'لهب' }];
/** لون كل سيارة أول ما تفتح، وكلمة لوحتها. الرقم واحد للكل */
const NUMBER = '511', /** يزيد لما تتغير اللوحات: المحفوظ القديم ياخذ الجديدة مرة وحدة */ PLATES = 2;
const FIRSTS: Record<string, Paint> = Object.fromEntries(([['shas', 'beige', 'factory', 'ادب'], ['lj70', 'maroon', 'none', 'روق'], ['hilux83', 'beige', 'none', 'عتب'], ['hilux09', 'white', 'none', 'برق'], ['lexus', 'white', 'none', 'وطن'], ['landcruiser', 'silver', 'none', 'سعد'], ['gmc', 'beige', 'none', 'كرم'], ['sierra', 'beige', 'none', 'سحب']] as const).map(([id, color, sticker, letters]) => [id, { color, sticker, digits: NUMBER, letters, tint: 0 }]));
/** لوحات سيارات الخط، والثالثة للدوريات */ export const STREET = ['طرب', 'صقر', 'امن', 'حلم', 'بدر', 'ورد', 'ملك', 'سهل'].map(w => [NUMBER, w] as const);
let KEY = '', FIRST: Paint = FIRSTS.shas;
export function loadPaint(): Paint { try { const q = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (q) { const old = q.plates !== PLATES; return { color: COLORS.some(c => c.id === q.color) ? q.color : FIRST.color, sticker: STICKERS.some(c => c.id === q.sticker) ? q.sticker : FIRST.sticker, digits: !old && plateDigits(String(q.digits ?? '')) || FIRST.digits, letters: !old && typeof q.letters === 'string' && q.letters.length === 3 && [...q.letters].every((l: string) => PLATE_LETTERS[l]) ? q.letters : FIRST.letters, tint: TINTS[q.tint] ? q.tint : 0 }; } } catch { /* نافذة خاصة */ } return { ...FIRST }; }
/** أونلاين شرطة: أبيض وأسود وكلمة الدوريات، ولون سيارتك محفوظ مثل ما هو */ export const uniform = (p: Paint): Paint => ({ ...p, color: 'white', sticker: 'police', tint: 0 }); let duty = false;
export function setDuty(on: boolean) { if (duty === on) return; duty = on; paint = on ? uniform(loadPaint()) : loadPaint(); version++; }
/** يرسم بلون سيارة ثانية ثم يرجع */ export function withPaint(p: Paint, f: () => void) { const own = paint; paint = p; try { f(); } finally { paint = own; } }
export let paint: Paint = FIRST; let version = 1; onVehicle(() => { KEY = 'aboden.rally.paint' + (VEHICLE.id === 'shas' ? '' : '.' + VEHICLE.id); FIRST = FIRSTS[VEHICLE.id] ?? FIRSTS.shas; paint = duty ? uniform(loadPaint()) : loadPaint(); version++; }); export const paintVersion = () => version;
export function setPaint(p: Partial<Paint>) { paint = { ...paint, ...p }; version++; try { localStorage.setItem(KEY, JSON.stringify({ ...paint, plates: PLATES })); } catch { /* نافذة خاصة */ } }
/** اللون الخطي للدهان المختار */
export function paintColor(): [number, number, number] { const h = (COLORS.find(c => c.id === paint.color) ?? COLORS[0]).hex, f = (k: number) => { const x = parseInt(h.slice(k, k + 2), 16) / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return [f(1), f(3), f(5)]; }

/** الطبقات: يمين، يسار، الكبوت، الباب الخلفي، الزجاج الخلفي (و٣ فارغة). المقاسات بالمتر في car.wgsl (decal_at). */
export const DECAL = { w: 2048, h: 512, layers: 8, mips: 8 };
const LONG = 5.1, HIGH = .92, X = (y: number) => (y + 2.7) / LONG * DECAL.w, Y = (z: number) => (1.42 - z) / HIGH * DECAL.h;     // جنب السيارة: من المؤخرة (يسار) إلى المقدمة
type C2 = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const dark = () => { const [r, g, b] = paintColor(); return r * .21 + g * .72 + b * .07 < .16; };

/** شريط يمشي مع خط الكتف بسماكة متغيرة، من المؤخرة إلى المقدمة */
function band(c: C2, color: string, z: number, t: number, from: number, to: number, rise = 0) { c.fillStyle = color; c.beginPath(); c.moveTo(X(from), Y(z)); c.lineTo(X(to), Y(z + rise)); c.lineTo(X(to) - 26, Y(z + rise - t)); c.lineTo(X(from) + 26, Y(z - t)); c.closePath(); c.fill(); }
function classic(c: C2) {   // ثلاثة أشرطة متدرجة تنكسر عند الباب، مثل شاصات التسعينات
  const S = dark() ? ['#e8d9b5', '#d98a2b', '#b8321f'] : ['#7c1d16', '#c4501d', '#e0a03a'];
  S.forEach((q, k) => { const z = 1.145 - k * .062, t = .046; c.fillStyle = q; c.beginPath(); const p: [number, number][] = [[-2.62, z], [.02 + k * .05, z], [.34 + k * .05, z - .17], [2.12 - k * .1, z - .17], [2.05 - k * .1, z - .17 - t], [.31 + k * .05, z - .17 - t], [-.01 + k * .05, z - t], [-2.62, z - t]]; p.forEach(([y, h], i) => i ? c.lineTo(X(y), Y(h)) : c.moveTo(X(y), Y(h))); c.closePath(); c.fill(); });
}
/** خطوط الشاص البيج: زيتي وبني وعنابي مع نقش قشور يذوب في لون السيارة. الإحداثيات بالمليمتر: س من محور العجل الأمامي للخلف، ص الارتفاع. */
const FRONT = 1.60;
function factory(c: C2) {
  const k = 5.45 / 1000, A = (x: number, y: number): [number, number] => [X(FRONT - (130 + x / 4 - 200) * k), Y((590 - 370 - y / 4) * k)], B = (x: number, y: number): [number, number] => [X(FRONT - (595 + x / 4.947 - 200) * k), Y((584 - 370 - (y - 400) / 4.947) * k)];
  const OL = '#66502a', LT = '#8d7543', DK = '#331e14', MA = '#6d1329', MD = '#3f0d18', PALE = '#ead9ae'; type M = typeof A;
  const path = (m: M, p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(...m(p[i], p[i + 1])); c.closePath(); };
  const grad = (m: M, x0: number, y0: number, x1: number, y1: number, ...q: string[]) => { const g = c.createLinearGradient(...m(x0, y0), ...m(x1, y1)); q.forEach((f, i) => g.addColorStop(i / (q.length - 1), f)); return g; };
  const fill = (m: M, f: string | CanvasGradient, p: number[]) => { path(m, p); c.fillStyle = f; c.fill(); }, line = (m: M, f: string, w: number, p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(...m(p[i], p[i + 1])); c.strokeStyle = f; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };
  /** قشور مفتوحة على لون السيارة داخل شكل، تكبر كل ما اتجهنا للطرف */
  const scales = (m: M, clip: number[], x0: number, x1: number, y0: number, y1: number, tilt: number, u: number, grow: number) => { c.save(); path(m, clip); c.clip(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; let row = 0, r = 9; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
    for (let y = y0; y < y1; y += u * .52, row++) for (let x = x0 + (row % 2) * u * .5; x < x1; x += u) { const f = (x - x0) / (x1 - x0), s = u * (grow > 0 ? .16 + .30 * f : .44 - .22 * f) * (.75 + .4 * rnd()), yy = y + (x - x0) * tilt, a = m(x - s, yy + s * .30), b = m(x + s * .2, yy - s * .34), d = m(x + s, yy - s * .22), e = m(x - s * .1, yy + s * .36); c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...m(x - s * .5, yy - s * .3), ...b); c.lineTo(...d); c.quadraticCurveTo(...m(x + s * .5, yy + s * .3), ...e); c.closePath(); c.fill(); } c.restore(); };
  // خيط رفيع فوق الرفرف الأمامي
  c.beginPath(); c.moveTo(...A(10, 135)); c.quadraticCurveTo(...A(60, 106), ...A(200, 104)); c.lineTo(...A(720, 98)); c.strokeStyle = OL; c.lineWidth = 5; c.stroke();
  // الجسم الزيتي على الباب مع الريش الأمامي
  fill(A, grad(A, 735, 0, 835, 0, OL, LT), [735, 108, 835, 146, 735, 140]);
  for (const [y, h, x] of [[163, 13, 652], [180, 12, 664], [197, 12, 676]]) fill(A, grad(A, x, 0, 900, 0, LT, OL, DK), [x, y, 760, y - h, 905, y - h * .6, 960, y + 22, 780, y + h * .7]);
  fill(A, grad(A, 0, 122, 0, 285, LT, OL, '#5a4526', OL, LT), [870, 152, 1000, 140, 1620, 122, 1662, 132, 1690, 152, 1560, 160, 1360, 218, 1165, 270, 1060, 287, 1236, 194, 1200, 176, 940, 208, 870, 176]);
  fill(A, grad(A, 890, 0, 1560, 0, DK, DK, '#6a5430'), [890, 188, 1180, 164, 1575, 150, 1300, 176, 1180, 180, 925, 208]);
  // القاعدة العنابية ونقش القشور
  c.beginPath(); c.moveTo(...A(695, 234)); c.quadraticCurveTo(...A(720, 280), ...A(800, 280)); c.lineTo(...A(1030, 271)); c.lineTo(...A(1100, 236)); c.lineTo(...A(870, 232)); c.closePath(); c.fillStyle = grad(A, 0, 230, 0, 282, '#8a1b36', MA); c.fill();
  const net = [770, 222, 940, 216, 1100, 184, 1240, 176, 1228, 196, 1050, 276, 1020, 262, 900, 256, 830, 238]; fill(A, grad(A, 780, 0, 1240, 0, MA, MA, DK, OL), net); scales(A, net, 770, 1250, 226, 330, -.115, 46, 1);
  // النصل العنابي الصاعد للخلف
  fill(A, grad(A, 1165, 0, 1690, 0, DK, MD, MA, DK), [1165, 272, 1350, 220, 1372, 226, 1470, 206, 1690, 152, 1690, 222, 1400, 247]); fill(A, OL, [1365, 218, 1555, 160, 1640, 156, 1470, 208]);
  fill(A, MA, [1290, 250, 1690, 200, 1690, 222, 1380, 250]);
  // امتداده على عمود المقصورة
  fill(A, DK, [1690, 146, 1842, 132, 1842, 148, 1690, 160]); fill(A, OL, [1690, 163, 1842, 151, 1842, 158, 1690, 172]); fill(A, DK, [1690, 176, 1790, 164, 1842, 166, 1842, 182, 1690, 192]); fill(A, MA, [1690, 198, 1842, 184, 1842, 210, 1690, 222]);
  for (const p of [[930, 212, 1000, 208, 1236, 178], [1060, 287, 1236, 196], [1165, 270, 1352, 219], [1362, 216, 1562, 157], [1466, 209, 1690, 152], [780, 160, 965, 222], [690, 226, 880, 226], [1290, 252, 1690, 196, 1842, 182]]) line(A, PALE, 4.5, p);
  // الحوض: قطعة قدام الرفرف الخلفي وقطعة وراه
  const bed = [75, 550, 675, 508, 640, 545, 620, 582, 540, 606, 380, 606, 250, 598, 130, 612, 75, 636]; fill(B, grad(B, 0, 530, 0, 625, DK, OL, '#6a4f2c', DK), bed); fill(B, MD, [75, 550, 420, 526, 300, 545, 75, 562]); scales(B, bed, 90, 690, 590, 680, -.09, 62, 1); line(B, LT, 4, [75, 572, 330, 550, 520, 528]);
  const tail = [1235, 490, 1600, 484, 1700, 478, 1560, 520, 1285, 548]; fill(B, grad(B, 1235, 0, 1700, 0, LT, OL, '#5a4526'), tail); scales(B, tail, 1240, 1600, 494, 560, -.02, 56, -1);
  fill(B, DK, [1495, 556, 1600, 508, 1700, 482, 1640, 508, 1530, 552]); fill(B, grad(B, 1550, 0, 1825, 0, DK, MD, MA, '#8a1b36'), [1550, 556, 1690, 498, 1828, 464, 1808, 496, 1650, 550]); fill(B, OL, [1640, 552, 1700, 540, 1742, 553]); for (const p of [[1530, 554, 1640, 508, 1740, 478], [1640, 538, 1760, 498, 1822, 474]]) line(B, PALE, 4, p);
}
function sadu(c: C2, x0: number, x1: number, top: number, high: number) {   // نسيج السدو: أحمر وأسود وأبيض
  const R = '#8f1518', K = '#141212', W = '#efe6d2', O = '#c8661d', h = high; c.fillStyle = K; c.fillRect(x0, top, x1 - x0, h); c.fillStyle = R; c.fillRect(x0, top + h * .10, x1 - x0, h * .80); c.fillStyle = W; for (const k of [.13, .84]) c.fillRect(x0, top + h * k, x1 - x0, h * .03);
  const u = h * .62, m = top + h * .5; for (let x = x0; x < x1; x += u * 1.5) { const q = (s: number, f: string) => { c.fillStyle = f; c.beginPath(); c.moveTo(x + u * .75 - u * .5 * s, m); c.lineTo(x + u * .75, m - u * .5 * s); c.lineTo(x + u * .75 + u * .5 * s, m); c.lineTo(x + u * .75, m + u * .5 * s); c.fill(); }; q(1, W); q(.80, K); q(.58, O); q(.34, W); q(.16, R); c.fillStyle = W; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const w = u * (.20 - k * .06), y = m + s * (u * .5 - k * u * .1); c.fillRect(x - w / 2, y - u * .035, w, u * .07); } }
  c.fillStyle = W; for (let x = x0; x < x1; x += h * .09) { c.fillRect(x, top + h * .035, h * .045, h * .03); c.fillRect(x, top + h * .935, h * .045, h * .03); }
}
function roundel(c: C2, x: number, y: number, rx: number, ry: number, n: string, font: string) { c.save(); c.translate(x, y); c.scale(rx / 100, ry / 100); c.fillStyle = '#141414'; c.beginPath(); c.arc(0, 0, 104, 0, 7); c.fill(); c.fillStyle = '#f2efe6'; c.beginPath(); c.arc(0, 0, 96, 0, 7); c.fill(); c.fillStyle = '#141414'; c.font = `800 132px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 0, 10); c.restore(); }
function race(c: C2, font: string, back: boolean) {
  const A = dark() ? '#f2efe6' : '#1b2f63', B = '#c8201f'; band(c, A, .78, .10, -2.55, 2.0); band(c, B, .66, .035, -2.45, 1.92); const kx = DECAL.w / LONG, ky = DECAL.h / HIGH; void back; roundel(c, X(.13), Y(.95), .19 * kx, .19 * ky, '', font);
}
function sunset(c: C2) {    // شمس تغيب خلف الطعوس
  const S = ['#5b1f2b', '#a3352a', '#d9642a', '#eda045', '#f5d489'], cx = X(-.95), cy = Y(.78), kx = DECAL.w / LONG / (DECAL.h / HIGH); c.save(); c.beginPath(); c.rect(X(-2.62), 0, X(1.95) - X(-2.62), Y(.70)); c.clip();
  S.forEach((q, k) => { const r = (.60 - k * .105) / HIGH * DECAL.h; c.fillStyle = q; c.beginPath(); c.ellipse(cx, cy, r * kx, r, 0, 0, 7); c.fill(); }); 
  const dune = (q: string, p: number[]) => { c.fillStyle = q; c.beginPath(); c.moveTo(X(-2.62), Y(.6)); c.lineTo(X(-2.62), Y(p[0])); for (let k = 1; k + 3 < p.length + 1; k += 4) c.quadraticCurveTo(X(p[k]), Y(p[k + 1]), X(p[k + 2]), Y(p[k + 3])); c.lineTo(X(1.95), Y(.6)); c.fill(); };
  dune('#7a3322', [.80, -2.0, .84, -1.45, .98, -1.1, .86, -.5, .82, .3, .78, 1.95, .74]); dune('#3d1a17', [.76, -1.7, .74, -.6, .80, .05, .90, .45, .92, .9, .74, 1.95, .72]); c.restore();
}
function flame(c: C2) {     // لهب يبدأ من مقدمة السيارة ويرجع للخلف
  const L: [string, number, number][] = [['#7d1410', 1, 0], ['#d3421a', .82, .02], ['#f29a2e', .60, .045], ['#ffe08a', .34, .07]];
  for (const [q, s, inn] of L) { c.fillStyle = q; c.beginPath(); c.moveTo(X(2.02 - inn), Y(1.17 - inn)); const tips: [number, number][] = [[-.55, 1.16], [.05, 1.04], [-1.15, .97], [-.2, .89], [-.75, .80], [.35, .74]]; let z = 1.17 - inn, root = 1.35;
    for (const [y, h] of tips) { const end = root - (root - y) * s, nz = z - (.43 - inn * 1.6) / tips.length; c.bezierCurveTo(X(root), Y(z + .015), X((root + end) / 2), Y(h + .05), X(end), Y(h)); c.bezierCurveTo(X((root + end) / 2 + .1), Y(h - .015), X(root - .25), Y(nz + .02), X(root - .02), Y(nz)); z = nz; } c.lineTo(X(2.02 - inn), Y(z)); c.closePath(); c.fill(); }
}
function ink() { return dark() ? '#f4f0e6' : '#17181a'; }

/** الشرطة: أسود قدام وورا والباب أبيض، نفس الدوريات في اللعبة */
function patrol(c: C2) { c.fillStyle = '#17181d'; for (const [a, b, lean] of [[-2.72, -.98, .1], [.92, 2.42, -.1]]) { c.beginPath(); c.moveTo(X(a), 0); c.lineTo(X(b + (a < 0 ? lean : 0)), 0); c.lineTo(X(b), DECAL.h); c.lineTo(X(a + (a > 0 ? lean : 0)), DECAL.h); c.closePath(); c.fill(); } }
function patrolWords(c: C2, x: number, font: string) { const m = DECAL.w / LONG, k = DECAL.h / HIGH / m; c.save(); c.translate(x, 0); c.fillStyle = '#17181d'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${.27 * m}px Arial, sans-serif`; c.save(); c.translate(0, Y(1.02)); c.scale(1, k); c.fillText('POLICE', 0, 0, 1.35 * m); c.restore(); c.fillRect(-.70 * m, Y(.86), 1.40 * m, Y(.68) - Y(.86)); c.fillStyle = '#f4f2ec'; c.direction = 'rtl'; c.font = `800 ${.15 * m}px ${font}`; c.translate(0, Y(.77)); c.scale(1, k); c.fillText('الدوريات الأمنية', 0, .01 * m, 1.3 * m); c.restore(); }

/** يرسم كل الطبقات. اليسار صورة معكوسة من اليمين إلا الكتابة والأرقام. */
export function drawDecals(font = "'Changa', sans-serif"): (HTMLCanvasElement | null)[] {
  const make = () => { const e = document.createElement('canvas'); e.width = DECAL.w; e.height = DECAL.h; return e; }, id = paint.sticker, out: (HTMLCanvasElement | null)[] = Array(DECAL.layers).fill(null); 
  if (id !== 'none') {
    const right = make(), c = right.getContext('2d')!; if (id === 'factory') factory(c); else if (id === 'classic') classic(c); else if (id === 'sadu') sadu(c, X(-2.6), X(2.02), Y(1.10), Y(.90) - Y(1.10)); else if (id === 'race') race(c, font, false); else if (id === 'sunset') sunset(c); else if (id === 'police') patrol(c); else flame(c);
    const left = make(), l = left.getContext('2d')!; l.save(); l.translate(DECAL.w, 0); l.scale(-1, 1); l.drawImage(right, 0, 0); l.restore(); if (id === 'police') { patrolWords(c, X(-.05), font); patrolWords(l, DECAL.w - X(-.05), font); }
    if (id === 'race') { const kx = DECAL.w / LONG, ky = DECAL.h / HIGH, d = (q: C2, x: number) => roundel(q, x, Y(.95), .19 * kx, .19 * ky, '79', font); d(c, X(.13)); d(l, DECAL.w - X(.13)); }
    out[0] = right; out[1] = left; const hood = make(), h = hood.getContext('2d')!, W = DECAL.w, H = DECAL.h, bar = (q: string, x: number, w: number) => { h.fillStyle = q; h.fillRect((x - w / 2) * W, 0, w * W, H); };
    if (id === 'police') { h.fillStyle = '#17181d'; h.fillRect(0, 0, W, H); h.fillStyle = '#f4f2ec'; h.textAlign = 'center'; h.textBaseline = 'middle'; h.font = `900 ${H * .30}px Arial, sans-serif`; h.save(); h.translate(W / 2, H * .5); h.scale(W / 1.5 / (H / 1.35), 1); h.fillText('POLICE', 0, 0); h.restore(); const t = make(), q = t.getContext('2d')!; q.fillStyle = '#17181d'; q.fillRect(0, 0, W, H); out[3] = t; }
    if (id === 'race') { roundel(h, W / 2, H * .5, .19 / 1.5 * W, .19 / 1.35 * H, '79', font); } else if (id === 'classic') { const S = dark() ? ['#e8d9b5', '#d98a2b', '#b8321f'] : ['#7c1d16', '#c4501d', '#e0a03a']; for (const s of [-1, 1]) S.forEach((q, k) => bar(q, .5 + s * (.36 - k * .045), .032)); } else if (id === 'sadu') { h.save(); h.translate(W * .5, 0); h.scale(W / 1.5, H / 1.35); h.rotate(Math.PI / 2); h.scale(1 / 400, 1 / 400); sadu(h, 0, 1.35 * 400, -.1 * 400, .2 * 400); h.restore(); }
    if (id !== 'sunset' && id !== 'flame' && id !== 'factory') out[2] = hood;
    if (id === 'sadu') { const t = make(), q = t.getContext('2d')!; q.save(); q.scale(DECAL.w / 1.6 / 556, DECAL.h / .55 / 556); sadu(q, 0, 1.6 * 556, .33 * 556, .13 * 556); q.restore(); out[3] = t; }
  }
  void ink; return out;
}
