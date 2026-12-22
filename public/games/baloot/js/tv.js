import { Baloot, TARGET, DBL_NAMES } from './game.js';
import * as net from './net.js?h=5';
import * as R from './rules.js';
import { cardHTML, backHTML, suitSvg, RED } from './cards.js';
import * as snd from './audio.js';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { tvJoinBadge } from '../../shared/joinbadge.js';
const POS_BALOOT = { right: '26px', bottom: '26px' }; // مكان رمز الغرفة وقت اللعب

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR_NUM = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const VEC = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const BID_AR = { pass: 'بَس', hokm: 'حكم', sun: 'صن', ashkal: 'أشكال', hokm2: 'حكم' };
const PROJ_AR = { sira: 'سرا', 50: 'خمسين', 100: 'مية', 400: 'أربعمية' };
let g, host, scale = 1, sent = new Map(), annT = 0, bubbleT = [0, 0, 0, 0];

function fit() {
  scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('stage').style.transform = `translate(-50%,-50%) scale(${scale})`;
}

const seatName = i => (g.seats[i] ? g.seats[i].name : '');
const teamNames = t => [t, t + 2].map(seatName).filter(Boolean).join(' و ');

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit(); addEventListener('resize', fit);
  snd.unlock();
  addEventListener('pointerdown', () => snd.unlock());
  addEventListener('keydown', () => snd.unlock());
  setInterval(() => $('tvTapAudio').classList.toggle('hidden', snd.ready() || !g || g.phase === 'lobby'), 800);
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);

  g = new Baloot();
  window.__game = g;
  window.__cardHTML = (c) => cardHTML(c, '').replace('class="pc ', 'style="--cw:200px" class="pc ');
  tvHome($('stage'), () => g.phase !== 'lobby', () => { g.home(); }, 'bottom');
  $('netStatus').textContent = 'جاري تجهيز المجلس…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) {
    try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; }
  }
  if (!host) $('netStatus').textContent = '⚠️ ما قدرنا نفتح المجلس. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')';
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'المجلس جاهز ✓';
    const base = location.origin + location.pathname;
    const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
    $('roomCode').textContent = host.code;
    tvJoinBadge($('stage'), host.code, url, () => g.phase !== 'lobby', POS_BALOOT);
    $('joinUrl').textContent = base.replace(/^https?:\/\//, '');
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }
    catch (e) { $('qr').textContent = 'افتح الرابط واكتب الرمز'; }
    host.on('connect', (pid, m) => { if (g.addPlayer(pid, m.name) < 0) host.send(pid, { t: 'full' }); sent.delete(pid); });
    host.on('close', pid => { g.setAway(pid); sent.delete(pid); });
    host.on('data', (pid, m) => onMsg(pid, m));
  }
  addEventListener('keydown', e => {
    if (document.querySelector('.hb-ov')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      if (g.phase === 'lobby' || g.phase === 'matchEnd') g.startMatch();
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && g.phase === 'lobby') {
      g.setQayd(g.qaydMode === 'manual' ? 'strict' : 'manual');
    }
  });
  const frame = now => {
    g.tick(now);
    g.events.splice(0).forEach(onEvent);
    render();
    if (host) broadcast();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function onMsg(pid, m) {
  if (!m) return;
  const seat = g.seatOf(pid);
  switch (m.t) {
    case 'sit': g.sit(pid, m.seat); break;
    case 'qaydMode': g.setQayd(m.mode); break;
    case 'start': g.startMatch(); break;
    case 'again': if (g.phase === 'matchEnd') g.startMatch(); break;
    case 'home': g.home(); break;
    case 'bid': if (seat >= 0) g.bid(seat, m.v, m.suit); break;
    case 'dbl': if (seat >= 0) g.double(seat, !!m.yes); break;
    case 'play': if (seat >= 0) g.play(seat, m.card); break;
    case 'decl': if (seat >= 0) g.setDeclare(seat, m.on); break;
    case 'qayd': if (seat >= 0) g.qayd(seat); break;
  }
}

let lastSend = 0;
function broadcast() {
  const now = performance.now();
  if (now - lastSend < 80) return;
  lastSend = now;
  for (const s of g.seats) {
    if (!s || s.bot || s.away || !s.pid) continue;
    const v = JSON.stringify(g.viewFor(s.pid));
    if (sent.get(s.pid) !== v) { sent.set(s.pid, v); host.send(s.pid, { t: 'view', v: JSON.parse(v) }); }
  }
}

// ---------------- إعلانات وفقاعات ----------------
function announce(text, sub = '', red = false, ms = 1900) {
  const a = $('announce');
  $('anText').innerHTML = text; $('anSub').innerHTML = sub;
  a.classList.remove('hidden', 'show', 'red'); void a.offsetWidth;
  a.classList.add('show'); if (red) a.classList.add('red');
  clearTimeout(annT); annT = setTimeout(() => a.classList.add('hidden'), ms);
}

function bubble(seat, html, strong = false, ms = 2200) {
  const el = document.querySelector(`.seat.s${seat}`);
  if (!el) return;
  el.querySelectorAll('.bubble').forEach(b => b.remove());
  const b = document.createElement('div');
  b.className = 'bubble' + (strong ? ' strong' : '');
  b.innerHTML = html;
  el.appendChild(b);
  clearTimeout(bubbleT[seat]); bubbleT[seat] = setTimeout(() => b.remove(), ms);
}

const suitTag = s => `<span class="${RED[s] ? 'red-s' : 'blk-s'}">${suitSvg(s)}</span>`;

function onEvent(e) {
  switch (e.type) {
    case 'join': snd.tick(); if (e.late) bubble(e.seat, 'دخل مكان الآلي', false, 3000); break;
    case 'matchStart': trickClear(true); break;
    case 'deal': trickClear(true); snd.shuffle(); setTimeout(() => snd.deal(10), 800); $('faceCard').innerHTML = cardHTML(g.h.face); break;
    case 'bid': {
      const strong = e.v !== 'pass';
      bubble(e.seat, BID_AR[e.v] + (e.v === 'hokm2' ? ' ' + suitTag(e.suit) : ''), strong);
      strong ? snd.chime(0.8) : snd.tick();
      break;
    }
    case 'round2': announce('ثاني', 'الدور الثاني من الشراء', false, 1500); break;
    case 'redeal': announce('تُعاد', 'محد اشترى… يوزّع اللي بعده', false, 2000); snd.shuffle(); break;
    case 'contract': {
      const m = e.mode === 'sun' ? (e.ashkal ? 'أشكال' : 'صن') : `حكم ${suitTag(e.trump)}`;
      const sub = e.ashkal ? `${esc(seatName(e.bidder))} اشترى صن لخويّه ${esc(seatName(e.taker))}` : `اشتراها ${esc(seatName(e.taker))}`;
      announce(m, sub, false, 2000); snd.chime(1); snd.deal(12);
      break;
    }
    case 'dbl': announce(e.name, `${esc(seatName(e.seat))} ${e.level === 4 ? '— اللي يكسب ياخذ الصكة كلها' : '— الحساب ×' + AR_NUM(e.level + 1)}`, true, 2200); snd.knock(e.level >= 4 ? 3 : 2); break;
    case 'card': snd.card(); break;
    case 'proj': bubble(e.seat, e.list.map(t => PROJ_AR[t]).join(' + '), true, 2600); snd.chime(1.2); break;
    case 'projReveal': {
      const items = e.items.filter(x => R.team(x.seat) === e.team).map(x => x.list.map(t => PROJ_AR[t]).join(' + ')).join('، ');
      announce('المشاريع', `لفريق ${esc(teamNames(e.team))}: ${items}`, false, 2200); snd.chime(1.4);
      break;
    }
    case 'baloot': announce('بلوت', esc(seatName(e.seat)), false, 1600); snd.chime(1.6); break;
    case 'collect': trickCollect(e.winner); snd.sweep(); break;
    case 'qayd':
      if (e.ok) announce('قيد!', `${esc(seatName(e.offender))} ${esc(e.reason)}`, true, 3200);
      else announce('قيد غلط', `${esc(seatName(e.seat))} قيّد بدون غلط — الجولة للخصم`, true, 3200);
      snd.knock(3);
      break;
    case 'handEnd': setTimeout(() => showResult(e.result), 900); break;
    case 'matchEnd': showFinal(e.winner); break;
    case 'home': trickClear(true); break;
  }
}

// ---------------- الأكلة ----------------
const trickEls = new Map();
function trickPos(seat, far) {
  const [vx, vy] = VEC[seat];
  return far ? [vx * 760, vy * 470] : [vx * 118, vy * 104];
}
function trickSync() {
  const h = g.h;
  const box = $('trick');
  if (!h) return;
  for (const p of h.trick) {
    if (trickEls.has(p.card)) continue;
    const wrap = document.createElement('div');
    wrap.innerHTML = cardHTML(p.card);
    const el = wrap.firstChild;
    const [fx, fy] = trickPos(p.seat, true);
    const rot = (Math.random() - 0.5) * 14;
    el.style.transform = `translate(${fx - 75}px,${fy - 106}px) rotate(${rot * 3}deg) scale(.7)`;
    el.style.zIndex = trickEls.size + 1;
    box.appendChild(el);
    trickEls.set(p.card, el);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const [x, y] = trickPos(p.seat, false);
      el.style.transform = `translate(${x - 75}px,${y - 106}px) rotate(${rot}deg)`;
    }));
  }
}
function trickCollect(winner) {
  const [vx, vy] = VEC[winner];
  for (const [c, el] of trickEls) {
    el.style.transition = 'transform .6s ease-in, opacity .6s ease-in';
    el.style.transform = `translate(${vx * 760 - 75}px,${vy * 470 - 106}px) scale(.5) rotate(${vx * 40}deg)`;
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 650);
  }
  trickEls.clear();
}
function trickClear() { for (const el of trickEls.values()) el.remove(); trickEls.clear(); $('trick').innerHTML = ''; }

