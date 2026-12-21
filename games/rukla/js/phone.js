import * as net from './net.js?v=2';
import { COLORS, COL_AR } from './game.js?v=2';
import { keepAwake } from '../../shared/keepawake.js';
import { joinError } from '../../shared/joinerr.js';
import { phoneHome } from '../../shared/homebtn.js';
import { unlock, sfx } from './audio.js?v=2';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colorOf = id => COLORS.find(c => c.id === id) || COLORS[0];

let client = null, view = null;
// حالة التسديد على الجوال
const aim = { zone: null, t0: 0, on: false, sent: false, key: '' };
let guessKey = '';

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(view && view.ph !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('rk-name') || '';
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); sfx.click(); };
  $('btnAgain').onclick = () => { send({ t: 'again' }); buzz(30); sfx.click(); };
  $('botPlus').onclick = () => { send({ t: 'bots', d: 1 }); sfx.click(); };
  $('botMinus').onclick = () => { send({ t: 'bots', d: -1 }); sfx.click(); };
  $('jerseys').innerHTML = COLORS.map(c => `<button class="jy" data-c="${c.id}" style="--c:${c.c}"><img src="art/kicker_${c.id}.webp?v=2" alt=""><span>${c.n}</span></button>`).join('');
  $('jerseys').querySelectorAll('.jy').forEach(b => b.onclick = () => {
    if (b.classList.contains('taken')) return;
    send({ t: 'color', c: b.dataset.c }); store.set('rk-color', b.dataset.c); buzz(20); sfx.click();
  });
  // اختيار الزاوية
  $('pgoal').querySelectorAll('.z').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!view || !view.mine || view.ph !== 'aim' || aim.sent) return;
    aim.zone = +b.dataset.z; aim.t0 = performance.now(); aim.on = true;
    $('pgoal').querySelectorAll('.z').forEach(z => z.classList.toggle('sel', z === b));
    $('pgoal').classList.add('locked');
    const row = Math.floor(aim.zone / 3);
    const [g0, g1] = (view.golds || [[0.7, 0.8], [0.64, 0.82]])[row];
    $('mGold').style.left = (g0 * 100) + '%'; $('mGold').style.width = ((g1 - g0) * 100) + '%';
    const over = row === 0 ? 0.9 : 0.95; $('mOver').style.width = ((1 - over) * 100) + '%';
    $('meter').classList.remove('hidden'); $('btnShoot').classList.remove('hidden');
    $('kStep').textContent = 'وقّف العداد بالذهبي ⭐';
    $('kTip').textContent = row === 0 ? 'الزاوية العليا: الأحمر = فوق العارضة! (اضغط على الزاوية مرة ثانية تغيّر)' : 'الأرضية أضمن، بس الحارس يوصلها أسهل (تقدر تغيّر الزاوية)';
    buzz(15); sfx.click();
  }));
  $('btnShoot').addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!aim.on || aim.sent || aim.zone == null) return;
    const p = meterValue();
    aim.sent = true; aim.on = false;
    send({ t: 'shoot', z: aim.zone, p: Math.round(p * 1000) / 1000 });
    buzz([40, 30, 90]); sfx.kick();
    $('btnShoot').classList.add('hidden');
    $('kStep').textContent = 'انطلقت! طالع التلفزيون 📺';
    needle(p);
  });
  $('kGuess').querySelectorAll('.g-btns button').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!view || view.mine || (view.ph !== 'aim' && view.ph !== 'turn') || view.guess != null || $('kGuess').dataset.locked === '1') return;
    const c = +b.dataset.g; send({ t: 'guess', c }); $('kGuess').dataset.locked = '1';
    b.classList.add('sel'); $('kGuess').querySelector('.g-btns').classList.add('locked');
    $('gLock').textContent = `توقعت ${COL_AR[c]} 🔮 — ننتظر الركلة`;
    buzz(20); sfx.click();
  }));
  ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu'].forEach(ev => $('pGame').addEventListener(ev, e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, { passive: false }));
  requestAnimationFrame(loop);
}

