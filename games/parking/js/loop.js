// «زحمة الألعاب» — منطق الحلبة الدوّارة (مثل Parking Loop)
// السيارات تلف بالحلبة عكس عقارب الساعة، وتدخل من فوق أي عمود أعلى سيارة فيه بنفس لونها (أو فاضي).
// العمود يتسع LANE_CAP، ولو امتلى ودخلت سيارة تطلع اللي تحت للحلبة.
// كل ٤ سيارات بنفس اللون فوق بعض تختفي. تفوز لما تفضى المواقف والحلبة والطابور.
export const LANE_CAP = 4, MATCH = 4;
export const COLORS = ['red', 'blue', 'yellow', 'green', 'purple', 'orange', 'pink', 'cyan'];
export const SPEED = { loop: 7.2, lane: 9, feed: 8 };

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- الهندسة (بوحدات مجردة: عرض السيارة تقريباً ٠٫٨٥) ----------
const LW = 1.0, SP = 1.12, RW = 1.3;
export const CAR = { w: 0.76, h: 0.76 * 167 / 120 };
const geoCache = new Map();
export function geom(n, nf = 2) {
  const ck = n + ':' + nf;
  if (geoCache.has(ck)) return geoCache.get(ck);
  const laneLen = LANE_CAP * SP + 0.36;
  const matW = n * LW + 0.36, matH = laneLen + 0.3;
  const x0 = -matW / 2 - RW / 2, x1 = matW / 2 + RW / 2, y0 = -matH / 2 - RW / 2, y1 = matH / 2 + RW / 2;
  const r = Math.min(1.5, (x1 - x0) / 2 - 0.01);
  const laneX = i => (i - (n - 1) / 2) * LW;
  const slotY = j => matH / 2 - 0.15 - 0.18 - SP * (j + 0.5);
  // نقاط الحلبة عكس عقارب الساعة على الشاشة، من منتصف الضلع السفلي
  const P = [], seg = 12;
  const arc = (cx, cy, a0, a1) => { for (let i = 1; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  P.push([0, y1]); P.push([x1 - r, y1]);
  arc(x1 - r, y1 - r, Math.PI / 2, 0);
  P.push([x1, y0 + r]);
  arc(x1 - r, y0 + r, 0, -Math.PI / 2);
  P.push([x0 + r, y0]);
  arc(x0 + r, y0 + r, -Math.PI / 2, -Math.PI);
  P.push([x0, y1 - r]);
  arc(x0 + r, y1 - r, Math.PI, Math.PI / 2);
  P.push([0, y1]);
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const per = L[L.length - 1];
  const at = u => {
    u = ((u % per) + per) % per;
    let i = 1; while (i < L.length - 1 && L[i] < u) i++;
    const a = P[i - 1], b = P[i], f = (u - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
  };
  // مواقع المداخل (فوق) والمخارج (تحت) على الحلبة
  const topU = [], botU = [];
  const topStart = L[P.findIndex(p => p[0] === x0 + r && p[1] === y0)] - (x0 + r - x0 - r); // بداية الضلع العلوي
  const iTop = P.findIndex(p => Math.abs(p[0] - (x1 - r)) < 1e-9 && Math.abs(p[1] - y0) < 1e-9);
  for (let i = 0; i < n; i++) {
    topU.push(L[iTop] + ((x1 - r) - laneX(i)));
    botU.push(laneX(i) >= 0 ? laneX(i) : per + laneX(i));
  }
  const feedX = nf === 3 ? [-1.02, 0, 1.02] : [-0.62, 0.62];
  const feedY0 = y1 + RW / 2 + 0.75;
  const G = { n, nf, feedW: nf === 3 ? 3.9 : 2.9, LW, SP, RW, laneLen, matW, matH, x0, x1, y0, y1, r, per, at, laneX, slotY, topU, botU, feedX, feedY0, feedSP: 1.02, P,
    feedU: x => (x >= 0 ? x : per + x),
    W: x1 - x0 + RW, H: (feedY0 + 4 * 1.02) - (y0 - RW / 2), top: y0 - RW / 2, left: x0 - RW / 2 };
  geoCache.set(ck, G); void topStart;
  return G;
}

export const gOf = lot => geom(lot.n, lot.feed.length);

// ---------- الحالة ----------
// lot = { n, lanes: [[id...]] (0 = تحت), cars: {id: car}, feed: [[id...],[id...]] (0 = قدّام), cap, ... }
export function makeLot(spec) {
  const lot = { n: spec.lanes.length, cap: spec.cap, cars: {}, lanes: [], feed: spec.feed.map(() => []), frozen: { ...(spec.frz || {}) }, nextId: 1, t: 0, cleared: 0, lastEvt: 0, stuck: false, won: false, blocked: {}, fog: 0, extra: 0, events: [] };
  const mk = c => { const id = lot.nextId++; lot.cars[id] = { id, c, st: 'q', u: 0, p: 0 }; return id; };
  spec.lanes.forEach((l, i) => { lot.lanes.push(l.map((c, j) => { const id = mk(c); Object.assign(lot.cars[id], { st: 'lane', lane: i }); return id; })); });
  spec.feed.forEach((col, k) => { lot.feed[k] = col.map(c => mk(c)); });
  // سيارات مخفية ❓ (شكل بس — ما تغيّر المنطق)
  if (spec.hid) {
    const r = rng(spec.hs || 1);
    lot.lanes.forEach(L => L.forEach((id, j) => { if (j < L.length - 1 && r() < spec.hid) lot.cars[id].h = true; }));
    lot.feed.forEach(F => F.forEach((id, j) => { if (j > 0 && r() < spec.hid) lot.cars[id].h = true; }));
  }
  (spec.track || []).forEach((c, k) => { const id = mk(c); Object.assign(lot.cars[id], { st: 'loop', u: gOf(lot).per * (0.55 + k * 0.12), d: 0 }); });
  return lot;
}
function reveal(lot) {
  for (const L of lot.lanes) if (L.length) { const c = lot.cars[L[L.length - 1]]; if (c.h) { c.h = false; lot.events.push({ k: 'reveal' }); } }
  for (const F of lot.feed) if (F.length) { const c = lot.cars[F[0]]; if (c.h) c.h = false; }
}
export const trackCount = lot => Object.values(lot.cars).filter(c => c.st === 'loop' || c.st === 'exit' || c.st === 'feed').length;
export const capOf = lot => lot.cap + lot.extra;

const pathLen = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
export function pathAt(pts, d) {
  let i = 1, acc = 0;
  for (; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + l >= d || i === pts.length - 1) { const f = l ? Math.min(1, Math.max(0, (d - acc) / l)) : 1; const a = pts[i - 1], b = pts[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])]; } acc += l; }
  const b = pts[pts.length - 1]; return [b[0], b[1], -Math.PI / 2];
}
// مسارات الحركة (تتحسب من الحالة عشان الجوال يرسمها بنفس الطريقة)
export function carPath(lot, car) {
  const G = gOf(lot);
  if (car.st === 'enter') { const j = Math.max(0, lot.lanes[car.lane].indexOf(car.id)); return [[G.laneX(car.lane), G.y0], [G.laneX(car.lane), G.slotY(j)]]; }
  if (car.st === 'exit') return [[G.laneX(car.lane), G.slotY(0)], [G.laneX(car.lane), G.y1]];
  if (car.st === 'feed') { const x = G.feedX[car.col]; return [[x, G.feedY0], [x, G.y1 + 0.2], [x, G.y1]]; }
  return null;
}