// ---------------- الرسم ----------------
let lastSig = '';
function render() {
  const lobby = g.phase === 'lobby';
  $('lobby').classList.toggle('hidden', !lobby);
  $('table').classList.toggle('hidden', lobby);
  if (lobby) { renderLobby(); return; }
  const h = g.h;
  trickSync();
  const sig = JSON.stringify([g.phase, g.seats, h && h.turn, h && h.hands.map(x => x.length), h && h.buyer, h && h.mode, h && h.mult, g.dealer, g.score, g.history.length, h && h.lastTrick && h.lastTrick.cards]);
  if (sig === lastSig) return;
  lastSig = sig;
  renderSeats();
  $('faceWrap').classList.toggle('hidden', !(h && !h.mode && (g.phase === 'bid')));
  renderContract();
  renderSheet();
  renderLastTrick();
  $('handEnd').classList.toggle('hidden', g.phase !== 'handEnd' || !resultShown);
  $('matchEnd').classList.toggle('hidden', g.phase !== 'matchEnd');
  if (g.phase !== 'handEnd') resultShown = false;
}

function renderLobby() {
  const sig = JSON.stringify([g.seats, g.qaydMode]);
  if (sig === lastSig) return;
  lastSig = sig;
  document.querySelectorAll('.mt-seat').forEach(el => {
    const i = +el.dataset.seat, s = g.seats[i];
    el.className = `mt-seat ms${i} t${i % 2}` + (s ? ' on' : '');
    el.textContent = s ? s.name : 'آلي';
  });
  $('optQayd').textContent = g.qaydMode === 'manual' ? 'التقييد: يدوي (اللي يغلط ينقيّد) ◂▸' : 'التقييد: مقفول (الجوال يمنع الغلط) ◂▸';
  const n = g.humans();
  $('lobbyHint').innerHTML = !n ? 'بانتظار أول لاعب…' : `${AR_NUM(n)} لاعب داخل${n < 4 ? ` — والباقي يكمّلهم <b>لاعب آلي</b>` : ''}<br>اضغطوا «ابدأ» من الجوال أو OK بالريموت`;
}

