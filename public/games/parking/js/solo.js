// «العب لحالي»: مراحل الحلبة الدوّارة على الجوال
import { makeLot, step, settle, send, hammer, trackCount, capOf, laneTops, solveFrom } from './loop.js?v=4';
import { LotView, fit, hit, loadArt } from './render.js?v=4';
import * as snd from './audio.js?v=4';
import { keepAwake } from '../../shared/keepawake.js';

const $ = id => document.getElementById(id);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
const BASE = new URL('../', import.meta.url).href;

let acc = 0, LV = null, st, lot, spec, lv, F, cv, cx, dpr = 1, ham = 0, plus = 0, hamMode = false, used = false, t0 = 0, done = false, music, last = 0, msgT = 0, hintCol = -1;

export async function startSolo() {
  keepAwake();
  loadArt(BASE);
  $('solo').classList.remove('hidden');
  st = store.get('park-loop', { level: 1, best: {} });
  cv = $('scv'); cx = cv.getContext('2d');
  cv.addEventListener('pointerdown', onTap);
  addEventListener('resize', () => { F = null; });
  $('sHammer').onclick = () => { if (!ham || done) return; hamMode = !hamMode; $('sHammer').classList.toggle('on', hamMode); msg(hamMode ? '🔨 اضغط عمود تطلع منه السيارة اللي تحت' : ''); };
  $('sPlus').onclick = () => { if (!plus || done) return; plus--; lot.extra++; used = true; snd.join(); msg('➕ صار بالحلبة مكان زيادة'); hud(); hideFail(); };
  $('sHint').onclick = hint;
  $('sReset').onclick = () => load(st.cur);
  $('sNext').onclick = () => { $('sWin').classList.add('hidden'); load(Math.min(LV.solo.length, st.cur + 1)); };
  $('sAgain').onclick = () => { $('sWin').classList.add('hidden'); load(st.cur); };
  $('sLevels').onclick = showLevels;
  $('sMapClose').onclick = () => $('sMap').classList.add('hidden');
  $('fRetry').onclick = () => { hideFail(); load(st.cur); };
  $('fHammer').onclick = () => { hideFail(); if (ham) { hamMode = true; $('sHammer').classList.add('on'); msg('🔨 اضغط عمود تطلع منه السيارة اللي تحت'); } };
  $('fPlus').onclick = () => $('sPlus').click();
  $('sMusic').onclick = () => { st.mute = !st.mute; store.set('park-loop', st); applyMusic(); };
  music = $('soloMusic');
  addEventListener('pointerdown', () => { snd.unlock(); applyMusic(); }, { once: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) snd.musicOff(music); else applyMusic(); });
  LV = await fetch(BASE + 'levels.json?v=4').then(r => r.json());
  window.__solo = { get lot() { return lot; }, get done() { return done; }, load, send: k => doSend(k), get level() { return st.cur; }, levels: LV };
  load(Math.min(st.level, LV.solo.length));
  requestAnimationFrame(frame);
}
function applyMusic() { $('sMusic').classList.toggle('off', !!st.mute); if (st.mute) snd.musicOff(music); else snd.musicOn(music, 0.22); }

const specOf = s => ({ lanes: s.l, feed: s.f, cap: s.cap });
function load(n) {
  st.cur = n; store.set('park-loop', st);
  spec = LV.solo[n - 1];
  lot = makeLot(specOf(spec));
  lv = new LotView(); F = null; done = false; used = false; hamMode = false; ham = 2; plus = 1; t0 = performance.now(); hintCol = -1;
  $('sHammer').classList.remove('on'); hideFail();
  $('sLvl').textContent = `المرحلة ${AR(n)}`;
  msg(n === 1 ? 'اضغط على الطابور تحت: السيارة تلف وتدخل العمود اللي فوقه نفس لونها' : n === 2 ? 'كل ٤ سيارات بنفس اللون في عمود تختفي!' : n === 3 ? 'لو امتلى العمود، السيارة اللي تحت تطلع وتلف بالحلبة' : '', n <= 3 ? 0 : 1500);
  hud();
}
function hud() {
  $('sHamN').textContent = AR(ham); $('sPlusN').textContent = AR(plus);
  $('sHammer').disabled = !ham || done; $('sPlus').disabled = !plus || done;
}
function msg(t, ms = 2200) { $('sMsg').textContent = t; clearTimeout(msgT); if (ms && t) msgT = setTimeout(() => { $('sMsg').textContent = ''; }, ms); }
function hideFail() { $('sFail').classList.add('hidden'); }

