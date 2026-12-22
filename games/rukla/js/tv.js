import { Match, COLORS, CFG, COL_AR } from './game.js?v=3';
import * as net from './net.js?h=4';
import * as R from './render.js?v=4';
import { keepAwake } from '../../shared/keepawake.js';
import { tvHome } from '../../shared/homebtn.js';
import { tvJoinBadge } from '../../shared/joinbadge.js?v=4';
import { unlock, ready as audioReady, sfx, crowd, onState } from './audio.js?v=3';

const $ = id => document.getElementById(id);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colorOf = id => COLORS.find(c => c.id === id) || COLORS[0];
const av = p => `<div class="av"><img src="art/kicker_${p.color}.webp?v=2" alt=""></div>`;
const ORD = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة'];
let g, host, ctx, lastPhase = null, sendClock = 0, hudClock = 0;
const st = { shot: null, plan: null, t: 0, color: 'orange', fired: {} };
const sent = new Map();

function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); $('stage').style.transform = `translate(-50%,-50%) scale(${s})`; }

export async function startTv() {
  keepAwake();
  $('tv').classList.remove('hidden');
  fit(); addEventListener('resize', fit);
  ctx = $('cv').getContext('2d');
  R.preload(); unlock();
  const full = () => { try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen().catch(() => {}); } catch (e) { /* */ } };
  addEventListener('pointerdown', () => { unlock(); full(); });
  addEventListener('keydown', () => { unlock(); full(); });
  onState(soundUi); setInterval(soundUi, 1000);
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 1000); }, 2900);

  g = new Match();
  window.__rk = g; window.__rkst = st;
  tvHome($('stage'), () => g.phase !== 'lobby', () => g.home(), 'bottom', { icon: true });
  $('netStatus').textContent = 'جاري تجهيز الملعب…';
  let err = null;
  for (let i = 0; i < 5 && !host; i++) { try { host = await net.createHost(net.makeCode()); } catch (e) { err = e; if (e && e.message === 'nopeer') break; } }
  if (!host) $('netStatus').textContent = '⚠️ ما قدرنا نفتح الغرفة. تأكد من الإنترنت وحدّث الصفحة. (' + (err && (err.type || err.message)) + ')';
  else {
    $('netStatus').textContent = net.isLocal() ? 'وضع تجربة محلي' : 'الملعب جاهز ✓';
    const base = location.origin + location.pathname;
    const url = base + '?room=' + host.code + (net.isLocal() ? '&local=1' : '');
    $('roomCode').textContent = host.code;
    $('joinUrl').textContent = base.replace(/^https?:\/\//, '');
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); } catch (e) { $('qr').textContent = 'افتح الرابط'; }
    tvJoinBadge($('stage'), host.code, url, () => g.phase !== 'lobby', { right: '26px', bottom: '150px', size: 210, bright: true });
    host.on('connect', (pid, m) => { if (!g.addPlayer(pid, m.name)) host.send(pid, { t: 'full' }); sent.delete(pid); });
    host.on('close', pid => { g.setDisconnected(pid); sent.delete(pid); });
    host.on('data', (pid, m) => {
      if (!m) return;
      if (m.t === 'shoot') g.shoot(pid, m.z, m.p, m.a);
      else if (m.t === 'guess') g.guess(pid, m.c);
      else if (m.t === 'color') g.setColor(pid, m.c);
      else if (m.t === 'bots') g.setBots(g.bots + (m.d > 0 ? 1 : -1));
      else if (m.t === 'start') g.start();
      else if (m.t === 'again') g.again();
      else if (m.t === 'home') g.home();
    });
  }
  addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { if (g.phase === 'lobby') g.start(); else if (g.phase === 'final') g.again(); } });

  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    g.tick(dt);
    g.takeFx().forEach(onFx);
    if (st.shot) { st.t += dt; shotTimeline(); }
    render(dt, now / 1000);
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
    if (sent.get(p.id) !== s) { sent.set(p.id, s); host.send(p.id, { t: 'view', v: JSON.parse(s) }); }
  }
}
function soundUi() {
  const okk = audioReady();
  $('soundState').classList.toggle('ok', okk);
  $('soundState').innerHTML = okk ? '🔊 الصوت شغّال' : '🔇 الصوت مقفل — اضغط <b>OK</b> بالريموت أو المس الشاشة';
  $('tvTapAudio').classList.toggle('hidden', okk || !g || g.phase === 'lobby');
}
const nm = id => { const p = g.player(id); return p ? esc(p.name) : ''; };
const hide = (...ids) => ids.forEach(i => $(i).classList.add('hidden'));
const show = id => { const el = $(id); el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; };

