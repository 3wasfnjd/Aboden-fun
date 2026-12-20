import * as net from './net.js?v=4';
import { COLORS, CFG } from './game.js?v=4';
import { keepAwake } from '../../shared/keepawake.js';
import { joinError } from '../../shared/joinerr.js';
import { phoneHome } from '../../shared/homebtn.js';
import { unlock, sfx } from './audio.js?v=4';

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
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

let client = null, view = null;
const assistOn = () => store.get('ride-assist') !== '0';
function paintAssist() {
  const on = assistOn();
  $('btnAssist').classList.toggle('on', on);
  $('btnAssist').innerHTML = `🛟 مساعدة القيادة: <b>${on ? 'شغّالة' : 'طافية'}</b>`;
  $('assistTip').textContent = on ? 'السيارة تمشي مع الطريق لحالها، وأنت تميّل يمين ويسار تختار مكانها' : 'تحكم كامل: أنت اللي تلف السيارة بنفسك (أصعب)';
}

// ---------- التحكم ----------
// mode: tilt (إمالة) أو touch (سحب)
const ctl = {
  mode: store.get('ride-mode') || 'tilt', ok: false, cal: null,
  gx: 0, gy: 0, gz: 9.8, got: false, val: 0, raw: 0, brake: false, touchId: null, tx0: 0,
};
window.__ctl = ctl;
try { ctl.cal = JSON.parse(store.get('ride-cal') || 'null'); } catch (e) { ctl.cal = null; }
const orient = () => { try { if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle; } catch (e) { /* */ } return ((window.orientation || 0) + 360) % 360; };

function onMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  ctl.gx = a.x; ctl.gy = a.y; ctl.gz = a.z || 0; ctl.got = true;
  if (ctl.mode === 'tilt' && ctl.cal) {
    const ang = tiltAngle() - ctl.cal.zero;
    const DEAD = 1.5, FULL = assistOn() ? 22 : 23;
    const u = clamp((Math.abs(ang) - DEAD) / (FULL - DEAD), 0, 1);
    // منحنى ناعم: دقيق قرب الوسط وما يقفز فجأة
    const st = Math.sign(ang) * (u * u * (3 - 2 * u) * 0.55 + u * 0.45);
    ctl.raw = st;
    const now = performance.now(), dtm = Math.min(0.1, (now - (ctl.lt || now)) / 1000) || 0.016; ctl.lt = now;
    ctl.val += (st - ctl.val) * (1 - Math.exp(-dtm * 14));
    if (Math.abs(ctl.val) < 0.01) ctl.val = 0;
  }
  if (calStep) calTick();
}
function tiltAngle(cal = ctl.cal) {
  const comp = cal.axis === 'x' ? ctl.gx : ctl.gy;
  const g = Math.hypot(ctl.gx, ctl.gy, ctl.gz) || 9.8;
  let ang = Math.asin(clamp(comp / g, -1, 1)) * 180 / Math.PI * cal.sign;
  if (((orient() - cal.or) % 360 + 360) % 360 === 180) ang = -ang;
  return ang;
}
async function askMotion() {
  try {
    const DM = window.DeviceMotionEvent;
    if (!DM) return false;
    let denied = false;
    if (typeof DM.requestPermission === 'function') {
      try { const r = await DM.requestPermission(); denied = r !== 'granted'; } catch (e) { denied = true; }
    }
    void denied; // بعض المتصفحات ترفض الطلب بس ترسل الحركة عادي، فنتأكد بنفسنا
    if (!ctl.ok) { addEventListener('devicemotion', onMotion); ctl.ok = true; }
    // نتأكد إن الحساس يرسل فعلاً
    const t0 = Date.now(); while (!ctl.got && Date.now() - t0 < 1500) await new Promise(r => setTimeout(r, 100));
    return ctl.got;
  } catch (e) { return false; }
}

