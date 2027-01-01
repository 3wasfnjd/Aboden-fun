/**
 * One session: the car in the wood behind the menu, the start, the stage against the clock, the finish, the replay.
 *
 *   const game = new Game(track, null, settings); game.input.attach(window, canvas);
 *   every frame: game.input.enabled = !ui.modal; game.update(seconds since the last frame); then draw game.car from game.view.matrix, play game.events, ui.update(game.hud)
 *
 * No DOM in here: everything also runs in Node, much faster than real time.
 */
import { reel } from '../reel.ts';
import { DESERT, DUNES, LANE, LANES, ROAD, WORLD } from '../map.ts';
import { PERIOD, RING, type World } from '../world/world.ts';
import { Challenges, type Challenge, type Place } from './challenges.ts';
import { soon } from './soon.ts';
import { Traffic } from './traffic.ts';
import { Police } from './police.ts';
import type { DesertTrack } from '../world/desert.ts';
import type { CameraMode, CarEvent, CarState, HudState, Phase, Settings, Weather } from '../types.ts';
import { DEFAULT_SETTINGS } from '../types.ts';
import { centrePoint, type Track } from '../world/track.ts';
import { Car, type Controls } from '../physics/car.ts';
import { Driver, newInput, type DriverMode } from '../physics/driver.ts';
import { Ai, PACE, Plan } from '../physics/ai.ts';
import { lerpCar, newCarState, turn } from '../physics/state.ts';
import { CAR, DT } from '../physics/params.ts';
import { Cameras, reach, lowest, LINE, MENU, POSTER, STOP, stopFor, type Shot, type View } from './cameras.ts';
import { Drift } from './drift.ts';
import { Duel } from '../online/duel.ts';
import { Director } from './director.ts';
import { Helmet } from './helmet.ts';
import { Input } from './input.ts';
import { over, Air } from '../weather.ts';
import { FINISH, newWeather, paceNotes, SPLITS, START, weatherAt, type Note } from './stage.ts';
import { fingerprint, Recorder, round, type Recorded } from './record.ts';
import { Roam, type Body as Spot } from './roam.ts';
import { Ghost, loadBest, saveBest, Tape, TAPE_HZ, type Best } from './tape.ts';
import { carMatrix, clamp, lookAt, sst } from './mat.ts';
import { Damage } from '../damage/model.ts';
import type { DamageNow } from '../damage/types.ts';
import { cos, hypot, sin } from '../physics/num.ts';

/** Seconds of the countdown, the first time and when somebody tries again; penalties for a reset and for cutting a corner. */
const COUNT = 5, AGAIN = 3, RESET = 5, CUT = 5;
/** Metres that somebody has to win beside the road before it counts as cutting. */
const GAIN = 8;
/** A car is stuck when it does not get this far away from its place with the throttle open: metres and seconds. The second pair is for one that rocks to and fro beside the road. */
const MOVED = 2.5, STUCK = 3.5, ROCKED = 8, ROCKING = 6.5;
/** After so many seconds in the forest nobody finds the road again. */
const LOST = 15;
const CYCLE: CameraMode[] = ['chase', 'bonnet', 'cinema'];

export class Game {
  readonly track: Track; settings: Settings; readonly input = new Input();
  /** state of the car for this picture */
  readonly car: CarState = newCarState();
  /** what happened since the last picture */
  readonly events: CarEvent[] = [];
  readonly hud: HudState; readonly weather: Weather = newWeather(); readonly view: View; readonly notes: Note[];
  /** car of the best run at this moment, or null */
  ghost: CarState | null = null;
  /** how clearly the ghost may be seen, 0 … 1: nothing while it is as near as the own car */
  ghostShow = 0;
  /** posts, signs and tape that lie on the ground: 1 per index of track.solids */
  readonly broken: Uint8Array;
  /** what is bent and broken since the start, and the moment of it that belongs to this picture; only to be looked at, the car drives as before */
  readonly damage: DamageNow; private hurt: Damage;
  /** camera that the player has chosen; camera behind the menu; both may be set */
  camera: CameraMode = 'chase'; menuCamera: CameraMode = 'trackside';
  /** the simulation behind `car` */
  readonly body: Car; readonly driver: Driver; readonly ai: Ai;
  phase: Phase = 'menu';
  /** the computer drives, also during a stage (tests, pictures) */
  auto = false;
  /** Do the times count? false = nothing is read from the browser or kept there, no ghost (tests). */
  get counts() { return this.keep; }
  set counts(v: boolean) { this.keep = v; this.best = v ? loadBest() : null; this.hud.best = this.best?.time ?? null; if (!v) this.ghost = null; }
  /** seconds of the replay; speed of the replay, 0 = stands */
  playT = 0; playRate = 1;

  private keep = true; private cams: Cameras; private director: Director; /** the slow look at the car before the first start */ private intro = false; /** the camera in front of which the car stops */ private last: Shot = STOP; private anchorX = 0; private anchorY = 0; private rockX = 0; private rockY = 0; private rocking = 0; private rest = 0; private helmet = new Helmet(); private a = newCarState(); private b = newCarState(); private left = 0; /** 60 states of the car a second, from the countdown to the stop behind the finish */ readonly tape = new Tape(); private record = new Recorder(); private tick = 0; private best: Best | null; private ghostCar = newCarState(); private mode: DriverMode = { analogSteer: false, analogPedals: false, help: .5, gearbox: 'auto' }; private inp = newInput();
  private clock = 0; private count = 0; private before: Phase = 'drive'; private counting = false; private t0 = 0; private pen = 0; /** times at the splits with the penalties, to compare with the best run */ private totals: number[] = []; private nextSplit = 0; private top = 0; private lastS = 0; private wrong = 0; /** metres driven and seconds spent beside the road, and where it was left */ private out = 0; private away = 0; private outS = 0; private flip = 0; private stuck = 0;  private noteAt = 0; private P = centrePoint(); private fps = 60; private evAt = 0; private brAt = 0; private endT = 0;