// عداد القوة: ذهاب وإياب ثابت السرعة
function meterValue() {
  const sp = (view && view.speed) || 0.9;
  const ph = ((performance.now() - aim.t0) / 1000 * sp) % 1;
  return ph < 0.5 ? ph * 2 : 2 - ph * 2;
}
function needle(p) { $('mNeedle').style.left = (p * 100) + '%'; }
function loop() {
  if (aim.on && !aim.sent) needle(meterValue());
  if (view && view.ph === 'aim' && aimLeftAt) {
    const left = Math.max(0, Math.ceil(aimLeftAt - performance.now() / 1000));
    $('kLeft').textContent = AR(left);
  }
  requestAnimationFrame(loop);
}
function resetAim() {
  $('pgoal').querySelectorAll('.z').forEach(z => z.classList.remove('sel'));
  $('pgoal').classList.remove('locked');
  $('meter').classList.add('hidden'); $('btnShoot').classList.add('hidden');
  $('kStep').textContent = 'اختر الزاوية 🎯';
  $('kTip').textContent = 'الزوايا العليا أصعب على الحارس… وأخطر عليك';
}

function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase();
  const name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  unlock(); store.set('rk-name', name);
  let pid = net.isLocal() ? null : store.get('rk-pid');
  if (!pid) { pid = 'k' + Math.random().toString(36).slice(2, 10); if (!net.isLocal()) store.set('rk-pid', pid); }
  window.__pid = pid;
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'جاري الدخول…';
  const slow = setTimeout(() => { $('btnJoin').textContent = 'نجرب طريق ثاني… لحظات'; }, 9000);
  try {
    try { client = await net.joinHost(code, pid, name); }
    catch (e1) { if (!e1 || e1.type !== 'timeout') throw e1; $('btnJoin').textContent = 'نحاول مرة ثانية…'; client = await net.joinHost(code, pid, name); }
  } catch (e) {
    clearTimeout(slow); $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل الملعب';
    $('joinErr').textContent = joinError(e, code); if (e && e.type === 'peer-unavailable') { $('inCode').value = ''; $('inCode').focus(); } return;
  }
  clearTimeout(slow);
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { const prev = view; view = m.v; render(prev); }
    else if (m && m.t === 'full') $('joinErr').textContent = 'الملعب مليان';
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
  client.on('reopen', () => $('pLost').classList.add('hidden'));
  only('pWait');
  const pref = store.get('rk-color'); if (pref) setTimeout(() => send({ t: 'color', c: pref }), 400);
}

