/** المعالم: أي برج قدامك الحين ويبان من بين المباني؟ الكاميرا تاخذ منها وين تلتفت وكم ترفع نظرها. */
import type { World } from '../world/world.ts';
import { LOOP, TOWERS } from '../world/city.ts';
import { turn } from '../physics/state.ts';
import { clamp, sst } from './mat.ts';

const LIST = [TOWERS.faisaliah, TOWERS.kingdom, TOWERS.majdoul, TOWERS.pif];
export class Sights {
  /** ٠ ما فيه معلم … ١ معلم واضح قدامك */ k = 0; /** داخل المدينة ٠ … ١ */ city = 0; /** اتجاه المعلم في العالم، وزاوية راسه فوق الأفق */ bearing = 0; top = 0; /** رقم المعلم */ id = -1;
  private wait = 0; private seen = LIST.map(() => 0); private goal = 0;
  constructor(private world: World) {}

  /** كم يبان من البرج فوق المباني اللي بيننا، ٠ … ١ */
  private open(x: number, y: number, z: number, i: number, dy: number): number {
    const C = this.world.city, T = LIST[i], dx = T.x - x, l = Math.hypot(dx, dy), end = l - 62; let hit = 0; for (const f of [.45, .7, .92]) { let ok = true; for (let d = 9; d < end; d += 5) { const b = C.at(x + dx * d / l, y + dy * d / l); if (b && b.h > z + (T.h * f - z) * d / l) { ok = false; break; } } if (ok) hit += 1 / 3; } return hit;
  }
  /** heading = اتجاه المشي، calm = ١ قيادة عادية، ٠ وقت ما ينفع نلتفت */
  update(x: number, y: number, z: number, heading: number, calm: number, dt: number, fresh: boolean) {
    const W = this.world; this.wait -= dt; const look = fresh || this.wait <= 0; if (look) this.wait = .3; let best = 0, id = -1; const S = LIST.map((T, i) => {
      let dy = T.y - y; dy -= Math.round(dy / LOOP) * LOOP; const dx = T.x - x, d = Math.hypot(dx, dy), bearing = Math.atan2(dx, dy), side = Math.abs(turn(heading, bearing)), w = (1 - sst(1100, 1500, d)) * sst(70, 130, d) * (1 - sst(.75, 1.15, side)); if (w <= 0) this.seen[i] = 0; else if (look) this.seen[i] = this.open(x, y, z, i, dy); const score = w * sst(.2, .6, this.seen[i]) * (i === this.id ? 1.25 : 1) * (1.4 - d / 2500); if (score > best) { best = score; id = i; } return { bearing, d, w }; });
    // ما ننقز من برج لبرج: ننزل النظر أول ثم نرفعه للثاني
    if (id !== this.id && (this.k < .06 || fresh)) this.id = id; const q = this.id >= 0 ? S[this.id] : null; this.goal = q && id === this.id ? q.w * sst(.2, .6, this.seen[this.id]) * calm : 0; const f = fresh ? 1 : 1 - Math.exp(-dt * (this.goal > this.k ? .9 : 1.5)); this.k += (this.goal - this.k) * f;
    if (q) { this.bearing = q.bearing; this.top = Math.atan2(LIST[this.id].h - z, q.d); } const inside = x < 700 && W.firm(x, y) > 0 ? 1 : 0; this.city += (inside * calm - this.city) * (fresh ? 1 : 1 - Math.exp(-dt * .9));
  }
  /** زاوية نظر الكاميرا للأعلى: راس البرج داخل الصورة، والسيارة ما تطلع من تحت. half = نصف زاوية الصورة العمودية، foot = زاوية أسفل السيارة تحت الأفق */
  pitch(half: number, foot: number, idle: number): number { const most = half - foot, want = this.id >= 0 ? this.top + .05 - half : idle; return clamp(idle + (clamp(want, idle, Math.max(most, idle)) - idle) * this.k, -1, 1); }
}
