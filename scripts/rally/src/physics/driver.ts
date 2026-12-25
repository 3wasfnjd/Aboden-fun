/** Hands and feet: turns keys or sticks into what a driver would do with them. Runs with the physics (480 Hz), so it does not depend on the frame rate.
 *
 * Steering. A key asks for a share of the side force of the front tyres, not for an angle of the wheels. The front wheels point by themselves where the front axle goes, the key adds the slip that the force needs: the car turns in as hard as the
 * ground allows, on tarmac, in mud and over a crest, and its tail is free to slide. Let go, or against the slide, the hands bring the tail back without a swing to the other side. While no key is pressed the car follows the bend of the road a
 * little. `help` 0 … 1 says how strong all that is. The numbers are in params.ts (HANDS), more about it in docs/physics.md.
 * Pedals. A key is a foot flat on the pedal; the help keeps the tyres near their best slip, so there is grip left for steering. */
import type { DriveInput } from '../types.ts';
import type { Car, Controls } from './car.ts';
import { newControls } from './car.ts';
import { DT, G, HANDS } from './params.ts';
import { asin, atan2, cos, exp, pow, sin, tan } from './num.ts';

export interface DriverMode {
  /** true = the value comes from a stick, wheel or trigger and is passed on more directly */
  analogSteer: boolean; analogPedals: boolean;
  /** steeringHelp of the settings */
  help: number;
  gearbox: 'auto' | 'manual';
}
export const newInput = (): DriveInput => ({ steer: 0, throttle: 0, brake: 0, handbrake: 0, clutch: 0, shiftUp: false, shiftDown: false, reset: false });

const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const toward = (x: number, goal: number, step: number) => x < goal ? Math.min(goal, x + step) : Math.max(goal, x - step);

/** The left foot: how fast it learns the pressure that the tyres hold (1/s, down and up again), and how much it gives way at once when a wheel slips too much. */
const LOCK = { down: 8, up: 3.5, give: .8 };

export class Driver {
  readonly out: Controls = newControls(); readonly car: Car;
  private key = 0; private gas = 0; private pedal = 0; private grip = 1; private lock = 1; private lockR = 1; private tread = 0; private still = 0; private wait = 0; private clutch = 0; private down = false;
  /** the brake key drives backwards */
  reverse = false;

  constructor(car: Car) { this.car = car; }
  reset() { this.key = this.gas = this.pedal = this.tread = this.still = this.wait = this.clutch = 0; this.grip = this.lock = this.lockR = 1; this.reverse = this.down = false; const o = this.out; o.steer = o.throttle = o.brake = o.handbrake = o.clutch = 0; o.rear = 1; this.side = this.beat = this.calmT = this.slide = 0; this.course = NaN; this.car.loose = this.car.hold = this.car.burn = this.car.push = this.car.settle = 0; this.spinK = 0; this.show = false; this.full = 0; this.free = 0; this.car.twirl = 0; this.car.rate = 0; }

  /** Angle of the front wheels at which the front tyres roll without slip. */
  freeAngle(): number { const c = this.car, v = c.speed, side = c.sideSpeed - c.rot[2] * (c.p.yFront - c.p.cgY); return atan2(side, Math.max(Math.abs(v), 2.5)) * sst(1.5, 5, v); }

  /** Slip of the axles as shares of the best slip: x = along (+ = wheelspin, − = locking), y = across; the wheel with more load counts more. */
  private front = { x: 0, y: 0 }; private back = { x: 0, y: 0 };
  private axles(dir: number) {
    const c = this.car; for (let a = 0; a < 2; a++) { const i = a * 2, j = i + 1, p = c.load[i] + 60, q = c.load[j] + 60, o = a ? this.back : this.front, n = 1 / (p + q); o.x = (c.useX[i] * p + c.useX[j] * q) * n * dir; o.y = (Math.abs(c.useY[i]) * p + Math.abs(c.useY[j]) * q) * n; }
  }

