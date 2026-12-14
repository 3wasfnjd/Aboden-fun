import { LotView, layout, laneAt, loadArt } from './render.js?v=2';
import { TEAMS } from './game.js?v=2';
import * as net from './net.js?v=2';
import * as snd from './audio.js?v=2';
import { keepAwake } from '../../shared/keepawake.js';
import { phoneHome } from '../../shared/homebtn.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const BASE = new URL('../', import.meta.url).href;
let client = null, v = null, lv = null, G = null, cv, cx, dpr = 1, localSel = null, localSelT = 0, hitN = 0, msgT = 0, lastLotKey = '', lastSeq = -1, lastRound = -1;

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
  $('btnUndo').onclick = () => { send({ t: 'undo' }); buzz(15); };
  $('btnReset').onclick = () => { if (confirm('ترجع الموقف لأوله؟ الوقت ما يوقف')) send({ t: 'reset' }); };
  cv = $('pcv'); cx = cv.getContext('2d');
  cv.addEventListener('pointerdown', onTap);
  addEventListener('resize', () => { G = null; });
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

function msg(t, ms = 1600) { $('ppMsg').textContent = t; clearTimeout(msgT); if (ms) msgT = setTimeout(() => { $('ppMsg').textContent = defaultMsg(); }, ms); }
function defaultMsg() {
  if (!v || !v.lot) return '';
  if (v.lot.done) return '🏁 رتّبت موقفك! طالع التلفزيون';
  if (v.sel >= 0) return 'وين توقفها؟ اضغط عمود بنفس اللون أو فاضي';
  return v.mode === 'team' ? 'تعاونوا! اضغط عمود تطلع سيارته' : 'اضغط عمود تطلع سيارته';
}

function onView(prev) {
  const inPlay = v.lot && (v.phase === 'count' || v.phase === 'play' || v.phase === 'result');
  $('pJoin').classList.add('hidden');
  $('pWait').classList.toggle('hidden', !!inPlay);
  $('pPlay').classList.toggle('hidden', !inPlay);
  document.documentElement.style.setProperty('--c', v.color);
  if (!inPlay) { renderWait(); return; }
  const L = v.lot;
  if (L.key !== lastLotKey || v.round !== lastRound) { lv = new LotView(); G = null; lastLotKey = L.key; lastRound = v.round; lastSeq = -1; }
  $('ppMe').innerHTML = `<i></i>${esc(v.mode === 'team' ? TEAMS[v.team].name : v.name)}`;
  $('ppMe').style.setProperty('--c', v.mode === 'team' ? TEAMS[v.team].col : v.color);
  $('ppScore').textContent = `⭐ ${AR(v.score || 0)}`;
  $('ppTime').textContent = v.phase === 'play' ? `⏱ ${AR(Math.floor(v.time / 60))}:${AR(String(v.time % 60).padStart(2, '0'))}` : v.phase === 'count' ? `الجولة ${AR(v.round + 1)}` : '';
  $('ppTime').classList.toggle('low', v.phase === 'play' && v.time <= 10);
  $('undoN').textContent = `(${AR(L.undoLeft)})`;
  $('btnUndo').disabled = !L.canUndo || v.phase !== 'play' || L.done;
  $('btnReset').disabled = v.phase !== 'play' || L.done;
  if (!G) sizeCanvas();
  const now = performance.now();
  lv.update(L, G, now, k => { if (k === 'lane') { snd.laneDone(); buzz([20, 40, 20]); } });
  // حركاتي
  if (L.seq > lastSeq && lastSeq >= 0) { const m = L.last[L.last.length - 1]; if (m && m.s === L.seq) { snd.vroom(m.n); if (m.by !== window.__pid) { /* زميلي */ } } }
  lastSeq = L.seq;
  if (L.hit && L.hit.n !== hitN) { if (hitN || (prev && prev.lot)) { buzz([200, 80, 200]); snd.attack(L.hit.kind); msg(L.hit.kind === 'cone' ? `🚧 ${L.hit.from} سكّر عليك عمود!` : `🌫️ ${L.hit.from} خبّى سياراتك!`, 2200); } hitN = L.hit.n; }
  if (prev && prev.lot && !prev.lot.done && L.done) { snd.finish(); buzz([40, 60, 40, 60, 120]); }
  if (v.phase === 'count') msg(`الجولة ${AR(v.round + 1)}: ${v.label}… استعد!`, 0);
  else if (v.phase === 'result') msg(v.res ? `المركز ${AR(v.res.place)} من ${AR(v.res.of)} · +${AR(v.res.pts)} ⭐` : 'طالع التلفزيون', 0);
  else if (prev && prev.phase !== 'play') msg(defaultMsg(), 0);
  else if (!$('ppMsg').textContent || (prev && prev.sel !== v.sel)) $('ppMsg').textContent = defaultMsg();
  if (v.sel !== (prev && prev.sel) || (localSel !== null && performance.now() - localSelT > 600)) localSel = null;
}

