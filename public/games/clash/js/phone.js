import * as net from './net.js?v=12';
import { COLORS, WEAPONS, CFG, MODES, MODE_KEYS, TEAMS } from './game.js?v=12';
import { keepAwake } from '../../shared/keepawake.js';
import { joinError } from '../../shared/joinerr.js';
import { phoneHome } from '../../shared/homebtn.js';
import { unlock, sfx } from './audio.js?v=12';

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
let sx = 0, sy = 0, lastSent = '', stickId = null, ox = 0, oy = 0;

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(view && view.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('clash-name') || '';
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); sfx.click(); };
  $('btnNext').onclick = () => { send({ t: 'next' }); buzz(30); };
  $('botPlus').onclick = () => { send({ t: 'bots', d: 1 }); sfx.click(); };
  $('botMinus').onclick = () => { send({ t: 'bots', d: -1 }); sfx.click(); };
  $('colorGrid').innerHTML = COLORS.map(c => `<button class="cc" data-c="${c.id}" style="--c:${c.c}"><img src="art/car_${c.id}.webp" alt=""><span>${c.n}</span></button>`).join('');
  $('colorGrid').querySelectorAll('.cc').forEach(b => b.onclick = () => {
    if (b.classList.contains('taken')) return;
    send({ t: 'color', c: b.dataset.c }); store.set('clash-color', b.dataset.c); buzz(20); sfx.click();
  });
  $('modesPick').innerHTML = MODE_KEYS.map(k => `<button data-m="${k}"><b>${MODES[k].i}</b>${MODES[k].n}</button>`).join('');
  $('modesPick').querySelectorAll('button').forEach(b => b.onclick = () => {
    const cur = (view && view.modes) || MODE_KEYS;
    let list = cur.includes(b.dataset.m) ? cur.filter(x => x !== b.dataset.m) : cur.concat(b.dataset.m);
    if (!list.length) { buzz(60); return; }
    list = MODE_KEYS.filter(k => list.includes(k));
    if (view) view.modes = list;
    paintModes(list); send({ t: 'modes', list }); buzz(15); sfx.click();
  });
  setupStick();
  const press = (el, fn) => el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('down'); fn(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => { $('btnFire').addEventListener(ev, () => $('btnFire').classList.remove('down')); $('btnBoost').addEventListener(ev, () => $('btnBoost').classList.remove('down')); });
  press($('btnFire'), () => { if (view && view.car && view.car.w) { send({ t: 'fire' }); buzz(35); } else buzz(10); });
  press($('btnBoost'), () => { if (view && view.car && view.car.cd <= 0) { send({ t: 'boost' }); buzz([20, 20, 40]); } });
  ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu'].forEach(ev =>
    $('pPlay').addEventListener(ev, e => e.preventDefault(), { passive: false }));
  setInterval(() => {
    if (!view || view.phase !== 'fight') return;
    const s = sx.toFixed(2) + ',' + sy.toFixed(2);
    if (s !== lastSent || Math.random() < 0.1) { lastSent = s; send({ t: 'in', x: +sx.toFixed(2), y: +sy.toFixed(2) }); }
  }, 33);
  const rot = () => $('rotHint').classList.toggle('show', innerHeight > innerWidth);
  addEventListener('resize', rot); rot();
}

function setupStick() {
  const pad = $('pad'), base = $('stickBase'), knob = $('stick');
  const MAX = 70;
  const place = (x, y) => { const r = pad.getBoundingClientRect(); base.style.left = (x - r.left) + 'px'; base.style.top = (y - r.top) + 'px'; };
  const reset = () => {
    stickId = null; sx = sy = 0; knob.style.transform = 'translate(-50%,-50%)'; base.classList.remove('on');
    base.style.left = '50%'; base.style.top = '58%';
  };
  pad.addEventListener('pointerdown', e => {
    e.preventDefault(); if (stickId !== null) return;
    stickId = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch (er) { /* */ }
    ox = e.clientX; oy = e.clientY; place(ox, oy); base.classList.add('on'); $('padHint').style.opacity = 0;
  });
  pad.addEventListener('pointermove', e => {
    if (e.pointerId !== stickId) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy);
    if (d > MAX) { // العصا تلحق الإصبع
      ox += dx * (1 - MAX / d); oy += dy * (1 - MAX / d); place(ox, oy); dx = e.clientX - ox; dy = e.clientY - oy;
    }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    sx = dx / MAX; sy = dy / MAX;
  });
  ['pointerup', 'pointercancel'].forEach(ev => pad.addEventListener(ev, e => { if (e.pointerId === stickId) { reset(); send({ t: 'in', x: 0, y: 0 }); } }));
  requestAnimationFrame(reset);
  addEventListener('resize', () => { if (stickId === null) reset(); });
}

