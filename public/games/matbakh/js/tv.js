import { Kitchen, ING, DISHES, DAYS } from './game.js?v=2';
import * as net from './net.js?h=5';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { tvJoinBadge } from '../../shared/joinbadge.js';
import { unlock, ready as audioReady, sfx, music, sizzleLevel, load as loadAudio, say, onState, MUTED } from './audio.js?v=2';
const POS_MATBAKH = { right: '26px', bottom: '26px' }; // مكان رمز الغرفة وقت اللعب

const $ = id => document.getElementById(id);
const DISH = Object.fromEntries(DISHES.map(d => [d.id, d]));
const toAr = n => String(n);

let k, host, scale = 1, lastPhase = null, sentViews = new Map(), sendClock = 0;
const ticketEls = new Map();
let pendingLeave = null; // 'done' | 'leave'

function fit() {
  const st = $('stage');
  scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  st.style.transform = `translate(-50%,-50%) scale(${scale})`;
}

function stageXY(el) {
  const s = $('stage').getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: (r.left + r.width / 2 - s.left) / scale, y: (r.top + r.height / 2 - s.top) / scale };
}

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit();
  addEventListener('resize', fit);
  loadAudio();
  unlock();
  const tapAudio = () => { unlock(); };
  addEventListener('pointerdown', tapAudio);
  addEventListener('keydown', tapAudio);
  onState(updateSoundUi);
  setInterval(updateSoundUi, 1000);

  // الشعار مرة وحدة عند البداية
  setTimeout(() => {
    $('splash').classList.add('out');
    $('lobby').classList.remove('hidden');
    setTimeout(() => $('splash').remove(), 1000);
  }, 2900);

  k = new Kitchen();
  tvHome($('stage'), () => k.phase !== 'lobby', () => k.home());
  $('netStatus').textContent = 'جاري تجهيز الغرفة…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) {
    try { host = await net.createHost(net.makeCode()); }
    catch (e) { err = e; if (e && e.message === 'nopeer') break; }
  }
  if (!host) {
    $('netStatus').textContent = '⚠️ ما قدرنا نفتح الغرفة. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')';
    $('roomCode').textContent = '----';
    return;
  }
  $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'الغرفة جاهزة ✓';

  const base = location.origin + location.pathname;
  const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
  $('roomCode').textContent = host.code;
  tvJoinBadge($('stage'), host.code, url, () => k.phase !== 'lobby', POS_MATBAKH);
  $('joinUrl').textContent = base.replace(/^https?:\/\//, '');
  drawQR(url);

  host.on('connect', (pid, msg) => { if (!k.addPlayer(pid, msg.name)) host.send(pid, { t: 'full' }); sentViews.delete(pid); });
  host.on('close', pid => { k.setDisconnected(pid); sentViews.delete(pid); });
  host.on('data', (pid, m) => {
    if (!m) return;
    if (m.t === 'add') host.send(pid, { t: 'res', ing: m.ing, r: k.addIngredient(pid, m.ing) });
    else if (m.t === 'gas') k.gasTap(pid);
    else if (m.t === 'home') k.home();
    else if (m.t === 'fire') k.fireTap(pid);
    else if (m.t === 'start' && k.phase === 'lobby') k.startGame();
    else if (m.t === 'next') k.next();
  });

  addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (k.phase === 'lobby') k.startGame(); else if (k.phase === 'dayEnd' || k.phase === 'final') k.next();
    }
  });

  let last = performance.now();
  const loop = now => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    k.tick(dt);
    k.takeFx().forEach(onFx);
    watchVoiceCues();
    render();
    sendClock -= dt;
    if (sendClock <= 0) { broadcast(); sendClock = 0.08; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.__kitchen = k; // للاختبار
  window.__audioReady = audioReady;
}

let welcomed = false;
function updateSoundUi() {
  if (MUTED) { const e = $('soundState'); if (e) e.classList.add('hidden'); $('tvTapAudio').classList.add('hidden'); return; }
  const ok = audioReady();
  const el = $('soundState');
  if (el) {
    el.classList.toggle('ok', ok);
    el.innerHTML = ok ? '🔊 الصوت شغّال' : '🔇 الصوت مقفل — اضغط <b>OK</b> بالريموت أو المس الشاشة';
  }
  $('tvTapAudio').classList.toggle('hidden', ok || !k || k.phase === 'lobby');
  if (ok && k && k.phase === 'lobby' && !document.getElementById('splash')) music('lobby');
}

