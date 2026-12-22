import * as net from './net.js?h=6';
import { keepAwake } from '../../shared/keepawake.js';
import { phoneHome } from '../../shared/homebtn.js';
import { load as loadAudio, unlock, sfx } from './audio.js';
import { sensor, askPermission, startSensors, arm, disarm } from './motion.js';

const $ = id => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } },
};
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MEDAL = ['🥇', '🥈', '🥉'];
const COLOR_HEX = { red: '#e63946', green: '#2a9d8f', blue: '#4361ee', yellow: '#f4b400' };

let client = null, view = null, curSeq = -1, responded = false, taps = 0, sensorsOk = null;

export function startPhone() {
  keepAwake();
  phoneHome(() => !!(view && view.phase !== 'lobby'), () => send({ t: 'home' }));
  $('phone').classList.remove('hidden');
  const qs = new URLSearchParams(location.search);
  $('inCode').value = (qs.get('room') || '').toUpperCase();
  $('inName').value = store.get('shayeb-name') || '';
  $('btnJoin').onclick = join;
  $('inName').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  $('btnStart').onclick = () => { send({ t: 'start' }); buzz(30); };
  $('btnNext').onclick = () => { send({ t: 'next' }); buzz(30); };
  $('btnSensors').onclick = async () => { await askPermission(); setTimeout(checkSensors, 800); };
  startSensors();
}

function send(m) { if (client) client.send(m); }

function checkSensors() {
  const ok = sensor.seen;
  sensorsOk = ok;
  const el = $('sensorState');
  el.className = 'sensor-state ' + (ok ? 'ok' : 'no');
  el.textContent = ok ? '✅ حساسات الحركة شغّالة' : '⚠️ الحساسات ما اشتغلت — بيطلع لك زر «نفّذت» بدالها';
  $('btnSensors').classList.toggle('hidden', ok);
  send({ t: 'sensors', ok });
}

async function join() {
  const code = $('inCode').value.trim().toUpperCase();
  const name = $('inName').value.trim();
  $('joinErr').textContent = '';
  if (!/^[A-Z]{4}$/.test(code)) { $('joinErr').textContent = 'الرمز ٤ حروف إنجليزية من التلفزيون'; return; }
  if (!name) { $('joinErr').textContent = 'اكتب اسمك'; return; }
  unlock();
  askPermission();  // لازم تكون من ضغطة زر (آيفون)
  loadAudio({ voices: false, only: ['tap', 'ding', 'buzz', 'gong'] });
  store.set('shayeb-name', name);
  let pid = net.isLocal() ? null : store.get('shayeb-pid');
  if (!pid) { pid = 's' + Math.random().toString(36).slice(2, 10); store.set('shayeb-pid', pid); }
  window.__pid = pid;
  $('btnJoin').disabled = true; $('btnJoin').textContent = 'جاري الدخول…';
  try { client = await net.joinHost(code, pid, name); }
  catch (e) {
    $('btnJoin').disabled = false; $('btnJoin').textContent = 'ادخل المجلس';
    $('joinErr').textContent = 'ما لقينا المجلس. تأكد من الرمز وإن التلفزيون فاتح اللعبة.'; return;
  }
  client.on('data', m => {
    $('pLost').classList.add('hidden');
    if (m && m.t === 'view') { const prev = view; view = m.v; render(prev); }
    else if (m && m.t === 'full') $('joinErr').textContent = 'المجلس مليان (٨ لاعبين)';
  });
  client.on('lost', () => $('pLost').classList.remove('hidden'));
  client.on('reopen', () => $('pLost').classList.add('hidden'));
  only('pWait');
  setTimeout(checkSensors, 1500);
}

