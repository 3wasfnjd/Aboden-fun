/** الشاص ومقاساته. كل ما يعتمد على شكل السيارة (العجلات، الظل، الرذاذ، المصابيح، التصادم، الكاميرا) يقرأ من هنا. */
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
}
const SHAS: Vehicle = {
  id: 'shas', title: 'شاص', folder: 'shas', half: .745, axle: 1.515, tyre: .465, width: .27, rim: .24, nose: 2.30, tail: -2.62, side: .85, floor: .50, shoulder: 1.22, front: 1.10, back: 1.20, roof: 1.96, cabFront: .95, cabBack: -.45,
  lamp: [.597, 2.08, 1.017], lens: [.103, .104], rear: [.60, -2.70, .845], exhaust: [.60, -2.30, .56], driver: [-.025, .24, .46], cage: false, damage: false,
  points: [-.74, 2.38, .62, .74, 2.38, .62, -.72, -2.66, .68, .72, -2.66, .68, -.80, .75, .50, .80, .75, .50, -.80, -.45, .50, .80, -.45, .50, 0, 1.45, .36, 0, -1.4, .36, -.60, .55, 1.92, .60, .55, 1.92, -.60, -.36, 1.94, .60, -.36, 1.94, -.84, 1.6, 1.12, .84, 1.6, 1.12, -.84, -2.2, 1.25, .84, -2.2, 1.25],
  hull: [[2.40, .95], [2.10, 1.30], [1.05, 1.38], [.55, 1.90], [-.42, 1.96], [-.5, 1.28], [-2.66, 1.26]], chase: 1.17, high: .30, bonnet: [0, .55, .50],
};
export const VEHICLE = SHAS;

const v = VEHICLE, n = (x: number) => x.toFixed(4), v3 = (a: number[]) => `vec3f(${a.map(n).join(', ')})`, v2 = (a: number[]) => `vec2f(${a.map(n).join(', ')})`;
/** نفس المقاسات لبرامج معالج الرسوم؛ يضيفها shader() لمن يستعملها */
export const CAR_WGSL = `const CAR_HALF = ${n(v.half)}; const CAR_AXLE = ${n(v.axle)}; const CAR_TYRE = ${n(v.tyre)}; const CAR_WIDE = ${n(v.width)}; const CAR_RIM = ${n(v.rim)}; const CAR_NOSE = ${n(v.nose)}; const CAR_TAIL = ${n(v.tail)}; const CAR_SIDE = ${n(v.side)}; const CAR_FLOOR = ${n(v.floor)}; const CAR_SHOULDER = ${n(v.shoulder)}; const CAR_FRONT = ${n(v.front)}; const CAR_BACK = ${n(v.back)}; const CAR_ROOF = ${n(v.roof)}; const CAR_CAB_FRONT = ${n(v.cabFront)}; const CAR_CAB_BACK = ${n(v.cabBack)};
const CAR_LAMP = ${v3(v.lamp)}; const CAR_LENS = ${v2(v.lens)}; const CAR_REAR = ${v3(v.rear)}; const CAR_EXHAUST = ${v3(v.exhaust)};
`;
