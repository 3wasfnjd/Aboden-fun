/** نقاط التفحيط: زاوية × سرعة طول ما الكفرات تزحف على الأسفلت. كل تحويلة من جهة لجهة أو لفة كاملة ترفع المضاعف، والصدمة تضيّع الجولة. */
import type { CarEvent, CarState } from '../types.ts';
const KEY = 'aboden.rally.drift';
export class Drift {
  /** الجولة الشغالة، ومضاعفها، وأفضل جولة */ points = 0; mult = 1; best = 0; /** آخر جولة انحسبت، تظهر لحظة */ last = 0; /** ثواني من نهايتها */ shown = 9; record = false;
  private rest = 0; private side = 0; private hold = 0; private yaw = 0; private spun = 0; private lost = false;
  /** مضاعف زيادة (أونلاين: قدام الشرطة)، وتنادى مع كل جولة تنحسب */ extra = 1; onBank: ((n: number) => void) | null = null;
  constructor(private keep: () => boolean) { try { this.best = Number(localStorage.getItem(KEY)) || 0; } catch { /* نافذة خاصة */ } }
  clear() { this.points = 0; this.mult = 1; this.rest = this.side = this.hold = this.spun = 0; this.shown = 9; this.yaw = NaN; }
  step(dt: number, c: CarState, events: readonly CarEvent[]) {
    this.shown += dt; const v = Math.hypot(c.vx, c.vy), L = c.wheels[2], R = c.wheels[3], hard = L.contact && R.contact && L.soft < .5 && R.soft < .5, a = v > 1.2 ? Math.atan2(c.vx * Math.cos(c.yaw) - c.vy * Math.sin(c.yaw), c.vx * Math.sin(c.yaw) + c.vy * Math.cos(c.yaw)) : 0, A = Math.abs(a), on = hard && v > 2.2 && A > .22 && A < 2.4, turn = Number.isFinite(this.yaw) ? Math.atan2(Math.sin(c.yaw - this.yaw), Math.cos(c.yaw - this.yaw)) : 0; this.yaw = c.yaw;
    if (this.points > 0 && events.some(e => e.type === 'hit' && e.strength > .14)) { this.points = 0; this.mult = 1; this.lost = true; this.spun = 0; return; }
    if (on) {
      this.rest = 1.1; this.points += Math.min(A, 1.2) * (5 + v) * 9 * dt * this.mult * this.extra; this.spun += turn; if (Math.abs(this.spun) > Math.PI * 2) { this.spun = 0; this.up(); }
      const s = Math.sign(a); if (s === this.side) this.hold += dt; else if (this.hold > .45 && this.side) { this.up(); this.side = s; this.hold = 0; } else { this.side = s; this.hold = 0; }
    } else if (this.points > 0 && (this.rest -= dt) < 0) this.bank(); else if (!this.points) { this.side = this.hold = this.spun = 0; }
  }
  private up() { this.mult = Math.min(8, this.mult + 1); }
  private bank() { const n = Math.round(this.points); this.points = 0; this.mult = 1; this.side = this.hold = this.spun = 0; if (n < 60) return; this.last = n; this.shown = 0; this.onBank?.(n); this.record = n > this.best; if (this.record) { this.best = n; if (this.keep()) try { localStorage.setItem(KEY, String(n)); } catch { /* نافذة خاصة */ } } }
}
