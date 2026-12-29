/** الخريطة: دائرة صغيرة تلف مع السيارة، وخريطة كاملة تنقلك لأي مكان بدون تحميل. */
import { RING } from '../world/city';
import { PERIOD, type World } from '../world/world';
import { PLACES, type Place } from '../game/challenges';
export interface Dot { x: number; y: number; yaw: number }
export class MiniMap {
  readonly el = document.createElement('canvas'); private c = this.el.getContext('2d')!; private high!: Path2D; private roads!: Path2D; private yard!: Path2D; private W!: World; private last = 0; private size = 0;
  constructor(private world: () => World) { this.el.className = 'mini'; }
  /** العالم يجهز بعد الواجهة */
  private trace() {
    if (this.W) return; const W = this.W = this.world(), R = W.road, H = this.high = new Path2D(), n = R.length / 4; for (let t = -1; t < 2; t++) for (let i = 0; i < n; i += 3) { const x = R[i * 4] - 13.6, y = -(i * 4 + t * PERIOD); if (t === -1 && !i) H.moveTo(x, y); else H.lineTo(x, y); }
    this.roads = new Path2D(); this.yard = new Path2D(); for (const w of W.ways) { const P = w.lanes === 4 ? this.yard : this.roads; for (const t of [-1, 0, 1]) for (let i = 0; i < w.n; i += w.lanes === 4 ? 1 : 8) { const x = w.x[i], y = -(w.y[i] + t * PERIOD); if (i) P.lineTo(x, y); else P.moveTo(x, y); } }
  }
  /** m = متر من الوسط للحافة */
  draw(d: Dot, goal: { x: number; y: number } | null, now: number, cops: { x: number; y: number; siren: boolean }[] = [], m = 230) {
    if (now - this.last < 66) return; this.trace(); this.last = now; const c = this.c, k = Math.min(devicePixelRatio || 1, 2), s = Math.round(this.el.clientWidth * k); if (!s) return; if (s !== this.size) this.size = this.el.width = this.el.height = s; const z = s / 2 / m; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s, s); c.save(); c.beginPath(); c.arc(s / 2, s / 2, s / 2, 0, 7); c.clip(); c.fillStyle = '#0d1413a6'; c.fillRect(0, 0, s, s);
    c.translate(s / 2, s * .62); c.rotate(-d.yaw); c.scale(z, z); c.translate(-d.x, d.y); this.lines(c, 1 / z * k); for (const g of this.W.gates ?? []) this.pin(c, g.x, near(g.y, d.y), 3.2 * k / z, '#f3efe4'); if (goal) this.pin(c, goal.x, near(goal.y, d.y), 5 * k / z, '#f0605a'); for (const q of cops) this.pin(c, q.x, q.y, (q.siren ? 4.6 : 3.4) * k / z, !q.siren ? '#8fb4ff' : now % 500 < 250 ? '#ff4a3d' : '#4a86ff'); c.restore();
    c.save(); c.translate(s / 2, s * .62); this.arrow(c, 5.2 * k); c.restore();
  }
  private lines(c: CanvasRenderingContext2D, px: number) { c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#8b8f8a'; c.lineWidth = Math.max(72, px * 3); c.stroke(this.yard); c.strokeStyle = '#c9c4b6'; c.lineWidth = Math.max(12, px * 2.2); c.stroke(this.roads); c.strokeStyle = '#f3efe4'; c.lineWidth = Math.max(40, px * 3.6); c.stroke(this.high); }
  private pin(c: CanvasRenderingContext2D, x: number, y: number, r: number, f: string) { c.fillStyle = f; c.beginPath(); c.arc(x, -y, r, 0, 7); c.fill(); }
  private arrow(c: CanvasRenderingContext2D, r: number) { c.fillStyle = '#f4c02c'; c.strokeStyle = '#0d1413'; c.lineWidth = r * .28; c.beginPath(); c.moveTo(0, -r * 1.25); c.lineTo(r * .9, r); c.lineTo(0, r * .5); c.lineTo(-r * .9, r); c.closePath(); c.stroke(); c.fill(); }
  /** الخريطة الكاملة نايمة على جنبها: الشمال يمين الشاشة */
  full(d: Dot, go: (p: Place) => void): HTMLElement {
    this.trace(); const box = document.createElement('div'), e = document.createElement('canvas'), k = Math.min(devicePixelRatio || 1, 2), w = 1000, h = 400; box.className = 'bigmap'; e.width = w * k; e.height = h * k; const c = e.getContext('2d')!, y0 = -420, y1 = 12800, z = w / (y1 - y0), put = (x: number, y: number): [number, number] => [(y - y0) * z, h * .24 + (x - 60) * z]; c.scale(k, k); c.save(); c.translate(-y0 * z, h * .24 - 60 * z); c.rotate(Math.PI / 2); c.scale(z, z); c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.rect(-3000, -y1, 6000, y1 - y0); c.clip(); this.lines(c, 1.2 / z); c.restore(); box.append(e);
    const me = put(d.x, ((d.y % PERIOD) + PERIOD) % PERIOD); if (me[0] < w) { c.save(); c.translate(...me); c.rotate(d.yaw + Math.PI / 2); this.arrow(c, 11); c.restore(); }
    const at: Record<Place, [number, number]> = { yard: spot(this.W.on('yard', 24)), highway: spot(this.W.highway.point(749, 0)), olaya: spot(this.W.on('العليا', 1250)), kingdom: [190, 3324], midan: [0, RING], kafd: [-420, 10150], khuzam: [2620, 9411], thumamah: [3560, 9480] };
    for (const p of Object.keys(PLACES) as Place[]) { const [x, y] = put(...at[p]), b = document.createElement('button'); b.type = 'button'; b.textContent = PLACES[p]; b.className = p === 'highway' || p === 'kafd' || p === 'khuzam' || p === 'thumamah' || p === 'yard' ? 'up' : ''; b.style.left = `${x / w * 100}%`; b.style.top = `${y / h * 100}%`; b.addEventListener('click', () => go(p)); box.append(b); } const by = document.createElement('small'); by.textContent = '© OpenStreetMap contributors'; by.style.cssText = 'position:absolute;right:10px;bottom:6px;font-size:10px;opacity:.55'; box.append(by); return box;
  }
}
const near = (y: number, to: number) => y + Math.round((to - y) / PERIOD) * PERIOD, spot = (p: { x: number; y: number }): [number, number] => [p.x, p.y];
