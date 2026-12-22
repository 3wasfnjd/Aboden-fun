import { Derby, RACES } from './race.js';
import * as net from './net.js?h=2';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { tvJoinBadge } from '../../shared/joinbadge.js';
import * as S from './scene.js';
import { camel as drawCamel, coatById } from './camel.js';
import { unlock, ready as audioReady, sfx, music, loop, load as loadAudio, onState } from './audio.js';
const POS_HEJN = { right: '26px', bottom: '26px' }; // مكان رمز الغرفة وقت اللعب

const $ = id => document.getElementById(id);
const AR = ['١', '٢', '٣', '٤'];
const MEDAL = ['🥇', '🥈', '🥉'];
let d, host, scale = 1, lastPhase = null, sentViews = new Map(), sendClock = 0;
let slowmo = 0, flash = 0, captionT = 0;
const vis = new Map(); // pid -> {stunT, boostT}

function fit() {
  scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('stage').style.transform = `translate(-50%,-50%) scale(${scale})`;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit(); addEventListener('resize', fit);
  S.init($('cv'));
  loadAudio(); unlock();
  addEventListener('pointerdown', () => unlock());
  addEventListener('keydown', () => unlock());
  onState(updateSoundUi); setInterval(updateSoundUi, 1000);

  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);

  d = new Derby();
  tvHome($('stage'), () => d.phase !== 'lobby', () => d.home());
  $('netStatus').textContent = 'جاري تجهيز الميدان…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) {
    try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; }
  }
  if (!host) { $('netStatus').textContent = '⚠️ ما قدرنا نفتح الميدان. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')'; }
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'الميدان جاهز ✓';
    const base = location.origin + location.pathname;
    const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
    $('roomCode').textContent = host.code;
    tvJoinBadge($('stage'), host.code, url, () => d.phase !== 'lobby', POS_HEJN);
    $('joinUrl').textContent = base.replace(/^https?:\/\//, '');
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }
    catch (e) { $('qr').textContent = 'افتح الرابط واكتب الرمز'; }
    host.on('connect', (pid, m) => { if (!d.addPlayer(pid, m.name)) host.send(pid, { t: 'full' }); sentViews.delete(pid); });
    host.on('close', pid => { d.setDisconnected(pid); sentViews.delete(pid); });
    host.on('data', (pid, m) => {
      if (!m) return;
      if (m.t === 'tap') d.tap(pid, m.n);
      else if (m.t === 'grab') d.grab(pid);
      else if (m.t === 'home') d.home();
      else if (m.t === 'coat') d.setCoat(pid, m.coat);
      else if (m.t === 'start' && d.phase === 'lobby') d.startGame();
      else if (m.t === 'next' && d.phase === 'final') d.next();
    });
  }
  addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (d.phase === 'lobby') d.startGame(); else if (d.phase === 'final' || d.phase === 'result') d.next();
    }
  });

  let last = performance.now();
  const frame = now => {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (slowmo > 0) { slowmo -= dt; dt *= 0.3; }
    d.tick(dt);
    d.takeFx().forEach(onFx);
    render(dt);
    sendClock -= dt;
    if (sendClock <= 0 && host) { broadcast(); sendClock = 0.07; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__derby = d; window.__audioReady = audioReady;
}

function broadcast() {
  for (const p of d.players) {
    if (!p.connected) continue;
    const s = JSON.stringify(d.viewFor(p.id));
    if (sentViews.get(p.id) !== s) { sentViews.set(p.id, s); host.send(p.id, { t: 'view', v: JSON.parse(s) }); }
  }
}

function updateSoundUi() {
  const ok = audioReady();
  $('soundState').classList.toggle('ok', ok);
  $('soundState').innerHTML = ok ? '🔊 الصوت شغّال' : '🔇 الصوت مقفل — اضغط <b>OK</b> بالريموت أو المس الشاشة';
  $('tvTapAudio').classList.toggle('hidden', ok || !d || d.phase === 'lobby');
  if (ok && d && d.phase === 'lobby' && !$('splash')) { music('lobby'); loop('crowd', 0.12); }
}

function V(pid) { let v = vis.get(pid); if (!v) { v = { stunT: 0, boostT: 0 }; vis.set(pid, v); } return v; }
const name = pid => { const p = d.player(pid); return p ? p.name : ''; };

function caption(t, dur = 2.2) {
  const c = $('caption'); c.textContent = t; c.classList.remove('hidden');
  c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
  captionT = dur;
}

function onFx(f) {
  switch (f.k) {
    case 'join': sfx.join(); break;
    case 'coat': sfx.click(); break;
    case 'intro': music(null); loop('gallop', 0); loop('crowd', 0.22); vis.clear(); S.updateCamera(0, 0, true); break;
    case 'count': sfx.beep(); showCount(AR[f.n - 1] || f.n); break;
    case 'go': sfx.go(); showCount('انطلق!'); music('race'); caption('انطلقت الهجن! 🐪'); break;
    case 'lead': caption(name(f.pid) + ' يتصدّر!'); break;
    case 'stumble': { sfx.grunt(); const r = d.runner(f.pid); V(f.pid).stunT = 1.4;
      if (r) { S.burst(S.worldX(r.x), S.laneY(r.lane, d.runners.length).y); S.floatText('تعثّر! 😵', S.worldX(r.x), S.laneY(r.lane, d.runners.length).y - 200, '#ffb4a8'); }
      caption('هجين ' + name(f.pid) + ' تعب وتعثّر!', 1.8); break; }
    case 'signal': sfx.signal(); $('signal').classList.remove('hidden');
      const ring = $('signal').querySelector('.sig-ring'); ring.style.animation = 'none'; void ring.offsetWidth; ring.style.animation = ''; break;
    case 'signalOff': $('signal').classList.add('hidden'); break;
    case 'boost': { $('signal').classList.add('hidden'); sfx.boost(); V(f.pid).boostT = 1.6; const r = d.runner(f.pid);
      if (r) S.floatText('🥇 الطاسة!', S.worldX(r.x), S.laneY(r.lane, d.runners.length).y - 200, '#f3d27a');
      caption(name(f.pid) + ' خطف الطاسة! 🥇', 1.8); break; }
    case 'early': { sfx.buzz(); const r = d.runner(f.pid); V(f.pid).stunT = 1.0;
      if (r) S.floatText('بدري! ❌', S.worldX(r.x), S.laneY(r.lane, d.runners.length).y - 200, '#ff8a7a'); break; }
    case 'finish':
      if (f.place === 1) { slowmo = 1.4; flash = 0.6; sfx.cheer(); S.party(120); caption('🏁 ' + name(f.pid) + ' وصل أول!', 3); }
      else sfx.whip();
      break;
    case 'result': music(null); loop('gallop', 0); loop('crowd', 0.15); renderResult(); break;
    case 'final': sfx.podium(); S.party(320); renderFinal(); music('lobby'); break;
    case 'lobby': music('lobby'); loop('gallop', 0); $('caption').classList.add('hidden'); $('signal').classList.add('hidden'); break;
  }
}

function showCount(t) { const c = $('count'); c.textContent = t; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }

function show(id, on) { $(id).classList.toggle('hidden', !on); }

let lobbySig = '', miniT = 0;
function render(dt) {
  const ph = d.phase;
  const splash = !!$('splash');
  if (ph !== lastPhase) {
    show('intro', ph === 'intro');
    show('hud', ph === 'intro' || ph === 'race');
    show('result', ph === 'result');
    show('final', ph === 'final');
    if (ph === 'intro') {
      const R = RACES[d.raceIdx];
      $('iNum').textContent = AR[d.raceIdx]; $('iName').textContent = R.n; $('iSub').textContent = R.sub;
      $('iTip').textContent = R.stamina ? 'راقب شريط التحمّل في جوالك 🫁' : R.signals ? 'الزر الذهبي في أعلى جوالك 🥇' : 'كل ما ضغطت أسرع، ركض هجينك أسرع 👆';
      $('hRace').textContent = R.n; $('hSub').textContent = R.sub;
      $('signal').classList.add('hidden');
      buildMinimap();
    }
    if (ph === 'lobby') lobbySig = '';
    lastPhase = ph;
  }
  show('lobby', ph === 'lobby' && !splash);
  if (ph === 'lobby') {
    S.drawIdle(dt, 3);
    const cp = d.connected();
    const sig = cp.map(p => p.id + p.name + p.coat).join('|');
    if (sig !== lobbySig) {
      lobbySig = sig;
      $('pCount').textContent = cp.length;
      $('lobbyList').innerHTML = cp.map(p => `<div class="rp" style="border-color:${p.color}"><canvas class="mini" width="150" height="110" data-pid="${esc(p.id)}"></canvas>
        <div><div>${esc(p.name)}</div><small>${coatById(p.coat).n}</small></div></div>`).join('');
      $('lobbyHint').textContent = cp.length ? 'اختاروا لون الهجين من الجوال، وبعدين «ابدأ السباق»' : 'بانتظار أول هجّان…';
    }
    miniT += dt;
    document.querySelectorAll('canvas.mini').forEach((c, i) => {
      const p = d.player(c.dataset.pid); if (!p) return;
      const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
      drawCamel(g, 52, 104, 0.5, miniT * 5 + i, { coat: p.coat, color: p.color, time: miniT });
    });
    return;
  }
  if (ph === 'final') { S.drawIdle(dt, 3); return; }

  // مشهد السباق
  const n = d.runners.length;
  const list = d.runners.map(r => {
    const p = d.player(r.pid) || {}; const v = V(r.pid);
    v.stunT = Math.max(0, v.stunT - dt); v.boostT = Math.max(0, v.boostT - dt);
    return { lane: r.lane, x: r.x, v: r.v, gait: r.gait, color: p.color || '#fff', coat: p.coat, num: p.num, name: p.name || '', fin: r.fin !== null, place: r.place, stunT: v.stunT, boostT: v.boostT };
  });
  const leadX = Math.max(...d.runners.map(r => r.x), 0);
  S.updateCamera(S.worldX(Math.min(1, leadX)), dt, false);
  const avgV = d.runners.reduce((a, r) => a + r.v, 0) / Math.max(1, n);
  S.setExcite(Math.min(1, leadX * 1.2));
  if (ph === 'race') { loop('gallop', Math.min(0.9, avgV * 12)); loop('crowd', 0.2 + 0.5 * Math.min(1, leadX)); }
  flash = Math.max(0, flash - dt * 1.5);
  S.draw(dt, list, n, { flash });
  // HUD
  $('hClock').textContent = d.t.toFixed(1);
  const order = d.runners.slice().sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.x - a.x);
  $('standings').innerHTML = order.map((r, i) => {
    const p = d.player(r.pid) || {}; const v = V(r.pid);
    const tag = r.fin !== null ? '🏁' : v.stunT > 0 ? '😵' : v.boostT > 0 ? '🥇' : '';
    return `<div class="st" style="border-color:${p.color}"><b>${i + 1}</b><span class="nm">${esc(p.name)}</span><span class="tag">${tag}</span></div>`;
  }).join('');
  d.runners.forEach(r => { const el = $('mm-' + r.pid); if (el) el.style.left = (Math.min(1, r.x) * 100) + '%'; });
  if (captionT > 0) { captionT -= dt; if (captionT <= 0) $('caption').classList.add('hidden'); }
}

