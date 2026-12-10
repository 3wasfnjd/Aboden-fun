// لاعب آلي للبلوت — قرارات معقولة بدون غش (يشوف ورقه والأرض بس)
import { suitOf, rankOf, strength, points, legalCards, trickWinner, team, SUITS, RANKS } from './rules.js';

const has = (hand, c) => hand.includes(c);

function sunValue(cards) {
  let v = 0;
  for (const s of SUITS) {
    const cs = cards.filter(c => suitOf(c) === s).map(rankOf);
    if (cs.includes('A')) { v += 10; if (cs.includes('T')) v += 6; if (cs.includes('K')) v += 2; }
    else if (cs.includes('T') && cs.length >= 3) v += 3;
    if (cs.length >= 4) v += 2;
  }
  return v;
}

function hokmValue(cards, trump) {
  let v = 0;
  const tr = cards.filter(c => suitOf(c) === trump).map(rankOf);
  if (tr.includes('J')) v += 11;
  if (tr.includes('9')) v += 8;
  if (tr.includes('A')) v += 5;
  if (tr.includes('T')) v += 3;
  v += tr.length * 3;
  for (const s of SUITS) if (s !== trump && cards.some(c => c === 'A' + s)) v += 4;
  return v;
}

// round: 1 أو 2 ، face: الورقة المكشوفة ، opts: الخيارات المتاحة
export function chooseBid(hand, face, round, opts, rng = Math.random) {
  const withFace = hand.concat([face]);
  const sun = sunValue(withFace);
  const jitter = (rng() - 0.5) * 3;
  if (opts.includes('sun') && sun + jitter >= 23) return { v: 'sun' };
  if (round === 1) {
    if (opts.includes('hokm') && hokmValue(withFace, suitOf(face)) + jitter >= 21) return { v: 'hokm' };
    return { v: 'pass' };
  }
  if (opts.includes('hokm2')) {
    let best = null, bv = 0;
    for (const s of SUITS) {
      if (s === suitOf(face)) continue;
      const v = hokmValue(withFace, s);
      if (v > bv) { bv = v; best = s; }
    }
    if (best && bv + jitter >= 22) return { v: 'hokm2', suit: best };
  }
  return { v: 'pass' };
}

export function chooseDouble(hand, mode, trump, level, myScore, oppScore, rng = Math.random) {
  if (mode !== 'hokm') return false;
  const v = hokmValue(hand, trump);
  if (level === 1) return v >= 26 + rng() * 4; // دبل
  if (level === 2) return v >= 30; // ثري (المشتري)
  if (level === 3) return v >= 34; // فور
  if (level === 4) return v >= 38 && oppScore > myScore + 60; // قهوة
  return false;
}

// الأوراق اللي ما انلعبت ولا عندي
function unseen(hand, played) {
  const all = [];
  for (const s of SUITS) for (const r of RANKS) all.push(r + s);
  return all.filter(c => !hand.includes(c) && !played.has(c));
}

// هل هذي الورقة أقوى شي باقي في لونها؟
function isBoss(card, hand, played, mode, trump) {
  const s = suitOf(card);
  const st = strength(card, mode, trump);
  return !unseen(hand, played).some(c => suitOf(c) === s && strength(c, mode, trump) > st);
}

export function choosePlay(ctx) {
  const { hand, trick, mode, trump, seat, played, buyer } = ctx;
  const legal = legalCards(hand, trick, mode, trump, seat);
  if (legal.length === 1) return legal[0];
  const P = c => points(c, mode, trump);
  const S = c => strength(c, mode, trump);
  const low = arr => arr.slice().sort((a, b) => P(a) - P(b) || S(a) - S(b))[0];
  const high = arr => arr.slice().sort((a, b) => S(b) - S(a))[0];

  if (!trick.length) {
    // البداية
    if (mode === 'hokm' && team(buyer) === team(seat)) {
      const tr = legal.filter(c => suitOf(c) === trump);
      const oppTrumps = unseen(hand, played).filter(c => suitOf(c) === trump).length;
      if (tr.length && oppTrumps > 0 && isBoss(high(tr), hand, played, mode, trump)) return high(tr);
    }
    const bosses = legal.filter(c => (mode !== 'hokm' || suitOf(c) !== trump) && isBoss(c, hand, played, mode, trump) && P(c) >= 10);
    if (bosses.length) return high(bosses);
    const nonTrump = legal.filter(c => mode !== 'hokm' || suitOf(c) !== trump);
    // لا تفتح بالعشرة بدون الإكة
    const safe = nonTrump.filter(c => rankOf(c) !== 'T');
    return low(safe.length ? safe : nonTrump.length ? nonTrump : legal);
  }

  const cur = trickWinner(trick, mode, trump);
  const curCard = trick.find(p => p.seat === cur).card;
  const last = trick.length === 3;
  const partnerWins = team(cur) === team(seat);
  const beats = c => {
    const t2 = trick.concat([{ seat, card: c }]);
    return trickWinner(t2, mode, trump) === seat;
  };

  if (partnerWins) {
    const safeWin = last || isBoss(curCard, hand, played, mode, trump);
    if (safeWin) {
      // نعطي الخوي أبناط (بدون ما نضيّع ورق الحكم القوي)
      const give = legal.filter(c => !(mode === 'hokm' && suitOf(c) === trump && P(c) >= 10));
      const pool = give.length ? give : legal;
      return pool.slice().sort((a, b) => P(b) - P(a) || S(a) - S(b))[0];
    }
    return low(legal);
  }
  const winners = legal.filter(beats);
  if (winners.length) {
    const trickPts = trick.reduce((a, p) => a + P(p.card), 0);
    if (last) return winners.slice().sort((a, b) => S(a) - S(b))[0];
    const boss = winners.filter(c => isBoss(c, hand, played, mode, trump));
    if (boss.length) return boss.slice().sort((a, b) => S(a) - S(b))[0];
    // نقطع بأرخص حكم إذا الأكلة فيها أبناط
    const cheap = winners.slice().sort((a, b) => S(a) - S(b))[0];
    if (mode === 'hokm' && suitOf(cheap) === trump && trickPts < 10 && P(cheap) >= 10) return low(legal);
    return cheap;
  }
  return low(legal);
}
