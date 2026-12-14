// منطق الموقف: أعمدة سيارات، كل عمود يتسع CAP سيارات، والسيارة تطلع من فوق
export const CAP = 4;
export const COLORS = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'pink', 'black'];

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const top = lane => lane[lane.length - 1];

// كم سيارة تنتقل من a إلى b (صفر = حركة غير مسموحة)
export function movable(lanes, a, b) {
  if (a === b) return 0;
  const A = lanes[a], B = lanes[b];
  if (!A || !B || !A.length || B.length >= CAP) return 0;
  if (laneDone(A)) return 0;
  const c = top(A).c;
  if (B.length && top(B).c !== c) return 0;
  if (B.length && top(B).h) return 0;
  let run = 0;
  for (let i = A.length - 1; i >= 0 && A[i].c === c && !A[i].h; i--) run++;
  // ما فيه داعي ننقل عمود كامل بلون واحد لعمود فاضي
  if (!B.length && run === A.length) return 0;
  return Math.min(run, CAP - B.length);
}

export function move(lanes, a, b) {
  const n = movable(lanes, a, b);
  if (!n) return null;
  const c = top(lanes[a]).c;
  for (let i = 0; i < n; i++) lanes[b].push(lanes[a].pop());
  reveal(lanes);
  return { n, c };
}

export function reveal(lanes) { for (const l of lanes) if (l.length) top(l).h = false; }
export const laneDone = l => l.length === CAP && l.every(x => x.c === l[0].c && !x.h);
export const solved = lanes => lanes.every(l => !l.length || laneDone(l));
export const doneCount = lanes => lanes.filter(laneDone).length;

// مقياس تقدّم للترتيب لو انتهى الوقت
export function progress(lanes) {
  let p = doneCount(lanes) * 10;
  for (const l of lanes) {
    if (!l.length || laneDone(l)) continue;
    let k = 1; while (k < l.length && l[k].c === l[0].c && !l[k].h) k++;
    p += k - 1;
  }
  return p;
}

const key = lanes => lanes.map(l => l.map(x => x.c).join('')).sort().join('|');

// حلّال بسيط (بحث بالعمق) للتأكد إن التوزيعة تنحل — الألوان المخفية معروفة للحلّال
export function solvable(lanes, limit = 60000) {
  const L = lanes.map(l => l.map(x => ({ c: x.c, h: false })));
  const seen = new Set(); let nodes = 0;
  const dfs = () => {
    if (solved(L)) return true;
    if (++nodes > limit) return false;
    const k = key(L); if (seen.has(k)) return false; seen.add(k);
    for (let a = 0; a < L.length; a++) for (let b = 0; b < L.length; b++) {
      const n = movable(L, a, b); if (!n) continue;
      for (let i = 0; i < n; i++) L[b].push(L[a].pop());
      const ok = dfs();
      for (let i = 0; i < n; i++) L[a].push(L[b].pop());
      if (ok) return true;
    }
    return false;
  };
  return dfs();
}

// توزيعة جديدة: k ألوان + عمودين فاضيين، ونسبة من السيارات مخفية (؟)
export function makePuzzle(seed, k, hidden = 0, empties = 2) {
  const r = rng(seed);
  for (let tries = 0; tries < 200; tries++) {
    const cars = [];
    for (let c = 0; c < k; c++) for (let i = 0; i < CAP; i++) cars.push(c);
    for (let i = cars.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cars[i], cars[j]] = [cars[j], cars[i]]; }
    const lanes = [];
    for (let i = 0; i < k; i++) lanes.push(cars.slice(i * CAP, i * CAP + CAP).map(c => ({ c, h: r() < hidden })));
    for (let i = 0; i < empties; i++) lanes.push([]);
    if (lanes.some(l => l.length && l.every(x => x.c === l[0].c))) continue;
    // لا نخلي سيارتين بنفس اللون فوق بعض كثير (توزيعة ممتعة)
    let pairs = 0; for (const l of lanes) for (let i = 1; i < l.length; i++) if (l[i].c === l[i - 1].c) pairs++;
    if (pairs > Math.max(1, k / 2)) continue;
    reveal(lanes);
    if (!solvable(lanes)) continue;
    // ترتيب الأعمدة: الفاضية في أماكن عشوائية
    for (let i = lanes.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]; }
    return lanes;
  }
  throw new Error('no puzzle');
}

export const clone = lanes => lanes.map(l => l.map(x => ({ c: x.c, h: x.h })));

// مسار حل (للتلميح والاختبارات)
export function solvePath(lanes, limit = 60000) {
  const L = lanes.map(l => l.map(x => ({ c: x.c, h: false })));
  const seen = new Set(), path = []; let nodes = 0;
  const dfs = () => {
    if (solved(L)) return true;
    if (++nodes > limit) return false;
    const k = key(L); if (seen.has(k)) return false; seen.add(k);
    for (let a = 0; a < L.length; a++) for (let b = 0; b < L.length; b++) {
      const n = movable(L, a, b); if (!n) continue;
      for (let i = 0; i < n; i++) L[b].push(L[a].pop()); path.push([a, b]);
      if (dfs()) return true;
      path.pop(); for (let i = 0; i < n; i++) L[a].push(L[b].pop());
    }
    return false;
  };
  return dfs() ? path : null;
}