function send(m) { if (client) client.send(m); }

async function join() {
  const code = $('inCode').value.trim().toUpperCase();
  const name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  unlock();
  store.set('clash-name', name);
  let pid = net.isLocal() ? null : store.get('clash-pid');
  if (!pid) { pid = 'c' + Math.random().toString(36).slice(2, 10); if (!net.isLocal()) store.set('clash-pid', pid); }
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
  catch (e) {
    clearTimeout(slow);
    $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل الحلبة';
    $('joinErr').textContent = joinError(e, code); if (e && e.type === 'peer-unavailable') { $('inCode').value = ''; $('inCode').focus(); } return;
  }
  clearTimeout(slow);
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { const prev = view; view = m.v; render(prev); }
    else if (m && m.t === 'full') $('joinErr').textContent = 'الحلبة مليانة (٨ سائقين)';
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
  client.on('reopen', () => $('pLost').classList.add('hidden'));
  only('pWait');
  const pref = store.get('clash-color');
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
      b.classList.toggle('taken', !!me && b.dataset.c !== me.color && v.taken.includes(b.dataset.c));
    });
    if (v.modes) paintModes(v.modes);
    $('botN').textContent = v.bots ? `🤖 ${AR(v.bots)} بوت` : '🤖 بدون بوتات';
    return;
  }
  if (v.phase === 'final') {
    only('pEnd');
    $('peBig').textContent = v.rank && v.rank <= 3 ? MEDAL[v.rank - 1] : '🚗';
    $('peTitle').textContent = v.rank === 1 ? 'أنت بطل الحلبة! 🏆' : `ترتيبك: ${AR(v.rank || '-')}`;
    $('peSub').textContent = `البطل: ${v.champ}  —  نجومك ${AR(me ? me.wins : 0)}  —  طلّعت ${AR(me ? me.kos : 0)}`;
    return;
  }
  only('pPlay');
  const col = me ? colorOf(me.color).c : '#ff4b4b';
  document.documentElement.style.setProperty('--me', col);
  $('pMe2').innerHTML = chip(me) + (me ? ` <span class="stars">${'★'.repeat(me.wins)}</span>` : '');
  const c = v.car;
  if (c) {
    $('ppHearts').innerHTML = statusLine(v, c);
    $('ppHearts').classList.toggle('txt', v.mode !== 'battle');
    const W = c.w ? WEAPONS[c.w] : null;
    $('ppWeap').textContent = W ? `${W.i} ${W.n}${c.ammo > 1 ? ' ×' + AR(c.ammo) : ''}` : 'بدون سلاح — دوّر ❓';
    $('ppWeap').classList.toggle('has', !!W);
    $('fireIcon').textContent = W ? W.i : '❓';
    $('btnFire').classList.toggle('armed', !!W);
    $('fireTxt').textContent = W ? 'ارمِ' : 'بدون سلاح';
    $('btnBoost').classList.toggle('ready', c.cd <= 0);
    $('boostRing').style.background = `conic-gradient(rgba(255,255,255,.85) ${(1 - c.cd) * 360}deg, rgba(255,255,255,.1) 0)`;
    const pc = prev && prev.car;
    if (pc && c.hearts < pc.hearts) { buzz([120, 50, 120]); flash(); }
    if (pc && !pc.stun && c.stun) { buzz([80, 40, 80]); flash(); }
    const hb = v.bomb && v.bomb.has, phb = prev && prev.bomb && prev.bomb.has;
    if (hb && !phb) { buzz([200, 60, 200, 60, 200]); sfx.trap(); }
    if (hb && v.bomb.t <= 3 && prev && prev.bomb && prev.bomb.t !== v.bomb.t) buzz(60);
    $('pPlay').classList.toggle('bomb', !!hb);
    if (v.crown && v.crown.has && !(prev && prev.crown && prev.crown.has)) { buzz([30, 30, 30]); sfx.pick(); }
    if (pc && !pc.w && c.w) { buzz([30, 30, 30]); sfx.pick(); }
  }
  const ov = $('ppOv');
  let html = '';
  if (v.spec) html = '👀<br>تتفرج الحين<br><small>بتدخل الجولة الجاية</small>';
  else if (v.phase === 'intro') {
    const M = MODES[v.mode] || MODES.battle;
    html = v.count <= 3 ? `<div class="big">${AR(v.count)}</div>${M.i} ${M.n}` : `<div class="big">${M.i}</div><div class="mid">${M.n}</div><small>${M.d}</small>${v.soccer ? `<br><b style="color:${TEAMS[v.soccer.team].c}">فريقك: ${TEAMS[v.soccer.team].n}</b>` : ''}`;
    if (prev && prev.count !== v.count && v.count <= 3) { buzz(40); sfx.beep(); }
  } else if (v.phase === 'roundEnd') html = v.won ? '<div class="big">⭐</div>' + (v.wteam !== null && v.wteam !== undefined ? 'فريقك فاز! نجمة لك' : 'فزت بالجولة! نجمة لك') : v.wteam !== null && v.wteam !== undefined ? `<div class="mid" style="color:${TEAMS[v.wteam].c}">الفريق ${TEAMS[v.wteam].n}</div>فاز بالجولة` : v.wname ? `<div class="mid">${esc(v.wname)}</div>فاز بالجولة` : 'تعادل!';
  else if (c && c.fin && v.mode === 'race') html = '<div class="big">🏁</div>وصلت!';
  else if (c && !c.alive) { html = v.mode === 'sumo' ? '<div class="big">💦</div>طحت في الموية<br><small>انتظر الجولة الجاية</small>' : v.mode === 'bomb' ? '<div class="big">💣</div>انفجرت عليك!<br><small>انتظر الجولة الجاية</small>' : '<div class="big">💥</div>طلعت من الحلبة<br><small>انتظر الجولة الجاية</small>'; if (pc_alive(prev)) buzz([300]); }
  else if (c && c.bub) html = '<div class="big">🫧</div>محبوس بفقاعة!';
  if (v.phase === 'fight' && prev && prev.phase === 'intro') { buzz(150); sfx.go(); }
  ov.classList.toggle('hidden', !html);
  ov.classList.toggle('soft', !!(c && c.bub && v.phase === 'fight' && c.alive));
  if (html && ov.innerHTML !== html) ov.innerHTML = html;
}
function paintModes(list) { $('modesPick').querySelectorAll('button').forEach(b => b.classList.toggle('on', list.includes(b.dataset.m))); }
function statusLine(v, c) {
  if (v.race) return c.fin ? '🏁 وصلت' : `🏁 لفة ${AR(v.race.lap)}/${AR(v.race.laps)} — مركزك ${AR(v.race.pos)}`;
  if (v.crown) return v.crown.has ? `👑 التاج معك! ${AR(v.crown.t)}/${AR(v.crown.goal)}` : `👑 ${AR(v.crown.t)}/${AR(v.crown.goal)} — اصدم صاحب التاج`;
  if (v.bomb) return v.bomb.has ? `💣 القنبلة معك! ${AR(v.bomb.t)} — اصدم أحد` : '💣 ابعد عن القنبلة';
  if (v.soccer) { const T = TEAMS[v.soccer.team]; return `⚽ فريقك <b style="color:${T.c}">${T.n}</b>  |  <b style="color:${TEAMS[0].c}">${v.soccer.score[0]}</b> : <b style="color:${TEAMS[1].c}">${v.soccer.score[1]}</b>`; }
  if (v.mode === 'sumo') return '🏝️ لا تطيح من المنصة';
  return '❤️'.repeat(Math.max(0, c.hearts)) + '🖤'.repeat(Math.max(0, CFG.HEARTS - Math.max(0, c.hearts)));
}
const pc_alive = prev => prev && prev.car && prev.car.alive;
function flash() { const p = $('pPlay'); p.classList.remove('hurt'); void p.offsetWidth; p.classList.add('hurt'); }
