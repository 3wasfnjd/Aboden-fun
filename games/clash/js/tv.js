import { Clash, COLORS, WEAPONS, CFG, MODES, MODE_KEYS, TEAMS } from './game.js?v=12';
import * as net from './net.js?v=12';
import * as R from './render.js?v=12';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { unlock, ready as audioReady, sfx, music, loadMusic, onState } from './audio.js?v=12';

const $ = id => document.getElementById(id);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const MEDAL = ['🥇', '🥈', '🥉'];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colorOf = id => COLORS.find(c => c.id === id) || COLORS[0];
let g, host, ctx, lastPhase = null, sendClock = 0, captionT = 0, slowmo = 0;
const sentViews = new Map();

function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('stage').style.transform = `translate(-50%,-50%) scale(${s})`;
}

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit(); addEventListener('resize', fit);
  ctx = $('cv').getContext('2d');
  R.preload();
  unlock(); loadMusic(new URL('../audio/arena.mp3', import.meta.url).href);
  const full = () => { try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen().catch(() => {}); } catch (e) { /* */ } };
  addEventListener('pointerdown', () => { unlock(); full(); });
  addEventListener('keydown', () => { unlock(); full(); });
  onState(soundUi); setInterval(soundUi, 1000);
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);

  g = new Clash();
  window.__clash = g;
  tvHome($('stage'), () => g.phase !== 'lobby', () => g.home(), 'top', { icon: true });
  $('netStatus').textContent = 'جاري تجهيز الحلبة…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) {
    try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; }
  }
  if (!host) $('netStatus').textContent = '⚠️ ما قدرنا نفتح الحلبة. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')';
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'الحلبة جاهزة ✓';
    const base = location.origin + location.pathname;
    const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
    window.__joinUrl = url;
    $('roomCode').textContent = host.code; $('jbCode').textContent = host.code;
    $('joinUrl').textContent = base.replace(/^https?:\/\//, '');
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); $('jbQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); }
    catch (e) { $('qr').textContent = 'افتح الرابط واكتب الرمز'; }
    host.on('connect', (pid, m) => { if (!g.addPlayer(pid, m.name)) host.send(pid, { t: 'full' }); sentViews.delete(pid); });
    host.on('close', pid => { g.setDisconnected(pid); sentViews.delete(pid); });
    host.on('data', (pid, m) => {
      if (!m) return;
      if (m.t === 'in') g.input(pid, +m.x || 0, +m.y || 0);
      else if (m.t === 'fire') g.fire(pid);
      else if (m.t === 'boost') g.boost(pid);
      else if (m.t === 'color') g.setColor(pid, m.c);
      else if (m.t === 'bots') g.setBots(g.bots + (m.d > 0 ? 1 : -1));
      else if (m.t === 'modes') g.setModes(Array.isArray(m.list) ? m.list : []);
      else if (m.t === 'start') g.startGame();
      else if (m.t === 'home') g.home();
      else if (m.t === 'next') g.next();
    });
  }
  addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { if (g.phase === 'lobby') g.startGame(); else if (g.phase === 'final') g.next(); }
  });

  let last = performance.now();
  const frame = now => {
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (slowmo > 0) { slowmo -= dt; dt *= 0.35; }
    // خطوات ثابتة للفيزياء
    let left = dt; while (left > 1e-6) { const s = Math.min(1 / 120, left); g.tick(s); left -= s; }
    g.takeFx().forEach(onFx);
    render(dt, now);
    sendClock -= dt;
    if (sendClock <= 0 && host) { broadcast(); sendClock = 0.08; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function broadcast() {
  for (const p of g.players) {
    if (p.bot || !p.connected) continue;
    const s = JSON.stringify(g.viewFor(p.id));
    if (sentViews.get(p.id) !== s) { sentViews.set(p.id, s); host.send(p.id, { t: 'view', v: JSON.parse(s) }); }
  }
}

function soundUi() {
  const ok = audioReady();
  $('soundState').classList.toggle('ok', ok);
  $('soundState').innerHTML = ok ? '🔊 الصوت شغّال' : '🔇 الصوت مقفل — اضغط <b>OK</b> بالريموت أو المس الشاشة';
  $('tvTapAudio').classList.toggle('hidden', ok || !g || g.phase === 'lobby');
  if (ok && g) music(true, g.phase === 'fight' ? 0.4 : 0.3);
}

const nameOf = pid => { const p = g.player(pid); return p ? p.name : ''; };
function caption(t, dur = 2.2) {
  const c = $('caption'); c.innerHTML = t; c.classList.remove('hidden');
  c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
  captionT = dur;
}
function showCount(t) { const c = $('count'); c.textContent = t; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
const KILL = { ram: 'صدم', bolt: 'برّق', laser: 'ليزر', rocket: 'صوّخ', firework: 'فجّر', lightning: 'صعق' };

function onFx(f) {
  R.event(f, g);
  const nm = pid => `<b style="color:${colorOf((g.player(pid) || {}).color).c}">${esc(nameOf(pid))}</b>`;
  switch (f.k) {
    case 'join': sfx.join(); break;
    case 'color': sfx.click(); break;
    case 'intro': { $('banner').classList.add('hidden'); $('warn').classList.add('hidden'); showCount('');
      const M = MODES[f.mode] || MODES.battle, mi = $('modeIntro');
      $('miN').textContent = `الجولة ${AR(f.round)} من ${AR(g.rounds)}`; $('miC').textContent = ''; $('miI').textContent = M.i; $('miT').textContent = M.n; $('miD').textContent = M.d;
      mi.classList.remove('hidden'); mi.style.animation = 'none'; void mi.offsetWidth; mi.style.animation = '';
      $('hMode').textContent = `${M.i} ${M.n}`; sfx.join(); break; }
    case 'count': sfx.beep(); if (!$('modeIntro').classList.contains('hidden')) { const c = $('miC'); c.textContent = AR(f.n); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } else showCount(AR(f.n)); break;
    case 'go': sfx.go(); $('modeIntro').classList.add('hidden'); showCount(({ race: 'انطلق! 🏁', crown: 'خذ التاج! 👑', bomb: 'لا تمسكها! 💣', sumo: 'دفّ! 🏝️', soccer: 'العب! ⚽' })[g.mode] || 'صادم! 💥'); break;
    case 'bump': sfx.bump(f.s); break;
    case 'wall': sfx.wall(f.s); break;
    case 'hit': sfx.hit(); break;
    case 'ko': sfx.ko(); slowmo = 0.6;
      caption(f.by && f.by !== f.pid ? `${nm(f.by)} طلّع ${nm(f.pid)} 💥` : `${nm(f.pid)} طلع من الحلبة 💥`, 2.4); break;
    case 'boost': sfx.boost(); break;
    case 'drift': sfx.skid(); break;
    case 'pick': sfx.pick(); break;
    case 'box': sfx.box(); break;
    case 'fire': ({ bolt: sfx.bolt, bubble: sfx.bubble, firework: sfx.firework, rocket: sfx.rocket, laser: sfx.laser, lightning: sfx.lightning }[f.w] || sfx.bolt)(); break;
    case 'boom': sfx.boom(f.big); break;
    case 'trap': sfx.trap(); caption(`${nm(f.pid)} انحبس في فقاعة 🫧`, 1.6); break;
    case 'pop': sfx.pop(); break;
    case 'lap': if (f.lap > 1) caption(`${nm(f.pid)} — اللفة ${AR(f.lap)} من ${AR(CFG.LAPS)}`, 1.6); sfx.pick(); break;
    case 'finish': caption(`${nm(f.pid)} وصل خط النهاية 🏁`, 2.4); sfx.win(); break;
    case 'pad': sfx.boost(); break;
    case 'crown': sfx.pick(); caption(f.steal ? `${nm(f.pid)} سرق التاج 👑` : `${nm(f.pid)} أخذ التاج 👑`, 1.6); break;
    case 'crownDrop': sfx.pop(); caption(`${nm(f.pid)} طاح منه التاج!`, 1.4); break;
    case 'bombNew': sfx.trap(); caption(`القنبلة مع ${nm(f.pid)} 💣 — صدم أحد عشان تعطيه`, 2.2); break;
    case 'bombPass': sfx.bump(6); caption(`${nm(f.from)} عطاها ${nm(f.pid)} 💣`, 1.2); break;
    case 'fall': sfx.ko(); slowmo = 0.5; caption(`${nm(f.pid)} طاح في الموية 💦`, 2); break;
    case 'crumble': sfx.shrink(); break;
    case 'goal': { sfx.win(); slowmo = 0.7; const T = TEAMS[f.team]; showCount('قووول! ⚽'); caption(`هدف للفريق <b style="color:${T.c}">${T.n}</b>`, 2.4); break; }
    case 'kick': sfx.bump(4); break;
    case 'kickoff': showCount(''); break;
    case 'shrink': sfx.shrink(); $('warn').classList.remove('hidden'); setTimeout(() => $('warn').classList.add('hidden'), 3000); break;
    case 'roundEnd': {
      sfx.win(); slowmo = 1;
      const b = $('banner'); b.classList.remove('hidden');
      const left = g.rounds - g.round;
      const sub = left > 0 ? `${left === 1 ? 'باقي جولة وحدة' : left === 2 ? 'باقي جولتين' : `باقي ${AR(left)} جولات`} — الأكثر نجوم هو البطل` : 'هذي آخر جولة!';
      if (f.team !== null && f.team !== undefined) {
        const T = TEAMS[f.team]; $('bT').innerHTML = `الفريق <b style="color:${T.c}">${T.n}</b> فاز! ⭐ لكل لاعب فيه`; $('bS').textContent = sub;
      } else if (f.pid) {
        $('bT').innerHTML = `${nm(f.pid)} فاز بالجولة! ⭐`; $('bS').textContent = sub;
      } else { $('bT').textContent = 'تعادل! ما فيه نجمة هالمرة'; $('bS').textContent = sub; }
      b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
      break;
    }
    case 'final': sfx.champ(); renderFinal(); break;
    case 'lobby': lobbySig = ''; break;
  }
}

let lobbySig = '', hudSig = '';
function render(dt, now) {
  const ph = g.phase, splash = !!$('splash');
  if (ph !== lastPhase) {
    $('hud').classList.toggle('hidden', !(ph === 'intro' || ph === 'fight' || ph === 'roundEnd'));
    $('final').classList.toggle('hidden', ph !== 'final');
    if (ph !== 'roundEnd') $('banner').classList.add('hidden');
    lastPhase = ph; hudSig = '';
  }
  $('lobby').classList.toggle('hidden', !(ph === 'lobby' && !splash));
  if (ph === 'lobby') { renderLobby(); return; }
  if (ph === 'final') return;
  R.draw(ctx, g, dt, now);
  // HUD
  $('hRound').textContent = `الجولة ${AR(g.round)} / ${AR(g.rounds)}`;
  const left = Math.max(0, g.timeLimit() - g.t);
  modeHud();
  $('hClock').textContent = ph === 'fight' ? AR(Math.ceil(left)) : '';
  $('hClock').classList.toggle('low', left < 15);
  const cards = g.cars.map(c => {
    const p = g.player(c.pid) || {};
    return { id: c.pid, name: p.name, color: p.color, hearts: g.mode === 'battle' ? c.hearts : -1, alive: c.alive, wins: p.wins, w: c.weapon, bub: c.bubble > 0, team: g.mode === 'soccer' ? c.team : -1, x: modeTag(c) };
  });
  const sig = JSON.stringify(cards);
  if (sig !== hudSig) {
    hudSig = sig;
    const html = c => `<div class="pc${c.alive ? '' : ' out'}" style="--c:${c.team >= 0 ? TEAMS[c.team].c : colorOf(c.color).c}">
      <img src="art/car_${c.color}.webp" alt=""><div class="pc-i"><div class="pc-n">${esc(c.name)}</div>
      <div class="pc-h">${c.hearts >= 0 ? '❤️'.repeat(Math.max(0, c.hearts)) + '🖤'.repeat(Math.max(0, CFG.HEARTS - Math.max(0, c.hearts))) : c.x}</div>
      <div class="pc-w">${'★'.repeat(c.wins)}</div></div>${c.w ? `<div class="pc-wp">${WEAPONS[c.w].i}</div>` : ''}${c.alive ? '' : `<div class="pc-x">${g.mode === 'sumo' ? 'طاح' : 'طلع'}</div>`}</div>`;
    $('players').innerHTML = cards.map(html).join('');
  }
  if (captionT > 0) { captionT -= dt; if (captionT <= 0) $('caption').classList.add('hidden'); }
}

function renderLobby() {
  const cp = g.connected();
  const sig = cp.map(p => p.id + p.name + p.color).join('|') + g.modesOn.join(',');
  if (sig === lobbySig) return;
  lobbySig = sig;
  $('pCount').textContent = AR(cp.length);
  $('lobbyModes').innerHTML = MODE_KEYS.map(k => `<span class="lm${g.modesOn.includes(k) ? ' on' : ''}">${MODES[k].i} ${MODES[k].n}</span>`).join('');
  $('lobbyList').innerHTML = cp.map(p => `<div class="rp" style="--c:${colorOf(p.color).c}"><img src="art/car_${p.color}.webp" alt=""><span>${p.bot ? '🤖 ' : ''}${esc(p.name)}</span></div>`).join('');
  const h = g.humans().length;
  $('lobbyHint').textContent = !h ? 'بانتظار أول سائق…' : h === 1 && !g.bots ? 'لحالك؟ نضيف لك بوتات تلقائياً — أو ابدأ إذا دخل الباقي' : 'اختاروا ألوانكم من الجوال، وبعدين «ابدأ المعركة»';
}

function renderFinal() {
  const st = g.standings();
  const slots = [st[1], st[0], st[2]], heights = [230, 320, 170], places = [2, 1, 3];
  $('podium').innerHTML = slots.map((p, i) => p ? `<div class="pd"><div class="who" style="animation-delay:${0.6 + (2 - places[i]) * 0.3}s">
      <span class="cup">${MEDAL[places[i] - 1]}</span><img src="art/car_${p.color}.webp" alt=""><span class="nm" style="color:${colorOf(p.color).c}">${p.bot ? '🤖 ' : ''}${esc(p.name)}</span>
      <div class="pts">${p.wins ? '⭐'.repeat(Math.min(p.wins, 6)) + (p.wins > 6 ? ' ×' + AR(p.wins) : '') : '—'}</div></div>
      <div class="blk" style="height:${heights[i]}px;animation-delay:${(3 - places[i]) * 0.2}s">${AR(places[i])}</div></div>` : '<div class="pd"></div>').join('');
  $('fRest').innerHTML = st.slice(3).map((p, i) => `${AR(i + 4)}. ${esc(p.name)}`).join(' · ');
}

function modeTag(c) {
  const ar = n => AR(Math.floor(n));
  if (g.mode === 'race') { const lap = Math.min(CFG.LAPS, Math.max(1, Math.floor((c.dist || 0) / g.track.N) + 1)); return c.fin ? '🏁 وصل' : `🏁 ${ar(lap)}/${ar(CFG.LAPS)}`; }
  if (g.mode === 'crown') return `👑 ${ar(c.crownT || 0)}/${ar(CFG.CROWN_GOAL)}`;
  if (g.mode === 'bomb') return g.bomb && g.bomb.holder === c.pid ? '💣 معه!' : '';
  if (g.mode === 'soccer') return `⚽ ${TEAMS[c.team].n}`;
  if (g.mode === 'sumo') return '🏝️';
  return '';
}
let mhSig = '';
function modeHud() {
  let h = '';
  if (g.mode === 'soccer' && g.score) h = `<span style="color:${TEAMS[0].c}">${TEAMS[0].n}</span> <b class="sc" style="background:${TEAMS[0].c}">${g.score[0]}</b> : <b class="sc" style="background:${TEAMS[1].c}">${g.score[1]}</b> <span style="color:${TEAMS[1].c}">${TEAMS[1].n}</span>`;
  else if (g.mode === 'race') { const ld = g.cars.filter(c => c.alive).sort((a, b) => (b.fin ? 1e9 - b.fin : b.dist) - (a.fin ? 1e9 - a.fin : a.dist))[0]; h = ld ? `المتصدر: ${esc(nameOf(ld.pid))}` : ''; }
  else if (g.mode === 'crown' && g.crown) h = g.crown.holder ? `👑 مع ${esc(nameOf(g.crown.holder))}` : '👑 التاج على الأرض!';
  else if (g.mode === 'bomb' && g.bomb && g.bomb.holder) h = `💣 مع ${esc(nameOf(g.bomb.holder))} — ${AR(Math.max(0, Math.ceil(g.bomb.t)))} ث`;
  if (h !== mhSig) { mhSig = h; $('hInfo').innerHTML = h; $('hInfo').classList.toggle('hidden', !h); }
}
