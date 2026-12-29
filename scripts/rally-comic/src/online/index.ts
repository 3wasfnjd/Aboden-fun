/** يربط الغرفة باللعبة: يدخل الجولة، يرسل حركتك ويستقبل الباقين، ويحسب نقاط التفحيط والمسك */
import type { Game } from '../game/game';
import { driver } from '../driver_look';
import { paint, setDuty, STICKERS } from '../paint';
import { over, sky, type Hour, type Wx } from '../weather';
import { VEHICLE } from '../vehicle';
import { Duel } from './duel';
import { joinRoom, NetError, openRoom } from './net';
import { HEAD, Room, type Look, type Player } from './room';

const NAME = 'aboden.ezbin.name', PID = 'aboden.ezbin.pid';
const keep = (k: string, v: string, S: Storage = localStorage) => { try { S.setItem(k, v); } catch { /* نافذة خاصة */ } }, read = (k: string, S?: Storage) => { try { return (S ?? localStorage).getItem(k) ?? ''; } catch { return ''; } };
/** رقم ثابت لهذه الصفحة: لو انقطع ورجع يعرفه صاحب الغرفة */
const pid = () => { let v = ''; try { v = read(PID, sessionStorage); } catch { /* */ } if (!v) { v = Math.random().toString(36).slice(2, 10); try { keep(PID, v, sessionStorage); } catch { /* */ } } return v; };
const WX: Wx[] = ['clear', 'cloudy', 'rain', 'haze', 'storm'], HOURS: Hour[] = ['day', 'golden', 'dusk', 'night'];

/** اللي تعرضه الواجهة */
export interface OnlineView { room(): void; play(): void; end(): void; note(text: string, good: boolean): void; lost(back: boolean): void; closed(why: string): void }
export class Online {
  room: Room | null = null; duel: Duel | null = null; view: OnlineView | null = null; name = read(NAME); private dents = -1; private dentAt = 0; private state: object | null = null; private busy = false; /** بديل للاختبار */ mute = false;
  constructor(private game: () => Game) {}
  setName(s: string) { this.name = s; keep(NAME, s); }
  /** سيارتك بألوانها، حتى لو كنت بلبس الشرطة */
  private get look(): Look { return { car: VEHICLE.id, color: paint.color, sticker: STICKERS.some(s => s.id === paint.sticker) ? paint.sticker : 'none', digits: paint.digits, letters: paint.letters, tint: paint.tint, look: driver.look }; }
  private get me() { return { name: this.name || 'لاعب', look: this.look }; }

  async create(): Promise<string> { return this.open(async () => { const host = await openRoom(); return new Room({ host }, pid(), this.me, this.events, { wx: sky.wx === 'auto' ? 'clear' : sky.wx, hour: sky.hour === 'auto' ? 'day' : sky.hour }); }); }
  async join(code: string): Promise<string> { return this.open(async () => { const guest = await joinRoom(code, pid(), () => Room.hello(this.me)); return new Room({ guest }, pid(), this.me, this.events); }); }
  /** يرجع سبب الفشل، أو فاضي */
  private async open(f: () => Promise<Room>): Promise<string> { if (this.busy || this.room) return ''; this.busy = true; try { this.room = await f(); return ''; } catch (e) { console.warn('online:', e); return e instanceof NetError && e.why === 'code' ? 'ما لقينا غرفة بهالرمز' : 'ما قدرنا نتصل. تأكد من النت وجرّب ثانية'; } finally { this.busy = false; } }
  /** بدّل سيارته أو لونه وهو في الغرفة */
  refresh() { const p = this.room?.self, me = this.me; if (p && (p.car !== me.look.car || p.color !== me.look.color || p.sticker !== me.look.sticker || p.digits !== me.look.digits || p.letters !== me.look.letters || p.tint !== me.look.tint || p.look !== me.look.look)) this.room!.look(me.look, me.name); }
  leave() { const r = this.room; this.room = null; this.stop(); r?.close(); }
  /** يطلع من الجولة ويبقى في الغرفة */
  stop() { over.wx = over.hour = null; setDuty(false); if (!this.duel) return; this.duel = null; const g = this.game(); g.arrested = null; g.drift.onBank = null; g.duel(null); }

  private go() {
    const r = this.room!, g = this.game(), me = r.self; if (!me) return; const L = r.s.players.filter(p => p.team === me.team && !p.away); setDuty(me.team === 'cop'); over.wx = WX.includes(r.s.wx as Wx) ? r.s.wx as Wx : 'clear'; over.hour = HOURS.includes(r.s.hour as Hour) ? r.s.hour as Hour : 'day';
    const d = this.duel = new Duel(() => this.room?.self, () => this.room?.now() ?? 0, r.s.t0); d.head = HEAD; this.dents = -1; this.state = null; g.arrested = by => this.room?.caught(by); g.drift.onBank = n => { if (this.playing) this.room!.bank(n); }; g.duel(d, Math.max(0, L.indexOf(me)), L.length); this.view?.play();
  }
  get playing() { return !!this.duel && this.room?.s.phase === 'play'; }
  private events = {
    state: () => { const r = this.room; if (this.duel && r) { for (const c of this.duel.cars) { const p = r.player(c.n); if (p) this.duel.dress(c, p); else { c.on = false; c.y = -1e6; } } } this.view?.room(); },
    go: () => { /* أول رسالة توصل قبل ما ترجع الغرفة نفسها */ if (this.room) this.go(); else setTimeout(() => { if (this.room?.s.phase === 'play') this.go(); }, 30); },
    end: () => this.view?.end(), note: (t: string, good: boolean) => this.view?.note(t, good),
    move: (n: number, a: number[]) => { const p = this.room?.player(n); if (this.duel && p && p.id !== this.room!.id) this.duel.move(n, p, a, this.game().body.pos[1]); }, dents: (n: number, d: number[][]) => this.duel?.dent(n, d),
    lost: (back: boolean) => this.view?.lost(back), closed: (why: string) => { this.room = null; this.stop(); this.view?.closed(why); },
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
