import * as net from './net.js?h=2';
import { keepAwake } from '../../shared/keepawake.js';
import { joinError } from '../../shared/joinerr.js';
import { phoneHome } from '../../shared/homebtn.js';
import { unlock, sfx } from './audio.js?v=5';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MEDAL = ['🥇', '🥈', '🥉'];
let client = null, view = null, myPick = null, pickRound = 0;

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(view && view.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('guess-name') || '';
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); sfx.click(); };
  $('btnNext').onclick = () => { send({ t: 'start' }); buzz(30); };
  document.querySelectorAll('#pGrid .opt').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!view || view.phase !== 'ask' || view.locked || myPick !== null) return;
    myPick = +b.dataset.i; pickRound = view.round;
    b.classList.add('picked'); $('pGrid').classList.add('off');
    send({ t: 'pick', i: myPick }); buzz(25); sfx.pin();
  }));
}

function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase();
  const name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  unlock();
  store.set('guess-name', name);
  let pid = net.isLocal() ? null : store.get('guess-pid');
  if (!pid) { pid = 'g' + Math.random().toString(36).slice(2, 10); if (!net.isLocal()) store.set('guess-pid', pid); }
  window.__pid = pid;
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'جاري الدخول…';
  const slow = setTimeout(() => { $('btnJoin').textContent = 'نجرب طريق ثاني… لحظات'; }, 9000);
  try {
    try { client = await net.joinHost(code, pid, name); }
    catch (e1) {
      if (!e1 || e1.type !== 'timeout') throw e1;
      $('btnJoin').textContent = 'نحاول مرة ثانية…';
      client = await net.joinHost(code, pid, name);
    }
  }
  catch (e) { clearTimeout(slow); $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل التحقيق 🔎'; $('joinErr').textContent = joinError(e, code); if (e && e.type === 'peer-unavailable') { $('inCode').value = ''; $('inCode').focus(); } return; }
  clearTimeout(slow);
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { const prev = view; view = m.v; render(prev); }
    else if (m && m.t === 'full') $('joinErr').textContent = 'التحقيق مليان (١٠ محققين)';
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
  client.on('reopen', () => $('pLost').classList.add('hidden'));
  only('pWait');
}

function only(id) { ['pJoin', 'pWait', 'pPlay', 'pEnd'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
const chip = me => me ? `<i style="background:${me.ink}">${esc([...me.name][0] || '؟')}</i><span>${esc(me.name)}</span>` : '';

function render(prev) {
  const v = view, me = v.me;
  if (v.phase === 'lobby') {
    only('pWait');
    $('pMe').innerHTML = chip(me); $('pN').textContent = `${AR(v.n)} محقق`;
    if (me) { $('myPh').style.background = me.ink; $('myPh').textContent = [...me.name][0] || '؟'; $('myNm').textContent = me.name; }
    return;
  }
  if (v.phase === 'final') {
    only('pEnd');
    $('peBig').textContent = v.rank && v.rank <= 3 ? MEDAL[v.rank - 1] : '🔎';
    $('peTitle').textContent = v.rank === 1 ? 'أنت كبير المحققين! 🏆' : `ترتيبك: ${AR(v.rank || '-')}`;
    $('peSub').textContent = `الأول: ${v.champ}  ·  نقاطك ${AR(me ? me.score : 0)}`;
    return;
  }
  only('pPlay');
  $('pMe2').innerHTML = chip(me);
  $('pRound').textContent = `القضية ${AR(v.round)} من ${AR(v.rounds)}`;
  $('pScore').textContent = `${AR(me ? me.score : 0)} نقطة`;
  if (v.round !== pickRound) { myPick = null; }
  const btns = document.querySelectorAll('#pGrid .opt');
  if (v.opts) btns.forEach((b, i) => { b.querySelector('b').textContent = v.opts[i]; });
  btns.forEach((b, i) => {
    b.classList.toggle('picked', myPick === i || v.pick === i);
    b.style.opacity = v.phase === 'reveal' && i !== v.correct ? .35 : '';
  });
  $('pGrid').classList.toggle('off', v.phase !== 'ask' || v.locked || myPick !== null || (me && me.late));
  $('fuse').style.width = v.phase === 'ask' ? (v.left * 100) + '%' : v.phase === 'intro' ? '100%' : '0%';
  let html = '', soft = false;
  if (me && me.late) html = '👀<br>تتفرج الحين<br><small>بتدخل القضية الجاية</small>';
  else if (v.phase === 'intro') { html = `<div class="big">${AR(v.round)}</div>القضية الجاية…<br><small>طالع التلفزيون 📺</small>`; if (prev && prev.phase !== 'intro') buzz(40); }
  else if (v.phase === 'ask' && v.locked) { html = '<div class="big">✗</div>غلط!<br><small>انتظر القضية الجاية</small>'; soft = true; if (prev && !prev.locked) { buzz([120, 60, 120]); sfx.wrong(); } }
  else if (v.phase === 'reveal') {
    html = v.won ? `<div class="big">✅</div>حلّيتها!<br><span class="ans">+${AR(v.pts)}</span>`
      : `${v.wname ? esc(v.wname) + ' حلّها' : 'محد عرفها'}<br><small>الجواب:</small><span class="ans">${esc(v.answer || '')}</span>`;
    soft = true;
    if (prev && prev.phase !== 'reveal') { if (v.won) { buzz([60, 40, 200]); sfx.right(); } else buzz(60); }
  }
  if (v.phase === 'ask' && prev && prev.phase !== 'ask') { buzz(80); }
  const ov = $('pOv');
  ov.classList.toggle('hidden', !html); ov.classList.toggle('soft', soft);
  if (html && ov.innerHTML !== html) ov.innerHTML = html;
}
