// قوانين جاكارو — منطق صافي بدون رسم (يشتغل في المتصفح وفي اختبارات node)
// المسار ٧٦ خانة، لكل لاعب ١٩. خانة الانطلاق (البيس) = s*19+1، ومدخل الأمان من الخانة اللي قبلها.
// موقع الكرة: -1 بالبيت، 0..75 على المسار، 100+s*4+i في خانات أمان اللاعب s.

export const TRACK = 76, SIDE = 19, HOME = -1, SAFE = 100;
export const SUITS = ['S', 'H', 'D', 'C'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'];
export const RED = { H: 1, D: 1 };
export const team = s => s % 2;
export const partner = s => (s + 2) % 4;
export const owner = id => id >> 2;
export const baseOf = s => s * SIDE + 1;
const rel = (pos, s) => (pos - baseOf(s) + TRACK) % TRACK; // ٠ = على البيس، ٧٥ = آخر خانة قبل الأمان
const fromRel = (r, s) => (baseOf(s) + r) % TRACK;

export function newDeck(rng = Math.random) {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push(r + s);
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

export const newMarbles = () => Array(16).fill(HOME);
const isTrack = p => p >= 0 && p < TRACK;
const isSafe = p => p >= SAFE;
// كرة محمية: واقفة على بيسها
export const guarded = (M, id) => M[id] === baseOf(owner(id));
const at = (M, pos) => M.findIndex(p => p === pos);
export const finished = (M, s) => [0, 1, 2, 3].every(k => isSafe(M[s * 4 + k]));
export const safeIdx = p => (p - SAFE) % 4;
// الكرات اللي يحرّكها اللاعب: كراته، وإذا خلّص يحرّك كرات خويّه
export const movers = (M, s) => finished(M, s) ? partner(s) : s;

// مسار خطوة بخطوة لكرة على المسار أو الأمان. يرجّع قائمة المواقع أو null إذا ممنوع
export function walk(M, id, n, opts = {}) {
  const s = owner(id), p = M[id];
  if (p === HOME || n === 0) return null;
  const cells = [];
  if (isSafe(p)) {
    if (n < 0) return null;
    for (let i = 1; i <= n; i++) { const q = p + i; if (q > SAFE + s * 4 + 3) return null; cells.push(q); }
  } else {
    const r0 = rel(p, s), dir = Math.sign(n);
    for (let i = 1; i <= Math.abs(n); i++) {
      if (dir > 0) {
        const r = r0 + i;
        cells.push(r <= TRACK - 1 ? fromRel(r, s) : SAFE + s * 4 + (r - TRACK));
        if (r > TRACK + 3) return null;
      } else cells.push(fromRel((r0 - i + TRACK * 4) % TRACK, s));
    }
  }
  // الحواجز: كرة محمية على بيسها ما تنعدّى ولا تنضرب، وكراتي في الأمان ما أنطّها
  for (let i = 0; i < cells.length; i++) {
    const q = cells[i], o = at(M, q);
    if (o < 0 || o === id) continue;
    if (isSafe(q)) return null; // في الأمان ما فيه تخطّي ولا ضرب
    if (guarded(M, o)) return null;
    const last = i === cells.length - 1;
    if (last && owner(o) === s) return null; // ما تضرب كرتك
    if (!last && opts.kill) continue; // الشايب في الكومبلكس يدوس اللي في طريقه
  }
  return cells;
}

// كل الحركات النظامية لورقة
export function movesFor(M, s, card, mode = 'normal') {
  const r = card[0], red = !!RED[card[1]], cx = mode === 'complex';
  const who = movers(M, s), mine = [0, 1, 2, 3].map(k => who * 4 + k);
  const out = [];
  const step = (id, n, extra = {}) => { const c = walk(M, id, n, extra); if (c) out.push({ card, k: 'move', id, n, path: c, ...extra }); };
  const exit = () => {
    const b = baseOf(who), o = at(M, b);
    if (o >= 0 && owner(o) === who) return;
    const id = mine.find(i => M[i] === HOME);
    if (id !== undefined) out.push({ card, k: 'out', id });
  };
  const live = mine.filter(i => M[i] !== HOME);
  if (r === 'A') { exit(); live.forEach(i => { step(i, 1); step(i, 11); }); }
  else if (r === 'K') { exit(); live.forEach(i => step(i, 13, cx ? { kill: true } : {})); }
  else if (r === '4') live.forEach(i => { if (isTrack(M[i])) step(i, -4); });
  else if (r === 'J') {
    if (cx && red) live.forEach(i => step(i, 11));
    else for (const a of live) {
      if (!isTrack(M[a]) || guarded(M, a)) continue;
      for (let b = 0; b < 16; b++) if (owner(b) !== who && isTrack(M[b]) && !guarded(M, b)) out.push({ card, k: 'swap', id: a, id2: b });
    }
  } else if (r === '7') {
    live.forEach(i => step(i, 7));
    for (const a of live) for (const b of live) {
      if (a >= b) continue;
      for (let x = 1; x < 7; x++) {
        const c1 = walk(M, a, x); if (!c1) continue;
        const M2 = M.slice(); applyPath(M2, a, c1);
        if (M2[b] === HOME) continue;
        const c2 = walk(M2, b, 7 - x); if (c2) out.push({ card, k: 'split', id: a, n: x, id2: b, n2: 7 - x });
      }
    }
  } else if (r === '5' && cx) {
    for (let i = 0; i < 16; i++) if (M[i] !== HOME && (owner(i) === who || isTrack(M[i]))) step(i, 5);
  } else {
    const n = { T: 10, Q: 12 }[r] || +r;
    live.forEach(i => step(i, n));
    if (r === 'T' && cx) out.push({ card, k: 'burn' });
  }
  return out;
}

export const anyMove = (M, s, hand, mode) => hand.some(c => movesFor(M, s, c, mode).length);

// تطبيق مسار: الكرة تنزل في آخر خانة، واللي تحتها يرجع للبيت. مع الشايب الكومبلكس كل اللي بالطريق يرجع
function applyPath(M, id, cells, kill = false) {
  const hits = [];
  cells.forEach((q, i) => {
    const o = at(M, q);
    if (o >= 0 && o !== id && (i === cells.length - 1 || kill) && owner(o) !== owner(id)) { M[o] = HOME; hits.push(o); }
  });
  M[id] = cells[cells.length - 1];
  return hits;
}

// ينفّذ الحركة ويرجّع وصف اللي صار (للرسم والأصوات)
export function apply(M, s, mv) {
  const res = { k: mv.k, steps: [], kills: [] };
  if (mv.k === 'out') {
    const b = baseOf(owner(mv.id)), o = at(M, b);
    if (o >= 0) { M[o] = HOME; res.kills.push(o); }
    M[mv.id] = b; res.steps.push({ id: mv.id, from: HOME, path: [b] });
  } else if (mv.k === 'move') {
    const from = M[mv.id], path = walk(M, mv.id, mv.n, mv);
    res.kills.push(...applyPath(M, mv.id, path, !!mv.kill)); res.steps.push({ id: mv.id, from, path });
  } else if (mv.k === 'split') {
    for (const [id, n] of [[mv.id, mv.n], [mv.id2, mv.n2]]) {
      if (M[id] === HOME) continue;
      const from = M[id], path = walk(M, id, n); if (!path) continue;
      res.kills.push(...applyPath(M, id, path)); res.steps.push({ id, from, path });
    }
  } else if (mv.k === 'swap') {
    const a = M[mv.id], b = M[mv.id2]; M[mv.id] = b; M[mv.id2] = a;
    res.steps.push({ id: mv.id, from: a, path: [b], swap: true }, { id: mv.id2, from: b, path: [a], swap: true });
  }
  return res;
}

export const teamDone = (M, t) => [t, t + 2].every(s => finished(M, s));

// تقدّم الكرة (للآلي وللعرض): البيت ٠، البيس ١، آخر المسار ٧٦، الأمان ٨٠+
export function progress(M, id) {
  const p = M[id];
  if (p === HOME) return 0;
  if (isSafe(p)) return 80 + safeIdx(p) * 3;
  return 1 + rel(p, owner(id));
}

export const CARD_AR = { A: 'الإكّة', K: 'الشايب', Q: 'البنت', J: 'الولد', T: 'العشرة', 2: 'الاثنين', 3: 'الثلاثة', 4: 'الأربعة', 5: 'الخمسة', 6: 'الستة', 7: 'السبعة', 8: 'الثمانية', 9: 'التسعة' };
export const rankLabel = r => (r === 'T' ? '10' : r);
