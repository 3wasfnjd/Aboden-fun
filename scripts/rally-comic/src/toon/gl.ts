/** أدوات صغيرة فوق WebGL2 */
export type GL = WebGL2RenderingContext;
export type Uniforms = Record<string, WebGLUniformLocation | null>;
export interface Program { p: WebGLProgram; u: Uniforms }
/** كل البرامج تتجمع مع بعض ثم نفحصها مرة وحدة: أسرع بكثير في الجوال */
const FORCE = /[?&]spare=1/.test(globalThis.location?.search ?? '');
export class Programs {
  private wait: { p: WebGLProgram; name: string; q: Program; s: WebGLShader[]; again: (() => Program) | null }[] = []; /** برامج رفضها الكرت وأخذنا بديلها البسيط */ readonly swapped: string[] = []; constructor(private g: GL, private head: string) {}
  make(name: string, vs: string, fs: string, defs = '', spare = ''): Program {
    if (spare && FORCE) { fs = spare; spare = ''; }
    const g = this.g, p = g.createProgram()!, s = [vs, fs].map((c, k) => { const s = g.createShader(k ? g.FRAGMENT_SHADER : g.VERTEX_SHADER)!; g.shaderSource(s, `#version 300 es\nprecision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray;\n${defs}\n${this.head}\n${c}`); g.compileShader(s); g.attachShader(p, s); return s; }); g.linkProgram(p); const q: Program = { p, u: {} }; this.wait.push({ p, name, q, s, again: spare ? () => this.make(name, vs, spare, defs) : null }); return q;
  }
  finish(block: string, units: Record<string, number>) {
    const g = this.g; for (let w = 0; w < this.wait.length; w++) { const { name, q, s, again } = this.wait[w], p = q.p; if (!g.getProgramParameter(p, g.LINK_STATUS)) {
      const why = `${name}: ${s.map(x => g.getShaderInfoLog(x)).join('\n')} ${g.getProgramInfoLog(p)}`; if (!again || g.isContextLost()) throw new Error(why);
      // الكرت رفضه: نفس الاسم ببرنامج بسيط. ينضاف لآخر الصف وينفحص مثل غيره
      console.warn('simple shader for', why); this.swapped.push(name); s.forEach(x => g.deleteShader(x)); g.deleteProgram(p); q.p = again().p; this.wait[this.wait.length - 1].q = q; continue;
    } s.forEach(x => g.deleteShader(x)); const b = g.getUniformBlockIndex(p, block); if (b < 4e9) g.uniformBlockBinding(p, b, 0); g.useProgram(p); const n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i)!, k = a.name.replace(/\[0\]$/, ''), l = g.getUniformLocation(p, a.name); if (!l) continue; q.u[k] = l; if (k in units) g.uniform1i(l, units[k]); } } this.wait = [];
  }
}
// VAOs alone do not own the lifetime of their GPU buffers.
const owned = new WeakMap<WebGLVertexArrayObject, WebGLBuffer[]>();
export function releaseArray(g: GL, vao: WebGLVertexArrayObject) {
  g.deleteVertexArray(vao);
  for (const buffer of owned.get(vao) ?? []) g.deleteBuffer(buffer);
  owned.delete(vao);
}

/** مصفوفة نقاط بفهارسها: [مكانها، عددها، نوعها، موزونة، إزاحتها] */
export function array(g: GL, v: ArrayBufferView, i: Uint32Array | null, stride: number, at: [number, number, number, boolean, number][]): WebGLVertexArrayObject {
  const a = g.createVertexArray()!;
  const buffers: WebGLBuffer[] = [];
  owned.set(a, buffers);
  const upload = (target: number, data: ArrayBufferView) => {
    const buffer = g.createBuffer()!;
    buffers.push(buffer);
    g.bindBuffer(target, buffer);
    g.bufferData(target, data, g.STATIC_DRAW);
  };
  g.bindVertexArray(a);
  upload(g.ARRAY_BUFFER, v);
  for (const [k, n, t, w, o] of at) {
    g.enableVertexAttribArray(k);
    g.vertexAttribPointer(k, n, t, w, stride, o);
  }
  if (i) upload(g.ELEMENT_ARRAY_BUFFER, i);
  g.bindVertexArray(null);
  return a;
}
export function texture(g: GL, o: { w: number; h: number; data: ArrayBufferView | null; kind?: 'rgba8' | 'rg8' | 'r16f'; mips?: boolean; clamp?: boolean; near?: boolean }): WebGLTexture {
  const t = g.createTexture()!, n = o.mips ? Math.floor(Math.log2(Math.max(o.w, o.h))) + 1 : 1, [f, a, b] = o.kind === 'rg8' ? [g.RG8, g.RG, g.UNSIGNED_BYTE] : o.kind === 'r16f' ? [g.R16F, g.RED, g.FLOAT] : [g.RGBA8, g.RGBA, g.UNSIGNED_BYTE]; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texStorage2D(g.TEXTURE_2D, n, f, o.w, o.h); if (o.data) g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, o.w, o.h, a, b, o.data); const l = o.near ? g.NEAREST : g.LINEAR; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, l); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, o.mips ? g.LINEAR_MIPMAP_LINEAR : l); if (o.clamp) for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, p, g.CLAMP_TO_EDGE); if (o.mips) g.generateMipmap(g.TEXTURE_2D); return t;
}
/** صورة مرسومة بالكود. old = نفس المقاس يتجدد محتواه */
export function canvasTexture(g: GL, e: HTMLCanvasElement, old?: WebGLTexture): WebGLTexture {
  const t = old ?? g.createTexture()!; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, e); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, p, g.CLAMP_TO_EDGE); return t;
}
