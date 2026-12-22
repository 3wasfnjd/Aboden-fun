import { Race, COLORS, CFG } from './game.js?v=5';
import * as net from './net.js?h=2';
import * as R from './render.js?v=5';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { unlock, ready as audioReady, sfx, music, loadMusic, onState, engine } from './audio.js?v=5';

const $ = id => document.getElementById(id);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const MEDAL = ['🥇', '🥈', '🥉'];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colorOf = id => COLORS.find(c => c.id === id) || COLORS[0];
let g, host, ctx, lastPhase = null, sendClock = 0, captionT = 0, slowmo = 0, hudClock = 0;
const sentViews = new Map();
const nm = id => { const p = g.player(id); return p ? `<b style="color:${colorOf(p.color).c}">${esc(p.name)}</b>` : ''; };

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
  unlock(); loadMusic(new URL('../audio/toybox.mp3', import.meta.url).href);
  const full = () => { try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen().catch(() => {}); } catch (e) { /* */ } };
  addEventListener('pointerdown', () => { unlock(); full(); });
  addEventListener('keydown', () => { unlock(); full(); });
  onState(soundUi); setInterval(soundUi, 1000);
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);

  g = new Race();
  window.__ride = g;
  tvHome($('stage'), () => g.phase !== 'lobby', () => g.home(), 'top', { icon: true });
  $('netStatus').textContent = 'جاري تجهيز السباق…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) {
    try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; }
  }
  if (!host) $('netStatus').textContent = '⚠️ ما قدرنا نفتح السباق. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')';
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'السباق جاهز ✓';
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
      if (m.t === 'in') g.input(pid, (+m.s || 0) / 100, !!m.b);
      else if (m.t === 'jump') g.jump(pid);
      else if (m.t === 'nitro') g.nitro(pid);
      else if (m.t === 'tap') g.tap(pid, m.n);
      else if (m.t === 'assist') g.setAssist(pid, !!m.on);
      else if (m.t === 'color') g.setColor(pid, m.c);
      else if (m.t === 'bots') g.setBots(g.bots + (m.d > 0 ? 1 : -1));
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
    if (slowmo > 0) { slowmo -= dt; dt *= 0.4; }
    let left = dt; while (left > 1e-6) { const s = Math.min(1 / 120, left); g.tick(s); left -= s; }
    g.takeFx().forEach(onFx);
    render(dt, now);
    sendClock -= dt;
    if (sendClock <= 0 && host) { broadcast(); sendClock = 0.1; }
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
  if (ok && g) music(true, g.phase === 'race' ? 0.32 : 0.36);
}

function caption(html, sec = 2) { $('caption').innerHTML = html; $('caption').classList.remove('hidden'); captionT = sec; }

function onFx(f) {
  R.event(f, g);
  switch (f.k) {
    case 'join': sfx.join(); break;
    case 'intro': {
      $('results').classList.add('hidden'); $('lights').classList.add('hidden');
      $('iRace').textContent = `السباق ${AR(f.race)} من ${AR(CFG.RACES)}`;
      $('iName').textContent = f.name;
      const ic = $('intro'); ic.classList.remove('hidden'); ic.style.animation = 'none'; void ic.offsetWidth; ic.style.animation = '';
      sfx.whoosh(); break;
    }
    case 'count': {
      $('intro').classList.add('hidden');
      const L = $('lights'); L.classList.remove('hidden', 'go');
      const n = 3 - f.n; L.querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', i <= n));
      sfx.beep(); break;
    }
    case 'go': { const L = $('lights'); L.classList.add('go'); L.querySelectorAll('i').forEach(el => el.classList.add('on')); sfx.go(); setTimeout(() => L.classList.add('hidden'), 900); break; }
    case 'bump': sfx.bump(f.v); break;
    case 'wall': sfx.wall(f.v); break;
    case 'jump': sfx.jump(); break;
    case 'ramp': sfx.ramp(); break;
    case 'land': sfx.land(); break;
    case 'pad': sfx.boost(); break;
    case 'nitro': sfx.nitro(); break;
    case 'ram': sfx.bump(10); caption(`${nm(f.pid)} دفّ ${nm(f.other)} بالتيربو! 🔥`, 1.4); break;
    case 'barrel': sfx.barrel(); caption(`${nm(f.pid)} صدم برميل! 🛢️`, 1.4); break;
    case 'heliWarn': sfx.heli(); break;
    case 'heliLand': sfx.thud(); break;
    case 'heliHit': sfx.bump(8); break;
    case 'fall': sfx.fall(); caption(`${nm(f.pid)} طاح من الجسر! 😱`, 1.8); break;
    case 'pull': sfx.pop(); break;
    case 'respawn': sfx.pop(); break;
    case 'finish': {
      sfx.finish(f.place);
      if (f.place === 1) { slowmo = 0.6; caption(`${nm(f.pid)} وصل الأول! 🏁`, 3); }
      else caption(`${nm(f.pid)} وصل ${['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن'][f.place] || ''}`, 1.6);
      break;
    }
    case 'results': sfx.fanfare(); showResults(); break;
    case 'final': sfx.champ(); showFinal(); break;
    case 'home': $('results').classList.add('hidden'); break;
  }
}

