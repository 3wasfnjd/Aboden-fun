import { ING } from './game.js?v=2';
import * as net from './net.js?h=3';
import { keepAwake } from '../../shared/keepawake.js';
import { phoneHome } from '../../shared/homebtn.js';
import { load as loadAudio, unlock, sfx } from './audio.js?v=2';

const $ = id => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } },
};
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };

let client = null, view = null, ingSig = '', wakeLock = null;

export function startPhone() {
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('mtb-name') || '';
  if (!$('inCode').value) $('inCode').focus(); else if (!$('inName').value) $('inName').focus();
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); };
  $('btnNext').onclick = () => { send({ t: 'next' }); buzz(30); };
  const gas = $('gasBtn');
  gas.addEventListener('pointerdown', e => {
    e.preventDefault();
    send({ t: 'gas' });
    sfx.tap();
    gas.classList.add('press'); buzz(15);
    setTimeout(() => gas.classList.remove('press'), 80);
  });
  const fire = $('fireBtn');
  fire.addEventListener('pointerdown', e => {
    e.preventDefault();
    send({ t: 'fire' });
    sfx.tap();
    fire.classList.add('press'); buzz(20);
    setTimeout(() => fire.classList.remove('press'), 80);
  });
  keepAwake();
  phoneHome(() => !!(view && view.phase !== 'lobby'), () => send({ t: 'home' }));
}

function send(m) { if (client) client.send(m); }

async function join() {
  unlock();
  loadAudio({ voices: false, only: ['tap', 'lighter', 'plop', 'burn'] });
  const code = $('inCode').value.trim().toUpperCase();
  const name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  store.set('mtb-name', name);
  let pid = net.isLocal() ? null : store.get('mtb-pid');
  if (!pid) { pid = 'p' + Math.random().toString(36).slice(2, 10); store.set('mtb-pid', pid); }
  window.__pid = pid;
  $('btnJoin').disabled = true;
  $('btnJoin').textContent = 'جاري الدخول…';
  try {
    client = await net.joinHost(code, pid, name);
  } catch (e) {
    $('btnJoin').disabled = false;
    $('btnJoin').textContent = 'ادخل المطبخ';
    $('joinErr').textContent = 'ما لقينا الغرفة. تأكد من الرمز وإن التلفزيون فاتح اللعبة.';
    return;
  }
  client.on('data', onData);
  client.on('lost', () => $('pLost').classList.remove('hidden'));
  client.on('reopen', () => $('pLost').classList.add('hidden'));
  try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* */ }
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && navigator.wakeLock) {
      try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* */ }
    }
  });
  $('pJoin').classList.add('hidden');
  $('pWait').classList.remove('hidden');
}

function onData(m) {
  if (!m) return;
  $('pLost').classList.add('hidden');
  if (m.t === 'view') { const prev = view; view = m.v; render(prev); }
  else if (m.t === 'res') feedback(m.ing, m.r);
  else if (m.t === 'full') { $('joinErr').textContent = 'المطبخ مليان (٨ طبّاخين)'; }
}

function chip(me) { return me ? `<i style="background:${me.color}"></i>${esc(me.name)}` : ''; }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function only(id) {
  ['pJoin', 'pWait', 'pPlay', 'pEnd'].forEach(x => $(x).classList.toggle('hidden', x !== id));
}

