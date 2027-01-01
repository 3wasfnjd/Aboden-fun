/**
 * The application: start, loading, one loop, settings, pause, end. docs/app.md describes the whole.
 *
 *   input → Game.update(dt) → cameras, weather → FrameInput → Renderer.render → interface → sound
 */
import { changed } from '../weather';
import { reel, setStyle, setTall } from '../reel';
import { DESERT, MAP, WORLD } from '../map';
import { World } from '../world/world';
import { Challenges, type Place } from '../game/challenges';
import { DesertTrack } from '../world/desert';
import type { CarState, HudState, Phase, Settings } from '../types';
import { DEFAULT_SETTINGS } from '../types';
class Unsupported extends Error {}
import { mat4 } from '../core/math';
import { Game } from '../game/game';
import { STATE_SIZE, loadCar, newCarState, storeCar } from '../physics/state';
import { driver, setDriver, windows } from '../driver_look';
import { patrols } from '../game/police';
import { setPaint } from '../paint';
import { useVehicle, VEHICLE, VEHICLES } from '../vehicle';
import { setSetup, setup } from '../physics/setup';
import { Online } from '../online/index';
import { UI, chosen, loadSettings, saveSettings } from '../mobile/ui';
import { boot, lite, OLD, reopen, setSimple, smooth, weak } from '../mobile/settings';
import { Recorder } from '../mobile/recorder';
import { ShotFX } from '../mobile/shotfx';
import { Track } from '../world/track';
import { Files } from './files';
import { FilmMoment } from './film';
import type { Moment } from './frame';
import { Loading, nextFrame } from './loading';
import { aim, Pace, PRESETS, shares } from './pace';
import type { Params } from './params';
import { Robot } from './robot';
import { Scene } from '../toon/scene';
import { Sound } from './sound';
import { Stats } from './stats';

declare global { interface Window { __ready?: boolean; __fail?: string; __stats?: any; __frames?: any; __dump?: (which?: string) => Promise<{ w: number; h: number; data: string }>; __regions?: (w?: number) => Promise<{ w: number; h: number; names: string[]; data: string }>; __R?: any; __app?: any } }

/** pixels of the output while the page loads */
const MODERATE = 1100 * 510;
/** pictures that are drawn when something has changed while the game stands still: the anti-aliasing needs some to settle */
const SETTLE = 24;

export class App {
  /** تسجيل الإعادة فيديو */ readonly tape = new Recorder(); settings: Settings; readonly pace = new Pace(); readonly sound = new Sound(); ui: UI | null = null; private fx: ShotFX | null = null; scene!: Scene; track!: Track; stats!: Stats; game: Game | null = null; film: FilmMoment | null = null; times: Record<string, number> = {}; readonly files = new Files('assets/');
  /** اللعب مع ناس */ readonly online = new Online(() => this.game!); private robot: Robot | null = null; private raf = 0; private last = 0; private lastDraw = 0; private time = 0; private since = 0; private pictures = 0; private settle = SETTLE; private dead = false; private faults = 0; private phase: Phase | '' = ''; private idleMouse = 0; private wake: WakeLockSentinel | null = null; private outside = mat4.create(); /** the look of the damaged car has arrived */ private damaged: Promise<void> = Promise.resolve();

