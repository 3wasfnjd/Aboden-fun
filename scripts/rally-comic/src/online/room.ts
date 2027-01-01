/**
 * الغرفة: من فيها، الفرق، الجولة، والنقاط. جوال صاحب الغرفة هو الحكم، والباقي يرسلون له ويرجع لهم الحال.
 * ما فيها رسم ولا شبكة: الاتصال يجي من net.ts، والاختبارات تعطيها اتصال وهمي.
 */
import type { Guest, Host, Msg } from './net.ts';

/** مهجول يفحط ويهرب، وشرطة تطارد */
export type Team = 'drift' | 'cop';
export const TEAMS: Record<Team, string> = { drift: 'مهجول', cop: 'شرطة' };
export interface Look { car: string; color: string; sticker: string; digits: string; letters: string; tint: number; look: string }
export interface Player extends Look { id: string; /** رقمه في الغرفة */ n: number; name: string; team: Team; host: boolean; /** قاطع الآن */ away: boolean; points: number; best: number; /** كم مرة انمسك، وكم مرة مسك */ caught: number; arrests: number }
export interface State { code: string; /** غرفة عامة: الكل يدخل ويطلع واللعب ما يوقف، بدون جولات */ open?: boolean; phase: 'lobby' | 'play' | 'end'; players: Player[]; /** دقايق الجولة */ minutes: number; /** بساعة صاحب الغرفة: متى تبدأ ومتى تنتهي */ t0: number; t1: number; goal: number; round: number; win: Team | null; why: string; wx: string; hour: string }
export const MOST = 8, MINUTES = [3, 5, 8], /** نقاط لكل مهجول في الدقيقة */ PACE = 2500, READY = 4500, /** الشرطة تتأخر عن المهجول */ HEAD = 5000;
const AWAY = 9000, TEXT = /[^\p{L}\p{N} _.-]/gu;
export const cleanName = (s: unknown) => String(s ?? '').replace(TEXT, '').trim().slice(0, 14) || 'لاعب';
const word = (s: unknown, n: number) => String(s ?? '').slice(0, n);
const cleanLook = (q: any): Look => ({ car: word(q?.car, 16), color: word(q?.color, 12), sticker: word(q?.sticker, 12), digits: word(q?.digits, 4).replace(/\D/g, ''), letters: word(q?.letters, 3), tint: Math.max(0, Math.min(3, Number(q?.tint) | 0)), look: word(q?.look, 12) });
export const total = (s: State) => s.players.reduce((n, p) => n + (p.team === 'drift' ? p.points : 0), 0);
const tick = () => performance.now();

export interface Events { /** تغير شي في الغرفة */ state(): void; /** بدأت جولة */ go(): void; end(): void; note(text: string, good: boolean): void; /** حركة لاعب ثاني */ move(n: number, a: number[]): void; dents(n: number, d: number[][]): void; /** انقطع الاتصال، ثم رجع أو انتهى */ lost(back: boolean): void; closed(why: string): void }
/** اللي يعرّف به اللاعب نفسه. team = الفريق اللي يبيه في الغرفة العامة */ export interface Me { name: string; look: Look; team?: Team }
type Wire = { host: Host } | { guest: Guest };

export class Room {
  s: State; readonly mine: boolean; on: Events; private host: Host | null = null; private guest: Guest | null = null;
  private offset = 0; private pings: { rtt: number; off: number }[] = []; private timer: ReturnType<typeof setInterval>; private beat = 0; private seen = new Map<string, number>(); private last = new Map<number, number[]>(); private fresh = new Set<number>(); private sentAt = 0; private odd = false; private heard = tick(); private dented = new Map<number, number[][]>(); private known = false;

