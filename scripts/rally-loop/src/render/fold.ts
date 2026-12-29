/** انحناء العالم: كل ما بعدت عن السيارة ارتفعت الأرض، وصعد الشارع للسماء والتف فوق الراس. للعرض فقط: الفيزياء على أرض مستوية.
 *  نفس الحساب في wgsl/frame.wgsl (fold و unfold). */
export const FOLD = { /** نصف القطر المستوي حول السيارة، م */ flat: 96, /** نصف قطر اللفة */ r: 318, /** من هنا يذوب في السماء، وهنا يختفي */ fade: 700, end: 960 };
/** ضباب خفيف على طول اللفة: يعطي عمق ويخفي التكرار */ const HAZE = { most: .50, far: 520 };
export class Fold {
  private cx = 0; private cy = 0; readonly o = { x: 0, y: 0, z: 0, /** المسافة على الأرض */ l: 0 };
  at(cx: number, cy: number) { this.cx = cx; this.cy = cy; }
  /** نقطة العالم المستوي إلى مكانها المرسوم */
  point(x: number, y: number, z: number) { const o = this.o, dx = x - this.cx, dy = y - this.cy, l = Math.hypot(dx, dy); o.l = l; if (l <= FOLD.flat) { o.x = x; o.y = y; o.z = z; return o; } const q = Math.min((l - FOLD.flat) / FOLD.r, 3.1), k = FOLD.r - z, m = (FOLD.flat + k * Math.sin(q)) / l; o.x = this.cx + dx * m; o.y = this.cy + dy * m; o.z = FOLD.r - k * Math.cos(q); return o; }
}
export const FOLD_WGSL = `const FOLD_FLAT = ${FOLD.flat}.0; const FOLD_R = ${FOLD.r}.0; const FOLD_FADE = ${FOLD.fade}.0; const FOLD_END = ${FOLD.end}.0; const HAZE_MOST = ${HAZE.most}; const HAZE_FAR = ${HAZE.far}.0;\n`;
