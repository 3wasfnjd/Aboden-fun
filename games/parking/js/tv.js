import { Parking, ROUNDS, TEAMS } from './game.js?v=3';
import { LotView, fit as fitLot, loadArt, IMG } from './render.js?v=3';
import * as net from './net.js?v=3';
import * as snd from './audio.js?v=3';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const BASE = new URL('../', import.meta.url).href;
let g, host, sent = new Map(), views = new Map(), geo = new Map(), shots = [], toastT = 0, lastSec = -1, lastPhase = '', musicOn = false;

function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); $('stage').style.transform = `translate(-50%,-50%) scale(${s})`; }

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit(); addEventListener('resize', fit);
  snd.unlock();
  const wake = () => { snd.unlock(); startMusic(); };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  setInterval(() => $('tvTapAudio').classList.toggle('hidden', snd.ready() || !g || g.phase === 'lobby'), 800);
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);
  await loadArt(BASE);
  const LV = await fetch(BASE + 'levels.json?v=3').then(r => r.json());
  g = new Parking(LV);
  window.__game = g; window.__levels = LV;
  tvHome($('stage'), () => g.phase !== 'lobby', () => g.home(), 'bottom');
  $('netStatus').textContent = 'جاري تجهيز الغرفة…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) { try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; } }
  if (!host) $('netStatus').textContent = '⚠️ ما قدرنا نفتح الغرفة. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')';
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'الغرفة جاهزة ✓';
    const base = location.origin + location.pathname;
    const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
    $('roomCode').textContent = host.code;
    $('joinUrl').textContent = base.replace(/^https?:\/\//, '');
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); } catch (e) { $('qr').textContent = 'افتح الرابط'; }
    host.on('connect', (pid, m) => { if (!g.addPlayer(pid, m.name)) host.send(pid, { t: 'full' }); sent.delete(pid); });
    host.on('close', pid => { g.setAway(pid); sent.delete(pid); });
    host.on('data', (pid, m) => onMsg(pid, m));
  }
  addEventListener('keydown', e => {
    if (document.querySelector('.hb-ov')) return;
    if ((e.key === 'Enter' || e.key === ' ') && (g.phase === 'lobby' || g.phase === 'end')) g.start();
  });
  const cv = $('cv'), cx = cv.getContext('2d');
  const frame = now => {
    g.tick(now);
    g.events.splice(0).forEach(onEvent);
    render(now, cx);
    if (host) broadcast();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function startMusic() { if (musicOn || !snd.ready()) return; musicOn = true; snd.musicOn($('music'), 0.28); }

function onMsg(pid, m) {
  if (!m) return;
  if (m.t === 'start') g.start();
  else if (m.t === 'again') { if (g.phase === 'end') g.start(); }
  else if (m.t === 'home') g.home();
  else if (m.t === 'send') g.send(pid, m.col ? 1 : 0);
  else if (m.t === 'hammer') g.hammer(pid, m.lane | 0);
  else if (m.t === 'plus') g.plus(pid);
  else if (m.t === 'reset') g.reset(pid);
  else if (m.t === 'mode') { const p = g.players.get(pid); if (p && g.active()[0] === p) g.setMode(m.m); }
  else if (m.t === 'team') g.switchTeam(pid);
}

let lastSend = 0;
function broadcast() {
  const now = performance.now();
  if (now - lastSend < 70) return; lastSend = now;
  for (const [id, p] of g.players) {
    if (p.away) continue;
    const s = JSON.stringify(g.viewFor(id));
    if (sent.get(id) !== s) { sent.set(id, s); host.send(id, { t: 'view', v: JSON.parse(s) }); }
  }
}

function toast(txt, ms = 1800) {
  const t = $('toast'); t.textContent = txt; t.classList.remove('hidden'); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms);
}
const lotName = k => { const L = g.lots.get(k); return L ? L.name : ''; };