  constructor(wire: Wire, readonly id: string, private me: Me, on: Events, sky = { wx: 'clear', hour: 'day' }, step = 1000, open = false) {
    this.on = on; this.mine = 'host' in wire; this.s = { code: '', phase: 'lobby', players: [], minutes: 5, t0: 0, t1: 0, goal: 0, round: 0, win: null, why: '', ...sky };
    if ('host' in wire) {
      const h = this.host = wire.host; this.s.code = h.code; if (open) { const s = this.s; s.open = true; s.phase = 'play'; s.round = 1; s.t0 = this.now(); s.t1 = s.t0 + 9e9; h.count = () => this.here; } this.enter(id, { t: 'hello', ...me }); h.onJoin = (p, m) => { this.seen.set(p, tick()); this.enter(p, m); }; h.onMsg = (p, m) => { this.seen.set(p, tick()); this.judge(p, m); }; h.onLeave = p => this.leave(p);
    } else { const g = this.guest = wire.guest; g.onMsg = m => { this.heard = tick(); this.hear(m); }; g.onLost = () => this.on.lost(false); g.onBack = () => { this.heard = tick(); this.on.lost(true); }; g.send({ ...Room.hello(me), pid: id }); this.ping(); }
    this.timer = setInterval(() => this.pulse(), step);
  }
  /** اللي نرسله أول ما نتصل ومع كل رجعة */ static hello(me: Me): Msg { return { t: 'hello', ...me }; }
  /** ثواني من آخر رسالة وصلت من صاحب الغرفة */ get silent() { return this.guest ? (tick() - this.heard) / 1000 : 0; }
  get self(): Player | undefined { return this.s.players.find(p => p.id === this.id); }
  /** ساعة صاحب الغرفة، ملي ثانية */ now() { return tick() + this.offset; }
  get left() { return Math.max(0, this.s.t1 - this.now()) / 1000; }
  /** كم واحد موجود الآن */ get here() { return this.s.players.filter(p => !p.away).length; }
  player(n: number) { return this.s.players.find(p => p.n === n); }

  // ---------------------------------------------------------------- اللي يطلبه اللاعب
  private act(m: Msg) { if (this.host) this.judge(this.id, m); else this.guest!.send(m); }
  team(t: Team) { this.act({ t: 'team', team: t }); }
  look(look: Look, name = this.me.name) { this.me = { ...this.me, name, look }; this.act({ t: 'me', name, look }); }
  bank(n: number) { this.act({ t: 'bank', n: Math.round(n) }); }
  caught(by: number) { this.act({ t: 'caught', by }); }
  dents(d: number[][]) { this.act({ t: 'dents', d }); }
  /** حركة سيارتي. تنرسل ١٥ مرة في الثانية، وأقل من الطريق الاحتياطي */
  move(a: number[]) {
    const t = tick(), every = this.guest?.slow ? 160 : 64; if (t - this.sentAt < every) return; this.sentAt = t; if (this.guest) { this.guest.send({ t: 's', a }); return; }
    const me = this.self; if (me) { this.last.set(me.n, a); this.fresh.add(me.n); } this.odd = !this.odd; const all = [...this.last].filter(([n]) => this.fresh.has(n)).map(([n, q]) => [n, ...q]), slow = [...this.last].map(([n, q]) => [n, ...q]); this.fresh.clear();
    for (const p of this.s.players) if (!p.host && !p.away) { if (!this.host!.slow(p.id)) { if (all.length) this.host!.send(p.id, { t: 'S', l: all }); } else if (this.odd) this.host!.send(p.id, { t: 'S', l: slow }); }
  }
  // ---- صاحب الغرفة
  setMinutes(n: number) { if (this.host && MINUTES.includes(n) && this.s.phase !== 'play') { this.s.minutes = n; this.tell(); } }
  /** ليش ما نقدر نبدأ؟ فاضي = نقدر */
  get block() { const L = this.s.players.filter(p => !p.away), n = (t: Team) => L.filter(p => p.team === t).length; return L.length < 2 ? 'ننتظر لاعب ثاني' : !n('drift') ? 'نبي واحد مهجول على الأقل' : !n('cop') ? 'نبي واحد شرطة على الأقل' : ''; }
  start() {
    if (!this.host || this.s.phase === 'play' || this.block) return; const s = this.s, d = s.players.filter(p => p.team === 'drift' && !p.away).length; for (const p of s.players) p.points = p.best = p.caught = p.arrests = 0; this.last.clear(); this.dented.clear();
    s.phase = 'play'; s.round++; s.win = null; s.why = ''; s.goal = PACE * d * s.minutes; s.t0 = this.now() + READY; s.t1 = s.t0 + s.minutes * 60000; this.tell(); this.on.go();
  }
  /** يبدل الفريقين */ swap() { if (!this.host || this.s.phase === 'play') return; for (const p of this.s.players) p.team = p.team === 'cop' ? 'drift' : 'cop'; this.tell(); }
  lobby() { if (this.host && this.s.phase === 'end') { this.s.phase = 'lobby'; this.tell(); } }
  close() { clearInterval(this.timer); if (this.host) { for (const p of this.s.players) if (!p.host) this.host.send(p.id, { t: 'closed' }); const h = this.host; setTimeout(() => h.close(), 300); } else this.guest!.close(); }

