/** الخريطة: دائرة صغيرة تلف مع السيارة، وخريطة كاملة تنقلك لأي مكان بدون تحميل. */
import { AVE_W, TILE, WIDE } from '../world/city';
import { PERIOD, type World } from '../world/world';
import { PLACES, type Place } from '../game/challenges';
export interface Dot { x: number; y: number; yaw: number }
export class MiniMap {
  readonly el = document.createElement('canvas'); private c = this.el.getContext('2d')!; private high!: Path2D; private roads!: Path2D; private yard!: Path2D; private W!: World; private last = 0; private size = 0;
  constructor(private world: () => World) { this.el.className = 'mini'; }
  /** العالم يجهز بعد الواجهة */
  private trace() {
    if (this.W) return; const W = this.W = this.world(); this.high = new Path2D(); this.roads = new Path2D(); this.yard = new Path2D(); for (const w of W.ways) { if (/٢$/.test(w.name) && w.name !== 'تقاطع ٢') continue; const P = w.lanes === 4 ? this.yard : w.w === AVE_W ? this.high : this.roads; for (let a = -1; a < 3; a++) for (let b = -1; b < 2; b++) { P.moveTo(w.x[0] + a * WIDE, -(w.y[0] + b * TILE)); P.lineTo(w.x[w.n - 1] + a * WIDE, -(w.y[w.n - 1] + b * TILE)); } }
  }
  /** m = متر من الوسط للحافة */
  draw(d: Dot, goal: { x: number; y: number } | null, now: number, cops: { x: number; y: number; siren: boolean }[] = [], m = 230) {
    if (now - this.last < 66) return; this.trace(); this.last = now; const c = this.c, k = Math.min(devicePixelRatio || 1, 2), s = Math.round(this.el.clientWidth * k); if (!s) return; if (s !== this.size) this.size = this.el.width = this.el.height = s; const z = s / 2 / m; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s, s); c.save(); c.beginPath(); c.arc(s / 2, s / 2, s / 2, 0, 7); c.clip(); c.fillStyle = '#0d1413a6'; c.fillRect(0, 0, s, s);
    c.translate(s / 2, s * .62); c.rotate(-d.yaw); c.scale(z, z); const ox = Math.floor(d.x / WIDE) * WIDE, oy = Math.floor(d.y / TILE) * TILE; c.translate(-d.x, d.y); c.save(); c.translate(ox, -oy); this.lines(c, 1 / z * k); c.restore(); for (const g of this.W.gates ?? []) this.pin(c, g.x, near(g.y, d.y), 3.2 * k / z, '#f3efe4'); if (goal) this.pin(c, goal.x, near(goal.y, d.y), 5 * k / z, '#f0605a'); for (const q of cops) this.pin(c, q.x, q.y, (q.siren ? 4.6 : 3.4) * k / z, !q.siren ? '#8fb4ff' : now % 500 < 250 ? '#ff4a3d' : '#4a86ff'); c.restore();
    c.save(); c.translate(s / 2, s * .62); this.arrow(c, 5.2 * k); c.restore();
  }
  private lines(c: CanvasRenderingContext2D, px: number) { c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#8b8f8a'; c.lineWidth = Math.max(72, px * 3); c.stroke(this.yard); c.strokeStyle = '#c9c4b6'; c.lineWidth = Math.max(12, px * 2.2); c.stroke(this.roads); c.strokeStyle = '#f3efe4'; c.lineWidth = Math.max(26, px * 3.4); c.stroke(this.high); }
  private pin(c: CanvasRenderingContext2D, x: number, y: number, r: number, f: string) { c.fillStyle = f; c.beginPath(); c.arc(x, -y, r, 0, 7); c.fill(); }
  private arrow(c: CanvasRenderingContext2D, r: number) { c.fillStyle = '#f4c02c'; c.strokeStyle = '#0d1413'; c.lineWidth = r * .28; c.beginPath(); c.moveTo(0, -r * 1.25); c.lineTo(r * .9, r); c.lineTo(0, r * .5); c.lineTo(-r * .9, r); c.closePath(); c.stroke(); c.fill(); }
  /** المقطع كامل نايم على جنبه: الشمال يمين الشاشة. تختار وين تبدأ */
  full(d: Dot, go: (p: Place) => void): HTMLElement {
    this.trace(); const box = document.createElement('div'), e = document.createElement('canvas'), k = Math.min(devicePixelRatio || 1, 2), w = 1000, h = 400; box.className = 'bigmap'; e.width = w * k; e.height = h * k; const c = e.getContext('2d')!, z = w / TILE, y0 = 0, x0 = WIDE / 2, put = (x: number, y: number): [number, number] => [(y - y0) * z, h / 2 + (x - x0) * z]; c.scale(k, k); c.save(); c.translate(0, h / 2 - x0 * z); c.rotate(Math.PI / 2); c.scale(z, z); this.lines(c, 1.2 / z); c.restore(); box.append(e);
    const me = put(d.x - Math.floor(d.x / WIDE) * WIDE, d.y - Math.floor(d.y / TILE) * TILE); c.save(); c.translate(...me); c.rotate(d.yaw + Math.PI / 2); this.arrow(c, 11); c.restore();
    const at: Record<Place, [number, number]> = { yard: spot(this.W.on('yard', 24)), highway: [WIDE / 2, 130], park: [342, 884] }; for (const p of Object.keys(PLACES) as Place[]) { const [x, y] = put(...at[p]), b = document.createElement('button'); b.type = 'button'; b.textContent = PLACES[p]; b.className = p === 'yard' ? 'up' : ''; b.style.left = `${x / w * 100}%`; b.style.top = `${y / h * 100}%`; b.addEventListener('click', () => go(p)); box.append(b); } return box;
  }
}
const near = (y: number, to: number) => y + Math.round((to - y) / PERIOD) * PERIOD, spot = (p: { x: number; y: number }): [number, number] => [p.x, p.y];
