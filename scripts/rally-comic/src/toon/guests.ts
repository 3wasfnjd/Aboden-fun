/** سيارات اللاعبين الثانين في الأونلاين: نفس مجسم سيارتهم ولونها ولوحتها وسائقها وانبعاجها، والبعيدة بمجسم خفيف */
import type { Files } from '../app/files';
import type { Duel, Rival } from '../online/duel';
import type { FrameInput } from '../render/parts';
import { bodyMatrix, mat4 } from '../core/math';
import { uniform, withPaint, type Paint } from '../paint';
import { roofAt, withVehicle } from '../vehicle';
import type { GL, Program } from './gl';
import { Hero } from './car';
import { Marks } from './puffs';

/** أبعد من كذا بالمتر، أو أكثر من كذا سيارة قريبة: المجسم الخفيف */ const FAR = 85, FULL = 4;
type Cars = Awaited<ReturnType<Hero['loadCar']>>; type Men = Awaited<ReturnType<Hero['loadMan']>>;
interface Seat { hero: Hero; marks: Marks; vao: WebGLVertexArrayObject; car: string; man: string; look: string; paint: Paint; dents: number; i: FrameInput; ready: boolean; near: boolean }
export class Guests {
  private cars = new Map<string, Promise<Cars>>(); private men = new Map<string, Promise<Men>>(); private seats = new Map<number, Seat>(); private live: Seat[] = [];
  constructor(private g: GL, private files: () => Files) {}
  private seat(c: Rival): Seat {
    let s = this.seats.get(c.n); if (!s) { const g = this.g, marks = new Marks(g), vao = g.createVertexArray()!; g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, marks.buf); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 16, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 1, g.FLOAT, false, 16, 12); g.bindVertexArray(null); s = { hero: new Hero(g, true), marks, vao, car: '', man: '', look: '', paint: {} as Paint, dents: -1, i: null as unknown as FrameInput, ready: false, near: false }; this.seats.set(c.n, s); }
    const w = c.who, k = [w.color, w.sticker, w.digits, w.letters, w.tint, w.team].join(); if (k !== s.look) { s.look = k; const p: Paint = { color: w.color, sticker: w.sticker, digits: w.digits || '1', letters: w.letters, tint: w.tint }; s.paint = w.team === 'cop' ? uniform(p) : p; s.hero.stamp++; }
    if (s.car !== c.kind.id || s.man !== w.look) void this.fetch(s, c); return s;
  }
  /** الملفات تُحمّل مرة وتنشاف بين اللي عندهم نفس السيارة */
  private async fetch(s: Seat, c: Rival) {
    const kind = c.kind, man = c.who.look; s.car = kind.id; s.man = man; const F = this.files();
    try {
      let a = this.cars.get(kind.folder), b = this.men.get(man); if (!a) this.cars.set(kind.folder, a = F.folder(kind.folder, () => {}).then(() => s.hero.loadCar(F, kind.folder))); if (!b) this.men.set(man, b = F.folder('man/' + man, () => {}).then(() => s.hero.loadMan(F, man))); const [car, m] = await Promise.all([a, b]); if (s.car !== kind.id || s.man !== man) return;
      withVehicle(kind, () => { s.hero.useCar(car); s.hero.useMan(m); }); s.hero.stamp++; s.ready = true;
    } catch (e) { console.warn('rival stays simple:', String(e)); this.cars.delete(kind.folder); this.men.delete(man); setTimeout(() => { s.car = s.man = ''; }, 4000); }
  }
  /** يجهزها قبل الرسم. يرجع أي سيارة ينرسم مجسمها الكامل */
  prepare(i: FrameInput, duel: Duel | null, seen: (x: number, y: number, z: number, r: number) => boolean): Set<number> {
    const out = new Set<number>(), g = this.g; this.live.length = 0; if (!duel) { if (this.seats.size) { for (const s of this.seats.values()) { g.deleteVertexArray(s.vao); g.deleteBuffer(s.marks.buf); s.hero.drop(); } this.seats.clear(); } return out; }
    const by = (c: Rival) => Math.hypot(c.x - i.camera[12], c.y - i.camera[13]); let full = 0; for (const c of [...duel.cars].sort((a, b) => by(a) - by(b))) {
      if (!c.on) continue; const s = this.seat(c); this.state(c, i.dt); s.i = { ...i, car: bodyMatrix(s.i?.car ?? mat4.create(), c.car.x, c.car.y, c.car.z, c.car.yaw, c.car.pitch, c.car.roll), state: c.car, seat: false, events: [], damage: c.dents.length ? { t: 1e6, state: { dents: c.dents, version: c.dentsAt } as never } : null, cut: false };
      s.marks.update(s.i); s.near = s.ready && by(c) < FAR && full < FULL; if (s.near) full++; this.live.push(s); if (!s.near) continue; out.add(c.n); s.near = seen(c.x, c.y, c.z, 4); if (s.near) this.as(s, c, () => s.hero.prepare(s.i));
    }
    return out;
  }
  private kinds = new WeakMap<Seat, Rival>(); private as(s: Seat, c: Rival | undefined, f: () => void) { if (c) this.kinds.set(s, c); withVehicle(this.kinds.get(s)!.kind, () => withPaint(s.paint, f)); }
  solid(car: Program, man: Program, things: WebGLVertexArrayObject, rim: [number, number]) { for (const s of this.live) if (s.near) this.as(s, undefined, () => { s.hero.body(car, s.i, 'solid'); s.hero.driver(man, s.i); s.hero.wheel(car, s.i, things, rim); }); }
  glass(p: Program) { for (const s of this.live) if (s.near) this.as(s, undefined, () => s.hero.body(p, s.i, 'glass')); }
  tracks() { const g = this.g; for (const s of this.live) { g.bindVertexArray(s.vao); g.drawArrays(g.TRIANGLES, 0, Marks.N * 24); } }

  /** من الرسالة إلى حالة سيارة كاملة: العجلات تلف وتلمس الأرض، والسائق يلف الدركسون */
  private state(c: Rival, dt: number) {
    const o = c.car, a = c.wire, K = c.kind, h = c.side, cs = Math.cos(h), sn = Math.sin(h); if (!a) return; o.t += dt; o.x = c.x; o.y = c.y; o.z = c.z; o.yaw = h; const ease = 1 - Math.exp(-dt * 14); o.pitch += (a[5] - o.pitch) * ease; { const e = a[6] - o.roll; o.roll += (e - Math.round(e / 6.283185) * 6.283185) * ease; } o.vx = sn * c.v + cs * c.dv; o.vy = cs * c.v - sn * c.dv; o.vz = a[9]; o.speed = c.v; o.yawRate = a[10];
    const f = a[13], steer = a[11]; o.steerWheel += (a[12] - o.steerWheel) * ease; o.throttle = f & 4 ? 1 : 0; o.brake = f & 1 ? 1 : 0; o.handbrake = f & 2 ? 1 : 0; o.gear = c.v < -.5 ? -1 : 2; o.rpm = 2500; const ground = !!(f & 32), soft = f & 128 ? 1 : 0, spin = c.slide && o.throttle ? Math.max(Math.abs(c.v), 13) : c.v;
    for (let k = 0; k < 4; k++) { const w = o.wheels[k], X = k & 1 ? K.half : -K.half, Y = k < 2 ? K.axle : -K.axle; w.steer += ((k < 2 ? steer : 0) - w.steer) * ease; w.spinVel = k > 1 && o.handbrake ? 0 : (k > 1 ? spin : c.v) / K.tyre; w.spin += w.spinVel * dt; w.x = o.x + cs * X + sn * Y; w.y = o.y - sn * X + cs * Y; w.z = o.z + Y * Math.sin(o.pitch) - X * Math.sin(o.roll); w.contact = ground && Math.abs(o.roll) < .5; w.soft = soft; w.load = 5000; w.slipLat = c.slide ? c.dv : 0; w.slipLong = k > 1 && c.slide ? spin - c.v : 0; }
  }
  /** مكان السفتي على السقف */
  static bar(c: Rival): [number, number, number] { const o = c.car, z = roofAt(c.kind, -.1) - .02, s = Math.sin(o.roll), k = Math.cos(o.roll), x = s * z, up = k * z; return [c.x + Math.cos(c.side) * x - Math.sin(c.side) * Math.sin(o.pitch) * up, c.y - Math.sin(c.side) * x - Math.cos(c.side) * Math.sin(o.pitch) * up, c.z + up * Math.cos(o.pitch)]; }
}