function render(prev) {
  const v = view;
  if (v.phase === 'lobby') {
    only('pWait');
    $('pMe').innerHTML = chip(v.me);
    return;
  }
  if (v.phase === 'intro' || v.phase === 'play') {
    only('pPlay');
    $('pMe2').innerHTML = chip(v.me);
    renderIngs(v.ings);
    // الوصفة
    if (v.recipe) {
      $('recipe').classList.remove('hidden');
      $('noRecipe').classList.add('hidden');
      $('rcDish').innerHTML = v.recipe.e + ' ' + v.recipe.n + (v.recipe.vip ? '<span class="rc-badge">👑 مستعجل</span>' : '') +
        (v.recipe.ordered ? '<span class="rc-badge">🔢 بالترتيب</span>' : '');
      $('rcList').innerHTML = v.recipe.ing.map((x, i) => {
        const hid = v.recipe.hidden && v.recipe.hidden[i] && !v.recipe.pot.includes(x);
        const num = v.recipe.ordered ? (i + 1) + '. ' : '';
        return hid ? `<span class="hid">${num}❓ ؟؟؟</span>` : `<span class="${v.recipe.pot.includes(x) ? 'got' : ''}">${num}${ING[x].e} ${ING[x].n}</span>`;
      }).join('');
      if (!prev || !prev.recipe || prev.recipe.n !== v.recipe.n) buzz([60, 40, 60]);
    } else {
      $('recipe').classList.add('hidden');
      $('noRecipe').classList.toggle('hidden', !v.hasOrder);
    }
    let st = '';
    if (v.phase === 'intro') st = 'استعدوا… ⏳';
    else if (v.smoke) st = 'احترقت! استنوا ثانيتين 🔥';
    else if (v.dark) st = 'طفت الكهرباء! تكلموا مع بعض 🔦';
    else if (!v.hasOrder) st = 'بانتظار ضيف… 🚪';
    $('pStatus').textContent = st;
    $('pPlay').classList.toggle('blocked', v.phase === 'intro' || v.smoke);
    const gasOn = v.phase === 'play' && v.gasOff;
    $('gasBtn').classList.toggle('hidden', !gasOn);
    if (gasOn) $('gbBar').style.width = (v.gasPct * 100) + '%';
    if (gasOn && !(prev && prev.gasOff)) buzz([200, 80, 200]);
    const fireOn = v.phase === 'play' && v.fire && v.fireMine < 3;
    $('fireBtn').classList.toggle('hidden', !fireOn);
    if (v.fire) {
      $('fireTxt').textContent = v.fireMine >= 3 ? 'تمام! استنوا الباقين' : `طفّ الحريقة! باقي ${3 - v.fireMine}`;
      $('fbLeft').textContent = v.fireLeft.length ? 'باقي: ' + v.fireLeft.join('، ') : '';
    }
    if (v.fire && !(prev && prev.fire)) buzz([300, 80, 300]);
    if (prev && prev.ings.join() !== v.ings.join() && prev.phase === 'play') buzz([40, 30, 40, 30, 40]);
    return;
  }
  if (v.phase === 'dayEnd' || v.phase === 'final') {
    only('pEnd');
    const r = v.result;
    if (v.phase === 'final') {
      $('peTitle').textContent = 'خلّصتوا الأيام كلها! 🏆';
      $('peStars').textContent = '🪙 ' + v.totalScore;
      $('btnNext').textContent = 'من جديد 🔁';
    } else {
      $('peTitle').textContent = r.passed ? 'عدّى اليوم! 👏' : 'ما عدّى اليوم 😅';
      $('peStars').textContent = r.stars ? '⭐'.repeat(r.stars) : '💔';
      $('btnNext').textContent = r.passed ? (r.last ? 'النتيجة النهائية 🏆' : 'اليوم الجاي ⬅️') : 'عيد اليوم 🔁';
    }
  }
}

function renderIngs(ings) {
  const sig = ings.join(',');
  if (sig === ingSig) return;
  ingSig = sig;
  const g = $('ingGrid');
  g.innerHTML = '';
  g.classList.toggle('many', ings.length > 12);
  ings.forEach(x => {
    const b = document.createElement('button');
    b.className = 'ing';
    b.dataset.ing = x;
    b.innerHTML = `<b>${ING[x].e}</b>${ING[x].n}`;
    // الاختيار يصير عند رفع الإصبع، وبشرط ما تحرك الإصبع (عشان التمرير ما يختار مكوّن بالغلط)
    let down = null;
    b.addEventListener('pointerdown', e => { down = { id: e.pointerId, x: e.clientX, y: e.clientY }; b.classList.add('press'); });
    const cancel = () => { down = null; b.classList.remove('press'); };
    b.addEventListener('pointermove', e => {
      if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) cancel();
    });
    b.addEventListener('pointercancel', cancel);
    b.addEventListener('pointerleave', cancel);
    b.addEventListener('pointerup', e => {
      if (!down || e.pointerId !== down.id) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10;
      down = null;
      setTimeout(() => b.classList.remove('press'), 90);
      if (moved) return;
      send({ t: 'add', ing: x });
      sfx.click();
      buzz(12);
    });
    b.addEventListener('click', e => { if (e.detail === 0) send({ t: 'add', ing: x }); });
    g.appendChild(b);
  });
}

function feedback(ing, r) {
  const b = document.querySelector(`.ing[data-ing="${ing}"]`);
  if (!b) return;
  const cls = r === 'ok' ? 'ok' : (r === 'wrong' || r === 'dup') ? 'bad' : null;
  if (!cls) return;
  b.classList.remove('ok', 'bad'); void b.offsetWidth; b.classList.add(cls);
  if (cls === 'bad') { buzz([80, 40, 120]); sfx.wrong(); } else sfx.pop();
}
