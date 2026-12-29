/** سيارة اللاعب والسائق: مجسم خفيف بلون على النقاط، والدهان والملصقات واللوحة والثقوب والانبعاج من نفس بيانات اللعبة */
import { DriverBody, type BodyMeta } from '../render/body';
import { drawPlate, plateMesh } from '../render/plate';
import { half } from '../world/desert';
import { mat4, type Mat4 } from '../core/math';
import type { Loader } from '../core/loader';
import { driver, windows } from '../driver_look';
import { COLORS, DECAL, drawDecals, glassTint, paint, paintVersion } from '../paint';
import { VEHICLE } from '../vehicle';
import { Track } from '../world/track';
import type { FrameInput } from '../render/parts';
import { array, canvasTexture, releaseArray, type GL, type Program } from './gl';
import { Crumple } from './crumple';
interface Node { name: string; parent: string | null; pivot: number[]; axes: number[][] | null; item: string | null }
interface Model { vao: WebGLVertexArrayObject; nodes: { meta: Node; rest: Mat4; inv: Mat4; local: Mat4; world: Mat4 }[]; parts: Record<string, { solid: [number, number]; glass: [number, number] }> }
interface Man { vao: WebGLVertexArrayObject; items: Record<string, [number, number]>; body: DriverBody; meta: BodyMeta }
export const FORMAT = (g: GL): [number, number, number, boolean, number][] => [[0, 4, g.HALF_FLOAT, false, 0], [1, 4, g.BYTE, true, 8], [2, 4, g.UNSIGNED_BYTE, true, 12], [3, 2, g.HALF_FLOAT, false, 16]];
const F = new Float32Array(16), gl4 = (m: ArrayLike<number>) => { F.set(m); return F; };
export class Hero {
  readonly crumple: Crumple; private model!: Model; private man!: Man; private plate!: WebGLVertexArrayObject; private plateN = 0; private plateText = ''; private plateTex: WebGLTexture | null = null; private decals: WebGLTexture | null = null; private painted = -1; private stickers = false; private holes = new Float32Array(224); private holeN = 0; private eye4 = mat4.create();
  /** guest = سيارة لاعب ثاني: المجسم مشترك، والدهان يتجدد مع stamp */
  constructor(private g: GL, private guest = false) { this.crumple = new Crumple(g); } stamp = 1;
  drop() { const g = this.g; g.deleteTexture(this.crumple.texture); if (this.plate) releaseArray(g, this.plate); g.deleteTexture(this.plateTex); g.deleteTexture(this.decals); }
  async loadCar(loader: Loader, folder = VEHICLE.folder): Promise<Model> {
    const g = this.g, p = await loader.pack<{ nodes: Node[]; items: Record<string, [number, number]> }>(`${folder}/car.pack`), vb = await p.bytes('vb'), all = new Uint32Array((await p.bytes('ib')).slice().buffer), ib: number[] = [], parts: Model['parts'] = {};
    for (const [n, [f, c]] of Object.entries(p.meta.items)) { const A: number[] = [], B: number[] = []; for (let i = f; i < f + c; i += 3) (vb[all[i] * 20 + 15] < 26 ? B : A).push(all[i], all[i + 1], all[i + 2]); const a = ib.length; for (const q of A) ib.push(q); const b = ib.length; for (const q of B) ib.push(q); parts[n] = { solid: [a, A.length], glass: [b, B.length] }; }
    return { vao: array(g, vb, new Uint32Array(ib), 20, FORMAT(g)), parts, nodes: p.meta.nodes.map(meta => { const a = meta.axes ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]], rest = mat4.create(); for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) rest[k * 4 + i] = a[k][i]; for (let k = 0; k < 3; k++) rest[12 + k] = meta.pivot[k]; if (!meta.parent && meta.name.startsWith('wheel_') && p.meta.nodes.some(h => h.name === meta.name.replace('wheel', 'hub'))) meta.parent = meta.name.replace('wheel', 'hub'); return { meta, rest, inv: mat4.invert(mat4.create(), rest), local: mat4.create(), world: mat4.create() }; }) };
  }
  /** المعرض: لمعة أقوى للسيارة في القائمة، والقيادة على ألوانها */ show = false;
  useCar(m: Model) { if (this.guest) m = { ...m, nodes: m.nodes.map(n => ({ ...n, local: mat4.create(), world: mat4.create() })) }; else if (this.model) releaseArray(this.g, this.model.vao); this.model = m; this.painted = -1; this.plates(); }
  async loadMan(loader: Loader, look = driver.look): Promise<Man> { const p = await loader.pack<{ body: BodyMeta; items: Record<string, [number, number]> }>(`man/${look}/man.pack`); return { vao: array(this.g, await p.bytes('vb'), new Uint32Array((await p.bytes('ib')).slice().buffer), 20, FORMAT(this.g)), items: p.meta.items, body: new DriverBody(p.meta.body), meta: p.meta.body }; }
  useMan(m: Man) { if (this.guest) m = { ...m, body: new DriverBody(m.meta) }; else if (this.man) releaseArray(this.g, this.man.vao); this.man = m; }
  private plates() {
    const q = plateMesh(), v = new DataView(q.vb.buffer), n = q.vb.length / 20, out = new Uint8Array(n * 20), o = new DataView(out.buffer), P = new Float32Array(n * 4), T = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) P[i * 4 + k] = q.lo[k] + q.size[k] * v.getUint16(i * 20 + k * 2, true) / 65535; P[i * 4 + 3] = 1; T[i * 2] = v.getUint16(i * 20 + 16, true) / 65535; T[i * 2 + 1] = v.getUint16(i * 20 + 18, true) / 65535; } const p = half(P), t = half(T); for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) o.setUint16(i * 20 + k * 2, p[i * 4 + k], true); o.setInt8(i * 20 + 9, P[i * 4 + 1] > 0 ? 127 : -127); for (let k = 0; k < 4; k++) o.setUint8(i * 20 + 12 + k, 255); o.setUint16(i * 20 + 16, t[i * 2], true); o.setUint16(i * 20 + 18, t[i * 2 + 1], true); }
    if (this.plate) releaseArray(this.g, this.plate); this.plate = array(this.g, out, q.ib, 20, FORMAT(this.g)); this.plateN = q.ib.length; this.plateText = '';
  }
  private repaint() {
    const g = this.g, k = paint.digits + paint.letters; if (k !== this.plateText) { this.plateText = k; this.plateTex = canvasTexture(g, drawPlate(undefined, undefined, 512), this.plateTex ?? undefined); }
    const v = this.guest ? this.stamp : paintVersion(); if (this.painted === v) return; this.painted = v; const L = drawDecals().slice(0, 4), S = this.guest && paint.sticker !== 'police' ? 4 : 2, W = DECAL.w / S, H = DECAL.h / S; if (this.decals && S !== this.fine) { this.g.deleteTexture(this.decals); this.decals = null; } this.fine = S; this.stickers = L.some(e => e); if (!this.stickers) return; g.activeTexture(g.TEXTURE0); const fresh = !this.decals; this.decals ??= g.createTexture(); g.bindTexture(g.TEXTURE_2D_ARRAY, this.decals); if (fresh) { g.texStorage3D(g.TEXTURE_2D_ARRAY, 6, g.RGBA8, W, H, 4); g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D_ARRAY, p, g.CLAMP_TO_EDGE); }
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); for (let l = 0; l < 4; l++) { const e = document.createElement('canvas'); e.width = W; e.height = H; const c = e.getContext('2d')!; if (L[l]) c.drawImage(L[l]!, 0, 0, W, H); g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, l, W, H, 1, g.RGBA, g.UNSIGNED_BYTE, e); } g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.generateMipmap(g.TEXTURE_2D_ARRAY);
  }
  private fine = 0; private tmp = mat4.create(); private tmp2 = mat4.create();
  private pose(name: string, rx: number, ry: number, rz: number, tx = 0, ty = 0, tz = 0) { for (const n of this.model.nodes) if (n.meta.name === name) { const a = Math.hypot(rx, ry, rz), m = this.tmp; if (a > 1e-9) mat4.axisAngle(m, rx / a, ry / a, rz / a, a); else mat4.translation(m, 0, 0, 0); m[12] = tx; m[13] = ty; m[14] = tz; mat4.mul(this.tmp2, n.rest, m); mat4.mul(n.local, this.tmp2, n.inv); } }
  /** قبل الرسم: العجلات والسائق والانبعاج والدهان */
  prepare(i: FrameInput) {
    const s = i.state; if (s) { this.man.body.step(s); ['fl', 'fr', 'rl', 'rr'].forEach((n, k) => { const w = s.wheels[k], up = Math.min(w.heave, .1); this.pose('hub_' + n, 0, 0, -w.steer, 0, 0, up); this.pose('wheel_' + n, -w.spin, 0, 0); this.pose('arm_' + n, 0, (k & 1 ? -1 : 1) * Math.asin(Math.max(-.4, Math.min(.4, up / .37))), 0); }); }
    for (const n of this.model.nodes) { const p = n.meta.parent && this.model.nodes.find(q => q.meta.name === n.meta.parent); if (p && p !== n) mat4.mul(n.world, p.local, n.local); else mat4.copy(n.world, n.local); } this.crumple.update(i.damage); this.repaint();
    this.holeN = this.guest ? 0 : (Track.last as unknown as { police?: { shots: { seen(t: number, o: Float32Array): number } } } | null)?.police?.shots.seen(i.damage?.t ?? 0, this.holes) ?? 0;
  }
  private common(p: Program, i: FrameInput) { const g = this.g; g.useProgram(p.p); g.uniformMatrix4fv(p.u.body, false, gl4(i.car)); g.uniform1f(p.u.bend, 0); g.uniform3f(p.u.shift, 0, 0, 0); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_3D, this.crumple.texture); }
  /** الهيكل والعجلات. kind = صلب أو زجاج */
  body(p: Program, i: FrameInput, kind: 'solid' | 'glass') {
    const g = this.g, u = p.u; this.common(p, i); if (u.decals) { g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D_ARRAY, this.decals); } if (u.plateTex) { g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, this.plateTex); }
    const hex = (COLORS.find(c => c.id === paint.color) ?? COLORS[0]).hex, rgb = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255), l = (rgb[0] + rgb[1] + rgb[2]) / 3, S = rgb.map(c => Math.min(1, this.show ? (l + (c - l) * 1.04) * 1.04 + .015 : (l + (c - l) * 1.35) * 1.06 + .02)); if (u.paint) g.uniform3f(u.paint, S[0], S[1], S[2]); if (u.lamps) g.uniform3f(u.lamps, i.lamps?.head ?? 0, (i.state?.brake ?? 0) > .04 ? 1 : 0, 0); if (u.tint) { const t = glassTint(); g.uniform2f(u.tint, windows.down && !this.guest ? -1 : t[0], windows.down && !this.guest ? 0 : t[1]); } if (u.booth) g.uniform1f(u.booth, this.show ? 1 : 0); if (u.stickers) g.uniform1f(u.stickers, this.stickers ? 1 : 0); if (u.holeN) { g.uniform1i(u.holeN, this.holeN); if (this.holeN) g.uniform4fv(u.holes, this.holes); }
    if (u.isPlate) g.uniform1f(u.isPlate, 0); g.bindVertexArray(this.model.vao); for (const n of this.model.nodes) { const q = n.meta.item && this.model.parts[n.meta.item]; if (!q || !q[kind][1]) continue; g.uniformMatrix4fv(u.node, false, gl4(n.world)); g.uniform1f(u.bend, this.crumple.on && !/^(wheel|hub|arm|flap)_/.test(n.meta.name) ? 1 : 0); g.drawElements(g.TRIANGLES, q[kind][1], g.UNSIGNED_INT, q[kind][0] * 4); }
    if (kind === 'solid' && u.isPlate) { g.uniform1f(u.isPlate, 1); g.uniform1i(u.holeN, 0); g.uniform1f(u.bend, this.crumple.on); g.uniformMatrix4fv(u.node, false, gl4(this.eye4)); g.bindVertexArray(this.plate); g.drawElements(g.TRIANGLES, this.plateN, g.UNSIGNED_INT, 0); g.uniform1f(u.isPlate, 0); }
  }
  /** السائق، ومن الكاميرا الداخلية يديه ورجوله بس */
  driver(p: Program, i: FrameInput) { if (VEHICLE.closed && !i.seat) return; const g = this.g, u = p.u, D = VEHICLE.driver; this.common(p, i); g.uniform3f(u.shift, D[0], D[1], D[2]); g.uniform4fv(u.bones, this.man.body.bones); if (u.holeN) g.uniform1i(u.holeN, 0); if (u.stickers) g.uniform1f(u.stickers, 0); if (u.isPlate) g.uniform1f(u.isPlate, 0); g.bindVertexArray(this.man.vao); for (const [n, [f, c]] of Object.entries(this.man.items)) if (!i.seat || n === 'arms') g.drawElements(g.TRIANGLES, c, g.UNSIGNED_INT, f * 4); }
  /** الدركسون، مرسوم من مجسمات الكود */
  wheel(p: Program, i: FrameInput, vao: WebGLVertexArrayObject, it: [number, number]) { if (VEHICLE.closed && !i.seat) return; const g = this.g, W = this.man.meta.wheel, D = VEHICLE.driver, y = W.axis, l = Math.hypot(...y), a = y.map(c => c / l), x = [a[1], -a[0], 0], k = Math.hypot(x[0], x[1]) || 1; x[0] /= k; x[1] /= k; const z = [x[1] * a[2] - x[2] * a[1], x[2] * a[0] - x[0] * a[2], x[0] * a[1] - x[1] * a[0]], t = (i.state?.steerWheel ?? 0) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), M = mat4.create(); for (let q = 0; q < 3; q++) { M[q] = x[q] * c - z[q] * s; M[4 + q] = a[q]; M[8 + q] = z[q] * c + x[q] * s; M[12 + q] = W.at[q]; } this.common(p, i); g.uniform3f(p.u.shift, D[0], D[1], D[2]); g.uniformMatrix4fv(p.u.node, false, gl4(M)); g.bindVertexArray(vao); g.drawElements(g.TRIANGLES, it[1], g.UNSIGNED_INT, it[0] * 4); }
}