function renderSeats() {
  const h = g.h;
  const box = $('seats');
  const keep = {};
  box.querySelectorAll('.bubble').forEach(b => { keep[b.parentElement.dataset.seat] = b; });
  box.innerHTML = [0, 1, 2, 3].map(i => {
    const s = g.seats[i] || { name: '', bot: true };
    const n = h ? h.hands[i].length : 0;
    const turn = h && h.turn === i && (g.phase === 'play' || g.phase === 'bid');
    const dblTurn = g.phase === 'double' && g.dblTurn().includes(i);
    const backs = Array.from({ length: n }, () => backHTML()).join('');
    return `<div class="seat s${i} t${i % 2}${turn || dblTurn ? ' turn' : ''}${s.away ? ' away' : ''}" data-seat="${i}">
      <div class="backs">${backs}</div>
      <div class="plate"><div class="team-bar"></div>
        ${g.dealer === i ? '<div class="badge-dealer" title="الموزّع">م</div>' : ''}
        ${h && h.buyer === i && h.mode ? '<div class="badge-buyer">المشتري</div>' : ''}
        <div class="nm">${esc(s.name)}</div><div class="tg">${s.bot ? 'لاعب آلي' : s.away ? 'منقطع — الآلي يلعب عنه' : i % 2 ? 'الفريق الثاني' : 'الفريق الأول'}</div></div>
    </div>`;
  }).join('');
  for (const k in keep) { const el = box.querySelector(`.seat.s${k}`); if (el) el.appendChild(keep[k]); }
}