function only(id) { ['pJoin', 'pWait', 'pPlay', 'pEnd'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
const chip = me => me ? `<i style="background:${me.color}"></i>${esc(me.name)}` : '';

function respond(kind) {
  if (responded || !view || !view.cmd) return;
  responded = true;
  disarm();
  send({ t: kind, seq: view.cmd.seq });
  buzz(kind === 'done' ? 60 : [100, 50, 100]);
  showState('wait', '<div class="big">⏳</div>تم… استنّى حكم الشايب');
}

function showState(cls, html) {
  const s = $('ppState');
  s.className = 'pp-state ' + cls;
  s.innerHTML = html;
}
function hideState() { $('ppState').className = 'pp-state hidden'; }

function setupCommand(c) {
  curSeq = c.seq; responded = false; taps = 0;
  hideState();
  $('ppSaid').textContent = c.said ? 'قال الشايب:' : '';
  $('ppIcon').textContent = c.icon;
  $('ppText').textContent = c.n;
  const area = $('ppArea');
  area.innerHTML = '';
  disarm();
  if (c.stroop) {
    $('ppIcon').innerHTML = `<span class="stroop" style="color:${c.stroop.ink}">${c.stroop.word}</span>`;
  }
  if (c.choices) {
    area.innerHTML = '<div class="colors">' + c.choices.map(ch =>
      `<button data-c="${ch.id}" style="background:${ch.bg}">${ch.label ? `<span>${ch.label}</span>` : ''}</button>`).join('') + '</div>';
    area.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault();
      const ok = c.avoid ? b.dataset.c !== c.avoid : b.dataset.c === c.target;
      respond(ok ? 'done' : 'fail');
    }));
  } else if (c.count) {
    area.innerHTML = '<div class="tap-pad" id="tapPad"><b id="tapN">٠</b>اضغط</div><button class="done-btn" id="countDone">تم ✔</button>';
    $('tapPad').addEventListener('pointerdown', e => { e.preventDefault(); if (responded) return; taps++; sfx.click(); buzz(10); $('tapN').textContent = taps; });
    $('countDone').onclick = () => respond(taps === c.count ? 'done' : 'fail');
  } else if (c.kind === 'motion') {
    area.innerHTML = `<div class="hint">نفّذ الحركة بالجوال! 📱</div>` +
      (sensor.seen ? '' : '<button class="done-btn" id="doneBtn">نفّذت ✋</button>');
    const wrong = c.detect ? (c.detect === 'tiltL' ? 'tiltR' : 'tiltL') : null;
    if (sensor.seen) arm(c.detect || c.id, () => respond('done'), () => respond('fail'), wrong);
    if (!sensor.seen && c.detect) {
      area.innerHTML = '<div class="hint">وين ميّلت؟</div><div class="colors two"><button data-d="tiltR" style="background:#3b2416">👉</button><button data-d="tiltL" style="background:#3b2416">👈</button></div>';
      area.querySelectorAll('button').forEach(b => b.onclick = () => respond(b.dataset.d === c.detect ? 'done' : 'fail'));
    }
    const d = $('doneBtn'); if (d) d.onclick = () => respond('done');
  } else if (c.kind === 'still') {
    area.innerHTML = `<div class="hint" id="freezeZone" style="font-size:30px;flex:1;display:flex;flex-direction:column;justify-content:center">🗿 ولا حركة!<br><small style="opacity:.7">لا تلمس الشاشة ولا تحرّك الجوال</small></div>`;
    if (sensor.seen) arm('freeze', () => {}, () => respond('fail'));
    $('freezeZone').addEventListener('pointerdown', () => respond('fail'));
  } else if (c.id === 'tap7') {
    area.innerHTML = '<div class="tap-pad" id="tapPad"><b id="tapN">٠</b>اضغط!</div>';
    $('tapPad').addEventListener('pointerdown', e => {
      e.preventDefault();
      if (responded) return;
      taps++; sfx.click(); buzz(10);
      $('tapN').textContent = taps;
      if (taps >= 7) respond('done');
    });
  } else if (c.color) {
    area.innerHTML = '<div class="colors">' + c.colors.map(col => `<button data-c="${col}" style="background:${COLOR_HEX[col]}"></button>`).join('') + '</div>';
    area.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault();
      respond(b.dataset.c === c.color ? 'done' : 'fail');
    }));
  }
}

function render(prev) {
  const v = view;
  if (v.phase === 'lobby') { disarm(); only('pWait'); $('pMe').innerHTML = chip(v.me); return; }
  if (v.phase === 'intro') {
    only('pPlay'); $('pMe2').innerHTML = chip(v.me);
    $('ppSaid').textContent = ''; $('ppIcon').textContent = '👴🏻'; $('ppText').textContent = 'استعدوا!'; $('ppArea').innerHTML = '';
    showState('', '<div class="big">👂</div>شوف التلفزيون واسمع الشايب');
    return;
  }
  if (v.phase === 'command' || v.phase === 'judge') {
    only('pPlay');
    $('pMe2').innerHTML = chip(v.me);
    $('ppAlive').textContent = `باقي ${v.alive} · الجولة ${v.round}`;
    if (v.me && !v.me.alive && !(v.phase === 'judge' && v.result === 'out')) {
      disarm();
      if (v.me.late) showState('', '<div class="big">👋</div>دخلت والقيم شغّال<br><small style="font-size:22px;opacity:.85">بتلعب معهم في القيم الجاي — تابع التلفزيون</small>');
      else showState('bad', '<div class="big">😅</div>طلعت من اللعبة<br><small style="font-size:22px;opacity:.85">تابع الباقين على التلفزيون</small>');
      return;
    }
    if (v.phase === 'command' && v.cmd && v.cmd.seq !== curSeq) { setupCommand(v.cmd); sfx.gong(); buzz(30); }
    if (v.phase === 'judge') {
      disarm();
      if (v.result === 'pass') { showState('good', '<div class="big">✅</div>نجوت!'); if (prev && prev.phase !== 'judge') sfx.ding(); }
      else if (v.result === 'out') { showState('bad', '<div class="big">❌</div>طلعت!'); if (prev && prev.phase !== 'judge') { sfx.buzz(); buzz([200, 80, 200]); } }
      else if (v.result === 'saved') showState('', '<div class="big">😂</div>كلكم غلطتوا… سامحكم الشايب');
    }
    return;
  }
  if (v.phase === 'final') {
    disarm();
    only('pEnd');
    $('peBig').textContent = v.rank <= 3 ? MEDAL[v.rank - 1] : '👴🏻';
    $('peTitle').textContent = v.rank === 1 ? 'أنت شيخ المجلس! 🏆' : `ترتيبك: ${v.rank}`;
    $('peSub').textContent = `${v.me ? v.me.score : 0} نقطة`;
    $('btnNext').classList.remove('hidden');
  }
}