function drawQR(url) {
  const box = $('qr');
  try {
    const q = window.qrcode(0, 'M');
    q.addData(url);
    q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  } catch (e) {
    box.textContent = 'افتح الرابط واكتب الرمز';
  }
}

function broadcast() {
  for (const p of k.players) {
    if (!p.connected) continue;
    const s = JSON.stringify(k.viewFor(p.id));
    if (sentViews.get(p.id) !== s) { sentViews.set(p.id, s); host.send(p.id, { t: 'view', v: JSON.parse(s) }); }
  }
}

// ---------------- المؤثرات ----------------
const pick = a => a[Math.floor(Math.random() * a.length)];
let umT = null;
function um(pose, ms = 1700) {
  const el = $('um');
  el.classList.remove('shock', 'cheer'); void el.offsetWidth;
  if (pose) el.classList.add(pose);
  clearTimeout(umT);
  if (pose && ms) umT = setTimeout(() => el.classList.remove('shock', 'cheer'), ms);
}
function onFx(f) {
  if (['burn', 'angry', 'gas', 'cat', 'fire', 'dark', 'change'].includes(f.k)) um('shock');
  if (['serve', 'gasOn', 'fireOut', 'final'].includes(f.k)) um('cheer');
  if (f.k === 'dayEnd') um(f.passed ? 'cheer' : 'shock', 4000);
  switch (f.k) {
    case 'join':
      sfx.join();
      if (!welcomed && k.phase === 'lobby') { welcomed = true; say('welcome', { priority: 2 }); }
      break;
    case 'order': {
      if (k.phase !== 'play') break;
      sfx.order();
      const o = k.orders.find(x => x.id === f.id);
      if (o) setTimeout(() => say('o_' + o.dish.id, { priority: 2 }), 500);
      break;
    }
    case 'add':
      fly(f.pid, f.ing, f.ok);
      if (f.ok) sfx.pop();
      else bumpPlayer(f.pid, 'bad');
      break;
    case 'dup': floatText('موجود! 😅', $('slots')); sfx.click(); break;
    case 'burn': sfx.wrong(); $('potWrap').classList.add('wobble'); setTimeout(() => $('potWrap').classList.remove('wobble'), 450);
      floatText('احترقت! 🔥', $('potWrap')); say(['burn1', 'burn2', 'burn3'], { priority: 3 }); break;
    case 'serve': pendingLeave = 'done'; sfx.serve(); setTimeout(sfx.coin, 250);
      floatText('+' + toAr(f.pts) + ' 🪙', $('potWrap'));
      if (f.combo >= 3) { banner('كومبو ×' + toAr(f.combo) + ' 🔥'); if (f.combo === 3 || f.combo % 5 === 0) say('combo', { priority: 2 }); else say(['serve1', 'serve2', 'serve3', 'serve4']); }
      else say(Math.random() < 0.35 ? ['g_thanks1', 'g_thanks2'] : ['serve1', 'serve2', 'serve3', 'serve4']);
      break;
    case 'angry': pendingLeave = 'leave'; sfx.angry(); banner('ضيف زعلان وطلع 😠');
      say(Math.random() < 0.5 ? ['g_leave1', 'g_leave2'] : ['angry1', 'angry2'], { priority: 3 }); break;
    case 'gas': sfx.gas(); say('gas', { priority: 3 }); break;
    case 'gasTap': sfx.tap(); bumpPlayer(f.pid, 'bump'); break;
    case 'gasOn': sfx.gasOn(); banner('رجع الغاز! 🔥'); say('gasOn', { priority: 2 }); break;
    case 'cat': sfx.cat(); runCat(); banner(f.ing ? 'القطوة سرقت ' + ING[f.ing].n + '! 🐈' : 'قطوة في المطبخ! 🐈'); say('cat', { priority: 3 }); break;
    case 'rush': sfx.rush(); banner('ضيوف فجأة! 🚪'); say('rush', { priority: 3 }); break;
    case 'shuffle': sfx.shuffle(); banner('تبدّلت المكونات! 🔀'); say('shuffle', { priority: 3 }); break;
    case 'vip': sfx.order(); setTimeout(sfx.coin, 200); banner('ضيف مستعجل! 👑 نقاطه دبل'); say('vip', { priority: 3 }); break;
    case 'dark': sfx.powerDown(); $('kitchen').classList.add('dark'); banner('طفت الكهرباء! 🔦'); say('dark', { priority: 3 }); break;
    case 'light': sfx.powerUp(); $('kitchen').classList.remove('dark'); say('light', { priority: 2 }); break;
    case 'smudge': sfx.shuffle(); banner('الوصفة انوسخت! 🫣 خمّنوا'); say('smudge', { priority: 3 }); break;
    case 'change': { sfx.shuffle(); slotSig = ''; const to = k.orders[0] ? k.orders[0].dish.n : '';
      banner('الضيف غيّر رايه! يبي ' + to); say('change', { priority: 3 }); break; }
    case 'fire': sfx.alarm(); $('fireAlert').classList.remove('hidden'); say('fire', { priority: 3 }); break;
    case 'fireTap': sfx.spray(); bumpPlayer(f.pid, 'bump'); break;
    case 'fireOut': $('fireAlert').classList.add('hidden'); banner('انطفت الحريقة! 🧯'); say('fireOut', { priority: 2 }); break;
    case 'go': music(k.dayIndex >= 1 ? 'fast' : 'play'); banner('يلا نطبخ! 🍳'); say('go', { priority: 2 }); break;
    case 'intro': music(null); hurried.clear(); tenSaid = false; $('kitchen').classList.remove('dark'); $('fireAlert').classList.add('hidden');
      { const first = k.dayIndex === 0 && !startedOnce; const dayLine = 'day' + (k.dayIndex + 1);
        if (first) startedOnce = true;
        setTimeout(() => say(first ? 'start' : dayLine, { priority: 3 }), 400);
        if (first) setTimeout(() => say('day1', { priority: 2 }), 600); }
      break;
    case 'dayEnd': music(null); f.passed ? sfx.fanfare() : sfx.fail();
      setTimeout(() => say(f.passed ? (k.result && k.result.stars === 3 ? 'win3' : 'win') : 'fail', { priority: 3 }), 1300); break;
    case 'final': sfx.fanfare(); setTimeout(() => say('final', { priority: 3 }), 900); break;
    case 'lobby': music('lobby'); $('kitchen').classList.remove('dark'); $('fireAlert').classList.add('hidden'); break;
  }
}
const hurried = new Set();
let tenSaid = false, startedOnce = false;
function watchVoiceCues() {
  if (k.phase !== 'play') return;
  const o = k.orders[0];
  if (o && o.patience / o.max < 0.25 && !hurried.has(o.id)) { hurried.add(o.id); say('hurry', { priority: 2 }); }
  if (!tenSaid && k.timeLeft <= 10.5) { tenSaid = true; say('tensec', { priority: 3 }); }
}