function onEvent(e) {
  switch (e.type) {
    case 'join': snd.join(); break;
    case 'count': {
      views = new Map(); geo = new Map(); shots = [];
      const R = ROUNDS[e.round];
      $('count').classList.remove('hidden');
      $('cRound').textContent = `الجولة ${AR(e.round + 1)} من ${AR(ROUNDS.length)}`;
      $('cLabel').textContent = R.label + (R.hidden ? ' — فيها سيارات ❓' : '');
      countdown(3);
      break;
    }
    case 'go': $('count').classList.add('hidden'); snd.honk(); break;
    case 'lot': {
      const v = views.get(e.key), G = geo.get(e.key);
      if (v && G) v.event(e.e, G, performance.now());
      if (e.e.k === 'send') snd.vroom(1);
      else if (e.e.k === 'match') snd.laneDone();
      break;
    }
    case 'reset': { views.delete(e.key); break; }
    case 'finish': snd.finish(); toast(`🏁 ${lotName(e.key)} رتّب موقفه${e.rank === 1 ? ' أول واحد!' : ''}`, 2400); break;
    case 'attack': {
      snd.attack(e.kind);
      const a = geo.get(e.from), b = geo.get(e.to);
      if (a && b) shots.push({ kind: e.kind, a: a.c, b: b.c, t0: performance.now(), to: e.to, lanes: e.lanes });
      toast(e.kind === 'cone' ? `🚧 ${lotName(e.from)} سكّر عمود على ${lotName(e.to)}!` : `🌫️ ${lotName(e.from)} خبّى سيارات ${lotName(e.to)}!`, 2000);
      break;
    }
    case 'result': showResult(e); break;
    case 'end': showEnd(e.standings); break;
    case 'home': $('result').classList.add('hidden'); $('end').classList.add('hidden'); $('count').classList.add('hidden'); break;
  }
}
let cdT = 0;
function countdown(n) {
  clearTimeout(cdT);
  const el = $('cNum');
  el.textContent = n ? AR(n) : 'انطلق!'; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  snd.count(n);
  if (n) cdT = setTimeout(() => countdown(n - 1), 900);
}

function rects(n) {
  if (n <= 1) return [[460, 110, 1000, 960]];
  if (n === 2) return [[160, 110, 760, 960], [1000, 110, 760, 960]];
  if (n === 3) return [[30, 110, 620, 960], [650, 110, 620, 960], [1270, 110, 620, 960]];
  return [[20, 110, 470, 960], [490, 110, 470, 960], [960, 110, 470, 960], [1430, 110, 470, 960]];
}

