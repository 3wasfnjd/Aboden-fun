// منطق الجلسة: الصالة، التوزيع، الشراء، الدبل، اللعب، التقييد، الحساب
import * as R from './rules.js';
import { chooseBid, chooseDouble, choosePlay } from './bot.js';

const BOT_NAMES = ['بو سالم', 'بو مشعل', 'بو فيصل', 'بو تركي'];
export const TARGET = 152;
const DBL_NAMES = ['', 'دبل', 'ثري', 'فور', 'قهوة'];
export { DBL_NAMES };

export class Baloot {
  constructor(opt = {}) {
    this.rng = opt.rng || Math.random;
    this.speed = opt.speed || 1; // للاختبارات
    this.seats = [0, 1, 2, 3].map(() => null);
    this.phase = 'lobby';
    this.qaydMode = 'manual'; // manual = التقييد اليدوي ، strict = يمنع الغلط
    this.score = [0, 0];
    this.history = [];
    this.dealer = 3;
    this.events = [];
    this.h = null;
    this.wait = 0; this.after = null; this.botAt = 0;
    this.now = 0;
    this.handNo = 0;
  }

  ev(type, data = {}) { this.events.push({ type, ...data }); }
  later(ms, fn) { this.wait = this.now + ms / this.speed; this.after = fn; }

  // ---------------- الصالة ----------------
  seatOf(pid) { return this.seats.findIndex(s => s && s.pid === pid); }
  humans() { return this.seats.filter(s => s && !s.bot).length; }

  addPlayer(pid, name) {
    name = String(name || 'لاعب').slice(0, 14);
    const cur = this.seatOf(pid);
    if (cur >= 0) { const s = this.seats[cur]; s.name = name; s.away = false; this.ev('back', { seat: cur }); return cur; }
    let i = this.seats.findIndex(s => !s);
    if (i < 0) i = this.seats.findIndex(s => s && s.bot);
    if (i < 0) return -1;
    const wasBot = this.seats[i] && this.seats[i].bot;
    this.seats[i] = { pid, name, bot: false, away: false };
    this.ev('join', { seat: i, name, late: this.phase !== 'lobby' && wasBot });
    return i;
  }

  setAway(pid) {
    const i = this.seatOf(pid);
    if (i < 0) return;
    if (this.phase === 'lobby') { this.seats[i] = null; this.ev('leave', { seat: i }); }
    else { this.seats[i].away = true; this.ev('away', { seat: i }); }
  }

  sit(pid, seat) {
    if (this.phase !== 'lobby' || seat < 0 || seat > 3) return;
    const i = this.seatOf(pid);
    if (i < 0 || i === seat) return;
    [this.seats[i], this.seats[seat]] = [this.seats[seat], this.seats[i]];
  }

  setQayd(mode) { if (this.phase === 'lobby') this.qaydMode = mode === 'strict' ? 'strict' : 'manual'; }

  startMatch() {
    if (this.phase !== 'lobby' && this.phase !== 'matchEnd') return false;
    if (!this.humans()) return false;
    let b = 0;
    for (let i = 0; i < 4; i++) {
      if (!this.seats[i] || this.seats[i].bot) {
        while (this.seats.some(s => s && s.bot && s.name === BOT_NAMES[b]) && b < 3) b++;
        this.seats[i] = { pid: null, name: BOT_NAMES[b++ % 4], bot: true, away: false };
      }
    }
    this.score = [0, 0]; this.history = []; this.handNo = 0;
    this.dealer = Math.floor(this.rng() * 4);
    this.ev('matchStart');
    this.startHand();
    return true;
  }

  home() {
    this.phase = 'lobby'; this.h = null; this.after = null; this.wait = 0;
    this.seats = this.seats.map(s => (s && !s.bot && !s.away ? s : null));
    this.score = [0, 0]; this.history = [];
    this.ev('home');
  }

  isBotSeat(i) { const s = this.seats[i]; return !s || s.bot || s.away; }

