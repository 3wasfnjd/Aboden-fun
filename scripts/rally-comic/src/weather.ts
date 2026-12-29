/** الجو والوقت: صحو وغائم ومطر وغبار وعاصفة، ونهار ومغرب وليل. الفكرة والترتيب من كساب. */
export type Wx = 'clear' | 'cloudy' | 'rain' | 'haze' | 'storm'; export type Hour = 'day' | 'golden' | 'dusk' | 'night';
interface Pick { wx: Wx | 'auto'; hour: Hour | 'auto'; lamps: 'auto' | 'on' | 'off' }
type V3 = [number, number, number];
const KEY = 'aboden.rally.sky'; export const sky: Pick = { wx: 'auto', hour: 'auto', lamps: 'auto' };
try { Object.assign(sky, JSON.parse(localStorage.getItem(KEY) ?? '{}')); const q = new URLSearchParams(location.search); if (q.get('wx')) sky.wx = q.get('wx') as Wx; if (q.get('hour')) sky.hour = q.get('hour') as Hour; } catch { /* خارج المتصفح */ }
/** يزيد مع كل اختيار: اللعبة الموقفة تعيد رسم الصورة */ export const changed = { n: 0 };
export function setSky(o: Partial<Pick>) { changed.n++; Object.assign(sky, o); try { localStorage.setItem(KEY, JSON.stringify(sky)); } catch { /* نافذة خاصة */ } }

/** top/low = لون السماء فوق وعند الأفق، sun = قوة الشمس، glow = وهجها، light = إضاءة الأرض، fog = الضباب، cloud، dust */
interface Look { top: V3; low: V3; sun: number; glow: number; light: number; fog: number; cloud: number; dust: number; rain: number }
const WX: Record<Wx, Look> = {
  clear: { top: [.15, .33, .76], low: [.80, .77, .71], sun: 1, glow: 1, light: 1, fog: 1, cloud: 0, dust: 0, rain: 0 },
  cloudy: { top: [.36, .40, .46], low: [.60, .61, .62], sun: .24, glow: .16, light: .84, fog: 1.8, cloud: 1, dust: 0, rain: 0 },
  rain: { top: [.19, .215, .25], low: [.34, .36, .38], sun: .06, glow: .03, light: .56, fog: 6, cloud: 1, dust: 0, rain: 1 },
  haze: { top: [.50, .42, .31], low: [.72, .56, .38], sun: .5, glow: .5, light: .84, fog: 17, cloud: .25, dust: .35, rain: 0 },
  storm: { top: [.42, .27, .14], low: [.50, .33, .175], sun: .08, glow: .06, light: .58, fog: 62, cloud: 0, dust: 1, rain: 0 } };
/** لون الوقت: يُضرب في السماء، ولون الشمس وقوتها، وارتفاعها بالدرجات */
const HOURS: Record<Hour, { top: V3; low: V3; sun: V3; glow: number; light: number; high: number }> = {
  day: { top: [1, 1, 1], low: [1, 1, 1], sun: [1, 1, 1], glow: 1, light: 1, high: 46 },
  golden: { top: [.80, .68, .62], low: [1.12, .80, .50], sun: [1.0, .66, .34], glow: 1.5, light: .74, high: 17 },
  dusk: { top: [.62, .42, .42], low: [1.0, .56, .33], sun: [.80, .47, .25], glow: 1.1, light: .46, high: 8 },
  night: { top: [.055, .050, .062], low: [.040, .054, .096], sun: [.020, .034, .072], glow: .035, light: .05, high: 34 } };
/** الدورة التلقائية بالثواني */
const DAY: [Hour, number][] = [['day', 270], ['golden', 110], ['dusk', 50], ['night', 180], ['dusk', 40], ['golden', 60]], TURNS: Wx[] = ['clear', 'cloudy', 'rain', 'clear', 'haze', 'clear', 'storm', 'clear'];

