/** الدوريات: وحدة واقفة على كتف الخط تراقب، ودوريات رسمية وسرية تمشي مع السير (traffic.ts)، ولو شافتك تسرع أو تفحط أو تصدم تلحقك. كل ما طالت المطاردة زادت الدوريات (حتى ثلاث).
 *  وقدامك على الطريق تطلع نقاط تفتيش (حواجز ودوريات وفتحة وحدة تمر منها) ونقاط اعتراض: دورية مخفية على الجنب تنطلق وتصدمك.
 *  تشغل السفتي أول ثم تنطلق بتفحيطة، تلحق اللي تشوفه وتختصر اللفات، وتتوزع حولك: واحد يلفّك من المؤخرة وواحد يزاحم وواحد يسكر. إذا اختفيت عن عيونها تروح لآخر مكان شافتك فيه وتدوّر حوله.
 *  تهرب إذا بعدت عنها أو ضيّعتك ثواني، وتنمسك إذا وقفت وهي عندك. */
import { OTHER, WALL } from '../map.ts';
import { medianOpen, PERIOD, TRENCH, walled, type World } from '../world/world.ts';
import { deckAt } from '../world/city.ts';
import type { Car } from '../physics/car.ts';
import { law, type Pace, type Wheel } from '../physics/law.ts';
import type { Traffic, Vehicle } from './traffic.ts';
import { Shots } from './shots.ts';

export interface Patrol extends Vehicle { on: boolean; siren: boolean; wear: number; at: number; stuck: number; stun: number; up: number; left: number; /** ثواني الهجمة: + يهاجم، − يستعد */ rage: number; /** hunt تطارد، park واقفة في نقطة تفتيش، lurk تنتظرك على الجنب */ mode: 'hunt' | 'park' | 'lurk'; /** ٠ دورية رسمية، وغيره سرية: رقم لونها + ١ */ look: number; /** ثواني ردة الفعل قبل ما يتحرك، وثواني من انطلاقته */ wake: number; go: number; /** يشوف الهارب الآن */ sees: boolean }
/** حاجز أو مخروط أو لوحة؛ يطير إذا انصدم */ export interface Prop { kind: number; x: number; y: number; z: number; yaw: number; tip: number; vx: number; vy: number; vz: number; spin: number; roll: number; free: boolean; floor: number }
export const PROPS = ['barrier', 'cone', 'sign_check'], SIZE = [.95, .3, .5];
interface Block { x: number; y: number; h: number; kind: 'check' | 'ambush'; cars: Patrol[]; told: boolean; sent: boolean }
export interface Chase { level: number; near: number; hide: number; hold: number }
const TAU = Math.PI * 2, /** اللي تطارد من ورا */ MOST = 3, /** ومعها دوريات النقاط */ ALL = 8, /** من سرعة سيارتك القصوى */ TOP = [1.0, 1.05, 1.08], KEY = 'aboden.rally.police';
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, turn = (a: number) => a - Math.round(a / TAU) * TAU;
/** من الإعدادات: دوريات في القيادة الحرة أو بدون. التحدي حقها يشتغل دائمًا */
export let patrols = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
export function setPatrols(on: boolean) { patrols = on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* نافذة خاصة */ } }