  // ---------------- التوزيع والشراء ----------------
  startHand() {
    this.handNo++;
    const deck = R.shuffle(R.newDeck(), this.rng);
    const hands = [[], [], [], []];
    for (let k = 0; k < 5; k++) for (let i = 0; i < 4; i++) hands[(this.dealer + 1 + i) % 4].push(deck.pop());
    this.h = {
      deck, hands, face: deck.pop(), round: 1, turn: R.nextSeat(this.dealer), asked: 0,
      hokmBy: -1, hokm2: null, bids: [], mode: null, trump: null, buyer: -1, bidder: -1,
      mult: 1, gahwa: false, dbl: null, trick: [], tricks: [[], []], tricksWon: [0, 0], cardRaw: [0, 0],
      trickNo: 0, played: new Set(), decl: [null, null, null, null], declFlag: [true, true, true, true],
      projWin: -1, projRaw: [0, 0], baloot: [0, 0], balootSeat: -1, balootSeen: 0, viol: [], lastTrick: null,
      result: null,
    };
    this.phase = 'bid';
    this.ev('deal', { dealer: this.dealer });
  }

  bidPos(seat) { return (seat - this.dealer - 1 + 4) % 4; }

  bidOptions(seat) {
    const h = this.h;
    if (this.phase !== 'bid' || h.turn !== seat) return [];
    if (h.round === 1) {
      const o = ['pass'];
      if (h.hokmBy < 0) o.push('hokm');
      o.push('sun');
      if (this.bidPos(seat) >= 2) o.push('ashkal');
      return o;
    }
    const o = ['pass', 'sun'];
    if (!h.hokm2) o.push('hokm2');
    return o;
  }

  bid(seat, v, suit) {
    const h = this.h;
    if (!this.bidOptions(seat).includes(v)) return false;
    if (v === 'hokm2' && (!R.SUITS.includes(suit) || suit === R.suitOf(h.face))) return false;
    h.bids.push({ seat, v, suit, round: h.round });
    this.ev('bid', { seat, v, suit });
    if (v === 'sun') return this.contract('sun', null, seat, seat), true;
    if (v === 'ashkal') return this.contract('sun', null, seat, (seat + 2) % 4), true;
    if (v === 'hokm') h.hokmBy = seat;
    if (v === 'hokm2') h.hokm2 = { seat, suit };
    h.asked++;
    h.turn = R.nextSeat(h.turn);
    if (h.asked >= 4) {
      if (h.round === 1 && h.hokmBy >= 0) return this.contract('hokm', R.suitOf(h.face), h.hokmBy, h.hokmBy), true;
      if (h.round === 2 && h.hokm2) return this.contract('hokm', h.hokm2.suit, h.hokm2.seat, h.hokm2.seat), true;
      if (h.round === 1) { h.round = 2; h.asked = 0; h.turn = R.nextSeat(this.dealer); this.ev('round2'); }
      else {
        this.phase = 'redeal';
        this.ev('redeal');
        this.later(2200, () => { this.dealer = R.nextSeat(this.dealer); this.startHand(); });
      }
    }
    return true;
  }

  contract(mode, trump, bidder, taker) {
    const h = this.h;
    h.mode = mode; h.trump = trump; h.bidder = bidder; h.buyer = taker;
    // إكمال التوزيع
    h.hands[taker].push(h.face);
    for (let i = 0; i < 4; i++) {
      const s = (this.dealer + 1 + i) % 4;
      const n = s === taker ? 2 : 3;
      for (let k = 0; k < n; k++) h.hands[s].push(h.deck.pop());
    }
    if (mode === 'hokm') {
      for (let s = 0; s < 4; s++) if (h.hands[s].includes('K' + trump) && h.hands[s].includes('Q' + trump)) h.balootSeat = s;
    }
    this.phase = 'contract';
    this.ev('contract', { mode, trump, bidder, taker, ashkal: bidder !== taker });
    this.later(1800, () => this.startDouble());
  }

  canDoubleSun() {
    const b = R.team(this.h.buyer);
    return this.score[b] > 100 && this.score[1 - b] <= 100;
  }

  startDouble() {
    const h = this.h;
    if (h.mode === 'hokm' || this.canDoubleSun()) {
      const o1 = R.nextSeat(h.buyer);
      h.dbl = { level: 0, ask: [o1, (o1 + 2) % 4], doubler: -1, deadline: this.now + 25000 / this.speed };
      this.phase = 'double';
      this.ev('dblAsk', { level: 1 });
    } else this.startPlay();
  }

