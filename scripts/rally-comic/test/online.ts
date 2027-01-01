// @ts-expect-error Node built-ins only exist in the test runner.
import { strict as assert } from 'node:assert';
import { Room, total, type Events, type Look } from '../src/online/room.ts';
import { Duel } from '../src/online/duel.ts';
import { World } from '../src/world/world.ts';
import { newCarState } from '../src/physics/state.ts';
import type { Guest, Host, Msg } from '../src/online/net.ts';

const look: Look = { car: 'shas', color: 'red', sticker: 'none', digits: '511', letters: 'ادب', tint: 0, look: 'navy' }, copy = (m: Msg) => JSON.parse(JSON.stringify(m)) as Msg;
const log = () => { const L: string[] = [], e: Events = { state() {}, go: () => L.push('go'), end: () => L.push('end'), note: t => L.push(t), move: n => L.push('m' + n), dents: n => L.push('d' + n), lost: b => L.push('lost' + b), closed: w => L.push('closed ' + w) }; return { L, e }; };
const nope = () => {}, guests = new Map<string, Guest>(), host: Host = { code: 'ABCD', count: () => 1, onJoin: nope, onMsg: nope, onLeave: nope, send: (id, m) => guests.get(id)?.onMsg(copy(m)), slow: () => false, close: nope };
const A = log(), a = new Room({ host }, 'a', { name: 'فهد<b>', look }, A.e); const add = (id: string, name: string) => { const g: Guest = { onMsg: nope, onLost: nope, onBack: nope, slow: false, close: nope, send: m => { const q = copy(m); if (q.t === 'hello') host.onJoin(id, q); else host.onMsg(id, q); } }; guests.set(id, g); const X = log(); return { ...X, r: new Room({ guest: g }, id, { name, look: { ...look, car: 'lexus' } }, X.e) }; };
assert.equal(a.self!.name, 'فهدb'); assert.equal(a.block, 'ننتظر لاعب ثاني'); a.start(); assert.equal(a.s.phase, 'lobby');
const b = add('b', 'سعود'); assert.equal(b.r.s.code, 'ABCD'); assert.equal(b.r.self!.team, 'cop'); assert.equal(a.self!.team, 'drift'); assert.equal(a.block, '');
b.r.team('drift'); assert.match(a.block, /شرطة/); b.r.start(); assert.equal(a.s.phase, 'lobby'); b.r.team('cop'); b.r.setMinutes(3); assert.equal(a.s.minutes, 5); a.setMinutes(3);
a.start(); assert.deepEqual([a.s.phase, b.r.s.phase], ['play', 'play']); assert(b.L.includes('go') && A.L.includes('go')); assert(Math.abs(b.r.now() - a.now()) < 5);
b.r.bank(900); assert.equal(total(a.s), 0); a.bank(1200); assert.equal(total(b.r.s), 1200); a.caught(b.r.self!.n); assert.equal(total(b.r.s), 0); assert.equal(b.r.self!.arrests, 1); assert(b.L.some(q => q.includes('مسك')));
const late = add('c', 'نايف'); assert.equal(late.L.filter(q => q === 'go').length, 1); assert.equal(late.r.self!.n, 2);
a.bank(a.s.goal); assert.equal(b.r.s.win, 'drift'); assert(b.L.includes('end')); a.swap(); assert.equal(b.r.self!.team, 'drift'); a.start(); host.onLeave('b'); host.onLeave('c'); assert.equal(a.s.phase, 'end');
const more = Array.from({ length: 9 }, (_, i) => add('x' + i, 'ل' + i)); assert.equal(a.s.players.length, 8); a.close(); for (const q of [b, late, ...more]) q.r.close(); 

