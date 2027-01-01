/** يربط الغرفة باللعبة: يدخل الجولة، يرسل حركتك ويستقبل الباقين، ويحسب نقاط التفحيط والمسك */
import type { Game } from '../game/game';
import { driver } from '../driver_look';
import { paint, setDuty, STICKERS } from '../paint';
import { over, sky, type Hour, type Wx } from '../weather';
import { VEHICLE } from '../vehicle';
import { Duel } from './duel';
import { host, joinRoom, NetError, openRoom, peekPublic, PUBLIC } from './net';
import { HEAD, MOST, Room, type Look, type Player, type Team } from './room';

const NAME = 'aboden.ezbin.name', PID = 'aboden.ezbin.pid';
const keep = (k: string, v: string, S: Storage = localStorage) => { try { S.setItem(k, v); } catch { /* نافذة خاصة */ } }, read = (k: string, S?: Storage) => { try { return (S ?? localStorage).getItem(k) ?? ''; } catch { return ''; } };
/** رقم ثابت لهذه الصفحة: لو انقطع ورجع يعرفه صاحب الغرفة */
const pid = () => { let v = ''; try { v = read(PID, sessionStorage); } catch { /* */ } if (!v) { v = Math.random().toString(36).slice(2, 10); try { keep(PID, v, sessionStorage); } catch { /* */ } } return v; };
const WX: Wx[] = ['clear', 'cloudy', 'rain', 'haze', 'storm'], HOURS: Hour[] = ['day', 'golden', 'dusk', 'night'];

