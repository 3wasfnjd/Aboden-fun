import type { CarState, Weather } from '../types';
import { deckAt, STATION, LOOP } from '../world/city.ts';

type Cars = { x: number; y: number; v: number; side: number }[];
const fade = (distance: number, radius: number) => Math.max(0, 1 - distance / radius);
/** A single noise buffer feeds the road, passing traffic, the station and the storm. */
export class Ambience {
  readonly out: GainNode;
  private road: BiquadFilterNode;
  private wash: GainNode;
  private echo: GainNode;
  private pass: GainNode;
  private side: StereoPannerNode;
  private rumble: GainNode;
  private pitch: BiquadFilterNode;
  private chirp = 0;
  private last = -1;
  private weatherRoll = 0;
  constructor(private c: AudioContext, engine: AudioNode) {
    this.out = c.createGain();
    this.out.connect(c.destination);
    const noise = c.createBufferSource();
    const buffer = c.createBuffer(1, 32167, 16000);
    const samples = buffer.getChannelData(0);
    let seed = 316;
    for (let i = 0; i < samples.length; i++) {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0;
      samples[i] = seed / 2147483648;
    }
    noise.buffer = buffer;
    noise.loop = true;
    const band = (hz: number) => {
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = hz;
      noise.connect(f);
      return f;
    };
    const gain = (source: AudioNode, dest: AudioNode = this.out) => {
      const g = c.createGain();
      g.gain.value = 0;
      source.connect(g).connect(dest);
      return g;
    };
    this.road = band(900);
    this.wash = gain(this.road);
    this.side = c.createStereoPanner();
    this.side.connect(this.out);
    this.pitch = band(410);
    this.pass = gain(this.pitch, this.side);
    this.rumble = gain(band(101));
    const delay = c.createDelay(.08);
    delay.delayTime.value = .041;
    engine.connect(delay);
    this.echo = gain(delay);
    noise.start();
  }
  hush() {
    const now = this.c.currentTime;
    this.out.gain.setTargetAtTime(0, now, .012);
  }
  update(b: CarState, w: Weather, cars: Cars | undefined, cabin: boolean, level: number, view: ArrayLike<number>) {
    const c = this.c, t = c.currentTime;
    if (t - this.last < .038) return;
    this.last = t;
    const x = b.x, y = b.y - Math.floor(b.y / LOOP) * LOOP;
    const under = deckAt(x, y) && b.z < -1 ? 1 : 0;
    this.echo.gain.setTargetAtTime(under * (cabin ? .13 : .29), t, .025);
    this.out.gain.setTargetAtTime(level * (cabin ? .47 : 1), t, .045);
    const station = fade(Math.hypot(y - STATION.y, x - STATION.x), 70);
    const wheel = b.wheels[2], wet = w.wet ?? 0;
    const rolling = Math.min(1, Math.abs(b.speed) / 28);
    const rough = wheel.dirt > .4;
    const hz = wheel.soft > .4 ? 285 : rough ? 1840 : 850 + 2400 * wet;
    this.road.frequency.setTargetAtTime(hz + 230 * rolling, t, .085);
    const grit = rough ? .072 + .037 * Math.sin(t * 43) : .028 + .05 * wet;
    this.wash.gain.setTargetAtTime(rolling * grit + (cabin ? .085 : .018) * w.rain, t, .05);
    let closest = 36 ** 2, pan = 0, relative = 0;
    if (cars) for (const other of cars) {
      const dx = other.x - x, dy = other.y - b.y, r = dx * dx + dy * dy;
      if (r < closest) {
        closest = r;
        pan = Math.max(-1, Math.min(1, (dx * view[0] + dy * view[1]) * .25));
        const vx = Math.sin(other.side) * other.v - b.vx;
        const vy = Math.cos(other.side) * other.v - b.vy;
        relative = (dx * vx + dy * vy) / Math.max(1, Math.sqrt(r));
        this.pitch.frequency.setTargetAtTime(relative < 0 ? 640 : 390, t, .045);
      }
    }
    const rush = fade(Math.sqrt(closest), 36) ** 2 * Math.min(1, Math.abs(relative) / 32);
    this.side.pan.setTargetAtTime(pan, t, .04);
    this.pass.gain.setTargetAtTime(.21 * rush, t, .035);
    // Roll on storm onset, not on each frame of a long storm.
    const storm = w.air?.wx.storm ?? 0;
    const g = this.rumble.gain;
    if (storm > .55 && this.weatherRoll < .55) {
      g.setTargetAtTime(.47, t, .055);
      g.setTargetAtTime(.004, t + .29, .87);
      this.quietAt = t + 3;
    } else if (t >= this.quietAt) {
      g.setTargetAtTime(.065 * station + .05 * wheel.soft * rolling, t, .2);
    }
    this.weatherRoll = storm;
    if (t > this.chirp && station > .15 && (w.air?.night ?? 0) < .55 && level) {
      this.chirp = t + 3.4 + 2 * Math.sin(t);
      const bird = c.createOscillator(), envelope = c.createGain();
      bird.frequency.value = 2300 + 300 * Math.sin(t);
      bird.frequency.exponentialRampToValueAtTime(3450, t + .08);
      bird.frequency.exponentialRampToValueAtTime(2450, t + .17);
      envelope.gain.value = 0;
      envelope.gain.linearRampToValueAtTime(.011 * (1 - .75 * rolling), t + .04);
      envelope.gain.linearRampToValueAtTime(0, t + .18);
      bird.connect(envelope).connect(this.out);
      bird.start();
      bird.stop(t + .19);
    }
  }
  private quietAt = 0;
}