// ---------- الأوامر ----------
export function canSend(lot, col) { return !lot.won && lot.feed[col] && lot.feed[col].length > 0 && trackCount(lot) < capOf(lot); }
export function send(lot, col) {
  if (!canSend(lot, col)) return false;
  const id = lot.feed[col].shift(), car = lot.cars[id];
  Object.assign(car, { st: 'feed', col, p: 0, h: false }); reveal(lot);
  lot.lastEvt = lot.t; lot.events.push({ k: 'send', c: car.c });
  return true;
}
// المطرقة: تطلع السيارة اللي تحت في العمود للحلبة
export function hammer(lot, lane) {
  const L = lot.lanes[lane];
  if (isFrozen(lot, lane)) return false;
  if (!L || !L.length || trackCount(lot) >= capOf(lot) + 1) return false;
  const id = L.shift(), car = lot.cars[id];
  Object.assign(car, { st: 'exit', lane, p: 0, h: false }); reveal(lot);
  lot.lastEvt = lot.t; lot.events.push({ k: 'hammer', lane });
  return true;
}
const topColor = (lot, i) => { const L = lot.lanes[i]; return L.length ? lot.cars[L[L.length - 1]].c : -1; };
export function laneTops(lot) { return lot.lanes.map((_, i) => topColor(lot, i)); }