function onFx(f) {
  switch (f.k) {
    case 'join': sfx.join(); break;
    case 'intro': hide('between', 'sdCard', 'result', 'turnCard', 'aim'); show('intro'); $('inS').textContent = `${AR(g.order.length)} لاعبين · ${AR(CFG.KICKS)} ركلات لكل واحد`; sfx.whistle(true); sfx.cheer(0.5); st.shot = null; break;
    case 'turn': {
      hide('intro', 'between', 'sdCard', 'result', 'aim');
      st.shot = null; st.plan = null;
      const p = g.player(f.pid); if (!p) break;
      document.documentElement.style.setProperty('--c', colorOf(p.color).c);
      $('turnCard').style.setProperty('--c', colorOf(p.color).c);
      $('tcImg').src = `art/kicker_${p.color}.webp?v=2`;
      $('tcK').textContent = f.sd ? 'موت مفاجئ — الدور على' : `الركلة ${ORD[f.kick] || AR(f.kick)} · الدور على`;
      $('tcN').textContent = p.name.replace(/^🤖\s*/, '');
      $('tcN').style.fontSize = p.name.length > 8 ? '72px' : '';
      if (p.bot) $('tcK').textContent += ' 🤖';
      const stats = [];
      if (p.streak >= 2) stats.push(`🔥 ${AR(p.streak)} أهداف متتالية`);
      stats.push(`⚽ ${AR(p.goals)} أهداف`, `⭐ ${AR(p.pts)} نقطة`);
      $('tcS').textContent = stats.join('  ·  ');
      show('turnCard'); sfx.whoosh(); sfx.drum(0); setTimeout(() => sfx.drum(1), 260);
      break;
    }
    case 'aim': hide('turnCard'); show('aim'); break;
    case 'guess': sfx.tick(); break;
    case 'shot': {
      hide('aim', 'turnCard');
      st.shot = f.shot; st.plan = R.planShot(f.shot); st.t = 0; st.fired = {};
      const p = g.player(f.shot.pid); st.color = p ? p.color : 'orange';
      sfx.whistle(false);
      break;
    }
    case 'between': {
      hide('result');
      $('btT').textContent = `الترتيب قبل الركلة ${ORD[f.kick] || AR(f.kick)}`;
      $('btList').innerHTML = g.ranked().map((p, i) => `<div class="bt-row" style="--c:${colorOf(p.color).c};animation-delay:${i * 0.08}s"><b>${AR(i + 1)}</b>${av(p)}<span>${esc(p.name)}</span><span class="sc">${AR(p.pts)}</span></div>`).join('');
      show('between'); sfx.stinger(); break;
    }
    case 'sd': hide('result', 'between'); $('sdS').textContent = `${f.ids.map(nm).join(' ضد ')} — ركلة وحدة، واللي يضيّع يطلع`; show('sdCard'); sfx.sd(); break;
    case 'final': showFinal(); break;
    case 'home': hide('result', 'between', 'sdCard', 'turnCard', 'aim', 'intro'); st.shot = null; break;
  }
}

function shotTimeline() {
  const s = st.shot, p = st.plan, t = st.t, F = st.fired;
  if (!F.kick && t >= R.KICK_AT) { F.kick = 1; sfx.kick(); R.onShotEvent('kick', st); }
  if (!F.dive && t >= R.KICK_AT + 0.1 && !(s.keep.col === 1 && s.keep.row === 1 && !p.keeper.catch)) { F.dive = 1; sfx.whoosh(); }
  if (!F.hit && t >= p.impact) {
    F.hit = 1; R.onShotEvent('impact', st);
    if (s.result === 'goal') { sfx.net(); sfx.cheer(1); }
    else if (s.result === 'post') { sfx.post(); sfx.ooh(); }
    else if (s.result === 'save') { sfx.glove(); sfx.groan(); }
    else { sfx.ooh(); }
  }
  if (!F.res && t >= p.impact + 0.25) { F.res = 1; showResult(s); }
}

function showResult(s) {
  const word = { goal: 'قووول!', save: 'صدها!', over: 'فوق العارضة!', post: 'القائم!', wide: 'برا!' }[s.result];
  const cls = s.result === 'goal' ? 'goal' : s.result === 'save' ? 'save' : 'miss';
  $('rsWord').className = 'rs-word ' + cls; $('rsWord').textContent = s.panenka ? 'بانينكا!' : word;
  $('rsLine').textContent = s.line;
  const chips = s.bonus.map((b, i) => `<span style="animation-delay:${0.35 + i * 0.12}s">${esc(b.t)} +${AR(b.n)}</span>`);
  if (s.pts && s.bonus.length > 1) chips.push(`<span class="tot" style="animation-delay:${0.35 + s.bonus.length * 0.12}s">= ${AR(s.pts)} نقطة</span>`);
  if (s.sd) chips.length = 0;
  $('rsChips').innerHTML = chips.join('');
  $('rsGuess').innerHTML = s.right.length ? `🔮 توقعوا صح (${COL_AR[s.col]}): ${s.right.map(id => `<b>${nm(id)}</b>`).join('، ')} +${AR(CFG.PTS.guess)}` : '';
  show('result');
}