/** أرقام كل دورية في الشريط */ const LOG = 11;
/** تسارع انطلاقة الكمين، م/ث² */ const RUSH = 17;
export class Police {
  /** الرمي على الهارب */ readonly shots = new Shots(); /** ساعة اللعبة */ clock = 0; /** كيف يلف الهارب الآن، راد/ث */ private bend = 0; private course = 0; /** دور كل دورية: ٠ ورا، ١ جنب، ٢ تسكر قدام */ private roles = [0, 1, 2]; private wave = 6;
  readonly cars: Patrol[] = []; /** تحدي بدون دوريات شغال: ما تلحقك */ quiet = false; /** ٠ = لا مطاردة */ level = 0; /** ثواني المطاردة */ time = 0; hide = 0; hold = 0; near = 1e9; wrecks = 0;
  /** رسالة لمرة واحدة */ note: { text: string; good: boolean } | null = null; /** تنادى لما تمسكك أو تهرب منها */ caught = 0; escaped = 0;
  /** ثواني من آخر مرة شافك أحد منهم، وآخر مكان واتجاه */ unseen = 0; private spot = { x: 0, y: 0, h: 0 };
  private ax = 0; private ay = 0; private still = 0; private helped = false; private trail: { x: number; y: number }[] = []; private seen = 0; private calm = 6; private heat = 0; private wait = 0; private forced = false; private tick = 0; private crash = 9;
  constructor(private W: World, private T: Traffic) { for (let i = 0; i < ALL; i++) this.cars.push({ s: 0, d: 0, v: 0, want: 0, lane: 0, side: 0, dv: 0, spin: 0, yaw: 0, hit: 0, model: 1, tint: 0, x: 0, y: -1e6, z: 0, pitch: 0, ours: true, braking: false, passed: false, crush: [0, 0, 0, 0], jolt: 0, on: false, siren: false, wear: 0, at: 0, stuck: 0, stun: 0, up: 0, left: 0, rage: 0, mode: 'hunt', cop: 0, look: 0, wake: 0, go: 9, sees: true }); }
  readonly props: Prop[] = []; private block: Block | null = null; private trap = 9; private turnOf = 0; private seed = 9;
  private rnd() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ this.seed >>> 13) >>> 0) / 4294967296; }

  /** السيارة انتقلت لمكان ثاني: لا دوريات حولها */
  reset() { for (const c of this.cars) this.away(c); this.clear(); this.level = this.time = this.hide = this.hold = this.seen = this.heat = this.wait = this.wrecks = 0; this.calm = 6; this.near = 1e9; this.trail.length = 0; this.forced = false; this.crash = 9; this.shots.calm(); }
  shift(turns: number) { const d = turns * PERIOD; for (const c of this.cars) if (c.on) c.y += d; for (const p of this.trail) p.y += d; for (const p of this.props) p.y += d; if (this.block) this.block.y += d; if (this.T.block) this.T.block.s += turns * this.W.loop; }
  /** يبدأ مطاردة على طول (التحدي) */
  begin(level = 1) { this.forced = true; this.level = level; this.time = this.hide = this.hold = this.wrecks = 0; this.wait = .2; this.still = 0; this.helped = true; this.trap = 9; this.shots.calm(); }
  stop() { this.shots.calm(); if (this.level) for (const c of this.cars) c.siren = false; this.level = 0; this.forced = false; this.hide = this.hold = 0; this.calm = 45; this.heat = 0; this.near = 1e9; }
  get chase(): Chase | null { return this.level ? { level: this.level, near: Math.min(this.near, 999), hide: this.hide, hold: this.hold } : null; }

  private away(c: Patrol) { c.on = c.siren = false; c.y = -1e6; c.v = c.dv = c.spin = 0; }
  private put(c: Patrol, x: number, y: number, h: number, v: number, siren: boolean) { c.on = true; c.siren = siren; c.mode = 'hunt'; c.look = 0; c.x = x; c.y = y; c.side = h; c.v = v; c.dv = c.spin = c.yaw = c.hit = c.stun = c.stuck = c.wear = c.jolt = c.up = c.left = c.rage = 0; c.wake = 0; c.go = 9; c.sees = true; c.want = 0; c.crush.fill(0); c.at = 0; const W = this.W, q = W.zq; W.zq = 1e9; c.z = W.ground(x, y); W.zq = q; }

  /** ١٢٠ مرة في الثانية. slide = يفحط الآن على الأسفلت */
  step(dt: number, B: Car, slide: boolean) {
    const W = this.W, zq = W.zq, x = B.pos[0], y = B.pos[1], pv = Math.hypot(B.vel[0], B.vel[1]), L = this.trail, e = L[L.length - 1]; this.tick++; if ((this.unseen < 2.5 || !this.level) && (!e || Math.hypot(e.x - x, e.y - y) > 4)) { L.push({ x, y }); if (L.length > 260) { L.shift(); for (const c of this.cars) c.at = Math.max(0, c.at - 1); } }
    this.crash += dt; if (B.hit > 1.5) this.crash = 0; this.calm -= dt; this.fly(dt, B); this.guard(dt, B, pv); if (this.level) this.hunt(dt, B, pv); else if (patrols && !this.quiet) this.watch(dt, B, pv, slide);
    { const g = Math.atan2(B.vel[0], B.vel[1]), w = pv > 6 ? turn(g - this.course) / dt : 0; this.course = g; this.bend += (clamp(w, -1.2, 1.2) - this.bend) * Math.min(1, dt * 5); } if (this.level) { this.shots.step(dt, this.clock, B, pv, this.cars, this.level); if (this.shots.note) { this.note = { text: this.shots.note, good: false }; this.shots.note = null; } }
    this.near = 1e9; for (const c of this.cars) if (c.on) { this.drive(c, dt, B, pv); const l = Math.hypot(c.x - x, c.y - y); if (c.siren && c.wear < 1 && c.mode === 'hunt') this.near = Math.min(this.near, l); if (!c.siren && l > 420 && c.mode === 'hunt') this.away(c); }
    for (let i = 0; i < ALL; i++) for (let j = i + 1; j < ALL; j++) { const a = this.cars[i], b = this.cars[j]; if (!a.on || !b.on) continue; const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, m = 4.6 - l; if (m > 0) { const k = m * .12; a.x -= dx / l * k; a.y -= dy / l * k; b.x += dx / l * k; b.y += dy / l * k; } }
    W.zq = zq;
  }

  /** قبل المطاردة */
  private watch(dt: number, B: Car, pv: number, slide: boolean) {
    const W = this.W, x = B.pos[0], y = B.pos[1], c = this.cars[0]; if (this.tick % 30 === 0 && !c.on && this.calm < 0) { const q = W.highway.project(x, y); if (Math.abs(q.d) < 13 && Math.abs(q.z - B.pos[2]) < 4 && pv > 12) { const p = W.highway.point(q.s + 420, 9.3); if (!W.near(p.x, p.y).way) this.put(c, p.x, p.y, p.h - .10, 0, false); } }
    // في الساحة ما أحد يجيك إلا بعد تفحيط طويل
    if (W.inYard(x, y, 3)) { if (slide) this.heat += dt; if (this.heat > 40 && this.calm < 0) { this.start('وصلت الدورية!', 1); return; } }
    const l = c.on ? Math.hypot(c.x - x, c.y - y) : 1e9, bad = l < 75 && (pv > 36 || slide || this.crash < 2.5); this.seen = bad ? this.seen + dt : Math.max(0, this.seen - dt); if (this.seen > .35 && this.calm < 0) { this.start('الدورية وراك!', 1); return; }
    // اللي في السير: الرسمية تشوفك على طول، والسرية تراقبك شوي ثم تكشف نفسها
    const r = this.calm < 0 ? this.rolling(B, pv, 80) : null, wrong = r && (pv > 38 || slide || this.crash < 2.5); this.spy = wrong ? this.spy + dt : Math.max(0, this.spy - dt * .5); if (r && this.spy > (r.cop === 2 ? 1.3 : .5)) { this.spy = 0; this.start(r.cop === 2 ? 'دورية سرية!' : 'الدورية وراك!', 1, r); }
  }
  // ---- دوريات تمشي مع السير، رسمية وسرية
  /** أقرب دورية في السير تمشي معك وتقدر تلحقك */
  private rolling(B: Car, pv: number, far: number): Vehicle | null {
    let best: Vehicle | null = null, m = far; for (const c of this.T.cars) { if (!c.cop || c.hit > 0 || Math.abs(c.z - B.pos[2]) > 3) continue; const l = Math.hypot(c.x - B.pos[0], c.y - B.pos[1]); if (l > m || pv > 4 && (Math.sin(c.side) * B.vel[0] + Math.cos(c.side) * B.vel[1]) / pv < .3) continue; const a = this.W.foot(c.x, c.y).d - WALL, b = this.W.foot(B.pos[0], B.pos[1]).d - WALL; if (a * b < 0 && Math.abs(b) < 26) continue; m = l; best = c; } return best;
  }
  /** تطلع من السير وتشغل سفتيها */
  private pull(c: Vehicle): boolean { const H = this.cars.slice(0, MOST), p = H.find(q => !q.on) ?? H.find(q => !q.siren); if (!p) return false; this.take(c, p); return true; }
  private take(c: Vehicle, p: Patrol) { this.put(p, c.x, c.y, c.side, c.v, true); p.look = c.cop === 2 ? c.tint + 1 : 0; p.crush.splice(0, 4, ...c.crush); p.at = this.trail.length; this.T.leave(c); }
  private spy = 0;
  private start(text: string, level: number, who: Vehicle | null = null) { this.level = level; this.time = this.hide = this.hold = this.seen = this.heat = this.wrecks = this.still = 0; this.helped = false; this.wait = .1; this.trap = 9; this.note = { text, good: false }; const c = this.cars[0]; this.unseen = 0; if (who && this.pull(who)) { for (const q of this.cars) if (q.on && q.siren) { q.wake = .55 + .35 * this.rnd(); q.go = 0; } return; } if (c.on) { c.siren = true; c.wake = .7 + .5 * this.rnd(); c.go = 0; c.at = Math.max(0, this.trail.length - 2); } }

  /** يتفاهمون: اللي قدامك يسكر الطريق، والأقرب للجنب يزاحم، والباقي يضرب من ورا. وكل شوي يهجمون مع بعض */
  private plot(dt: number, B: Car, pv: number) {
    const H = this.cars.slice(0, MOST).map((c, k) => ({ c, k })).filter(q => q.c.on && q.c.siren && q.c.wear < 1 && q.c.mode === 'hunt'), s = Math.sin(this.course), o = Math.cos(this.course), on = (c: Patrol) => (c.x - B.pos[0]) * s + (c.y - B.pos[1]) * o, off = (c: Patrol) => Math.abs((c.x - B.pos[0]) * o - (c.y - B.pos[1]) * s);
    if (this.tick % 60 === 0 && H.length && pv > 6) { H.sort((a, b) => on(b.c) - on(a.c)); const n = H.length; H.forEach((q, i) => { this.roles[q.k] = n === 1 ? 0 : i === 0 && (n > 2 || on(q.c) > 1) ? 2 : i === n - 1 ? 0 : 1; }); if (n === 2 && this.roles[H[0].k] === 1 && off(H[1].c) > off(H[0].c) + 2) { this.roles[H[0].k] = 0; this.roles[H[1].k] = 1; } }
    this.wave -= dt; if (this.wave < 0 && H.length > 1) { const near = H.filter(q => Math.hypot(q.c.x - B.pos[0], q.c.y - B.pos[1]) < 26); if (near.length > 1) { for (const q of near) q.c.rage = Math.max(q.c.rage, 3.2); this.wave = 8.5 - this.level; } else this.wave = .5; }
  }
  /** مين يشوفه؟ مبنى بينهم أو بُعد كبير يخفيه. اللي يشوفه يبلّغ الباقي */
  private look(dt: number, B: Car, pv: number) {
    const x = B.pos[0], y = B.pos[1]; if (this.tick % 12 === 0) { let any = false; for (const c of this.cars) { if (!c.on || !c.siren || c.wear >= 1) continue; const l = Math.hypot(c.x - x, c.y - y); c.sees = l < 34 || l < 190 && Math.abs(c.z - B.pos[2]) < 9 && !this.W.city.blocked(c.x, c.y, x, y); any ||= c.sees; } this.seenNow = any; }
    this.unseen = this.seenNow || this.time < 5 ? 0 : this.unseen + dt; if (this.unseen < .8) { this.spot.x = x; this.spot.y = y; if (pv > 3) this.spot.h = Math.atan2(B.vel[0], B.vel[1]); } if (this.unseen > 2.5 && this.unseen - dt <= 2.5) this.note ??= { text: 'ضيّعوك… يدوّرون عليك', good: true };
  }
  private seenNow = true;
  private hunt(dt: number, B: Car, pv: number) {
    this.plot(dt, B, pv); this.look(dt, B, pv);
    this.time += dt; const x = B.pos[0], y = B.pos[1], want = Math.min(MOST, Math.max(this.level, this.time > 30 || this.wrecks > 1 ? 3 : this.time > 11 || this.wrecks ? 2 : 1)); if (want > this.level) { this.level = want; this.note ??= { text: 'زادت الدوريات', good: false }; }
    // اللي كانت واقفة تبدأ من الصفر: تلحقها ثانية قريبة
    if (!this.helped && this.time > 4 && this.near > 110) { this.helped = true; const c = this.cars.find(q => q.on && q.siren && q.wear < 1 && q.mode === 'hunt'); if (c) this.join(c, B, pv); }
    let n = 0; for (const c of this.cars) if (c.on && c.siren && c.wear < 1 && c.mode === 'hunt') n++; const H = this.cars.slice(0, MOST); this.wait -= dt; if (n < this.level && this.wait < 0 && this.unseen < 2.5) { const c = H.find(q => !q.on) ?? H.find(q => q.wear >= 1 && Math.hypot(q.x - x, q.y - y) > 90) ?? H.find(q => q.on && !q.siren); if (c && this.join(c, B, pv)) this.wait = 4.5; else this.wait = 1; }
    if (this.time > 3 && (this.near > 185 || this.unseen > 2.5 || n === 0 && this.time > 6)) { this.hide += dt / (this.near > 185 ? 8 : 11); if (this.hide >= 1) { this.stop(); this.escaped++; this.note = { text: 'هربت منهم!', good: true }; } } else this.hide = Math.max(0, this.hide - dt * .5);
    // كسرت خمس دوريات؟ يوقفون عنك
    if (this.level && this.wrecks >= 5) { this.stop(); this.escaped++; this.note = { text: 'ما بقى دوريات!', good: true }; return; }
    // واقف، أو يلف بنفس المكان
    if (Math.hypot(x - this.ax, y - this.ay) > 9) { this.ax = x; this.ay = y; this.still = 0; } else this.still += dt; if ((pv < 2.2 || this.still > 5) && this.near < 9.5) { this.hold += dt / (pv < 2.2 ? 2.4 : 6); if (this.hold >= 1) { this.stop(); this.caught++; } } else this.hold = Math.max(0, this.hold - dt * .8);
  }
  /** دورية تدخل من ورا، على أثرك إذا فيه أثر، وإلا من أقرب طريق */
  private join(c: Patrol, B: Car, pv: number): boolean {
    const near = this.rolling(B, pv, 170); if (near) { this.take(near, c); return true; }   // دورية في السير قريبة تدخل معهم
    const W = this.W, L = this.trail, x = B.pos[0], y = B.pos[1]; let i = L.length - 1; while (i > 0 && Math.hypot(L[i].x - x, L[i].y - y) < 72) i--; if (i > 0 && Math.hypot(L[i].x - x, L[i].y - y) >= 72) { const a = L[i], b = L[i + 1]; this.put(c, a.x, a.y, Math.atan2(b.x - a.x, b.y - a.y), clamp(pv + 15, 22, 66), true); c.at = i + 1; return true; }
    const q = W.highway.project(x, y); if (Math.abs(q.d) < 130 && Math.abs(q.z - B.pos[2]) < 5) { const p = W.highway.point(q.s - 130, 7.2); this.put(c, p.x, p.y, p.h, clamp(pv + 15, 24, 66), true); c.at = L.length; return true; }
    const k = c === this.cars[1] ? 2.4 : 3.6, s = W.rescue(x - Math.sin(B.yaw + k - 3) * 95, y - Math.cos(B.yaw + k - 3) * 95), d = Math.hypot(s.x - x, s.y - y); if (d < 45 || d > 700) return false; this.put(c, s.x, s.y, Math.atan2(x - s.x, y - s.y), 14, true); c.at = L.length; return true;
  }

  // ---------------------------------------------------------------- نقاط التفتيش والاعتراض
  private clear() { for (const c of this.cars) if (c.mode !== 'hunt') { this.away(c); c.mode = 'hunt'; } this.props.length = 0; this.block = null; this.T.block = null; }
  /** الطريق قدام الهارب على بعد dist: نقطة، اتجاه سيره، ونص عرض الأسفلت. at = يمين الوسط بالمتر، ومتر زيادة قدام */
  private ahead(B: Car, dist: number): { at: (side: number, on: number) => { x: number; y: number }; h: number; half: number; s: number; ours: boolean | null; dir: number } | null {
    const W = this.W, x = B.pos[0], y = B.pos[1], vx = B.vel[0], vy = B.vel[1], q = W.highway.project(x, y), e = Math.abs(q.d) < 13 ? 0 : Math.abs(q.d - OTHER) < 13 ? OTHER : null;
    if (e !== null && Math.abs(q.z - B.pos[2]) < 4) { const go = vx * Math.sin(q.h) + vy * Math.cos(q.h); if (Math.abs(go) < 9) return null; const dir = Math.sign(go), s = q.s + dir * dist, mid = e === 0 ? .95 : OTHER - .95, p = W.highway.point(s, mid); return { at: (side, on) => W.highway.point(s + dir * on, mid + dir * side), h: turn(p.h + (dir < 0 ? Math.PI : 0)), half: 9.45, s, ours: e === 0, dir }; }
    const n = W.near(x, y), w = n.way; if (!w || w.lanes === 4 || n.a > n.w + 3) return null; const go = vx * Math.sin(w.h[n.i]) + vy * Math.cos(w.h[n.i]); if (Math.abs(go) < 8) return null; const dir = Math.sign(go), s = w.s[n.i] + dir * dist, L = w.s[w.n - 1]; if (s < 60 || s > L - 80) return null; const p = W.on(w.name, s), up = Math.floor(y / PERIOD) * PERIOD; if (W.near(p.x, p.y).way?.air[W.near(p.x, p.y).i]) return null;
    return { at: (side, on) => { const o = W.on(w.name, clamp(s + dir * on, 1, L - 1), dir * side); return { x: o.x, y: o.y + up }; }, h: turn(p.h + (dir < 0 ? Math.PI : 0)), half: w.w, s, ours: null, dir };
  }
  private prop(kind: number, p: { x: number; y: number }, yaw: number) { const z = this.W.ground(p.x, p.y); this.props.push({ kind, x: p.x, y: p.y, z, yaw, tip: 0, vx: 0, vy: 0, vz: 0, spin: 0, roll: 0, free: false, floor: z }); }
  private idle() { return this.cars.slice(MOST).filter(c => !c.on); }
  private plan(B: Car, pv: number): boolean {
    const free = this.idle(), W = this.W, x = B.pos[0], y = B.pos[1], check = this.turnOf % 2 === 0, R = this.ahead(B, clamp(pv * (check ? 10 : 7.5), check ? 330 : 230, 520)); if (!free.length) return false; this.props.length = 0;
    if (!R) {   // في البر: تجيه من قدام
      if (pv < 7 || W.near(x, y).way?.lanes === 4) return false; const g = Math.atan2(B.vel[0], B.vel[1]), l = clamp(pv * 8, 130, 240), cars: Patrol[] = []; for (const e of this.level > 1 ? [-1, 1] : [this.rnd() < .5 ? -1 : 1]) { const c = free.pop(); if (!c) break; const px = x + Math.sin(g) * l + Math.cos(g) * e * 55, py = y + Math.cos(g) * l - Math.sin(g) * e * 55, w = W.near(px, py).way; if (w?.lanes === 4) continue; this.put(c, px, py, turn(g + Math.PI + e * .2), 6, true); c.mode = 'lurk'; cars.push(c); } if (!cars.length) return false; this.block = { x: x + Math.sin(g) * l, y: y + Math.cos(g) * l, h: g, kind: 'ambush', cars, told: true, sent: false }; this.turnOf++; return true;
    }
    const m = R.at(0, 0); if (W.near(m.x, m.y).way?.lanes === 4 && R.ours !== null) return false; const cars: Patrol[] = [];
    if (check) {
      const n = Math.max(2, Math.min(4, Math.floor(R.half * 2 / 4.3))), wide = R.half * 2 / n, gap = Math.floor(this.rnd() * n), mid = (k: number) => -R.half + wide * (k + .5); for (let k = 0; k < n; k++) { if (k === gap) continue; const p = R.at(mid(k), 0), c = free.pop(); if (c) { this.put(c, p.x, p.y, turn(R.h + Math.PI / 2 * (k < gap ? 1 : -1) + (this.rnd() - .5) * .5), 0, true); c.mode = 'park'; cars.push(c); } for (const e of [-.25, .25]) this.prop(0, R.at(mid(k) + e * wide, -13 - this.rnd()), R.h + (this.rnd() - .5) * .16); }
      // المخاريط تقود للفتحة
      for (let i = 0; i < 6; i++) for (const e of [-1, 1]) { const edge = mid(gap) + e * wide * .5, t = i / 5, side = edge + (e * R.half - edge) * t * .9; if (Math.abs(e * R.half - edge) > 1) this.prop(1, R.at(side, -17 - i * 8), 0); }
      for (const on of [-78, -22]) this.prop(2, R.at(R.half + 1.6, on), R.h); if (R.ours !== null) this.T.block = { s: R.s, ours: R.ours, d: (R.ours ? .95 : OTHER - .95) + R.dir * mid(gap) };
    } else { const sides = R.ours === null ? [1, -1] : [1, 1]; for (let k = 0; k < Math.min(this.level > 1 ? 2 : 1, free.length + k); k++) { const c = free.pop(); if (!c) break; const e = sides[k], p = R.at(e * (R.half + (R.ours === null ? 7 : 5.2)), k * 42); this.put(c, p.x, p.y, turn(R.h - e * Math.PI / 2), 0, false); c.mode = 'lurk'; cars.push(c); } }
    this.block = { x: m.x, y: m.y, h: R.h, kind: check ? 'check' : 'ambush', cars, told: false, sent: false }; this.turnOf++; return cars.length > 0;
  }
  /** متى نحط نقطة، ومتى تتحرك دورياتها، ومتى تنشال */
  private guard(dt: number, B: Car, pv: number) {
    const b = this.block, x = B.pos[0], y = B.pos[1]; if (!b) { if (this.level && this.hold < .1 && this.unseen < 2.5) { this.trap -= dt; if (this.trap < 0) this.trap = this.plan(B, pv) ? 13 - 2 * this.level : 1.5; } return; }
    const dx = b.x - x, dy = b.y - y, to = dx * Math.sin(b.h) + dy * Math.cos(b.h), l = Math.hypot(dx, dy); if (!b.told && to < 330 && to > 0 && b.kind === 'check') { b.told = true; this.note ??= { text: 'نقطة تفتيش قدامك!', good: false }; }
    if (this.level) for (const c of b.cars) {
      if (c.mode === 'hunt' || !c.on || c.wear >= 1) continue; const ex = c.x - x, ey = c.y - y, far = Math.hypot(ex, ey), v = Math.max(pv, 1), along = (ex * B.vel[0] + ey * B.vel[1]) / v, side = Math.abs(ex * B.vel[1] - ey * B.vel[0]) / v;
      // الكمين يحسبها: ينطلق في اللحظة اللي توصل فيها قدامه
      if (c.mode === 'lurk' && (along > 0 && along / v < Math.sqrt(2 * Math.max(side, 4) / RUSH) + .1 && side < 60 || c.siren && far < 150 || far < 16)) { c.mode = 'hunt'; c.siren = true; c.rage = 3; c.at = this.trail.length; if (!b.sent) { b.sent = true; this.note ??= { text: 'كمين!', good: false }; } }
      if (c.mode === 'park' && !b.sent && to < -6) { b.sent = true; c.mode = 'hunt'; c.at = this.trail.length; c.rage = 2; c.wake = .5; c.go = 0; }
    }
    if (l > 720 || to < -240 || !this.level && l > 260) this.clear();
  }
  private fly(dt: number, B: Car) {
    const R = B.R; for (const p of this.props) {
      const r = SIZE[p.kind], dx = p.x - B.pos[0], dy = p.y - B.pos[1]; if (Math.abs(dx) + Math.abs(dy) < 9 && Math.abs(p.z - B.pos[2]) < 2.4) { const a = dx * R[0] + dy * R[1], b = dx * R[3] + dy * R[4], v = Math.hypot(B.vel[0], B.vel[1]); if (Math.abs(a) < .95 + r * .8 && Math.abs(b) < 2.4 + r * .6 && v > 1 && Math.hypot(p.vx, p.vy) < v * .9) { this.kick(p, B.vel[0], B.vel[1], a); const k = p.kind === 1 ? .997 : .968; B.vel[0] *= k; B.vel[1] *= k; if (p.kind !== 1) B.hit = Math.max(B.hit, Math.min(2.4, v * .06)); } }
      for (const c of this.cars) if (c.on && c.v > 3 && Math.hypot(c.x - p.x, c.y - p.y) < 1.5 + r * .6 && Math.hypot(p.vx, p.vy) < c.v * .8) this.kick(p, Math.sin(c.side) * c.v, Math.cos(c.side) * c.v, .3);
      if (!p.free) continue; p.vz -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.yaw += p.spin * dt; p.tip += p.roll * dt; if (p.z <= p.floor) { p.z = p.floor = this.W.ground(p.x, p.y); if (p.vz < -1.5) { p.vz *= -.35; } else p.vz = 0; const k = Math.exp(-dt * 26); p.vx *= Math.exp(-dt * 2.4); p.vy *= Math.exp(-dt * 2.4); p.spin *= Math.exp(-dt * 3); p.roll *= k; const lie = Math.round(p.tip / (Math.PI / 2)) * Math.PI / 2; p.tip += (lie - p.tip) * Math.min(1, dt * 8); if (Math.hypot(p.vx, p.vy) < .15 && !p.vz) p.free = false; } }
  }
  private kick(p: Prop, vx: number, vy: number, side: number) { const v = Math.hypot(vx, vy), q = (this.rnd() - .5) * .35 + Math.sign(side || 1) * .22, k = .75 + .35 * this.rnd(); p.vx = (vx + vy * q) * k; p.vy = (vy - vx * q) * k; p.vz = Math.min(6.5, 1.2 + v * (.08 + .12 * this.rnd())); p.spin = (this.rnd() - .5) * 14; p.roll = (this.rnd() - .3) * 12; p.free = true; }

  private safe = new Map<Patrol, [number, number]>(); private hid = [false, false, false]; /** بينكم جدار الخندق؟ */ private across(c: Patrol, x: number) { return walled(c.y) && (x > TRENCH[0] && x < TRENCH[1]) !== (c.x > TRENCH[0] && c.x < TRENCH[1]); }
  private drive(c: Patrol, dt: number, B: Car, pv: number) {
    const W = this.W, x = B.pos[0], y = B.pos[1], L = this.trail, dx = x - c.x, dy = y - c.y, dist = Math.hypot(dx, dy) || 1; W.zq = c.z + 1.2;
    if (c.jolt > 0) { c.stun = Math.max(c.stun, Math.min(.8, c.jolt * .06)); const ram = c.rage > 0; c.wear += Math.max(0, c.jolt - 3) / (ram ? 95 : 42); if (ram && dist < 7 && c.jolt > 1.6) { c.stun = .45 - .1 * this.level; c.rage = -.2; } if (c.siren && c.wear >= 1 && !c.left) { c.left = 1; this.wrecks++; this.note = { text: 'تعطلت دورية', good: true }; } c.jolt = 0; } c.hit = 0; c.stun = Math.max(0, c.stun - dt);
    const h = c.side, sn = Math.sin(h), cs = Math.cos(h), v = Math.hypot(c.v, c.dv), I = this.pad, P = this.pace; I.turn = I.gas = I.stop = I.hand = 0; P.soft = W.surface(c.y, c.x).soft; P.top = B.top * TOP[Math.max(this.level, 1) - 1]; P.kick = 1; P.fit = 1 - .4 * sst(.5, 1, c.wear);
    if (c.mode !== 'hunt' && c.wear < 1) { if (c.mode === 'park' || c.v < 1) { I.stop = v > .2 ? .5 : 0; if (v < .3) c.v = c.dv = 0; } }
    else if (c.siren && c.wear < 1 && c.wake > 0) { c.wake -= dt; if (v < .5) c.v = c.dv = 0; else I.gas = .35; }   // السفتي اشتغل والسايق توه يعشّق
    else if (c.siren && c.wear < 1) {
      c.go += dt; const lost = this.unseen > 2.5;
      while (c.at < L.length && Math.hypot(L[c.at].x - c.x, L[c.at].y - c.y) < 6 + v * .38) c.at++; if (this.tick % 24 === this.cars.indexOf(c) * 3 && c.at < L.length - 3) for (let j = Math.min(L.length - 1, c.at + 26); j > c.at + 2; j -= 4) if (Math.hypot(L[j].x - c.x, L[j].y - c.y) < 110 && Math.abs(W.ground(L[j].x, L[j].y) - c.z) < 1.6 && !W.city.blocked(c.x, c.y, L[j].x, L[j].y) && !this.across(c, L[j].x)) { c.at = j; break; } /* يختصر: يروح لأبعد نقطة على أثرك يشوفها */ const w = W.foot(c.x, c.y), p = { d: w.d, z: w.z }, m = W.foot(x, y), split = Math.abs(p.d - WALL) < 26 && (p.d - WALL) * (m.d - WALL) < 0 && Math.abs(m.d - WALL) < 26, k = this.cars.indexOf(c) % MOST, direct = !lost && (c.at >= L.length || !split && dist < 85 && Math.abs(B.pos[2] - c.z) < 3.5 && !(this.tick % 12 === k ? (this.hid[k] = W.city.blocked(c.x, c.y, x, y) || this.across(c, x)) : this.hid[k])), s = Math.sin(B.yaw), q = Math.cos(B.yaw), ahead = -(dx * s + dy * q), beside = -(dx * q - dy * s);
      // هجمة ثم يرجع يستعد: الأول يضرب المؤخرة ويلفك، الثاني يزاحمك من الجنب، والثالث يتعداك ويسكر عليك
      c.rage -= dt; if (dist > 24 && dist < 110) c.rage = Math.max(c.rage, 1.6); if (c.rage < -1.9 + .42 * this.level && dist > (this.roles[k] === 1 ? 0 : 7)) c.rage = 2.9 + .4 * this.level; const mad = c.rage > 0, role = this.level === 1 ? 0 : this.roles[k], facing = Math.abs(turn(h - Math.atan2(B.vel[0], B.vel[1]))) < 1 || pv < 5; let tx: number, ty: number, quick: number;
      if (direct) {
        const lead = facing ? clamp(dist / Math.max(v, 14), 0, 1.0) : clamp(dist / Math.max(v + 9, 16), 0, 1.6), e = beside > 0 ? 1 : -1; let side = 0, far = 0; quick = mad ? P.top * 1.09 : dist > 45 ? P.top : pv + clamp((dist - 15) * .7, -7, 16);
        if (!facing) { /* جاي من قدام أو من الجنب: على وسط السيارة مباشرة */ far = .3; quick = P.top; } else if (dist < 32) { if (role === 0) { const pit = mad && pv > 9 && ahead > -5.2 && ahead < -.9 && Math.abs(beside) > .9 && Math.abs(beside) < 3.4; if (pit) { side = -e * 1.6; far = 1.2; quick = pv + 2.5; } else if (mad) { side = e * 2.15; far = -2.4; if (ahead > -9) quick = Math.min(quick, pv + 6); } else { side = e * 1.5; far = -13; } } /* يحاذي ركن المؤخرة ثم يلف عليه */ else if (role === 1) { side = e * (mad ? .3 : 4.6); far = mad ? -.5 : .4; if (Math.abs(ahead) < 5) quick = pv + (mad ? 1 : 0) - ahead * 1.4; } else { side = ahead > 4 ? 0 : e * 3.4; far = 11; quick = ahead > 6 && Math.abs(beside) < 3 ? Math.max(0, pv - (mad ? 9 : 4)) : pv + 13; } }
        // واقف؟ يسكرون عليه من كل جهة
        if (pv < 5) { const a = k * 2.1 + .5; side = Math.sin(a) * 3.6; far = Math.cos(a) * 5.2; quick = clamp((Math.hypot(x + q * side + s * far - c.x, y - s * side + q * far - c.y) - 1.5) * 1.3, 0, 18); }
        // يتوقع لفتك: يمشي للمكان اللي بتوصله، مو اللي أنت فيه
        const arc = this.bend * lead * .5 * (pv > 6 ? 1 : 0), ca = Math.cos(arc), sa = Math.sin(arc), ux = B.vel[0] * ca + B.vel[1] * sa, uy = B.vel[1] * ca - B.vel[0] * sa; tx = x + ux * lead + q * side + s * far; ty = y + uy * lead - s * side + q * far;
      } else if (lost && c.at >= L.length) {   // آخر مكان شافوك فيه، ثم كل واحد يمشّط جهة
        const q = this.spot, u = q.h + (k - 1) * .9 + Math.sin(this.unseen * .35 + k * 2) * .5, r = 26 + Math.min(this.unseen, 14) * 6; tx = q.x + Math.sin(u) * r; ty = q.y + Math.cos(u) * r; quick = 15;
      } else {   // على أثرك: يهدّي قبل اللفة بقد حدّتها
        const j = Math.min(c.at, L.length - 1), a = L[j], b = L[Math.min(j + 7, L.length - 1)], g = L[Math.min(j + 2, L.length - 1)], w1 = Math.atan2(g.x - c.x, g.y - c.y), w2 = Math.atan2(b.x - g.x, b.y - g.y), bend = b === g ? 0 : Math.abs(turn(w2 - w1)); tx = a.x; ty = a.y; quick = Math.min(P.top, 15 + 60 * (1 - sst(.25, 1.25, bend))); }
      // نطحة جانبية: يرمي نفسه عليك
      if (mad && direct && c.stun <= 0) { const r = dx * cs - dy * sn, f = dx * sn + dy * cs; if (Math.abs(r) > 1.6 && Math.abs(r) < 6 && Math.abs(f) < 3.6 && v > 8) c.dv = clamp(c.dv + Math.sign(r) * 30 * dt, -9, 9); }
      { const base = !facing ? 2.0 : mad ? 1.65 : dist > 45 ? 1.45 : 1.05; P.kick = c.go < 1.6 && v < 16 ? base * (.45 + .55 * sst(0, 1.6, c.go)) : base; } const go = Math.atan2(tx - c.x, ty - c.y), slip = v > 4 ? Math.atan2(c.dv, c.v) : 0; let err = turn(go - h) * .55 + turn(go - h - slip) * .45; if (dist < 7.5 && pv < 3) { err = 0; quick = 0; }
      // ما يركبون بعض: اللي ورا يفتح للجنب
      for (const o of this.cars) { if (o === c || !o.on) continue; const ox = o.x - c.x, oy = o.y - c.y, f = ox * sn + oy * cs, r = ox * cs - oy * sn; if (f > 0 && f < 7 + Math.max(0, v - o.v) * 1.1 && Math.abs(r) < 2.4) { err -= Math.sign(r || (k - 1) || 1) * .14 * (1 - Math.abs(r) / 2.4 + .3); if (v > o.v + 3 && f < 8 && !mad) quick = Math.min(quick, o.v + 2); break; } }
      // يتفادى سيارات الخط
      for (const o of this.T.cars) { const ox = o.x - c.x, oy = o.y - c.y, f = ox * sn + oy * cs, r = ox * cs - oy * sn; if (f > 0 && f < 9 + Math.max(0, v - o.v) * 1.5 && Math.abs(r) < 2.6 && Math.abs(o.z - c.z) < 3) { err -= Math.sign(r || 1) * (.16 + .10 * (1 - Math.abs(r) / 2.6)); break; } }
      // وعمود أو صخرة قدامه
      if (v > 7) for (const o of W.solidsNear(c.x + sn * v * .55, c.y + cs * v * .55, 4 + v * .5, this.near_ as never) as typeof this.near_) { if (o.kind !== 'fixed') continue; const ox = o.x - c.x, oy = o.y - c.y, f = ox * sn + oy * cs, r = ox * cs - oy * sn, m = 1.5 + o.r; if (f > 0 && f < 4 + v * 1.05 && Math.abs(r) < m) { err -= Math.sign(r || 1) * (.12 + .22 * (1 - Math.abs(r) / m)); break; } }
      if (v > 5) { const see = (t: number) => { const s2 = Math.sin(h + t), q2 = Math.cos(h + t), L = 5 + v * .85; for (let f = 4; f < L; f += 3) if (W.city.at(c.x + s2 * f, c.y + q2 * f)) return f; return 99; }; const f0 = see(0); if (f0 < 99) { const l = see(-.4), r = see(.4), g = l === r ? Math.sign(err || 1) : r > l ? 1 : -1; err += g * (.55 - .3 * f0 / (5 + v * .85)); if (Math.max(l, r, f0) < v * .7) quick = Math.min(quick, 9); } }
      const a = Math.abs(err), goal = quick * (1 - .5 * sst(.5, 1.6, a)); if (c.stun <= 0) { I.turn = clamp(err * 2.4 - c.want * .22, -1, 1); I.gas = goal > v - .5 ? 1 : 0; I.stop = goal < v - 2.5 ? clamp((v - goal) / 9, .15, 1) : 0; if (a > .75 && v > 13 && dist > 9) { I.hand = 1; I.gas = 1; I.stop = 0; } if (c.go < 1.4 && v < 15) { c.want += Math.sin(c.go * 9 + k) * 12 * (1 - c.go / 1.4) * dt; if (a > .9 && v > 2) c.spin += Math.sign(err) * 3.2 * dt; } }   // لفة قوية: يفحط مثلك
      c.stuck = v < 2.5 && dist > 16 ? c.stuck + dt : 0; if (c.stuck > 2.2 || dist > 620) { this.away(c); return; }
    } else I.stop = v > .3 ? .18 : 0;
    // نفس قانون الشاص
    const g1 = W.ground(c.x + sn * 1.5, c.y + cs * 1.5), g0 = W.ground(c.x - sn * 1.5, c.y - cs * 1.5), low = c.z > W.ground(c.x, c.y) + .25, A = this.out, ny = low ? 0 : -9.8 * (g1 - g0) / Math.hypot(3, g1 - g0); if (!low) { law(I, P, c.v, c.dv, 0, ny, A); c.v += (A.y + ny) * dt; c.dv += A.x * dt; c.want += (A.w - c.want) * Math.min(1, 8 * dt); } c.braking = I.stop > .1; c.spin *= Math.exp(-dt * 3); c.yaw = 0;
    { const t = (c.want + c.spin) * dt, a = Math.cos(t), b = Math.sin(t), f = c.v * a + c.dv * b; c.dv = c.dv * a - c.v * b; c.v = f; c.side = turn(h + t); } const s = Math.sin(c.side), q = Math.cos(c.side); c.x += (s * c.v + q * c.dv) * dt; c.y += (q * c.v - s * c.dv) * dt;
    if (this.tick % 4 === this.cars.indexOf(c) % 4) this.touch(c); const g = W.ground(c.x, c.y); if (c.z > g + .03) { c.up -= 9.8 * dt; c.z = Math.max(g, c.z + c.up * dt); if (c.z === g) c.up = 0; } else { c.up = clamp((g - c.z) / dt, 0, v * .22); c.z = g; } const a = W.ground(c.x + s * 1.5, c.y + q * 1.5), b = W.ground(c.x - s * 1.5, c.y - q * 1.5); c.pitch += (Math.atan2(a - b, 3) + (I.gas ? .012 : 0) - I.stop * .05 - c.pitch) * (1 - Math.exp(-dt * 12));
  }
  private pad: Wheel = { turn: 0, gas: 0, stop: 0, hand: 0, back: false }; private pace: Pace = { top: 60, kick: 1, fit: 1, pull: 0, soft: 0 }; private out = { x: 0, y: 0, w: 0 };
  private near_: { x: number; y: number; r: number; kind: string; top: number }[] = [];
  /** أعمدة وحاجز وسيارات */
  private touch(c: Patrol) {
    const W = this.W, w = W.foot(c.x, c.y), off = w.d - WALL, e = off > 0 ? 1 : -1; if (Math.abs(off) < 1.35 && Math.abs(w.z - c.z) < 2 && !medianOpen(c.y)) { const m = 1.35 - off * e; c.x += Math.cos(w.h) * m * e; c.y -= Math.sin(w.h) * m * e; c.v *= .992; c.dv *= .6; c.crush[off > 0 ? 2 : 3] = Math.min(.5, c.crush[off > 0 ? 2 : 3] + .02); }
    if (walled(c.y) && !(c.z > -1.7 && deckAt(c.x, c.y))) for (const q of TRENCH) { const d = c.x - q, m = 1.3 - Math.abs(d); if (m > 0) { c.x += (d > 0 ? 1 : -1) * m; c.v *= .99; c.dv *= .5; } }
    // المباني: مقدمتها ومؤخرتها
    for (const e of [2.2, 0, -2]) { const s = Math.sin(c.side), q = Math.cos(c.side), p = W.city.push(c.x + s * e, c.y + q * e); if (!p) continue; const m = Math.min(p.d + .15, 2.5), into = -((s * c.v + q * c.dv) * p.x + (q * c.v - s * c.dv) * p.y); c.x += p.x * m; c.y += p.y * m; if (into > 5) { c.jolt += into * .5; c.crush[e > 0 ? 0 : 1] = Math.min(1, c.crush[e > 0 ? 0 : 1] + into / 30); } if (into > 0) { c.v *= 1 - Math.min(.7, into / Math.max(Math.abs(c.v), 4) * .8); c.dv *= .4; const w = turn(Math.atan2(-p.y, p.x) - c.side), w2 = turn(w + Math.PI), g = Math.abs(w) < Math.abs(w2) ? w : w2; c.spin += Math.sign(g) * Math.min(1.4, into * .12) * (e > 0 ? 1 : 0); } }
    // ما يدخل مبنى أبدًا: لو صار وسطه جوّا يرجع لآخر مكان سليم
    { const g = this.safe.get(c); if (!W.city.at(c.x, c.y)) { if (g) { g[0] = c.x; g[1] = c.y; } else this.safe.set(c, [c.x, c.y]); } else if (g && Math.hypot(g[0] - c.x, g[1] - c.y) < 12) { c.x = g[0]; c.y = g[1]; c.v *= .3; c.dv = 0; c.spin *= .4; } }
    for (const o of W.solidsNear(c.x, c.y, 3, this.near_ as never) as typeof this.near_) { if (o.kind !== 'fixed' || o.top < c.z + .2) continue; const dx = c.x - o.x, dy = c.y - o.y, l = Math.hypot(dx, dy) || 1, m = 1.25 + o.r - l; if (m <= 0) continue; c.x += dx / l * m; c.y += dy / l * m; if (c.v > 6) { c.jolt += c.v * .6; c.crush[0] = Math.min(1, c.crush[0] + c.v / 26); c.v *= .25; c.spin += (Math.random() - .5) * 2; } }
    for (const o of this.T.cars) { const dx = o.x - c.x, dy = o.y - c.y, l = Math.hypot(dx, dy); if (l > 3.6 || Math.abs(o.z - c.z) > 3) continue; const s = Math.sin(o.side), q = Math.cos(o.side), vx = Math.sin(c.side) * c.v, vy = Math.cos(c.side) * c.v, rel = ((vx - s * o.v) * dx + (vy - q * o.v) * dy) / (l || 1); if (rel > 1) { const k = rel * (o.model === 4 ? .15 : .55); if (o.ours) { o.v = Math.max(0, o.v + k * (dx * s + dy * q) / l); o.dv += k * (dx * q - dy * s) / l; if (rel > 5) { o.hit = Math.max(o.hit, .01); o.spin += Math.sign(dx * q - dy * s) * k * .1; o.crush[1] = Math.min(1, o.crush[1] + rel / 22); } } c.v = Math.max(0, c.v - rel * .5); c.jolt += rel * .5; c.crush[0] = Math.min(1, c.crush[0] + rel / 26); } const m = 3.6 - l; c.x -= dx / (l || 1) * m * .2; c.y -= dy / (l || 1) * m * .2; }
  }

  // ---------------------------------------------------------------- الإعادة
  private log: { t: number; a: Float32Array; p: Float32Array | null }[] = []; private now: Float32Array | null = null;
  private state() { const a = new Float32Array(ALL * LOG); this.cars.forEach((c, k) => a.set([c.x, c.y, c.z, c.side, c.yaw, c.pitch, (c.on ? 1 : 0) + (c.siren ? 2 : 0) + (c.braking ? 4 : 0) + (c.wear >= 1 ? 8 : 0) + c.look * 16, pack(c.crush), c.v, c.dv, c.go], k * LOG)); return a; }
  keep(t: number) { const L = this.log; if (L.length && t < L[L.length - 1].t) L.length = 0; L.push({ t, a: this.state(), p: this.props.length ? this.things() : null }); if (L.length > 2800) L.splice(0, 100); }
  private things() { return Float32Array.from(this.props.flatMap(p => [p.kind, p.x, p.y, p.z, p.yaw, p.tip])); } private hers: Prop[] | null = null;
  private lay(a: Float32Array | null) { this.props.length = 0; if (a) for (let i = 0; i < a.length; i += 6) this.props.push({ kind: a[i], x: a[i + 1], y: a[i + 2], z: a[i + 3], yaw: a[i + 4], tip: a[i + 5], vx: 0, vy: 0, vz: 0, spin: 0, roll: 0, free: false, floor: a[i + 3] }); }
  private was: number[] = [];
  at(t: number | null) {
    const L = this.log; if (t === null) { if (this.now) { this.show(this.now, this.now, 0); this.cars.forEach((c, k) => { c.wear = this.was[k]; }); if (this.hers) { this.props.length = 0; this.props.push(...this.hers); this.hers = null; } } this.now = null; return; } if (!this.now) { this.now = this.state(); this.was = this.cars.map(c => c.wear); this.hers = [...this.props]; } if (!L.length) return; let i = 0, j = L.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (L[m].t <= t) i = m; else j = m; } this.lay(L[i].p); this.show(L[i].a, L[j].a, clamp((t - L[i].t) / Math.max(L[j].t - L[i].t, 1e-3), 0, 1));
  }
  private show(a: Float32Array, b: Float32Array, u: number) { this.cars.forEach((c, k) => { const o = k * LOG, far = Math.hypot(b[o] - a[o], b[o + 1] - a[o + 1]) > 30, m = (n: number) => far ? a[o + n] : a[o + n] + (b[o + n] - a[o + n]) * u, f = a[o + 6]; c.x = m(0); c.y = m(1); c.z = m(2); c.side = a[o + 3] + (far ? 0 : turn(b[o + 3] - a[o + 3]) * u); c.yaw = m(4); c.pitch = m(5); c.on = (f & 1) > 0; c.siren = (f & 2) > 0; c.braking = (f & 4) > 0; c.wear = f & 8 ? 1 : 0; c.look = f >> 4; unpack(a[o + 7], c.crush); c.v = m(8); c.dv = m(9); c.go = a[o + 10]; }); }
}
/** أربع جهات (قدام، ورا، يسار، يمين) في رقم واحد */
export const pack = (q: number[]) => q.reduce((s, x, k) => s + Math.round(clamp(x, 0, 1) * 15) * 16 ** k, 0);
export const unpack = (n: number, o: number[]) => { for (let k = 0; k < 4; k++) { o[k] = (n % 16) / 15; n = Math.floor(n / 16); } };
