/** قانون القيادة: كساب مع تفحيط هجولة. نفسه لسيارتك وللدوريات. vF للأمام، vS لليمين، n = ميلان الأرض. يرجع تسارع x (يمين) و y (قدام) وسرعة اللف المطلوبة w (يمين +) */
import { atan2, exp } from './num.ts';
export interface Wheel { turn: number; gas: number; stop: number; hand: number; back: boolean; /** لفة كاملة بالهاند بريك: الجهة (يمين +)، ٠ = لا */ round?: number; /** باقي اللفة بالراديان */ left?: number }
export interface Pace { /** أقصى سرعة م/ث */ top: number; /** قوة الانطلاق */ kick: number; /** ما بقي من المكينة ٠ … ١ */ fit: number; /** سحب الدركسون بعد حادث */ pull: number; /** رمل ٠ … ١ */ soft: number; /** أسفلت مبلول ٠ … ١ */ wet?: number }
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function law(W: Wheel, P: Pace, vF: number, vS: number, nx: number, ny: number, A: { x: number; y: number; w: number }) {
  const v = Math.hypot(vF, vS), av = Math.abs(vF), hand = W.hand > .5 && !W.back; let ay = 0;
  // لفة كاملة: السيارة تزلق على مسارها وتدور حول نفسها، وتطلع منها وجهها مع اتجاه الحركة
  if (W.round) { const k = Math.min(3.2 + 2.6 * W.stop, v * .26) / Math.max(v, .5); A.x = -vS * k; A.y = -vF * k; A.w = W.round * clamp((W.left ?? 0) * 4.5, .9, 5); return A; }
  if (W.gas > .02) { const k = W.gas * P.fit; ay += W.back ? (vF > -11 ? -7 * k : 0) : k * P.kick * (11.4 * exp(-Math.max(vF, 0) / 14) + 3.6 * (1 - (vF / (P.top * (.55 + .45 * P.fit))) ** 2)) * (hand && v < 9 ? .10 + .45 * Math.abs(W.turn) : 1); } else ay -= Math.sign(vF) * (.18 * av / (1 + av / 40) + 1.4) * Math.min(1, av * 2);
  if (W.stop > .02) ay -= Math.sign(vF) * 21 * (1 - .25 * (P.wet ?? 0)) * W.stop * Math.min(1, av * .8); ay -= P.soft * vF * .05;
  const grip = hand ? 1.1 : Math.abs(vS) > 3.5 ? 2.6 : 5.5 * (1 - .42 * (P.wet ?? 0)); let ax = -vS * grip;
  // الاحتكاك يلف مسار السيارة أكثر مما يوقفها: التفحيطة تطول وما تموت
  if (v > 4 && W.stop < .1) { const along = (ax * vS + ay * vF) / v, least = hand ? -2.6 : W.gas > .1 ? -5 : -9; if (along < least) { ax += (least - along) * vS / v; ay += (least - along) * vF / v; } }
  // واقفة: تثبت حتى على الميلان
  if (v < 1.2 && W.gas < .05 && Math.abs(nx) + Math.abs(ny) < 5) { const q = 1 - v / 1.2; ax -= nx * q + vS * 6 * q; ay -= ny * q + vF * 6 * q; }
  const s = Math.min(av, 28); let w = (W.turn + P.pull * 4 * Math.min(1, av / 15)) * (hand ? 1 : Math.min(1, av / 5)) * (2.1 - Math.min(1.1, s * .03)) * Math.min(1, 28 / Math.max(v, 1)) * (vF < -.6 && !hand && W.gas < .05 || W.back ? -1 : 1); if (hand) w *= 1.55;
  // زاوية كبيرة وثابتة على السرعة؛ وعلى البطيء تلف كاملة
  if (v > 5) { const out = -atan2(vS, vF) * Math.sign(w || 1), t = Math.abs(W.turn), k = sst(hand ? .28 + .44 * t : .32, hand ? .66 + .54 * t : .74, out) * sst(6, 10, v); w *= 1 - k; const b = atan2(vS, vF); if (vF > 0) w += b * 1.1 * (1 - t) * (hand ? .5 : 1) * sst(5, 9, v); }
  A.x = ax; A.y = ay; A.w = w; return A;
}