  /** `run` is not needed any more (the track knows the run of the film) and may be null. */
  constructor(track: Track, run: unknown = null, settings: Settings = DEFAULT_SETTINGS) {
    void run; this.track = track; this.settings = { ...settings }; this.body = new Car(track); this.body.events = this.events; const hurt = this.hurt = new Damage(track); this.damage = { state: hurt, t: 0 }; hurt.onEvent = e => { this.events.push(e); }; this.body.body.onTouch = q => { if (this.harm && this.phase !== 'menu') this.hurt.touch(q, this.tick / 480, this.body); }; this.broken = this.body.body.broken; this.driver = new Driver(this.body); this.ai = new Ai(this.body, new Plan(track, PACE, FINISH + 74)); this.cams = new Cameras(track); this.director = new Director(track); this.view = this.cams.view; this.notes = paceNotes(track); this.best = loadBest();
    if (WORLD) (this as { roam: Roam | null }).roam = new Roam(this.world!); if (WORLD) (this as { quests: Challenges | null }).quests = new Challenges(this.world!); if (ROAD || WORLD) { const t = new Traffic(track); (this as { traffic: Traffic | null }).traffic = t; this.body.body.traffic = t; (track as unknown as { traffic: Traffic }).traffic = t; if (this.world) { const p = new Police(this.world, t); (this as { police: Police | null }).police = p; this.body.body.chasers = p.cars; (track as unknown as { police: Police }).police = p; } } this.hud = { phase: 'menu', countdown: COUNT, time: 0, speed: 0, gear: 1, rpm: 0, progress: 0, toGo: FINISH - START, splits: [], best: this.best?.time ?? null, note: null, wrongWay: false, offRoad: false, result: null, fps: 60, penalties: 0 }; this.toMenu(); this.update(0);
  }