export const isFrozen = (lot, i) => (lot.frozen && lot.frozen[i] || 0) > lot.cleared;
function accept(lot, car, i) {
  const L = lot.lanes[i];
  if (isFrozen(lot, i)) return false;
  if (lot.clearing && lot.clearing[i]) return false;
  if ((lot.blocked[i] || 0) > lot.t) return false;
  if (L.length && topColor(lot, i) !== car.c) return false;
  if (L.length >= LANE_CAP) {
    // تطلع السيارة اللي تحت
    const out = L.shift(), oc = lot.cars[out];
    Object.assign(oc, { st: 'exit', lane: i, p: 0, h: false });
    lot.events.push({ k: 'push', lane: i });
  }
  L.push(car.id);
  Object.assign(car, { st: 'enter', lane: i, slot: L.length - 1, p: 0 });
  lot.lastEvt = lot.t; lot.events.push({ k: 'enter', lane: i, c: car.c });
  return true;
}

// خطوة محاكاة
export function step(lot, dt) {
  if (lot.won) return;
  lot.t += dt;
  const G = gOf(lot);
  lot.clearing = lot.clearing || {};
  for (const car of Object.values(lot.cars)) {
    if (car.st === 'loop') {
      const u0 = car.u, u1 = u0 + SPEED.loop * dt;
      car.u = u1;
      // نمر على مداخل الأعمدة؟
      const cand = [];
      for (let i = 0; i < lot.n; i++) {
        let tu = G.topU[i]; while (tu < u0) tu += G.per; if (tu < u1) cand.push([tu, i]);
      }
      cand.sort((a, b) => a[0] - b[0]);
      for (const [, i] of cand) if (accept(lot, car, i)) break;
      if (car.st === 'loop') { car.d = (car.d || 0) + SPEED.loop * dt; if (car.u >= G.per) car.u -= G.per; }
    } else if (car.st === 'enter' || car.st === 'exit' || car.st === 'feed') {
      const pts = carPath(lot, car), len = pathLen(pts);
      car.p += (car.st === 'feed' ? SPEED.feed : SPEED.lane) * dt;
      if (car.p >= len) {
        if (car.st === 'enter') { car.st = 'lane'; checkClear(lot, car.lane); }
        else if (car.st === 'exit') { car.st = 'loop'; car.u = G.botU[car.lane]; car.d = 0; }
        else { car.st = 'loop'; car.u = G.feedU(G.feedX[car.col]); car.d = 0; }
      }
    }
  }
  // تصفية المجموعات
  for (const k in lot.clearing) if (lot.clearing[k] && lot.t >= lot.clearing[k].t) {
    const i = +k, ids = lot.clearing[k].ids;
    lot.lanes[i] = lot.lanes[i].filter(id => !ids.includes(id));
    ids.forEach(id => delete lot.cars[id]);
    delete lot.clearing[k];
    lot.cleared++; lot.lastEvt = lot.t;
    lot.events.push({ k: 'cleared', lane: i });
    for (const f in lot.frozen) if (lot.frozen[f] === lot.cleared) lot.events.push({ k: 'thaw', lane: +f });
  }
  reveal(lot);
  // الفوز / الزحمة
  if (!Object.keys(lot.cars).length) { lot.won = true; lot.events.push({ k: 'win' }); return; }
  const loopers = Object.values(lot.cars).filter(c => c.st === 'loop');
  const moving = Object.values(lot.cars).some(c => c.st === 'enter' || c.st === 'exit' || c.st === 'feed') || Object.keys(lot.clearing).length;
  const anyFeed = lot.feed.some(f => f.length);
  const canFeed = anyFeed && trackCount(lot) < capOf(lot);
  if (lot.lastEvt >= lot.t - dt / 2) for (const c of loopers) c.d = 0;
  const wasStuck = lot.stuck;
  lot.stuck = !moving && !canFeed && loopers.length > 0 && loopers.every(c => (c.d || 0) >= G.per + 0.5) && !Object.values(lot.blocked).some(t => t > lot.t);
  if (!lot.stuck && !moving && !canFeed && !loopers.length && !Object.values(lot.cars).some(c => c.st === 'enter')) {
    // ما فيه شي يتحرك ولا نقدر نرسل (الطابور فاضي والحلبة فاضية لكن باقي سيارات بالمواقف)
    lot.stuck = !anyFeed;
  }
  if (lot.stuck && !wasStuck) lot.events.push({ k: 'stuck' });
}
function checkClear(lot, i) {
  const L = lot.lanes[i]; if (L.length < MATCH || (lot.clearing[i])) return;
  const c = lot.cars[L[L.length - 1]].c;
  let run = 0; for (let j = L.length - 1; j >= 0 && lot.cars[L[j]].c === c && lot.cars[L[j]].st === 'lane'; j--) run++;
  if (run >= MATCH) {
    lot.clearing[i] = { t: lot.t + 0.55, ids: L.slice(L.length - MATCH) };
    lot.events.push({ k: 'match', lane: i, c });
  }
}
// إعادة فحص بعد ما تستقر السيارات (لو صار تطابق بعد ما نزلت سيارة)
export function settle(lot) { for (let i = 0; i < lot.n; i++) if (lot.lanes[i].every(id => lot.cars[id].st === 'lane')) checkClear(lot, i); }

