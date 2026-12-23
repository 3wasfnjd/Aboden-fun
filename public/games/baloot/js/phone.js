import * as net from './net.js?h=6';
import { cardHTML, suitSvg, RED } from './cards.js';
import * as snd from './audio.js';
import { keepAwake } from '../../shared/keepawake.js';
import { phoneHome } from '../../shared/homebtn.js';

const $ = id => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } },
};
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const PROJ_AR = { sira: 'سرا', 50: 'خمسين', 100: 'مية', 400: 'أربعمية' };
const SUITS = ['S', 'H', 'D', 'C'];
const suitTag = s => `<span class="${RED[s] ? 'red-s' : 'blk-s'}">${suitSvg(s)}</span>`;

let client = null, v = null, sel = null, wasMyTurn = false;

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(v && v.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('baloot-name') || '';
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); };
  $('btnAgain').onclick = () => { send({ t: 'again' }); buzz(30); };
  $('btnQayd').onclick = () => send({ t: 'qaydMode', mode: v && v.qaydMode === 'manual' ? 'strict' : 'manual' });
}

function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase();
  const name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  snd.unlock();
  store.set('baloot-name', name);
  let pid = net.isLocal() ? null : store.get('baloot-pid');
  if (!pid) { pid = 'b' + Math.random().toString(36).slice(2, 10); if (!net.isLocal()) store.set('baloot-pid', pid); }
  window.__pid = pid;
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'جاري الدخول…';
  try { client = await net.joinHost(code, pid, name); }
  catch (e) {
    $('btnJoin').disabled = false; $('btnJoin').textContent = 'اجلس على الطاولة';
    $('joinErr').textContent = 'ما لقينا المجلس. تأكد من الرمز وإن التلفزيون فاتح اللعبة.'; return;
  }
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { v = m.v; render(); }
    else if (m && m.t === 'full') { $('joinErr').textContent = 'الطاولة مليانة (٤ لاعبين)'; show('pJoin'); }
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
}

function show(id) {
  ['pJoin', 'pLobby', 'pGame', 'pEnd'].forEach(x => $(x).classList.toggle('hidden', x !== id));
}

const nameOf = i => (v.seats[i] ? v.seats[i].name : 'آلي');

function render() {
  if (!v || v.full) return;
  if (v.phase === 'lobby') return renderLobby();
  if (v.phase === 'matchEnd') return renderEnd();
  show('pGame');
  renderGame();
}

function renderLobby() {
  show('pLobby');
  $('pMe').textContent = nameOf(v.seat);
  $('pCross').innerHTML = [0, 1, 2, 3].map(i => {
    const s = v.seats[i];
    return `<button class="p-seat q${i} t${i % 2}${s ? ' on' : ''}${i === v.seat ? ' me' : ''}" data-s="${i}">${s ? esc(s.name) : 'اجلس هنا'}</button>`;
  }).join('');
  $('pCross').querySelectorAll('.p-seat').forEach(b => { b.onclick = () => { send({ t: 'sit', seat: +b.dataset.s }); buzz(15); }; });
  $('btnQayd').textContent = v.qaydMode === 'manual' ? '⚖️ التقييد: يدوي — اللي يغلط ينقيّد (اضغط للتغيير)' : '🔒 التقييد: مقفول — الجوال يمنع الغلط (اضغط للتغيير)';
}

function renderEnd() {
  show('pEnd');
  const my = v.seat % 2;
  const won = v.matchWinner === my;
  $('peBig').textContent = won ? '♛' : '☕';
  $('peTitle').textContent = won ? 'كسبتوا الصكة!' : 'راحت عليكم الصكة';
  $('peSub').textContent = `لنا ${AR(v.score[my])} — لهم ${AR(v.score[1 - my])}`;
  $('btnAgain').classList.remove('hidden');
}

function contractText(c) {
  if (!c) return '';
  const mult = c.mult > 1 ? ` · ${c.gahwa ? 'قهوة' : ['', '', 'دبل', 'ثري', 'فور'][c.mult]}` : '';
  return `${c.mode === 'sun' ? 'صن' : 'حكم ' + suitTag(c.trump)}<small>${esc(nameOf(c.buyer))}${mult}</small>`;
}