function renderWait() {
  $('pWait').classList.remove('hidden');
  $('pMe').innerHTML = `<img src="art/car_${v.car}.webp" alt="">${esc(v.name)}`;
  const team = v.mode === 'team';
  let m = '';
  if (v.phase === 'lobby') m = `أنت داخل ✓ <b>${AR(v.players)}</b> لاعب<br>${team ? 'اللعب فرق 🤝' : 'كل واحد لحاله 🏁'}`;
  else if (v.phase === 'end') m = v.won ? '🏆 أنتم أبطال الزحمة!'.replace('أنتم', team ? 'فريقكم' : 'أنت') : `المركز <b>${AR(v.place)}</b> من ${AR(v.of)}`;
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
  $('btnStart').classList.toggle('hidden', !(canPick || (v.phase === 'end')));
  $('btnStart').textContent = v.phase === 'end' ? 'العب مرة ثانية' : 'ابدأ اللعب 🚦';
}

function sizeCanvas() {
  dpr = Math.min(2.5, devicePixelRatio || 1);
  const r = cv.getBoundingClientRect();
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  if (v && v.lot) {
    const n = v.lot.lanes.length;
    const a = layout(n, 0, 0, r.width, r.height, true), b = layout(n, 0, 0, r.height, r.width, true);
    // الجوال طويل: نلف الموقف عشان تكبر السيارات
    if (r.height > r.width * 1.3 && b.s > a.s * 0.9) { G = b; G.rot = true; } else G = a;
    G.W = r.width; window.__G = G;
    window.__tapXY = i => { const lx = G.laneX(i), ly = G.mat.y + G.mat.h / 2; return G.rot ? [G.W - ly, lx] : [lx, ly]; };
  }
}

function onTap(e) {
  if (!v || !v.lot || v.phase !== 'play' || v.lot.done || !G) return;
  snd.unlock();
  const r = cv.getBoundingClientRect();
  const sx = e.clientX - r.left, sy = e.clientY - r.top;
  const lane = laneAt(G, G.rot ? sy : sx);
  if (lane < 0) return;
  const sel = localSel !== null ? localSel : v.sel;
  const cones = new Map(v.lot.cones);
  if (cones.has(lane)) { snd.bad(); buzz(120); msg('🚧 هالعمود مسكّر شوي…'); lv.bad(lane, performance.now()); return; }
  if (sel < 0) {
    if (v.lot.lanes[lane].length) { localSel = lane; localSelT = performance.now(); snd.pick(); buzz(10); }
    else { snd.bad(); lv.bad(lane, performance.now()); }
  } else if (sel === lane) { localSel = -1; localSelT = performance.now(); }
  else {
    const A = v.lot.lanes[sel], B = v.lot.lanes[lane];
    const c = A[A.length - 1];
    if (B.length >= 4 || (B.length && B[B.length - 1] !== c)) { snd.bad(); buzz(80); lv.bad(lane, performance.now()); if (B.length && B.length < 4) { localSel = lane; localSelT = performance.now(); } else { localSel = -1; localSelT = performance.now(); } }
    else { localSel = -1; localSelT = performance.now(); }
  }
  send({ t: 'tap', lane });
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!v || !v.lot || !lv || $('pPlay').classList.contains('hidden')) return;
  const r = cv.getBoundingClientRect();
  if (!G || Math.round(r.width * dpr) !== cv.width || Math.round(r.height * dpr) !== cv.height) { sizeCanvas(); lv.anims = []; }
  if (!G) return;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, r.width, r.height);
  if (G.rot) { cx.translate(r.width, 0); cx.rotate(Math.PI / 2); }
  const sel = localSel !== null && now - localSelT < 900 ? localSel : v.sel;
  lv.draw(cx, G, { now, sel, selColor: v.mode === 'team' ? TEAMS[v.team].col : v.color, mates: v.mates || [] });
}
