/** وش فيه وين في المدينة: أعمدة ولوحات وسيارات واقفة ومحطة ومخيم. نفس أماكن اللعبة الأصلية، ومعها أجسامها الصلبة للفيزياء. */
import { WALL } from '../map';
import { PERIOD, type World, YARD_L, YARD_R } from '../world/world';
import { barrier, CITY, CROSS, END, PLAZA, STATION, TAAS, depth, HALF, MID, OLAYA, OLAYA_W, QUIET, RING, SERVICE, SERVICE_W, WEST, WIDE } from '../world/city';
import { Track } from '../world/track';
import type { DesertTrack } from '../world/desert';
export interface Fixed { name: string; x: number; y: number; z: number; yaw: number; size: number; pitch: number; kind: number; far: number; tint: number[]; flag: number; home?: number }
export const TINTS = [[.72, .71, .68], [.72, .71, .68], [.045, .047, .05], [.33, .34, .35], [.55, .46, .33], [.24, .03, .03]];
const rnd1 = () => { let seed = 5; return () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; }; };
export class Town {
  readonly fixed: Fixed[] = []; readonly groups = new Map<string, Fixed[]>(); private T = Track.last as unknown as DesertTrack;
  constructor() { this.town(rnd1()); for (const f of this.fixed) { const k = `${Math.floor(f.x / 64)},${Math.floor(f.y / 64)}`; (this.groups.get(k) ?? this.groups.set(k, []).get(k)!).push(f); } }
  private put(name: string, x: number, y: number, yaw = 0, o: Partial<Fixed> = {}) { this.fixed.push({ name, x, y, z: this.T.ground(x, y), yaw, size: 1, pitch: 0, kind: 0, far: 500, tint: [.6, .1, .08], flag: -1, ...o }); }
  /** أشياء المدينة: حاجز وأعمدة طريق الملك فهد، أعمدة العليا، اللوحات، وسيارات واقفة */
  private town(rnd: () => number) {
    const T = this.T as unknown as World, zq = T.zq, far = (y: number, m: number) => CROSS.every(c => { let d = Math.abs(y - c.y); d = Math.min(d, PERIOD - d); return d > c.w + m; }); T.zq = -5; for (let y = 2; y < PERIOD; y += 4) this.put('wall', WALL, y, 0, { kind: 3, far: y % 16 === 2 ? 620 : 220, pitch: Math.atan((depth(y + 2) - depth(y - 2)) / 4) }); T.zq = 1e9;
    for (let y = 0; y < PERIOD; y += 48) { if (CROSS.every(c => { const d = Math.abs(y - c.y); return !c.over || Math.min(d, PERIOD - d) > c.w + 5; }) && !T.under(WALL, y, 2.5)) this.put('lamp', WALL, y, 0, { kind: 3, far: 800, z: depth(y) }); if (y < CITY && far(y, 7) && !T.under(OLAYA, y, 2, false)) { this.put('lamp', OLAYA, y, 0, { kind: 3, far: 800 }); T.addSolid(OLAYA, y, .16, 9, 'post', 'fixed', 9000); } }
    for (let x = WEST - WIDE + 42; x < 2060; x += 4) if (barrier(x)) this.put('wall', x, RING, Math.PI / 2, { kind: 3, far: 320, z: 0 }); for (let x = WEST - WIDE + 60; x < END - 60; x += 48) if (Math.abs(x - MID) > HALF + 3 && Math.abs(x - OLAYA) > 24 && Math.abs(x - OLAYA - WIDE) > 24 && !T.under(x, RING, 2.5)) { this.put('lamp', x, RING, Math.PI / 2, { kind: 3, far: 900, z: 0 }); T.addSolid(x, RING, .16, 9, 'post', 'fixed', 9000); }
    this.stop(); this.camp(rnd);
    this.yard(); const post = (name: string, x: number, y: number, h = 0) => { this.put(name, x, y, h, { kind: 3, far: 700 }); T.addSolid(x, y, .12, 2.4, 'post', 'breaks', 40); };
    // اللوحات بين الطريق والخدمة، في المقاطع المستوية
    /* جسور اللوحات فوق الطريق، عمود في الجزيرة وعمود بين الطريق وخط الخدمة */ const over = (name: string, x: number, y: number, h: number) => { this.put(name, x, y, h, { kind: 3, far: 900, z: 0 }); T.addSolid(x + Math.cos(h) * 24.9, y - Math.sin(h) * 24.9, .4, 6, 'post', 'fixed', 9000); if (Math.abs(x - MID) > 1) T.addSolid(x, y, .4, 6, 'post', 'fixed', 9000); };
    for (const [name, y] of [['sa_tahlia', 990], ['sa_uruba', 3060], ['sa_abdullah', 4960], ['sa_imam', 7010], ['sa_ring', 8700]] as [string, number][]) over(name, MID, y, 0); for (const [name, y] of [['sa_makkah', 744], ['sa_tahlia', 2040], ['sa_uruba', 4584], ['sa_abdullah', 6504], ['sa_imam', 8424]] as [string, number][]) over(name, MID, y, Math.PI); over('sa_fahd', -314, RING, Math.PI / 2); over('sa_fahd2', 454, RING, -Math.PI / 2); for (const x of [406, 2278]) over('sa_thumamah', x, RING, Math.PI / 2);
    // اللوحات الجانبية: كل واحدة برا حافة الأسفلت بعرضها
    for (const y of [700, 1900, 2900, 4300, 6500, 8350]) post('sa_speed', MID + HALF + .75, y); for (const y of [480, 2600, 4700, 6700, 8600]) post('sa_speed', MID - HALF - .75, y, Math.PI); post('sa_yard', MID + SERVICE + SERVICE_W + 2.7, 3680); post('sa_olaya', OLAYA + OLAYA_W + 1.7, 2360); post('sa_olaya', OLAYA - OLAYA_W - 1.7, 3880, Math.PI); post('sa_musa', OLAYA - OLAYA_W - 1.7, 2492, Math.PI);
    { const S = (name: string, x: number, w: number, e = 1) => post(name, x, RING - e * (21 + w / 2 + 1.1), e * Math.PI / 2); for (const x of [1600, 2200, 2800]) S('sa_speed', x, 1.1); for (const x of [2900, 2200]) S('sa_speed', x, 1.1, -1); S('sa_station', 2110, 2.4); S('sa_exit', 2428, 1.9); for (const x of [2350, 3050]) S('sa_camel', x, 1.4); S('sa_sand', 2860, 1.4); S('sa_taas', 2960, 3.3); } post('sa_taas', END + 4, RING - PLAZA - 3.2, Math.PI / 2);
    // سيارات واقفة على أطراف العليا والخدمة
    const car = (x: number, y: number, h: number) => { if (T.city.at(x, y) || !far(y, 12) || T.under(x, y, 5, false)) return; const k = Math.floor(rnd() * 4), n = 'car' + (k === 1 ? 0 : k); this.put(n, x, y, h, { kind: 6, far: 520, tint: [...TINTS, [.62, .55, .42], [.10, .16, .30]][Math.floor(rnd() * 8)] }); const s = Math.sin(h), q = Math.cos(h); for (const e of [-1.3, 0, 1.3]) T.addSolid(x + s * e, y + q * e, 1.0, 1.7, 'thing', 'fixed', 9000); };
    for (let y = 20; y < CITY; y += 7.2) for (const e of [-1, 1]) { const run = Math.sin(y * .021 + e) + Math.sin(y * .0073) * .8; if (run > .2 && rnd() < .72) car(OLAYA + e * (OLAYA_W - 1.35), y, e > 0 ? 0 : Math.PI); if (run < -.5 && rnd() < .5 && (y < QUIET[0] - 20 || y > QUIET[1] + 20)) car(MID + e * (SERVICE + SERVICE_W - 1.1), y + 3, e > 0 ? 0 : Math.PI); }
    const Q = (T as unknown as { gates?: { x: number; y: number; z: number; h: number; c: { place: string } }[] }).gates ?? []; Q.forEach(g => this.put('flag', g.x, g.y, g.h + .3, { z: g.z, kind: 1, far: 900, size: .62, tint: g.c.place === 'olaya' ? [.02, .24, .09] : [.05, .14, .42] })); T.zq = zq;
  }

