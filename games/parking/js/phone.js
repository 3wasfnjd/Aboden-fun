import { LotView, fit, hit, loadArt, predict } from './render.js?v=3';
import { TEAMS, unsnap } from './game.js?v=3';
import { trackCount, capOf } from './loop.js?v=3';
import * as net from './net.js?v=3';
import * as snd from './audio.js?v=3';
import { keepAwake } from '../../shared/keepawake.js';
import { phoneHome } from '../../shared/homebtn.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const BASE = new URL('../', import.meta.url).href;
let client = null, v = null, lv = null, F = null, lot = null, cv, cx, dpr = 1, hitN = 0, evN = 0, msgT = 0, lotKey = '', lastRound = -1, hamMode = false, last = 0, wasStuck = false;

export function startPhone() {
  keepAwake();
  loadArt(BASE);
  phoneHome(() => !!(v && v.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('park-name') || '';
  $('btnJoin').onclick = join;
  $('btnStart').onclick = () => { send({ t: v && v.phase === 'end' ? 'again' : 'start' }); buzz(30); };
  $('pMode').querySelectorAll('button').forEach(b => b.onclick = () => { send({ t: 'mode', m: b.dataset.m }); buzz(15); });
  $('pHammer').onclick = () => { if (!v || !v.lot || !v.lot.ham) return; hamMode = !hamMode; $('pHammer').classList.toggle('on', hamMode); msg(hamMode ? '🔨 اضغط عمود تطلع منه السيارة اللي تحت' : defaultMsg()); };
  $('pPlus').onclick = () => { send({ t: 'plus' }); buzz(20); snd.join(); };
  $('btnReset').onclick = () => { if (confirm('ترجع الموقف لأوله؟ الوقت ما يوقف')) send({ t: 'reset' }); };
  cv = $('pcv'); cx = cv.getContext('2d');
  cv.addEventListener('pointerdown', onTap);
  addEventListener('resize', () => { F = null; });
  requestAnimationFrame(frame);
}
function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase(), name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  snd.unlock(); store.set('park-name', name);
  let pid = net.isLocal() ? null : store.get('park-pid');
  if (!pid) { pid = 'p' + Math.random().toString(36).slice(2, 10); if (!net.isLocal()) store.set('park-pid', pid); }
  window.__pid = pid;
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'جاري الدخول…';
  try { client = await net.joinHost(code, pid, name); }
  catch (e) { $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل'; $('joinErr').textContent = 'ما لقينا الغرفة. تأكد من الرمز.'; return; }
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { const prev = v; v = m.v; onView(prev); }
    else if (m && m.t === 'full') { $('joinErr').textContent = 'الغرفة مليانة (٨ لاعبين)'; $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل'; }
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
}

function msg(t, ms = 0) { $('ppMsg').textContent = t; clearTimeout(msgT); if (ms) msgT = setTimeout(() => { $('ppMsg').textContent = defaultMsg(); }, ms); }
function defaultMsg() {
  if (!v || !v.lot) return '';
  if (v.lot.done) return '🏁 فضّيت موقفك! طالع التلفزيون';
  if (v.lot.s.stuck) return '🚦 علقت! استخدم المطرقة أو مكان زيادة أو ابدأ من جديد';
  return v.mode === 'team' ? 'تعاونوا! اضغط الطابور ترسل سيارة' : 'اضغط الطابور تحت ترسل سيارة';
}

function onView(prev) {
  const inPlay = v.lot && (v.phase === 'count' || v.phase === 'play' || v.phase === 'result');
  $('pJoin').classList.add('hidden');
  $('pWait').classList.toggle('hidden', !!inPlay);
  $('pPlay').classList.toggle('hidden', !inPlay);
  if (!inPlay) { renderWait(); return; }
  const L = v.lot;
  if (L.key !== lotKey || v.round !== lastRound) { lv = new LotView(); F = null; lotKey = L.key; lastRound = v.round; evN = 0; hamMode = false; $('pHammer').classList.remove('on'); }
  lot = unsnap(L.s);
  const team = v.mode === 'team';
  $('ppMe').innerHTML = `<i></i>${esc(team ? TEAMS[v.team].name : v.name)}`;
  $('ppMe').style.setProperty('--c', team ? TEAMS[v.team].col : v.color);
  $('ppScore').textContent = `⭐ ${AR(v.score || 0)}`;
  $('ppTime').textContent = v.phase === 'play' ? `⏱ ${AR(Math.floor(v.time / 60))}:${AR(String(v.time % 60).padStart(2, '0'))}` : v.phase === 'count' ? `الجولة ${AR(v.round + 1)}` : '';
  $('ppTime').classList.toggle('low', v.phase === 'play' && v.time <= 10);
  $('pHamN').textContent = AR(L.ham); $('pPlusN').textContent = AR(L.plus);
  const live = v.phase === 'play' && !L.done;
  $('pHammer').disabled = !L.ham || !live; $('pPlus').disabled = !L.plus || !live; $('btnReset').disabled = !live;
  if (!L.ham && hamMode) { hamMode = false; $('pHammer').classList.remove('on'); }
  const now = performance.now();
  if (!F) sizeCanvas();
  for (const e of L.ev || []) if (e.n > evN) {
    evN = e.n;
    if (F) lv.event(e, F, now);
    if (e.k === 'send') snd.vroom(1);
    else if (e.k === 'enter') snd.park();
    else if (e.k === 'match') { snd.laneDone(); buzz([20, 40, 20]); }
    else if (e.k === 'hammer') { snd.attack('cone'); buzz([30, 30, 60]); }
  }
  if (L.hit && L.hit.n !== hitN) { if (hitN || (prev && prev.lot)) { buzz([200, 80, 200]); snd.attack(L.hit.kind); msg(L.hit.kind === 'cone' ? `🚧 ${L.hit.from} سكّر عليك عمود!` : `🌫️ ${L.hit.from} خبّى ألوان طابورك!`, 2400); } hitN = L.hit.n; }
  if (prev && prev.lot && !prev.lot.done && L.done) { snd.finish(); buzz([40, 60, 40, 60, 120]); }
  if (L.s.stuck && !wasStuck) { snd.bad(); buzz([100, 60, 100]); }
  wasStuck = L.s.stuck;
  if (v.phase === 'count') msg(`الجولة ${AR(v.round + 1)}: ${v.label}… استعد!`);
  else if (v.phase === 'result') msg(v.res ? `المركز ${AR(v.res.place)} من ${AR(v.res.of)} · +${AR(v.res.pts)} ⭐` : 'طالع التلفزيون');
  else if (!msgT || (prev && prev.phase !== 'play') || L.s.stuck || L.done) { if (!hamMode) $('ppMsg').textContent = defaultMsg(); }
}

function renderWait() {
  $('pWait').classList.remove('hidden');
  $('pMe').innerHTML = `<img src="art/car_${v.car}.webp" alt="">${esc(v.name)}`;
  const team = v.mode === 'team';
  let m = '';
  if (v.phase === 'lobby') m = `أنت داخل ✓ <b>${AR(v.players)}</b> لاعب<br>${team ? 'اللعب فرق 🤝' : 'كل واحد لحاله 🏁'}`;
  else if (v.phase === 'end') m = v.won ? (team ? '🏆 فريقكم أبطال الزحمة!' : '🏆 أنت بطل الزحمة!') : `المركز <b>${AR(v.place)}</b> من ${AR(v.of)}`;
  else if (v.waiting) m = 'دخلت وسط الجولة… بتلعب من الجولة الجاية 👀';
  else m = 'طالع التلفزيون 👀';
  $('pMsg').innerHTML = m;
  const showTeam = team && (v.phase === 'lobby' || v.phase === 'end');
  $('pTeam').classList.toggle('hidden', !showTeam);
  if (showTeam) $('pTeam').innerHTML = `<div class="tm" style="background:${TEAMS[v.team].col}">أنت في ${TEAMS[v.team].name}</div><button class="toy-btn small" id="btnTeam">🔁 بدّل فريقي</button>`;
  const bt = $('btnTeam'); if (bt) bt.onclick = () => { send({ t: 'team' }); buzz(15); };
  const canPick = v.host && (v.phase === 'lobby' || v.phase === 'end');
  $('pMode').classList.toggle('hidden', !canPick);
  $('pMode').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === v.mode));
  $('pMode').querySelector('[data-m=solo]').disabled = v.players > 4;
  $('btnStart').classList.toggle('hidden', !(canPick || v.phase === 'end'));
  $('btnStart').textContent = v.phase === 'end' ? 'العب مرة ثانية' : 'ابدأ اللعب 🚦';
}

function sizeCanvas() {
  dpr = Math.min(2.5, devicePixelRatio || 1);
  const r = cv.getBoundingClientRect();
  if (!r.width || !lot) return;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  F = fit(lot.n, 6, 4, r.width - 12, r.height - 8);
  window.__F = F;
}

function onTap(e) {
  if (!v || !v.lot || v.phase !== 'play' || v.lot.done || !F) return;
  snd.unlock();
  const r = cv.getBoundingClientRect();
  const h = hit(F, e.clientX - r.left, e.clientY - r.top);
  if (!h) return;
  if (hamMode && h.lane !== undefined) { send({ t: 'hammer', lane: h.lane }); hamMode = false; $('pHammer').classList.remove('on'); return; }
  if (h.feed !== undefined) {
    if (trackCount(lot) >= capOf(lot)) { snd.bad(); buzz(60); msg('الحلبة مليانة! استنى شوي', 1500); return; }
    if (!lot.feed[0].length && !lot.feed[1].length) { msg('ما فيه سيارات بالطابور', 1500); return; }
    send({ t: 'send', col: h.feed }); buzz(8);
  } else if (h.lane !== undefined) msg('اضغط على الطابور تحت', 1500);
}
window.__tapFeed = k => { if (!F) return null; const G = F.G; return [F.X(G.feedX[k]), F.Y(G.feedY0)]; };

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
  if (!v || !v.lot || !lv || !lot || $('pPlay').classList.contains('hidden')) return;
  const r = cv.getBoundingClientRect();
  if (!F || Math.round(r.width * dpr) !== cv.width || Math.round(r.height * dpr) !== cv.height) sizeCanvas();
  if (!F) return;
  if (v.phase === 'play' && !v.lot.done) predict(lot, dt);
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, r.width, r.height);
  lv.draw(cx, F, lot, { now, hammer: hamMode, fog: v.lot.fog });
}
