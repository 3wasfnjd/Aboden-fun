/** الرسم الكوميك كامل: WebGL2 بدل WebGPU، مرحلتين فقط (ألوان سادة ثم حبر). بنفس واجهة Scene القديمة، فاللعبة والكاميرات والإعادة ما تدري عن الفرق. */
import { DESERT, MAP } from '../map';
import { reel } from '../reel';
import type { HudState, Settings } from '../types';
import type { Loader } from '../core/loader';
import type { FrameInput } from '../render/parts';
import { Guests } from './guests';
import type { Duel } from '../online/duel';
import type { Files } from '../app/files';
import { VEHICLE, roofAt } from '../vehicle';
import { COLORS } from '../paint';
import { extras } from '../render/signs_mesh';
import { drawSigns } from '../render/desert_signs';
import { PICTURE as LIGHTBAR } from '../render/lightbar';
import { pack, patrols, PROPS, type Police } from '../game/police';
import { BOWL_L, deckAt, depth, HALF, MID, RING } from '../world/city';
import { PERIOD, type World } from '../world/world';
import { Track } from '../world/track';
import { FrameBuilder, type Moment, type Overrides } from '../app/frame';
import type { Loading } from '../app/loading';
import type { Preset } from '../app/pace';
import { array, canvasTexture, Programs, texture, type GL, type Program } from './gl';
import { CAR_FS, CAR_VS, FINAL_FS, FLAT_FS, FULL_VS, GROUND_FS, GROUND_VS, HEAD, HOUSE_FS, HOUSE_VS, MARK_FS, MARK_VS, PUFF_FS, PUFF_VS, THING_FS, THING_VS } from './glsl';
import { SPARE_CAR, SPARE_FINAL, SPARE_GROUND, SPARE_HOUSE, SPARE_THING } from './spare';
import { weak } from '../mobile/settings';
import { band, bowl, CityView } from './city';
import { FORMAT, Hero } from './car';
import { Marks, Puffs } from './puffs';
import { models } from './models';
import { Streets, TREE_NAMES } from './streets';
import { Town, TINTS } from './town';
const THINGS = 1400, PATCHES = 420, /** قبل هذا الخط الأرض مستوية تمامًا */ FLAT = 2280, NEAR = 8, LEVELS = 9, UNIT = { crumple: 0, decals: 1, plateTex: 2, classTex: 3, shadeTex: 4, heights: 5, shopTex: 6, signs: 7, colorTex: 8, normTex: 9, depthTex: 10, roofTex: 11 };
type V3 = [number, number, number]; const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], hex = (h: string): V3 => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255) as V3;
/** ألوان الوقت: سماء فوق، أفق، غيم، قرص الشمس، ضرب الشمس، ضرب الظل */
const DAY = { top: hex('#2f8fe6'), mid: hex('#6fc0f0'), low: hex('#bfeaf6'), cloud: hex('#ffffff'), disc: hex('#fff6c9'), lit: [1.04, 1.02, .97] as V3, dim: [.60, .60, .82] as V3 }, SUNSET = { top: hex('#5a3a9c'), mid: hex('#ff7d86'), low: hex('#ffb35c'), cloud: hex('#ffd9a8'), disc: hex('#fff2b0'), lit: [1.10, .84, .62] as V3, dim: [.56, .40, .66] as V3 }, DARKNESS = { top: hex('#0f1638'), mid: hex('#1d2a5c'), low: hex('#33447e'), cloud: hex('#3c4a80'), disc: hex('#f4f2df'), lit: [.50, .54, .82] as V3, dim: [.30, .31, .56] as V3 };
/** الألوان المعتمدة: شمس دافية وأفق مغبر. ?pal=old للألوان الأولى */
const WARM = new URLSearchParams(location.search).get('pal') === 'old' ? 0 : 1; if (WARM) {
  Object.assign(DAY, { top: hex('#3f8cc8'), mid: hex('#8cc3da'), low: hex('#f6dfb2'), cloud: hex('#fff7e8'), lit: [1.10, 1.01, .85], dim: [.52, .60, .72] });
  Object.assign(SUNSET, { top: hex('#3d5590'), mid: hex('#ee8a5e'), low: hex('#ffcb6b'), cloud: hex('#ffbd8c'), lit: [1.16, .86, .56], dim: [.44, .46, .62] });
  Object.assign(DARKNESS, { top: hex('#0a1a2e'), mid: hex('#163a4e'), low: hex('#4a6468'), cloud: hex('#24485a'), lit: [.48, .60, .72], dim: [.24, .34, .44] });
}
/** قلم الحبر: العرض، القوة، قوة الخطوط الداخلية */
const PEN = [.36, .62, .30];
export class Scene {
  readonly g: GL; readonly frame: FrameBuilder; readonly parts = new Map<string, any>(); readonly missing: string[] = []; width = 0; height = 0; aspect = 16 / 9; boost = 1; hero!: Hero; private wantW = 0; private wantH = 0; private wantAt = 0; private box: ResizeObserver | null = null; private device = [0, 0];
  /** ما تحتاجه بقية اللعبة من الرسام */ readonly R = { timer: { ms: {} as Record<string, number> }, opt: { width: 0, height: 0, scale: 1 }, rw: 0, rh: 0, input: null as FrameInput | null, gpu: { name: 'WebGL2' }, textures: { bytes: 0 } }; /** للقياس */ readonly count = { tris: 0, calls: 0 };
  private P!: Record<'ground' | 'road' | 'bowl' | 'house' | 'thing' | 'flat' | 'car' | 'glass' | 'carFlat' | 'man' | 'manFlat' | 'mark' | 'puff' | 'glow' | 'final', Program>; private ubo!: WebGLBuffer; private F = new Float32Array(16 + 9 * 4); private fbo: WebGLFramebuffer | null = null; private color!: WebGLTexture; private norm!: WebGLTexture; private depth!: WebGLTexture; private lod = 1;
  private town!: Town; private streets!: Streets; private city!: CityView; private items: Record<string, [number, number]> = {}; private things!: WebGLVertexArrayObject; private inst!: WebGLBuffer; private rows = new Float32Array(THINGS * 12); private lists: { it: [number, number]; from: number; n: number; car: boolean; only?: boolean }[] = []; private patch!: WebGLVertexArrayObject; private patchBuf!: WebGLBuffer; private patches = new Float32Array(PATCHES * 4); private patchN = 0; private band!: WebGLVertexArrayObject; private bandN = 0; private bowl!: WebGLVertexArrayObject; private bowlN = 0; private puffs!: Puffs; private marks!: Marks; private puffVao!: WebGLVertexArrayObject; private glowVao!: WebGLVertexArrayObject; private markVao!: WebGLVertexArrayObject; private empty!: WebGLVertexArrayObject; private planes = new Float32Array(20); private lampsNear: [number, number, number, number][] = [];
  constructor(readonly canvas: HTMLCanvasElement, private track: Track, over: Overrides, private fixed: { w: number | null; h: number | null }) {
    const g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!g) throw new Error('no WebGL2'); this.g = g; g.getExtension('EXT_color_buffer_float'); this.frame = new FrameBuilder(track, over);
    try { this.box = new ResizeObserver(e => { const b = e[0].devicePixelContentBoxSize?.[0]; if (b) { this.device[0] = b.inlineSize; this.device[1] = b.blockSize; } }); this.box.observe(canvas, { box: 'device-pixel-content-box' }); } catch { this.box = null; }
  }
  private roof = false;
  private async loadRoof() {
    const image = new Image();
    image.src = 'brand/roof.webp';
    try {
      await image.decode();
    } catch {
      const g = this.g;
      const empty = texture(g, { w: 1, h: 1, data: null });
      g.activeTexture(g.TEXTURE0 + UNIT.roofTex);
      g.bindTexture(g.TEXTURE_2D, empty);
      g.activeTexture(g.TEXTURE0);
      return; // Fall back to the regular 3D city.
    }
    const g = this.g;
    g.activeTexture(g.TEXTURE0 + UNIT.roofTex);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, image);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    for (const edge of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) {
      g.texParameteri(g.TEXTURE_2D, edge, g.CLAMP_TO_EDGE);
    }
    g.activeTexture(g.TEXTURE0);
    this.R.textures.bytes += image.naturalWidth * image.naturalHeight * 4;
    this.roof = true;
  }
  /** سيارات اللاعبين الثانين */ guests!: Guests; private whole = new Set<number>(); private get duel() { return (Track.last as unknown as { online?: Duel | null }).online ?? null; }
  async load(loader: Loader, loading: Loading) {
    this.guests = new Guests(this.g, () => loader as Files); const g = this.g, T = this.track as unknown as World, S = new Programs(g, HEAD), D = '#define '; this.P = { ground: S.make('ground', GROUND_VS, GROUND_FS, D + 'PATCH', SPARE_GROUND), road: S.make('road', GROUND_VS, GROUND_FS, D + 'HIGHWAY', SPARE_GROUND), bowl: S.make('bowl', GROUND_VS, GROUND_FS, D + 'BOWLS', SPARE_GROUND), house: S.make('house', HOUSE_VS, HOUSE_FS, '', SPARE_HOUSE), thing: S.make('thing', THING_VS, THING_FS, '', SPARE_THING), flat: S.make('flat', THING_VS, FLAT_FS, D + 'FLAT'), car: S.make('car', CAR_VS, CAR_FS, '', SPARE_CAR), glass: S.make('glass', CAR_VS, CAR_FS, D + 'GLASS', SPARE_CAR), carFlat: S.make('carFlat', CAR_VS, FLAT_FS, D + 'FLAT'), man: S.make('man', CAR_VS, CAR_FS, D + 'MAN', SPARE_CAR), manFlat: S.make('manFlat', CAR_VS, FLAT_FS, `${D}FLAT\n${D}MAN`), mark: S.make('mark', MARK_VS, MARK_FS), puff: S.make('puff', PUFF_VS, PUFF_FS), glow: S.make('glow', PUFF_VS, PUFF_FS, D + 'GLOW'), final: S.make('final', FULL_VS, FINAL_FS, '', SPARE_FINAL) };
    this.hero = new Hero(g); this.puffs = new Puffs(g); this.marks = new Marks(g); this.ubo = g.createBuffer()!; g.bindBuffer(g.UNIFORM_BUFFER, this.ubo); g.bufferData(g.UNIFORM_BUFFER, this.F.byteLength, g.DYNAMIC_DRAW); g.bindBufferBase(g.UNIFORM_BUFFER, 0, this.ubo);
    const roof = this.loadRoof();
    await loading.run('Land', 3, async () => {
      const p = await loader.pack<{ items: Record<string, [number, number]> }>('desert/things.pack'), sets = [{ vb: await p.bytes('vb'), ib: new Uint32Array((await p.bytes('ib')).slice().buffer), items: p.meta.items }, extras(), models()], nv = sets.reduce((s, q) => s + q.vb.length, 0), ni = sets.reduce((s, q) => s + q.ib.length, 0), vb = new Uint8Array(nv), ib = new Uint32Array(ni); let a = 0, b = 0; for (const q of sets) { vb.set(q.vb, a); for (let i = 0; i < q.ib.length; i++) ib[b + i] = q.ib[i] + a / 20; for (const [k, [f, c]] of Object.entries(q.items)) this.items[k] = [f + b, c]; a += q.vb.length; b += q.ib.length; }
      this.things = array(g, vb, ib, 20, FORMAT(g)); this.inst = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, this.inst); g.bufferData(g.ARRAY_BUFFER, this.rows.byteLength, g.DYNAMIC_DRAW); g.bindVertexArray(this.things); for (const k of [4, 5, 6]) { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, 4, g.FLOAT, false, 48, (k - 4) * 16); g.vertexAttribDivisor(k, 1); } g.bindVertexArray(null);
      this.streets = new Streets(T); await this.streets.load(g, loader, MAP.sunAzimuth, MAP.sunElevation); const st = this.streets; (T as unknown as { shadeAt: unknown }).shadeAt = (x: number, y: number) => { const z = depth(y); if (z < -1 && Math.abs(x - MID) < HALF && (this.R.input?.state?.z ?? 0) < -1) return Math.min(deckAt(x, y) ? 0 : 1, st.shadeAt(x, y)); return st.shadeAt(x, y); };
      const tile = T.tile, n = Math.sqrt(tile.length), hs = texture(g, { w: n, h: n, data: tile, kind: 'r16f' }); this.town = new Town(); this.city = new CityView(g, T);
      const l = this.items.lamp; void l; this.patchBuf = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, this.patchBuf); g.bufferData(g.ARRAY_BUFFER, this.patches.byteLength, g.DYNAMIC_DRAW);
      const grid = (n: number) => { const v: number[] = [], ix: number[] = [], m = n + 1; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(i, j); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * m + i; if ((i ^ j) & 1) ix.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); else ix.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); } const o = array(g, new Float32Array(v), new Uint32Array(ix), 8, [[0, 2, g.FLOAT, false, 0]]); g.bindVertexArray(o); g.bindBuffer(g.ARRAY_BUFFER, this.patchBuf); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 16, 0); g.vertexAttribDivisor(1, 1); g.bindVertexArray(null); return o; };
      this.patch = grid(16); this.half = grid(8); this.plain = grid(4);
      { const q = band(), w = bowl(T); this.band = array(g, q.v, q.i, 16, [[0, 4, g.FLOAT, false, 0]]); this.bandN = q.i.length; this.bowl = array(g, w.v, w.i, 16, [[0, 4, g.FLOAT, false, 0]]); this.bowlN = w.i.length; }
      const sprite = (b: WebGLBuffer) => { const a = g.createVertexArray()!; g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); for (const k of [0, 1]) { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, 4, g.FLOAT, false, 32, k * 16); g.vertexAttribDivisor(k, 1); } g.bindVertexArray(null); return a; }; this.puffVao = sprite(this.puffs.buf); this.glowVao = sprite(this.puffs.glowBuf); this.markVao = g.createVertexArray()!; g.bindVertexArray(this.markVao); g.bindBuffer(g.ARRAY_BUFFER, this.marks.buf); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 16, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 1, g.FLOAT, false, 16, 12); this.empty = g.createVertexArray()!; g.bindVertexArray(null);
      const sg = canvasTexture(g, await this.signs(loader)); for (const [k, t] of [['classTex', st.classTex], ['shadeTex', st.shadeTex], ['heights', hs], ['shopTex', st.shopTex], ['signs', sg]] as const) { g.activeTexture(g.TEXTURE0 + UNIT[k]); g.bindTexture(g.TEXTURE_2D, t); } this.R.textures.bytes += 512 * 3840 * 4 * 1.33 + st.shade.length * 2 + tile.length * 2 + 1536 * 2048 * 4 * 1.33 + 1024 * 704 * 4 * 1.33;
    });
    await loading.run('Car', 2, async () => { const [c, m] = await Promise.all([this.hero.loadCar(loader), this.hero.loadMan(loader)]); this.hero.useCar(c); this.hero.useMan(m); }); await loading.run('Light', 1, async () => { S.finish('Frame', UNIT); await roof; }); void DESERT;
  }
  private async signs(loader: Loader) {
    const pic = new Image();
    pic.src = LIGHTBAR;
    const signFont = async (name: string, file: string) => {
      const bytes = await loader.bytes('fonts/' + file + '.woff2');
      const face = new FontFace(name, bytes.slice().buffer, { weight: '700' });
      document.fonts.add(await face.load());
    };
    await Promise.race([
      Promise.allSettled([pic.decode(), document.fonts.load('800 60px Changa', 'الرياض 120'),
        signFont('SignAr', 'sign-ar'), signFont('SignEn', 'sign-en')]),
      new Promise(resolve => setTimeout(resolve, 2500)),
    ]);
    return drawSigns(pic);
  }
  quality(q: Preset) {
    this.lod = q.lod; if (this.old === !!q.old) return; this.old = !!q.old;
    // نفس البرامج بدون التفاصيل اللي ما تنشاف في صورة صغيرة. تُبنى أول مرة فقط
    if (this.old && !this.light) { const S = new Programs(this.g, HEAD), D = '#define LITE\n'; this.light = { ground: S.make('ground', GROUND_VS, GROUND_FS, D + '#define PATCH', SPARE_GROUND), final: S.make('final', FULL_VS, FINAL_FS, D, SPARE_FINAL) }; S.finish('Frame', UNIT); }
    this.full ??= { ground: this.P.ground, final: this.P.final }; Object.assign(this.P, this.old ? this.light : this.full);
  }
  /** الجوالات القديمة */ private old = false; private light: Pick<Scene['P'], 'ground' | 'final'> | null = null; private full: Pick<Scene['P'], 'ground' | 'final'> | null = null; private plain!: WebGLVertexArrayObject; private half!: WebGLVertexArrayObject; private rough = new Float32Array(PATCHES * 4); private roughN = 0;
  fit(maxPixels: number, size: number, scale: number, now: number): boolean {
    const c = this.canvas, cw = c.clientWidth || 1, ch = c.clientHeight || 1, dpr = devicePixelRatio || 1; this.aspect = this.fixed.w && this.fixed.h ? this.fixed.w / this.fixed.h : cw / ch; let w = this.fixed.w ?? (this.device[0] && Math.abs(this.device[0] - cw * dpr) < 2 ? this.device[0] : Math.round(cw * dpr)), h = this.fixed.h ?? (this.device[1] && Math.abs(this.device[1] - ch * dpr) < 2 ? this.device[1] : Math.round(ch * dpr)); if (this.boost > 1 && !this.fixed.w) { w *= this.boost; h *= this.boost; } if (!this.fixed.w) { const k = Math.min(1, maxPixels / Math.max(w, h)); w *= k; h *= k; }
    if (Math.abs(w - this.wantW) > .5 || Math.abs(h - this.wantH) > .5) { this.wantAt = this.wantW ? now + 140 : now; this.wantW = w; this.wantH = h; } if (now < this.wantAt) return false; w = Math.max(16, Math.round(w * size)); h = Math.max(16, Math.round(h * size)); const changed = w !== this.width || h !== this.height, o = this.R.opt; if (changed) { this.width = c.width = w; this.height = c.height = h; } if (changed || o.scale !== scale) { o.width = w; o.height = h; o.scale = scale; this.targets(Math.max(16, Math.round(w * scale)), Math.max(16, Math.round(h * scale))); } return changed;
  }
  private targets(w: number, h: number) {
    if (w === this.R.rw && h === this.R.rh) return; this.R.rw = w; this.R.rh = h; const g = this.g, make = (unit: number, f: number, filter: number) => { const t = g.createTexture()!; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, f, w, h); for (const p of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, p, filter); for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, p, g.CLAMP_TO_EDGE); return t; };
    if (this.fbo) { g.deleteTexture(this.color); g.deleteTexture(this.norm); g.deleteTexture(this.depth); } this.fbo ??= g.createFramebuffer(); this.color = make(UNIT.colorTex, g.RGBA8, g.LINEAR); this.norm = make(UNIT.normTex, g.RGBA8, g.NEAREST); this.depth = make(UNIT.depthTex, g.DEPTH24_STENCIL8, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, this.fbo); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.color, 0); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT1, g.TEXTURE_2D, this.norm, 0); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_STENCIL_ATTACHMENT, g.TEXTURE_2D, this.depth, 0); const s = g.checkFramebufferStatus(g.FRAMEBUFFER); if (s !== g.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer ' + s);
  }
  // ---------------------------------------------------------------- ما ينشاف الآن
  private cull(i: FrameInput) {
    const old = this.old, g = this.g, P = this.planes, c = i.camera, cx = c[12], cy = c[13], cz = c[14], ball = (x: number, y: number, z: number, r: number) => { for (let o = 0; o < 20; o += 4) if (P[o] * (x - cx) + P[o + 1] * (y - cy) + P[o + 2] * (z - cz) + P[o + 3] < -r) return false; return true; };
    { const A = this.patches, B = this.rough; let n = 0, r = 0; const lo = -3 - cz, hi = 60 - cz, seen = (x: number, y: number, s: number) => { for (let o = 0; o < 20; o += 4) { const a = P[o], b = P[o + 1], e = P[o + 2]; if (a * (a > 0 ? x + s - cx : x - cx) + b * (b > 0 ? y + s - cy : y - cy) + e * (e > 0 ? hi : lo) + P[o + 3] < 0) return false; } return true; }, reach = (l: number) => NEAR * (2 << l) * 1.6, dist = (x: number, y: number, s: number) => Math.hypot(Math.max(x - cx, cx - x - s, 0), Math.max(y - cy, cy - y - s, 0)); const walk = (x: number, y: number, l: number) => { const s = NEAR * (1 << l); if (!seen(x, y, s) || n + r >= PATCHES) return; if (l && dist(x, y, s) < reach(l - 1)) { const h = s / 2; walk(x, y, l - 1); walk(x + h, y, l - 1); walk(x, y + h, l - 1); walk(x + h, y + h, l - 1); return; } if (x + s <= FLAT) A.set([x, y, s, reach(l)], n++ * 4); else B.set([x, y, s, reach(l)], r++ * 4); }; const S = NEAR * (1 << (LEVELS - 1)), ix = Math.floor(cx / S), iy = Math.floor(cy / S); for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) walk((ix + a) * S, (iy + b) * S, LEVELS - 1); A.set(B.subarray(0, r * 4), n * 4); this.patchN = n; this.roughN = r; g.bindBuffer(g.ARRAY_BUFFER, this.patchBuf); g.bufferSubData(g.ARRAY_BUFFER, 0, A, 0, (n + r) * 4); }
    this.city.cull(P, cx, cy, cz, old ? .34 : this.lod > 1.3 ? .5 : 1);
    const by = new Map<string, number[]>(), add = (name: string, row: number[]) => { const l = by.get(name); if (l) l.push(...row); else by.set(name, [...row]); }, T = Track.last as unknown as { traffic?: { cars: any[] }; police?: Police }, PY = PERIOD / 64, gx = Math.floor(cx / 64), gy = Math.floor(cy / 64), W = old ? 7 : 12, FAR = old ? 420 : 760, CAR = old ? 24 : 38, night = i.air?.[7] ?? 0; this.lampsNear.length = 0;
    for (let b = -W; b <= W; b++) for (let a = -W; a <= W; a++) for (const o of this.town.groups.get(`${gx + a},${(((gy + b) % PY) + PY) % PY}`) ?? []) { o.home ??= o.y; const y = o.home + Math.floor((gy + b) / PY) * PERIOD, l = Math.hypot(o.x - cx, y - cy); if (l > Math.min(o.far, FAR) || !ball(o.x, y, o.z + 2, o.name.startsWith('sa_') || o.name.startsWith('gas_') ? 26 : o.name === 'lamp' ? 12 : 7)) continue; const car = o.name.startsWith('car'); if (car && l > (old ? 180 : 330)) continue; add(car && l > CAR ? o.name + '_far' : o.name, [o.x, y, o.z, o.yaw, o.flag >= 0 ? 1.25 : o.size, o.pitch, 0, o.kind, ...o.tint, 1]); if (l < 50 && /^car[0-3]$/.test(o.name)) add('tplate' + o.name[3] + (o.name[3] === '1' || Math.round(o.x * 7) & 1 ? 'b' : ''), [o.x, y, o.z, o.yaw, o.size, o.pitch, 0, 6, 1, 1, 1, 1]); if (night > .3 && l < 420) { if (o.name === 'lamp') { const q = Math.cos(o.yaw) * 2.1, w = Math.sin(o.yaw) * 2.1; this.lampsNear.push([o.x + q, y - w, o.z + 9.7, 1], [o.x - q, y + w, o.z + 9.7, 1]); } else if (o.name === 'flood') this.lampsNear.push([o.x, y, o.z + 10.4, 2]); } }
    const on = night > .25 || i.rain > .5 ? .5 : 0; for (const c of T.traffic?.cars ?? []) { const l = Math.hypot(c.x - cx, c.y - cy); if (l > (old ? 420 : 700) || !ball(c.x, c.y, c.z, 10)) continue; if (c.cop === 1 && patrols) { const row = [c.x, c.y, c.z, c.side + c.yaw, 1, c.pitch, c.braking ? 1 : on, 8, .78, .78, .77, 1 + pack(c.crush)]; add(l > (old ? 30 : 60) ? 'car1_far' : 'car1', row); if (l < 80) add('tplate1', row); row[6] = 0; row[7] = 9; add('beacon', row); continue; } add(`car${c.model}${l > (old ? 26 : 45) ? '_far' : ''}`, [c.x, c.y, c.z, c.side + c.yaw, 1, c.pitch, c.braking ? 1 : on, c.model === 4 ? 4 : 6, ...TINTS[c.tint], 1 + pack(c.crush)]); if (l < 80 && c.model < 4) add('tplate' + c.model + (c.model === 1 || c.tint & 1 ? 'b' : ''), [c.x, c.y, c.z, c.side + c.yaw, 1, c.pitch, 0, 6, 1, 1, 1, 1 + pack(c.crush)]); }
    { const D = this.duel, bar = (x: number, y: number, z: number, h: number, p: number, lit: boolean) => add('topbar', [x, y, z, h, 1, p, lit ? 1 : 0, 9, 1, 1, 1, 1]); if (D) { for (const c of D.cars) { if (!c.on) continue; const l = Math.hypot(c.x - cx, c.y - cy); if (l > 900 || !ball(c.x, c.y, c.z, 10)) continue; const cop = c.who.team === 'cop', whole = this.whole.has(c.n), hex = (cop ? COLORS[0] : COLORS.find(q => q.id === c.who.color) ?? COLORS[0]).hex, row = [c.x, c.y, c.z, c.side, 1, c.pitch, c.braking ? 1 : on, cop ? 8 : 6, ...[1, 3, 5].map(k => (parseInt(hex.slice(k, k + 2), 16) / 255) ** 2.2), 1]; add((whole ? 'shade:' : '') + (cop ? 'car1' : 'car0') + (l > 60 && !whole ? '_far' : ''), row); if (cop) { const [x, y, z] = whole ? Guests.bar(c) : [c.x, c.y, c.z + 1.98]; bar(x, y, z, c.side, c.pitch, c.siren && c.wear < 1); } }
      if (D.team === 'cop' && !i.seat) { const m = i.car, q = roofAt(VEHICLE, -.1) - .02, s = i.state; if (s) bar(m[12] + m[8] * q, m[13] + m[9] * q, m[14] + m[10] * q, s.yaw, s.pitch, D.siren); } } }
    const po = T.police; if (po) for (const c of po.cars) { if (!c.on) continue; const l = Math.hypot(c.x - cx, c.y - cy); if (l > 800 || !ball(c.x, c.y, c.z, 10)) continue; const row = [c.x, c.y, c.z, c.side + c.yaw, 1, c.pitch, c.braking ? 1 : on, 8, .78, .78, .77, 1 + pack(c.crush)]; if (c.look) { row[7] = 6; [row[8], row[9], row[10]] = TINTS[c.look - 1]; add(l > 60 ? 'car0_far' : 'car0', row); if (l < 80) add('tplate0', row); if (c.siren) { row[6] = c.wear < 1 ? 1 : .4; row[7] = 9; add('covert', row); } continue; } add(l > 60 ? 'car1_far' : 'car1', row); if (l < 80) add('tplate1', row); row[6] = c.siren ? c.wear < 1 ? 1 : .4 : 0; row[7] = 9; add('beacon', row); }
    if (po) for (const o of po.props) { const l = Math.hypot(o.x - cx, o.y - cy); if (l > (o.kind === 1 ? 200 : 500) || !ball(o.x, o.y, o.z, 3)) continue; add(PROPS[o.kind], [o.x, o.y, o.z, o.yaw, 1, o.tip, 0, 3, .6, .6, .6, 1]); }
    { const w = this.streets, far = old ? 190 : this.lod > 1.3 ? 300 : 480, turn0 = Math.floor(cy / PERIOD) * PERIOD, R = Math.ceil(far / 64), hy = Math.floor((cy - turn0) / 64); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const turn = turn0 + Math.floor((hy + b) / PY) * PERIOD; for (const t of w.boxes.get((gx + a) * 4096 + (((hy + b) % PY) + PY) % PY) ?? []) { const y = t.y + turn; if (Math.hypot(t.x - cx, y - cy) > far || !ball(t.x, y, t.z + 4 * t.size, 6.5 * t.size)) continue; add(TREE_NAMES[t.kind], [t.x, y, t.z, t.yaw, t.size, 0, 0, 7, 0, 0, 0, 1]); } } }
    let k = 0; this.lists = []; for (const [name, rows] of by) { const only = name.startsWith('shade:'), it = this.items[only ? name.slice(6) : name], c = Math.min(rows.length / 12, THINGS - k); if (!it || c <= 0) continue; this.rows.set(rows.length > c * 12 ? rows.slice(0, c * 12) : rows, k * 12); this.lists.push({ it, from: k, n: c, car: only || /^car/.test(name), only }); k += c; } g.bindBuffer(g.ARRAY_BUFFER, this.inst); g.bufferSubData(g.ARRAY_BUFFER, 0, this.rows, 0, k * 12);
  }
  private drawThings(p: Program, cars: boolean) { const g = this.g; g.useProgram(p.p); g.bindVertexArray(this.things); g.bindBuffer(g.ARRAY_BUFFER, this.inst); for (const l of this.lists) { if (cars ? !l.car : l.only) continue; for (const k of [4, 5, 6]) g.vertexAttribPointer(k, 4, g.FLOAT, false, 48, l.from * 48 + (k - 4) * 16); g.drawElementsInstanced(g.TRIANGLES, l.it[1], g.UNSIGNED_INT, l.it[0] * 4, l.n); this.count.calls++; this.count.tris += l.it[1] / 3 * l.n; } }

  // ---------------------------------------------------------------- صورة وحدة
  private sky = { top: DAY.top, mid: DAY.mid, low: DAY.low, cloud: DAY.cloud, disc: DAY.disc, lit: DAY.lit, dim: DAY.dim, stars: 0, clouds: .2, r: .0009, fog: .0004, fogc: DAY.low };
  private paint(i: FrameInput) {
    const A = i.air ?? [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0], cloud = A[3], night = A[7], dust = A[11], z = i.sunDir[2], gold = Math.max(0, Math.min(1, (.62 - z) / .32)) * (1 - night), dusk = Math.max(0, Math.min(1, (.26 - z) / .12)) * (1 - night), S = this.sky, G = (k: 'top' | 'mid' | 'low' | 'cloud' | 'disc' | 'lit' | 'dim') => mix(mix(DAY[k], SUNSET[k], gold), DARKNESS[k], night); S.top = mix(G('top'), hex('#3b1f63'), dusk * .6); S.mid = mix(G('mid'), hex('#c2466f'), dusk * .7); S.low = mix(G('low'), hex('#ff7a4d'), dusk * .7); S.cloud = G('cloud'); S.disc = G('disc'); S.lit = G('lit'); S.dim = G('dim'); if (dusk > 0) S.lit = mix(S.lit, [.86, .62, .62], dusk * .7);
    const l = (S.low[0] + S.low[1] + S.low[2]) / 3, gray: V3 = [l * .80, l * .84, l * .92], sand: V3 = mix(hex('#e8ae66'), hex('#4a3a3c'), night); S.top = mix(mix(S.top, mix(gray, [.35, .40, .52], .45), cloud * .8), sand, dust * .9); S.mid = mix(mix(S.mid, mix(gray, [.35, .40, .52], .2), cloud * .8), sand, dust * .92); S.low = mix(mix(S.low, gray, cloud * .75), sand, dust * .95); S.cloud = mix(S.cloud, mix(gray, [1, 1, 1], .2), cloud * .6); S.lit = mix(S.lit, [S.lit[0] * .86, S.lit[1] * .88, S.lit[2] * .95], cloud * .8); S.dim = mix(S.dim, [S.lit[0] * .80, S.lit[1] * .80, S.lit[2] * .88], Math.max(cloud * .7, dust * .5)); S.stars = night * (1 - cloud); S.clouds = Math.min(1, .28 + cloud * .8) * (1 - dust); S.r = (night > .5 ? .0011 : .0010 + .0022 * gold) * (1 - Math.max(cloud * .9, dust)); S.fog = .00030 * Math.max(.7, Math.min(60, i.fog)) ** .92; S.fogc = S.low; return { gold, night, dust };
  }
  draw(m: Moment, _hud: HudState, st: Settings, time: number, dt: number, calm = false): FrameInput {
    const g = this.g, i = this.frame.build(m, st, time, dt, this.aspect, this.lod, calm), c = i.camera, n = i.seat ? .05 : Math.max(.12, i.near ?? .25), X = i.tanX, Y = i.tanY, F = this.F, look = this.paint(i), S = this.sky; const showroom = _hud.phase === 'menu' && this.roof;
    if (showroom) {
      S.lit = [1.15, .98, .86];
      S.dim = [.65, .53, .70];
      S.fog = 0;
    }
    this.R.input = i; this.count.tris = this.count.calls = 0;
    // مصفوفة العدسة بالنسبة للكاميرا، وعمقها بلا نهاية: 1 − العمق = near / المسافة
    for (let k = 0; k < 3; k++) { const r = c[k] / X, u = c[4 + k] / Y, b = c[8 + k]; F[k * 4] = r; F[k * 4 + 1] = u; F[k * 4 + 2] = b * -1 * -1; F[k * 4 + 3] = -b; F[k * 4 + 2] = -b; } F[12] = F[13] = 0; F[14] = -2 * n; F[15] = 0;
    const P = this.planes; [[1, 0], [-1, 0], [1, 1], [-1, 1]].forEach(([s, a], k) => { let l = 0; for (let q = 0; q < 3; q++) { P[k * 4 + q] = F[q * 4 + 3] + s * F[q * 4 + a]; l += P[k * 4 + q] ** 2; } l = Math.sqrt(l); for (let q = 0; q < 3; q++) P[k * 4 + q] /= l; P[k * 4 + 3] = 0; }); for (let q = 0; q < 3; q++) P[16 + q] = -c[8 + q]; P[19] = 0;
    const body = i.car, s = i.state, w = s?.wheels, up = [body[8], body[9], body[10]]; let gz = 0, gn = 0; if (w) for (const q of w) if (q.contact) { gz += up[0] * q.x + up[1] * q.y + up[2] * q.z; gn++; } let plane = [0, 0, 1, -((this.track as unknown as World).ground?.(body[12], body[13]) ?? body[14])]; if (gn > 1 && up[2] > .7) plane = [up[0], up[1], up[2], -gz / gn]; const shade = showroom ? 1 : i.shade?.[0] ?? 1;
    const sc = Math.max(1, this.R.rh / 430), put = (o: number, a: readonly number[]) => F.set(a, 16 + o * 4); put(0, [c[12], c[13], c[14], time % 3600]); put(1, showroom ? [-.46, .62, .635, 1] : [...i.sunDir, look.gold]); put(2, [...S.lit, showroom ? 0 : look.night]); put(3, [...S.dim, showroom ? 0 : A(i, 10)]); put(4, [...S.fogc, S.fog]); put(5, [body[12], body[13], body[14], (i.lamps?.head ?? 0) * Math.max(look.night, i.rain * .5)]); put(6, [body[0], body[1], body[2], sc]); put(7, [body[4], body[5], body[6], look.dust]); put(8, shade < .3 ? [0, 0, 1, 1e9] : plane); g.bindBuffer(g.UNIFORM_BUFFER, this.ubo); g.bufferSubData(g.UNIFORM_BUFFER, 0, F);
    this.hero.show = showroom;
    this.hero.prepare(i);
    if (!showroom) {
      this.whole = this.guests.prepare(i, this.duel, (x, y, z, r) => { for (let o = 0; o < 20; o += 4) if (P[o] * (x - c[12]) + P[o + 1] * (y - c[13]) + P[o + 2] * (z - c[14]) + P[o + 3] < -r) return false; return true; });
      this.cull(i);
      this.puffs.update(i, c[12] > 1800 ? [.97, .66, .40] : [.93, .84, .66], this.lampsNear);
      this.marks.update(i);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, this.fbo); g.viewport(0, 0, this.R.rw, this.R.rh); const BOTH = [g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1], ONE = [g.COLOR_ATTACHMENT0, g.NONE]; g.drawBuffers(BOTH); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.CULL_FACE); g.disable(g.STENCIL_TEST); g.stencilMask(255); g.clearBufferfv(g.COLOR, 0, showroom ? [1, 1, 1, 0] : [...S.low, 0]); g.clearBufferfv(g.COLOR, 1, [.5, .5, .5, 0]); g.clearBufferfi(g.DEPTH_STENCIL, 0, 1, 0);
    // الأقرب أول: السيارة، ثم الأشياء، ثم المباني والأرض
    this.hero.body(this.P.car, i, 'solid'); this.hero.driver(this.P.man, i); this.hero.wheel(this.P.car, i, this.things, this.items.rim);
    if (!showroom) {
      this.guests.solid(this.P.car, this.P.man, this.things, this.items.rim);
      this.drawThings(this.P.thing, false);
      g.useProgram(this.P.house.p); this.count.tris += this.city.draw(this.P.house.u.tile);
      const tile = Math.floor(c[13] / PERIOD); for (const [p, a, cnt] of [[this.P.road, this.band, this.bandN], [this.P.bowl, this.bowl, this.bowlN]] as const) { g.useProgram(p.p); g.bindVertexArray(a); for (let k = -1; k < 2; k++) { const y0 = (tile + k) * PERIOD, near = Math.max(0, y0 - c[13], c[13] - y0 - PERIOD); if (near > 4000) continue; g.uniform1f(p.u.turn, y0); if (a === this.bowl) { if (Math.abs(y0 + RING - c[13]) < 4000 + BOWL_L) g.drawElements(g.TRIANGLES, cnt, g.UNSIGNED_INT, 0); continue; } /* المقطع القريب من الشريط بس */ const per = 12, rows = cnt / per, r0 = Math.max(0, Math.floor((c[13] - 3500 - y0) / 4)), r1 = Math.min(rows, Math.ceil((c[13] + 3500 - y0) / 4)); if (r1 > r0) g.drawElements(g.TRIANGLES, (r1 - r0) * per, g.UNSIGNED_INT, r0 * per * 4); } }
      // المدينة أرضها مستوية: قطع بخانات قليلة تعطي نفس الصورة بالضبط. النفود بخاناته كاملة
      const gp = this.P.ground; g.useProgram(gp.p);
      for (const [a, cells, from, count] of [[this.plain, 4, 0, this.patchN], [this.old ? this.half : this.patch, this.old ? 8 : 16, this.patchN, this.roughN]] as const) {
        if (!count) continue;
        g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, this.patchBuf); g.vertexAttribPointer(1, 4, g.FLOAT, false, 16, from * 16);
        g.uniform1f(gp.u.cells, cells); g.drawElementsInstanced(g.TRIANGLES, cells * cells * 6, g.UNSIGNED_INT, 0, count); this.count.tris += cells * cells * 2 * count;
      }
    }
    // ظلال ممدودة على الأرض: لون واحد مهما تراكبت
    g.drawBuffers(ONE); g.depthMask(false); g.enable(g.BLEND); g.blendFuncSeparate(g.DST_COLOR, g.ZERO, g.ZERO, g.ONE); if (!showroom) {
      g.useProgram(this.P.mark.p);
      g.bindVertexArray(this.markVao);
      g.drawArrays(g.TRIANGLES, 0, Marks.N * 24); this.guests.tracks();
    }
    if (S.lit[0] - S.dim[0] > .06) { g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 0, 255); g.stencilOp(g.KEEP, g.KEEP, g.INCR); if (shade >= .3) { this.hero.body(this.P.carFlat, i, 'solid'); if (!this.old) this.hero.driver(this.P.manFlat, i); } if (!showroom) this.drawThings(this.P.flat, true); g.disable(g.STENCIL_TEST); }
    // دخان، ثم زجاج، ثم وهج
    g.disable(g.BLEND); g.depthMask(true); g.drawBuffers(BOTH); const eye = (p: Program) => { g.useProgram(p.p); g.uniform3f(p.u.right, c[0], c[1], c[2]); g.uniform3f(p.u.upw, c[4], c[5], c[6]); }; if (!showroom && this.puffs.n) { eye(this.P.puff); g.bindVertexArray(this.puffVao); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.puffs.n); }
    g.drawBuffers(ONE); g.depthMask(false); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ZERO, g.ONE); if (!i.seat) this.hero.body(this.P.glass, i, 'glass'); if (!showroom) this.guests.glass(this.P.glass); if (!showroom && this.puffs.glowN) { g.blendFuncSeparate(g.ONE, g.ONE_MINUS_SRC_ALPHA, g.ZERO, g.ONE); eye(this.P.glow); g.bindVertexArray(this.glowVao); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.puffs.glowN); }
    // الحبر والسماء
    g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.depthMask(true); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.width, this.height); const q = this.P.final, u = q.u, fast = i.seat ? 0 : Math.max(0, Math.min(1, (Math.abs(i.speed) - 31) / 18)), style = reel.live ? reel.style.fx : {}; g.useProgram(q.p); g.uniform4f(u.lens, X, Y, n, showroom ? 1 : 0); g.uniform3f(u.right, c[0], c[1], c[2]); g.uniform3f(u.upw, c[4], c[5], c[6]); g.uniform3f(u.back, c[8], c[9], c[10]); g.uniform4f(u.sky0, ...S.top, S.clouds); g.uniform3f(u.mid, ...S.mid); g.uniform1f(u.warm, WARM); g.uniform3f(u.pen, PEN[0], PEN[1], PEN[2]); g.uniform4f(u.sky1, ...S.low, S.stars); g.uniform4f(u.sky2, ...S.cloud, S.r); g.uniform4f(u.fx, sc, showroom ? 0 : i.rain, fast, style.bars ? 1 : 0); g.uniform4f(u.look, ...S.disc, style.mono ? 1 : 0); g.uniform2f(u.size, this.R.rw, this.R.rh); g.bindVertexArray(this.empty); g.drawArrays(g.TRIANGLES, 0, 3); g.bindVertexArray(null); return i;
  }
  restart(_g: Moment) { this.puffs?.clear(); }
  get wiperPhase(): number | undefined { return undefined; }
  /** لما يخلص معالج الرسوم من كل اللي أرسلناه */
  done(): Promise<void> { const g = this.g, s = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); return new Promise(ok => { const look = () => { if (!s) return ok(); const r = g.clientWaitSync(s, 0, 0); if (r === g.TIMEOUT_EXPIRED) setTimeout(look, 1); else { g.deleteSync(s); ok(); } }; look(); }); }
}
const A = (i: FrameInput, k: number) => i.air?.[k] ?? 0;
