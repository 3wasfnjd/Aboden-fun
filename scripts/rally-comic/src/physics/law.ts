/** قانون القيادة: كساب مع تفحيط هجولة. نفسه لسيارتك وللدوريات. vF للأمام، vS لليمين، n = ميلان الأرض. يرجع تسارع x (يمين) و y (قدام) وسرعة اللف المطلوبة w (يمين +) */
import { atan2, exp } from './num.ts';
import { NORMAL, type Tune } from './setup.ts';
export interface Wheel { turn: number; gas: number; stop: number; hand: number; back: boolean }
export interface Pace { /** أقصى سرعة م/ث */ top: number; /** قوة الانطلاق */ kick: number; /** ما بقي من المكينة ٠ … ١ */ fit: number; /** سحب الدركسون بعد حادث */ pull: number; /** رمل ٠ … ١ */ soft: number; /** أسفلت مبلول ٠ … ١ */ wet?: number; /** وزنية اللاعب؛ بدونها العادية (الدوريات) */ tune?: Tune }
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function law(W: Wheel, P: Pace, vF: number, vS: number, nx: number, ny: number, A: { x: number; y: number; w: number }) {
  const T = P.tune ?? NORMAL, v = Math.hypot(vF, vS), av = Math.abs(vF), hand = W.hand > .5 && !W.back; let ay = 0;
  if (W.gas > .02) { const k = W.gas * P.fit; ay += W.back ? (vF > -11 ? -7 * k : 0) : k * P.kick * (11.4 * exp(-Math.max(vF, 0) / 14) + 3.6 * (1 - (vF / (P.top * (.55 + .45 * P.fit))) ** 2)) * (hand && v < 9 ? .10 + .45 * Math.abs(W.turn) : 1); } else ay -= Math.sign(vF) * (.18 * av / (1 + av / 40) + 1.4) * Math.min(1, av * 2);
  if (W.stop > .02) ay -= Math.sign(vF) * 21 * T.brake * (1 - .25 * (P.wet ?? 0)) * W.stop * Math.min(1, av * .8); ay -= P.soft * vF * .05;
  const grip = hand ? T.hand : Math.abs(vS) > T.at ? W.gas > .1 ? T.power : T.slide : 5.5 * T.grip * (1 - .42 * (P.wet ?? 0)); let ax = -vS * grip; if (T.most) { const m = T.most * 9.81 * (1 - .3 * (P.wet ?? 0)) * (1 - .35 * P.soft); ax = clamp(ax, -m, m); }
  // الاحتكاك يلف مسار السيارة أكثر مما يوقفها: التفحيطة تطول وما تموت
  if (v > 4 && W.stop < .1) { const along = (ax * vS + ay * vF) / v, least = hand ? -2.6 * T.loss : W.gas > .1 ? -5 * T.loss : -9; if (along < least) { ax += (least - along) * vS / v; ay += (least - along) * vF / v; } }
  // واقفة: تثبت حتى على الميلان
  if (v < 1.2 && W.gas < .05 && Math.abs(nx) + Math.abs(ny) < 5) { const q = 1 - v / 1.2; ax -= nx * q + vS * 6 * q; ay -= ny * q + vF * 6 * q; }
  const s = Math.min(av, 28); let w = (W.turn + P.pull * 4 * Math.min(1, av / 15)) * (hand ? 1 : Math.min(1, av / 5)) * (2.1 - Math.min(1.1, s * .03)) * Math.min(1, 28 / Math.max(v, 1)) * (vF < -.6 && !hand && W.gas < .05 || W.back ? -1 : 1); w *= T.turn; if (hand) w *= 1.55;
  // زاوية كبيرة وثابتة على السرعة؛ وعلى البطيء تلف كاملة
  if (v > 5) { const out = -atan2(vS, vF) * Math.sign(w || 1), t = Math.abs(W.turn), k = sst((hand ? .28 + .44 * t : .32) + T.angle, (hand ? .66 + .54 * t : .74) + T.angle, out) * sst(6, 10, v); w *= 1 - k; const b = atan2(vS, vF); if (vF > 0) w += b * 1.1 * (1 - t) * (hand ? .5 : 1) * sst(5, 9, v); }
  A.x = ax; A.y = ay; A.w = w; return A;
}

/** أبعاد السيارة للهاند بريك: من مركز الثقل للمحور الأمامي والخلفي، وتربيع نصف قطر الدوران */
export interface Axles { a: number; b: number; k2: number }
/** هاند بريك حقيقي: الكفرات الخلفية مقفولة وتزحف، احتكاكها ضد اتجاه حركتها مهما كان وجه السيارة. الأمامية تمسك وتوجّه.
 *  فالمؤخرة تطلع مع الدركسون بقد السرعة ومدة الضغط، والسيارة تكمل على خط سيرها. وبدون دركسون توقف سيدا. r = سرعة اللف (يمين +). يرجع في w تسارع اللف نفسه */
export function handbrake(W: Wheel, P: Pace, X: Axles, vF: number, vS: number, r: number, A: { x: number; y: number; w: number }) {
  const v = Math.hypot(vF, vS), L = X.a + X.b, wet = P.wet ?? 0, hold = 9.8 * 1.16 * (1 - .32 * wet) * (1 - .34 * P.soft), skid = 9.8 * .66 * (1 - .30 * wet) * (1 - .10 * P.soft), up = .10 * Math.max(0, vF) / Math.max(v, 1), Nf = X.b / L + up, Nr = X.a / L - up, soft = Math.min(1, v / 1.2);
  // الأمام: زاوية الكفر عن اتجاه حركته
  const turn = W.turn * (.64 - .20 * sst(12, 34, v)), sf = vS + X.a * r, go = Math.sign(vF || 1), slip = atan2(sf, Math.max(Math.abs(vF), .8)) * 1 - turn * go, side = clamp(-slip * 9, -1, 1), stop = W.stop * (1 - .8 * Math.min(1, Math.abs(W.turn) * 1.6 + Math.abs(slip) * 1.5)), Fs = side * hold * Nf * Math.sqrt(1 - .6 * stop * stop), Fl = -go * stop * hold * .86 * Nf, c = Math.cos(turn), s = Math.sin(turn), fx = Fs * c + Fl * s, fy = Fl * c - Fs * s;
  // الخلف: مقفول
  const rs = vS - X.b * r, rv = Math.max(Math.hypot(vF, rs), .4), gx = -skid * Nr * rs / rv, gy = -skid * Nr * vF / rv;
  A.x = (fx + gx) * soft; A.y = (fy + gy) * soft; A.w = (X.a * fx - X.b * gx) / X.k2 * soft - r * (.35 + 4 * (1 - soft)); return A;
}
