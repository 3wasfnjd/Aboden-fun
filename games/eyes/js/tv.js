import { Eyes, TYPE_AR, TYPE_HINT, T } from './game.js?v=3';
import { drawChallenge } from './render.js?v=3';
import * as net from './net.js?h=2';
import * as snd from './audio.js?v=3';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { tvJoinBadge } from '../../shared/joinbadge.js';
const POS_EYES = { right: '26px', bottom: '26px' }; // مكان رمز الغرفة وقت اللعب

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
let g, host, sent = new Map(), revealT0 = 0, toastT = 0, lastSwap = -1, lastSec = -1;

function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); $('stage').style.transform = `translate(-50%,-50%) scale(${s})`; }

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit(); addEventListener('resize', fit);
  snd.unlock();
  addEventListener('pointerdown', () => snd.unlock());
  addEventListener('keydown', () => snd.unlock());
  setInterval(() => $('tvTapAudio').classList.toggle('hidden', snd.ready() || !g || g.phase === 'lobby'), 800);
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);
  g = new Eyes();
  window.__game = g;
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
    tvJoinBadge($('stage'), host.code, url, () => g.phase !== 'lobby', POS_EYES);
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
  const cg = $('ch').getContext('2d');
  const frame = now => {
    g.tick(now);
    g.events.splice(0).forEach(onEvent);
    render(now, cg);
    if (host) broadcast();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function onMsg(pid, m) {
  if (!m) return;
  if (m.t === 'start') g.start();
  else if (m.t === 'again') { if (g.phase === 'end') g.start(); }
  else if (m.t === 'home') g.home();
  else if (m.t === 'ans') g.answer(pid, m.cell | 0);
}

let lastSend = 0;
function broadcast() {
  const now = performance.now();
  if (now - lastSend < 90) return; lastSend = now;
  for (const [id, p] of g.players) {
    if (p.away) continue;
    const v = g.viewFor(id);
    v.watchLeft = Math.round(v.watchLeft / 250) * 250; v.frozen = Math.ceil((v.frozen || 0) / 500) * 500;
    const s = JSON.stringify(v);
    if (sent.get(id) !== s) { sent.set(id, s); host.send(id, { t: 'view', v }); }
  }
}

function toast(txt, ms = 1300) {
  const t = $('toast'); t.textContent = txt; t.classList.remove('hidden'); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms);
}

function onEvent(e) {
  const p = e.id ? g.players.get(e.id) : null;
  switch (e.type) {
    case 'join': snd.tick(); break;
    case 'intro': {
      snd.intro(); lastSwap = -1; lastSec = -1;
      const el = $('intro'); el.classList.remove('opening'); el.classList.add('hidden'); void el.offsetWidth; el.classList.remove('hidden'); el.classList.toggle('final', e.final);
      $('inRound').textContent = e.final ? `عين الصقر — الجولة ${AR(e.finalRound)} · اللي يغلط يطلع` : `التحدي ${AR(e.round)} من ${AR(g.total)}`;
      $('inType').textContent = TYPE_AR[e.ctype];
      $('inHint').textContent = TYPE_HINT[e.ctype];
      if (e.final) snd.heartbeat(true);
      break;
    }
    case 'finalIntro': {
      const el = $('intro'); el.classList.remove('opening'); el.classList.add('hidden'); void el.offsetWidth; el.classList.remove('hidden'); el.classList.add('final');
      $('inRound').textContent = 'خلصت التحديات العادية'; $('inType').textContent = 'عين الصقر'; $('inHint').textContent = 'من الحين: اللي يغلط أو يتأخر… يطلع';
      snd.intro(); setTimeout(() => snd.intro(), 400);
      break;
    }
    case 'show': { const el = $('intro'); el.classList.add('opening'); setTimeout(() => { if (el.classList.contains('opening')) el.classList.add('hidden'); }, 750); snd.go(); break; }
    case 'correct': snd.correct(e.first); if (e.first) toast(`✨ ${p ? p.name : ''} لقطها أول!`); else if (e.streak === 3) toast(`🔥 ${p ? p.name : ''} ×٢`); break;
    case 'wrong': snd.wrong(); break;
    case 'reveal': {
      revealT0 = performance.now(); snd.reveal();
      if (e.outNow.length) { setTimeout(() => { snd.out(); toast('طلع: ' + e.outNow.map(id => g.players.get(id).name).join('، '), 2200); }, 900); }
      else if (e.all) setTimeout(() => toast('كلكم غلطتوا… محد يطلع', 2000), 900);
      else { const f = g.answers.find(a => a.correct); if (!f) setTimeout(() => toast('محد لقطها! 👀', 1600), 600); }
      break;
    }
    case 'board': showBoard(); break;
    case 'end': snd.heartbeat(false); showEnd(e.winner); break;
    case 'home': snd.heartbeat(false); break;
  }
}