  /** محطة خزام: مظلة فيها ست مضخات، ومبنى تموينات وقهوة وبنشر، ومصلى، وكشك، ولوحة عالية */
  private stop() {
    const T = this.T as unknown as World, far = (name: string, a: number, d: number, o: Partial<Fixed> = {}, turn = 0) => { const x = STATION.x + a, y = STATION.y - d; if (name) this.put(name, x, y, Math.PI / 2 + turn, { kind: 3, far: 1100, z: 0, ...o }); return { x, y }; }, block = (a: number, d: number, r: number, top: number) => { const p = far('', a, d); T.addSolid(p.x, p.y, r, top, 'thing', 'fixed', 9000); };
    far('gas_canopy', 0, -8); for (const a of [-11.5, 0, 11.5]) for (const d of [-4.4, 4.4]) for (const e of [-1.7, 0, 1.7]) block(a + e, -8 + d, .45, 1.7);
    far('gas_shop', 0, 21.5); for (let a = -13; a <= 13; a += 2) for (const d of [18.2, 24.8]) block(a, d, 1.2, 4.5); for (const a of [-13, 13]) for (const d of [20.4, 22.6]) block(a, d, 1.2, 4.5);
    far('gas_pray', 25, 19); for (const a of [22.3, 25, 27.7]) for (const d of [16.4, 19, 21.6]) block(a, d, 1.4, 4); far('gas_tall', -80, -9); block(-80, -9, .8, 9); for (const [a, d] of [[-47, 28.5], [64, 6], [-30, 28.5], [64.5, -17]]) { far('flood', a, d, { far: 900 }, d > 0 ? .4 : 2.6); block(a, d, .16, 8); }
    { const A = -34, D = -18; far('kiosk', A, D); for (let a = -2.9; a <= 3; a += 1.45) for (const d of [-1.6, 0, 1.6]) block(A + a, D + d, .85, 4.5); far('kiosk_menu', A - 9.5, D + 1.2); block(A - 9.5, D + 1.2, .35, 2); far('kiosk_bin', A + 5.4, D + 1.6); block(A + 5.4, D + 1.6, .4, 1); }
    const M: [string, number, number, number, number[]][] = [['car0', -11.5, -15.2, 0, TINTS[0]], ['car2', 0, -.9, Math.PI, [.62, .55, .42]], ['car3', 11.6, -15.0, .03, TINTS[1]], ['car0', -5.4, 13.0, Math.PI / 2 + .05, TINTS[3]], ['car2', 8.6, 13.2, Math.PI / 2 - .04, TINTS[0]], ['car3', 23, 9.6, Math.PI / 2, TINTS[5]]]; for (const [m, a, d, h, t] of M) { far(m, a, d, { kind: 6, far: 700, tint: t }, h); const s = Math.sin(h), q = Math.cos(h); for (const e of [-1.3, 0, 1.3]) block(a + q * e, d + s * e, 1.0, 1.8); }
  }
  /** الثمامة: مخيم وسيارات عند نهاية الطريق، وعلم على راس الطعس، وشجيرات بين الطعوس */
  private camp(rnd: () => number) {
    const T = this.T as unknown as World, car = (m: string, x: number, y: number, h: number, tint: number[]) => { this.put(m, x, y, h, { kind: 6, far: 700, tint }); const s = Math.sin(h), q = Math.cos(h); for (const e of [-1.3, 0, 1.3]) T.addSolid(x + s * e, y + q * e, 1.0, 1.7, 'thing', 'fixed', 9000); };
    this.put('flag', TAAS.x, TAAS.y, .4, { kind: 1, far: 2600, size: 1.6, tint: [.02, .24, .09] }); for (const [x, y, h] of [[END + 20, RING + 62, -2.2], [END - 40, RING + 66, 2.6]]) { this.put('tent', x, y, h, { kind: 5, far: 900 }); T.addSolid(x, y, 2.6, 2, 'thing', 'fixed', 9000); } this.put('fire', END - 8, RING + 58, 0);
    car('car3', END - 20, RING + 44, 1.2, [.62, .55, .42]); car('car0', END + 6, RING + 47, 2.0, TINTS[0]); car('car2', END + 34, RING + 41, .5, TINTS[3]); car('car0', TAAS.x - 210, TAAS.y - 64, .9, [.62, .55, .42]); car('car3', TAAS.x - 214, TAAS.y - 50, 1.3, TINTS[1]);
    for (let k = 0; k < 1500; k++) { const x = 2150 + rnd() * 2300, y = RING - 1100 + rnd() * 2200; if (T.firm(x, y) > -9 || Math.hypot(x - TAAS.x, y - TAAS.y) < 215) continue; const z = T.land(x, y); if (z > 9 || Math.hypot(T.land(x + 1, y) - z, T.land(x, y + 1) - z) > .2) continue; for (let q = 0; q < 1 + 2 * rnd(); q++) this.put(rnd() < .5 ? 'bush0' : 'bush1', x + (rnd() - .5) * 7, y + (rnd() - .5) * 7, rnd() * 6.3, { kind: 2, size: .7 + 1.3 * rnd(), far: 240 }); }
  }

