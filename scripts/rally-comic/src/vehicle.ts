import { otherHead } from './driver_look.ts';
/** السيارات ومقاساتها. كل ما يعتمد على شكل السيارة (العجلات، الظل، الرذاذ، المصابيح، التصادم، الكاميرا) يقرأ من هنا. */
export interface Vehicle {
  id: string; title: string; folder: string; /** كلمة عنها في القائمة */ tag?: string; /** إشارات الفليشر: الأمامية والخلفية */ blink: [[number, number, number], [number, number, number]];
  /** نصف المسافة بين العجلات، ونصف قاعدة العجلات، ونصف قطر الإطار وعرضه، ونصف قطر الجنط */
  half: number; axle: number; tyre: number; width: number; rim: number;
  /** صندوق الهيكل: المقدمة والمؤخرة ونصف العرض، وارتفاع الأرضية والكتف ومقدمة الكبوت والسقف */
  nose: number; tail: number; side: number; floor: number; shoulder: number; front: number; back: number; roof: number;
  /** الكبينة من الأمام والخلف */
  cabFront: number; cabBack: number;
  /** المصباح الأمامي x y z ونصف حجمه، والخلفي، والعادم */
  lamp: [number, number, number]; lens: [number, number]; rear: [number, number, number]; exhaust: [number, number, number];
  /** مكان السائق بالنسبة لسيارة الرالي */
  driver: [number, number, number]; cage: boolean; damage: boolean;
  /** نقاط الهيكل التي تلمس الأرض */
  points: number[]; hull: number[][];
  /** بعد الكاميرا الخلفية وارتفاعها */
  chase: number; high: number; bonnet: [number, number, number];
  /** اللوحة الأمامية والخلفية: بعدها عن الوسط، ارتفاعها، وميلها للخلف */ plate: ([number, number, number] | [number, number, number, number])[];
  /** زجاجها معتم: لا سائق ولا مقصورة */ closed: boolean; drive: Drive;
}
/** أرقام القيادة لكل سيارة: الوزن والقوة بالنسبة لسيارة الرالي الأصلية، ارتفاع مركز الثقل، مقاومة الهواء، وأعلى سرعة لكل قير */
interface Drive { heavy: number; power: number; cg: number; drag: number; top: number[]; brake: number; /** ميلان الهيكل: أقل = أقسى */ soft: number }
interface Shape extends Omit<Vehicle, 'points' | 'chase' | 'high' | 'bonnet' | 'cage' | 'damage' | 'drive' | 'closed'> { drive: Drive; closed?: boolean; chase?: number; high?: number; bonnet?: [number, number, number] }
/** نقاط التصادم تُحسب من المقاسات */
const car = (q: Shape): Vehicle => { const { side: w, nose, tail, floor: f, roof: r, shoulder: h, axle: a, cabFront: cf, cabBack: cb } = q, x = w * .87; return { chase: 1.17, high: .30, bonnet: [0, .55, .50], cage: false, damage: false, closed: false, ...q, points: [-x, nose, .62, x, nose, .62, -x, tail, .68, x, tail, .68, -w * .94, .75, f, w * .94, .75, f, -w * .94, -.45, f, w * .94, -.45, f, 0, a * .95, f * .8, 0, -a * .92, f * .8, -w * .70, cf - .4, r - .05, w * .70, cf - .4, r - .05, -w * .70, cb + .1, r - .03, w * .70, cb + .1, r - .03, -w, a, h - .1, w, a, h - .1, -w, tail + .4, h, w, tail + .4, h] }; };
export const VEHICLES: Vehicle[] = [
  car({ id: 'shas', blink: [[.80, 2.16, .95], [.67, -2.80, .82]], tag: 'ملك التطعيس', plate: [[2.445, .63, 0], [-2.835, .80, 0]], title: 'شاص', folder: 'j79', half: .772, axle: 1.601, tyre: .405, width: .25, rim: .215, nose: 2.42, tail: -2.80, side: .90, floor: .42, shoulder: 1.26, front: 1.18, back: 1.22, roof: 2.03, cabFront: .95, cabBack: -.60, lamp: [.624, 2.24, .996], lens: [.10, .10], rear: [.544, -2.80, .816], exhaust: [.62, -2.55, .42], driver: [-.045, .306, .46], hull: [[2.42, .95], [2.15, 1.27], [1.0, 1.40], [.50, 1.98], [-.50, 2.03], [-.62, 1.26], [-2.82, 1.24]], drive: { heavy: 1.62, power: 1.50, cg: .62, drag: .72, top: [11.5, 18.5, 27, 37, 48, 61], brake: 1, soft: 1 } }),
  car({ id: 'lj70', blink: [[.80, 1.68, .98], [.705, -2.07, .60]], tag: 'يمشي على كفرين', plate: [[1.905, .58, 0], [-2.022, .793, 0, -.459]], title: 'ربع', folder: 'lj70', half: .781, axle: 1.155, tyre: .433, width: .27, rim: .263, nose: 1.89, tail: -2.12, side: .92, floor: .46, shoulder: 1.27, front: 1.12, back: 1.82, roof: 1.95, cabFront: .45, cabBack: -1.86, lamp: [.529, 1.66, .982], lens: [.11, .11], rear: [.83, -1.93, .92], exhaust: [.55, -1.95, .42], driver: [-.045, -.234, .37], hull: [[1.88, .90], [1.74, 1.16], [.50, 1.33], [0, 1.88], [-1.60, 1.95], [-1.86, 1.85], [-2.12, 1.10]], drive: { heavy: 1.42, power: 1.42, cg: .62, drag: .70, top: [11, 18, 26.5, 36.5, 47.5, 59], brake: 1, soft: 1 } }),
  car({ id: 'hilux83', blink: [[.84, 2.06, .90], [.72, -2.57, 1.16]], tag: 'قديم وما يموت', plate: [[2.160, .70, 0], [-2.640, .87, 0]], title: 'هايلكس 83', folder: 'hilux83', half: .885, axle: 1.435, tyre: .365, width: .27, rim: .20, nose: 2.14, tail: -2.62, side: .93, floor: .46, shoulder: 1.18, front: 1.08, back: 1.20, roof: 1.80, cabFront: .95, cabBack: -.38, lamp: [.637, 2.085, .894], lens: [.12, .09], rear: [.72, -2.53, 1.07], exhaust: [.55, -2.40, .45], driver: [-.005, .500, .312], hull: [[2.14, .92], [1.95, 1.08], [.95, 1.20], [.50, 1.74], [-.32, 1.82], [-.38, 1.20], [-2.62, 1.22]], drive: { heavy: 1.28, power: 1.22, cg: .60, drag: .70, top: [11, 18, 26.5, 36, 46.5, 57], brake: .96, soft: 1.05 } }),
  car({ id: 'hilux09', blink: [[.78, 2.06, .97], [.735, -2.64, .985]], tag: 'راعي الحمولة', plate: [[2.410, .47, 0], [-2.797, .775, 0]], title: 'هايلكس غمارة', folder: 'hilux09', half: .747, axle: 1.543, tyre: .364, width: .24, rim: .21, nose: 2.40, tail: -2.72, side: .90, floor: .32, shoulder: 1.12, front: 1.05, back: 1.16, roof: 1.74, cabFront: 1.05, cabBack: -.42, lamp: [.62, 2.10, .93], lens: [.16, .10], rear: [.735, -2.54, 1.007], exhaust: [.55, -2.5, .36], driver: [.015, .481, .269], hull: [[2.40, .85], [2.15, 1.10], [1.0, 1.24], [.50, 1.68], [-.36, 1.74], [-.42, 1.16], [-2.74, 1.18]], drive: { heavy: 1.34, power: 1.45, cg: .57, drag: .64, top: [11.5, 19, 28, 38.5, 50, 62], brake: 1, soft: 1 } }),
  car({ id: 'lexus', blink: [[.80, 2.06, 1.10], [.80, -2.50, 1.24]], tag: 'الأسرع على الخط', plate: [[2.458, .70, 0], [-2.625, 1.0, 0]], title: 'لكزس LX600', folder: 'lexus', half: .835, axle: 1.418, tyre: .418, width: .29, rim: .30, nose: 2.42, tail: -2.62, side: .985, floor: .36, shoulder: 1.18, front: 1.06, back: 1.80, roof: 1.88, cabFront: 1.15, cabBack: -2.45, lamp: [.653, 2.14, 1.06], lens: [.17, .05], rear: [.65, -2.50, 1.22], exhaust: [.62, -2.55, .40], driver: [-.030, .285, .345], hull: [[2.42, .95], [2.15, 1.21], [1.15, 1.31], [.30, 1.80], [-1.60, 1.88], [-2.35, 1.80], [-2.64, 1.15]], drive: { heavy: 1.80, power: 2.35, cg: .60, drag: .70, top: [13, 20.5, 30, 41, 53, 66], brake: 1.12, soft: .92 } }),
  car({ id: 'landcruiser', blink: [[.86, 2.05, .97], [.86, -2.40, 1.15]], tag: 'سيد البر', plate: [[2.372, .69, 0], [-2.535, .92, 0]], title: 'لاندكروزر', folder: 'landcruiser', half: .81, axle: 1.428, tyre: .41, width: .27, rim: .29, nose: 2.36, tail: -2.58, side: .955, floor: .36, shoulder: 1.17, front: 1.05, back: 1.78, roof: 1.87, cabFront: 1.10, cabBack: -2.40, lamp: [.735, 2.11, .975], lens: [.15, .07], rear: [.765, -2.36, 1.14], exhaust: [.62, -2.5, .40], driver: [-.020, .270, .345], hull: [[2.36, .95], [2.10, 1.19], [1.15, 1.29], [.24, 1.78], [-1.60, 1.86], [-2.32, 1.80], [-2.60, 1.15]], drive: { heavy: 1.75, power: 2.05, cg: .61, drag: .72, top: [12.5, 19.5, 28.5, 39, 51, 64], brake: 1.08, soft: .96 } }),
  car({ id: 'gmc', blink: [[.80, 2.36, .79], [.97, -2.88, .90]], tag: 'كلاسيك وما يخذلك', plate: [[2.468, .52, 0], [-2.94, .52, 0]], title: 'جمس حوض', folder: 'gmc', half: .887, axle: 1.622, tyre: .388, width: .29, rim: .20, nose: 2.42, tail: -2.88, side: 1.05, floor: .40, shoulder: 1.20, front: 1.18, back: 1.20, roof: 1.81, cabFront: 1.10, cabBack: -.42, lamp: [.80, 2.29, .913], lens: [.09, .09], rear: [.97, -2.82, .90], exhaust: [.75, -2.6, .38], driver: [.005, .448, .337], hull: [[2.42, .90], [2.20, 1.21], [1.05, 1.28], [.45, 1.77], [-.35, 1.81], [-.45, 1.21], [-2.90, 1.21]], chase: 1.20, high: .32, bonnet: [0, .55, .56], drive: { heavy: 1.85, power: 2.45, cg: .64, drag: .78, top: [12.5, 20, 29.5, 40, 52, 65], brake: 1.1, soft: .95 } }),
  car({ id: 'sierra', blink: [[.98, 2.02, 1.12], [1.02, -2.70, 1.32]], tag: 'هيبة الخط', plate: [[2.415, .66, 0], [-2.83, .70, 0]], title: 'جمس سييرا', folder: 'sierra', half: .979, axle: 1.527, tyre: .473, width: .33, rim: .28, nose: 2.38, tail: -2.79, side: 1.12, floor: .50, shoulder: 1.48, front: 1.42, back: 1.55, roof: 2.12, cabFront: 1.15, cabBack: -.46, lamp: [.90, 2.16, 1.18], lens: [.12, .16], rear: [1.01, -2.66, 1.32], exhaust: [.80, -2.55, .50], driver: [-.06, .36, .52], hull: [[2.38, 1.10], [2.10, 1.55], [1.10, 1.66], [.55, 2.04], [-.40, 2.12], [-.50, 1.55], [-2.79, 1.55]], chase: 1.28, high: .45, bonnet: [0, .55, .82], drive: { heavy: 1.85, power: 2.45, cg: .72, drag: .78, top: [12.5, 20, 29.5, 40, 52, 65], brake: 1.1, soft: .95 } }),
];
const KEY = 'aboden.rally.car';
function pick(): Vehicle { let id: string | null = null; try { id = new URLSearchParams(location.search).get('v') ?? localStorage.getItem(KEY); } catch { /* خارج المتصفح */ } id ??= (globalThis as { __car?: string }).__car ?? null; return VEHICLES.find(q => q.id === id) ?? VEHICLES[0]; }
/** السيارة الحالية: نفس الكائن دائمًا، وتتبدل أرقامه لحظة التبديل بدون إعادة فتح الصفحة */
export const VEHICLE: Vehicle = { ...pick() };
const after: (() => void)[] = [];
/** ما يُحسب من مقاسات السيارة يُعاد حسابه هنا عند كل تبديل */
export function onVehicle(f: () => void) { after.push(f); f(); }
export function useVehicle(id: string) { const q = VEHICLES.find(v => v.id === id) ?? VEHICLES[0]; Object.assign(VEHICLE, q); try { localStorage.setItem(KEY, q.id); } catch { /* نافذة خاصة */ } for (const f of after) f(); }
/** يحسب بمقاسات سيارة ثانية ثم يرجع. ما يغير سيارة اللاعب */
export function withVehicle(v: Vehicle, f: () => void) { const own = { ...VEHICLE }; Object.assign(VEHICLE, v); try { f(); } finally { Object.assign(VEHICLE, own); } }
/** ارتفاع السقف عند y */ export function roofAt(v: Vehicle, y: number) { const L = v.hull; for (let i = 1; i < L.length; i++) if (y <= L[i - 1][0] && y >= L[i][0]) return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * (L[i - 1][0] - y) / Math.max(L[i - 1][0] - L[i][0], 1e-3); return v.roof; }
/** ملفات السيارات الثانية لا تُحمّل حتى يختارها اللاعب */
export const otherCar = (path: string) => path.startsWith('shas/') || otherHead(path) || VEHICLES.some(q => q.folder !== VEHICLE.folder && path.startsWith(q.folder + '/'));

