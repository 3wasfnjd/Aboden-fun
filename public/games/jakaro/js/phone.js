import * as net from './net.js?h=6';
import * as R from './rules.js';
import { COLORS, TABLES, BACKS, STYLES } from './game.js';
import { allHoles, marbleXY, rot, crossPath, trayXY } from './layout.js';
import { drawFace, drawBack, BACK_AR } from './cards.js';
import * as snd from './audio.js';
import { keepAwake } from '../../shared/keepawake.js';
import { phoneHome } from '../../shared/homebtn.js';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const TABLE_AR = { walnut: 'خشب جوزي', felt: 'مخمل وجلد', marble: 'رخام وصدف', oak: 'خشب فاتح' };
const STYLE_AR = { glass: 'زجاج', pearl: 'لؤلؤ', metal: 'معدن', stone: 'سيراميك' };
const BOARD_BG = { walnut: ['#6a3d1c', '#2f1a0c'], oak: ['#d2a36a', '#9a6a3c'], marble: ['#f1e8d6', '#cdbf9f'], felt: ['#2a6a45', '#103322'] };

let client = null, v = null, sel = null, wasMy = false, faces = {};

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(v && v.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('jakaro-name') || '';
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); };
  $('btnAgain').onclick = () => { send({ t: 'again' }); buzz(30); };
  $('mini').addEventListener('pointerup', onBoardTap);
  $('btnCancel').onclick = () => { sel = null; renderGame(); };
  buildPhoneOptions();
  addEventListener('resize', () => v && v.phase === 'play' && drawMini());
  // للاختبارات: الكرات اللي تنلمس الحين ومكانها على الشاشة
  window.__jk = {
    v: () => v, sel: () => sel,
    targets: () => { const r = $('mini').getBoundingClientRect(); return [...selectable()].map(id => { const [x, y] = toMini(marbleXY(id, v.M[id])); return { id, x: r.left + x * r.width, y: r.top + y * r.height }; }); },
  };
}
function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase(), name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  snd.unlock();
  store.set('jakaro-name', name);
  let pid = net.isLocal() ? null : store.get('jakaro-pid');
  if (!pid) { pid = 'j' + Math.random().toString(36).slice(2, 10); if (!net.isLocal()) store.set('jakaro-pid', pid); }
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'جاري الدخول…';
  try { client = await net.joinHost(code, pid, name); }
  catch (e) { $('btnJoin').disabled = false; $('btnJoin').textContent = 'اجلس على الطاولة'; $('joinErr').textContent = 'ما لقينا الطاولة. تأكد من الرمز وإن التلفزيون فاتح اللعبة.'; return; }
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { const old = v; v = m.v; if (sel && (!v.myTurn || !v.hand.includes(sel.card))) sel = null; render(old); }
    else if (m && m.t === 'full') { $('joinErr').textContent = 'الطاولة مليانة (٤ لاعبين)'; show('pJoin'); }
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
}

