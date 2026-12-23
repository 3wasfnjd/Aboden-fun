/** ما تضغطه الأصابع الآن. تقرؤه src/game/input.ts كل لقطة مع لوحة المفاتيح ويد التحكم. */
export const touch = { left: false, right: false, gas: false, brake: false, hand: false, last: 0 };
export function release() { touch.left = touch.right = touch.gas = touch.brake = touch.hand = false; }

type Key = 'left' | 'right' | 'gas' | 'brake' | 'hand';
/** منطقة لمس فيها أزرار: الإصبع ينزلق من زر لآخر بدون ما ينرفع. */
export function zone(area: HTMLElement, buttons: [HTMLElement, Key][]) {
  const fingers = new Map<number, Key>();
  const at = (x: number, y: number): Key => {
    let best = buttons[0][1], near = 1e9; for (const [el, k] of buttons) { const r = el.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = dx * dx + dy * dy; if (d < near) { near = d; best = k; } } return best;
  };
  const show = () => { const on = new Set(fingers.values()); for (const [el, k] of buttons) { const v = on.has(k); if (v && !touch[k] && k !== 'gas' && k !== 'brake' && k !== 'hand') touch.last = k === 'left' ? -1 : 1; touch[k] = v; el.classList.toggle('on', v); } };
  const down = (e: PointerEvent) => { e.preventDefault(); try { area.setPointerCapture(e.pointerId); } catch { /* الإصبع ارتفع */ } fingers.set(e.pointerId, at(e.clientX, e.clientY)); show(); };
  const move = (e: PointerEvent) => { if (!fingers.has(e.pointerId)) return; e.preventDefault(); fingers.set(e.pointerId, at(e.clientX, e.clientY)); show(); };
  const up = (e: PointerEvent) => { if (fingers.delete(e.pointerId)) show(); };
  area.addEventListener('pointerdown', down); area.addEventListener('pointermove', move); area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up); area.addEventListener('lostpointercapture', up);
  // سفاري: بدون هذا تظهر العدسة والتكبير عند اللمس السريع
  for (const n of ['touchstart', 'touchmove', 'touchend']) area.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  return () => { fingers.clear(); show(); };
}