function showFinal() {
  hide('result', 'between', 'sdCard', 'turnCard', 'aim');
  const stn = g.standings();
  const ch = stn[0];
  $('fChamp').textContent = ch ? ch.name : '';
  const order = [1, 0, 2];
  $('podium').innerHTML = order.map(i => {
    const p = stn[i]; if (!p) return '<div class="pod empty"></div>';
    return `<div class="pod p${i + 1}" style="--c:${colorOf(p.color).c}"><span class="pod-m">${['🥇', '🥈', '🥉'][i]}</span><img src="art/kick_${p.color}.webp?v=2" alt=""><div class="pod-n">${esc(p.name)}</div><div class="pod-s">${AR(p.pts)}</div></div>`;
  }).join('');
  $('fRest').innerHTML = stn.slice(3).map((p, i) => `<span>${AR(i + 4)}. ${esc(p.name)} — ${AR(p.pts)}</span>`).join('');
  sfx.fanfare(); sfx.cheer(1);
  let n = 0; const shoot = () => { if (g.phase !== 'final' || n++ > 14) return; R.firework(300 + Math.random() * 1320, 140 + Math.random() * 300, colorOf(ch ? ch.color : 'gold').c); sfx.boom(); setTimeout(shoot, 700 + Math.random() * 500); };
  setTimeout(shoot, 600);
  for (let i = 0; i < 4; i++) setTimeout(() => R.burst(200 + Math.random() * 1520, -20, 60, ['#F5C04A', '#FF7A1A', '#ffffff', colorOf(ch ? ch.color : 'gold').c], 500, 3.5, 9), i * 500);
}

let lobbySig = '';
function render(dt, now) {
  const ph = g.phase;
  if (ph !== lastPhase) {
    $('lobby').classList.toggle('hidden', ph !== 'lobby');
    $('hud').classList.toggle('hidden', ph === 'lobby' || ph === 'final');
    $('final').classList.toggle('hidden', ph !== 'final');
    if (ph === 'lobby') { hide('result', 'between', 'sdCard', 'turnCard', 'aim', 'intro'); st.shot = null; }
    lastPhase = ph;
  }
  // هدير الجمهور حسب اللحظة
  crowd(ph === 'lobby' ? 0.25 : ph === 'aim' ? 0.45 : ph === 'shot' ? 0.75 : ph === 'final' ? 0.9 : 0.55);
  if (ph === 'lobby') { lobby(); R.draw(ctx, g, st, now); return; }
  R.draw(ctx, g, st, now);
  hudClock -= dt;
  if (hudClock <= 0) { hudClock = 0.12; hud(); }
}

function hud() {
  if (ph2() === 'final') return;
  const sd = g.sd;
  $('bdKick').innerHTML = sd ? `<span class="bd-sd">موت مفاجئ ⚡ ${AR(sd.round)}</span>` : `الركلة ${AR(Math.min(g.kick, CFG.KICKS))} / ${AR(CFG.KICKS)}`;
  $('bdDots').innerHTML = sd ? '' : Array.from({ length: CFG.KICKS }, (_, i) => `<i class="${i + 1 < g.kick ? 'done' : i + 1 === g.kick ? 'now' : ''}"></i>`).join('');
  const kid = g.kickerId();
  const ids = sd ? g.order : g.order;
  $('cards').innerHTML = ids.map(id => {
    const p = g.player(id); if (!p) return '';
    const res = Array.from({ length: CFG.KICKS }, (_, i) => `<i class="${p.res[i] === true ? 'g' : p.res[i] === false ? 'm' : ''}"></i>`).join('');
    const guessed = g.phase === 'aim' && g.guesses && id in g.guesses;
    const out = sd && !sd.order.includes(id);
    return `<div class="pc${id === kid && g.phase !== 'between' ? ' now' : ''}${out ? ' out' : ''}" style="--c:${colorOf(p.color).c}">${guessed ? '<span class="gs">🔮</span>' : ''}${p.streak >= 2 ? '<span class="fire">🔥</span>' : ''}${av(p)}<div><div class="nm">${esc(p.name)}</div><div class="rs">${res}</div></div><div class="pt">${AR(p.pts)}</div></div>`;
  }).join('');
  if (g.phase === 'aim') {
    const left = Math.max(0, CFG.AIM_T - g.t), C = 2 * Math.PI * 44;
    $('aimFg').style.strokeDasharray = C; $('aimFg').style.strokeDashoffset = C * (1 - left / CFG.AIM_T);
    $('aimN').textContent = AR(Math.ceil(left));
    const k = g.kicker();
    $('aimT').innerHTML = k ? `<b style="color:${colorOf(k.color).c}">${esc(k.name)}</b> يختار زاويته…` : '';
    const n = Object.keys(g.guesses || {}).length;
    $('aimG').textContent = n ? `🔮 ${AR(n)} توقعوا` : '';
  }
}
const ph2 = () => g.phase;

function lobby() {
  const ps = g.players;
  const sig = ps.map(p => p.id + p.name + p.color).join('|');
  if (sig === lobbySig) return; lobbySig = sig;
  $('pCount').textContent = AR(ps.length);
  $('lobbyList').innerHTML = ps.map(p => `<div class="rp" style="--c:${colorOf(p.color).c}">${av(p)}<span>${esc(p.name)}</span></div>`).join('');
  $('lobbyHint').textContent = ps.length ? 'أي لاعب يقدر يبدأ المباراة من جواله' : 'بانتظار أول لاعب…';
}