  // من يقرر الآن في الدبل
  dblTurn() {
    const d = this.h && this.h.dbl;
    if (this.phase !== 'double' || !d) return [];
    if (d.level === 0) return d.ask.slice();
    if (d.level === 1 || d.level === 3) return [this.h.buyer];
    if (d.level === 2) return [d.doubler];
    return [];
  }

  double(seat, yes) {
    const h = this.h, d = h.dbl;
    if (!this.dblTurn().includes(seat)) return false;
    if (!yes) {
      if (d.level === 0) {
        d.ask = d.ask.filter(s => s !== seat);
        if (d.ask.length) return true;
      }
      this.ev('dblNo', { seat });
      this.startPlay();
      return true;
    }
    d.level++;
    if (d.level === 1) d.doubler = seat;
    if (d.level === 4) { h.gahwa = true; h.mult = 4; }
    else h.mult = d.level + 1;
    d.deadline = this.now + 25000 / this.speed;
    this.ev('dbl', { seat, level: d.level, name: DBL_NAMES[d.level] });
    if (d.level >= 4) this.later(1500, () => this.startPlay());
    return true;
  }

  startPlay() {
    const h = this.h;
    h.dbl = null;
    this.phase = 'play';
    h.turn = R.nextSeat(this.dealer);
    this.ev('playStart');
  }

  // ---------------- اللعب ----------------
  legalFor(seat) {
    const h = this.h;
    if (!h || this.phase !== 'play' || h.turn !== seat) return [];
    return R.legalCards(h.hands[seat], h.trick, h.mode, h.trump, seat);
  }

  projectsFor(seat) {
    const h = this.h;
    if (!h || !h.mode || h.trickNo > 0 || h.trick.some(p => p.seat === seat)) return [];
    return R.findProjects(h.hands[seat], h.mode);
  }

  setDeclare(seat, on) { if (this.h) this.h.declFlag[seat] = !!on; }

  play(seat, card) {
    const h = this.h;
    if (this.phase !== 'play' || h.turn !== seat || !h.hands[seat].includes(card)) return false;
    const legal = R.isLegal(card, h.hands[seat], h.trick, h.mode, h.trump, seat);
    if (!legal) {
      if (this.qaydMode === 'strict' || this.isBotSeat(seat)) return false;
      h.viol.push({ seat, trickNo: h.trickNo, card, reason: R.illegalReason(card, h.hands[seat], h.trick, h.mode, h.trump, seat), caught: false });
    }
    // المشاريع تنعلن مع أول ورقة
    if (h.trickNo === 0) {
      const pr = R.findProjects(h.hands[seat], h.mode);
      if (pr.length && h.declFlag[seat]) { h.decl[seat] = pr; this.ev('proj', { seat, list: pr.map(p => p.type) }); }
    }
    h.hands[seat] = h.hands[seat].filter(c => c !== card);
    h.trick.push({ seat, card });
    h.played.add(card);
    this.ev('card', { seat, card });
    // البلوت
    if (h.mode === 'hokm' && seat === h.balootSeat && (card === 'K' + h.trump || card === 'Q' + h.trump)) {
      h.balootSeen++;
      if (h.balootSeen === 2) { h.baloot[R.team(seat)] += 2; this.ev('baloot', { seat }); }
    }
    if (h.trick.length < 4) { h.turn = R.nextSeat(seat); return true; }
    const w = R.trickWinner(h.trick, h.mode, h.trump);
    this.phase = 'trickEnd';
    h.turn = -1;
    this.later(1500, () => this.collect(w));
    this.botQaydCheck();
    return true;
  }

  collect(w) {
    const h = this.h;
    const t = R.team(w);
    let pts = h.trick.reduce((a, p) => a + R.points(p.card, h.mode, h.trump), 0);
    h.trickNo++;
    if (h.trickNo === 8) pts += 10;
    h.cardRaw[t] += pts;
    h.tricksWon[t]++;
    h.tricks[t].push(h.trick.map(p => p.card));
    h.lastTrick = { cards: h.trick.slice(), winner: w };
    h.trick = [];
    this.ev('collect', { winner: w, pts });
    if (h.trickNo === 1) this.revealProjects();
    if (h.trickNo === 8) return this.endHand(null);
    this.phase = 'play';
    h.turn = w;
  }