  /** العالم المفتوح والتحديات */ readonly quests: Challenges | null = null; place: Place = 'yard'; /** نقاط التفحيط */ readonly drift = new Drift(() => this.keep); private get world(): World | null { return WORLD ? this.track as unknown as World : null; } private mood = 0;
  /** تبدأ من مكان: الخط السريع، بداية طريق النفود، أو الطريق الزراعي */
  spawn(p: Place) { const W = this.world!; this.place = p; this.police?.reset(); this.repair(); W.zq = 1e9; const q = p === 'yard' ? W.on('yard', 8, -8) : p === 'highway' ? W.highway.point(560, LANES[1]) : p === 'midan' ? W.highway.point(9000, LANES[1]) : p === 'kafd' ? W.highway.point(9860, LANES[1]) : p === 'khuzam' ? { x: 2470, y: RING - 17, h: Math.PI / 2 } : p === 'thumamah' ? { x: 3300, y: RING - 6, h: Math.PI / 2 } : p === 'olaya' ? W.on('العليا', 1120, 5.6) : W.on('خدمة الملك فهد', 2960, 0); this.traffic?.reset(W.highway.project(q.x, q.y).s); this.put(q.y, q.x, 0, q.h); this.mood = W.mood(q.x, q.y); }
  /** يبدأ تحديًا من القائمة */
  challenge(c: Challenge) { if (this.phase === 'pause') this.resume(); if (this.phase !== 'drive') this.start(); const q = this.quests!.begin(c), W = this.world!; this.place = c.place; W.zq = 1e9; this.traffic?.reset(W.highway.project(q.x, q.y).s); this.put(q.y, q.x, 0, q.h); this.mood = W.mood(q.x, q.y); this.body.write(this.car); this.repair(); this.police?.reset(); this.take(c); this.quests!.note = null; }
  /** يبدأ التحدي وأنت مكانك */
  take(c: Challenge) { this.quests!.start(c, this.traffic, this.car); if (c.chase) this.police?.begin(c.chase); }
  /** النفود: كم علم وصلنا له، وآخر مكان سليم نرجع له */
  private flag = 0; private safe = { s: START, d: 0, yaw: 0, at: 0 }; private get flags() { return DUNES ? (this.track as unknown as DesertTrack).flags : []; } readonly traffic: Traffic | null = null; readonly police: Police | null = null;
  /** جولة أونلاين: بدون سيارات الخط والدوريات الآلية والتحديات، والاستراحة ما توقف اللعبة */ online: Duel | null = null; private place_ = { i: 0, n: 1 };
  /** يدخل الجولة، أو يطلع منها (null) */
  duel(d: Duel | null, i = 0, n = 1) {
    const B = this.body; if (!d) { if (!this.online) return; this.online.untune(B); this.online = null; (this.track as unknown as { online: unknown }).online = null; B.body.chasers = this.police!.cars; this.traffic!.off = false; this.jailed = 0; this.toMenu(); return; }
    this.online?.untune(B); this.online = d; (this.track as unknown as { online: Duel }).online = d; this.quests?.stop(); this.quests && (this.quests.offer = null); this.police!.reset(); this.traffic!.hide(); B.body.chasers = d.cars; this.jailed = 0; this.hazard = false; this.camera = 'chase'; this.place_ = { i, n }; this.start(); d.tune(B); this.line_();
  }
  private line_() { const W = this.world!, q = this.online!.place(W, this.place_.i, this.place_.n); W.zq = 1e9; this.put(q.y, q.x, 0, q.h); this.mood = 0; this.body.write(this.car); }
  // ---------------------------------------------------------------- وقف الزمن
  /** الزمن واقف والكاميرا تتجول، في القيادة وفي الإعادة */ frozen = false; readonly roam: Roam | null = null;
  /** سرعة الزمن: يبطى لين يوقف، ويرجع بهدوء. back = باقي رجوع الكاميرا لمكانها ١ … ٠ */ private tempo = 1; private back01 = 0; private iceView = new Float64Array(16); private iceFov = 60; private spots: Spot[] = [];
  get canFreeze() { return !!this.roam && !this.frozen && (this.phase === 'replay' || (this.phase === 'drive' && !this.online && !this.jailed)); }
  private around() { const o = this.spots; o.length = 0; for (const c of this.traffic?.cars ?? []) o.push({ x: c.x, y: c.y, z: c.z, h: c.side + c.yaw }); for (const c of this.police?.cars ?? []) if (c.on) o.push({ x: c.x, y: c.y, z: c.z, h: c.side + c.yaw }); return o; }
  freeze() { if (!this.canFreeze) return; this.frozen = true; this.back01 = 0; this.input.clear(); this.iceCut = this.roam!.begin(this.view, this.car, this.around()); }
  private iceCut = false;
  thaw() { if (!this.frozen) return; this.frozen = false; this.iceView.set(this.view.matrix); this.iceFov = this.view.fov; this.back01 = 1; this.input.clear(); }
  /** بدون رجوع ناعم: خرجنا من القيادة أو من الإعادة */
  private melt() { this.frozen = false; this.tempo = 1; this.back01 = 0; }
  tour(on: boolean) { if (this.frozen) this.roam!.follow(this.car, this.around(), on); }
  /** الكاميرا ترجع من مكان الجولة لكاميرا اللعب، إذا كانت قريبة وما بينهم مبنى */
  private rejoin(dt: number) {
    const V = this.view, m = V.matrix, o = this.iceView; if (this.back01 === 1) { const l = Math.hypot(m[12] - o[12], m[13] - o[13], m[14] - o[14]); if (V.inCar || l > 45 || this.world!.city.reach(o[12], o[13], o[14], m[12], m[13], m[14]) < 1) { this.back01 = 0; V.cut = true; return; } }
    this.back01 = Math.max(0, this.back01 - dt / 1.1); const k = sst(0, 1, this.back01); if (k <= 0) return; if (V.inCar) { this.back01 = 0; V.cut = true; return; } V.cut = false; const mix = (i: number) => m[i] + (o[i] - m[i]) * k, fx = -mix(8), fy = -mix(9), fz = -mix(10), x = mix(12), y = mix(13), z = Math.max(mix(14), this.world!.ground(mix(12), mix(13)) + .3);
    // نظرتين متعاكستين ما بينهم وسط: نطالع السيارة
    const l = Math.hypot(fx, fy, fz), c = this.car; if (l > .35) lookAt(x, y, z, x + fx, y + fy, z + fz, 0, m); else lookAt(x, y, z, c.x, c.y, c.z + .9, 0, m); V.fov += (this.iceFov - V.fov) * k;
  }
  // ---------------------------------------------------------------- commands
  /** سيارة جديدة في نفس المكان */
  refit() { this.melt(); const B = this.body, yaw = B.yaw; B.refit(); this.online?.retune(B); this.police?.reset(); if (this.phase === 'replay') this.endReplay(); this.clear(); if (this.phase === 'menu') this.toMenu(); else this.put(B.s, B.d, 0, DUNES ? yaw : 0); }
  /** Go to the start line; the clock begins to count down. */
  start() { this.auto = false; this.line(0); }
  /** Once more, with a shorter countdown. */
  restart() { this.line(0); }
  /** The computer drives the stage with clock and instruments, from the place `s` at full speed or from the start line. */
  demo(s = START) { this.line(COUNT); this.auto = true; if (s > START) { this.traffic?.reset(s); this.count = 0; this.phase = 'drive'; this.put(s, this.ai.plan.offset(s), this.ai.plan.speed(s)); this.clock = 0; this.nextSplit = SPLITS.filter(q => q * this.track.length < s).length; } this.update(0); }
  /** The car stands in the wood behind the menu. */
  toMenu() { this.melt(); this.phase = 'menu'; this.auto = false; this.ghost = null; this.clear(); this.body.body.mend(); this.count = 0; if (this.world) { const W = this.world, q = W.on('yard', 8, -8); this.quests?.stop(); this.police?.reset(); this.traffic?.reset(W.highway.project(q.x, q.y).s); W.zq = 1e9; this.put(q.y, q.x, 0, q.h); this.mood = 0; return; } this.traffic?.reset(MENU.s); this.put(MENU.s, MENU.d, 0); }
  pause() { if (this.frozen) return; if (this.online) { this.online.menu = true; return; } if (this.phase === 'drive' || this.phase === 'countdown') { this.before = this.phase; this.phase = 'pause'; this.input.clear(); } }
  resume() { if (this.phase === 'pause') { this.phase = this.before; this.input.clear(); } }
  /** إعادة المشاهدة من أي مكان: آخر جزء من الشريط، ومنها نرجع لنفس لحظة القيادة. */
  get canReplay() { return this.tape.n > 90; }
  replay() {
    if (this.online || !this.canReplay || this.phase === 'replay' || this.phase === 'menu') return; this.back_ = this.phase === 'finish' ? 'finish' : 'drive'; if (DESERT || !this.auto) this.director.planFree(this.tape, { fast: reel.style.fast, slow: reel.style.slow, best: reel.best }); else this.director.plan(this.tape, this.t0, this.last); this.melt(); this.phase = 'replay'; this.film.hold = false; this.seek(Math.max(this.director.first, this.director.end - 25)); this.ghost = null; this.input.clear();
  }
  /** المونتاج من جديد: ستايل ثاني أو أفضل اللحظات */
  recut() { if (this.phase !== 'replay') return; const t = this.playT; this.director.planFree(this.tape, { fast: reel.style.fast, slow: reel.style.slow, best: reel.best }); this.seek(reel.best ? this.director.first : t); }
  private back_: Phase = 'drive';
  /** الإعادة: المخرج يختار اللقطات، واللاعب يوقفها أو يسحب الشريط */
  readonly film = { hold: false };
  get reel() { return { t: this.playT, end: this.director.end }; }
  seek(t: number) { const T = this.tape; this.playT = clamp(t, this.director.first, this.director.end); this.playRate = 1; this.evAt = T.events.findIndex(q => q.t > this.playT); if (this.evAt < 0) this.evAt = T.events.length; this.brAt = 0; this.broken.fill(0); while (this.brAt < T.broken.length && T.broken[this.brAt].t <= this.playT) this.broken[T.broken[this.brAt++].index] = 1; this.cams.jump(); }
  endReplay() { if (this.phase !== 'replay') return; this.melt(); this.damage.state = this.hurt; this.phase = this.back_; this.traffic?.at(null); this.police?.at(null); { const q = this.air.recall(null); if (q) this.mood = q[0]; } for (const q of this.tape.broken) this.broken[q.index] = 1; this.save(this.b); this.save(this.a); lerpCar(this.a, this.b, 1, this.car); this.lean(this.tick / 480); this.cams.jump(); this.input.clear(); }
  /** Tests and pictures: blows without a drive, see Damage.strike(). The next picture tells of them, so they are heard as well. */
  strike(text: string) { const n = this.events.length; this.hurt.strike(text, this.tick / 480, this.body); this.struck.push(...this.events.splice(n)); }
  private struck: CarEvent[] = [];
  setSettings(s: Settings) { this.settings = { ...s }; }
  /** Put the car back on the road (key R): where it left the road, not where it came to rest. Costs five seconds. */
  reset() { if (this.online?.cornered || this.online && this.jailed > 0) { this.told = { text: 'ما تقدر والشرطة عندك', good: false }; return; } if (this.driving) this.record.back(); if (this.hurt.wear > .02 || this.hurt.any || this.police?.shots.any) { this.repair(); this.told = { text: 'السيارة جديدة', good: true }; } this.back(); }
  /** الحوادث تأثر على السيارة؟ هذي النسخة لا: ترتد وتكمل سليمة. الفحص يشغلها */ harm = false;
  private told: { text: string; good: boolean } | null = null;
  /** يرجّع السيارة سليمة. الضرر القديم يبقى للإعادة */
  private past: { until: number; state: Damage }[] = [];
  private parked = 0;
  repair() { const B = this.body; B.fit = 1; B.pull = 0; this.police?.shots.mend(this.tick / 480); if (!this.hurt.any) return; const old = this.hurt; this.past.push({ until: this.tick / 480, state: old }); if (this.past.length > 6) this.past.shift(); this.fresh(); }
  private fresh() { const h = this.hurt = new Damage(this.track); h.onEvent = e => { this.events.push(e); }; this.damage.state = h; }
  /** الحادث يأثر: المكينة تضعف والدركسون يسحب */
  private limp() { const h = this.hurt, B = this.body, w = h.wear; const S = this.police?.shots; B.fit = Math.max(.36, (1 - .62 * sst(.22, 1, w)) * (S?.fit ?? 1)); const a = h.bent; B.pull = clamp((a[0].toe + a[1].toe) * .5, -.02, .02) * sst(.1, .5, w) + (S?.pull ?? 0); }
  private back() {
    if (this.world) { if (this.world.inYard(this.body.pos[0], this.body.pos[1])) { this.put(this.body.pos[1], this.body.pos[0], 0, this.body.yaw); return; } const q = this.world.rescue(this.body.pos[0], this.body.pos[1]); this.put(q.y, q.x, 0, q.h); return; }
    if (DUNES) { const p = this.safe; this.put(p.s, p.d, 0, p.yaw); return; } if (ROAD) { this.put(clamp(this.body.s, 0, this.track.length), clamp(this.body.d, -LANE, 7), 0); return; }
    const s = clamp(this.body.s - 2, START, FINISH + 60), d = this.track.sample(s, this.P).lineD * .6; this.put(s, d, 0);
  }
  /** The clock runs and somebody drives. (`phase` changes with the picture, this with the step of the physics.) */
  private get driving() { return this.phase === 'drive' || (this.phase === 'countdown' && this.count <= 0); }
  /** Drive a written run again, as fast as the machine can; afterwards the game stands in front of its time card, or in the drive when the run never came to the finish. See check.ts. */
  again(r: Recorded) {
    this.auto = false; this.line(r.countdown * DT > (COUNT + AGAIN) / 2 ? COUNT : AGAIN); const i = this.inp, m = this.mode, set = (help: number, flags: number) => { m.help = help / 100; m.gearbox = flags & 1 ? 'manual' : 'auto'; m.analogSteer = !!(flags & 2); m.analogPedals = !!(flags & 4); }; Object.assign(m, r.mode); i.steer = i.throttle = i.brake = i.handbrake = 0; i.shiftUp = i.shiftDown = false;
    for (const c of r.changes) { for (let n = c.after; n > 0 && this.phase !== 'finish'; n -= 8) { this.events.length = 0; this.steps(Math.min(n, 8), false); } if (this.phase === 'finish') break; if (c.back && this.driving) this.back(); i.steer = c.steer / 127; i.throttle = c.gas / 255; i.brake = c.brake / 255; i.handbrake = c.hand / 255; i.shiftUp = c.up; i.shiftDown = c.down; set(c.help, c.flags); }
    this.events.length = 0; this.input.clear(); this.show();
  }
  /** Tangent of half the height of the picture, told by whoever draws it: the view out of the cockpit may go down only as far as there is a floor. */
  set open(x: number) { this.cams.open = x; }
  /** How fast the world runs: 1, less in the slow motion of the replay, 0 while it is held. Rain, wind and spray should follow. */
  get flow() { return this.tempo * (this.phase === 'replay' ? this.film.hold ? 0 : Math.min(1, Math.abs(this.playRate)) : this.phase === 'drive' ? this.slowed : 1); }
  /** لحظة الحادث الشنيع تمر ببطء: أقل من ثانية، ومرة كل عدة ثواني */
  private slowed = 1; private slowT = 9; private jerkAt = -1;
  private stun_(dt: number) {
    this.slowT += dt; if (this.phase !== 'drive' || this.auto || this.online) return this.slowed = 1; const J = this.hurt.jerks, q = J[J.length - 1], t = this.tick / 480; if (q && q.t !== this.jerkAt && t - q.t < .12 && Math.hypot(q.x, q.y, q.z) > 9.5) { this.jerkAt = q.t; if (this.slowT > 5) this.slowT = 0; }
    const s = this.slowT; return this.slowed = s < .42 ? .26 : s < .85 ? .26 + .74 * sst(.42, .85, s) : 1;
  }

