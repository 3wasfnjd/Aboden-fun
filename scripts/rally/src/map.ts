/** الخرائط: الغابة (المسار الأصلي)، النفود (طعوس مفتوحة)، والخط السريع. تتغير بإعادة فتح الصفحة. */
export type MapId = 'world' | 'nafud' | 'highway' | 'forest';
export interface MapInfo { id: MapId; title: string; text: string; start: number; finish: number; length: number; sunAzimuth: number; sunElevation: number; sun: [number, number, number]; /** لون الرمل (خطي) */ sand: [number, number, number]; zenith: [number, number, number]; horizon: [number, number, number]; haze: number }
const R = Math.PI / 180;
export const MAPS: Record<MapId, MapInfo> = {
world: { id: 'world', title: 'الشاص', text: 'خط سريع ونفود وطريق زراعي، والقيادة على كيفك', start: 0, finish: 1e9, length: 1000, sunAzimuth: 118 * R, sunElevation: 27 * R, sun: [4.3, 3.5, 2.5], sand: [.545, .285, .130], zenith: [.15, .33, .76], horizon: [.80, .77, .71], haze: .00034 },
  nafud: { id: 'nafud', title: 'النفود', text: 'طعّس على كيفك، والآثار تبقى في الرمل', start: 500, finish: 1e9, length: 1000, sunAzimuth: 108 * R, sunElevation: 29 * R, sun: [4.3, 3.45, 2.45], sand: [.56, .285, .125], zenith: [.15, .33, .76], horizon: [.80, .765, .70], haze: .00030 },
  highway: { id: 'highway', title: 'الخط السريع', text: '5 كم بين الرمال، والخط فيه سيارات', start: 10, finish: 5000, length: 5200, sunAzimuth: 122 * R, sunElevation: 36 * R, sun: [4.6, 4.0, 3.15], sand: [.53, .375, .215], zenith: [.15, .33, .74], horizon: [.80, .79, .76], haze: .00042 },
  forest: { id: 'forest', title: 'الغابة', text: '1.5 كم من الطريق المبلل', start: 10, finish: 1500, length: 1604, sunAzimuth: 0, sunElevation: 0, sun: [3.4, 2.4, 1.5], sand: [0, 0, 0], zenith: [0, 0, 0], horizon: [0, 0, 0], haze: 0 },
};
const KEY = 'aboden.rally.map';
function pick(): MapId { try { const q = new URLSearchParams(location.search).get('map') ?? (localStorage.getItem(KEY) === 'forest' ? 'forest' : 'world'); if (q && q in MAPS) return q as MapId; } catch { /* خارج المتصفح أو نافذة خاصة */ } return (globalThis as { __map?: MapId }).__map ?? 'world'; }
export const MAP = MAPS[pick()], DESERT = MAP.id !== 'forest', WORLD = MAP.id === 'world', DUNES = WORLD || MAP.id === 'nafud', ROAD = MAP.id === 'highway';
export function setMap(id: MapId) { let kept = false; try { localStorage.setItem(KEY, id); kept = localStorage.getItem(KEY) === id; } catch { /* نافذة خاصة */ } const u = new URL(location.href); u.searchParams.delete('map'); if (!kept) u.searchParams.set('map', id); if (u.href === location.href) location.reload(); else location.href = u.href; }

/** مقطع الخط السريع، بالمتر من وسط مسارنا: + يمين */
export const LANE = 3.65, OURS = [-6.6, 8.2] as const, WALL = -11.6, OTHER = -23.2, FLAT = [-37, 12] as const, BLEND = 48;
const n = (x: number) => x.toFixed(5), v = (a: readonly number[]) => `vec3f(${a.map(n).join(', ')})`;
export const MAP_WGSL = `const MAP_SAND = ${v(MAP.sand)}; const MAP_ZENITH = ${v(MAP.zenith)}; const MAP_HORIZON = ${v(MAP.horizon)}; const MAP_HAZE = ${n(MAP.haze)}; const MAP_ROAD = ${ROAD || WORLD}; const MAP_WORLD = ${WORLD}; const MAP_WALL = ${n(WALL)}; const MAP_OTHER = ${n(OTHER)}; const MAP_FLAT = vec2f(${n(FLAT[0])}, ${n(FLAT[1])}); const MAP_BLEND = ${n(BLEND)}; const MAP_LANE = ${n(LANE)};\n`;
/** ما لا تحتاجه هذه الخريطة لا يُحمّل */
export const NOT_HERE = DESERT ? /^(stage|sky|sun|veg|rain)\// : /^desert\//;