function playerChip(pid) { return document.querySelector(`.pc[data-pid="${CSS.escape(pid)}"]`); }

function fly(pid, ing, ok) {
  const chip = playerChip(pid);
  const from = chip ? stageXY(chip) : { x: 960, y: 1000 };
  const to = stageXY($('potWrap'));
  const el = document.createElement('div');
  el.className = 'fly';
  el.textContent = ING[ing].e;
  el.style.left = (from.x - 40) + 'px';
  el.style.top = (from.y - 50) + 'px';
  $('flyLayer').appendChild(el);
  bumpPlayer(pid, 'bump');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    el.style.transform = `translate(${to.x - from.x}px,${to.y - from.y - 120}px) scale(${ok ? 1.2 : 1.4}) rotate(${ok ? 360 : -200}deg)`;
    el.style.opacity = ok ? '0.2' : '0';
  }));
  setTimeout(() => el.remove(), 650);
}

function bumpPlayer(pid, cls) {
  const c = playerChip(pid);
  if (!c) return;
  c.classList.remove(cls); void c.offsetWidth; c.classList.add(cls);
  setTimeout(() => c.classList.remove(cls), 400);
}

function floatText(t, anchor) {
  const p = stageXY(anchor);
  const el = document.createElement('div');
  el.className = 'float-txt';
  el.textContent = t;
  el.style.left = (p.x - 150) + 'px';
  el.style.top = (p.y - 140) + 'px';
  el.style.width = '300px';
  el.style.textAlign = 'center';
  $('flyLayer').appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

let bannerTimer;
function banner(t) {
  const b = $('banner');
  b.textContent = t;
  b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.add('hidden'), 1600);
}

function runCat() {
  const c = $('cat');
  c.classList.remove('run'); void c.offsetWidth; c.classList.add('run');
}

// ---------------- الرسم ----------------
function show(id, on) { $(id).classList.toggle('hidden', !on); }

