import * as net from './net.js?v=3';
import * as snd from './audio.js?v=3';
import { keepAwake } from '../../shared/keepawake.js';
import { phoneHome } from '../../shared/homebtn.js';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
let client = null, v = null, padSig = '', wasDone = false, wasGot = false;

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(v && v.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('eyes-name') || '';
  $('btnJoin').onclick = join;
  $('btnStart').onclick = () => { send({ t: v && v.phase === 'end' ? 'again' : 'start' }); buzz(30); };
}
function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase(), name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  snd.unlock(); store.set('eyes-name', name);
  let pid = net.isLocal() ? null : store.get('eyes-pid');
  if (!pid) { pid = 'e' + Math.random().toString(36).slice(2, 10); if (!net.isLocal()) store.set('eyes-pid', pid); }
  window.__pid = pid;
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'جاري الدخول…';
  try { client = await net.joinHost(code, pid, name); }
  catch (e) { $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل'; $('joinErr').textContent = 'ما لقينا الغرفة. تأكد من الرمز.'; return; }
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { v = m.v; render(); }
    else if (m && m.t === 'full') $('joinErr').textContent = 'الغرفة مليانة (٨ لاعبين)';
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
}

function render() {
  if (!v || v.phase === 'full') return;
  $('pJoin').classList.add('hidden'); $('pPlay').classList.remove('hidden');
  $('ppMe').innerHTML = `<i style="background:${v.color}"></i>${v.name}`;
  $('ppScore').textContent = AR(v.score);
  const st = $('ppStatus'); st.className = 'pp-status';
  const pad = $('ppPad');
  $('btnStart').classList.toggle('hidden', !(v.phase === 'lobby' || v.phase === 'end'));
  $('btnStart').textContent = v.phase === 'end' ? 'العب مرة ثانية' : 'ابدأ التحدي';
  $('ppFreeze').classList.toggle('hidden', !(v.frozen > 0 && v.phase === 'show'));
  if (v.frozen > 0) $('ppFreezeN').textContent = AR(Math.ceil(v.frozen / 1000));

  if (v.done && !wasDone) { if (v.gotIt) { buzz([30, 40, 30]); } else buzz(300); }
  if (v.tries > 0 && !v.gotIt && !v.done && v.frozen > 0 && !wasGot) buzz(250);
  wasDone = v.done; wasGot = v.frozen > 0;

  if (v.phase === 'lobby') { st.textContent = `أنت داخل ✓ (${AR(v.players)} لاعب) — طالع التلفزيون`; setPad(''); return; }
  if (v.phase === 'end') { st.textContent = v.won ? '👁️ أنت بطل المجلس!' : `ترتيبك: ${AR(v.rank)}`; setPad(''); return; }
  if (v.phase === 'board') { st.textContent = `ترتيبك الحين: ${AR(v.rank)}`; setPad(''); return; }
  if (v.late) { st.textContent = v.final ? 'دخلت وقت عين الصقر… تتفرج هالمرة 👀' : 'بتدخل من التحدي الجاي 👀'; setPad(''); return; }
  if (v.out) { st.textContent = 'طلعت من عين الصقر… شجّع الباقين 👀'; st.classList.add('bad'); setPad(''); return; }
  if (v.phase === 'intro' || v.phase === 'finalIntro') { st.textContent = 'طالع التلفزيون… 👀'; setPad(''); return; }

  const reveal = v.phase === 'reveal';
  if (reveal) { st.textContent = v.gotIt ? `صح! +${AR(v.gain)}` : 'فاتتك هالمرة'; st.classList.add(v.gotIt ? 'ok' : 'bad'); }
  else if (v.done) { st.textContent = v.gotIt ? `✓ صح! +${AR(v.gain)}` : '✗ غلط'; st.classList.add(v.gotIt ? 'ok' : 'bad'); }
  else if (!v.open) st.textContent = v.type === 'cups' ? 'تابع الأرنب على التلفزيون…' : v.type === 'count' ? 'عدّ العملات على التلفزيون…' : 'ركّز…';
  else st.textContent = v.tries ? 'محاولة أخيرة (نص النقاط)' : (v.type === 'cups' ? 'وين الأرنب؟' : v.type === 'count' ? 'كم عملة؟' : 'وينها؟ اضغط رقمها');

  const sig = JSON.stringify([v.type, v.cells, v.n, v.k, v.options, v.round, v.finalRound]);
  if (sig !== padSig) {
    padSig = sig;
    let cols, html = '';
    if (v.type === 'cups') { cols = v.k; for (let i = 0; i < v.k; i++) html += `<button class="pad-btn cup" data-c="${i}">🎩<br>${AR(i + 1)}</button>`; }
    else if (v.type === 'count') { cols = 3; v.options.forEach((o, i) => { html += `<button class="pad-btn wide" data-c="${i}">${AR(o)}</button>`; }); }
    else { cols = v.n; for (let i = 0; i < v.cells; i++) html += `<button class="pad-btn" data-c="${i}">${i + 1}</button>`; }
    pad.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    pad.innerHTML = html;
    pad.querySelectorAll('.pad-btn').forEach(b => { b.onclick = () => { if (b.disabled) return; send({ t: 'ans', cell: +b.dataset.c }); buzz(15); }; });
  }
  pad.querySelectorAll('.pad-btn').forEach(b => {
    const i = +b.dataset.c;
    b.disabled = reveal || v.done || !v.open || v.frozen > 0;
    b.classList.toggle('ans', reveal && i === v.answer);
  });
}
function setPad() { padSig = ''; $('ppPad').innerHTML = ''; }