function buildMinimap() {
  $('mm').innerHTML = '<div class="mm-finish"></div>' + d.runners.map(r => {
    const p = d.player(r.pid) || {};
    return `<div class="mm-dot" id="mm-${esc(r.pid)}" style="background:${p.color};left:0%"></div>`;
  }).join('');
}

let resTimer = null;
function renderResult() {
  const R = RACES[d.raceIdx];
  $('resTitle').textContent = 'نتيجة ' + R.n;
  const rows = d.finished.map((r, i) => {
    const p = d.player(r.pid) || {};
    const time = r.fin !== null ? r.fin.toFixed(1) + ' ث' : 'ما وصل';
    return `<div class="rr" style="border-color:${p.color};animation-delay:${i * 0.12}s"><span class="md">${MEDAL[i] || (i + 1)}</span>
      <span>${esc(p.name)} <small style="opacity:.6;font-size:24px">${time}</small></span><span class="pt">+${r.pts}</span><span class="tot">${p.score}</span></div>`;
  });
  $('resTable').innerHTML = `<div class="rr h"><span></span><span>الهجّان</span><span class="pt">النقاط</span><span class="tot">المجموع</span></div>` + rows.join('');
  const last = d.raceIdx === RACES.length - 1;
  clearInterval(resTimer);
  resTimer = setInterval(() => {
    if (d.phase !== 'result') return clearInterval(resTimer);
    $('resNext').textContent = (last ? 'التتويج بعد ' : 'الشوط الجاي بعد ') + Math.ceil(d.resultT) + ' ثواني';
    $('resBar').style.width = (d.resultT / 11 * 100) + '%';
  }, 100);
}

function renderFinal() {
  const st = d.standings();
  const slots = [st[1], st[0], st[2]];
  const heights = [230, 320, 170];
  const places = [2, 1, 3];
  $('podium').innerHTML = slots.map((p, i) => p ? `<div class="pd"><div class="who" style="animation-delay:${0.6 + (2 - places[i]) * 0.3}s">
      <span class="cup">${MEDAL[places[i] - 1]}</span><span style="color:${p.color}">${esc(p.name)}</span><div class="pts">${p.score} نقطة</div></div>
      <div class="blk" style="height:${heights[i]}px;animation-delay:${(3 - places[i]) * 0.2}s">${AR[places[i] - 1]}</div></div>` : '<div class="pd"></div>').join('');
  $('fRest').innerHTML = st.slice(3).map((p, i) => `${i + 4}. ${esc(p.name)} (${p.score})`).join(' · ');
}