/** نفس المقاسات لبرامج معالج الرسوم: آخر سبعة أسطر من Frame، وكل CAR_X في الكود يصير مكانه فيها */
export function vehicleDims(o: Float32Array, at: number) { const v = VEHICLE; o.set([v.half, v.axle, v.tyre, v.width, v.rim, v.nose, v.tail, v.side, v.floor, v.shoulder, v.front, v.back, v.roof, v.cabFront, v.cabBack, v.lens[0], ...v.lamp, v.lens[1], ...v.rear, 0, ...v.exhaust, 0], at); }
const DIM: Record<string, string> = { HALF: '0].x', AXLE: '0].y', TYRE: '0].z', WIDE: '0].w', RIM: '1].x', NOSE: '1].y', TAIL: '1].z', SIDE: '1].w', FLOOR: '2].x', SHOULDER: '2].y', FRONT: '2].z', BACK: '2].w', ROOF: '3].x', CAB_FRONT: '3].y', CAB_BACK: '3].z', LAMP: '4].xyz', REAR: '5].xyz', EXHAUST: '6].xyz' };
export function liveSizes(code: string): string {
  code = code.replace(/\bCAR_LENS\b/g, 'vec2f(F.dim[3].w, F.dim[4].w)').replace(/\bCAR_([A-Z_]+)\b/g, (all, k: string) => DIM[k] ? 'F.dim[' + DIM[k] : all);
  // ثابت محسوب من مقاس السيارة: يُكتب مكان اسمه
  for (;;) { const m = /\bconst (\w+) = ([^;]*F\.dim\[[^;]*);/.exec(code); if (!m) return code; code = (code.slice(0, m.index) + code.slice(m.index + m[0].length)).replace(new RegExp(`\\b${m[1]}\\b`, 'g'), `(${m[2]})`); }
}
