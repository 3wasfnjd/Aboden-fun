import * as net from './net.js?h=3';
import { COLORS } from './game.js?v=5';
import { keepAwake } from '../../shared/keepawake.js';
import { joinError } from '../../shared/joinerr.js';
import { phoneHome } from '../../shared/homebtn.js';
import { unlock, sfx } from './audio.js?v=5';

const $ = id => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } },
};
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colorOf = id => COLORS.find(c => c.id === id) || COLORS[0];
const MEDAL = ['🥇', '🥈', '🥉'];

let client = null, view = null;
// التيربو: ضغطات متكررة تعبّيه، والزر يطلقه
let taps = 0, localN = 0;

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(view && view.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('ride-name') || '';
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); sfx.click(); };
  $('btnNext').onclick = () => { send({ t: 'next' }); buzz(30); };
  $('botPlus').onclick = () => { send({ t: 'bots', d: 1 }); sfx.click(); };
  $('botMinus').onclick = () => { send({ t: 'bots', d: -1 }); sfx.click(); };
  $('colorGrid').innerHTML = COLORS.map(c => `<button class="cc" data-c="${c.id}" style="--c:${c.c}"><img src="art/car_${c.id}.webp" alt=""><span>${c.n}</span></button>`).join('');
  $('colorGrid').querySelectorAll('.cc').forEach(b => b.onclick = () => {
    if (b.classList.contains('taken')) return;
    send({ t: 'color', c: b.dataset.c }); store.set('ride-color', b.dataset.c); buzz(20); sfx.click();
  });
  // منطقة الضغط: أي مكان في الشاشة غير زر التيربو
  const pad = $('tapPad');
  pad.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!view || view.phase !== 'race' || !view.car || view.car.fin || view.car.fall) return;
    if (localN >= 1) { flashFull(); return; }
    taps++; localN = Math.min(1, localN + 0.05); paintNitro(localN);
    buzz(8);
    const k = $('tapKnob'); k.classList.remove('hit'); void k.offsetWidth; k.classList.add('hit');
    spark(e.clientX, e.clientY);
  });
  const nb = $('btnNitro');
  nb.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    if (view && view.car && localN >= 1 && view.phase === 'race') {
      flushTaps(); send({ t: 'nitro' }); buzz([60, 30, 140]); sfx.click();
      nb.classList.add('fire'); setTimeout(() => nb.classList.remove('fire'), 600);
      localN = 0; paintNitro(0);
    } else { buzz(10); const h = $('tapHint'); h.classList.remove('nudge'); void h.offsetWidth; h.classList.add('nudge'); }
  });
  ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu'].forEach(ev =>
    $('pPlay').addEventListener(ev, e => e.preventDefault(), { passive: false }));
  setInterval(flushTaps, 90);
  const rot = () => $('rotHint').classList.toggle('show', innerHeight > innerWidth && !$('pPlay').classList.contains('hidden'));
  addEventListener('resize', rot); setInterval(rot, 1000); rot();
}

function flushTaps() {
  if (!taps) return;
  const n = Math.min(3, taps); taps -= n;
  send({ t: 'tap', n });
}
function flashFull() { const nb = $('btnNitro'); nb.classList.remove('shout'); void nb.offsetWidth; nb.classList.add('shout'); buzz(20); }
function spark(x, y) {
  const d = document.createElement('i'); d.className = 'tap-spark'; d.style.left = x + 'px'; d.style.top = y + 'px';
  $('pPlay').appendChild(d); setTimeout(() => d.remove(), 450);
}
function paintNitro(n) {
  const C = 2 * Math.PI * 44;
  $('nbFill').style.strokeDasharray = C; $('nbFill').style.strokeDashoffset = C * (1 - n);
  $('btnNitro').classList.toggle('ready', n >= 1);
  $('tapFill').style.height = Math.round(n * 100) + '%';
  $('tapHint').innerHTML = n >= 1 ? 'التيربو جاهز! اضغط 🔥' : 'اضغط بسرعة! 👆';
  $('tapPad').classList.toggle('full', n >= 1);
}

function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase();
  const name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  unlock();
  store.set('ride-name', name);
  let pid = net.isLocal() ? null : store.get('ride-pid');
  if (!pid) { pid = 'r' + Math.random().toString(36).slice(2, 10); if (!net.isLocal()) store.set('ride-pid', pid); }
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
  } catch (e) {
    clearTimeout(slow);
    $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل السباق';
    $('joinErr').textContent = joinError(e, code); if (e && e.type === 'peer-unavailable') { $('inCode').value = ''; $('inCode').focus(); } return;
  }
  clearTimeout(slow);
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { const prev = view; view = m.v; render(prev); }
    else if (m && m.t === 'full') $('joinErr').textContent = 'السباق مليان (٨ سائقين)';
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
  client.on('reopen', () => $('pLost').classList.add('hidden'));
  only('pWait');
  const pref = store.get('ride-color');
  if (pref) setTimeout(() => send({ t: 'color', c: pref }), 400);
}