function show(id) { ['pJoin', 'pLobby', 'pGame', 'pEnd'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
const nameOf = i => (v.seats[i] ? v.seats[i].name : 'آلي');
const colorOf = i => COLORS[v.seats[i] ? v.seats[i].color : i];

function render() {
  if (!v || v.seat < 0) return;
  if (v.phase === 'lobby') return renderLobby();
  if (v.phase === 'matchEnd') return renderEnd();
  show('pGame'); renderGame();
}

// ---------------- الصالة ----------------
function buildPhoneOptions() {
  const mk = (id, list, label, k) => {
    $(id).innerHTML = list.map(x => `<button class="po" data-k="${k}" data-v="${x}">${label(x)}</button>`).join('');
    $(id).querySelectorAll('button').forEach(b => { b.onclick = () => { send({ t: 'cfg', k: b.dataset.k, v: b.dataset.v }); buzz(12); }; });
  };
  mk('pMode', ['normal', 'complex'], x => (x === 'normal' ? 'عادي' : 'كومبلكس'), 'mode');
  mk('pTable', TABLES, x => `<i class="sw t-${x}"></i>${TABLE_AR[x]}`, 'table');
  mk('pBack', BACKS, x => `<img src="${drawBack(x).toDataURL()}" alt="">${BACK_AR[x]}`, 'back');
  mk('pStyle', STYLES, x => `<i class="sw m-${x}"></i>${STYLE_AR[x]}`, 'style');
}
function renderLobby() {
  show('pLobby');
  $('pMe').textContent = nameOf(v.seat);
  $('pCross').innerHTML = [0, 1, 2, 3].map(i => {
    const s = v.seats[i];
    return `<button class="p-seat q${(i - v.seat + 4) % 4}${s ? ' on' : ''}${i === v.seat ? ' me' : ''}" data-s="${i}" style="--c:${s ? COLORS[s.color] : '#555'}">${s ? esc(s.name) : 'اجلس هنا'}<small>${i % 2 === v.seat % 2 ? (i === v.seat ? 'أنت' : 'خويّك') : 'خصم'}</small></button>`;
  }).join('');
  $('pCross').querySelectorAll('.p-seat').forEach(b => { b.onclick = () => { send({ t: 'sit', seat: +b.dataset.s }); buzz(15); }; });
  const mine = v.seats[v.seat] && v.seats[v.seat].color;
  $('pColors').innerHTML = COLORS.map((c, i) => {
    const taken = v.seats.some((s, j) => s && j !== v.seat && s.color === i);
    return `<button class="pc-sw${i === mine ? ' on' : ''}" ${taken ? 'disabled' : ''} data-c="${i}" style="--c:${c}"></button>`;
  }).join('');
  $('pColors').querySelectorAll('button').forEach(b => { b.onclick = () => { send({ t: 'color', c: +b.dataset.c }); buzz(12); }; });
  document.querySelectorAll('.po').forEach(b => b.classList.toggle('on', v.cfg[b.dataset.k] === b.dataset.v));
}

function renderEnd() {
  show('pEnd');
  const won = v.winner === v.seat % 2;
  $('endTitle').textContent = won ? 'فزتوا! 🏆' : 'خسرتوا المرة هذي';
  $('endSub').textContent = won ? `أنت و ${nameOf(R.partner(v.seat))} دخلتوا كل الكرات` : `فاز ${nameOf(v.winner)} و ${nameOf(v.winner + 2)}`;
  $('pEnd').classList.toggle('won', won);
}

// ---------------- اللعب ----------------
function faceURL(c) {
  if (!faces[c]) { faces[c] = { url: '' }; drawFace(c).then(cv => { faces[c].url = cv.toDataURL('image/webp', 0.9); renderHand(); }); }
  return faces[c].url;
}
function legalOf(card) { const x = v.legal && v.legal.find(l => l.card === card); return x ? x.moves : []; }

function renderGame() {
  const my = v.myTurn;
  if (my && !wasMy) { buzz([40, 60, 40]); snd.tick(); }
  wasMy = my;
  const turnName = nameOf(v.turn);
  let status;
  if (my) status = v.mustDiscard ? 'ما عندك لعب — اختر ورقة ترميها' : (sel ? stepText() : 'دورك! اختر ورقة');
  else status = `دور <b style="color:${colorOf(v.turn)}">${esc(turnName)}</b>${v.turn === R.partner(v.seat) ? ' (خويّك)' : ''}`;
  $('pStatus').innerHTML = status;
  $('pGame').classList.toggle('my', !!my);
  $('pHelp').textContent = v.movers !== v.seat ? 'خلّصت كراتك — الحين تلعب بكرات خويّك' : '';
  renderHand(); renderChips(); drawMini();
}

function stepText() {
  if (!sel) return '';
  if (sel.stage === 'target') return 'اختر الكرة اللي تبدّل معها';
  if (sel.stage === 'split2') return `باقي ${AR(7 - sel.n)} — اختر الكرة الثانية`;
  return 'اختر الكرة على اللوح';
}

function renderHand() {
  if (!v || !v.hand) return;
  const my = v.myTurn;
  $('pHand').innerHTML = v.hand.map(c => {
    const ok = !my || v.mustDiscard || legalOf(c).length;
    return `<button class="hc${sel && sel.card === c ? ' sel' : ''}${ok ? '' : ' dead'}" data-c="${c}">${faceURL(c) ? `<img src="${faceURL(c)}" alt="">` : ''}</button>`;
  }).join('');
  $('pHand').querySelectorAll('.hc').forEach(b => { b.onclick = () => pickCard(b.dataset.c); });
}

function pickCard(c) {
  if (!v.myTurn) { buzz(8); return; }
  if (v.mustDiscard) { sel = { card: c, stage: 'discard' }; renderGame(); return; }
  const ms = legalOf(c);
  if (!ms.length) { buzz([10, 30, 10]); $('pStatus').textContent = 'هالورقة ما تمشي الحين'; return; }
  sel = sel && sel.card === c ? null : { card: c, stage: 'pick' };
  buzz(10); renderGame();
}

// الحركات المتاحة للكرة المختارة
function optionsFor(id) {
  const ms = legalOf(sel.card);
  return ms.map((m, i) => ({ m, i })).filter(({ m }) => m.id === id || (m.k === 'split' && m.id2 === id));
}
function selectable() {
  if (!sel) return new Set();
  const ms = legalOf(sel.card), set = new Set();
  if (sel.stage === 'pick') ms.forEach(m => { if (m.k === 'move' || m.k === 'swap') set.add(m.id); if (m.k === 'split') { set.add(m.id); set.add(m.id2); } if (m.k === 'out') set.add(m.id); });
  else if (sel.stage === 'target') ms.forEach(m => { if (m.k === 'swap' && m.id === sel.id) set.add(m.id2); });
  else if (sel.stage === 'split2') ms.forEach(m => { if (m.k !== 'split') return; if (m.id === sel.id && m.n === sel.n) set.add(m.id2); if (m.id2 === sel.id && m.n2 === sel.n) set.add(m.id); });
  return set;
}
function playIdx(i) {
  const m = legalOf(sel.card)[i];
  send({ t: 'play', card: sel.card, i, key: m && m.key }); buzz(25); snd.card();
  sel = null; v.myTurn = false; renderGame();
}

function renderChips() {
  const box = $('pChips');
  let html = '';
  if (v.myTurn && sel) {
    const ms = legalOf(sel.card);
    if (sel.stage === 'discard') html = `<button class="chip big" data-a="discard">🗑️ ارمِ هالورقة</button>`;
    else if (sel.stage === 'pick') {
      ms.forEach((m, i) => { if (m.k === 'burn') html += `<button class="chip fire" data-i="${i}">🔥 احرق دور ${esc(nameOf((v.seat + 1) % 4))}</button>`; });
      ms.forEach((m, i) => { if (m.k === 'out' && !html.includes('data-out')) html += `<button class="chip" data-out="1" data-i="${i}">⬆️ طلّع كرة</button>`; });
    } else if (sel.stage === 'steps') {
      for (const o of sel.opts) {
        if (o.m.k === 'move') html += `<button class="chip" data-i="${o.i}">${o.m.n < 0 ? '٤ لورا' : AR(o.m.n) + ' خطوات'}</button>`;
      }
      const splits = [...new Set(sel.opts.filter(o => o.m.k === 'split').map(o => (o.m.id === sel.id ? o.m.n : o.m.n2)))].sort((a, b) => a - b);
      splits.forEach(n => { html += `<button class="chip ghost" data-split="${n}">${AR(n)} + الباقي لكرة ثانية</button>`; });
    }
  }
  box.innerHTML = html;
  $('btnCancel').classList.toggle('hidden', !(v.myTurn && sel));
  box.querySelectorAll('.chip').forEach(b => {
    b.onclick = () => {
      if (b.dataset.a === 'discard') { send({ t: 'play', card: sel.card, i: -1 }); buzz(20); sel = null; v.myTurn = false; renderGame(); return; }
      if (b.dataset.split) { sel.stage = 'split2'; sel.n = +b.dataset.split; renderGame(); return; }
      playIdx(+b.dataset.i);
    };
  });
}

function onBoardTap(e) {
  if (!v || !v.myTurn || !sel || sel.stage === 'discard') return;
  const r = $('mini').getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
  const can = selectable();
  let best = -1, bd = 0.07;
  can.forEach(id => { const [x, y] = toMini(marbleXY(id, v.M[id])); const d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = id; } });
  if (best < 0) return;
  buzz(12);
  const ms = legalOf(sel.card);
  if (sel.stage === 'target') { const i = ms.findIndex(m => m.k === 'swap' && m.id === sel.id && m.id2 === best); if (i >= 0) playIdx(i); return; }
  if (sel.stage === 'split2') {
    const i = ms.findIndex(m => m.k === 'split' && ((m.id === sel.id && m.n === sel.n && m.id2 === best) || (m.id2 === sel.id && m.n2 === sel.n && m.id === best)));
    if (i >= 0) playIdx(i); return;
  }
  if (v.M[best] === R.HOME) { const i = ms.findIndex(m => m.k === 'out'); if (i >= 0) playIdx(i); return; }
  const opts = optionsFor(best);
  if (opts.some(o => o.m.k === 'swap')) { sel.stage = 'target'; sel.id = best; renderGame(); return; }
  if (opts.length === 1 && opts[0].m.k === 'move') { playIdx(opts[0].i); return; }
  sel.stage = 'steps'; sel.id = best; sel.opts = opts; renderGame();
}

// ---------------- اللوح الصغير ----------------
const toMini = xy => { const [x, y] = rot((4 - v.seat) % 4, xy); return [0.5 + x * 0.49, 0.5 + y * 0.49]; };
function drawMini() {
  const cv = $('mini'), box = cv.parentElement.getBoundingClientRect();
  const size = Math.floor(Math.min(box.width, box.height)), dpr = Math.min(devicePixelRatio || 1, 2);
  if (!size) return;
  cv.style.width = cv.style.height = size + 'px';
  cv.width = cv.height = size * dpr;
  const c = cv.getContext('2d'), S = size * dpr, P = xy => { const [x, y] = toMini(xy); return [x * S, y * S]; };
  const [a, b] = BOARD_BG[v.cfg.table] || BOARD_BG.walnut;
  const g = c.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.75); g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.beginPath();
  if (v.cfg.table === 'marble') c.arc(S / 2, S / 2, S / 2, 0, 7); else if (v.cfg.table === 'felt') { const k = Math.tan(Math.PI / 8) / 2; [[0.5 + k, 0], [1, 0.5 - k], [1, 0.5 + k], [0.5 + k, 1], [0.5 - k, 1], [0, 0.5 + k], [0, 0.5 - k], [0.5 - k, 0]].forEach(([x, y], i) => (i ? c.lineTo(x * S, y * S) : c.moveTo(x * S, y * S))); c.closePath(); } else c.roundRect(0, 0, S, S, S * 0.06);
  c.fill();
  const lightBoard = v.cfg.table === 'oak' || v.cfg.table === 'marble';
  c.strokeStyle = lightBoard ? 'rgba(120,90,40,.6)' : 'rgba(220,180,100,.45)'; c.lineWidth = S * 0.004;
  for (const off of [-0.075, 0.075]) { c.beginPath(); crossPath(off).forEach((p, i) => { const [x, y] = P(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.stroke(); }
  for (let s = 0; s < 4; s++) { const [x, y] = P(trayXY(s)); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.roundRect(x - S * 0.045, y - S * 0.045, S * 0.09, S * 0.09, S * 0.015); c.fill(); }
  const hr = S * 0.016;
  for (const h of allHoles()) {
    const [x, y] = P(h.xy);
    c.fillStyle = lightBoard ? 'rgba(40,25,10,.55)' : 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(x, y, hr, 0, 7); c.fill();
    if (h.kind === 'base' || h.kind === 'safe' || h.kind === 'home') { c.strokeStyle = colorOf(h.seat); c.lineWidth = S * 0.005; c.beginPath(); c.arc(x, y, hr * 1.35, 0, 7); c.stroke(); }
  }
  const can = selectable();
  for (let id = 0; id < 16; id++) {
    const [x, y] = P(marbleXY(id, v.M[id])), col = colorOf(R.owner(id)), r = hr * 1.25;
    if (can.has(id)) { c.strokeStyle = '#fff'; c.lineWidth = S * 0.007; c.beginPath(); c.arc(x, y, r * 1.9, 0, 7); c.stroke(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill(); }
    if (sel && sel.id === id && sel.stage !== 'pick') { c.strokeStyle = '#ffd36b'; c.lineWidth = S * 0.009; c.beginPath(); c.arc(x, y, r * 2.1, 0, 7); c.stroke(); }
    const gg = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gg.addColorStop(0, '#fff'); gg.addColorStop(0.25, col); gg.addColorStop(1, shade(col));
    c.fillStyle = gg; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
}
function shade(hex) { const n = parseInt(hex.slice(1), 16); const f = x => Math.round(x * 0.45); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