  private fine(sec: number) { this.pen += sec; }
  private clear() { this.clock = 0; this.pen = 0; this.totals = []; this.nextSplit = 0; this.top = 0; this.counting = false; this.tape.clear(); this.past.length = 0; this.hurt.clear(); this.body.fit = 1; this.body.pull = 0; this.police?.shots.clear(); this.tick = 0; this.wrong = this.out = this.flip = this.stuck = this.rest = this.rocking = 0; this.noteAt = 0; const h = this.hud; h.splits = []; h.result = null; h.wrongWay = h.offRoad = false; h.note = null; h.penalties = 0; h.time = 0; }
  private line(count: number) { this.melt(); this.phase = 'countdown'; this.count = count; this.intro = false; this.clear(); this.body.body.mend(); this.flag = 0; this.safe = { s: START, d: ROAD ? LANE : 0, yaw: 0, at: 0 }; if (WORLD) { this.quests?.stop(); this.spawn(this.place); } else { this.traffic?.reset(START); this.put(START, ROAD ? LANE : 0, 0); } this.cams.jump(); this.input.clear(); this.inp.shiftUp = this.inp.shiftDown = false; this.listen(); this.record.start(Math.round(count / DT), this.mode, fingerprint(this.track)); if (this.keep) this.best ??= loadBest(); this.hud.best = this.best?.time ?? null; }
  private put(s: number, d: number, v: number, yaw = 0) { this.body.place(s, d, yaw, v); this.driver.reset(); this.ai.reset(); this.helmet.reset(); this.body.write(this.a); this.body.write(this.b); this.left = 0; this.lastS = s; this.flip = this.stuck = this.out = this.away = this.wrong = 0; this.outS = s; this.anchorX = this.anchorY = this.rockX = this.rockY = 1e9; this.tape.jump(); this.drift.clear(); this.hurt.lift(this.tick / 480); this.cams.jump(); }