function rankRows(list, big = false) {
  return list.map((p, i) => {
    const st = g.phase === 'lobby' || g.phase === 'end' || g.phase === 'board' ? '' : p.out ? '✖' : p.late ? '⏳' : p.gotIt ? '✓' : p.done ? '✗' : g.now < p.frozenUntil ? '❄' : '';
    const cls = p.out ? ' out' : p.gotIt ? ' ok' : (p.done && !p.gotIt) ? ' bad' : '';
    return `<div class="rk${big ? '' : cls}">${big ? `<span class="pos">${AR(i + 1)}</span>` : ''}<i class="dot" style="background:${p.color}"></i><span class="nm">${esc(p.name)}</span>
      ${!big && p.streak >= 3 ? '<span class="streak">🔥×٢</span>' : ''}<span class="st">${st}</span><span class="sc">${AR(p.score)}</span></div>`;
  }).join('');
}

function showBoard() {
  $('board').classList.remove('hidden');
  $('bbH').textContent = g.round >= g.total ? 'الترتيب قبل عين الصقر' : `الترتيب بعد ${AR(g.round)} تحديات`;
  $('bbList').innerHTML = rankRows(g.ranking(), true);
}
function showEnd(w) {
  const wp = g.players.get(w);
  $('endName').textContent = wp ? wp.name : '';
  $('endList').innerHTML = rankRows(g.ranking().slice(0, 6), true);
  snd.fanfare();
}

function setTimer(frac, sec) {
  $('hTimer').style.strokeDashoffset = String(100 * (1 - Math.max(0, Math.min(1, frac))));
  const s = sec === '' ? '' : AR(sec);
  if ($('hSec').textContent !== s) $('hSec').textContent = s;
  document.querySelector('.timer').classList.toggle('low', sec !== '' && sec <= 3);
}

let lastSig = '';
function render(now, cg) {
  const lobby = g.phase === 'lobby';
  $('lobby').classList.toggle('hidden', !lobby);
  $('game').classList.toggle('hidden', lobby);
  $('board').classList.toggle('hidden', g.phase !== 'board');
  $('end').classList.toggle('hidden', g.phase !== 'end');
  if (lobby) {
    const sig = JSON.stringify([...g.players.values()].map(p => [p.name, p.color]));
    if (sig !== lastSig) {
      lastSig = sig;
      $('lobbyList').innerHTML = [...g.players.values()].map(p => `<div class="chip"><i style="background:${p.color}"></i>${esc(p.name)}</div>`).join('');
      $('pCount').textContent = `${AR(g.players.size)}/٨`;
      $('lobbyHint').textContent = g.players.size ? 'جاهزين؟ اضغطوا «ابدأ التحدي» من أي جوال أو OK بالريموت' : 'بانتظار اللاعبين…';
    }
    return;
  }
  const ch = g.ch;
  if (!ch) return;
  // اللوحة
  if (g.phase === 'show') {
    const t = g.elapsed();
    drawChallenge(cg, 900, ch, t, 'live');
    $('watchTag').classList.toggle('hidden', t >= ch.watchMs);
    if (ch.type === 'cups' && t > 1600) { const k = Math.floor((t - 1600) / ch.swapMs); if (k !== lastSwap && k < ch.swaps.length) { lastSwap = k; snd.whoosh(); } }
    const left = Math.ceil((g.limit - t) / 1000);
    if (t >= ch.watchMs && left <= 3 && left !== lastSec && left > 0) { lastSec = left; snd.tickTock(left); }
    const frac = t < ch.watchMs ? 1 : 1 - (t - ch.watchMs) / (g.limit - ch.watchMs);
    setTimer(frac, t < ch.watchMs ? '' : Math.max(0, left));
  } else if (g.phase === 'reveal' || g.phase === 'board') {
    drawChallenge(cg, 900, ch, now - revealT0, 'reveal');
    $('watchTag').classList.add('hidden');
    setTimer(0, '');
  } else if (g.phase === 'intro' || g.phase === 'finalIntro') {
    cg.fillStyle = '#f4f1ea'; cg.fillRect(0, 0, 900, 900);
    setTimer(1, '');
  }
  $('hRound').textContent = g.final ? `عين الصقر · الجولة ${AR(g.finalRound)}` : `التحدي ${AR(g.round)} من ${AR(g.total)}`;
  $('hType').textContent = TYPE_AR[ch.type];
  $('hHint').textContent = TYPE_HINT[ch.type];
  const list = g.ranking();
  const sig = JSON.stringify([g.phase, list.map(p => [p.id, p.score, p.done, p.gotIt, p.out, p.late, p.streak, g.now < p.frozenUntil])]);
  if (sig !== lastSig) { lastSig = sig; $('ranks').innerHTML = rankRows(list); }
}
