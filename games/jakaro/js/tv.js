import { Jakaro, COLORS, TABLES, BACKS, STYLES } from './game.js';
import * as net from './net.js?h=6';
import * as R from './rules.js';
import { createBoard, TABLE_AR, STYLE_AR } from './board3d.js';
import { drawBack, BACK_AR, preload } from './cards.js';
import * as snd from './audio.js';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { tvJoinBadge } from '../../shared/joinbadge.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SUIT_CH = { S: '♠', H: '♥', D: '♦', C: '♣' };
const chip = c => `<span class="cchip${R.RED[c[1]] ? ' red' : ''}">${R.rankLabel(c[0])}${SUIT_CH[c[1]]}</span>`;
let g, host, board, scale = 1, sent = new Map(), capT = 0;

function fit() {
  scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('stage').style.transform = `translate(-50%,-50%) scale(${scale})`;
  board && board.resize();
}
const nameOf = s => (g.seats[s] ? g.seats[s].name : '—');
const colorOf = s => COLORS[g.seats[s] ? g.seats[s].color : s] || '#ccc';

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  snd.unlock();
  addEventListener('pointerdown', () => snd.unlock());
  addEventListener('keydown', () => snd.unlock());
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2600);
  g = new Jakaro();
  window.__game = g;
  board = createBoard($('gl'));
  window.__board = board;
  fit(); addEventListener('resize', fit);
  preload();
  board.setShift(0.2);
  board.setLook(g.cfg, [0, 1, 2, 3].map(i => i));
  board.setMarbles(g.M);
  buildLobbyOptions();
  setInterval(() => $('tvTapAudio').classList.toggle('hidden', snd.ready() || g.phase === 'lobby'), 800);
  tvHome($('stage'), () => g.phase !== 'lobby', () => g.home(), 'bottom');
  $('netStatus').textContent = 'جاري تجهيز الطاولة…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) {
    try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; }
  }
  if (!host) $('netStatus').textContent = '⚠️ ما قدرنا نفتح الطاولة. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')';
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'الطاولة جاهزة ✓';
    const base = location.origin + location.pathname;
    const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
    $('roomCode').textContent = host.code;
    $('joinUrl').textContent = base.replace(/^https?:\/\//, '');
    tvJoinBadge($('stage'), host.code, url, () => g.phase !== 'lobby', { right: '26px', bottom: '26px', size: 150 });
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }
    catch (e) { $('qr').textContent = 'افتح الرابط واكتب الرمز'; }
    host.on('connect', (pid, m) => { if (g.addPlayer(pid, m.name) < 0) host.send(pid, { t: 'full' }); sent.delete(pid); });
    host.on('close', pid => { g.setAway(pid); sent.delete(pid); });
    host.on('data', (pid, m) => onMsg(pid, m));
  }
  addEventListener('keydown', e => {
    if (document.querySelector('.hb-ov')) return;
    if ((e.key === 'Enter' || e.key === ' ') && (g.phase === 'lobby' || g.phase === 'matchEnd')) g.startMatch();
  });
  renderLobby();
  const frame = now => {
    g.tick(now);
    g.events.splice(0).forEach(onEvent);
    renderTable();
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
    case 'color': g.setColor(pid, m.c); break;
    case 'cfg': if (seat >= 0) g.setCfg(m.k, m.v); break;
    case 'start': g.startMatch(); break;
    case 'again': if (g.phase === 'matchEnd') g.startMatch(); break;
    case 'home': g.home(); break;
    case 'play': if (seat >= 0) g.play(seat, m.card, m.i, m.key); break;
  }
}

let lastSend = 0;
function broadcast() {
  const now = performance.now();
  if (now - lastSend < 90) return;
  lastSend = now;
  for (const s of g.seats) {
    if (!s || s.bot || s.away || !s.pid) continue;
    const v = JSON.stringify(g.viewFor(s.pid));
    if (sent.get(s.pid) !== v) { sent.set(s.pid, v); host.send(s.pid, { t: 'view', v: JSON.parse(v) }); }
  }
}

