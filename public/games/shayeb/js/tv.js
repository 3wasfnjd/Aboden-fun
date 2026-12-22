import { Game } from './shayeb.js';
import * as net from './net.js?h=3';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { tvJoinBadge } from '../../shared/joinbadge.js';
import { unlock, ready as audioReady, sfx, music, musicRate, loop, load as loadAudio, onState } from './audio.js';
const POS_SHAYEB = { right: '26px', bottom: '26px' }; // مكان رمز الغرفة وقت اللعب

const $ = id => document.getElementById(id);
const MEDAL = ['🥇', '🥈', '🥉'];
const AR = ['١', '٢', '٣'];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let g, host, scale = 1, lastPhase = null, sentViews = new Map(), sendClock = 0, verdictT = 0, lastTick = -1;

function fit() {
  scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('stage').style.transform = `translate(-50%,-50%) scale(${scale})`;
}

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit(); addEventListener('resize', fit);
  loadAudio(); unlock();
  addEventListener('pointerdown', () => unlock());
  addEventListener('keydown', () => unlock());
  onState(updateSoundUi); setInterval(updateSoundUi, 1000);
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);

  g = new Game();
  tvHome($('stage'), () => g.phase !== 'lobby', () => g.home(), 'top');
  $('netStatus').textContent = 'جاري تجهيز المجلس…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) {
    try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; }
  }
  if (!host) { $('netStatus').textContent = '⚠️ ما قدرنا نفتح المجلس. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')'; }
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'المجلس جاهز ✓';
    const base = location.origin + location.pathname;
    const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
    $('roomCode').textContent = host.code;
    tvJoinBadge($('stage'), host.code, url, () => g.phase !== 'lobby', POS_SHAYEB);
    $('joinUrl').textContent = base.replace(/^https?:\/\//, '');
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }
    catch (e) { $('qr').textContent = 'افتح الرابط واكتب الرمز'; }
    host.on('connect', (pid, m) => { if (!g.addPlayer(pid, m.name)) host.send(pid, { t: 'full' }); sentViews.delete(pid); });
    host.on('close', pid => { g.setDisconnected(pid); sentViews.delete(pid); });
    host.on('data', (pid, m) => {
      if (!m) return;
      if (m.t === 'done' || m.t === 'fail') g.report(pid, m.seq, m.t);
      else if (m.t === 'sensors') g.setSensors(pid, m.ok);
      else if (m.t === 'home') g.home();
      else if (m.t === 'start' && g.phase === 'lobby') g.startGame();
      else if (m.t === 'next' && g.phase === 'final') g.next();
    });
  }
  addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { if (g.phase === 'lobby') g.startGame(); else if (g.phase === 'final') g.next(); }
  });

  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.tick(dt);
    g.takeFx().forEach(onFx);
    render(dt);
    sendClock -= dt;
    if (sendClock <= 0 && host) { broadcast(); sendClock = 0.06; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__game = g; window.__audioReady = audioReady;
}

function broadcast() {
  for (const p of g.players) {
    if (!p.connected) continue;
    const s = JSON.stringify(g.viewFor(p.id));
    if (sentViews.get(p.id) !== s) { sentViews.set(p.id, s); host.send(p.id, { t: 'view', v: JSON.parse(s) }); }
  }
}

function updateSoundUi() {
  const ok = audioReady();
  $('soundState').classList.toggle('ok', ok);
  $('soundState').innerHTML = ok ? '🔊 الصوت شغّال' : '🔇 الصوت مقفل — اضغط <b>OK</b> بالريموت أو المس الشاشة';
  $('tvTapAudio').classList.toggle('hidden', ok || !g || g.phase === 'lobby');
  if (ok && g && (g.phase === 'lobby' || g.phase === 'final') && !$('splash')) music('lobby');
}

function shayeb(cls) {
  const s = $('shayeb');
  s.classList.remove('point', 'laugh', 'angry');
  if (cls) s.classList.add(cls);
}

function confetti(n = 140) {
  const box = $('confetti');
  const cols = ['#d9b45a', '#c8202c', '#fbf3e2', '#1f6e4a', '#4361ee'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 1920 + 'px';
    c.style.background = cols[i % cols.length];
    c.style.animationDuration = (2.2 + Math.random() * 2.5) + 's';
    c.style.animationDelay = Math.random() * 1.2 + 's';
    box.appendChild(c);
    setTimeout(() => c.remove(), 5200);
  }
}

const name = id => { const p = g.player(id); return p ? p.name : ''; };

function onFx(f) {
  switch (f.k) {
    case 'join': sfx.join(); break;
    case 'intro': music(null); shayeb('point'); sfx.stick(); break;
    case 'command': {
      const c = g.cmd;
      shayeb(c.trap ? null : 'point');
      if (c.trap) sfx.stick(); else sfx.gong();
      music('game'); musicRate(Math.min(1.35, 1 + g.round * 0.02));
      $('verdict').classList.add('hidden');
      const b = $('bubble'); b.classList.remove('hidden', 'pop'); void b.offsetWidth; b.classList.add('pop');
      $('said').classList.toggle('no', !c.said);
      $('cmdIcon').innerHTML = c.stroop ? `<span class="stroop" style="color:${c.stroop.ink}">${c.stroop.word}</span>` : c.icon;
      $('cmdText').textContent = c.n;
      lastTick = -1;
      break;
    }
    case 'ok': sfx.ding(); bump(f.pid, 'ok'); break;
    case 'bad': sfx.buzz(); bump(f.pid, 'bad'); break;
    case 'judge': showVerdict(f); break;
    case 'final': music('lobby'); sfx.fanfare(); confetti(200); shayeb('laugh'); setTimeout(() => shayeb(null), 2500); renderFinal(); break;
    case 'lobby': shayeb(null); break;
  }
}