function doSend(k) {
  if (done) return;
  if (!lot.feed[k] || !lot.feed[k].length) { const other = lot.feed[1 - k] && lot.feed[1 - k].length; if (other) k = 1 - k; else { msg('ما فيه سيارات بالطابور'); snd.bad(); return; } }
  if (trackCount(lot) >= capOf(lot)) { msg('الحلبة مليانة! انتظر لين تدخل سيارة'); snd.bad(); buzz(60); return; }
  if (send(lot, k)) { snd.vroom(1); buzz(8); hintCol = -1; }
}
function onTap(e) {
  if (!F || done) return;
  snd.unlock();
  const r = cv.getBoundingClientRect();
  const h = hit(F, e.clientX - r.left, e.clientY - r.top);
  if (!h) return;
  if (hamMode && h.lane !== undefined) {
    if (hammer(lot, h.lane)) { ham--; used = true; hamMode = false; $('sHammer').classList.remove('on'); snd.attack('cone'); buzz([30, 30, 60]); hud(); msg(''); hideFail(); }
    else { snd.bad(); lv.bad(h.lane, performance.now()); }
    return;
  }
  if (h.feed !== undefined) doSend(h.feed);
  else if (h.lane !== undefined) msg('اضغط على الطابور تحت عشان ترسل سيارة');
}
function hint() {
  if (done) return;
  const tops = laneTops(lot);
  // نفكر خطوات لقدّام: أي طابور يوصلنا للفوز؟
  let sol = null; try { sol = solveFrom(JSON.parse(JSON.stringify(lot)), 2500); } catch (e) { sol = null; }
  const good = [0, 1].filter(k => lot.feed[k].length && (tops.includes(lot.cars[lot.feed[k][0]].c) || tops.includes(-1)));
  const any = [0, 1].filter(k => lot.feed[k].length);
  hintCol = sol && sol.length ? sol[0] : good.length ? good[0] : any.length ? any[0] : -1;
  msg(hintCol < 0 ? 'استنى السيارات اللي بالحلبة تلقى مكانها' : trackCount(lot) >= capOf(lot) ? 'الحلبة مليانة… استنى شوي' : 'جرّب السيارة اللي تنبض');
}
function win() {
  done = true; hud();
  const secs = Math.round((performance.now() - t0) / 1000);
  const feedN = spec.f[0].length + spec.f[1].length;
  const par = Math.round(12 + feedN * 3.2 + spec.l.length * 4);
  const stars = !used && secs <= par ? 3 : !used || secs <= par ? 2 : 1;
  st.best[st.cur] = Math.max(st.best[st.cur] || 0, stars);
  st.level = Math.max(st.level, st.cur + 1); store.set('park-loop', st);
  setTimeout(() => {
    snd.finish(); buzz([40, 60, 40, 60, 120]);
    $('sStars').innerHTML = [1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}" style="animation-delay:${i * 0.18}s">★</span>`).join('');
    $('sWinT').textContent = stars === 3 ? 'خرافي! 🏆' : stars === 2 ? 'ممتاز!' : 'خلّصتها!';
    $('sWinInfo').innerHTML = `${AR(secs)} ثانية${used ? ' · استخدمت مساعدة' : ''}<br><small>للثلاث نجوم: بدون مساعدات وبأقل من ${AR(par)} ثانية</small>`;
    $('sWin').classList.remove('hidden');
  }, 700);
}
function stuck() {
  snd.bad(); buzz([100, 60, 100]);
  $('fHammer').classList.toggle('hidden', !ham);
  $('fPlus').classList.toggle('hidden', !plus);
  $('sFail').classList.remove('hidden');
}
function showLevels() {
  const max = st.level; let h = '';
  for (let i = 1; i <= LV.solo.length; i++) {
    const b = st.best[i] || 0, open = i <= max;
    h += `<button class="lv${open ? '' : ' lock'}${i === st.cur ? ' cur' : ''}" data-n="${i}" ${open ? '' : 'disabled'}><b>${open ? AR(i) : '🔒'}</b><i>${open ? '★'.repeat(b) + '☆'.repeat(3 - b) : ''}</i></button>`;
  }
  $('sMapGrid').innerHTML = h;
  $('sMapGrid').querySelectorAll('.lv:not(.lock)').forEach(b => b.onclick = () => { $('sMap').classList.add('hidden'); load(+b.dataset.n); });
  $('sMap').classList.remove('hidden');
}

function size() {
  dpr = Math.min(2.5, devicePixelRatio || 1);
  const r = cv.getBoundingClientRect();
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  F = fit(lot.n, 6, 4, r.width - 12, r.height - 8);
  window.__soloF = F;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!lot) return;
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  const r = cv.getBoundingClientRect();
  if (!F || Math.round(r.width * dpr) !== cv.width || Math.round(r.height * dpr) !== cv.height) size();
  if (!done) {
    const wasStuck = lot.stuck;
    acc += dt; while (acc >= 1 / 60) { acc -= 1 / 60; step(lot, 1 / 60); settle(lot); if (lot.won) break; }
    for (const e of lot.events.splice(0)) {
      lv.event(e, F, now);
      if (e.k === 'enter') snd.park();
      else if (e.k === 'push') snd.pick();
      else if (e.k === 'match') { snd.laneDone(); buzz([20, 40, 20]); }
      else if (e.k === 'win') win();
    }
    if (lot.stuck && !wasStuck) stuck();
    if (!lot.stuck && wasStuck) hideFail();
  }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, r.width, r.height);
  lv.draw(cx, F, lot, { now, hammer: hamMode, feedHint: hintCol });
}
