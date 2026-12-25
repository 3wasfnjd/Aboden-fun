import { otherHead } from './driver_look.ts';
/** السيارات ومقاساتها. كل ما يعتمد على شكل السيارة (العجلات، الظل، الرذاذ، المصابيح، التصادم، الكاميرا) يقرأ من هنا. */
export interface Vehicle {
  id: string; title: string; folder: string;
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
  /** بعد الكاميرا الخلفية وارتفاعها، وكاميرا الكبوت */
  chase: number; high: number; bonnet: [number, number, number];
  /** زجاجها معتم: لا سائق ولا مقصورة */ closed: boolean; drive: Drive;
}
/** أرقام القيادة لكل سيارة: الوزن والقوة بالنسبة لسيارة الرالي الأصلية، ارتفاع مركز الثقل، مقاومة الهواء، وأعلى سرعة لكل قير */
interface Drive { heavy: number; power: number; cg: number; drag: number; top: number[]; brake: number; /** ميلان الهيكل: أقل = أقسى */ soft: number }
interface Shape extends Omit<Vehicle, 'points' | 'chase' | 'high' | 'bonnet' | 'cage' | 'damage' | 'drive' | 'closed'> { drive: Drive; closed?: boolean; chase?: number; high?: number; bonnet?: [number, number, number] }
/** نقاط التصادم تُحسب من المقاسات */
const car = (q: Shape): Vehicle => { const { side: w, nose, tail, floor: f, roof: r, shoulder: h, axle: a, cabFront: cf, cabBack: cb } = q, x = w * .87; return { chase: 1.17, high: .30, bonnet: [0, .55, .50], cage: false, damage: false, closed: false, ...q, points: [-x, nose, .62, x, nose, .62, -x, tail, .68, x, tail, .68, -w * .94, .75, f, w * .94, .75, f, -w * .94, -.45, f, w * .94, -.45, f, 0, a * .95, f * .8, 0, -a * .92, f * .8, -w * .70, cf - .4, r - .05, w * .70, cf - .4, r - .05, -w * .70, cb + .1, r - .03, w * .70, cb + .1, r - .03, -w, a, h - .1, w, a, h - .1, -w, tail + .4, h, w, tail + .4, h] }; };
export const VEHICLES: Vehicle[] = [
  car({ id: 'shas', title: 'شاص', folder: 'j79', half: .772, axle: 1.601, tyre: .405, width: .25, rim: .215, nose: 2.42, tail: -2.80, side: .90, floor: .42, shoulder: 1.26, front: 1.18, back: 1.22, roof: 2.03, cabFront: .95, cabBack: -.60, lamp: [.624, 2.24, .996], lens: [.10, .10], rear: [.544, -2.80, .816], exhaust: [.62, -2.55, .42], driver: [-.045, .306, .46], hull: [[2.42, .95], [2.15, 1.27], [1.0, 1.40], [.50, 1.98], [-.50, 2.03], [-.62, 1.26], [-2.82, 1.24]], drive: { heavy: 1.62, power: 1.50, cg: .62, drag: .72, top: [11.5, 18.5, 27, 37, 48, 61], brake: 1, soft: 1 } }),
  car({ id: 'lexus', title: 'لكزس LX600', folder: 'lexus', half: .835, axle: 1.418, tyre: .418, width: .29, rim: .30, nose: 2.42, tail: -2.62, side: .985, floor: .36, shoulder: 1.18, front: 1.06, back: 1.80, roof: 1.88, cabFront: 1.15, cabBack: -2.45, lamp: [.653, 2.14, 1.06], lens: [.17, .05], rear: [.65, -2.50, 1.22], exhaust: [.62, -2.55, .40], driver: [-.030, .285, .345], hull: [[2.42, .95], [2.15, 1.21], [1.15, 1.31], [.30, 1.80], [-1.60, 1.88], [-2.35, 1.80], [-2.64, 1.15]], drive: { heavy: 1.80, power: 2.35, cg: .60, drag: .70, top: [13, 20.5, 30, 41, 53, 66], brake: 1.12, soft: .92 } }),
  car({ id: 'landcruiser', title: 'لاندكروزر', folder: 'landcruiser', half: .81, axle: 1.428, tyre: .41, width: .27, rim: .29, nose: 2.36, tail: -2.58, side: .955, floor: .36, shoulder: 1.17, front: 1.05, back: 1.78, roof: 1.87, cabFront: 1.10, cabBack: -2.40, lamp: [.72, 2.13, .95], lens: [.15, .07], rear: [.745, -2.40, 1.05], exhaust: [.62, -2.5, .40], driver: [-.020, .270, .345], hull: [[2.36, .95], [2.10, 1.19], [1.15, 1.29], [.24, 1.78], [-1.60, 1.86], [-2.32, 1.80], [-2.60, 1.15]], drive: { heavy: 1.75, power: 2.05, cg: .61, drag: .72, top: [12.5, 19.5, 28.5, 39, 51, 64], brake: 1.08, soft: .96 } }),
  car({ id: 'gmc', title: 'جمس سييرا', folder: 'gmc', half: .987, axle: 1.541, tyre: .477, width: .33, rim: .26, nose: 2.40, tail: -2.80, side: 1.10, floor: .52, shoulder: 1.45, front: 1.40, back: 1.50, roof: 2.16, cabFront: 1.20, cabBack: -.45, lamp: [.80, 2.20, 1.20], lens: [.10, .16], rear: [.92, -2.62, 1.22], exhaust: [.80, -2.55, .50], driver: [0, 0, 0], hull: [[2.40, 1.10], [2.15, 1.57], [1.10, 1.68], [.60, 2.06], [-.36, 2.16], [-.50, 1.55], [-2.80, 1.52]], closed: true, chase: 1.28, high: .45, bonnet: [0, .55, .82], drive: { heavy: 1.85, power: 2.45, cg: .72, drag: .78, top: [12.5, 20, 29.5, 40, 52, 65], brake: 1.1, soft: .95 } }),
  car({ id: 'haval', title: 'هافال H9', folder: 'haval', half: .915, axle: 1.428, tyre: .405, width: .27, rim: .26, nose: 2.33, tail: -2.50, side: 1.05, floor: .38, shoulder: 1.20, front: 1.15, back: 1.85, roof: 1.98, cabFront: 1.05, cabBack: -2.30, lamp: [.80, 2.20, .98], lens: [.10, .10], rear: [.90, -2.30, 1.05], exhaust: [.62, -2.4, .40], driver: [0, 0, 0], hull: [[2.33, 1.0], [2.05, 1.25], [1.10, 1.36], [.55, 1.88], [-1.50, 1.98], [-2.20, 1.90], [-2.52, 1.30]], closed: true, chase: 1.2, high: .34, bonnet: [0, .55, .56], drive: { heavy: 1.68, power: 1.60, cg: .63, drag: .74, top: [11.5, 18.5, 27, 37, 48, 60], brake: 1.02, soft: .98 } }),
];
const KEY = 'aboden.rally.car';
function pick(): Vehicle { let id: string | null = null; try { id = new URLSearchParams(location.search).get('v') ?? localStorage.getItem(KEY); } catch { /* خارج المتصفح */ } id ??= (globalThis as { __car?: string }).__car ?? null; return VEHICLES.find(q => q.id === id) ?? VEHICLES[0]; }
/** السيارة الحالية: نفس الكائن دائمًا، وتتبدل أرقامه لحظة التبديل بدون إعادة فتح الصفحة */
export const VEHICLE: Vehicle = { ...pick() };
const after: (() => void)[] = [];
/** ما يُحسب من مقاسات السيارة يُعاد حسابه هنا عند كل تبديل */
export function onVehicle(f: () => void) { after.push(f); f(); }
export function useVehicle(id: string) { const q = VEHICLES.find(v => v.id === id) ?? VEHICLES[0]; Object.assign(VEHICLE, q); try { localStorage.setItem(KEY, q.id); } catch { /* نافذة خاصة */ } for (const f of after) f(); }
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
