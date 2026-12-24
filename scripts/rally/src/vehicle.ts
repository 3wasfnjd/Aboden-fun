/** السيارة المختارة ومقاساتها. كل ما يعتمد على شكل السيارة (العجلات، الظل، الرذاذ، المصابيح، التصادم، الكاميرا) يقرأ من هنا. تتغير بإعادة فتح الصفحة. */
export type VehicleId = 'shas' | 'rally';
export interface Vehicle {
  id: VehicleId; title: string; folder: string;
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
}
const RALLY: Vehicle = {
  id: 'rally', title: 'سيارة الرالي', folder: 'car', half: .78, axle: 1.23, tyre: .325, width: .205, rim: .205, nose: 1.977, tail: -1.763, side: .823, floor: .219, shoulder: .70, front: .414, back: .665, roof: 1.42, cabFront: .75, cabBack: -1.1,
  lamp: [.5575, 1.95, .6065], lens: [.110, .060], rear: [.66, -1.90, .69], exhaust: [.4125, -1.99, .33], driver: [0, 0, 0], cage: true, damage: true,
  points: [-.72, 1.96, .33, .72, 1.96, .33, -.72, -1.80, .36, .72, -1.80, .36, -.80, .55, .245, .80, .55, .245, -.80, -.55, .245, .80, -.55, .245, 0, 1.35, .205, 0, -1.0, .225, -.58, .20, 1.43, .58, .20, 1.43, -.57, -1.28, 1.43, .57, -1.28, 1.43, -.82, 1.2, .74, .82, 1.2, .74, -.80, -1.3, .90, .80, -1.3, .90],
  hull: [[2.02, .60], [1.86, .72], [.85, .97], [.15, 1.40], [-1.1, 1.42], [-1.6, 1.06], [-1.95, .95]], chase: 1, high: 0, bonnet: [0, 0, 0],
};
const SHAS: Vehicle = {
  id: 'shas', title: 'شاص', folder: 'shas', half: .745, axle: 1.515, tyre: .465, width: .27, rim: .24, nose: 2.30, tail: -2.62, side: .85, floor: .50, shoulder: 1.22, front: 1.10, back: 1.20, roof: 1.96, cabFront: .95, cabBack: -.45,
  lamp: [.597, 2.08, 1.017], lens: [.103, .104], rear: [.60, -2.70, .845], exhaust: [.60, -2.30, .56], driver: [-.025, .24, .46], cage: false, damage: false,
  points: [-.74, 2.38, .62, .74, 2.38, .62, -.72, -2.66, .68, .72, -2.66, .68, -.80, .75, .50, .80, .75, .50, -.80, -.45, .50, .80, -.45, .50, 0, 1.45, .36, 0, -1.4, .36, -.60, .55, 1.92, .60, .55, 1.92, -.60, -.36, 1.94, .60, -.36, 1.94, -.84, 1.6, 1.12, .84, 1.6, 1.12, -.84, -2.2, 1.25, .84, -2.2, 1.25],
  hull: [[2.40, .95], [2.10, 1.30], [1.05, 1.38], [.55, 1.90], [-.42, 1.96], [-.5, 1.28], [-2.66, 1.26]], chase: 1.17, high: .30, bonnet: [0, .55, .50],
};
export const VEHICLES: Record<VehicleId, Vehicle> = { shas: SHAS, rally: RALLY };
const KEY = 'aboden.rally.car';
function pick(): VehicleId { try { const q = new URLSearchParams(location.search).get('car') ?? localStorage.getItem(KEY); if (q === 'rally' || q === 'shas') return q; } catch { /* خارج المتصفح أو نافذة خاصة */ } return (globalThis as { __car?: VehicleId }).__car ?? 'shas'; }
export const VEHICLE = VEHICLES[pick()];
export function setVehicle(id: VehicleId) { try { localStorage.setItem(KEY, id); } catch { /* نافذة خاصة */ } const u = new URL(location.href); u.searchParams.delete('car'); if (localStorage.getItem(KEY) !== id) u.searchParams.set('car', id); location.href = u.href; }
/** ملفات السيارة الأخرى: لا تُحمّل */
export const UNUSED = VEHICLE.id === 'shas' ? /^car\/(exterior|hurt|under|cabin|scratch|pano|ground_ao)/ : /^shas\//;

const v = VEHICLE, n = (x: number) => x.toFixed(4), v3 = (a: number[]) => `vec3f(${a.map(n).join(', ')})`, v2 = (a: number[]) => `vec2f(${a.map(n).join(', ')})`;
/** نفس المقاسات لبرامج معالج الرسوم؛ يضيفها shader() لمن يستعملها */
export const CAR_WGSL = `const CAR_HALF = ${n(v.half)}; const CAR_AXLE = ${n(v.axle)}; const CAR_TYRE = ${n(v.tyre)}; const CAR_WIDE = ${n(v.width)}; const CAR_RIM = ${n(v.rim)}; const CAR_NOSE = ${n(v.nose)}; const CAR_TAIL = ${n(v.tail)}; const CAR_SIDE = ${n(v.side)}; const CAR_FLOOR = ${n(v.floor)}; const CAR_SHOULDER = ${n(v.shoulder)}; const CAR_FRONT = ${n(v.front)}; const CAR_BACK = ${n(v.back)}; const CAR_ROOF = ${n(v.roof)}; const CAR_CAB_FRONT = ${n(v.cabFront)}; const CAR_CAB_BACK = ${n(v.cabBack)};
const CAR_LAMP = ${v3(v.lamp)}; const CAR_LENS = ${v2(v.lens)}; const CAR_REAR = ${v3(v.rear)}; const CAR_EXHAUST = ${v3(v.exhaust)};
`;