// ---------- المراحل ----------
// k ألوان، n أعمدة (كل عمود ٤ سيارات)، والباقي بطابورين
export function levelSpec(level) {
  const k = Math.min(8, 2 + Math.ceil(level / 2));               // ١–٢: ٣ ألوان، ٣–٤: ٤ …
  const n = k === 3 ? 2 : Math.min(6, k - 2);
  const cap = level < 9 ? 5 : 6;
  return { k, n, cap };
}
export function makeSpec(seed, k, n, cap, opt = {}) {
  const nf = opt.feeds || 2;
  const r = rng(seed);
  for (let tries = 0; tries < 20000; tries++) {
    const cars = []; for (let c = 0; c < k; c++) for (let i = 0; i < MATCH; i++) cars.push(c);
    for (let i = cars.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cars[i], cars[j]] = [cars[j], cars[i]]; }
    const lanes = []; for (let i = 0; i < n; i++) lanes.push(cars.slice(i * 4, i * 4 + 4));
    const rest = cars.slice(n * 4);
    if (lanes.some(l => l.every(c => c === l[0]))) continue;
    const feed = Array.from({ length: nf }, () => []); rest.forEach((c, i) => feed[i % nf].push(c));
    const spec = { lanes, feed, cap };
    if (opt.frozen) {
      const frz = {}; const idx = lanes.map((_, i) => i).sort(() => r() - 0.5).slice(0, opt.frozen);
      idx.forEach((i, j) => frz[i] = 1 + j + (r() < 0.4 ? 1 : 0));
      spec.frz = frz;
    }
    if (opt.hidden) { spec.hid = opt.hidden; spec.hs = (seed + tries * 7) >>> 0; }
    // لازم أول سيارة بالطابور تطابق شي (عشان البداية تكون واضحة)
    const tops = lanes.map((l, i) => (spec.frz && spec.frz[i]) ? -9 : l[l.length - 1]);
    if (!feed.some(f => f.length && tops.includes(f[0]))) continue;
    const sol = solveQ(spec, 1500);
    if (sol && sol.length >= Math.min(3, feed.flat().length) && [1 / 60, 1 / 30].every(d => verify(spec, sol, d)) && robust(spec, sol, r)) { spec.sol = sol; return spec; }
  }
  return null;
}
// نتحقق إن المرحلة تنحل: نجرب لاعب آلي بسيط عدة مرات
export function solvable(spec, r = Math.random, tries = 10) {
  for (let t = 0; t < tries; t++) if (autoplay(spec, r, t)) return true;
  return false;
}
export function autoplay(spec, r, style = 0, maxT = 240) {
  const lot = makeLot(spec);
  const dt = 1 / 15;
  let wait = 0;
  while (lot.t < maxT) {
    step(lot, dt); settle(lot);
    lot.events.length = 0;
    if (lot.won) return lot.t;
    if (lot.stuck) return 0;
    wait -= dt;
    if (wait <= 0) {
      const tops = laneTops(lot);
      const opts = lot.feed.map((_, k) => k).filter(k => canSend(lot, k));
      if (opts.length) {
        const good = opts.filter(k => tops.includes(lot.cars[lot.feed[k][0]].c) || tops.includes(-1));
        const pick = good.length && r() > 0.15 * (style % 3) ? good[Math.floor(r() * good.length)] : opts[Math.floor(r() * opts.length)];
        if (trackCount(lot) < capOf(lot) - (style % 2)) send(lot, pick);
      }
      wait = 0.5 + r() * 0.8;
    }
  }
  return 0;
}