function only(id) { ['pJoin', 'pWait', 'pPlay', 'pEnd'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
const chip = me => me ? `<i style="background:${colorOf(me.color).c}"></i>${esc(me.name)}` : '';

function render(prev) {
  const v = view, me = v.me;
  if (v.phase === 'lobby') {
    only('pWait');
    $('pMe').innerHTML = chip(me);
    if (me) $('myCar').src = `art/car_${me.color}.webp`;
    $('colorGrid').querySelectorAll('.cc').forEach(b => {
      b.classList.toggle('sel', !!me && b.dataset.c === me.color);
      b.classList.toggle('taken', !!me && b.dataset.c !== me.color && (v.taken || []).includes(b.dataset.c));
    });
    $('botN').textContent = v.bots ? `🤖 ${AR(v.bots)} بوت` : '🤖 بدون بوتات';
    return;
  }
  if (v.phase === 'final') {
    only('pEnd');
    $('peBig').textContent = v.rank && v.rank <= 3 ? MEDAL[v.rank - 1] : '🚗';
    $('peTitle').textContent = v.rank === 1 ? 'أنت بطل الجسور! 🏆' : `ترتيبك: ${AR(v.rank || '-')}`;
    $('peSub').textContent = `نقاطك ${AR(me ? me.pts : 0)}` + (v.top && v.top[0] ? `  —  البطل: ${v.top[0].name}` : '');
    if (!prev || prev.phase !== 'final') buzz(v.rank === 1 ? [100, 50, 100, 50, 300] : 60);
    return;
  }
  only('pPlay');
  const col = me ? colorOf(me.color).c : '#2fa8ff';
  document.documentElement.style.setProperty('--me', col);
  $('pMe2').innerHTML = chip(me);
  $('pCarImg').src = `art/car_${me ? me.color : 'blue'}.webp`;
  const c = v.car;
  let ov = '';
  if (v.phase === 'intro') ov = `<div class="mid">السباق ${AR(v.race)} من ${AR(v.races)}</div>${esc(v.track || '')}<br><small>السيارة تمشي لحالها — اضغط بسرعة تعبّي التيربو 🔥</small>`;
  else if (v.phase === 'count') ov = `<div class="big">${AR(v.count)}</div>استعد…`;
  else if (v.phase === 'results') ov = v.res ? `<div class="big">${v.res.place <= 3 ? MEDAL[v.res.place - 1] : AR(v.res.place)}</div>+${AR(v.res.pts)} نقطة — مجموعك ${AR(me.pts)}` : 'انتهى السباق';
  else if (me && me.spect && !c) ov = '<div class="big">👀</div>بتدخل السباق الجاي';
  else if (c && c.fall) ov = '<div class="big">😱</div>طحت! راجع على الطريق…';
  else if (c && c.fin) ov = `<div class="big">🏁</div>وصلت ${AR(c.fin)}!`;
  $('ppOv').innerHTML = ov; $('ppOv').classList.toggle('hidden', !ov);
  if (c) {
    $('ppPlace').innerHTML = `${AR(c.place)}<small> من ${AR(c.of)}</small>`;
    $('ppProg').style.width = c.prog + '%';
    $('pPlay').classList.toggle('boosting', !!c.boost);
    // نعتمد على التلفزيون، بس ما نرجّع العداد لورا وأنت تضغط
    const srv = v.phase === 'race' ? c.nitro || 0 : 0;
    if (v.phase !== 'race' || srv >= 1 || srv > localN || (prev && prev.car && prev.car.nitro > srv + 0.3)) localN = srv;
    paintNitro(localN);
    if (prev && prev.car && (prev.car.nitro || 0) < 1 && c.nitro >= 1) buzz([40, 30, 40]);
    const pc = prev && prev.car;
    if (pc) {
      if (!pc.fall && c.fall) buzz([250, 80, 250]);
      if (!pc.stun && c.stun) buzz([90, 40, 90]);
      if (!pc.boost && c.boost) buzz(40);
      if (!pc.fin && c.fin) { buzz([60, 40, 60, 40, 200]); sfx.join(); }
      if (c.place < pc.place) $('ppPlace').classList.add('up'), setTimeout(() => $('ppPlace').classList.remove('up'), 500);
    }
  }
  if (v.phase === 'count' && (!prev || prev.count !== v.count)) buzz(30);
  if (v.phase === 'race' && prev && prev.phase === 'count') buzz(120);
}