  constructor(readonly canvas: HTMLCanvasElement, readonly p: Params) {
    this.settings = p.ui && !p.test ? loadSettings() : { ...DEFAULT_SETTINGS }; if (p.quality) this.settings.quality = p.quality; if (p.grain !== null) this.settings.grain = p.grain;
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none';
    if (p.ui) this.ui = new UI(document.body, this.settings, { online: this.online, start: () => this.go(() => this.game?.start()), restart: () => this.go(() => this.game?.restart()), resume: () => this.go(() => this.game?.resume()), menu: () => this.game?.toMenu(), replay: () => this.game?.replay(), settings: s => this.use(s), pause: () => this.game?.pause(), key: a => this.game?.input.press(a), dress: id => this.dress(id), show: (a, near = false) => { windows.down = near && a !== null; if (a === null) this.room = null; else if (this.room) { this.room.want = a; this.room.near = near; } else this.room = { a, want: a, idle: 0, near, n: near ? 1 : 0 }; }, turn: by => { if (this.room) { this.room.want += by; this.room.idle = -4; } },
      reel: () => { const g = this.game!, f = g.film, r = g.reel; return { t: r.t, end: r.end, hold: f.hold, ready: g.canReplay, recording: this.tape.on ? Math.max(this.tape.seconds, .01) : 0, frozen: g.frozen, tour: !!g.roam?.tour }; }, film: o => { if (this.game) Object.assign(this.game.film, o); }, seek: t => this.game?.seek(t), freeze: on => { if (on) this.game?.freeze(); else this.game?.thaw(); }, tour: on => this.game?.tour(on), look: (x, y) => { if (this.game?.frozen) this.game.roam?.look(x, y); }, glide: (x, y) => { if (this.game?.frozen) this.game.roam?.glide(x, y); }, setup: id => this.fit(id), style: id => { const was = reel.style; setStyle(id); if (was !== reel.style && (was.fast !== reel.style.fast || was.slow !== reel.style.slow)) this.game?.recut(); this.settle = SETTLE; }, tall: on => { setTall(on); this.shape(); }, best: on => { reel.best = on; this.game?.recut(); }, record: () => this.tape.start(this.canvas, this.sound.out), stopRecord: () => this.tape.stop(),
      place: p => { const g = this.game!; g.resume(); if (g.phase !== 'drive') g.start(); g.quests?.stop(); g.spawn(p); }, spot: () => { const g = this.game!, q = g.quests?.target; return { x: g.car.x, y: g.car.y, yaw: Math.atan2(-g.view.matrix[8], -g.view.matrix[9]), car: g.car.yaw, goal: q ? { x: q.x, y: q.y } : null, cops: this.online.duel ? this.online.dots : [...g.police?.cars.filter(c => c.on && c.wear < 1) ?? [], ...patrols ? g.traffic?.cars.filter(c => c.cop === 1).map(c => ({ x: c.x, y: c.y, siren: false })) ?? [] : []] }; }, world: () => this.track as unknown as World, vehicle: (id, tell) => this.change(id, tell), quest: (c, here) => { const g = this.game!; if (c && here) g.take(c); else if (c) this.go(() => g.challenge(c)); else g.quests?.stop(); }, done: () => this.game?.quests?.done ?? new Set() });
  }

  // ---------------------------------------------------------------- start
  async start() {
    try {
      await this.load();
      this.begin();
      if (this.dead) return;
      setTimeout(() => this.sound.background(this.files), 350);
      setTimeout(() => this.files.tidy(), 3000);
    } catch (e) {
      this.fail(e);
    }
  }
  private fail(e: unknown) {
    console.error(e); window.__fail = e instanceof Unsupported ? e.message : e instanceof Error ? e.stack || e.message : String(e); this.stop();
    if (e instanceof Unsupported || (e instanceof Error && e.message === 'no WebGL2')) this.ui?.unsupported(e.message); else this.ui?.fatal('The game could not be started', /^Error: \d{3} /.test(String(e)) ? 'A part of the game did not arrive. Check the connection and load the page again.' : String(e instanceof Error ? e.message : e));
  }
  private lost(reason: string) { if (this.dead) return; window.__fail = 'device lost: ' + reason; this.stop(); if (!this.p.test && reopen()) return; this.ui?.deviceLost(reason); }
  private stop() { this.dead = true; cancelAnimationFrame(this.raf); this.sound.hide(true); }