// حلّال: نرسل سيارة، ننتظر لين تهدأ الحلبة، ونجرب الطابورين (بحث بالعمق)
const cloneLot = lot => JSON.parse(JSON.stringify(lot));
function quiet(lot) {
  const G = gOf(lot);
  const cars = Object.values(lot.cars);
  if (cars.some(c => c.st === 'enter' || c.st === 'exit' || c.st === 'feed')) return false;
  if (lot.clearing && Object.keys(lot.clearing).length) return false;
  return cars.filter(c => c.st === 'loop').every(c => (c.d || 0) >= G.per + 0.5);
}
function runQuiet(lot, dt = 1 / 24) {
  const t0 = lot.t;
  while (lot.t - t0 < 60) {
    step(lot, dt); settle(lot); lot.events.length = 0;
    if (lot.won || lot.stuck || quiet(lot)) return;
  }
}
export function solveQ(spec, budget = 4000) {
  let nodes = 0;
  const seen = new Set();
  const sig = lot => lot.lanes.map(l => l.map(id => lot.cars[id].c).join('')).join('|') + '/' + lot.feed.map(f => f.map(id => lot.cars[id].c).join('')).join('|') + '/' + Object.values(lot.cars).filter(c => c.st === 'loop').map(c => c.c).sort().join('');
  const dfs = lot => {
    if (lot.won) return [];
    if (lot.stuck || ++nodes > budget) return null;
    const s = sig(lot); if (seen.has(s)) return null; seen.add(s);
    const tops = laneTops(lot);
    const order = lot.feed.map((_, k) => k).filter(k => canSend(lot, k)).sort((a, b) => (tops.includes(lot.cars[lot.feed[b][0]].c) ? 1 : 0) - (tops.includes(lot.cars[lot.feed[a][0]].c) ? 1 : 0));
    for (const k of order) {
      const L = cloneLot(lot); send(L, k); runQuiet(L);
      const r = dfs(L); if (r) return [k, ...r];
    }
    return null;
  };
  const lot = spec.cars ? cloneLot(spec) : makeLot(spec); if (!spec.cars) runQuiet(lot);
  return dfs(lot);
}
// حل من حالة لعب حالية (للتلميح والاختبار)
export const solveFrom = (lot, budget = 3000) => solveQ(lot, budget);

// نفس الحل لكن اللاعب يتأخر شوي عشوائياً بكل ضغطة (مثل اللاعب الحقيقي) — المرحلة لازم تتحمل هالشي
export function robust(spec, sol, r, runs = 10, need = 9) {
  let okN = 0;
  for (let t = 0; t < runs; t++) {
    const lot = makeLot(spec); let i = 0, wait = -1, res = false;
    while (lot.t < 400) {
      step(lot, 1 / 60); settle(lot); lot.events.length = 0;
      if (lot.won) { res = true; break; }
      if (lot.stuck) break;
      if (quiet(lot)) { if (wait < 0) wait = lot.t + r() * 0.9; if (lot.t >= wait) { if (i >= sol.length) break; send(lot, sol[i++]); wait = -1; } }
    }
    if (res) okN++;
    if (runs - t - 1 + okN < need) return false;
  }
  return okN >= need;
}
// نعيد الحل بخطوات ناعمة (مثل اللعب الحقيقي) ونتأكد إنه يوصل للفوز
export function verify(spec, sol, dt = 1 / 60) {
  const lot = makeLot(spec); let i = 0;
  while (lot.t < 400) {
    step(lot, dt); settle(lot); lot.events.length = 0;
    if (lot.won) return true;
    if (lot.stuck) return false;
    if (quiet(lot)) { if (i >= sol.length) return false; send(lot, sol[i++]); }
  }
  return false;
}

// كم ياخذ حل المرحلة من وقت (لتحدي الوقت)
export function playTimes(spec, sol, r, runs = 6) {
  const out = [];
  for (let t = 0; t < runs; t++) {
    const lot = makeLot(spec); let i = 0, wait = -1;
    while (lot.t < 600) {
      step(lot, 1 / 60); settle(lot); lot.events.length = 0;
      if (lot.won) { out.push(lot.t); break; }
      if (lot.stuck) break;
      if (quiet(lot)) { if (wait < 0) wait = lot.t + r() * 0.9; if (lot.t >= wait) { if (i >= sol.length) break; send(lot, sol[i++]); wait = -1; } }
    }
  }
  return out.sort((a, b) => a - b);
}
