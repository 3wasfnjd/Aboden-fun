import { Guess, CFG } from './game.js?v=5';
import * as net from './net.js?h=2';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { unlock, ready as audioReady, sfx, music, loadMusic, onState } from './audio.js?v=5';

const $ = id => document.getElementById(id);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
const IMG = id => `img/${id}.webp`, MACRO = id => `img/${id}_m.webp`;
const tilt = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return ((h % 9) - 4) * 0.8; };

let g, host, lastPhase = null, sendClock = 0;
const sent = new Map();
const preloaded = new Set();
function preload(id) { if (preloaded.has(id)) return; preloaded.add(id); [IMG(id), MACRO(id)].forEach(u => { const i = new Image(); i.src = u; }); }

function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); $('stage').style.transform = `translate(-50%,-50%) scale(${s})`; }

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit(); addEventListener('resize', fit);
  unlock(); loadMusic(new URL('../audio/case.mp3', import.meta.url).href);
  addEventListener('pointerdown', () => unlock()); addEventListener('keydown', () => unlock());
  onState(soundUi); setInterval(soundUi, 1000);
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);

  let items = [];
  try { items = (await (await fetch('data/items.json?v=' + Date.now().toString(36).slice(0, 5))).json()).items; } catch (e) { $('netStatus').textContent = '⚠️ ما قدرنا نحمّل الصور'; }
  let seen = []; try { seen = JSON.parse(store.get('guess-seen') || '[]'); } catch (e) { /* */ }
  g = new Guess(items, { seen });
  window.__guess = g;
  tvHome($('stage'), () => g.phase !== 'lobby', () => g.home(), 'top');

  $('netStatus').textContent = 'جاري تجهيز التحقيق…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) { try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; } }
  if (!host) $('netStatus').textContent = '⚠️ ما قدرنا نفتح التحقيق. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')';
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : '';
    const base = location.origin + location.pathname;
    const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
    window.__joinUrl = url;
    $('roomCode').textContent = host.code; $('jbCode').textContent = host.code;
    $('joinUrl').textContent = base.replace(/^https?:\/\//, '').replace(/\/$/, '');
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 1, scalable: true }); $('jbQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); }
    catch (e) { $('qr').textContent = 'افتح الرابط واكتب الرمز'; }
    host.on('connect', (pid, m) => { if (!g.addPlayer(pid, m.name)) host.send(pid, { t: 'full' }); sent.delete(pid); });
    host.on('close', pid => { g.setDisconnected(pid); sent.delete(pid); });
    host.on('data', (pid, m) => {
      if (!m) return;
      if (m.t === 'pick') g.answer(pid, m.i | 0);
      else if (m.t === 'start') g.start();
      else if (m.t === 'home') g.home();
    });
  }
  addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && (g.phase === 'lobby' || g.phase === 'final')) g.start(); });

  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    g.tick(dt);
    g.takeFx().forEach(onFx);
    render();
    sendClock -= dt;
    if (sendClock <= 0 && host) { broadcast(); sendClock = 0.1; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function broadcast() {
  for (const p of g.players) {
    if (!p.connected) continue;
    const s = JSON.stringify(g.viewFor(p.id));
    if (sent.get(p.id) !== s) { sent.set(p.id, s); host.send(p.id, { t: 'view', v: JSON.parse(s) }); }
  }
}

function soundUi() {
  const ok = audioReady();
  $('soundState').classList.toggle('ok', ok);
  $('soundState').innerHTML = ok ? '🔊 الصوت شغّال' : '🔇 الصوت مقفل — اضغط <b>OK</b> بالريموت أو المس الشاشة';
  $('tvTapAudio').classList.toggle('hidden', ok || !g || g.phase === 'lobby');
  if (ok && g) music(true, g.phase === 'ask' ? 0.22 : 0.3);
}

const polHTML = (p, extra = '') => `<div class="pol ${extra}" data-id="${esc(p.id)}" style="--r:${tilt(p.id)}deg"><span class="pin"></span><div class="ph" style="background:${p.ink}">${esc([...p.name][0] || '؟')}</div><div class="nm">${esc(p.name)}</div><div class="sc">${AR(p.score)} نقطة</div></div>`;

function onFx(f) {
  switch (f.k) {
    case 'join': sfx.join(); lobbySig = ''; break;
    case 'intro': {
      sfx.paper();
      store.set('guess-seen', JSON.stringify(g.seen.slice(-2000)));
      const it = g.q.item;
      preload(it.id);
      const nxt = g.deck[g.round]; if (nxt) preload(nxt.id);
      $('reveal').classList.add('hidden');
      $('ccN').textContent = AR(g.round);
      $('caseCard').classList.remove('hidden');
      $('caseTag').textContent = `القضية ${AR(g.round)} من ${AR(g.deck.length)}`;
      $('lensImg').src = MACRO(it.id);
      $('fog').classList.remove('off');
      $('lensWrap').classList.remove('away');
      [0, 1, 2, 3].forEach(i => { const n = $('n' + i); n.classList.remove('pop', 'dim', 'circled'); n.style.visibility = 'hidden'; n.querySelector('b').textContent = g.q.opts[i]; });
      $('timerN').textContent = AR(CFG.ASK); $('timer').classList.remove('low');
      polSig = '';
      break;
    }
    case 'ask':
      $('caseCard').classList.add('hidden');
      $('fog').classList.add('off'); sfx.shutter();
      [0, 1, 2, 3].forEach(i => { const n = $('n' + i); n.style.visibility = ''; void n.offsetWidth; n.classList.add('pop'); });
      setTimeout(() => sfx.pin(), 120); setTimeout(() => sfx.pin(), 260); setTimeout(() => sfx.pin(), 400);
      break;
    case 'tick': sfx.tock(f.n); break;
    case 'wrong': sfx.wrong(); polSig = ''; break;
    case 'right': sfx.stamp(); polSig = ''; break;
    case 'timeout': sfx.none(); break;
    case 'reveal': {
      const q = g.q;
      [0, 1, 2, 3].forEach(i => $('n' + i).classList.toggle('dim', i !== q.correct));
      $('n' + q.correct).classList.add('circled');
      setTimeout(() => showReveal(q), 1300);
      break;
    }
    case 'final': sfx.champ(); renderFinal(); break;
    case 'lobby': lobbySig = ''; break;
  }
}

function showReveal(q) {
  if (g.q !== q || g.phase !== 'reveal') return;
  sfx.shutter(); setTimeout(() => sfx.stamp(), 900);
  $('fullImg').src = IMG(q.item.id); $('miniImg').src = MACRO(q.item.id);
  $('revCap').textContent = q.item.ar;
  const st = $('revStamp');
  if (q.winner) {
    const p = g.player(q.winner) || { name: '' };
    st.textContent = 'تم الحل!'; st.classList.remove('nope');
    const secs = Math.max(1, Math.round(q.winT));
    $('winNote').innerHTML = `⚡ ${esc(p.name)} حلّها بعد ${AR(secs)} ${secs <= 10 ? 'ثواني' : 'ثانية'}<b>+${AR(q.pts)}</b>`;
  } else {
    st.textContent = 'قضية مقفلة'; st.classList.add('nope');
    $('winNote').innerHTML = 'محد عرفها هالمرة 🤷<b>الجاية أسهل؟</b>';
  }
  ['bigPol', 'mini', 'winNote'].forEach(id => { const e = $(id); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; });
  st.style.animation = 'none'; void st.offsetWidth; st.style.animation = '';
  $('reveal').classList.remove('hidden');
}

let lobbySig = '', polSig = '';
function render() {
  const ph = g.phase, splash = !!$('splash');
  if (ph !== lastPhase) {
    $('game').classList.toggle('hidden', !(ph === 'intro' || ph === 'ask' || ph === 'reveal'));
    $('final').classList.toggle('hidden', ph !== 'final');
    if (ph === 'lobby') lobbySig = '';
    lastPhase = ph;
  }
  $('lobby').classList.toggle('hidden', !(ph === 'lobby' && !splash));
  if (ph === 'lobby') return renderLobby();
  if (ph === 'final') return;
  if (ph === 'ask') {
    const n = Math.ceil(g.phaseT);
    $('timerN').textContent = AR(n);
    $('timer').classList.toggle('low', n <= 5);
  }
  const q = g.q;
  const sig = g.players.map(p => p.id + p.name + p.score + p.connected + (q && q.locked.has(p.id)) + (q && q.winner === p.id) + p.late).join('|');
  if (sig !== polSig) {
    polSig = sig;
    const ps = g.players.filter(p => p.connected || p.score);
    $('pols').classList.toggle('many', ps.length > 4);
    $('pols').innerHTML = ps.map(p => {
      const out = q && q.locked.has(p.id), won = q && q.winner === p.id;
      return polHTML(p, out ? 'out' : '').replace('</div></div>', '</div>' + (won ? '<div class="stamp in">حلّها!</div>' : out ? '<div class="stamp in">غلط</div>' : '') + '</div>');
    }).join('');
  }
}

function renderLobby() {
  const ps = g.active();
  const sig = ps.map(p => p.id + p.name).join('|');
  if (sig === lobbySig) return;
  const old = new Set((lobbySig || '').split('|').map(s => s.slice(0, 9)));
  lobbySig = sig;
  $('pCount').textContent = AR(ps.length);
  $('lobbyList').innerHTML = ps.map(p => polHTML(p, old.has(p.id.slice(0, 9)) ? '' : 'new')).join('');
  $('lobbyHint').textContent = !ps.length ? 'بانتظار أول محقق…' : 'جاهزين؟ اضغطوا «ابدأ التحقيق» من أي جوال 🔎';
}

function renderFinal() {
  const st = g.standings();
  const order = [st[1], st[0], st[2]], cls = ['p2', 'p1', 'p3'], rk = ['الثاني', 'الأول', 'الثالث'];
  $('podium').innerHTML = order.map((p, i) => p ? polHTML(p, cls[i]).replace('</div></div>', `</div><div class="stamp rank">${rk[i]}</div></div>`) : '').join('');
  $('fRest').textContent = st.slice(3).map((p, i) => `${AR(i + 4)}. ${p.name} (${AR(p.score)})`).join('  ·  ');
}