  // ---------------------------------------------------------------- one picture
  update(realDt: number) {
    const real = clamp(realDt, 0, .1); if (this.frozen) this.tempo = this.tempo < .04 ? 0 : this.tempo * Math.exp(-real * 9); else if (this.tempo < 1) this.tempo = Math.min(1, this.tempo + real * (.35 + this.tempo * 1.6));
    const dt = this.tempo * real * (this.tempo > 0 ? this.stun_(realDt) : this.slowed), I = this.input; this.events.length = 0; this.events.push(...this.struck.splice(0)); if (realDt > 0) this.fps += (1 / Math.max(realDt, 1e-3) - this.fps) * .05; const G = this.car; I.moving = this.phase !== 'countdown' && Math.hypot(G.vx, G.vy) > 1.6; I.reach = reach(this.view.mode); I.low = lowest(this.view.mode, this.cams.open); I.poll(dt); this.rear = this.phase === 'drive' && this.quests?.active?.kind === 'back'; if (this.rear) I.look.back = true; this.commands();
    if (this.frozen && this.tempo === 0) { this.stroll(real); this.show(); return; }
    if (this.phase === 'replay') this.play(dt); else if (this.phase !== 'pause') this.simulate(dt);
    const c = this.car; weatherAt(c.s, this.weather); if (this.world) this.sky(dt); const ph = this.phase, film = ph === 'replay', line = this.intro && ph === 'countdown' && this.count > COUNT - 2, watch: CameraMode = film ? 'trackside' : ph === 'menu' ? this.menuCamera : line || (ph === 'finish' && this.endT > 1.6) ? 'trackside' : this.camera, V = this.cams; V.shot = ph === 'menu' ? POSTER : line ? LINE : film ? this.director.at(this.playT).shot : !DESERT && ph === 'finish' && c.s > STOP.from ? this.last : this.director.shotAt(c.s); V.side = ph === 'menu' ? 0 : ph === 'finish' ? -.14 : 0; V.outside = ph === 'menu'; I.keep = watch === 'free'; V.jerks = this.hurt.jerks; V.now = film ? this.playT + this.tape.base : this.tick / 480;
    V.calm = film || ph !== 'drive' ? 1 : this.police?.chase || this.jailed > 0 ? .3 : this.sliding ? .35 : this.quests?.active ? .5 : 1;
    if (watch === 'cinema') { const q = V.cinema.scene, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw); q.sliding = this.sliding; q.chased = !!this.police?.chase; q.cars = this.traffic?.cars ?? []; q.busy = !!this.quests?.active || this.jailed > 0 || !!this.traffic?.cars.some(o => { const dx = o.x - c.x, dy = o.y - c.y, f = dx * sn + dy * cs; return f > -22 && f < 75 && Math.abs(dx * cs - dy * sn) < (f < 20 ? 11 : 5) && Math.abs(o.z - c.z) < 5; }); }
    if (this.phase !== 'pause' || realDt === 0) { const k = watch === 'cockpit' || watch === 'bonnet' ? 0 : .95 * sst(.25, .7, Math.abs(c.roll)), sr = Math.sin(c.roll) * k, zr = (1.45 - Math.cos(c.roll)) * k, dx = Math.cos(c.yaw) * sr, dy = -Math.sin(c.yaw) * sr; c.x += dx; c.y += dy; c.z -= zr; this.cams.update(c, watch, this.settings, I.look, dt, this.phase === 'pause' || (film && this.film.hold), film ? this.playRate : 1); c.x -= dx; c.y -= dy; c.z += zr; if (k) carMatrix(c.x, c.y, c.z, c.yaw, c.pitch, c.roll, this.cams.view.car); /* الكاميرا وحدها تنزاح، السيارة تبقى مكانها */ if (this.frozen) this.stroll(real); else if (this.back01 > 0) this.rejoin(real); } this.show(); if (this.phase === 'drive' || this.phase === 'countdown') this.shake(dt);
  }

  /** الكاميرا الحرة والزمن واقف. لوحة المفاتيح ويد التحكم تمشي مثل العصا */
  private stroll(dt: number) {
    const R = this.roam!, c = this.car, V = this.view, k = this.input.drive, y = k.throttle - k.brake; if (Math.abs(k.steer) + Math.abs(y) > .06) { R.glide(k.steer, y); this.keyed = true; } else if (this.keyed) { this.keyed = false; R.glide(0, 0); } (this.track as unknown as { zq: number }).zq = c.z + 1.4; R.tall = reel.live && reel.tall; R.update(dt, c, this.around(), V); V.cut = this.iceCut; this.iceCut = false;
  }
  private keyed = false;

  /** الجو يتغير مع المكان: صحو على الخط والنفود، وعلى الطريق الزراعي غيم ومطر وشمس واطية من بين الشجر */
  readonly air = new Air();
  private sky(dt: number) {
    const c = this.car, o = this.weather, W = this.world!, film = this.phase === 'replay', then = film ? this.air.recall(this.damage.t, this.mood, this.hazard ? 1 : 0) : null; if (then) { this.mood = then[0]; this.blinks = then[1] > .5; } else { this.mood += (W.mood(c.x, c.y) - this.mood) * (1 - Math.exp(-dt * .9)); this.blinks = this.hazard; } const m = this.mood, t = film ? this.damage.t : this.tick / 480, gap = .5 + .5 * Math.sin(t * .11 + 1) * Math.cos(t * .043), e = 27; o.wet = m; o.rain = sst(.45, .85, m) * (.35 + .5 * sst(.2, .8, .5 + .5 * Math.sin(t * .05))); o.sun = 1 - m * .42 * (1 - gap); o.fog = 1; o.sky = 1 - .22 * m; const A = this.air; if (!film) { A.step(dt, this.phase === 'menu', this.phase === 'pause'); if (this.phase !== 'menu' && this.phase !== 'pause') A.keep(this.tick / 480, m, this.hazard ? 1 : 0); } o.air = A; o.rain = Math.max(o.rain, A.rain); o.sunElevation = A.high * Math.PI / 180; this.body.slick = Math.max(A.wet, m * .8);
    if (this.quests && this.phase === 'drive' && !this.auto) { const q = this.quests; if (!this.online) q.step(dt, c, this.events, { traffic: this.traffic, police: this.police, air: this.body.air, drift: this.drift.points, two: this.body.two }); this.drift.extra = this.online?.dare ? 2 : 1; if (!this.online || this.online.team === 'drift') this.drift.step(dt, c, this.events); }
    this.flash(dt);
    { const q = this.quests; if (this.police) this.police.quiet = !!q?.active && !q.active.chase; if (!this.online) { over.wx = q?.active?.wx ?? null; over.hour = q?.active?.hour ?? null; } (W as unknown as { goal: unknown }).goal = this.phase === 'replay' ? null : q?.target ?? null; }
    { const v = Math.hypot(c.vx, c.vy), side = c.vx * Math.cos(c.yaw) - c.vy * Math.sin(c.yaw), w = c.wheels; this.sliding = w[2].contact && w[2].soft < .5 && (v > 5 && Math.abs(side) > v * .22 || this.body.burn > .5 && c.throttle > .3); }
    // وقفة في الساحة تصلح السيارة
    this.parked = this.phase === 'drive' && (this.hurt.any || this.police?.shots.any) && !this.police?.chase && !this.online?.cornered && Math.hypot(c.vx, c.vy) < .6 && W.inYard(c.x, c.y) ? this.parked + dt : 0; if (this.parked > 1.2) { this.parked = 0; this.repair(); this.told = { text: 'تصلّحت السيارة', good: true }; }
    // المسك: لحظة تشوف فيها الدوريات حولك، وبعدها ترجع للساحة
    if (this.jailed > 0 && this.phase === 'drive') { const was = this.jailed; this.jailed += dt; if (was < .01) this.told = { text: this.online ? 'مسكتك الشرطة، راحت نقاطك' : 'مسكتك الدورية', good: false }; if (this.jailed > 2.4) { this.jailed = 0; if (this.quests?.active) this.quests.stop(); this.drift.clear(); this.spawn('yard'); if (this.online) { this.line_(); this.online.back(); } } }
  }
  private order = 0; private served = 0; sliding = false; private jailed = 0;
  /** الفليشر: الإشارات الأربع تومض مع بعض. lit = سطوعها الآن ٠ … ١ */
  hazard = false; private blinks = false; private blinkT = 0; private lit = 0; private beat = false;
  private flash(dt: number) { if (this.phase !== 'pause') this.blinkT += dt; const on = this.blinks && this.blinkT % .72 < .38; this.lit += ((on ? 1 : 0) - this.lit) * (1 - Math.exp(-dt / (on ? .025 : .045))); if (on !== this.beat) { this.beat = on; if (this.phase === 'drive') this.events.push({ type: 'flip', strength: on ? .32 : .22, side: 0, wheel: -1, t: this.car.t } as unknown as CarEvent); } (this.track as unknown as { hazard: number }).hazard = this.lit; this.hud.hazard = this.hazard ? on ? 2 : 1 : 0; }
  private commands() {
    const A = this.input.actions, ph = this.phase; if (!A.size) return; if (this.frozen) { if (A.has('pause') || A.has('freeze')) this.thaw(); return; } if (A.has('freeze')) { this.freeze(); return; }
    if (A.has('away')) this.pause(); if (A.has('pause')) { if (ph === 'replay') this.endReplay(); else if (ph === 'pause') this.resume(); else this.pause(); }
    if (A.has('camera')) { if (ph === 'drive' || ph === 'countdown') { this.intro = false; if (this.camera === 'chase' && this.cams.far < 2) this.cams.far++; else { this.cams.far = 0; this.camera = CYCLE[(CYCLE.indexOf(this.camera) + 1) % CYCLE.length]; if (this.camera === 'cinema') this.told = { text: 'كاميرا سينمائية', good: true }; } } }
    if (A.has('hazard') && this.online?.team === 'cop') { this.online.siren = !this.online.siren; this.told = { text: this.online.siren ? 'السفتي شغال' : 'السفتي طافي', good: true }; } else if (A.has('hazard') && (ph === 'drive' || ph === 'countdown')) { this.hazard = !this.hazard; this.blinkT = 0; }
    if (A.has('restart') && !this.online && (ph === 'drive' || ph === 'countdown')) this.restart(); else if (A.has('reset') && ph === 'drive') this.reset();
  }

  /** تحدي الريوس: الكاميرا تطالع ورا، واليمين يصير يمين الشاشة */ private rear = false;
  /** What the person does and how it is to be understood, rounded like in the record. */
  private listen() {
    const I = this.input, m = this.mode, i = this.inp, k = I.drive; m.analogSteer = I.analogSteer; m.analogPedals = I.analogPedals; m.help = this.settings.steeringHelp; m.gearbox = this.settings.gearbox; i.steer = this.rear ? -k.steer : k.steer; i.throttle = k.throttle; i.brake = k.brake; i.handbrake = k.handbrake; if (k.lift) { i.lift = true; k.lift = false; } i.shiftUp ||= k.shiftUp; i.shiftDown ||= k.shiftDown; if (this.online && (this.online.wait > 0 || this.jailed > 0)) { i.steer = i.throttle = i.handbrake = 0; i.brake = Math.hypot(this.car.vx, this.car.vy) > .4 ? 1 : 0; } round(i, m);
  }

  private simulate(dt: number) {
    const computer = this.phase === 'menu' || this.phase === 'finish' || this.auto, T = this.tape; this.listen();
    this.left += dt; const n = Math.floor(this.left / DT + 1e-6); this.left = Math.max(0, this.left - n * DT); if (!computer) this.record.add(n, this.inp, this.mode);
    const rec = this.steps(n, computer); if (n > 0) this.save(this.b); lerpCar(this.a, this.b, clamp(this.left / DT, 0, 1), this.car); this.lean(this.tick / 480); if (!rec) return; const t = T.seconds, L = this.body.body.brokenList; for (const e of this.events) T.events.push({ t, e }); while (T.broken.length < L.length) T.broken.push({ t, index: L[T.broken.length] });
  }

  /** صدمة بعد t ثانية، للصوت */
  soon(t: number) { return this.world && this.traffic && this.phase === 'drive' && this.count <= 0 ? soon(this.world, this.body, this.traffic.cars, (this.online?.cars ?? this.police?.cars)?.filter(c => c.on) ?? [], t) : null; }
  /** The car of the picture goes on until its bent metal touches what it has hit. */
  private lean(t: number) { const c = this.car, [x, y] = this.hurt.lean(t), sn = sin(c.yaw), cs = cos(c.yaw); c.x += x * cs + y * sn; c.y += y * cs - x * sn; }

  /** n steps of the physics with the input as it stands. Returns whether they are on the tape. */
  private steps(n: number, computer: boolean): boolean {
    const B = this.body, m = this.mode, inp = this.inp;
    // the tape runs until the car stands behind the finish
    const T = this.tape, rec = this.phase !== 'menu' && !(this.phase === 'finish' && (this.endT > 16 || this.rest > 2));
    for (let i = 0; i < n; i++) {
      if (i === n - 1) this.save(this.a); let c: Controls;
      if (computer && DESERT && this.phase === 'finish') { c = this.ai.out; c.steer *= .999; c.throttle = 0; c.brake = .45; c.handbrake = c.clutch = 0; } else if (computer) { c = this.ai.step(); if (this.count > 0) { c.clutch = 1; c.brake = 1; c.steer = 0; c.throttle = clamp((4700 - B.drive.rpm) / 500, 0, 1); this.ai.hold(); } else if (this.phase === 'menu') { c.clutch = 1; c.brake = 1; c.throttle = 0; c.steer = MENU.steer * CAR.steerMax; this.ai.hold(); } }
      else { inp.clutch = this.count > 0 ? 1 : 0; c = this.driver.step(inp, m); if (this.count > 0) c.brake = 1; inp.shiftUp = inp.shiftDown = false; }
      B.step(c); if (this.online && this.tick % 4 === 0) { const O = this.online; O.step(DT * 4, B, this.world!); if (this.tick % 48 === 0) { this.limp(); if (O.caught) { O.caught = 0; if (!this.jailed) { this.jailed = .001; this.arrested?.(O.by); } } } } else if (this.traffic && this.tick % 4 === 0) { this.traffic.step(DT * 4, B); const P = this.police; if (P && this.phase !== 'menu' && !computer) { P.clock = this.tick / 480; P.step(DT * 4, B, this.sliding); if (this.tick % 48 === 0) { this.limp(); if (P.caught) { P.caught = 0; this.jailed = .001; } } } if (this.tick % 48 === 0 && rec) { this.traffic.keep(this.tick / 480); P?.keep(this.tick / 480); } } this.hurt.step(this.tick / 480, B); this.helmet.step(B); this.rules(); if (this.tick++ % (480 / TAPE_HZ) === 0 && rec) { this.save(this.b); T.add(this.b); }
    }
    return rec;
  }
  private save(o: CarState) { this.body.write(o); o.headYaw = this.helmet.yaw; o.headPitch = this.helmet.pitch; o.headRoll = this.helmet.roll; }

  /** قيادة حرة: لا عداد وقت ولا عقوبات ولا اتجاه معكوس. نرجّع السيارة وحدها فقط إذا انقلبت أو طاحت برّا العالم. */
  private rules() {
    if (this.phase === 'menu') return; const B = this.body, p = this.safe; if (this.count > 0) { this.count -= DT; if (this.count <= 0) this.count = 0; } this.counting = true; if (this.phase === 'finish') { this.endT += DT; this.rest = Math.abs(B.speed) < .5 ? this.rest + DT : 0; } this.clock += DT; this.top = Math.max(this.top, B.speed);
    this.flip = B.R[8] < .30 && !B.two.up && Math.abs(B.speed) < 9 ? this.flip + DT : 0; if (this.flip > 1.8) { this.put(B.s, B.d, 0, DUNES ? B.yaw : 0); return; }
    if (WORLD) { const y = B.pos[1], k = y > PERIOD + 600 ? -1 : y < -600 ? 1 : 0; if (k) { const d = k * PERIOD; B.pos[1] += d; B.s += d; for (let i = 0; i < 4; i++) { B.ws[i] += d; B.cy[i] += d; } this.traffic?.shift(k); this.police?.shift(k); this.save(this.a); this.save(this.b); this.tape.jump(); this.cams.jump(); } return; }
    if (this.auto) return; const L = this.track.length; if (ROAD ? Math.abs(B.d) > 900 || B.s < -1200 || B.s > L + 1200 : DUNES ? false : Math.abs(B.d) > 24 || B.s < -20 || B.s > L + 110) { this.back(); return; }
    if (B.R[8] > .955 && B.air === 0 && this.tick % 240 === 0 && Math.abs(B.s - p.s) + Math.abs(B.d - p.d) > 12) { p.at++; if (p.at > 1) { p.s = B.s; p.d = B.d; p.yaw = B.yaw; p.at = 0; } }
  }

  private finish(time: number) {
    const total = time + this.pen, splits = this.hud.splits.map(q => q.time), player = !this.auto && this.keep, old = player ? this.best : null, best = player && (!old || total < old.time); this.phase = 'finish'; this.last = stopFor(this.body.speed); this.endT = 0; this.counting = false; this.clock = time; this.hud.wrongWay = this.hud.offRoad = false; this.hud.result = { time: total, splits, penalties: this.pen, best, previousBest: old?.time ?? null, topSpeed: this.top, driver: player ? 'player' : 'computer' }; this.record.stop(); if (!this.auto) this.hud.result.record = this.record.text();
    const d = this.driver.out, a = this.ai.out; if (!this.auto) { this.ai.reset(); a.steer = d.steer; a.throttle = 0; a.brake = d.brake; } if (best) { this.best = { time: total, splits: this.totals, ghost: Ghost.from(this.tape, this.t0, this.tape.seconds) }; saveBest(this.best); }
  }

  private play(dt: number) {
    const T = this.tape, D = this.director, k = this.input.drive, old = this.playT, rate = this.film.hold ? 0 : k.steer > .3 ? 4 : k.steer < -.3 ? -4 : D.rate(old), want = clamp(old + dt * rate, D.first, D.end), t = this.playT = clamp(D.skip(want, rate < 0), D.first, D.end); this.playRate = rate; T.at(t, this.car); this.lean(t + T.base); this.traffic?.at(t + T.base); this.police?.at(t + T.base); this.damage.t = t + T.base; { const q = this.past.find(o => t + T.base < o.until); this.damage.state = q ? q.state : this.hurt; } if (t !== want || T.jumped(old, t)) this.cams.jump(); if (rate < 0) { while (this.evAt > 0 && T.events[this.evAt - 1].t > this.playT) this.evAt--; while (this.brAt > 0 && T.broken[this.brAt - 1].t > this.playT) this.broken[T.broken[--this.brAt].index] = 0; }
    while (this.evAt < T.events.length && T.events[this.evAt].t <= this.playT) { const q = T.events[this.evAt++]; if (rate > 0 && rate < 1.6 && q.t > t - .1) this.events.push(q.e); } while (this.brAt < T.broken.length && T.broken[this.brAt].t <= this.playT) this.broken[T.broken[this.brAt++].index] = 1;
    if (t >= D.end && rate > 0) this.film.hold = true;
  }

  // ---------------------------------------------------------------- interface
  private show() {
    this.damage.t = this.phase === 'replay' ? this.playT + this.tape.base : this.tick / 480; const h = this.hud, c = this.car, replay = this.phase === 'replay'; if (this.phase === 'countdown' && this.count <= 0 && h.countdown <= 0) this.phase = 'drive'; h.phase = this.phase; h.frozen = this.frozen; h.cinema = this.phase === 'drive' && this.camera === 'cinema'; h.countdown = this.count; h.time = replay ? clamp(this.playT - this.t0, 0, this.clock) : this.clock; h.speed = Math.abs(c.speed); h.gear = c.gear; h.rpm = c.rpm; h.progress = clamp(c.s / this.track.length, 0, 1); h.toGo = Math.max(0, FINISH - c.s); if (DUNES) { h.progress = this.flag / Math.max(1, this.flags.length); const f = this.flags[Math.min(this.flag, this.flags.length - 1)], m = this.view.matrix; const Q = this.quests, q = Q?.target, qy = q ? q.y + Math.floor(c.y / PERIOD) * PERIOD : 0; h.target = q ? { n: Q!.value + 1, of: Q!.active!.goal, distance: Math.hypot(q.x - c.x, qy - c.y), angle: turn(Math.atan2(-m[8], -m[9]), Math.atan2(q.x - c.x, qy - c.y)) } : null; h.quest = Q?.active ? { title: Q.active.title, text: Q.text } : null; { const D = this.drift; h.drift = { points: Math.round(D.points), mult: D.mult, last: D.last, shown: D.shown, best: D.best, record: D.record }; } h.offer = !replay && !this.online && Q?.offer ? Q.offer.id : ''; h.ended = null; if (Q?.last && !replay) { h.ended = { id: Q.last.c.id, good: Q.last.good, text: Q.last.text }; } if (Q?.note) { h.say = Q.note; Q.note = null; } const P = this.police; if (P?.note) { if (!Q?.note && !h.say) h.say = P.note; P.note = null; } if (this.told) { h.say = this.told; this.told = null; } h.chase = replay ? null : P?.chase ?? null; if (this.online) h.chase = this.versus(); h.wear = replay ? 0 : Math.min(1, this.hurt.wear + (this.police?.shots.harm ?? 0) * .6); void f; if (0) h.target = f && this.flag < this.flags.length ? { n: this.flag + 1, of: this.flags.length, distance: Math.hypot(f.x - c.x, f.y - c.y), angle: turn(Math.atan2(-m[8], -m[9]), Math.atan2(f.x - c.x, f.y - c.y)) } : null; (this.track as unknown as { taken: number }).taken = this.flag; } h.passed = this.traffic?.passed ?? 0; { const t = this.body.two; h.two = !replay && t.up ? { lean: clamp(t.th < t.even ? (t.th - t.even) / (t.even - t.low) : (t.th - t.even) / (t.high - t.even), -1, 1), side: t.side, dist: t.dist } : null; h.canLift = t.can(this.body); } h.penalties = this.pen; h.fps = this.fps; this.note(c, h);
    const at = 'menu' as Phase; if ((at === 'drive' || (at === 'countdown' && this.count <= 0)) && this.best?.ghost && !this.auto) { this.ghost = this.clock < this.best.ghost.seconds ? this.ghostCar : null; if (this.ghost) { this.best.ghost.at(this.clock, this.ghost); this.ghostShow = sst(4.5, 11, hypot(this.ghost.x - c.x, this.ghost.y - c.y)); } } else this.ghost = null;
  }

  /** تنادى لما تمسكني الشرطة */ arrested: ((by: number) => void) | null = null;
  /** شريط المطاردة في الأونلاين: للمهجول أقرب شرطة، وللشرطة أقرب مهجول */
  private versus(): HudState['chase'] {
    const O = this.online!, r = O.rival; if (!r || O.close > 900) return null; const near = O.close; if (O.team === 'cop') return { level: O.siren ? 3 : 0, near, hide: 0, hold: r.hold, text: r.safe ? `${r.who.name} محمي` : r.hold > .05 ? 'ثبّته!' : `${r.who.name} ${Math.round(near)} م` };
    return near > 260 ? null : { level: Math.min(3, O.level), near, hide: 0, hold: O.hold, text: O.hold > .05 ? 'تحرك!' : O.shield > 0 ? `حماية ${Math.ceil(O.shield)}` : `الشرطة ${Math.round(near)} م` };
  }
  /** The co-driver reads the corner that comes next; a corner stays until its second half. */
  private note(c: CarState, h: HudState) {
    const L = this.notes; while (this.noteAt > 0 && c.s < L[this.noteAt - 1].s0 - 5) this.noteAt--; while (this.noteAt < L.length && c.s > L[this.noteAt].s0 + (L[this.noteAt].s1 - L[this.noteAt].s0) * .55) this.noteAt++;
    const n = L[this.noteAt], far = n ? n.s0 - c.s : 1e9; if (!n || far > clamp(Math.abs(c.speed) * 5.5, 90, 170)) { h.note = null; return; } if (!h.note) h.note = { distance: 0, grade: 0, side: 0, text: '' }; h.note.distance = Math.max(0, far); h.note.grade = n.grade; h.note.side = n.side; h.note.text = n.text;
  }

  private shake(dt: number) {
    let strong = 0, weak = 0; for (const e of this.events) { if (e.type === 'hit' || e.type === 'crunch' || e.type === 'land') strong = Math.max(strong, .25 + .75 * e.strength); if (e.type === 'bang') strong = Math.max(strong, .5 * e.strength); if (e.type === 'splash') weak = Math.max(weak, .6 * e.strength); if (e.type === 'scrape') weak = Math.max(weak, .8 * e.strength); }
    const c = this.car, w = c.wheels, v = Math.abs(c.speed); let slip = 0, soft = 0; for (let i = 0; i < 4; i++) { if (w[i].contact) slip = Math.max(slip, hypot(w[i].slipLong, w[i].slipLat)); soft = Math.max(soft, w[i].soft); } weak = Math.max(weak, clamp((slip - 1.5) / 10, 0, .4), soft * clamp(v / 25, 0, .5), c.limiter ? .25 : 0); this.input.rumble(strong, weak, dt);
  }
}