function render() {
  const ph = k.phase;
  if (ph !== lastPhase) {
    $('um').classList.toggle('in-lobby', ph === 'lobby');
    if (ph !== 'play') $('reader').classList.add('hidden');
    show('lobby', ph === 'lobby' && !document.getElementById('splash'));
    show('kitchen', ph !== 'lobby');
    show('intro', ph === 'intro');
    show('dayEnd', ph === 'dayEnd');
    show('final', ph === 'final');
    if (ph === 'intro') renderIntro();
    if (ph === 'dayEnd') renderDayEnd();
    if (ph === 'final') renderFinal();
    if (ph === 'lobby' || ph === 'intro') { ticketEls.forEach(el => el.remove()); ticketEls.clear(); }
    lastPhase = ph;
  }
  if (ph === 'lobby') { if (!document.getElementById('splash')) show('lobby', true); renderLobby(); return; }
  if (ph === 'intro') $('introCount').textContent = toAr(Math.max(1, Math.ceil(k.introT - 0.5)));
  renderHud();
  renderOrders();
  renderPot();
  renderStrip();
  show('gasAlert', k.gasOff && ph === 'play');
  if (k.fireOn) {
    const left = k.connected().filter(p => (k.fireTaps[p.id] || 0) < 3);
    const sig = left.map(p => p.id).join();
    if ($('fireLeft').dataset.sig !== sig) {
      $('fireLeft').dataset.sig = sig;
      $('fireLeft').innerHTML = left.map(p => `<span style="background:${p.color}">${esc(p.name)}</span>`).join('');
    }
  }
  if (k.gasOff) $('gasBar').style.width = (100 * k.gasTaps / k.gasNeed) + '%';
}