function only(id) { ['pJoin', 'pWait', 'pGame', 'pEnd'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
function sub(id) { ['kAim', 'kGuess', 'kMsg'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
const chip = me => me ? `<i style="background:${colorOf(me.color).c}"></i>${esc(me.name)}` : '';
let aimLeftAt = 0;

function render(prev) {
  const v = view, me = v.me;
  if (me) document.documentElement.style.setProperty('--c', colorOf(me.color).c);
  if (v.ph === 'lobby') {
    only('pWait');
    $('pMe').innerHTML = chip(me);
    $('jerseys').querySelectorAll('.jy').forEach(b => {
      b.classList.toggle('sel', !!me && b.dataset.c === me.color);
      b.classList.toggle('taken', !!me && b.dataset.c !== me.color && (v.taken || []).includes(b.dataset.c));
    });
    $('botN').textContent = v.bots ? `🤖 ${AR(v.bots)} بوت` : '🤖 بدون بوتات';
    return;
  }
  if (v.ph === 'final') {
    only('pEnd');
    $('peTitle').textContent = v.champ ? 'أنت بطل الحارة! 🏆' : `مركزك: ${AR(v.rank || '-')}`;
    $('peSub').textContent = `نقاطك ${AR(me ? me.pts : 0)}` + (v.top && v.top[0] && !v.champ ? `  —  البطل: ${v.top[0].name}` : '');
    if (!prev || prev.ph !== 'final') buzz(v.champ ? [100, 50, 100, 50, 400] : 80);
    return;
  }
  only('pGame');
  $('pMe2').innerHTML = chip(me);
  $('pgPts').textContent = AR(me ? me.pts : 0);
  $('pgDots').innerHTML = (me ? Array.from({ length: v.kicks }, (_, i) => `<i class="${me.res[i] === true ? 'g' : me.res[i] === false ? 'm' : ''}"></i>`) : []).join('');
  const key = v.ph + ':' + v.kick + ':' + (v.kicker ? v.kicker.id : '') + ':' + (v.sd ? 's' : '');
  if (v.ph === 'aim' && v.mine) {
    sub('kAim');
    if (aim.key !== key) { aim.key = key; aim.sent = false; aim.on = false; aim.zone = null; resetAim(); aimLeftAt = performance.now() / 1000 + (v.left || 13); buzz([80, 40, 80]); sfx.join(); }
    return;
  }
  if ((v.ph === 'aim' || v.ph === 'turn') && !v.mine && v.kicker) {
    sub('kGuess');
    if (guessKey !== key.replace(/^(aim|turn)/, 'x')) {
      guessKey = key.replace(/^(aim|turn)/, 'x');
      $('kGuess').dataset.locked = v.guess != null ? '1' : '0';
      $('kGuess').querySelectorAll('.g-btns button').forEach(b => b.classList.toggle('sel', v.guess === +b.dataset.g));
      $('kGuess').querySelector('.g-btns').classList.toggle('locked', v.guess != null);
      $('gLock').textContent = v.guess != null ? `توقعت ${COL_AR[v.guess]} 🔮` : '';
    }
    $('gWho').innerHTML = `<img src="art/kicker_${v.kicker.color}.webp?v=2" alt=""><span>الدور على <b style="color:${colorOf(v.kicker.color).c}">${esc(v.kicker.name)}</b></span>`;
    return;
  }
  sub('kMsg');
  let h = '';
  if (v.ph === 'intro') h = `<div class="big">⚽</div><div class="w goal">المباراة بدأت!</div><div class="ln">${AR(v.kicks)} ركلات لكل لاعب — طالع التلفزيون</div>`;
  else if (v.ph === 'turn' && v.mine) { h = `<div class="big">🫵</div><div class="w goal">دورك!</div><div class="ln">استعد… بعد شوي تختار الزاوية</div>`; if (!prev || prev.ph !== 'turn') buzz([60, 40, 60]); }
  else if (v.ph === 'shot' && v.shot) {
    const s = v.shot, w = { goal: 'قووول!', save: 'صدها!', over: 'فوق العارضة!', post: 'القائم!', wide: 'برا!' }[s.result];
    const cls = s.result === 'goal' ? 'goal' : s.result === 'save' ? 'save' : 'miss';
    if (s.mine) {
      h = `<div class="big">${s.result === 'goal' ? '🥳' : s.result === 'save' ? '🧤' : '😬'}</div><div class="w ${cls}">${w}</div><div class="ln">${esc(s.line)}</div>`;
      if (s.bonus.length) h += `<div class="ch">${s.bonus.map(b => `<span>${esc(b)}</span>`).join('')}</div>`;
      if (!prev || prev.ph !== 'shot') setTimeout(() => buzz(s.result === 'goal' ? [80, 40, 80, 40, 200] : 200), 900);
    } else {
      h = `<div class="w ${cls}">${w}</div><div class="ln">${esc(s.line)}</div>`;
      if (s.guessed) h += `<div class="sm">${s.right ? '🔮 توقعك صح! +٢' : `توقعك ما صاب — سددها ${COL_AR[s.col]}`}</div>`;
      if (s.right && (!prev || prev.ph !== 'shot')) setTimeout(() => buzz([40, 30, 40]), 900);
    }
  } else if (v.ph === 'between') h = `<div class="big">📊</div><div class="w goal">مركزك ${AR(v.rank || '-')}</div><div class="ln">${AR(me.pts)} نقطة — الركلة الجاية بعد شوي</div>`;
  else if (v.ph === 'sdIntro') h = `<div class="big">⚡</div><div class="w miss">موت مفاجئ!</div><div class="ln">${v.inSd ? 'أنت فيه! ركلة وحدة تحسم' : 'تفرّج وتوقّع'}</div>`;
  else if (me && me.spect) h = `<div class="big">👀</div><div class="w goal">أنت متفرج</div><div class="ln">توقّع وين يسددون، وتلعب المباراة الجاية</div>`;
  else h = `<div class="big">⚽</div><div class="ln">طالع التلفزيون…</div>`;
  $('kMsg').innerHTML = h;
}
