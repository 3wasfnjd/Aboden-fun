/** Distance at a standard 53° vertical field of view. Hysteresis keeps the
 * same mesh when suspension or a slow zoom crosses a boundary repeatedly. */
export function shellDetail(previous: number, distance: number, tanY: number, cut = false) {
  const range = distance * Math.max(.2, tanY) * 2;
  if (range > (!cut && previous === 2 ? 42 : 50)) return 2;
  if (range > (!cut && previous >= 1 ? 12 : 15)) return 1;
  return 0;
}
