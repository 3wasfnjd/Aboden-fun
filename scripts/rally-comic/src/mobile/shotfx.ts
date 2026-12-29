/** تأثير الطلقات على الشاشة: ومضة من جهة الرامي مع كل طلقة، وحافة حمراء واهتزاز لو صابت، وشرخ رصاصة في الزجاج يتلاشى. طبقة فوق اللعبة ما تمسك اللمس. */
export type ShotHit = '' | 'body' | 'glass' | 'tyre';
const el = (c: string, p?: HTMLElement) => { const e = document.createElement('div'); e.className = c; p?.append(e); return e; };
const SIZE = 420, KINDS = 4;

/** شرخ رصاصة: ثقب، وخطوط تطلع منه وتتفرع، وحلقات مكسرة بينها */
function crack(seed: number): HTMLCanvasElement {
  let s = seed; const r = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, C = document.createElement('canvas'); C.width = C.height = SIZE; const c = C.getContext('2d')!, M = SIZE / 2; c.translate(M, M); c.lineCap = c.lineJoin = 'round';
  const n = 13 + Math.floor(r() * 5), rays: [number, number][][] = [];
  for (let i = 0; i < n; i++) { let a = (i + .75 * (r() - .5)) / n * 6.2832, d = 9; const far = M * (.35 + .62 * r() ** 1.2), P: [number, number][] = [[Math.cos(a) * d, Math.sin(a) * d]]; while (d < far) { d += 10 + 22 * r(); a += (r() - .5) * .11; P.push([Math.cos(a) * d, Math.sin(a) * d]); } rays.push(P); }
  const line = (P: [number, number][], w: number, g: number) => { for (let i = 1; i < P.length; i++) { const k = 1 - Math.hypot(...P[i]) / M, q = w * (.35 + .9 * k); for (const [o, col, m] of [[1.1, `rgba(6,10,14,${.62 * g})`, 1.5], [0, `rgba(236,246,252,${(.35 + .6 * k) * g})`, 1]] as const) { c.strokeStyle = col; c.lineWidth = q * m; c.beginPath(); c.moveTo(P[i - 1][0] + o, P[i - 1][1] + o); c.lineTo(P[i][0] + o, P[i][1] + o); c.stroke(); } } };
  const on = (P: [number, number][], d: number): [number, number] | null => { for (let i = 1; i < P.length; i++) { const a = Math.hypot(...P[i - 1]), b = Math.hypot(...P[i]); if (b >= d) { const u = (d - a) / (b - a || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u]; } } return null; };
  // قطع بين الخطوط تعكس الضوء، وحولها الحلقات
  for (const d of [17, 30, 47, 72, 106]) for (let i = 0; i < n; i++) { const A = rays[i], B = rays[(i + 1) % n], e = d * (.9 + .2 * r()), a = on(A, e), b = on(B, e * (.94 + .12 * r())); if (!a || !b) continue; if (r() < .5) { const h = on(A, e * .62), k = on(B, e * .62); if (h && k) { c.fillStyle = r() < .6 ? `rgba(238,247,252,${.05 + .17 * r() * (1 - d / 150)})` : `rgba(8,14,20,${.05 + .12 * r()})`; c.beginPath(); c.moveTo(...h); c.lineTo(...a); c.lineTo(...b); c.lineTo(...k); c.fill(); } } if (r() < .92 - d / 160) line([a, b], 1.5, .85); }
  rays.forEach((P, i) => { line(P, 2.1, 1); if (P.length > 4 && r() < .6) { const q = P[2 + Math.floor(r() * (P.length - 3))], a = Math.atan2(q[1], q[0]) + (i % 2 ? .5 : -.5) * (.6 + r()), l = 18 + 34 * r(); line([q, [q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l]], 1.2, .8); } });
  // طحين الزجاج حول الثقب، ثم الثقب نفسه بحافة مكسورة
  { const g = c.createRadialGradient(0, 0, 5, 0, 0, 30); g.addColorStop(0, 'rgba(245,250,253,.85)'); g.addColorStop(.45, 'rgba(236,244,249,.32)'); g.addColorStop(1, 'rgba(236,244,249,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill(); } for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = 8 + 34 * r() ** 2; c.fillStyle = `rgba(255,255,255,${.25 + .5 * r()})`; c.fillRect(Math.cos(a) * d, Math.sin(a) * d, .8 + 1.4 * r(), .8 + 1.4 * r()); }
  const rim = (R: number, col: string) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.2832, d = R * (.82 + .36 * r()); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fill(); }; rim(11.5, 'rgba(250,253,255,.95)'); rim(8.4, '#07090b'); return C;
}

export class ShotFX {
  private root: HTMLElement; private glow: HTMLElement; private edge: HTMLElement; private pics: HTMLCanvasElement[] = []; private seen = 0; private turn = 0; private marks: HTMLElement[] = []; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches; private view: HTMLElement;
  constructor(parent: HTMLElement, view: HTMLElement) { this.view = view; this.root = el('shotfx'); parent.prepend(this.root); this.glow = el('glow', this.root); this.edge = el('edge', this.root); }
  /** يتجهز وقت التحميل، فما تتأخر أول طلقة */ prepare() { if (!this.pics.length) for (let i = 0; i < KINDS; i++) this.pics.push(crack(71 + 977 * i)); }
  /** تصليح أو شوط جديد */ clear() { for (const m of this.marks.splice(0)) m.remove(); }
  /** t = ساعة اللعبة، m = الكاميرا. تشتغل وقت القيادة فقط */
  update(t: number, live: boolean, m: ArrayLike<number>, fires: readonly { t: number; car: number; hit: ShotHit }[], cars: readonly { x: number; y: number }[]) {
    const from = this.seen; this.seen = t; if (t < from) this.clear(); if (!live) { if (this.marks.length) this.clear(); return; } if (t <= from || t - from > .3) return;
    for (let i = fires.length - 1; i >= 0 && fires[i].t > from; i--) { const f = fires[i], c = cars[f.car]; if (f.t > t || !c) continue; const dx = c.x - m[12], dy = c.y - m[13], l = Math.hypot(dx, dy) || 1, side = (dx * m[0] + dy * m[1]) / l; this.shot(f.hit, side, l); }
  }
  private run(e: HTMLElement, K: Keyframe[], ms: number) { for (const a of e.getAnimations()) a.cancel(); e.animate(K, { duration: ms, easing: 'ease-out' }); }
  shot(hit: ShotHit, side: number, far: number) {
    const x = `${Math.round(50 + 46 * Math.max(-1, Math.min(1, side)))}%`, near = 1 / (1 + far / 60); this.glow.style.setProperty('--x', x); this.run(this.glow, [{ opacity: .25 + .5 * near }, { opacity: 0 }], 110); if (!hit) return;
    this.edge.style.setProperty('--x', x); this.edge.classList.toggle('tyre', hit === 'tyre'); this.run(this.edge, [{ opacity: 1 }, { opacity: .75, offset: .25 }, { opacity: 0 }], hit === 'tyre' ? 620 : 420); try { navigator.vibrate?.(hit === 'tyre' ? 70 : 35); } catch { /* الآيفون ما يدعمها */ }
    if (!this.calm) { const k = hit === 'body' ? 4 : 6, a = side < 0 ? 1 : -1; this.run(this.view, [{ transform: `translate(${a * k}px,${-k * .7}px) scale(1.014)` }, { transform: `translate(${-a * k * .5}px,${k * .4}px) scale(1.008)`, offset: .4 }, { transform: 'none' }], 170); }
    if (hit === 'glass') this.hole(side);
  }
  /** شرخ في طرف الشاشة العلوي، بعيد عن الطريق والأزرار */
  private hole(side: number) {
    this.prepare(); const left = Math.abs(side) > .25 ? side < 0 : this.turn % 2 === 0, src = this.pics[this.turn++ % KINDS], e = el('hole', this.root), C = document.createElement('canvas'); C.width = C.height = SIZE; C.getContext('2d')!.drawImage(src, 0, 0); e.append(C); const w = 34 + 16 * Math.random(); e.style.cssText = `width:${w}vmin;height:${w}vmin;top:${14 + 24 * Math.random()}%;${left ? 'left' : 'right'}:${13 + 15 * Math.random()}%;--r:${Math.round(360 * Math.random())}deg`; this.marks.push(e); if (this.marks.length > 3) this.marks.shift()!.remove();
    e.animate([{ opacity: 1, transform: `translate(${left ? -50 : 50}%,-50%) rotate(var(--r)) scale(.72)` }, { opacity: 1, transform: `translate(${left ? -50 : 50}%,-50%) rotate(var(--r)) scale(1)`, offset: .012, easing: 'linear' }, { opacity: .9, transform: `translate(${left ? -50 : 50}%,-50%) rotate(var(--r)) scale(1)`, offset: .7 }, { opacity: 0, transform: `translate(${left ? -50 : 50}%,-50%) rotate(var(--r)) scale(1)` }], { duration: 6500, fill: 'forwards' }).onfinish = () => { e.remove(); const i = this.marks.indexOf(e); if (i >= 0) this.marks.splice(i, 1); };
  }
}