let lobbySig = '';
function renderLobby() {
  const cp = k.connected();
  const sig = cp.map(p => p.id + p.name).join('|');
  if (sig === lobbySig) return;
  lobbySig = sig;
  $('pCount').textContent = toAr(cp.length);
  $('lobbyList').innerHTML = cp.map(p => `<div class="lp"><i style="background:${p.color}">👨‍🍳</i>${esc(p.name)}</div>`).join('');
  $('lobbyHint').textContent = cp.length ? 'جاهزين؟ اضغطوا «ابدأ الطبخ» من أي جوال' : 'بانتظار أول طبّاخ…';
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

let lastSec = -1;
function renderHud() {
  const d = DAYS[k.dayIndex];
  $('hudDay').textContent = d.n;
  $('hudSub').textContent = d.sub;
  const t = Math.ceil(k.timeLeft);
  $('hudTimer').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  $('hudTimer').classList.toggle('warn', t <= 15 && k.phase === 'play');
  if (k.phase === 'play' && t <= 10 && t !== lastSec) { sfx.tick(); }
  lastSec = t;
  $('hudScore').textContent = toAr(k.score);
  const left = d.maxLost - k.lost;
  $('hudLives').textContent = '💛'.repeat(Math.max(0, left)) + '🖤'.repeat(Math.min(d.maxLost, k.lost));
}

function face(frac) { return frac > 0.65 ? '😊' : frac > 0.4 ? '🙂' : frac > 0.2 ? '😐' : '😠'; }

function renderOrders() {
  const live = new Set(k.orders.map(o => o.id));
  for (const [id, el] of ticketEls) {
    if (!live.has(id)) {
      el.classList.add(pendingLeave || 'leave');
      ticketEls.delete(id);
      setTimeout(() => el.remove(), 650);
    }
  }
  pendingLeave = null;
  k.orders.forEach((o, i) => {
    let el = ticketEls.get(o.id);
    if (el && el.dataset.dish !== o.dish.id) { el.remove(); ticketEls.delete(o.id); el = null; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'ticket' + (o.vip ? ' vip' : '');
      el.dataset.dish = o.dish.id;
      const tag = o.vip ? '👑 مستعجل · نقاط دبل' : o.ordered ? '🔢 بالترتيب' : toAr(o.dish.ing.length) + ' مكونات';
      el.innerHTML = `<div class="face"></div><div class="dish"><b>${o.dish.n}</b><span>${tag}</span></div>
        <div class="demoji">${o.dish.e}</div><div class="pbar"><i></i></div>`;
      $('orders').appendChild(el);
      ticketEls.set(o.id, el);
    }
    el.style.order = i;
    const frac = o.patience / o.max;
    el.classList.toggle('front', i === 0);
    el.classList.toggle('hurry', frac < 0.2);
    el.querySelector('.face').textContent = face(frac);
    const bar = el.querySelector('.pbar i');
    bar.style.width = (frac * 100) + '%';
    bar.style.background = frac > 0.5 ? '#3f8f6b' : frac > 0.25 ? '#f4b942' : '#d9442b';
  });
}

let slotSig = '';
function renderPot() {
  const o = k.orders[0];
  const sig = o ? o.id + ':' + k.pot.join(',') : 'none';
  if (sig !== slotSig) {
    slotSig = sig;
    if (o) {
      $('slots').innerHTML = o.dish.ing.map((_, i) =>
        k.pot[i] ? `<div class="slot full">${ING[k.pot[i]].e}</div>` : `<div class="slot">${o.ordered ? toAr(i + 1) : '؟'}</div>`).join('');
    } else $('slots').innerHTML = '';
    $('stewFill').style.opacity = o ? String(Math.min(1, k.pot.length / o.dish.ing.length)) : '0';
  }
  const rd = o && k.player(o.reader);
  const rsig = rd ? rd.id + rd.name : '';
  if ($('reader').dataset.sig !== rsig) {
    $('reader').dataset.sig = rsig;
    $('reader').innerHTML = rd ? `الوصفة عند<br><span style="background:${rd.color}">${esc(rd.name)}</span>` :
      (k.phase === 'play' ? 'بانتظار الضيف الجاي…' : '');
  }
  $('flames').classList.toggle('off', k.gasOff);
  $('potWrap').classList.toggle('gas-off', k.gasOff);
  $('reader').classList.toggle('hidden', k.phase !== 'play');
  $('smoke').classList.toggle('on', k.smokeT > 0);
  $('steam').classList.toggle('on', !k.gasOff && k.pot.length > 0 && k.smokeT <= 0);
  sizzleLevel(k.gasOff ? 0 : 0.02 + k.pot.length * 0.012);
}

let stripSig = '';
function renderStrip() {
  const o = k.orders[0];
  const sig = k.players.map(p => p.id + p.name + p.connected + (o && o.reader === p.id)).join('|');
  if (sig === stripSig) return;
  stripSig = sig;
  $('strip').innerHTML = k.players.map(p =>
    `<div class="pc${p.connected ? '' : ' off'}${o && o.reader === p.id ? ' reading' : ''}" data-pid="${esc(p.id)}">
      <i style="background:${p.color}">👨‍🍳</i>${esc(p.name)}</div>`).join('');
}

function renderIntro() {
  const d = DAYS[k.dayIndex];
  $('introDay').textContent = d.n;
  $('introSub').textContent = d.sub;
  const extra = k.dayIndex === 0 ? 'طلبات بسيطة… تعودوا على بعض' :
    k.dayIndex === 1 ? 'انتبهوا: قطوة، انقطاع غاز، ضيف مستعجل، ووصفة تنوسخ!' :
    k.dayIndex === 2 ? 'طفي كهرباء، ضيف يغيّر رايه، وطبخات لازم بالترتيب!' : 'العرس: مفطّح، حريقة لازم تطفونها كلكم، وكل شي ممكن يصير!';
  $('introGoal').textContent = `الهدف: ${toAr(d.stars[0])} نقطة على الأقل · ${extra}`;
}

function stars(n) {
  return [0, 1, 2].map(i => `<span class="${i < n ? '' : 'dim'}" style="animation-delay:${0.3 + i * 0.25}s">⭐</span>`).join('');
}

function renderDayEnd() {
  const r = k.result;
  $('rTitle').textContent = r.passed ? (r.stars === 3 ? 'جدتي فخورة فيكم! 🤩' : 'عدّى اليوم على خير 👏') :
    (!r.survived ? 'زعّلتوا الضيوف! 😬' : 'ما وصلتوا الهدف 😅');
  $('rStars').innerHTML = stars(r.stars);
  $('rScore').textContent = toAr(r.score);
  $('rServed').textContent = toAr(r.served);
  $('rLost').textContent = toAr(r.lost);
  $('rMist').textContent = toAr(r.mistakes);
  const best = k.players.filter(p => p.connected).sort((a, b) => (b.adds - b.wrongs * 2) - (a.adds - a.wrongs * 2))[0];
  $('rMvp').innerHTML = best && k.players.length > 1 ? `👨‍🍳 أنشط طبّاخ: <span style="color:${best.color};-webkit-text-stroke:1px #0004">${esc(best.name)}</span>` : '';
  $('rNext').textContent = r.passed ? (r.last ? 'اضغطوا «التالي» لرؤية النتيجة' : 'اضغطوا «التالي» من أي جوال لليوم الجاي')
    : 'اضغطوا «عيد اليوم» من أي جوال';
}

function renderFinal() {
  $('fTotal').textContent = toAr(k.totalScore);
  const total = k.results.reduce((a, r) => a + (r ? r.stars : 0), 0);
  $('fStars').innerHTML = '⭐'.repeat(total) + `<div style="font-size:40px">${toAr(total)} من ${toAr(DAYS.length * 3)} نجوم</div>`;
}
