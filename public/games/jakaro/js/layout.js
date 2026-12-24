// هندسة اللوح: مسار على شكل صليب (مثل ألواح الجاكارو الأصلية)، البيوت صواني في الزوايا
// الإحداثيات بوحدات اللوح (من -1 إلى 1)، y لتحت = جهة اللاعب ٠
import { TRACK, SIDE, SAFE, HOME, baseOf, owner } from './rules.js';

export const ARM = 0.27, TIP = 0.88, R1 = 0.1, R2 = 0.1;
const SEG = [ARM - R1, Math.PI / 2 * R1, TIP - R1 - ARM - R2, Math.PI / 2 * R2, TIP - R1 - ARM - R2, Math.PI / 2 * R1, ARM - R1];
const Q = SEG.reduce((a, b) => a + b, 0);
export const STEP = Q / SIDE;
// تدوير جهة اللاعب s: ٠ تحت، ١ يمين، ٢ فوق، ٣ يسار (الدور عكس عقارب الساعة)
export const rot = (s, [x, y]) => [[x, y], [y, -x], [-x, -y], [-y, x]][((s % 4) + 4) % 4];

// ربع المسار: من طرف الذراع التحتي يمين، ينزل للزاوية الداخلية، ويطلع لطرف الذراع اليمين
function quarter(t) {
  const [s1, a1, s2, a2, s3, a3] = SEG;
  if ((t -= 0) < s1) return [t, TIP];
  if ((t -= s1) < a1) { const q = t / R1; return [ARM - R1 + R1 * Math.sin(q), TIP - R1 + R1 * Math.cos(q)]; }
  if ((t -= a1) < s2) return [ARM, TIP - R1 - t];
  if ((t -= s2) < a2) { const q = t / R2; return [ARM + R2 - R2 * Math.cos(q), ARM + R2 - R2 * Math.sin(q)]; }
  if ((t -= a2) < s3) return [ARM + R2 + t, ARM];
  if ((t -= s3) < a3) { const q = t / R1; return [TIP - R1 + R1 * Math.sin(q), ARM - R1 + R1 * Math.cos(q)]; }
  t -= a3; return [TIP, ARM - R1 - t];
}
export const trackXY = i => rot(Math.floor(i / SIDE), quarter((i % SIDE) * STEP));
export const safeXY = (s, k) => rot(s, [0, TIP - 0.098 * (k + 1)]);
export const trayXY = s => rot(s, [0.63, 0.63]);
export const homeXY = (s, k) => { const [cx, cy] = trayXY(0); return rot(s, [cx + (k % 2 ? 0.042 : -0.042), cy + (k > 1 ? 0.042 : -0.042)]); };
export const baseXY = s => trackXY(baseOf(s));

export function marbleXY(id, pos) {
  const s = owner(id);
  if (pos === HOME) return homeXY(s, id % 4);
  if (pos >= SAFE) return safeXY((pos - SAFE) >> 2, (pos - SAFE) % 4);
  return trackXY(pos);
}

// كل الحفر (للرسم)
export function allHoles() {
  const h = [];
  for (let i = 0; i < TRACK; i++) h.push({ xy: trackXY(i), kind: i % SIDE === 1 ? 'base' : (i % SIDE === 0 ? 'entry' : 'track'), seat: Math.floor(i / SIDE) });
  for (let s = 0; s < 4; s++) for (let k = 0; k < 4; k++) h.push({ xy: safeXY(s, k), kind: 'safe', seat: s });
  return h;
}
// حدّ الصليب (لرسم المجرى والمنصة المرفوعة): نقاط على المسار مزاحة للخارج/الداخل بمقدار off
export function crossPath(off = 0, n = 240) {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const t = (k / n) * Q * 4, s = Math.floor(t / Q), a = quarter(t - s * Q), b = quarter(Math.min(Q - 1e-6, t - s * Q + 0.002));
    let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    pts.push(rot(s, [a[0] + dy * off, a[1] - dx * off]));
  }
  return pts;
}
