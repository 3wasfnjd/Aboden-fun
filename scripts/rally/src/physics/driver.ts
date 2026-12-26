/** من اللمس والأزرار إلى أوامر القيادة. القانون نفسه في Car.ride: قيادة كساب، وتفحيط هجولة. */
import type { DriveInput } from '../types.ts';
import type { Car, Controls } from './car.ts';
import { newControls } from './car.ts';
import { DT, HANDS } from './params.ts';
import { atan2, exp, pow } from './num.ts';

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


export class Driver {
  readonly out: Controls = newControls(); readonly car: Car;
  private key = 0; private gas = 0; private pedal = 0; private still = 0; private wait = 0; private clutch = 0; private down = false; /** زر الهاند بريك مضغوط من قبل، وآخر جهة دركسون، ووقت اللفة */ private held = false; private way = 1; private spun = 0;
  /** the brake key drives backwards */
  reverse = false;

  constructor(car: Car) { this.car = car; }
  reset() { this.key = this.gas = this.pedal = this.still = this.wait = this.clutch = 0; this.reverse = this.down = false; const o = this.out; o.steer = o.throttle = o.brake = o.handbrake = o.clutch = 0; o.rear = 1; const c = this.car, W = c.wheel; c.burn = W.turn = W.gas = W.stop = W.hand = 0; W.back = W.lock = false; W.round = W.left = this.spun = 0; this.held = false; this.way = 1; }

  step(inp: DriveInput, m: DriverMode): Controls {
    const c = this.car, o = this.out, p = c.p, v = c.speed, av = Math.abs(v), D = c.drive, fast = sst(8, 32, av);
    // ---- الدركسون: يطلب سرعة لف، والباقي في Car.ride
    const x = clamp(inp.steer, -1, 1), H = HANDS; this.key += ((m.analogSteer ? Math.sign(x) * pow(Math.abs(x), 1.2) : x) - this.key) * (1 - exp(-DT / (m.analogSteer ? .05 : .075))); if (Math.abs(this.key) < 1e-4) this.key = 0; const k = this.key, W = c.wheel, hand = inp.handbrake > .5 && inp.brake < .5, all = Math.hypot(c.vel[0], c.vel[1]);
    c.burn = toward(c.burn, hand && all < 5 && c.air < .05 ? 1 : 0, DT / .18);
    // الكفرات القدام للنظر: مع الإصبع، ومع اتجاه الحركة وقت التفحيط
    { const b = all > 4 ? atan2(c.sideSpeed, Math.max(v, 1)) : 0, goal = clamp(k * (.62 - .34 * fast) * (1 - .6 * Math.min(1, Math.abs(b) * 2)) + b * .8, -p.steerMax, p.steerMax); o.steer += (goal - o.steer) * (1 - exp(-DT / .06)); }

    // ---- pedals; with the automatic gearbox the brake key drives backwards after a stop
    let gas = clamp(Math.max(inp.throttle, hand ? 1 : 0), 0, 1), brake = clamp(inp.brake, 0, 1);
    if (m.gearbox === 'auto') {
      this.still = av < .6 ? this.still + DT : 0; const pressed = brake > .1 && !this.down; this.down = brake > .1;
      if (!this.reverse && this.still > .12 && brake > .1 && gas < .1 && (pressed || this.still > .45) && inp.handbrake < .5) this.reverse = true; else if (this.reverse && gas > .1 && v > -1.2) this.reverse = false; if (this.reverse) { const g = gas; gas = brake; brake = g; }
    } else this.reverse = false;
    if (m.analogPedals) { this.gas = gas; this.pedal = brake; } else { this.gas = toward(this.gas, gas, DT / (gas > this.gas ? H.gas : H.gasOff)); this.pedal = toward(this.pedal, brake, DT / (brake > this.pedal ? H.brake : H.brakeOff)); }
    o.throttle = this.gas; o.brake = this.pedal; o.rear = 1; o.handbrake = 0; W.turn = k; W.gas = this.gas; W.stop = this.pedal; W.hand = hand ? 1 : 0; W.back = this.reverse; W.lock = false;
    // زر واحد لمهمتين: والسيارة تمشي هاند بريك (الكفرات الخلفية تمسك والمؤخرة تفلت)، وإذا وقفت يرجع لورى
    // الضغطة الواحدة تلف السيارة لفة كاملة حول نفسها، حتى لو رفعت إصبعك. الجهة مع الدركسون، وبدونه مع آخر لفة
    if (Math.abs(k) > .15) this.way = Math.sign(k); const press = inp.brake > .5 && !this.held; this.held = inp.brake > .5;
    if (press && !W.round && !this.reverse && c.speed > 6 && c.air < .05) { W.round = this.way; W.left = 2 * Math.PI + this.way * atan2(c.sideSpeed, c.speed); this.spun = 0; }
    if (W.round) { W.left += W.round * c.rot[2] * DT; this.spun += DT; this.still = 0; if (W.left < .06 || this.spun > 3 || all < 1.5 || c.air > .35 || c.sinceHit < .03) W.round = 0; else { W.lock = true; W.hand = 1; } }
    else if (inp.brake > .5 && !this.reverse && c.speed > 1.6) { W.lock = true; W.hand = 1; W.stop = this.pedal * (.30 + .16 * Math.min(1, 6 / Math.max(c.speed, 6))); }

    // ---- clutch: held before the start, let in quickly at the start
    const hold = inp.clutch > .5; this.clutch = hold ? 1 : toward(this.clutch, 0, DT / .16); o.clutch = Math.max(this.clutch, inp.clutch); if (hold && av < 1) { o.throttle = Math.min(o.throttle, clamp((4700 - D.rpm) / 500, 0, 1)); }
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