/** جو التحدي يغلب اختيارك لين يخلص */ export const over: { wx: Wx | null; hour: Hour | null } = { wx: null, hour: null };
export class Air {
  readonly wx: Record<Wx, number> = { clear: 1, cloudy: 0, rain: 0, haze: 0, storm: 0 }; readonly hour: Record<Hour, number> = { day: 1, golden: 0, dusk: 0, night: 0 };
  readonly top: V3 = [0, 0, 0]; readonly low: V3 = [0, 0, 0]; readonly tint: V3 = [1, 1, 1];
  sun = 1; glow = 1; light = 1; fog = 1; cloud = 0; dust = 0; rain = 0; night = 0; high = 46; /** الأرض مبلولة: تنشف على مهل */ wet = 0; /** أنوار السيارات ٠ … ١ */ lamps = 0; /** نوري أنا */ mine = 0;
  private clock = 0; private at = 0; private next = 100; private was = ''; private seen = 0;
  readonly pick = sky; constructor() { this.step(0, false); }
  /** calm = القائمة: نهار صافي حتى تبان السيارة. quick = اللعبة موقفة والجو يتغير قدامه */
  step(dt: number, calm: boolean, quick = false) {
    if (!calm && !quick) { this.clock += dt; if ((this.next -= dt) < 0) { this.at = (this.at + 1) % TURNS.length; this.next = TURNS[this.at] === 'clear' ? 110 : TURNS[this.at] === 'storm' ? 40 : 70; } }
    let h: Hour = 'day'; { let t = this.clock % 710; for (const [k, l] of DAY) { h = k; if ((t -= l) < 0) break; } } const w: Wx = calm ? 'clear' : over.wx ? over.wx : sky.wx === 'auto' ? TURNS[this.at] : sky.wx; if (calm) h = 'day'; else if (over.hour) h = over.hour; else if (sky.hour !== 'auto') h = sky.hour;
    const key = w + h, first = !this.was || quick && this.seen !== changed.n, asked = quick || first || calm; this.was = key; this.seen = changed.n; const ease = first ? 1 : 1 - Math.exp(-dt / (asked ? .5 : over.wx || over.hour ? 1.2 : 6)); let sw = 0, sh = 0; for (const k in this.wx) sw += this.wx[k as Wx] += ((k === w ? 1 : 0) - this.wx[k as Wx]) * ease; for (const k in this.hour) sh += this.hour[k as Hour] += ((k === h ? 1 : 0) - this.hour[k as Hour]) * ease;
    this.mix(asked ? 2 : .12, asked ? 1.2 : .02, dt, first);
    const on = !calm && (this.light < .5 || this.dust > .3 || this.rain > .5) ? 1 : 0, mine = calm ? 0 : sky.lamps === 'on' ? 1 : sky.lamps === 'off' ? 0 : on, q = first ? 1 : 1 - Math.exp(-dt / .12); this.lamps += (on - this.lamps) * q; this.mine += (mine - this.mine) * q; void sw; void sh;
  }
  /** ألوان الجو وقوته من الأوزان */
  private mix(up: number, down: number, dt: number, first: boolean) {
    let sw = 0, sh = 0; for (const k in this.wx) sw += this.wx[k as Wx]; for (const k in this.hour) sh += this.hour[k as Hour];
    const A = this.top.fill(0) as unknown as V3, B = this.low.fill(0) as unknown as V3, T = this.tint.fill(0) as unknown as V3, a: V3 = [0, 0, 0], b: V3 = [0, 0, 0]; let glow = 0, light = 0; this.high = 0; for (const k in this.hour) { const q = this.hour[k as Hour] / sh, H = HOURS[k as Hour]; glow += H.glow * q; light += H.light * q; this.high += H.high * q; for (let i = 0; i < 3; i++) { a[i] += H.top[i] * q; b[i] += H.low[i] * q; T[i] += H.sun[i] * q; } }
    this.sun = this.fog = this.cloud = this.dust = this.rain = 0; let g = 0, l = 0; for (const k in this.wx) { const q = this.wx[k as Wx] / sw, L = WX[k as Wx]; this.sun += L.sun * q; this.fog += Math.log(L.fog) * q; this.cloud += L.cloud * q; this.dust += L.dust * q; this.rain += L.rain * q; g += L.glow * q; l += L.light * q; for (let i = 0; i < 3; i++) { A[i] += L.top[i] * q; B[i] += L.low[i] * q; } }
    // المغرب مع الغيم رمادي مو برتقالي
    const grey = this.cloud * .7; for (let i = 0; i < 3; i++) { const u = (a[0] + a[1] + a[2]) / 3, v = (b[0] + b[1] + b[2]) / 3; A[i] *= a[i] + (u - a[i]) * grey; B[i] *= b[i] + (v - b[i]) * grey; }
    this.fog = Math.exp(this.fog) * (1 + 3.2 * this.hour.golden / sh + .8 * this.hour.dusk / sh); this.glow = glow * g; this.light = light * l; this.night = Math.min(1, Math.max(0, (.62 - this.light) / .5)); this.wet = this.rain > this.wet ? Math.min(this.rain, this.wet + up * dt) : Math.max(this.rain, this.wet - down * dt); if (first) this.wet = this.rain;
  }
  /** شريط الجو للإعادة: مرتين في الثانية */
  private log: { t: number; a: number[] }[] = []; private now: number[] | null = null;
  private state(extra: number[]) { return [...Object.values(this.wx), ...Object.values(this.hour), this.wet, this.lamps, this.mine, ...extra]; }
  keep(t: number, ...extra: number[]) { const L = this.log; if (L.length && t < L[L.length - 1].t) L.length = 0; if (L.length && t - L[L.length - 1].t < .5) return; L.push({ t, a: this.state(extra) }); if (L.length > 620) L.splice(0, 60); }
  /** جو اللحظة t من الشريط؛ null = يرجع للحظة الحالية. يرجّع الأرقام الزايدة اللي انحفظت معه */
  recall(t: number | null, ...extra: number[]): number[] | null {
    const L = this.log; if (t === null) { const q = this.now; this.now = null; if (q) this.put(q); return q?.slice(12) ?? null; } this.now ??= this.state(extra); if (!L.length) return null; let i = 0, j = L.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (L[m].t <= t) i = m; else j = m; }
    const u = Math.min(Math.max((t - L[i].t) / Math.max(L[j].t - L[i].t, 1e-3), 0), 1), a = L[i].a.map((v, k) => v + (L[j].a[k] - v) * u); this.put(a); return a.slice(12);
  }
  private put(a: number[]) { let n = 0; for (const k in this.wx) this.wx[k as Wx] = a[n++]; for (const k in this.hour) this.hour[k as Hour] = a[n++]; this.mix(0, 0, 0, false); this.wet = a[n++]; this.lamps = a[n++]; this.mine = a[n++]; }
}
