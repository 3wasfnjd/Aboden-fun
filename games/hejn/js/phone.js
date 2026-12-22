import * as net from './net.js?h=4';
import { keepAwake } from '../../shared/keepawake.js';
import { phoneHome } from '../../shared/homebtn.js';
import { load as loadAudio, unlock, sfx } from './audio.js';
import { COATS, camel as drawCamel, onCamelReady } from './camel.js';

const $ = id => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } },
};
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const AR = ['١', '٢', '٣'];
const MEDAL = ['🥇', '🥈', '🥉'];

let client = null, view = null, pending = 0, wake = null;

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(view && view.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('hejn-name') || '';
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); };
  $('btnNext').onclick = () => { send({ t: 'next' }); buzz(30); };

  const pad = $('pad');
  pad.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!view || view.phase !== 'race' || view.fin || view.stun) return;
    pending++;
    pad.classList.add('press'); setTimeout(() => pad.classList.remove('press'), 60);
    const c = $('padCamel'); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit');
    buzz(8);
  });
  ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu'].forEach(ev =>
    document.getElementById('pRace').addEventListener(ev, e => e.preventDefault(), { passive: false }));
  $('grab').addEventListener('pointerdown', e => { e.preventDefault(); send({ t: 'grab' }); buzz(40); sfx.click(); });
  setInterval(() => { if (pending > 0) { send({ t: 'tap', n: pending }); pending = 0; } }, 50);
  buildCoats();
}

function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase();
  const name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  unlock();
  loadAudio({ voices: false, only: ['tap', 'beep', 'beep_go', 'signal', 'buzz', 'grunt'] });
  store.set('hejn-name', name);
  let pid = net.isLocal() ? null : store.get('hejn-pid');
  if (!pid) { pid = 'h' + Math.random().toString(36).slice(2, 10); store.set('hejn-pid', pid); }
  window.__pid = pid;
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'جاري الدخول…';
  try { client = await net.joinHost(code, pid, name); }
  catch (e) {
    $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل الميدان';
    $('joinErr').textContent = 'ما لقينا الميدان. تأكد من الرمز وإن التلفزيون فاتح اللعبة.'; return;
  }
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { const prev = view; view = m.v; render(prev); }
    else if (m && m.t === 'full') $('joinErr').textContent = 'الميدان مليان (٨ هجّانة)';
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
  client.on('reopen', () => $('pLost').classList.add('hidden'));
  try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* */ }
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && navigator.wakeLock) { try { wake = await navigator.wakeLock.request('screen'); } catch (e) { /* */ } }
  });
  only('pWait');
  setTimeout(() => send({ t: 'coat', coat: myCoat }), 300);
}

function only(id) { ['pJoin', 'pWait', 'pRace', 'pEnd'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chip = me => me ? `<i style="background:${me.color}"></i>${esc(me.name)}` : '';

function render(prev) {
  const v = view;
  if (v.phase === 'lobby') { only('pWait'); $('pMe').innerHTML = chip(v.me); return; }
  if (v.phase === 'intro' || v.phase === 'race') {
    only('pRace');
    $('pMe2').innerHTML = chip(v.me);
    $('pad').style.background = `radial-gradient(circle at 50% 35%, ${v.me ? v.me.color : '#c9a24b'}, #2a0c12 120%)`;
    $('prPlace').textContent = v.place ? `المركز ${v.place} من ${v.of}` : '';
    $('stam').classList.toggle('hidden', !v.stamina);
    if (v.stamina) { $('stamBar').style.width = Math.max(0, v.stam * 100) + '%'; $('stam').classList.toggle('low', v.stam < 0.3); }
    $('grab').classList.toggle('hidden', !v.signals);
    $('grab').classList.toggle('on', !!v.signal);
    if (v.signal && !(prev && prev.signal)) { buzz([60, 30, 60]); sfx.signal(); }
    const ov = $('prOverlay');
    if (v.phase === 'intro') {
      ov.classList.remove('hidden');
      ov.innerHTML = v.count <= 3 ? `<div class="big">${AR[v.count - 1] || ''}</div>استعد…` : 'شوف التلفزيون 📺<br><small style="font-size:22px;opacity:.8">السباق بيبدأ</small>';
      if (prev && prev.count !== v.count && v.count <= 3) { sfx.beep(); buzz(40); }
    } else if (v.fin) {
      ov.classList.remove('hidden');
      ov.innerHTML = `<div class="big">${MEDAL[v.place - 1] || '🏁'}</div>وصلت! المركز ${v.place}`;
    } else if (v.stun) {
      ov.classList.remove('hidden');
      ov.innerHTML = '<div class="big">😵</div>هجينك تعب! استنّى شوي';
      if (!(prev && prev.stun)) { buzz([150, 60, 150]); sfx.buzz(); }
    } else {
      ov.classList.add('hidden');
      if (prev && prev.phase === 'intro') { sfx.go(); buzz(120); }
    }
    $('padText').textContent = v.stamina && v.stam < 0.3 ? 'ريّح شوي!' : 'اضغط!';
    return;
  }
  if (v.phase === 'result') {
    only('pEnd');
    $('pePlace').textContent = MEDAL[v.place - 1] || ('#' + v.place);
    $('peTitle').textContent = `المركز ${v.place} من ${v.of}`;
    $('pePts').textContent = `+${v.pts} نقطة · المجموع ${v.me ? v.me.score : 0}`;
    $('btnNext').classList.add('hidden');
    return;
  }
  if (v.phase === 'final') {
    only('pEnd');
    $('pePlace').textContent = v.rank <= 3 ? MEDAL[v.rank - 1] : '🐪';
    $('peTitle').textContent = v.rank === 1 ? 'أنت بطل الميدان! 🏆' : `ترتيبك النهائي: ${v.rank}`;
    $('pePts').textContent = `مجموعك ${v.me ? v.me.score : 0} نقطة`;
    $('btnNext').classList.remove('hidden');
  }
}

// ---------- اختيار لون الهجين ----------
let myCoat = store.get('hejn-coat') || 'shaala', coatT = 0;
function buildCoats() {
  const grid = $('coatGrid');
  grid.innerHTML = COATS.map(c => `<button class="coat${c.id === myCoat ? ' sel' : ''}" data-coat="${c.id}"><canvas width="120" height="70"></canvas>${c.n}</button>`).join('');
  grid.querySelectorAll('.coat').forEach(b => {
    const g = b.querySelector('canvas').getContext('2d');
    const paint = () => { g.clearRect(0, 0, 120, 70); drawCamel(g, 52, 66, 0.36, 0.8, { coat: b.dataset.coat, color: '#c9a24b' }); };
    paint(); onCamelReady(paint);
    b.onclick = () => {
      myCoat = b.dataset.coat; store.set('hejn-coat', myCoat);
      grid.querySelectorAll('.coat').forEach(x => x.classList.toggle('sel', x === b));
      send({ t: 'coat', coat: myCoat }); buzz(20); sfx.click();
    };
  });
  const pv = $('coatPreview'), g = pv.getContext('2d');
  let last = performance.now();
  const anim = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!$('pWait').classList.contains('hidden')) {
      coatT += dt;
      g.clearRect(0, 0, pv.width, pv.height);
      g.fillStyle = 'rgba(201,162,75,.15)'; g.beginPath(); g.ellipse(230, 214, 170, 14, 0, 0, 7); g.fill();
      drawCamel(g, 200, 214, 1.0, coatT * 7, { coat: myCoat, color: view && view.me ? view.me.color : '#c9a24b', time: coatT, whip: true });
    }
    requestAnimationFrame(anim);
  };
  requestAnimationFrame(anim);
}
