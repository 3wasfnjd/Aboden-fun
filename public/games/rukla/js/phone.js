import * as net from './net.js?h=4';
import { COLORS, COL_AR } from './game.js?v=3';
import { keepAwake } from '../../shared/keepawake.js';
import { joinError } from '../../shared/joinerr.js';
import { phoneHome } from '../../shared/homebtn.js';
import { unlock, sfx } from './audio.js?v=3';
import { camera, proj, unproj, drawPitch, drawNet, drawPosts, GW, GH, GZ, BR } from './scene.js?v=1';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } } };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colorOf = id => COLORS.find(c => c.id === id) || COLORS[0];

let client = null, view = null;
// حالة التسديد على الجوال
const aim = { sent: false, key: '' };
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
  setupSwipe();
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

// ---------- التسديد بالرسم: اسحب من الكورة للمرمى ----------
// نقطة رفع الإصبع = مكان الكورة في المرمى، لفّة الخط = لفّة الكورة، سرعة السحب = القوة
const sw = { down: false, id: null, pts: [], power: 0 };
function speedNow(pts) {
  const b = pts[pts.length - 1]; let k = pts.length - 1;
  while (k > 0 && b.t - pts[k].t < 0.1) k--;
  const q = pts[k], dt = Math.max(0.016, b.t - q.t);
  return Math.hypot(b.x - q.x, b.y - q.y) / dt;
}
const powerOf = spd => clamp01((spd / innerHeight - 0.4) / 3.2);
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
function setupSwipe() {
  const area = $('swipe'), cv = $('swCv');
  const pt = e => { const r = area.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() / 1000 }; };
  area.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!view || !view.mine || view.ph !== 'aim' || aim.sent || sw.down) return;
    try { area.setPointerCapture(e.pointerId); } catch (x) { /* */ }
    sw.down = true; sw.id = e.pointerId; sw.pts = [pt(e)]; sw.power = 0;
    $('swHand').classList.add('hidden'); area.classList.add('drawing');
    drawPath(); needle(0);
  });
  area.addEventListener('pointermove', e => {
    if (!sw.down || e.pointerId !== sw.id) return;
    sw.pts.push(pt(e)); if (sw.pts.length > 120) sw.pts.splice(1, 1);
    sw.power = Math.max(sw.power * 0.9, powerOf(speedNow(sw.pts)));
    needle(sw.power); drawPath();
  });
  const end = e => {
    if (!sw.down || e.pointerId !== sw.id) return;
    sw.down = false; area.classList.remove('drawing');
    if (e.type === 'pointerup') release(); else clearPath();
  };
  area.addEventListener('pointerup', end);
  area.addEventListener('pointercancel', end);
  const fit = () => {
    const r = area.getBoundingClientRect(), d = devicePixelRatio || 1;
    if (!r.width) return;
    cv.width = r.width * d; cv.height = r.height * d;
    padScene(r.width, r.height); drawPath();
  };
  addEventListener('resize', fit); setTimeout(fit, 50); sw.fit = fit;
}
function release() {
  const pts = sw.pts, a = pts[0], b = pts[pts.length - 1];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  if (dy > -50 || len < 70) { $('kStep').textContent = 'اسحب لفوق نحو المرمى ⬆️'; buzz(30); clearPath(); return; }
  const power = powerOf(speedNow(pts));
  // كم انحنى الخط (يمين/يسار) عن الخط المستقيم
  let dev = 0;
  for (const p of pts) { const xc = a.x + (p.y - a.y) / dy * dx, off = p.x - xc; if (Math.abs(off) > Math.abs(dev)) dev = off; }
  const c = Math.max(-1, Math.min(1, dev / (len * 0.25)));
  // مكان رفع الإصبع على مستوى المرمى (نفس منظور التلفزيون)
  const C = sw.cam, gGround = proj(C, 0, 0, GZ).y;
  let ex = b.x, ey = b.y;
  if (ey > gGround - 4) {
    // رفع إصبعه قبل ما يوصل المرمى: نكمل اتجاه السحبة لين خط المرمى، وتطلع أرضية
    const q = pts[Math.max(0, pts.length - 6)], ddx = b.x - q.x, ddy = b.y - q.y;
    const t = ddy < -1 ? (gGround - 10 - b.y) / ddy : 0;
    ex = b.x + ddx * t; ey = gGround - 10;
  }
  const w = unproj(C, ex, ey, GZ);
  let u = w.X / GW + 0.5, v = Math.max(0.04, w.Y / GH);
  aim.sent = true;
  send({ t: 'shoot', a: { u: +u.toFixed(3), v: +v.toFixed(3), c: +c.toFixed(2), p: +power.toFixed(3) } });
  needle(power);
  buzz([40, 30, 90]); sfx.kick();
  const g = view && view.golds ? view.golds[v >= 0.5 ? 0 : 1] : [0.7, 0.8];
  $('kStep').textContent = 'انطلقت! طالع التلفزيون 📺';
  $('kTip').textContent = power > 0.9 ? 'قوية زيادة… الله يستر 😬' : power >= g[0] && power <= g[1] ? 'قوة مثالية ⭐' : power < 0.32 ? 'ناعمة… 🪶' : 'تسديدة حلوة 👌';
  drawPath(true);
}
// المشهد في الجوال: نفس ملعب التلفزيون بمنظور قريب من الكورة (مثل دحروج)
const padImg = {};
function pimg(n) { if (!padImg[n]) { const i = new Image(); i.onload = () => sw.fit && sw.fit(); i.src = `art/${n}.webp?v=2`; padImg[n] = i; } return padImg[n]; }
function padScene(Wp, Hp) {
  // المرمى ٧٦٪ من العرض، وفوقه شوي سما، والكورة تحت
  const Zc = 2.3, F = 0.76 * Wp * (GZ + Zc) / GW, a = F / (GZ + Zc), b = F / Zc;
  const topY = 0.13 * Hp, ballY = 0.86 * Hp;
  const Hc = (ballY - topY - GH * a + BR * b) / (b - a);
  const cy = topY + (GH - Hc) * a;
  const C = sw.cam = camera(F, Zc, Hc, Wp / 2, cy);
  const cv = $('swBg'), d = devicePixelRatio || 1; cv.width = Wp * d; cv.height = Hp * d;
  const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
  // المدرجات
  const bg = pimg('stadium'), yb = proj(C, 0, 0, 15.4).y;
  x.fillStyle = '#0b1730'; x.fillRect(0, 0, Wp, Hp);
  if (bg.naturalWidth) { const sc = Wp * 1.9 / 1920; x.drawImage(bg, (Wp - 1920 * sc) / 2, yb - 655 * sc, 1920 * sc, 1080 * sc); }
  const bt = proj(C, 0, 0.62, 15.4).y;
  x.fillStyle = '#16346f'; x.fillRect(0, bt, Wp, yb - bt);
  drawPitch(x, C, 15.4, -Zc + 0.4, { c1: '#2f8e40', c2: '#287f38' });
  drawNet(x, C, null, 0.5);
  // الحارس واقف
  const kp = pimg('keeper_ready');
  if (kp.naturalWidth) { const f = proj(C, 0, 0, GZ - 0.25), h = 1.9 * f.k, w = h * kp.naturalWidth / kp.naturalHeight; x.drawImage(kp, f.x - w / 2, f.y - h, w, h); }
  drawPosts(x, C, false);
  // تلميح النقاط على الزوايا
  x.font = `800 ${Math.round(0.05 * 0.76 * Wp)}px Alexandria, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [u, v, t] of [[0.1, 0.84, '+٥'], [0.9, 0.84, '+٥'], [0.1, 0.2, '+٢'], [0.9, 0.2, '+٢']]) {
    const p = proj(C, (u - 0.5) * GW, v * GH, GZ); x.fillStyle = 'rgba(245,192,74,.7)'; x.fillText(t, p.x, p.y);
  }
  // الكورة على نقطة الجزاء
  const bl = pimg('ball'), bp = proj(C, 0, BR, 0), bd = 2 * BR * bp.k;
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(bp.x, bp.y + bd * 0.45, bd * 0.55, bd * 0.15, 0, 0, Math.PI * 2); x.fill();
  if (bl.naturalWidth) x.drawImage(bl, bp.x - bd / 2, bp.y - bd / 2, bd, bd);
  sw.ball = { x: bp.x, y: bp.y, d: bd };
  // للاختبار: نقطة على المرمى بإحداثيات اللوحة
  window.__rkPad = (u, v) => { const p = proj(C, (u - 0.5) * GW, v * GH, GZ); return { x: p.x, y: p.y, bx: bp.x, by: bp.y }; };
}
function clearPath() { sw.pts = []; drawPath(); }
function drawPath(done) {
  const cv = $('swCv'), x = cv.getContext('2d'), d = devicePixelRatio || 1;
  x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
  const pts = sw.pts; if (pts.length < 2) return;
  // خط منقّط مثل دحروج
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.setLineDash([0.1, 13]);
  x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 9; line(x, pts, 2);
  x.strokeStyle = done ? '#F5C04A' : 'rgba(255,255,255,.95)'; x.lineWidth = 7; line(x, pts, 0);
  x.setLineDash([]);
  const b = pts[pts.length - 1];
  x.strokeStyle = done ? '#F5C04A' : 'rgba(255,255,255,.9)'; x.lineWidth = 3;
  x.beginPath(); x.arc(b.x, b.y, done ? 12 : 9, 0, Math.PI * 2); x.stroke();
}
function line(x, pts, oy) { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p.x, p.y + oy) : x.moveTo(p.x, p.y + oy)); x.stroke(); }
function needle(p) { $('mNeedle').style.left = (p * 100) + '%'; }
function loop() {
  if (view && view.ph === 'aim' && aimLeftAt) {
    const left = Math.max(0, Math.ceil(aimLeftAt - performance.now() / 1000));
    $('kLeft').textContent = AR(left);
  }
  requestAnimationFrame(loop);
}
function resetAim() {
  sw.down = false; clearPath(); needle(0);
  $('swHand').classList.remove('hidden');
  $('kStep').textContent = 'ارسم مسار الكورة ✍️';
  $('kTip').textContent = 'اسحب من الكورة للمكان اللي تبيه • لفّ الخط = الكورة تلف';
  const g = (view && view.golds) ? view.golds[0] : [0.7, 0.8];
  $('mGold').style.left = (g[0] * 100) + '%'; $('mGold').style.width = ((g[1] - g[0]) * 100) + '%';
  $('mOver').style.width = '10%';
  if (sw.fit) setTimeout(sw.fit, 30);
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
    if (aim.key !== key) { aim.key = key; aim.sent = false; resetAim(); aimLeftAt = performance.now() / 1000 + (v.left || 13); buzz([80, 40, 80]); sfx.join(); }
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