  // ---------------------------------------------------------------- الحكم
  private enter(id: string, m: Msg) {
    const s = this.s; let p = s.players.find(q => q.id === id); if (p) { const back = p.away; p.away = false; if (id !== this.id) this.host!.send(id, { t: 'room', s }); if (back) this.tell(); return; }
    if (s.open && s.players.length >= MOST) { const k = s.players.findIndex(q => q.away); if (k >= 0) this.gone(s.players[k]); }
    if (s.players.length >= MOST) { this.host!.send(id, { t: 'full' }); return; } let n = 0; while (s.players.some(q => q.n === n)) n++; const c = (t: Team) => s.players.filter(q => q.team === t && !q.away).length;
    p = { id, n, name: cleanName(m.name), ...cleanLook(m.look), team: s.open ? m.team === 'cop' ? 'cop' : 'drift' : c('cop') < c('drift') ? 'cop' : 'drift', host: id === this.id, away: false, points: 0, best: 0, caught: 0, arrests: 0 }; s.players.push(p); this.tell(); if (!p.host) { this.say(`دخل ${p.name}`, true); for (const [k, d] of this.dented) this.host!.send(id, { t: 'D', n: k, d }); }
  }
  private gone(p: Player) { this.s.players.splice(this.s.players.indexOf(p), 1); this.seen.delete(p.id); this.last.delete(p.n); this.dented.delete(p.n); }
  private leave(id: string) { const s = this.s, p = s.players.find(q => q.id === id); if (!p || p.host) return; if (s.phase === 'play') { p.away = true; this.last.delete(p.n); } else s.players.splice(s.players.indexOf(p), 1); this.say(`طلع ${p.name}`, false); this.tell(); this.check(); }
  private judge(id: string, m: Msg) {
    const s = this.s, p = s.players.find(q => q.id === id); if (!p) return; if (p.away) { p.away = false; this.tell(); }
    switch (m.t) {
      case 's': if (Array.isArray(m.a) && m.a.length < 24 && m.a.every(Number.isFinite)) { this.last.set(p.n, m.a); this.fresh.add(p.n); this.on.move(p.n, m.a); } break;
      case 'ping': this.host!.send(id, { t: 'pong', a: m.a, b: tick() }); break;
      case 'team': if ((s.open || s.phase !== 'play') && (m.team === 'drift' || m.team === 'cop') && p.team !== m.team) { p.team = m.team; if (s.open) { p.points = 0; this.say(`${p.name} صار ${TEAMS[p.team]}`, true); } this.tell(); } break;
      case 'me': p.name = cleanName(m.name); Object.assign(p, cleanLook(m.look)); this.tell(); break;
      case 'bank': if (s.phase === 'play' && p.team === 'drift' && m.n > 0 && m.n < 1e6) { p.points += Math.round(m.n); p.best = Math.max(p.best, Math.round(m.n)); this.tell(); this.check(); } break;
      case 'caught': if (s.phase === 'play' && p.team === 'drift') { const c = this.player(m.by); p.points = 0; p.caught++; if (c?.team === 'cop') c.arrests++; this.say(c ? `${c.name} مسك ${p.name}` : `انمسك ${p.name}`, false); this.tell(); } break;
      case 'dents': if (Array.isArray(m.d) && m.d.length <= 12) { this.dented.set(p.n, m.d); for (const q of s.players) if (!q.host && q !== p) this.host!.send(q.id, { t: 'D', n: p.n, d: m.d }); if (!p.host) this.on.dents(p.n, m.d); } break;
      case 'bye': this.leave(id); break;
    }
  }
  private check() {
    const s = this.s; if (!this.host || s.phase !== 'play' || s.open) return; const L = s.players.filter(p => !p.away), n = (t: Team) => L.some(p => p.team === t); let w: Team | null = null, why = '';
    if (total(s) >= s.goal) { w = 'drift'; why = 'وصلوا الهدف'; } else if (!n('cop')) { w = 'drift'; why = 'ما بقى شرطة'; } else if (!n('drift')) { w = 'cop'; why = 'ما بقى مهجول'; } else if (this.now() >= s.t1) { w = 'cop'; why = 'خلص الوقت قبل الهدف'; } if (!w) return;
    s.phase = 'end'; s.win = w; s.why = why; s.players = s.players.filter(p => !p.away); this.tell(); this.on.end();
  }
  private tell() { for (const p of this.s.players) if (!p.host && !p.away) this.host!.send(p.id, { t: 'room', s: this.s }); this.on.state(); }
  private say(text: string, good: boolean) { for (const p of this.s.players) if (!p.host && !p.away) this.host!.send(p.id, { t: 'note', text, good }); this.on.note(text, good); }

