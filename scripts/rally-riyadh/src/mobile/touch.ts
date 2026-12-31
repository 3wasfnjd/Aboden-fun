/** ما تضغطه الأصابع الآن. تقرؤه src/game/input.ts كل لقطة مع لوحة المفاتيح ويد التحكم. */
export const touch = { left: false, right: false, gas: false, brake: false, hand: false, /** زر الكفرين: ضغطة */ lift: false, last: 0, /** السحب: −١ … ١ */ steer: 0 };
export function release() { touch.left = touch.right = touch.gas = touch.brake = touch.hand = touch.lift = false; touch.steer = 0; }

/** دركسون بالسحب مثل كساب: وين ما تحط إصبعك هو الوسط، وتسحب يمين أو يسار. لو بعّدت، الوسط يلحقك فما تحتاج ترجع. */
export function slider(area: HTMLElement, base: HTMLElement, knob: HTMLElement) {
  let id = -1, x0 = 0, home = 0; const reach = () => base.clientWidth * .40, show = () => { knob.style.transform = `translate(${(touch.steer * reach()).toFixed(1)}px,0)`; base.classList.toggle('on', id >= 0); };
  const move = (x: number) => { const R = reach(); if (x - x0 > R) x0 = x - R; else if (x0 - x > R) x0 = x + R; const v = (x - x0) / R, a = Math.abs(v); touch.steer = a < .07 ? 0 : Math.sign(v) * (a - .07) / .93; show(); };
  const down = (e: PointerEvent) => { e.preventDefault(); if (id >= 0) return; id = e.pointerId; try { area.setPointerCapture(id); } catch { /* الإصبع ارتفع */ } const r = base.getBoundingClientRect(); home = r.left + r.width / 2; x0 = Math.abs(e.clientX - home) < reach() ? home : e.clientX; move(e.clientX); };
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; touch.steer = 0; show(); };
  area.addEventListener('pointerdown', down); area.addEventListener('pointermove', e => { if (e.pointerId === id) { e.preventDefault(); move(e.clientX); } }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) area.addEventListener(n, up);
  for (const n of ['touchstart', 'touchmove', 'touchend']) area.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  return () => { id = -1; touch.steer = 0; show(); };
}

type Key = 'left' | 'right' | 'gas' | 'brake' | 'hand';
/** منطقة لمس فيها أزرار: الإصبع ينزلق من زر لآخر بدون ما ينرفع.
 *  taps = أزرار ضغطة وحدة (الدبل، الكفرين): تشتغل إذا بدأ اللمس عليها، وما يوصلها إصبع ينزلق من البنزين */
export function zone(area: HTMLElement, buttons: [HTMLElement, Key][], taps: [HTMLElement, () => void][] = []) {
  const fingers = new Map<number, Key>();
  const at = (x: number, y: number): Key => {
    let best = buttons[0][1], near = 1e9; for (const [el, k] of buttons) { const r = el.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = dx * dx + dy * dy; if (d < near) { near = d; best = k; } } return best;
  };
  const show = () => { const on = new Set(fingers.values()); for (const [el, k] of buttons) { const v = on.has(k); if (v && !touch[k] && k !== 'gas' && k !== 'brake' && k !== 'hand') touch.last = k === 'left' ? -1 : 1; touch[k] = v; el.classList.toggle('on', v); } };
  const held = new Map<number, HTMLElement>(), tap = (e: PointerEvent) => taps.find(([el]) => { const r = el.getBoundingClientRect(); return r.width > 0 && Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width / 2 + 9; });
  const down = (e: PointerEvent) => { e.preventDefault(); const t = tap(e); if (t) { t[0].classList.add('on'); held.set(e.pointerId, t[0]); t[1](); return; } try { area.setPointerCapture(e.pointerId); } catch { /* الإصبع ارتفع */ } fingers.set(e.pointerId, at(e.clientX, e.clientY)); show(); };
  const move = (e: PointerEvent) => { if (!fingers.has(e.pointerId)) return; e.preventDefault(); fingers.set(e.pointerId, at(e.clientX, e.clientY)); show(); };
  const up = (e: PointerEvent) => { held.get(e.pointerId)?.classList.remove('on'); held.delete(e.pointerId); if (fingers.delete(e.pointerId)) show(); };
  area.addEventListener('pointerdown', down); area.addEventListener('pointermove', move); area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up); area.addEventListener('lostpointercapture', up);
  // سفاري: بدون هذا تظهر العدسة والتكبير عند اللمس السريع
  for (const n of ['touchstart', 'touchmove', 'touchend']) area.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  return () => { for (const [el] of taps) el.classList.remove('on'); held.clear(); fingers.clear(); show(); };
}
