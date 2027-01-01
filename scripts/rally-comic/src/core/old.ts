/** أشياء ناقصة في متصفحات الجوالات القديمة (آيفون iOS 15، كروم ٨٠ وما حوله). يُستورد أول شي، في الصفحة وفي خيط الصوت. ما يلمس متصفح عنده الأصل. */
const at = function <T>(this: ArrayLike<T>, n: number): T | undefined { n = Math.trunc(n) || 0; return this[n < 0 ? n + this.length : n]; };
for (const P of [Array.prototype, String.prototype, Object.getPrototypeOf(Uint8Array.prototype)] as any[]) if (!P.at) Object.defineProperty(P, 'at', { value: at, writable: true, configurable: true });
if (typeof CanvasRenderingContext2D !== 'undefined') for (const C of [CanvasRenderingContext2D, typeof OffscreenCanvasRenderingContext2D === 'undefined' ? null : OffscreenCanvasRenderingContext2D] as any[]) if (C && !C.prototype.roundRect) C.prototype.roundRect = function (x: number, y: number, w: number, h: number, r: number | number[] = 0) {
  const q = (Array.isArray(r) ? r : [r]).map(Number), m = Math.min(Math.abs(w), Math.abs(h)) / 2, [a, b = a, c = a, d = b] = q.map(k => Math.min(k, m));
  this.moveTo(x + a, y); this.arcTo(x + w, y, x + w, y + h, b); this.arcTo(x + w, y + h, x, y + h, c); this.arcTo(x, y + h, x, y, d); this.arcTo(x, y, x + w, y, a); this.closePath();
};
export {};