function showResults() {
  const rows = g.results.map(r => {
    const p = g.player(r.pid);
    return `<div class="rs-row${r.place === 1 ? ' first' : ''}" style="--c:${colorOf(r.color).c}">
      <span class="rs-pl">${r.place <= 3 ? MEDAL[r.place - 1] : AR(r.place)}</span>
      <img src="art/car_${r.color}.webp" alt=""><span class="rs-n">${esc(r.name)}</span>
      <span class="rs-t">${r.fin ? AR(r.time.toFixed(1)) + ' ث' : 'ما وصل'}</span>
      <span class="rs-p">+${AR(r.pts)}</span><span class="rs-tot">${AR(p ? p.pts : 0)}</span></div>`;
  }).join('');
  $('rsTitle').textContent = `نتيجة السباق ${AR(g.race)} — ${g.trackName.n}`;
  $('rsList').innerHTML = rows;
  $('rsNext').textContent = g.race >= CFG.RACES ? 'النتيجة النهائية…' : `السباق الجاي يبدأ بعد شوي…`;
  $('results').classList.remove('hidden');
}

function showFinal() {
  $('results').classList.add('hidden');
  const st = g.standings();
  const pod = [1, 0, 2].map(i => st[i]).map((p, k) => {
    if (!p) return '<div class="pod empty"></div>';
    const i = [1, 0, 2][k];
    return `<div class="pod p${i + 1}" style="--c:${colorOf(p.color).c}"><img src="art/car_${p.color}.webp" alt=""><div class="pod-n">${esc(p.name)}</div>
      <div class="pod-s">${AR(p.pts)} نقطة</div><div class="pod-b">${MEDAL[i]}</div></div>`;
  }).join('');
  $('podium').innerHTML = pod;
  $('fRest').innerHTML = st.slice(3).map((p, i) => `<span style="--c:${colorOf(p.color).c}">${AR(i + 4)}. ${esc(p.name)} — ${AR(p.pts)}</span>`).join('');
}

let lobbySig = '';
function render(dt, now) {
  const ph = g.phase;
  if (ph !== lastPhase) {
    $('lobby').classList.toggle('hidden', ph !== 'lobby');
    $('hud').classList.toggle('hidden', ph === 'lobby' || ph === 'final');
    $('final').classList.toggle('hidden', ph !== 'final');
    if (ph === 'lobby') { $('results').classList.add('hidden'); $('intro').classList.add('hidden'); $('lights').classList.add('hidden'); }
    lastPhase = ph;
  }
  if (ph === 'lobby') { lobby(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 1920, 1080); engine(0); return; }
  if (ph === 'final') { engine(0); return; }
  R.draw(ctx, g, now / 1000);
  // صوت المحرك حسب سرعة المجموعة
  const moving = g.cars.filter(c => c.fall <= 0);
  const sp = moving.length ? moving.reduce((a, c) => a + Math.hypot(c.vx, c.vy), 0) / moving.length : 0;
  engine(ph === 'race' ? sp / 16 : 0);
  captionT -= dt; if (captionT <= 0) $('caption').classList.add('hidden');
  hudClock -= dt;
  if (hudClock <= 0) { hudClock = 0.15; hud(); }
}

function hud() {
  if (!g.track) return;
  $('hRace').textContent = `السباق ${AR(g.race)} / ${AR(CFG.RACES)}`;
  $('hName').textContent = g.trackName ? g.trackName.n : '';
  const fin = g.track.finishS;
  const ord = g.cars.slice().sort((a, b) => a.place - b.place);
  $('board').innerHTML = ord.map(c => {
    const p = g.player(c.pid); if (!p) return '';
    return `<div class="bd${c.fin ? ' fin' : ''}${c.fall > 0 ? ' fall' : ''}" style="--c:${colorOf(p.color).c}"><b>${AR(c.place)}</b><img src="art/car_${p.color}.webp" alt=""><span>${esc(p.name)}</span>${c.fin ? '<i>🏁</i>' : c.fall > 0 ? '<i>💫</i>' : ''}</div>`;
  }).join('');
  $('progDots').innerHTML = g.cars.map(c => {
    const p = g.player(c.pid); if (!p) return '';
    const u = Math.max(0, Math.min(1, c.s / fin));
    return `<i style="right:${(u * 100).toFixed(2)}%;--c:${colorOf(p.color).c}"></i>`;
  }).join('');
  if (g.phase === 'race' && g.firstFin) { const left = Math.max(0, Math.ceil(CFG.AFTER_FIRST - (g.t - g.firstFin))); $('hClock').textContent = `⏱️ ${AR(left)}`; $('hClock').classList.remove('hidden'); }
  else $('hClock').classList.add('hidden');
}

function lobby() {
  const ps = g.players;
  const sig = ps.map(p => p.id + p.name + p.color + p.connected).join('|');
  if (sig === lobbySig) return; lobbySig = sig;
  $('pCount').textContent = AR(ps.length);
  $('lobbyList').innerHTML = ps.map(p => `<div class="rp" style="--c:${colorOf(p.color).c}"><img src="art/car_${p.color}.webp" alt=""><span>${esc(p.name)}</span></div>`).join('');
  $('lobbyHint').textContent = ps.length ? 'أي لاعب يقدر يبدأ السباق من جواله' : 'بانتظار أول سائق…';
}