function renderGame() {
  const my = v.seat % 2;
  $('pgUs').textContent = AR(v.score[my]);
  $('pgThem').textContent = AR(v.score[1 - my]);
  $('pgContract').innerHTML = contractText(v.contract);
  const myTurn = (v.phase === 'play' && v.turn === v.seat) || (v.phase === 'bid' && v.bidOpts.length > 0) || !!v.dblOpts;
  if (myTurn && !wasMyTurn) { buzz([40, 60, 40]); snd.tick(); }
  wasMyTurn = myTurn;
  const st = $('pgStatus');
  st.className = 'pg-status' + (myTurn ? ' my' : '');
  const acts = [];

  if (v.phase === 'bid') {
    st.textContent = v.bidOpts.length ? (v.round === 1 ? 'دورك: تشتري؟' : 'الدور الثاني: تشتري؟') : `ينتظر ${nameOf(v.turn)} يقرر…`;
    const bids = v.bids.map(b => `${esc(nameOf(b.seat))}: ${{ pass: 'بس', hokm: 'حكم', sun: 'صن', ashkal: 'أشكال', hokm2: 'حكم' }[b.v]}`).join(' · ');
    acts.push(`<div class="mini-face">${cardHTML(v.face || 'AS')}<div>الورقة المكشوفة<br><small>${bids || '&nbsp;'}</small></div></div>`);
    if (v.bidOpts.length) {
      const o = v.bidOpts;
      const row1 = [];
      if (o.includes('hokm')) row1.push(`<button class="act gold" data-bid="hokm">حكم ${suitTag(v.faceSuit)}</button>`);
      if (o.includes('sun')) row1.push(`<button class="act gold" data-bid="sun">صن</button>`);
      if (o.includes('ashkal')) row1.push(`<button class="act" data-bid="ashkal">أشكال</button>`);
      acts.push(`<div class="act-row">${row1.join('')}</div>`);
      if (o.includes('hokm2')) {
        acts.push(`<div class="act-row">${SUITS.filter(s => s !== v.faceSuit).map(s => `<button class="act ${RED[s] ? 'suit-r' : 'suit-b'}" data-bid="hokm2" data-suit="${s}">حكم ${suitSvg(s)}</button>`).join('')}</div>`);
      }
      acts.push(`<div class="act-row"><button class="act ghost" data-bid="pass">بَس</button></div>`);
    }
  } else if (v.phase === 'contract') {
    st.textContent = 'توزيع باقي الورق…';
  } else if (v.phase === 'redeal') {
    st.textContent = 'محد اشترى… تُعاد التوزيعة';
  } else if (v.phase === 'double') {
    if (v.dblOpts) {
      const lvl = v.dblOpts.level;
      st.textContent = lvl === 1 ? 'تبي تدبل على المشتري؟' : lvl === 4 ? 'تبيها قهوة؟ اللي يكسب ياخذ الصكة' : `تبي ترد بـ${v.dblOpts.name}؟`;
      acts.push(`<div class="act-row"><button class="act red" data-dbl="1">${v.dblOpts.name}${lvl < 4 ? ' ×' + AR(lvl + 1) : ''}</button><button class="act ghost" data-dbl="0">لا</button></div>`);
    } else st.textContent = 'ينتظرون قرار الدبل…';
  } else if (v.phase === 'play' || v.phase === 'trickEnd') {
    st.textContent = v.phase === 'play' && v.turn === v.seat ? (sel ? 'اضغط الورقة مرة ثانية عشان تلعبها' : 'دورك: اختر ورقة') : v.phase === 'play' ? `دور ${nameOf(v.turn)}` : '…';
    if (v.trick.length) {
      acts.push(`<div class="mini-trick">${v.trick.map(p => `<div>${cardHTML(p.card)}<div class="who">${esc(nameOf(p.seat))}</div></div>`).join('')}</div>`);
    }
    if (v.projects.length) {
      acts.push(`<div class="act-row"><button class="proj-chip${v.declare ? '' : ' off'}" data-decl="1">📜 مشروعك: <b>${v.projects.map(p => PROJ_AR[p]).join(' + ')}</b> — ${v.declare ? 'بيُعلن مع ورقتك ✓' : 'ما راح تعلنه'}</button></div>`);
    }
    if (false && v.canQayd) acts.push(`<button class="qayd-btn" data-qayd="1">⚖️ قيد! (خصمك غلط)</button>`);
  } else if (v.phase === 'handEnd' && v.result) {
    const r = v.result;
    const label = r.forced ? r.forced.reason : r.kaboot >= 0 ? 'كبوت' : r.made ? 'ماشية' : 'خسرانة';
    st.textContent = label;
    acts.push(`<div class="act-row"><div class="proj-chip">هالجولة: لنا ${AR(r.add[my])} — لهم ${AR(r.add[1 - my])}</div></div>`);
  }
  $('pgActions').innerHTML = acts.join('');
  $('pgActions').querySelectorAll('[data-bid]').forEach(b => { b.onclick = () => { send({ t: 'bid', v: b.dataset.bid, suit: b.dataset.suit }); buzz(20); }; });
  $('pgActions').querySelectorAll('[data-dbl]').forEach(b => { b.onclick = () => { send({ t: 'dbl', yes: b.dataset.dbl === '1' }); buzz(20); }; });
  $('pgActions').querySelectorAll('[data-decl]').forEach(b => { b.onclick = () => send({ t: 'decl', on: !v.declare }); });
  $('pgActions').querySelectorAll('[data-qayd]').forEach(b => {
    b.onclick = () => { if (confirm('متأكد؟ إذا ما فيه غلط، الجولة تروح للخصم')) { send({ t: 'qayd' }); buzz([60, 40, 60]); } };
  });
  renderHand();
}

function renderHand() {
  const hand = v.hand || [];
  const canPlay = v.phase === 'play' && v.turn === v.seat;
  if (!canPlay || !hand.includes(sel)) sel = null;
  const el = $('pgHand');
  el.classList.toggle('myturn', canPlay);
  el.innerHTML = hand.map(c => cardHTML(c, (canPlay && !v.legal.includes(c) ? 'dim' : '') + (c === sel ? ' sel' : ''))).join('');
  const n = hand.length, mid = (n - 1) / 2;
  el.querySelectorAll('.pc').forEach((cEl, i) => { const d = i - mid; cEl.style.setProperty('--r', (d * 3.2) + 'deg'); cEl.style.setProperty('--y', (d * d * 1.6) + 'px'); });
  el.querySelectorAll('.pc').forEach(cEl => {
    cEl.onclick = () => {
      const c = cEl.dataset.c;
      if (!canPlay || !v.legal.includes(c)) return;
      if (sel === c) { send({ t: 'play', card: c }); sel = null; buzz(25); snd.card(); }
      else { sel = c; buzz(8); }
      renderGame();
    };
  });
}