  /** ساحة التفحيط: كشافات، وسيارات واقفة على الطرف تتفرج */
  private yard() {
    const T = this.T as unknown as World, rim = (a: number, r: number) => { const end = T.on('yard', Math.sin(a) >= 0 ? YARD_L * 2 : 0), h = end.h, c = Math.cos(a) * r, s = Math.sin(a) * r; return { x: end.x + c * Math.cos(h) + s * Math.sin(h), y: end.y - c * Math.sin(h) + s * Math.cos(h), out: h + Math.atan2(Math.cos(a), Math.sin(a)) }; };
    for (const a of [.5, 1.1, 2.3, -.5, -1.35, -2.3]) { const p = rim(a, YARD_R + 3.4); this.put('flood', p.x, p.y, p.out, { kind: 3, far: 900 }); T.addSolid(p.x, p.y, .16, 8, 'post', 'fixed', 9000); }
    const M = ['car3', 'car0', 'car2', 'car1', 'car3', 'car2', 'car0', 'car1', 'car3']; M.forEach((m, k) => { const p = rim(-1.12 + k * .28 + .03 * Math.sin(k * 5), YARD_R + 6.2); this.put(m, p.x, p.y, p.out + Math.PI + .12 * Math.sin(k * 3), { kind: 6, far: 700, tint: [TINTS[0], [.62, .55, .42], TINTS[2], TINTS[0], TINTS[5], TINTS[3], [.62, .55, .42], TINTS[2], TINTS[1]][k] }); T.addSolid(p.x, p.y, 1.25, 1.8, 'thing', 'fixed', 9000); });
  }

}