  /** What it takes to follow the road from here: side acceleration, m/s², + = right. Looked up 60 times a second. */
  private side = 0; private beat = 0; /** الاتجاه الذي نحافظ عليه والأزرار مرفوعة (NaN = ما فيه) */ private lean = 0; private course = NaN; private calmT = 0; /** ٠ … ١: السيارة في درفت متعمد */ slide = 0;
  /** بدون زر اتجاه تمشي السيارة سيده: نحفظ اتجاهها لحظة ما تهدأ، وأي ميلان في الأرض أو صدمة خفيفة يتصحح لنفس الاتجاه. لا يوجد شيء يسحبها للطريق. */
  private straight(v: number, r: number, key: number, hand: number) {
    const c = this.car, V = Math.max(Math.abs(v), 1), way = atan2(c.vel[0], c.vel[1]), yaw = c.yaw, turn = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
    if (key !== 0 || hand > .3 || v < 3) { this.course = NaN; this.calmT = 0; this.side = 0; return; }
    if (c.air > .05) { this.side = 0; return; }
    if (!(this.course === this.course)) { this.side = 0; this.calmT += 8 * DT; if (Math.abs(this.key) < .02 && Math.abs(r) < .10 && Math.abs(turn(way - yaw)) < .07 && this.calmT > .08) this.course = way; return; }
    const off = turn(this.course - way); if (Math.abs(off) > (c.soft[2] > .5 ? .95 : .35)) { this.course = NaN; this.calmT = 0; this.side = 0; return; } this.side = (c.soft[2] > .5 ? clamp(off * 2.6, -.55, .55) : clamp(off * 1.9, -.22, .22)) * V;
  }
  /** زر التفحيط شغال على سرعة: زاوية كبيرة تتبع الاتجاه */ private show = false; private spinK = 0; /** كم ثانية والدركسون لآخره */ private full = 0; private free = 0;
  private turnTo = 1;
  /** التفحيط. على سرعة: المؤخرة ترتمي لزاوية كبيرة تتبع إصبع الاتجاه، ومن الاتجاه للاتجاه تتحول. من الوقوف: الكفرات الخلفية تدور بمكانها، ومع الاتجاه تلف السيارة حول مقدمتها. */
  private stunt(v: number, inp: DriveInput, k: number, hard: number) {
    const c = this.car, all = Math.hypot(c.vel[0], c.vel[1]), on = inp.handbrake > .5 && inp.brake < .5 && c.air < .05, slow = on && all < (c.burn > .1 ? 8.5 : 5) && v > -3; c.burn = toward(c.burn, slow ? 1 : 0, DT / .18); if (c.burn > .5) c.settle = 1; else c.settle = toward(c.settle, 0, DT / 1.1); this.spinK += (clamp(k * 1.15, -1, 1) - this.spinK) * (1 - exp(-DT / .25)); c.whirl = c.burn > .05 ? this.spinK : 0;
    // مثل هجولة: الدركسون لآخره يتحكم بسرعة اللف نفسها لا بزاوية، والسيارة تكمل باتجاهها: نص لفة ولفة كاملة. لو فلّت الإصبع في نصها تكمل لأقرب استقامة وتمسك الأرض
    const b = all > 3 ? atan2(c.sideSpeed, v) : 0, wide = Math.abs(b); this.full = on && !slow && Math.abs(k) > .9 && all > 6 ? this.full + DT : 0; const go = this.full > .85 && wide > .70 || this.free > .1 && on && Math.abs(k) > .45 && wide > .5, finish = this.free > .1 && wide > .42 && all > 3.5;
    this.free = toward(this.free, go || finish ? 1 : 0, DT / (go ? .12 : .22)); if (go) this.turnTo = Math.sign(k); const want = go ? k * (2.15 + 1.1 * clamp((26 - all) / 18, 0, 1)) : this.turnTo * clamp(wide * 1.7, .5, 3); c.rate += (want - c.rate) * (1 - exp(-DT / .14)); if (this.free < .02) c.rate = -c.rot[2]; c.twirl = this.free;
    this.show = on && !slow; c.push = toward(c.push, this.show && all < 31 ? hard : 0, DT / .2);
  }
  /** الدرفت: فرامل اليد ترمي المؤخرة، والبنزين مع الاتجاه يثبتها. يرجع كم نحن فيه. */
  private slip(v: number, inp: DriveInput, k: number, soft: number, help: number): number {
    const c = this.car, big = this.show, a = v > 3 ? Math.abs(atan2(c.sideSpeed, Math.max(v, 2.5))) : 0, keep = Math.abs(k) > .1 && inp.throttle > .3 && inp.brake < .3 && v > 6, want = big && (Math.abs(k) > .08 || this.slide > .1) ? 1 : keep && this.slide > .2 ? 1 : 0;
    const most = big ? .92 + .20 * clamp((28 - v) / 20, 0, 1) - .25 * soft : .34 + .22 * clamp((30 - v) / 20, 0, 1), goal = big && Math.abs(k) < .08 ? Math.sign(this.lean) * .42 * sst(.1, .3, Math.abs(this.lean)) : -k * most; this.lean += (goal - this.lean) * (1 - exp(-DT / (big ? .17 : .16))); c.angle = this.lean;
    this.slide = toward(this.slide, want, DT / (want ? .12 : .55)); c.hold = this.slide * (1 - .5 * soft) * (big ? 1.5 : .5 + .5 * help) * (1 - this.free); c.loose = this.slide * (1 - .7 * soft) * (big ? 2.5 * (1 - sst(1.05, 1.5, a)) : 1 - 1.6 * sst(.42, .72, a)); return this.slide;
  }