/** اللي تعرضه الواجهة */
export interface OnlineView { room(): void; play(): void; end(): void; note(text: string, good: boolean): void; lost(back: boolean): void; closed(why: string): void }
export class Online {
  room: Room | null = null; duel: Duel | null = null; view: OnlineView | null = null; name = read(NAME); private dents = -1; private dentAt = 0; private state: object | null = null; private busy = false; /** بديل للاختبار */ mute = false;
  constructor(private game: () => Game) { if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => this.away()); addEventListener('pagehide', () => { if (this.room?.mine) this.room.close(); }); } }
  setName(s: string) { this.name = s; keep(NAME, s); }
  /** سيارتك بألوانها، حتى لو كنت بلبس الشرطة */
  private get look(): Look { return { car: VEHICLE.id, color: paint.color, sticker: STICKERS.some(s => s.id === paint.sticker) ? paint.sticker : 'none', digits: paint.digits, letters: paint.letters, tint: paint.tint, look: driver.look }; }
  private get me() { return { name: this.name || 'لاعب', look: this.look, team: this.want }; }

  async create(): Promise<string> { return this.open(async () => { const host = await openRoom(); return new Room({ host }, pid(), this.me, this.events, { wx: sky.wx === 'auto' ? 'clear' : sky.wx, hour: sky.hour === 'auto' ? 'day' : sky.hour }); }); }
  async join(code: string): Promise<string> { return this.open(async () => { const guest = await joinRoom(code, pid(), () => Room.hello(this.me)); return new Room({ guest }, pid(), this.me, this.events); }); }
  /** يرجع سبب الفشل، أو فاضي */
  private async open(f: () => Promise<Room>): Promise<string> { if (this.busy || this.room) return ''; this.busy = true; try { this.room = await f(); return ''; } catch (e) { console.warn('online:', e); return e instanceof NetError && e.why === 'code' ? 'ما لقينا غرفة بهالرمز' : 'ما قدرنا نتصل. تأكد من النت وجرّب ثانية'; } finally { this.busy = false; } }
  // ---------------------------------------------------------------- الغرفة العامة
  /** فريقي في الغرفة العامة */ want: Team = 'drift'; /** ننتقل من غرفة راح صاحبها، واللعب شغال */ moving = false; private finding = false; private refused = false; private turn = 0;
  /** أنا في غرفة عامة، أو أنتقل لها */ get open_() { return this.moving || !!this.room?.s.open; }
  /** يدخل أكثر غرفة عامة فيها ناس، وإذا ما فيه أحد يفتحها هو. يرجع سبب الفشل أو فاضي */
  async public(team: Team, still = () => true): Promise<string> {
    if (this.busy || this.room || this.moving) return ''; this.busy = true; this.want = team; const turn = ++this.turn; try { const r = await this.find(); if (turn !== this.turn || !still()) { r.close(); return ''; } this.room = r; this.go(); return ''; } catch (e) { console.warn('public:', e); return turn === this.turn ? 'ما قدرنا نتصل. تأكد من النت وجرّب ثانية' : ''; } finally { this.busy = false; }
  }
  private async find(): Promise<Room> {
    const nap = (t: number) => new Promise(r => setTimeout(r, t)), sit = async (code: string, quick = false) => {
      const guest = await joinRoom(code, pid(), () => Room.hello(this.me), quick), r = new Room({ guest }, pid(), this.me, this.events); this.refused = false; for (let t = 0; t < 7000 && !this.refused; t += 50) { if (r.self) return r; await nap(50); } r.close(); throw new NetError('net');
    }, own = async (code: string) => new Room({ host: await host(code) }, pid(), this.me, this.events, { wx: sky.wx === 'auto' ? 'clear' : sky.wx, hour: sky.hour === 'auto' ? 'day' : sky.hour }, 1000, true);
    this.finding = true; try {
      for (let k = 0; k < 4; k++) {
        let down = false; const L = await peekPublic().catch(() => { down = true; return PUBLIC.map(code => ({ code, n: -1 })); });
        for (const q of L.filter(q => q.n > 0 && q.n < MOST).sort((a, b) => b.n - a.n).slice(0, 2)) try { return await sit(q.code); } catch { /* امتلت أو قفلت قبل ما ندخل */ }
        // خادم التعارف ما رد: الطريق الاحتياطي على أول غرفة
        if (down) { try { return await sit(L[0].code); } catch { return await own(L[0].code); } }
        // ما ردت: غالبًا فاضية. نفتحها، ولو طلع رمزها محجوز فيها ناس ما وصلناهم مباشرة، ندخل عليهم من الطريق الاحتياطي
        for (const q of L.filter(q => q.n <= 0)) try { return await own(q.code); } catch (e) { if ((e as { type?: string }).type !== 'unavailable-id') break; try { return await sit(q.code, true); } catch { /* صاحبها راح ورمزه باقي عند الخادم: اللي بعدها */ } } await nap(300 + Math.random() * 700);
      } throw new NetError('net');
    } finally { this.finding = false; }
  }
  /** صاحب الغرفة طلع: الباقين يتفقون على غرفة جديدة بدون ما يوقف اللعب. أول واحد يفتحها والباقي يلحقونه */
  private async move() {
    const old = this.room, d = this.duel; if (!d || this.moving) return; this.moving = true; this.room = null; const turn = ++this.turn, rest = (old?.s.players ?? []).filter(p => !p.host && !p.away).sort((a, b) => a.n - b.n), i = Math.max(0, rest.findIndex(p => p.id === old!.id)); d.empty(); this.view?.note('ننتقل لغرفة ثانية…', true);
    await new Promise(r => setTimeout(r, 900 + i * 1400)); for (let k = 0; k < 4 && turn === this.turn; k++) { if (document.hidden) { await new Promise(r => setTimeout(r, 800)); k--; continue; } try { const r = await this.find(); if (turn !== this.turn || !this.duel) { r.close(); return; } this.room = r; this.moving = false; this.state = null; this.view?.note(r.here > 1 ? 'رجعت مع الشباب' : 'أنت أول واحد هنا', true); return; } catch { await new Promise(r => setTimeout(r, 1500)); } }
    if (turn === this.turn) { this.moving = false; this.stop(); this.view?.closed('انقطع الاتصال بالغرفة العامة'); }
  }
  /** يبدل فريقه وهو يلعب */ switch(t: Team) { this.want = t; this.room?.team(t); }
  private side: Team = 'drift';
  private sides() { const me = this.room?.self, d = this.duel; if (!me || !d || !this.room!.s.open || me.team === this.side) return; this.side = this.want = me.team; const g = this.game(); setDuty(me.team === 'cop'); d.tune(g.body); g.drift.clear(); d.back(6); }
  /** الصفحة اختفت: صاحب الغرفة العامة يسلمها لغيره، لأن جواله يوقف */
  private away = () => { if (document.hidden && this.room?.s.open && this.room.mine && this.duel) { const r = this.room; void this.move(); r.close(); } };
  /** بدّل سيارته أو لونه وهو في الغرفة */
  refresh() { const p = this.room?.self, me = this.me; if (p && (p.car !== me.look.car || p.color !== me.look.color || p.sticker !== me.look.sticker || p.digits !== me.look.digits || p.letters !== me.look.letters || p.tint !== me.look.tint || p.look !== me.look.look)) this.room!.look(me.look, me.name); }
  leave() { const r = this.room; this.turn++; this.moving = false; this.room = null; this.stop(); r?.close(); }
  /** يطلع من الجولة ويبقى في الغرفة */
  stop() { over.wx = over.hour = null; setDuty(false); if (!this.duel) return; this.duel = null; const g = this.game(); g.arrested = null; g.drift.onBank = null; g.duel(null); }

  private go() {
    const r = this.room!, g = this.game(), me = r.self; if (!me) return; const L = r.s.players.filter(p => p.team === me.team && !p.away); setDuty(me.team === 'cop'); over.wx = WX.includes(r.s.wx as Wx) ? r.s.wx as Wx : 'clear'; over.hour = HOURS.includes(r.s.hour as Hour) ? r.s.hour as Hour : 'day';
    const d = this.duel = new Duel(() => this.room?.self, () => this.room?.now() ?? performance.now(), r.s.open ? -1e12 : r.s.t0); d.head = r.s.open ? 0 : HEAD; this.side = me.team; this.dents = -1; this.state = null; g.arrested = by => this.room?.caught(by); g.drift.onBank = n => { if (this.playing) this.room!.bank(n); }; if (r.s.open) { g.duel(d, me.n, MOST); d.back(6); } else g.duel(d, Math.max(0, L.indexOf(me)), L.length); this.view?.play();
  }
  get playing() { return !!this.duel && this.room?.s.phase === 'play'; }
  private events = {
    state: () => { const r = this.room; this.sides(); if (this.duel && r) { for (const c of this.duel.cars) { const p = r.player(c.n); if (p) this.duel.dress(c, p); else { c.on = false; c.y = -1e6; } } } this.view?.room(); },
    go: () => { if (this.finding || this.room?.s.open) return; /* أول رسالة توصل قبل ما ترجع الغرفة نفسها */ if (this.room) this.go(); else setTimeout(() => { if (this.room?.s.phase === 'play') this.go(); }, 30); },
    end: () => this.view?.end(), note: (t: string, good: boolean) => this.view?.note(t, good),
    move: (n: number, a: number[]) => { const p = this.room?.player(n); if (this.duel && p && p.id !== this.room!.id) this.duel.move(n, p, a, this.game().body.pos[1]); }, dents: (n: number, d: number[][]) => this.duel?.dent(n, d),
    lost: (back: boolean) => this.view?.lost(back), closed: (why: string) => { if (this.finding) { this.refused = true; return; } if (this.room?.s.open && this.duel) { void this.move(); return; } this.room = null; this.stop(); this.view?.closed(why); },
  };
  /** كل صورة، بعد تحديث اللعبة */
  frame() {
    const d = this.duel, r = this.room; if (!d || !r || this.mute) return; const g = this.game(), D = g.damage.state as unknown as { version: number; dents: never[]; wear: number }; r.move(d.pack(g.car, D.wear, g.sliding, g.hazard)); const t = performance.now();
    if ((D !== this.state || D.version !== this.dents) && t - this.dentAt > 900) { const first = this.state === null && !D.dents.length; this.state = D; this.dents = D.version; this.dentAt = t; if (!first) r.dents(Duel.dents(D.dents)); }
  }
  /** نقاط على الخريطة: الخصم والربع */
  get dots(): { x: number; y: number; siren: boolean; tint: string }[] { const me = this.duel?.team; return (this.duel?.cars ?? []).filter(c => c.on).map(c => ({ x: c.x, y: c.y, siren: c.who.team === 'cop' && me === 'drift', tint: c.who.team === 'cop' ? '#61b8ff' : '#ffcf43' })); }
}
export type { Player };