  private async load() {
    const p = this.p, loading = new Loading((x, step, detail) => this.ui?.loading(x, step, detail), () => this.files.note, () => this.files.online, p.audio); this.times = loading.times; const loader = this.files; this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost('webgl'); }); loader.onProgress = loading.arrived; await loader.init(p.audio);
    const track = this.track = await loading.run('Stage', 2, async () => { if (DESERT) { await nextFrame(); return (WORLD ? new World() : new DesertTrack()).as; } const [a, b] = await Promise.all([loader.pack('stage/track.pack'), loader.pack('stage/run.pack')]); return Track.from(a, b); });
    const S = this.scene = new Scene(this.canvas, track, p, { w: p.w, h: p.h }); this.stats = new Stats(S.R as any, this.pace); this.hooks();
    if (WORLD) (track as unknown as { gates: unknown }).gates = new Challenges(track as unknown as World).gates; await Promise.all([S.load(loader, loading), p.audio ? loading.tryRun('Sound', 1, () => this.sound.load(loader)) : null]);
    if (p.film !== null) { this.film = new FilmMoment(track, p.shot); await this.settleSize(); return; }
    this.game = new Game(track, null, this.settings); this.game.counts = !p.test; if (p.cam) this.game.camera = this.game.menuCamera = p.cam; await loading.run('Shaders', 2, () => this.warmUp(x => loading.part('Shaders', x))); this.use(this.settings); loader.release();
  }

  /** Everything that will be drawn is drawn once behind the loading screen: shaders are compiled, textures arrive, buffers get their size. */
  private async warmUp(tell: (done: number) => void) {
    const G = this.game!, S = this.scene, st = this.settings; await this.settleSize(); const places: [number, Settings['quality'] | null, typeof G.camera][] = this.p.test ? [[Math.max(this.p.s ?? 20, 11), null, 'chase']] : DESERT ? [[MAP.start + 30, null, 'chase'], [MAP.start + 160, null, 'chase']] : [[20, null, 'chase'], [520, null, 'chase'], [560, null, 'chase'], [900, null, 'trackside'], [1200, null, 'chase'], [1200, null, 'trackside'], [60, null, 'trackside']];
    let n = 0; if (WORLD) places.push([0, null, 'chase']);
    const steps = places.length + (this.pace.fixed === null ? 4 : 1);
     for (const [s, , cam] of places) { tell(n++ / steps); if (WORLD) { G.start(); G.spawn((['yard', 'kingdom', 'olaya'] as Place[])[n % 3]); } else G.demo(s); G.camera = cam; for (let k = 0; k < 3; k++) { G.update(1 / 60); this.time += 1 / 60; S.fit(st.maxPixels, this.first, this.pace.scale, performance.now()); S.draw(G, G.hud, st, this.time, 1 / 60); } await S.done(); await nextFrame(); if (this.dead) return; }
    await this.calibrate(() => tell(n++ / steps)); if (this.dead) return; this.choose(); this.preset(); G.camera = this.p.cam ?? 'chase'; G.toMenu(); S.restart(G);
    // the pictures in the size that was chosen
    for (let k = 0; k < 3; k++) { G.update(1 / 60); this.time += 1 / 60; S.fit(st.maxPixels, this.pace.size, this.pace.scale, performance.now()); S.draw(G, G.hud, this.settings, this.time, 1 / 60); await S.done(); }
  }
  private async settleSize() {
    this.pace.fixed = this.p.scale; this.pace.hz = this.p.hz; this.preset(); await nextFrame(); const S = this.scene, c = S.canvas, k = devicePixelRatio || 1, side = Math.max(c.clientWidth, c.clientHeight) * k, seen = Math.min(1, this.settings.maxPixels / side); this.first = this.film || this.p.w || this.pace.fixed !== null ? 1 : Math.min(1, Math.sqrt(MODERATE / Math.max(1, c.clientWidth * c.clientHeight * k * k * seen * seen))); S.fit(this.settings.maxPixels, this.first, this.pace.scale, performance.now());
  }
  /** size of the output while loading: the full size of a large window would need a gigabyte only for the measurement */
  private first = 1;
  /** ?w= &h= ask for exactly this size */
  private preset(gently = false) { const q = PRESETS[this.settings.quality]; this.pace.use(this.p.w ? { ...q, size: 1 } : q, gently); this.scene.quality(q); }

  /** What does the picture cost on this machine? Three sizes, a third of a second each. The car stands at the start line and the camera sits in it: what the player sees first. */
  private async calibrate(tell: () => void) {
    aim(smooth());
    const P = this.pace, G = this.game!, S = this.scene, T = S.R.timer, st = this.settings, lo = .6; if (P.fixed !== null) return; G.restart(); G.camera = 'chase'; S.restart(G);
    // the quarter of the quickest pictures: other programs can only make them slower
    const time = async (size: number, scale: number) => {
      tell();
      const one = () => { G.update(1 / 60); this.time += 1 / 60; S.fit(st.maxPixels, size, scale, performance.now()); S.draw(G, G.hud, st, this.time, 1 / 60); return S.done(); }, list: number[] = [], t0 = performance.now(); for (let k = 0; k < 4; k++) await one();
      for (let n = 0; n < 20 && (n < 6 || performance.now() - t0 < 350); n++) { delete T.ms['(gpu)']; const t1 = performance.now(); await one(); const wall = performance.now() - t1; if (T.ms['(gpu)'] === undefined) await new Promise(r => setTimeout(r)); list.push(T.ms['(gpu)'] ?? wall); } await nextFrame(); return list.sort((x, y) => x - y)[list.length >> 2];
    };
    // the small size tells what does not depend on the number of pixels
    const Z = this.first, small = Z * .35, a = await time(Z, 1), b = await time(Z, lo), c = this.p.w ? b * .3 : await time(small, lo); if (this.dead) return; P.learn(shares(a, b, c, Z, this.p.w ? 0 : small, lo));
  }
  /** As long as nobody has chosen the graphics: the finest preset that reaches 60 pictures a second with something to spare, all pixels of a large display when that costs little. */
  private choose() {
    if (!this.free) return; const P = this.pace, S = this.scene, side = Math.max(S.canvas.clientWidth, S.canvas.clientHeight) * devicePixelRatio, full = 2400, grow = Math.max(1, Math.min(side, full) / Math.min(side, 1920)), s = this.settings;
    if (weak) { const up = Math.min(side, 1920) / Math.min(side, s.maxPixels); if (!P.fits(PRESETS.low, .7, 1.3, up)) return; P.grow(up); s.maxPixels = 1920; }
    if (P.fits(PRESETS.ultra, .9, 1.6, grow)) { s.quality = 'ultra'; s.maxPixels = full; } else s.quality = P.fits(PRESETS.high, .8) ? 'high' : P.fits(PRESETS.medium, .7) ? 'medium' : 'low'; if (s.quality === 'low' && !P.fits(PRESETS.low, .7)) this.older(); else this.ui?.setSettings(s);
  }
  /** الجوال ما يلحق حتى على الخفيف: نسخة الجوالات القديمة */
  private older() { const s = this.settings, c = this.scene.canvas, side = Math.max(c.clientWidth, c.clientHeight) * devicePixelRatio; this.pace.grow(Math.min(1, OLD / Math.min(side, s.maxPixels))); s.quality = 'old'; s.maxPixels = OLD; this.ui?.setSettings(s); }
  private get free() { return !(this.p.test || this.p.quality || this.pace.fixed !== null || chosen()); }
  /** During a drive: the machine was busy when it was measured and can do more now. Only ever a finer preset. */
  private finer() {
    const P = this.pace, all = ['low', 'medium', 'high', 'ultra'] as const, fits = [() => true, () => P.fits(PRESETS.medium, .7), () => P.fits(PRESETS.high, .8), () => P.fits(PRESETS.ultra, .9, 1.6)], now = all.indexOf(this.settings.quality as 'low'); if (now < 0 || !this.free) return;
    for (let k = 3; k > now; k--) if (fits[k]()) { this.settings.quality = all[k]; this.ui?.setSettings(this.settings); this.preset(true); return; }
  }

  private begin() {
    const p = this.p, G = this.game; if (this.dead) return;
    if (G) {
      G.input.attach(window, this.canvas); const unlock = () => this.sound.unlock(); for (const e of ['keydown', 'pointerdown', 'touchend']) addEventListener(e, unlock, true); if (p.test) unlock();
      addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !this.ui?.modal) this.fullscreen(); }); document.addEventListener('visibilitychange', () => { this.sound.hide(document.hidden); this.pace.fresh(); this.last = 0; this.keepAwake(); }); addEventListener('blur', () => { if (!this.p.test && !G.input.analogSteer && !G.input.analogPedals) G.pause(); }); addEventListener('pointermove', () => { this.idleMouse = 0; });
      if (p.auto) G.demo(p.s ?? undefined); else if (p.s !== null) { G.demo(p.s); G.auto = false; if (p.ghost) { this.stand(p.s + p.ghost); const c = new Float32Array(STATE_SIZE); storeCar(G.car, c, 0); loadCar(c, 0, this.parked = newCarState()); } this.stand(p.s); if (p.dmg) G.strike(p.dmg); } else if (p.keys) G.start(); if (p.keys) this.robot = new Robot(p.keys); this.ui?.ready(); { const code = new URLSearchParams(location.search).get('room'); if (code) this.ui?.net.home('', code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)); } document.fonts.load('800 100px Changa', 'شاص 79').then(() => setPaint({}), () => {}); 
    }
    this.raf = requestAnimationFrame(this.tick);
  }
  /** The car stands on the road at s, engine running, nobody drives. */
  private stand(s: number) { const G = this.game!, P = this.track.sample(s); G.body.place(s, P.lineD, 0, 0); for (let k = 0; k < 90; k++) G.update(1 / 60); }

  // ---------------------------------------------------------------- the loop
  /** pictures that were sent to the graphics card and are not finished */
  private flying = 0; private landed = () => { this.flying--; };
  private sent() { this.flying++; this.scene.done().then(this.landed, this.landed); }
  private tick = (now: number) => {
    if (this.dead) return; this.raf = requestAnimationFrame(this.tick); if (!this.pace.refresh(now, this.flying)) return;
    try { if (this.film) this.drawFilm(now); else this.drawGame(now); this.faults = 0; } catch (e) { if (++this.faults === 1) console.error(e); if (this.faults > 20) this.fail(e); }
  };

  private drawGame(now: number) {
    const G = this.game!, S = this.scene, p = this.p, t0 = performance.now(), real = this.last ? now - this.last : 1000 / 60; this.last = now; const dt = p.step ? 1 / p.step : Math.min(this.pace.smooth(real), 100) / 1000; this.since += dt; this.robot?.update(this.since);
    G.input.enabled = !this.ui?.modal; const hudKey = G.input.actions; G.update(dt); this.online.frame(); if (hudKey.has('hud')) this.toggleHud(); const h: HudState = G.hud; if (h.phase !== this.phase) this.enter(h.phase); this.ui?.update(h); if (p.audio) this.sound.update(G, h, dt, G.flow === 0, S.wiperPhase, this.tape.on || !!h.frozen); if (this.ui && G.police) { this.fx ??= new ShotFX(this.ui.el, this.canvas); if (h.phase === 'drive' && !this.ui.modal) this.fx.prepare(); this.fx.update(G.damage.t, h.phase === 'drive' && !this.ui.modal, G.view.matrix, G.police.shots.fires, G.police.cars); } this.mouse(dt);
    const sized = S.fit(this.settings.maxPixels, this.pace.size, this.pace.scale, now); if (sized) this.settle = SETTLE;
    // in the pause the picture stays as it is; it is drawn again only when something has changed
    const paused = h.phase === 'pause'; if (this.skyAt !== changed.n) { this.skyAt = changed.n; this.settle = Math.max(this.settle, 14); } if (paused && this.settle <= 0) { this.lastDraw = 0; if (p.stats) this.stats.show(now); return; } if (paused) this.settle--; const step = paused ? 0 : dt * G.flow; this.time += step; S.frame.flow = G.flow;
    const seen = S.draw(this.moment(G, dt), h, this.settings, this.time, step); G.open = seen.tanY; this.ui?.net.names(seen.camera, seen.tanX, seen.tanY); if (this.tape.on) this.tape.frame(this.canvas); this.sent(); const cpu = performance.now() - t0, ms = this.lastDraw ? now - this.lastDraw : real; this.lastDraw = now; const T = S.R.timer.ms, gpu = T['(gpu)'] ?? 0; this.stats.add(ms, cpu, gpu, G.car.s);
    if (!paused) { this.pace.step(gpu, ms, now, h.phase === 'menu' || h.phase === 'finish' || h.phase === 'countdown' || G.view.cut, h.phase === 'replay' ? 'replay' : 'seat'); if (this.pace.relearn()) this.finer(); this.slow(ms); } if (p.stats) this.stats.show(now, `${h.phase} s ${G.car.s.toFixed(1)}  d ${G.car.d.toFixed(2)}  ${(G.car.speed * 3.6).toFixed(0)} km/h`); if (++this.pictures === p.frames) this.ready();
  }

  /** ?ghost=12: it stands there and does not move */
  private parked: CarState | null = null; /** الورشة: الكاميرا تدور حول السيارة */ private room: { a: number; want: number; idle: number; /** قريب من السائق */ near: boolean; n: number } | null = null;
  /** ?out=200&dist=6&up=1.6: another camera, degrees around the car (0 = in front of it) */
  private moment(g: Moment, dt = 1 / 60): Moment {
    const r = this.room; if (r) { const follow = 1 - Math.pow(.92, dt * 60); r.idle += dt; if (r.near) r.want = Math.max(-100, Math.min(-12, r.want)); else if (r.idle > 0) r.want += 9 * dt; r.n += ((r.near ? 1 : 0) - r.n) * follow; let e = r.want - r.a; e -= Math.round(e / 360) * 360; r.a += e * follow; const c = g.car, a = r.a * Math.PI / 180 + c.yaw, n = r.n, D = 10.3 - 8 * n, side = -1.74 + 1.36 * n, V = VEHICLE.driver, hx = (V[0] - .365) * n, hy = (V[1] - .38) * n, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), sx = Math.cos(a) * side + cs * hx + sn * hy, sy = -Math.sin(a) * side - sn * hx + cs * hy, x = c.x + Math.sin(a) * D + sx, y = c.y + Math.cos(a) * D + sy, h = .85 + (1.08 + V[2] - .85) * n, z = c.z + h + .9 - .72 * n; mat4.lookAlong(this.outside, [x, y, z], [c.x + sx - x, c.y + sy - y, c.z + h - z], [0, 0, 1]); return { car: c, events: g.events, weather: g.weather, damage: g.damage, ghost: null, ghostShow: 0, view: { mode: 'free', matrix: this.outside, fov: 46 - 14 * n, inCar: null, car: g.view.car, cut: g.view.cut } }; }
    const p = this.p, ghost = this.parked ?? g.ghost, ghostShow = this.parked ? 1 : g.ghostShow; if (p.out === null) return this.parked ? { car: g.car, events: g.events, weather: g.weather, damage: g.damage, ghost, ghostShow, view: g.view } : g; const c = g.car, a = p.out * Math.PI / 180 + c.yaw, x = c.x + Math.sin(a) * p.dist, y = c.y + Math.cos(a) * p.dist, z = c.z + p.up; mat4.lookAlong(this.outside, [x, y, z], [c.x - x, c.y - y, c.z + .6 - z], [0, 0, 1]); return { car: g.car, events: g.events, weather: g.weather, damage: g.damage, ghost, ghostShow, view: { mode: 'free', matrix: this.outside, fov: g.view.fov, inCar: null, car: g.view.car, cut: g.view.cut } };
  }

  /** A frame of the film: with motion blur the drive runs up to it, else everything stands still. After `frames` pictures the last one stays. */
  private drawFilm(now: number) {
    const p = this.p, F = this.film!, S = this.scene, moving = (p.mb ?? 0) > 0, n = this.pictures; if (S.fit(1e5, 1, this.pace.scale, now) && n >= p.frames) this.settle = SETTLE; if (n >= p.frames && !p.live && (moving || --this.settle < 0)) return;
    const dt = 1 / 60, left = Math.max(0, p.frames - 1 - n), f = p.film! - (moving ? left * F.shot.fps * dt : 0); F.set(f); F.view.cut = n === 0; this.time = F.car.t; const t0 = performance.now(); S.draw(this.moment(F), F.hud, this.settings, this.time + (moving ? 0 : n * dt), dt, true); this.sent(); this.stats.add(this.lastDraw ? now - this.lastDraw : 0, performance.now() - t0, S.R.timer.ms['(gpu)'] ?? 0, F.car.s); this.lastDraw = now;
    if (p.stats) this.stats.show(now, `${F.name} ${f.toFixed(1)}  s ${F.car.s.toFixed(1)}`); if (++this.pictures === p.frames) this.ready();
  }
  private ready() { this.damaged.then(() => this.scene.done()).then(nextFrame).then(() => { window.__ready = true; }); }

  // ---------------------------------------------------------------- changes
  private changing = false;
  /** سيارة ثانية بدون إعادة فتح: تُحمّل والقديمة ظاهرة، ثم تتبدل في لقطة وحدة */
  private async change(id: string, tell: (x: number) => void): Promise<boolean> {
    const v = VEHICLES.find(q => q.id === id); if (!v || this.changing) return false; if (v.id === VEHICLE.id) return true; this.changing = true;
    // لا نفك مجسم السيارة الحالية إلا إذا اكتمل بديلها.
    try { await this.files.folder(v.folder, x => tell(x * .8)); const H = this.scene.hero, m = await H.loadCar(this.files, v.folder); this.files.release(); if (this.dead) return false; useVehicle(id); H.useCar(m); this.game!.refit(); this.scene.restart(this.game!); tell(1); return true; } catch (e) { console.warn('car stays:', String(e)); return false; } finally { this.changing = false; }
  }
  /** شماغ ثاني للسائق: يُحمّل والأول ظاهر ثم يتبدل. لو ضغط أكثر من واحد بسرعة، يمشي الأخير */
  private dressing = false;
  private async dress(id: string): Promise<boolean> {
    if (id === driver.look && !this.dressing) return true; setDriver(id); if (this.dressing) return true; this.dressing = true;
    try { for (;;) { const now = driver.look, H = this.scene.hero; await this.files.folder('man/' + now, () => {}); if (now !== driver.look) continue; const set = await H.loadMan(this.files, now); this.files.release(); if (this.dead) return false; H.useMan(set); if (now === driver.look) return true; } }
    catch (e) { console.warn('shemagh stays:', String(e)); return false; } finally { this.dressing = false; }
  }
  /** شكل المقطع: كامل الشاشة أو طولي ٩:١٦ في وسطها */
  private shape() {
    const on = reel.live && reel.tall, s = this.canvas.style, H = innerHeight, w = Math.round(Math.min(innerWidth, H * 9 / 16)); s.left = on ? `${Math.round((innerWidth - w) / 2)}px` : '0'; s.right = on ? 'auto' : '0'; s.width = on ? `${w}px` : '100%'; this.scene.boost = on ? Math.sqrt(innerWidth / w) : 1; this.settle = SETTLE; document.documentElement.classList.toggle('tall', on);
  }
  /** وزنية ثانية: نفس السيارة بأرقام جديدة، وهي مكانها */
  private fit(id: string) { if (id === setup().id) return; setSetup(id); useVehicle(VEHICLE.id); this.game?.refit(); if (this.game) this.scene.restart(this.game); this.settle = SETTLE; }
  private go(f: () => void) { f(); this.canvas.focus?.(); this.sound.unlock(); this.keepAwake(); }
  private skyAt = 0;
  private enter(ph: Phase) { const old = this.phase; this.phase = ph; if ((ph === 'replay') !== reel.live) { reel.live = ph === 'replay'; aim(reel.live ? false : smooth()); this.shape(); } if (ph === 'pause') this.settle = 0; if (old === 'pause') { this.pace.fresh(); this.lastDraw = 0; } else if (ph === 'countdown' || ph === 'replay' || ph === 'menu') this.scene.restart(this.game!); this.keepAwake(); }
  /** New settings, also while driving. */
  use(s: Settings) { aim(smooth()); this.settings = { ...s }; if (this.p.grain !== null) this.settings.grain = this.p.grain; this.preset(); this.game?.setSettings(this.settings); this.sound.settings(this.settings); this.settle = SETTLE; }
  private toggleHud() { const s = { ...this.settings, hud: !this.settings.hud }; this.settings = s; this.ui?.setSettings(s); saveSettings(s); this.game?.setSettings(s); }
  private fullscreen() { const d = document, nav = navigator as any; if (d.fullscreenElement) { nav.keyboard?.unlock?.(); d.exitFullscreen().catch(() => {}); } else d.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => nav.keyboard?.lock?.(['Escape'])).catch(() => {}); }
  /** The mouse pointer goes away while driving. */
  private mouse(dt: number) { const hide = !this.ui?.modal && (this.idleMouse += dt) > 1.5; const c = hide ? 'none' : ''; if (this.canvas.style.cursor !== c) this.canvas.style.cursor = c; }
  /** The screen must not go dark while somebody drives with a gamepad. */
  private keepAwake() { const want = !document.hidden && (this.phase === 'drive' || this.phase === 'countdown' || this.phase === 'replay' || !!this.online.room); if (want && !this.wake) navigator.wakeLock?.request('screen').then(w => { this.wake = w; w.addEventListener('release', () => { this.wake = null; }); }).catch(() => {}); else if (!want && this.wake) { this.wake.release().catch(() => {}); this.wake = null; } }

  /** Six seconds of slow pictures with the coarsest picture: perhaps the wrong graphics card is at work. Told once. */
  private slow(ms: number) { const P = this.pace; if (this.told || !P.live) return; this.slowFor = P.struggling ? this.slowFor + ms : Math.max(0, this.slowFor - ms); if (this.slowFor < 6000) return; this.told = true; if (this.free && this.settings.quality !== 'old') { this.older(); this.preset(); this.settle = SETTLE; } }
  private told = false; private slowFor = 0;

  /** For tests and tools. */
  private hooks() { Object.defineProperty(window, '__stats', { configurable: true, get: () => this.stats.summary }); Object.defineProperty(window, '__frames', { configurable: true, get: () => this.stats.last }); window.__dump = which => this.stats.dump(which); window.__R = this.scene.R; window.__app = this; }
}
