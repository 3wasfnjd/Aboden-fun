/** لوحة سعودية أمام وخلف: الشكل يُبنى هنا، والأرقام والحروف تُرسم على صورة وتتغير مباشرة */
import { PLATE_LETTERS, paint } from '../paint';
import { VEHICLE } from '../vehicle';
export const PLATE_W = .335, PLATE_H = .155;
/** يرسم اللوحة: صف عربي وصف إنجليزي، أرقام يسار وحروف يمين، وشريط السعودية على اليمين */
export function drawPlate(n = paint.digits, l = paint.letters, w = 1024): HTMLCanvasElement {
  const e = document.createElement('canvas'), k = w / 1024; e.width = w; e.height = w / 2; const c = e.getContext('2d')!; c.scale(k, k * 512 / 474); const K = '#15171a', F = "'Changa', 'Geeza Pro', sans-serif"; c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, 1024, 474); c.strokeStyle = K; c.lineWidth = 9; c.beginPath(); c.roundRect(13, 13, 998, 448, 30); c.stroke(); c.lineWidth = 7; const line = (a: number, b: number, x: number, y: number) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); }; line(864, 13, 864, 461); line(13, 237, 864, 237); line(462, 13, 462, 461);
  c.fillStyle = K; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.direction = 'ltr'; const put = (t: string, x: number, y: number, z: number, wide: number, font = F) => { c.font = `700 ${z}px ${font}`; const m = c.measureText(t), mid = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, room = m.width > wide ? wide / m.width : 1; c.save(); c.translate(x, y + mid); c.scale(room, 1); c.fillText(t, 0, 0); c.restore(); };
  // الأرقام: موزعة على الخانة
  const D = [...n], span = 400 / Math.max(D.length, 3), at = (i: number) => 238 + (i - (D.length - 1) / 2) * span; D.forEach((d, i) => { put('٠١٢٣٤٥٦٧٨٩'[+d], at(i), 126, 190, 100); put(d, at(i), 350, 182, 100, "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif"); });
  // الحروف: العربي من اليمين، وكل حرف إنجليزي تحت نظيره
  [...l].forEach((q, i) => { const x = 663 + (1 - i) * 122; put(q === 'ه' ? 'هـ' : q, x, 126, 158, 112); put(PLATE_LETTERS[q] ?? '', x, 350, 176, 110, "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif"); });
  put('السعودية', 936, 62, 50, 122); ['K', 'S', 'A'].forEach((q, i) => put(q, 936, 154 + i * 86, 84, 80, 'Arial, sans-serif')); c.beginPath(); c.arc(936, 415, 21, 0, 7); c.fill(); return e;
}
/** نقاط اللوحتين بصيغة أجزاء السيارة (٢٠ بايت للنقطة) */
export function plateMesh(): { vb: Uint8Array; ib: Uint32Array; lo: number[]; size: number[] } {
  const P: number[][] = [], I: number[] = [], quad = (p: number[][], n: number[], t: number[], uv: number[][]) => { const o = P.length; p.forEach((q, i) => P.push([...q, ...n, ...t, ...uv[i]])); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }, W = PLATE_W / 2, H = PLATE_H / 2, E = .010, edge = [[.02, .5], [.02, .5], [.02, .5], [.02, .5]];
  for (const [s, [y, z, lean = 0, off = 0]] of [[1, VEHICLE.plate[0]], [-1, VEHICLE.plate[1]]] as [number, number[]][]) { const at = (x: number, h: number, out: number) => [x * -s + off, y + s * (out - Math.sin(lean) * h), z + h * Math.cos(lean)], n = [0, s * Math.cos(lean), Math.sin(lean)], t = [-s, 0, 0];
    quad([at(-W, -H, 0), at(W, -H, 0), at(W, H, 0), at(-W, H, 0)], n, t, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    quad([at(-W, H, 0), at(W, H, 0), at(W, H, -E), at(-W, H, -E)], [0, 0, 1], t, edge); quad([at(W, -H, 0), at(-W, -H, 0), at(-W, -H, -E), at(W, -H, -E)], [0, 0, -1], t, edge); quad([at(W, -H, 0), at(W, -H, -E), at(W, H, -E), at(W, H, 0)], [-s, 0, 0], [0, 1, 0], edge); quad([at(-W, H, 0), at(-W, H, -E), at(-W, -H, -E), at(-W, -H, 0)], [s, 0, 0], [0, 1, 0], edge); }
  const lo = [0, 1, 2].map(k => Math.min(...P.map(p => p[k]))), size = [0, 1, 2].map(k => Math.max(...P.map(p => p[k])) - lo[k]), vb = new Uint8Array(P.length * 20), v = new DataView(vb.buffer), oct = (n: number[]) => { const l = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]), a = n[0] / l, b = n[1] / l; return n[2] >= 0 ? [a, b] : [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)]; };
  P.forEach((p, i) => { for (let k = 0; k < 3; k++) v.setUint16(i * 20 + k * 2, Math.round((p[k] - lo[k]) / size[k] * 65535), true); const n = oct(p.slice(3, 6)), t = oct(p.slice(6, 9)); v.setInt16(i * 20 + 8, Math.round(n[0] * 32767), true); v.setInt16(i * 20 + 10, Math.round(n[1] * 32767), true); v.setInt8(i * 20 + 12, Math.round(t[0] * 127)); v.setInt8(i * 20 + 13, Math.round(t[1] * 127)); v.setInt8(i * 20 + 14, 127); v.setUint16(i * 20 + 16, Math.round(p[9] * 65535), true); v.setUint16(i * 20 + 18, Math.round(p[10] * 65535), true); });
  return { vb, ib: new Uint32Array(I), lo, size };
}