const looks = () => [0, 1, 2, 3].map(i => (g.seats[i] ? g.seats[i].color : i));

function caption(html, kind = '', ms = 2600) {
  const c = $('caption');
  c.innerHTML = html; c.className = 'caption show ' + kind;
  clearTimeout(capT); capT = setTimeout(() => c.classList.remove('show'), ms);
}
function burst(text, color) {
  const b = $('burst'); b.textContent = text; b.style.setProperty('--c', color);
  b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
}

function describe(e) {
  const who = `<b style="color:${colorOf(e.seat)}">${esc(nameOf(e.seat))}</b>`;
  const mv = e.mv, r = e.card[0];
  const whose = id => (R.owner(id) === e.seat ? '' : R.owner(id) === R.partner(e.seat) ? ' كرة خويّه' : ` كرة <b style="color:${colorOf(R.owner(id))}">${esc(nameOf(R.owner(id)))}</b>`);
  let t;
  if (mv.k === 'out') t = 'طلّع كرة جديدة';
  else if (mv.k === 'burn') t = `حرق دور <b>${esc(nameOf((e.seat + 1) % 4))}</b> 🔥`;
  else if (mv.k === 'swap') t = `بدّل مكانه مع${whose(mv.id2) || ' كرة'}`;
  else if (mv.k === 'split') t = `قسّم السبعة: ${mv.n} و ${mv.n2}`;
  else if (mv.n < 0) t = 'رجّع ٤ لورا';
  else t = `مشى ${mv.n}${whose(mv.id)}${mv.kill ? ' ودعس اللي بطريقه' : ''}`;
  const safeIn = e.res.steps.some(st => st.from < R.SAFE && st.path[st.path.length - 1] >= R.SAFE);
  return `${who} لعب ${chip(e.card)} — ${t}${safeIn ? ' · <span class="gold">دخلت الأمان ✓</span>' : ''}`;
}

function onEvent(e) {
  switch (e.type) {
    case 'join': case 'leave': case 'seats': case 'look': case 'back': case 'away':
      board.setLook(g.cfg, looks()); renderLobby(); if (e.type === 'join') snd.tick(); break;
    case 'matchStart':
      board.setLook(g.cfg, looks()); board.clearPile(); board.setMarbles(g.M);
      $('lobby').classList.add('hidden'); $('win').classList.add('hidden'); $('game').classList.remove('hidden');
      document.body.classList.add('playing'); board.setShift(0);
      caption(g.cfg.mode === 'complex' ? 'جاكارو <b>كومبلكس</b> — بالتوفيق' : 'جاكارو — بالتوفيق', '', 2200);
      break;
    case 'deal': snd.shuffle(); setTimeout(() => snd.deal(16), 500); board.deal(e.dealer, g.deck.length); break;
    case 'reshuffle': board.clearPile(); caption('خلطنا الورق المرمي من جديد', '', 1800); break;
    case 'play': {
      board.playCard(e.seat, e.card); snd.card();
      const M = g.M.slice();
      if (e.mv.k === 'burn') { setTimeout(() => snd.burn(), 300); burst('حرق!', '#ff6a2a'); }
      else setTimeout(() => board.animate(e.res, M, { tick: snd.hop, land: snd.land, kill: snd.kill, swap: snd.swap }), 450);
      if (e.res.kills.length) setTimeout(() => burst(e.res.kills.length > 1 ? `ضربة ×${e.res.kills.length}!` : 'ضربة!', colorOf(e.seat)), 900 + 150 * e.res.steps.reduce((a, s) => a + s.path.length, 0));
      caption(describe(e), e.res.kills.length ? 'hit' : '');
      break;
    }
    case 'burned': board.playCard(e.seat, e.card); caption(`<b style="color:${colorOf(e.seat)}">${esc(nameOf(e.seat))}</b> انحرقت عليه ${chip(e.card)} وراح دوره`, 'hit'); break;
    case 'discard': board.playCard(e.seat, e.card); snd.card(); caption(`<b style="color:${colorOf(e.seat)}">${esc(nameOf(e.seat))}</b> ما عنده لعب — رمى ${chip(e.card)}`); break;
    case 'win': setTimeout(() => showWin(e.team), 1800); break;
    case 'home':
      document.body.classList.remove('playing'); board.setShift(0.2);
      board.clearPile(); board.setMarbles(g.M); board.setTurn(-1);
      $('game').classList.add('hidden'); $('win').classList.add('hidden'); $('lobby').classList.remove('hidden'); renderLobby(); break;
  }
}