  // ---------------------------------------------------------------- كل ثانية
  private ping() { this.guest!.send({ t: 'ping', a: tick() }); }
  private pulse() {
    this.beat++; if (this.guest) { if (this.beat < 6 || this.beat % 3 === 0) this.ping(); if (tick() - this.heard > (this.s.open ? 11000 : 25000)) { clearInterval(this.timer); this.guest.close(); this.on.closed('انقطع الاتصال بالغرفة'); } return; }
    const t = tick(); for (const p of this.s.players) if (!p.host && !p.away && t - (this.seen.get(p.id) ?? t) > AWAY) this.leave(p.id); if (this.s.open) for (const p of this.s.players.filter(q => q.away && t - (this.seen.get(q.id) ?? 0) > 45000)) this.gone(p); this.check(); if (this.beat % 3 === 0) this.tell();
  }
  private hear(m: Msg) {
    switch (m.t) {
      case 'room': { const was = this.s, s = m.s as State; this.s = s; if (s.phase === 'play' && (was.phase !== 'play' || was.round !== s.round || !this.known)) { this.known = true; this.on.state(); this.on.go(); } else { this.known = true; this.on.state(); if (s.phase === 'end' && was.phase === 'play') this.on.end(); } break; }
      case 'S': for (const q of m.l as number[][]) if (q[0] !== this.self?.n) this.on.move(q[0], q.slice(1)); break;
      case 'D': this.on.dents(m.n, m.d); break;
      case 'pong': { const t = tick(), rtt = t - m.a; this.pings.push({ rtt, off: m.b + rtt / 2 - t }); if (this.pings.length > 9) this.pings.shift(); this.offset = this.pings.reduce((a, b) => b.rtt < a.rtt ? b : a).off; break; }
      case 'note': this.on.note(String(m.text), !!m.good); break;
      case 'full': clearInterval(this.timer); this.guest!.close(); this.on.closed('الغرفة مليانة'); break;
      case 'closed': clearInterval(this.timer); this.guest!.close(); this.on.closed('صاحب الغرفة قفلها'); break;
    }
  }
}