function render(now, cx) {
  const phase = g.phase;
  const inGame = phase !== 'lobby' && phase !== 'end';
  $('lobby').classList.toggle('hidden', phase !== 'lobby');
  $('game').classList.toggle('hidden', !inGame);
  if (phase !== lastPhase) { if (phase !== 'result') $('result').classList.add('hidden'); if (phase !== 'end') $('end').classList.add('hidden'); lastPhase = phase; }
  if (phase === 'lobby') { renderLobby(); return; }
  if (!inGame) return;
  cx.clearRect(0, 0, 1920, 1080);
  const lots = [...g.lots.values()];
  const R = rects(lots.length);
  let tags = '';
  lots.forEach((L, i) => {
    const [x, y, w, h] = R[i];
    const top = 64;
    let G = geo.get(L.key);
    if (!G || G.n !== L.lot.n) { G = fitLot(L.lot.n, x, y + top, w, h - top); G.c = [x + w / 2, y + top + (h - top) / 2]; geo.set(L.key, G); }
    let v = views.get(L.key); if (!v) { v = new LotView(); views.set(L.key, v); }
    v.draw(cx, G, L.lot, { now, fog: L.fog > g.now });
    const pts = g.scores.get(L.key) || 0;
    const members = g.modeNow === 'team' ? [...g.players.values()].filter(p => p.lot === L.key && !p.away).map(p => esc(p.name)).join('، ') : '';
    const tot = L.spec.lanes.length + Math.ceil((L.spec.feed[0].length + L.spec.feed[1].length) / 4);
    tags += `<div class="tag${L.doneAt ? ' done' : ''}" style="--c:${L.col};left:${x + w / 2}px;top:${y + 26}px"><i></i>${esc(L.name)}${L.doneAt ? ' 🏁' : L.lot.stuck ? ' 🚦' : ''}${members ? `<span class="lanes">(${members})</span>` : ''}<span class="lanes">${AR(L.lot.cleared)}/${AR(tot)}</span><span class="pts">${AR(pts)}</span></div>`;
  });
  if ($('tags')._h !== tags) { $('tags').innerHTML = tags; $('tags')._h = tags; }
  // الهجمات الطايرة
  shots = shots.filter(s => now - s.t0 < 900);
  for (const s of shots) {
    const f = (now - s.t0) / 900, e = f * f * (3 - 2 * f);
    const x = s.a[0] + (s.b[0] - s.a[0]) * e, y = s.a[1] + (s.b[1] - s.a[1]) * e - Math.sin(f * Math.PI) * 260;
    cx.save(); cx.translate(x, y); cx.rotate(f * 8);
    if (s.kind === 'cone' && IMG.cone) cx.drawImage(IMG.cone, -60, -60, 120, 120 * IMG.cone.height / IMG.cone.width);
    else { cx.font = '120px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('🌫️', 0, 0); }
    cx.restore();
  }
  $('hRound').textContent = `الجولة ${AR(g.round + 1)}/${AR(ROUNDS.length)}`;
  $('hLabel').textContent = ROUNDS[g.round].label;
  const sec = Math.ceil(g.timeLeft() / 1000);
  $('hTime').textContent = phase === 'play' ? `${AR(Math.floor(sec / 60))}:${AR(String(sec % 60).padStart(2, '0'))}` : '—';
  $('hTime').parentElement.classList.toggle('low', phase === 'play' && sec <= 10);
  if (phase === 'play' && sec <= 10 && sec !== lastSec) { lastSec = sec; snd.tickTock(sec); }
}

function renderLobby() {
  const act = g.active(), mode = g.effMode;
  $('pCount').textContent = `${AR(act.length)}/٨`;
  $('modeName').textContent = mode === 'team' ? '🤝 فرق' : '🏁 سباق';
  const car = p => `<img src="art/car_${p.car}.webp" alt="">`;
  let html;
  if (mode === 'team') {
    html = [0, 1].map(t => `<div class="team-col"><h4 style="background:${TEAMS[t].col}">${TEAMS[t].name}</h4>${act.filter(p => p.team === t).map(p => `<div class="lp-p">${car(p)}${esc(p.name)}</div>`).join('')}</div>`).join('');
  } else html = act.map(p => `<div class="lp-p">${car(p)}${esc(p.name)}</div>`).join('');
  const list = $('lobbyList');
  list.classList.toggle('teams', mode === 'team');
  if (list._h !== html) { list.innerHTML = html; list._h = html; }
  $('lobbyHint').textContent = !act.length ? 'بانتظار اللاعبين…' : `${act[0].name} يختار طريقة اللعب ويبدأ من جواله`;
}

function showResult(e) {
  $('rH').textContent = e.reason === 'time' ? 'خلص الوقت!' : `نتيجة الجولة ${AR(g.round + 1)}`;
  const medal = ['🥇', '🥈', '🥉', '🎖️'];
  $('rList').innerHTML = e.res.map((r, i) => `<div class="bb-row" style="--c:${r.col}"><span class="pl">${medal[i] || ''}</span><span class="nm">${esc(r.name)}</span><span class="ex">${r.done ? '⏱ ' + AR(Math.round(r.time / 1000)) + ' ث' : `${AR(r.lanes)}/${AR(r.total)} أعمدة`}</span><span class="pt">+${AR(r.pts)}</span></div>`).join('');
  $('rS').textContent = e.last ? 'النتيجة النهائية بعد شوي…' : 'الجولة الجاية أصعب… استعدوا!';
  $('result').classList.remove('hidden');
}
function showEnd(st) {
  snd.fanfare();
  $('endName').textContent = st[0] ? st[0].name : '';
  $('endList').innerHTML = st.map((s, i) => `<div class="bb-row" style="--c:${s.col}"><span class="pl">${['🥇', '🥈', '🥉', '🎖️'][i] || ''}</span><span class="nm">${esc(s.name)}</span><span class="pt">${AR(s.pts)}</span></div>`).join('');
  $('end').classList.remove('hidden');
}