function renderContract() {
  const c = g.contractInfo();
  const el = $('contract');
  if (!c) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.className = 'contract-badge lux-panel';
  el.innerHTML = `<div class="cb-mode">${c.mode === 'sun' ? 'صن' : 'حكم ' + suitTag(c.trump)}</div>
    <div class="cb-by">المشتري: ${esc(seatName(c.buyer))}</div>${c.mult > 1 ? `<div class="cb-mult">${c.gahwa ? 'قهوة' : DBL_NAMES[c.mult - 1]}</div>` : ''}`;
}

function renderSheet() {
  $('shT0').textContent = teamNames(0) || 'الفريق الأول';
  $('shT1').textContent = teamNames(1) || 'الفريق الثاني';
  $('shS0').textContent = AR_NUM(g.score[0]);
  $('shS1').textContent = AR_NUM(g.score[1]);
  $('shRows').innerHTML = g.history.slice(-9).map(r =>
    `<div class="sh-row"><span>${r.add[0] ? AR_NUM(r.add[0]) : '—'}</span><span>${r.add[1] ? AR_NUM(r.add[1]) : '—'}<em class="lbl">${esc(r.label)}</em></span></div>`).join('');
}

function renderLastTrick() {
  const h = g.h, el = $('lastTrick');
  if (!h || !h.lastTrick || g.phase === 'handEnd') { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML = '<span class="lt-l">آخر أكلة:</span>' + h.lastTrick.cards.map(p => cardHTML(p.card)).join('');
}

let resultShown = false;
function showResult(r) {
  if (g.phase !== 'handEnd') return;
  resultShown = true;
  const b = R.team(r.buyer);
  const label = r.forced ? r.forced.reason : r.kaboot >= 0 ? 'كبوت' : r.made ? 'ماشية' : 'خسرانة';
  $('rLabel').textContent = label;
  $('rLabel').className = 'r-label' + (r.made || r.forced ? '' : ' bad');
  const mode = r.mode === 'sun' ? 'صن' : 'حكم';
  $('rSub').innerHTML = r.forced
    ? (r.forced.offender !== undefined ? `${esc(seatName(r.forced.offender))} انقيّد — الجولة كاملة للخصم` : `${esc(seatName(r.forced.by))} قيّد بالغلط`)
    : `${mode}${r.mult > 1 ? ' — ' + (r.gahwa ? 'قهوة' : DBL_NAMES[r.mult - 1]) : ''} · المشتري ${esc(seatName(r.buyer))}`;
  const ab = t => R.rawToAbnat(r.cardRaw[t], r.mode);
  const pj = t => R.rawToAbnat(r.projRaw[t], r.mode);
  const bl = g.h.baloot;
  const rows = [];
  if (!r.forced) rows.push(['الأكلات (بنط)', AR_NUM(r.cardRaw[0]), AR_NUM(r.cardRaw[1])]);
  if (r.projRaw[0] || r.projRaw[1]) rows.push(['المشاريع', AR_NUM(pj(0)), AR_NUM(pj(1))]);
  if (bl[0] || bl[1]) rows.push(['بلوت', AR_NUM(bl[0]), AR_NUM(bl[1])]);
  $('rTable').innerHTML = `<tr><th></th><th class="t0h">${esc(teamNames(0))}</th><th class="t1h">${esc(teamNames(1))}</th></tr>` +
    rows.map(x => `<tr><td>${x[0]}</td><td>${x[1]}</td><td>${x[2]}</td></tr>`).join('') +
    `<tr class="tot"><td>الحساب</td><td>${AR_NUM(r.add[0])}</td><td>${AR_NUM(r.add[1])}</td></tr>`;
  $('handEnd').classList.remove('hidden');
  (r.made || r.forced) ? snd.fanfare() : snd.sad();
  void ab; void b;
}

function showFinal(w) {
  $('fTitle').textContent = 'كسبوا الصكة';
  $('fNames').textContent = teamNames(w);
  $('fScore').textContent = `${AR_NUM(g.score[w])} — ${AR_NUM(g.score[1 - w])}`;
  $('handEnd').classList.add('hidden');
  snd.fanfare(true);
}