// ---------- معايرة الإمالة ----------
let calStep = 0, calBase = null;
async function startCal() {
  unlock(); sfx.click();
  $('calOv').classList.remove('hidden');
  $('calT').textContent = 'لحظة…'; $('calS').textContent = ''; $('calBtn').classList.add('hidden'); $('calTouch').classList.add('hidden');
  const ok = await askMotion();
  if (!ok) {
    $('calT').textContent = 'جوالك ما سمح بالإمالة';
    $('calS').textContent = 'بنستخدم التحكم باللمس: اسحب إصبعك يمين ويسار. (تقدر تسمح بالحركة من إعدادات المتصفح وتعيد المحاولة)';
    $('calTouch').classList.remove('hidden'); $('calTouch').textContent = 'تمام، باللمس 👆';
    setMode('touch'); calStep = 0; return;
  }
  calStep = 1;
  $('calT').textContent = 'امسك الجوال بالعرض قدامك مثل الدركسون 🚗';
  $('calS').textContent = 'خلّه مستقيم، واضغط «جاهز»';
  $('calBtn').classList.remove('hidden'); $('calBtn').textContent = 'جاهز ✋';
  $('calTouch').classList.remove('hidden'); $('calTouch').textContent = 'أبي اللمس بدال الإمالة';
}
function calReady() {
  if (calStep !== 1) return;
  calBase = { gx: ctl.gx, gy: ctl.gy, gz: ctl.gz, or: orient() };
  calStep = 2; buzz(30); sfx.click();
  $('calT').textContent = 'الحين ميّله يمين 👉 مثل لما تلف';
  $('calS').textContent = ''; $('calBtn').classList.add('hidden');
}
function calTick() {
  if (calStep === 2) {
    const dx = ctl.gx - calBase.gx, dy = ctl.gy - calBase.gy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 3.2) {
      const axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      const sign = Math.sign(axis === 'x' ? dx : dy) || 1;
      const cal = { axis, sign, or: calBase.or, zero: 0 };
      // الصفر = وضع «جاهز»
      const save = { gx: ctl.gx, gy: ctl.gy, gz: ctl.gz };
      ctl.gx = calBase.gx; ctl.gy = calBase.gy; ctl.gz = calBase.gz;
      cal.zero = tiltAngle(cal);
      ctl.gx = save.gx; ctl.gy = save.gy; ctl.gz = save.gz;
      ctl.cal = cal; store.set('ride-cal', JSON.stringify(cal));
      setMode('tilt');
      calStep = 3; buzz([40, 40, 40]); sfx.join();
      $('calT').textContent = 'تمام! جرّب الدركسون 👇';
      $('calS').textContent = 'ميّل يمين ويسار وشوف الدركسون يلف';
      $('calBtn').classList.remove('hidden'); $('calBtn').textContent = 'ممتاز ✓'; $('calTouch').classList.add('hidden');
    }
  }
}
function calDone() {
  if (calStep === 1) return calReady();
  calStep = 0; $('calOv').classList.add('hidden'); paintMode();
}
function setMode(m) { ctl.mode = m; store.set('ride-mode', m); ctl.val = 0; paintMode(); }
function paintNitro(n) {
  const C = 2 * Math.PI * 44;
  $('nbFill').style.strokeDasharray = C; $('nbFill').style.strokeDashoffset = C * (1 - n);
  $('btnNitro').classList.toggle('ready', n >= 1);
}
function paintMode() {
  const tilt = ctl.mode === 'tilt' && ctl.cal && ctl.ok;
  $('ctlState').innerHTML = tilt ? '🚗 التحكم: <b>إمالة الجوال</b> ✓' : ctl.mode === 'tilt' ? '🚗 الإمالة تحتاج ضبط' : '👆 التحكم: <b>سحب باللمس</b>';
  $('btnCal').textContent = tilt ? 'إعادة ضبط الإمالة' : 'شغّل التحكم بالإمالة';
  $('pPlay').classList.toggle('touch', !tilt);
}
function recenter() {
  if (ctl.mode !== 'tilt' || !ctl.cal) return;
  const cal = Object.assign({}, ctl.cal, { zero: 0 }); cal.zero = tiltAngle(cal);
  ctl.cal = cal; store.set('ride-cal', JSON.stringify(cal)); buzz(25);
  $('wheelTip').textContent = 'تم التصفير ✓'; setTimeout(() => { $('wheelTip').textContent = ''; }, 1200);
}

