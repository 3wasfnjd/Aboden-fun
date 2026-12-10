// قوانين البلوت السعودي — دوال صافية بدون واجهة
// الورقة: رتبة + لون. الرتب 7 8 9 T J Q K A ، الألوان S H D C
export const RANKS = ['7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
export const SUITS = ['S', 'H', 'D', 'C'];
export const SUIT_AR = { S: 'شريا', H: 'هاس', D: 'ديمن', C: 'سبيت' };
export const SUIT_SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const RANK_AR = { A: 'إكَّه', K: 'شايب', Q: 'بنت', J: 'ولد', T: 'عشرة', 9: 'تسعة', 8: 'ثمانية', 7: 'سبعة' };

export const rankOf = c => c[0];
export const suitOf = c => c[1];
export const team = seat => seat % 2;
export const nextSeat = s => (s + 1) % 4;

// القوة داخل اللون
const PLAIN_STR = { 7: 0, 8: 1, 9: 2, J: 3, Q: 4, K: 5, T: 6, A: 7 };
const TRUMP_STR = { 7: 0, 8: 1, Q: 2, K: 3, T: 4, A: 5, 9: 6, J: 7 };
const PLAIN_PTS = { A: 11, T: 10, K: 4, Q: 3, J: 2, 9: 0, 8: 0, 7: 0 };
const TRUMP_PTS = { J: 20, 9: 14, A: 11, T: 10, K: 4, Q: 3, 8: 0, 7: 0 };
// ترتيب التسلسل للمشاريع (الطبيعي)
export const SEQ_IDX = { 7: 0, 8: 1, 9: 2, T: 3, J: 4, Q: 5, K: 6, A: 7 };

export function newDeck() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push(r + s);
  return d;
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function strength(card, mode, trump) {
  return mode === 'hokm' && suitOf(card) === trump ? 100 + TRUMP_STR[rankOf(card)] : PLAIN_STR[rankOf(card)];
}

export function points(card, mode, trump) {
  return mode === 'hokm' && suitOf(card) === trump ? TRUMP_PTS[rankOf(card)] : PLAIN_PTS[rankOf(card)];
}

// من يكسب الأكلة: trick = [{seat, card}]
export function trickWinner(trick, mode, trump) {
  const led = suitOf(trick[0].card);
  let best = trick[0];
  for (const p of trick.slice(1)) {
    const s = suitOf(p.card), bs = suitOf(best.card);
    if (mode === 'hokm' && s === trump && bs !== trump) best = p;
    else if (s === bs && (s === led || (mode === 'hokm' && s === trump)) && strength(p.card, mode, trump) > strength(best.card, mode, trump)) best = p;
  }
  return best.seat;
}

// الأوراق المسموحة حسب القانون السعودي
export function legalCards(hand, trick, mode, trump, seat) {
  if (!trick.length) return hand.slice();
  const led = suitOf(trick[0].card);
  const same = hand.filter(c => suitOf(c) === led);
  if (same.length) {
    if (mode === 'hokm' && led === trump) {
      // لازم تكبّر في الحكم إذا تقدر
      const top = Math.max(...trick.filter(p => suitOf(p.card) === trump).map(p => strength(p.card, mode, trump)));
      const higher = same.filter(c => strength(c, mode, trump) > top);
      return higher.length ? higher : same;
    }
    return same;
  }
  if (mode !== 'hokm') return hand.slice();
  const trumps = hand.filter(c => suitOf(c) === trump);
  if (!trumps.length) return hand.slice();
  const winner = trickWinner(trick, mode, trump);
  if (seat !== undefined && team(winner) === team(seat)) return hand.slice(); // الخوي ماسك
  const cut = trick.filter(p => suitOf(p.card) === trump);
  if (!cut.length) return trumps; // لازم تدق
  const top = Math.max(...cut.map(p => strength(p.card, mode, trump)));
  const over = trumps.filter(c => strength(c, mode, trump) > top);
  return over.length ? over : hand.slice(); // ما تقدر تكبّر: حر
}

export function isLegal(card, hand, trick, mode, trump, seat) {
  return legalCards(hand, trick, mode, trump, seat).includes(card);
}

// سبب الغلط بالعربي (للتقييد)
export function illegalReason(card, hand, trick, mode, trump, seat) {
  if (!trick.length) return '';
  const led = suitOf(trick[0].card);
  if (suitOf(card) !== led && hand.some(c => suitOf(c) === led)) return 'ما لعب على اللون وهو عنده';
  if (mode === 'hokm' && led === trump && suitOf(card) === trump) return 'ما كبّر في الحكم وهو يقدر';
  if (mode === 'hokm' && suitOf(card) !== trump) return 'ما دق بالحكم وهو عنده';
  return 'ما كبّر على الدقة وهو يقدر';
}

// ---------------- المشاريع ----------------
// تعطي كل المشاريع الممكنة بدون تداخل، بأعلى قيمة
export function findProjects(hand, mode) {
  const cands = [];
  // الأربع من نوع
  for (const r of ['A', 'T', 'K', 'Q', 'J']) {
    const cs = hand.filter(c => rankOf(c) === r);
    if (cs.length === 4) {
      if (r === 'A' && mode === 'sun') cands.push({ type: '400', raw: 400, cards: cs, top: 8 });
      else cands.push({ type: '100', raw: 100, cards: cs, top: SEQ_IDX[r] + 10, four: r });
    }
  }
  // التسلسل
  for (const s of SUITS) {
    const idx = hand.filter(c => suitOf(c) === s).map(c => SEQ_IDX[rankOf(c)]).sort((a, b) => a - b);
    let run = [];
    const flush = () => {
      if (run.length >= 3) {
        const len = Math.min(run.length, 5);
        // نختار أعلى تسلسل (من الأعلى)
        const top = run[run.length - 1];
        const used = run.slice(run.length - len);
        const cards = used.map(i => RANKS.find(r => SEQ_IDX[r] === i) + s);
        const raw = len >= 5 ? 100 : len === 4 ? 50 : 20;
        cands.push({ type: raw === 20 ? 'sira' : String(raw), raw, cards, top });
        // إذا التسلسل طويل (٨) نسمح بسرا ثانية من الباقي
        if (run.length >= 8) {
          const rest = run.slice(0, run.length - len);
          if (rest.length >= 3) cands.push({ type: 'sira', raw: 20, cards: rest.slice(-3).map(i => RANKS.find(r => SEQ_IDX[r] === i) + s), top: rest[rest.length - 1] });
        }
      }
      run = [];
    };
    for (const i of idx) { if (run.length && i !== run[run.length - 1] + 1) flush(); run.push(i); }
    flush();
  }
  // أفضل مجموعة بدون تداخل
  let best = [], bestV = 0;
  const rec = (i, chosen, used, v) => {
    if (v > bestV) { bestV = v; best = chosen.slice(); }
    for (let k = i; k < cands.length; k++) {
      const c = cands[k];
      if (c.cards.some(x => used.has(x))) continue;
      c.cards.forEach(x => used.add(x)); chosen.push(c);
      rec(k + 1, chosen, used, v + c.raw);
      chosen.pop(); c.cards.forEach(x => used.delete(x));
    }
  };
  rec(0, [], new Set(), 0);
  return best.sort((a, b) => b.raw - a.raw);
}

export const PROJ_AR = { sira: 'سرا', 50: 'خمسين', 100: 'مية', 400: 'أربعمية' };

// مقارنة أفضل مشروع لفريقين: يرجع الفريق الفائز أو -1
// declared: [{seat, proj}] ، order: ترتيب اللعب ابتداءً من أول لاعب
export function projectWinner(declared, order) {
  let best = null;
  for (const d of declared) {
    const p = d.proj;
    if (!best) { best = d; continue; }
    const b = best.proj;
    if (p.raw > b.raw || (p.raw === b.raw && p.top > b.top)) best = d;
    else if (p.raw === b.raw && p.top === b.top && order.indexOf(d.seat) < order.indexOf(best.seat)) best = d;
  }
  return best ? team(best.seat) : -1;
}

// ---------------- الحساب ----------------
export const BASE = { sun: 26, hokm: 16 };
export const KABOOT = { sun: 44, hokm: 25 };

export function rawToAbnat(raw, mode) {
  if (mode === 'sun') return Math.round(raw / 5); // ×2 ÷10
  const v = raw / 10;
  return (v % 1 === 0.5) ? Math.floor(v) : Math.round(v); // في الحكم الخمسة تنزل
}

// h: {mode, buyer, mult, gahwa, cardRaw:[a,b], tricks:[a,b], projRaw:[a,b] (للفريق الفائز بالمشاريع فقط), baloot:[a,b], forced:{winner,reason}}
export function scoreHand(h) {
  const b = team(h.buyer), o = 1 - b;
  const out = [0, 0];
  let made = null, kaboot = -1, winner;
  const projAb = [rawToAbnat(h.projRaw[0], h.mode), rawToAbnat(h.projRaw[1], h.mode)];
  const allProj = projAb[0] + projAb[1];
  if (h.forced) {
    // قيد: الفريق اللي له الحق يأخذ الكل
    winner = h.forced.winner;
    out[winner] = (BASE[h.mode] + allProj) * h.mult;
  } else if (h.tricks[0] === 8 || h.tricks[1] === 8) {
    kaboot = h.tricks[0] === 8 ? 0 : 1;
    winner = kaboot;
    out[kaboot] = (KABOOT[h.mode] + allProj) * h.mult;
    made = kaboot === b;
  } else {
    const T = [h.cardRaw[0] + h.projRaw[0], h.cardRaw[1] + h.projRaw[1]];
    made = T[b] > T[o];
    winner = made ? b : o;
    if (h.mult === 1 && made) {
      const a = rawToAbnat(h.cardRaw[b], h.mode);
      out[b] = a + projAb[b];
      out[o] = BASE[h.mode] - a + projAb[o];
    } else {
      out[winner] = (BASE[h.mode] + allProj) * h.mult;
    }
  }
  out[0] += h.baloot[0]; out[1] += h.baloot[1];
  return { add: out, made, kaboot, winner, gahwa: !!h.gahwa };
}