// المسك بنفس شرط الدوريات، والحركة بين الرسايل
let now = 0; const W = new World(), me = { n: 0, team: 'drift' } as any, foe = { ...look, n: 1, team: 'cop', name: 'س', away: false } as any, D = new Duel(() => me, () => now, 0), cop = new Duel(() => foe, () => now, 0), B = { pos: [150, 3890, .6], vel: [0, 0, 0], top: 60, kick: 1 } as any, c = newCarState(); c.x = 100; c.y = 3890; c.vx = 20; c.yaw = Math.PI / 2;
let worst = 0; const run = (sec: number, f?: () => void) => { for (let i = 0; i < sec * 120; i++) { now += 1000 / 120; c.x += c.vx / 120; f?.(); if (i % 8 === 0) { const p = cop.pack(c, 0, false, false), at = now; void at; pending.push({ at: now + 70, p }); } while (pending.length && pending[0].at <= now) D.move(1, foe, pending.shift()!.p, B.pos[1]); D.step(1 / 120, B, W); if (D.cars[0]?.on) worst = Math.max(worst, Math.hypot(D.cars[0].x - c.x, D.cars[0].y - c.y)); } }, pending: { at: number; p: number[] }[] = [];
run(1); assert(worst < .5, `drawn ${worst.toFixed(2)} m away`); assert.equal(D.caught, 0); c.x = 143; c.vx = 0; worst = 0; run(1); assert(D.hold > .2 && D.hold < .6, String(D.hold)); assert(D.cornered); run(2.2); assert.equal(D.caught, 1); D.caught = 0; D.back(); run(5); assert.equal(D.caught, 0); run(6); assert.equal(D.caught, 1);
D.caught = 0; D.hold = 0; let x = 0; run(4, () => { x += 1 / 120; B.vel[0] = 14; B.pos[0] = 130 + 14 * (x % 3); }); assert.equal(D.caught, 0);
{ const P = D.pack(c, .5, true, false); assert.equal(P.length, 16); assert(P.every(Number.isFinite)); } { const q = { top: 60, kick: 1 } as any; cop.tune(q); assert(q.top > 60); cop.untune(q); assert.equal(q.top, 60); }
for (const d of [D, cop]) for (let i = 0; i < 7; i++) { const p = d.place(W, i, 7); assert([p.x, p.y, p.h].every(Number.isFinite)); assert(!W.city.at(p.x, p.y), 'start inside a house'); }

// الغرفة العامة: بدون جولات، الكل يدخل ويطلع ويبدل فريقه واللعب شغال
{
  const mates = new Map<string, Guest>(), H: Host = { code: 'LIVE1A', count: () => 0, onJoin: nope, onMsg: nope, onLeave: nope, send: (id, m) => mates.get(id)?.onMsg(copy(m)), slow: () => false, close: nope };
  const P = log(), p = new Room({ host: H }, 'p', { name: 'أول', look, team: 'cop' }, P.e, undefined, 1000, true);
  const come = (id: string, team: 'cop' | 'drift') => { const g: Guest = { onMsg: nope, onLost: nope, onBack: nope, slow: false, close: nope, send: m => { const q = copy(m); if (q.t === 'hello') H.onJoin(id, q); else H.onMsg(id, q); } }; mates.set(id, g); const X = log(); return { ...X, r: new Room({ guest: g }, id, { name: id, look, team }, X.e) }; };
  assert.equal(p.s.phase, 'play'); assert.equal(p.self!.team, 'cop'); assert.equal(H.count(), 1);
  const q = come('q', 'cop'); assert(q.r.s.open); assert.equal(q.r.self!.team, 'cop', 'الفريق اللي اختاره'); assert.equal(H.count(), 2); assert(q.L.includes('go'));
  q.r.team('drift'); assert.equal(p.player(1)!.team, 'drift'); q.r.bank(99999); assert.equal(p.s.phase, 'play', 'ما فيه فوز ينهي اللعب'); assert.equal(q.r.self!.points, 99999);
  p.team('drift'); assert.equal(p.s.phase, 'play'); q.r.caught(0); assert.equal(q.r.self!.points, 0);
  const many = Array.from({ length: 7 }, (_, i) => come('m' + i, 'drift')); assert.equal(H.count(), 8); assert(many[6].L.some(x => x.includes('مليانة')));
  H.onLeave('m0'); assert.equal(H.count(), 7); const back = come('z', 'cop'); assert.equal(H.count(), 8); assert.equal(back.r.self!.team, 'cop');
  H.onLeave('q'); assert.equal(H.count(), 7); p.close(); assert(back.L.some(x => x.includes('قفلها'))); for (const x of [q, back, ...many]) x.r.close();
}
console.log('كله تمام'); (globalThis as any).process.exit(0);