function showWin(t) {
  snd.fanfare(true);
  const names = [t, t + 2].map(s => `<span style="color:${colorOf(s)}">${esc(nameOf(s))}</span>`).join(' و ');
  $('winNames').innerHTML = names;
  $('win').classList.remove('hidden');
}

// ---------------- اللوحات حول الطاولة ----------------
let plateKey = '';
function renderTable() {
  if (g.phase === 'lobby') { board.setTurn(-1); return; }
  board.setTurn(g.phase === 'play' ? g.turn : -1);
  const key = JSON.stringify([g.seats.map(s => s && [s.name, s.color, s.away]), g.hands.map(h => h.length), g.turn, g.phase, R.movers(g.M, 0), R.movers(g.M, 1), R.movers(g.M, 2), R.movers(g.M, 3), g.M.filter(p => p >= R.SAFE).length, innerWidth, innerHeight]);
  if (key === plateKey) return;
  plateKey = key;
  const html = [0, 1, 2, 3].map(s => {
    const p = board.project(s), safe = [0, 1, 2, 3].filter(k => g.M[s * 4 + k] >= R.SAFE).length;
    const helping = R.finished(g.M, s);
    return `<div class="plate p${s}${g.turn === s && g.phase === 'play' ? ' turn' : ''}" style="left:${p.x}px;top:${p.y}px;--c:${colorOf(s)}">
      <div class="pl-dot"></div><div class="pl-name">${esc(nameOf(s))}${g.seats[s] && g.seats[s].bot ? ' <small>آلي</small>' : ''}</div>
      <div class="pl-sub">${helping ? 'خلّص — يلعب بكرات خويّه' : `بالأمان ${safe}/4`}</div>
      <div class="pl-cards">${'<i></i>'.repeat(g.hands[s].length)}</div></div>`;
  }).join('');
  $('plates').innerHTML = html;
}

// ---------------- الصالة ----------------
function buildLobbyOptions() {
  const mk = (id, list, label, k) => {
    $(id).innerHTML = list.map(v => `<button class="opt-b" data-k="${k}" data-v="${v}">${label(v)}</button>`).join('');
    $(id).querySelectorAll('button').forEach(b => { b.onclick = () => { g.setCfg(b.dataset.k, b.dataset.v); snd.tick(); }; });
  };
  mk('optMode', ['normal', 'complex'], v => (v === 'normal' ? 'عادي' : 'كومبلكس'), 'mode');
  mk('optTable', TABLES, v => `<i class="sw t-${v}"></i>${TABLE_AR[v]}`, 'table');
  mk('optBack', BACKS, v => `<img src="${drawBack(v).toDataURL()}" alt="">${BACK_AR[v]}`, 'back');
  mk('optStyle', STYLES, v => `<i class="sw m-${v}"></i>${STYLE_AR[v]}`, 'style');
}
function renderLobby() {
  document.querySelectorAll('.opt-b').forEach(b => b.classList.toggle('on', g.cfg[b.dataset.k] === b.dataset.v));
  $('lSeats').innerHTML = [0, 2, 1, 3].map(s => {
    const p = g.seats[s];
    return `<div class="ls t${s % 2}${p ? ' on' : ''}" style="--c:${colorOf(s)}"><i></i><span>${p ? esc(p.name) : 'كرسي فاضي'}</span></div>`;
  }).join('');
  $('lobbyHint').textContent = g.humans() ? 'ابدأ من الجوال — الكراسي الفاضية ياخذها لاعب آلي' : 'بانتظار أول لاعب…';
}