function bump(pid, cls) {
  const el = document.querySelector(`.pl[data-pid="${CSS.escape(pid)}"]`);
  if (!el) return;
  el.classList.remove('ok', 'bad'); void el.offsetWidth; el.classList.add(cls);
}

function showVerdict(f) {
  const v = $('verdict');
  const out = f.saved ? [] : f.failed;
  let title, sub = '';
  if (f.saved) { title = 'كلكم غلطتوا! 😂'; sub = 'هالمرة سامحكم الشايب… محد طلع'; shayeb('laugh'); sfx.laugh(); }
  else if (f.trap && out.length) { title = 'ما قال الشايب! 😏'; sub = 'طلع:'; shayeb('laugh'); sfx.laugh(); setTimeout(sfx.out, 300); }
  else if (out.length) { title = out.length > 1 ? 'طلعوا!' : 'طلع!'; shayeb('angry'); sfx.out(); setTimeout(sfx.oooh, 200); }
  else { title = f.trap ? 'ما انخدعتوا! 👏' : 'كلكم نجحتوا! 👏'; shayeb(null); sfx.ding(); }
  v.innerHTML = `<div class="v-title">${title}</div>${sub ? `<div class="v-sub">${sub}</div>` : ''}
    <div class="v-names">${out.map(id => { const p = g.player(id); return `<span style="background:${p.color}">${esc(p.name)}</span>`; }).join('')}</div>`;
  v.classList.remove('hidden');
  $('bubble').classList.add('hidden');
}

function show(id, on) { $(id).classList.toggle('hidden', !on); }

let lobbySig = '', plSig = '';
function render(dt) {
  const ph = g.phase, splash = !!$('splash');
  if (ph !== lastPhase) {
    show('intro', ph === 'intro');
    show('play', ph === 'command' || ph === 'judge');
    show('final', ph === 'final');
    if (ph === 'lobby') { lobbySig = ''; shayeb(null); }
    lastPhase = ph;
  }
  show('lobby', ph === 'lobby' && !splash);
  if (ph === 'lobby') {
    const cp = g.connected();
    const sig = cp.map(p => p.id + p.name).join('|');
    if (sig !== lobbySig) {
      lobbySig = sig;
      $('pCount').textContent = cp.length;
      $('lobbyList').innerHTML = cp.map(p => `<div class="rp" style="border-color:${p.color}">${esc(p.name)}</div>`).join('');
      $('lobbyHint').textContent = cp.length ? 'جاهزين؟ اضغطوا «ابدأ اللعبة» من أي جوال' : 'بانتظار أول لاعب…';
    }
    return;
  }
  if (ph === 'intro') { $('count').textContent = AR[Math.max(0, Math.ceil(g.timer) - 1)] || ''; return; }
  if (ph === 'command' || ph === 'judge') {
    $('roundNo').textContent = g.round;
    $('aliveNo').textContent = g.alive().length;
    if (ph === 'command') {
      const c = g.cmd;
      $('timerBar').style.width = Math.max(0, c.left / c.T * 100) + '%';
      const s = Math.ceil(c.left);
      if (s !== lastTick && s <= 2) { lastTick = s; sfx.tick(); }
    }
    const c = g.cmd;
    const sig = g.players.map(p => p.id + p.alive + (c && c.resp[p.id] || '') + ph).join('|');
    if (sig !== plSig) {
      plSig = sig;
      $('players').innerHTML = g.players.filter(p => p.connected || !p.alive).map(p => {
        const r = c && c.resp[p.id];
        // في الفخ ما نكشف مين تحرك إلا وقت الحكم
        const st = !p.alive ? '💀' : ph === 'command' ? (r && !c.trap ? (r === 'ok' ? '✅' : '❌') : '⏳') : '';
        return `<div class="pl${p.alive ? '' : ' out'}" data-pid="${esc(p.id)}" style="border-color:${p.color}"><span class="st">${st}</span>${esc(p.name)}</div>`;
      }).join('');
    }
  }
}

function renderFinal() {
  const st = g.standings();
  const slots = [st[1], st[0], st[2]], heights = [220, 300, 160], places = [2, 1, 3];
  $('podium').innerHTML = slots.map((p, i) => p ? `<div class="pd"><div class="who" style="animation-delay:${0.6 + (2 - places[i]) * 0.3}s">
      <span class="cup">${MEDAL[places[i] - 1]}</span><span style="color:${p.color}">${esc(p.name)}</span><div class="pts">${p.rounds} جولة · ${p.score} نقطة</div></div>
      <div class="blk" style="height:${heights[i]}px;animation-delay:${(3 - places[i]) * 0.2}s">${AR[places[i] - 1]}</div></div>` : '<div class="pd"></div>').join('');
  $('fRest').innerHTML = st.slice(3).map((p, i) => `${i + 4}. ${esc(p.name)}`).join(' · ');
}