  step(inp: DriveInput, m: DriverMode): Controls {
    const c = this.car, o = this.out, p = c.p, v = c.speed, av = Math.abs(v), help = 1 - pow(1 - m.help, 1.5), D = c.drive, fast = sst(8, 32, av);
    // ---- steering: how far the key is pressed in the hands of the driver, k
    const H = HANDS, x = clamp(inp.steer, -1, 1), L = p.wheelbase;
    if (m.analogSteer) this.key += (Math.sign(x) * pow(Math.abs(x), 1.35) - this.key) * (1 - exp(-DT / .022));
    else this.key = toward(this.key, x, DT / (x === 0 ? H.release : x * this.key < 0 ? H.over : H.press + (H.pressFast - H.press) * fast));
    const k = this.key, V = Math.max(av, 2.5), free = this.freeAngle(), r = -c.rot[2]; if ((this.beat++ & 7) === 0) this.straight(v, r, x, inp.handbrake);
    // best slip of the front tyres on this ground, and the share of their side force that is asked for: the key alone, a little of the road while there is no key
    const T = p.tarmac, s2 = Math.max(c.soft[0], c.soft[1]), d2 = Math.max(c.dirt[0], c.dirt[1]) * (1 - s2), best = T.peakY * (1 - s2 - d2) + p.dirt.peakY * d2 + p.soft.peakY * s2, drift = (this.stunt(v, inp, k, 1 - s2), this.slip(v, inp, k, s2, help));
    const lane = clamp(this.side, -.5 * G, .5 * G), wide = clamp(this.side, -H.lane * G, H.lane * G), road = v > 3 ? lane / (.8 * G) * H.road * help * (1 - Math.abs(k)) * sst(5, 12, v) : 0, q = clamp(k * (1 - .48 * sst(20, 52, v) * (1 - drift)) + road, -1, 1);
    // a stab of the brake lets the tail come round, a foot that stays on the brake does not
    this.tread = this.pedal > .3 && !this.reverse ? this.tread + DT : 0; const long = sst(H.stab, H.stab + .3, this.tread);
    // the tail: slip angle of the rear axle, + = the nose points to the right of the way that it goes. The player may throw it out; only when it comes round too far the hands steer against it
    const tail = v > 3 ? atan2(r * (p.cgY - p.yRear) - c.sideSpeed, V) : 0, room = H.catchFrom + H.catchFree * (1 - help) + H.dare * (1 - H.sure * long) * Math.max(0, k * Math.sign(tail)) + H.drift * drift * (.45 + .55 * Math.max(0, k * Math.sign(tail))), much = Math.sign(tail) * Math.max(0, Math.abs(tail) - room);
    // the front wheels point where the front axle really goes, like castor does it in a car, plus the slip that the key asks for; slowly a key is an angle
    // a key against the slide, or none any more: the rear tyres push the tail back by themselves, so hard that the car would swing over to the other side. The front axle holds against that and lets the tail come back so fast that it stands still when it is in line
    const off = 1 - Math.abs(k), way = Math.sign(tail), home = sst(.03, .12, -tail * Math.sign(k)) * (1 - off) + sst(.03, .12, Math.abs(tail)) * off, back = way * clamp(H.hold * sst(0, best, Math.abs(tail)) + way * (k * .9 * G / V + off * lane / V - tail / H.back - r) * H.meet, -1 + (1 - H.push) * off, 1);
    const share = (x: number) => Math.sign(x) * tan(asin(Math.min(Math.abs(x), .995)) / T.shape) / tan(Math.PI / 2 / T.shape) * best * H.slip, ask = share(q) * (1 - home) + share(back) * home;
    const slide = free + ask - (1 - home) * ((H.catch + H.catchHelp * help) * much + (H.calm + H.calmHelp * help) * off * (r - wide / V) * sst(8, 20, v)), calm = sst(2.5, 8, v), goal = v < 0 ? k * p.steerMax : clamp(k * p.steerMax * (1 - calm) + slide * calm, -p.steerMax, p.steerMax);
    o.steer += clamp((goal - o.steer) * (1 - exp(-DT / H.lag)), -H.rate * DT, H.rate * DT);

    // ---- pedals; with the automatic gearbox the brake key drives backwards after a stop
    let gas = clamp(Math.max(inp.throttle, this.show || c.burn > .1 ? 1 : 0), 0, 1), brake = clamp(inp.brake, 0, 1);
    if (m.gearbox === 'auto') {
      this.still = av < .6 ? this.still + DT : 0; const pressed = brake > .1 && !this.down; this.down = brake > .1;
      if (!this.reverse && this.still > .12 && brake > .1 && gas < .1 && (pressed || this.still > .45) && inp.handbrake < .5) this.reverse = true; else if (this.reverse && gas > .1 && v > -1.2) this.reverse = false; if (this.reverse) { const g = gas; gas = brake; brake = g; }
    } else this.reverse = false;
    if (m.analogPedals) { this.gas = gas; this.pedal = brake; } else { this.gas = toward(this.gas, gas, DT / (gas > this.gas ? H.gas : H.gasOff)); this.pedal = toward(this.pedal, brake, DT / (brake > this.pedal ? H.brake : H.brakeOff)); }
    // the right foot feels wheelspin, the left one feels wheels that are about to lock; both leave the grip that the corner needs
    const press = Math.abs(k), footGas = help * (m.analogPedals ? .5 : H.spinHelp) * (1 - H.spinTurn * press), footStop = m.analogPedals ? help * .7 : .6 + .4 * help, dir = this.reverse ? -1 : 1;
    this.axles(dir); const F = this.front, B = this.back, stopF = -F.x / clamp(1.05 - .55 * F.y, .42, 1) - 1, stopR = -B.x / clamp(1.05 - .30 * B.y + H.lockTurn * press * (1 - long), .6, 2.5) - 1, spin = Math.max(F.x / clamp(2.6 - .8 * help - .4 * F.y, 1, 2.6), B.x / clamp(3 - 1 * help - .2 * B.y, 1.4, 3)) - 1;
    // each axle for itself: the foot learns the pressure that the tyres hold, and gives way at once when they slip too much
    this.lock = clamp(this.lock + DT * (stopF > 0 ? -Math.min(stopF, 1.5) * LOCK.down : Math.min(-stopF, .5) * LOCK.up), .08, 1); this.lockR = clamp(this.lockR + DT * (stopR > 0 ? -Math.min(stopR, 1.5) * LOCK.down : Math.min(-stopR, .5) * LOCK.up), .08, 1); this.grip = clamp(this.grip + DT * (spin > 0 ? -Math.min(spin, 2) * 8 : -spin * 2.6), .12, 1);
    o.throttle = this.gas * (1 - footGas * (1 - this.grip)); const held = av > 2.5 && v * dir > 0 ? footStop : 0, pF = 1 - held * (1 - this.lock * (1 - clamp(stopF * LOCK.give, 0, .7))), pR = 1 - held * (1 - this.lockR * (1 - clamp(stopR * LOCK.give, 0, .7))); o.brake = this.pedal * pF; o.rear = pR / pF; { const a = v > 5 ? Math.abs(atan2(c.sideSpeed, v)) : 0; o.handbrake = c.burn > .05 ? 0 : inp.handbrake * (1 - (this.show ? 1 : .55 + .4 * help) * sst(.12, .30, a)); if (this.show || c.burn > .05) o.throttle = this.gas; if (c.burn > .05) o.steer = clamp(k * p.steerMax, -p.steerMax, p.steerMax); }   // ما نخليها تلف حول نفسها

    // ---- clutch: held before the start, let in quickly at the start
    const hold = inp.clutch > .5; this.clutch = hold ? 1 : toward(this.clutch, 0, DT / .16); o.clutch = Math.max(this.clutch, inp.clutch); if (hold && av < 1) { o.throttle = Math.min(o.throttle, clamp((4700 - D.rpm) / 500, 0, 1)); this.grip = 1; }
    // ---- gears
    this.wait -= DT;
    if (m.gearbox === 'auto') this.automatic(o, brake, av, hold); else if (inp.shiftUp) D.shift(1); else if (inp.shiftDown) { const to = D.gear - 1, over = to >= 1 ? av / p.top[to - 1] * 8200 : 0; if (over < 8600 && (to >= 0 || av < 3)) D.shift(-1); }
    return o;
  }

  private automatic(o: Controls, brake: number, av: number, hold: boolean) {
    const c = this.car, D = c.drive, p = c.p; if (D.shifting || this.wait > 0) return; const g = D.gear;
    if (this.reverse) { if (g !== -1 && av < 1.5) { D.shift(-1, -1); this.wait = .3; } return; } if (g < 1) { if (av < 2.5 || c.speed > 0) { D.shift(1, 1); this.wait = .3; } return; } if (hold) return;
    const rpm = D.rpm, at = (q: number) => av / p.top[q - 1] * 8200, side = Math.abs(c.sideSpeed) / Math.max(av, 4);
    if (g < 6 && rpm > 7650 && at(g + 1) > 4300 && c.air < .02 && brake < .1) { D.shift(1); this.wait = .28; }
    else if (g > 1 && at(g - 1) < (brake > .15 ? 6900 : o.throttle > .5 ? 5300 - 700 * Math.min(1, side * 3) : 4700) && at(g) < 6200) { D.shift(-1); this.wait = brake > .15 ? .20 : .35; }
  }
}