// ---------- الواجهة ----------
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
  $('btnCal').onclick = startCal;
  $('btnAssist').onclick = () => { store.set('ride-assist', assistOn() ? '0' : '1'); paintAssist(); send({ t: 'assist', on: assistOn() }); buzz(20); sfx.click(); };
  paintAssist();
  $('calBtn').onclick = calDone;
  $('calTouch').onclick = () => { setMode('touch'); calStep = 0; $('calOv').classList.add('hidden'); };
  $('btnTouch').onclick = () => { setMode(ctl.mode === 'touch' && ctl.cal ? 'tilt' : 'touch'); if (ctl.mode === 'tilt' && !ctl.ok) startCal(); };
  $('colorGrid').innerHTML = COLORS.map(c => `<button class="cc" data-c="${c.id}" style="--c:${c.c}"><img src="art/car_${c.id}.webp" alt=""><span>${c.n}</span></button>`).join('');
  $('colorGrid').querySelectorAll('.cc').forEach(b => b.onclick = () => {
    if (b.classList.contains('taken')) return;
    send({ t: 'color', c: b.dataset.c }); store.set('ride-color', b.dataset.c); buzz(20); sfx.click();
  });
  // أزرار السباق
  $('wheelWrap').addEventListener('pointerdown', e => { if (ctl.mode === 'tilt') { e.preventDefault(); recenter(); } });
  const nb = $('btnNitro');
  nb.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    if (view && view.car && view.car.nitro >= 1 && view.phase === 'race') { send({ t: 'nitro' }); buzz([60, 30, 120]); sfx.click(); nb.classList.add('fire'); setTimeout(() => nb.classList.remove('fire'), 600); view.car.nitro = 0; paintNitro(0); }
    else buzz(10);
  });
  setupTouch();
  ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu'].forEach(ev =>
    $('pPlay').addEventListener(ev, e => e.preventDefault(), { passive: false }));
  // لو سبق ضبط الإمالة نشغلها بصمت (أندرويد ما يحتاج إذن)
  if (ctl.mode === 'tilt' && ctl.cal && !(window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function')) askMotion().then(paintMode);
  paintMode();
  setInterval(() => sendIn(false), 33);
  requestAnimationFrame(wheelLoop);
  const rot = () => $('rotHint').classList.toggle('show', innerHeight > innerWidth && !$('pPlay').classList.contains('hidden'));
  addEventListener('resize', rot); setInterval(rot, 1000); rot();
}

function setupTouch() {
  const z = $('touchZone');
  z.addEventListener('pointerdown', e => {
    if (ctl.mode !== 'touch' || ctl.touchId !== null) return;
    e.preventDefault(); ctl.touchId = e.pointerId; ctl.tx0 = e.clientX; try { z.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  });
  z.addEventListener('pointermove', e => {
    if (e.pointerId !== ctl.touchId) return;
    const d = e.clientX - ctl.tx0, MAX = Math.min(150, innerWidth * 0.2);
    if (Math.abs(d) > MAX) ctl.tx0 = e.clientX - Math.sign(d) * MAX;
    ctl.val = clamp((e.clientX - ctl.tx0) / MAX, -1, 1);
  });
  ['pointerup', 'pointercancel'].forEach(ev => z.addEventListener(ev, e => { if (e.pointerId === ctl.touchId) { ctl.touchId = null; ctl.val = 0; } }));
}

let lastSent = '', lastSentT = 0;
function sendIn(force) {
  if (!view || (view.phase !== 'race' && view.phase !== 'count')) return;
  const s = Math.round(ctl.val * 100), b = ctl.brake ? 1 : 0;
  const k = s + ',' + b, now = Date.now();
  if (force || k !== lastSent || now - lastSentT > 300) { lastSent = k; lastSentT = now; send({ t: 'in', s, b }); }
}

let wheelA = 0;
function wheelLoop() {
  const target = ctl.val * 95;
  wheelA += (target - wheelA) * 0.35;
  const tr = `rotate(${wheelA.toFixed(1)}deg)`;
  $('wheel').style.transform = tr; $('calWheel').style.transform = tr;
  requestAnimationFrame(wheelLoop);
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
  setTimeout(() => send({ t: 'assist', on: assistOn() }), 300);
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
  if (v.phase === 'intro') ov = `<div class="mid">السباق ${AR(v.race)} من ${AR(v.races)}</div>${esc(v.track || '')}<br><small>${ctl.mode === 'tilt' ? 'امسك الجوال مثل الدركسون 🚗' : 'اسحب بإصبعك يمين ويسار 👆'}</small>`;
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
    paintNitro(v.phase === 'race' ? c.nitro || 0 : 0);
    if (prev && prev.car && (prev.car.nitro || 0) < 1 && c.nitro >= 1) buzz(40);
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
void CFG;