  revealProjects() {
    const h = this.h;
    const declared = [];
    h.decl.forEach((list, seat) => { if (list) declared.push({ seat, proj: list[0] }); });
    if (!declared.length) return;
    const order = [0, 1, 2, 3].map(i => (this.dealer + 1 + i) % 4);
    const wt = R.projectWinner(declared, order);
    h.projWin = wt;
    h.decl.forEach((list, seat) => { if (list && R.team(seat) === wt) h.projRaw[wt] += list.reduce((a, p) => a + p.raw, 0); });
    this.ev('projReveal', { team: wt, items: h.decl.map((l, s) => (l ? { seat: s, list: l.map(p => p.type) } : null)).filter(Boolean) });
  }

  // ---------------- التقييد ----------------
  canQayd(seat) {
    return this.qaydMode === 'manual' && (this.phase === 'play' || this.phase === 'trickEnd') && !!this.h;
  }

  qayd(seat) {
    if (!this.canQayd(seat)) return false;
    const h = this.h;
    const v = h.viol.find(x => R.team(x.seat) !== R.team(seat));
    if (v) {
      v.caught = true;
      this.ev('qayd', { seat, ok: true, offender: v.seat, reason: v.reason, card: v.card });
      this.endHand({ winner: R.team(seat), reason: 'قيد', offender: v.seat, by: seat });
    } else {
      this.ev('qayd', { seat, ok: false });
      this.endHand({ winner: 1 - R.team(seat), reason: 'قيد غلط', by: seat });
    }
    return true;
  }

  revealProjectsIfPending() { if (this.h.projWin === -1) this.revealProjects(); }

  botQaydCheck() {
    const h = this.h;
    if (this.qaydMode !== 'manual') return;
    const v = h.viol.find(x => !x.caught && !x.seen);
    if (!v) return;
    v.seen = true;
    const bots = [0, 1, 2, 3].filter(s => this.isBotSeat(s) && R.team(s) !== R.team(v.seat));
    if (bots.length && this.rng() < 0.85) {
      this.later(900, () => this.qayd(bots[0]));
    }
  }

  // ---------------- نهاية الصكة ----------------
  endHand(forced) {
    const h = this.h;
    if (forced && h.trickNo === 0) this.revealProjectsIfPending();
    const res = R.scoreHand({
      mode: h.mode, buyer: h.buyer, mult: h.mult, gahwa: h.gahwa, cardRaw: h.cardRaw, tricks: h.tricksWon,
      projRaw: h.projRaw, baloot: h.baloot, forced,
    });
    this.score[0] += res.add[0]; this.score[1] += res.add[1];
    h.result = { ...res, forced, mode: h.mode, trump: h.trump, buyer: h.buyer, mult: h.mult, cardRaw: h.cardRaw.slice(), projRaw: h.projRaw.slice() };
    this.history.push({ add: res.add.slice(), mode: h.mode, buyer: h.buyer, mult: h.mult, label: this.resultLabel(h.result) });
    this.phase = 'handEnd';
    this.ev('handEnd', { result: h.result });
    let winner = -1;
    if (h.gahwa) winner = res.winner;
    else if (this.score[0] >= TARGET || this.score[1] >= TARGET) {
      if (this.score[0] !== this.score[1]) winner = this.score[0] > this.score[1] ? 0 : 1;
    }
    this.later(7000, () => {
      if (winner >= 0) { this.phase = 'matchEnd'; this.matchWinner = winner; this.ev('matchEnd', { winner }); }
      else { this.dealer = R.nextSeat(this.dealer); this.startHand(); }
    });
  }

  resultLabel(r) {
    if (r.forced) return r.forced.reason;
    if (r.kaboot >= 0) return 'كبوت';
    if (r.gahwa) return 'قهوة';
    if (r.mult > 1) return DBL_NAMES[r.mult - 1] || 'دبل';
    return r.made ? 'ماشية' : 'خسرانة';
  }

  // ---------------- الوقت والآلي ----------------
  tick(now) {
    this.now = now;
    if (this.after && now >= this.wait) { const f = this.after; this.after = null; f(); return; }
    if (this.after) return;
    const h = this.h;
    if (!h) return;
    let actor = -1;
    if (this.phase === 'bid') actor = h.turn;
    else if (this.phase === 'play') actor = h.turn;
    else if (this.phase === 'double') {
      const t = this.dblTurn();
      const bot = t.find(s => this.isBotSeat(s));
      actor = bot !== undefined ? bot : -1;
      if (actor < 0 && h.dbl && now > h.dbl.deadline) { this.double(t[0], false); return; }
    }
    if (actor < 0 || !this.isBotSeat(actor)) { this.botAt = 0; return; }
    if (!this.botAt) { this.botAt = now + (650 + this.rng() * 600) / this.speed; return; }
    if (now < this.botAt) return;
    this.botAt = 0;
    this.botAct(actor);
  }

  botAct(seat) {
    const h = this.h;
    if (this.phase === 'bid') {
      const opts = this.bidOptions(seat);
      const b = chooseBid(h.hands[seat], h.face, h.round, opts, this.rng);
      if (!this.bid(seat, b.v, b.suit)) this.bid(seat, 'pass');
    } else if (this.phase === 'double') {
      const lvl = h.dbl.level + 1;
      const my = this.score[R.team(seat)], op = this.score[1 - R.team(seat)];
      this.double(seat, chooseDouble(h.hands[seat], h.mode, h.trump, lvl, my, op, this.rng));
    } else if (this.phase === 'play') {
      const card = choosePlay({ hand: h.hands[seat], trick: h.trick, mode: h.mode, trump: h.trump, seat, played: h.played, buyer: h.buyer });
      this.play(seat, card);
    }
  }

  // ---------------- العرض ----------------
  seatInfo() {
    return this.seats.map((s, i) => (s ? { name: s.name, bot: !!s.bot, away: !!s.away, team: R.team(i) } : null));
  }

  contractInfo() {
    const h = this.h;
    if (!h || !h.mode) return null;
    return { mode: h.mode, trump: h.trump, buyer: h.buyer, bidder: h.bidder, mult: h.mult, gahwa: h.gahwa };
  }

  sortHand(hand) {
    const h = this.h;
    const order = ['S', 'H', 'C', 'D'];
    const mode = h && h.mode ? h.mode : 'sun';
    return hand.slice().sort((a, b) => {
      const sa = order.indexOf(R.suitOf(a)), sb = order.indexOf(R.suitOf(b));
      if (sa !== sb) return sa - sb;
      return R.strength(b, mode, h && h.trump) - R.strength(a, mode, h && h.trump);
    });
  }

  viewFor(pid) {
    const seat = this.seatOf(pid);
    const base = { phase: this.phase, seat, seats: this.seatInfo(), score: this.score, qaydMode: this.qaydMode, target: TARGET };
    if (seat < 0) return { ...base, full: true };
    const h = this.h;
    if (!h || this.phase === 'lobby') return base;
    const v = {
      ...base,
      dealer: this.dealer,
      hand: this.sortHand(h.hands[seat]),
      face: h.mode ? null : h.face,
      round: h.round,
      turn: h.turn,
      bidOpts: this.bidOptions(seat),
      faceSuit: R.suitOf(h.face),
      contract: this.contractInfo(),
      dblOpts: this.dblTurn().includes(seat) ? { level: h.dbl.level + 1, name: DBL_NAMES[h.dbl.level + 1] } : null,
      legal: this.phase === 'play' && h.turn === seat ? (this.qaydMode === 'strict' ? this.legalFor(seat) : h.hands[seat].slice()) : [],
      projects: this.phase === 'play' ? this.projectsFor(seat).map(p => p.type) : [],
      declare: h.declFlag[seat],
      canQayd: this.canQayd(seat),
      trick: h.trick,
      trickNo: h.trickNo,
      result: this.phase === 'handEnd' ? h.result : null,
      matchWinner: this.phase === 'matchEnd' ? this.matchWinner : -1,
      bids: h.bids.filter(b => b.round === h.round),
    };
    return v;
  }
}
