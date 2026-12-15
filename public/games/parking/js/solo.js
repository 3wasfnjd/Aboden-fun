// «زحمة الألعاب» — لعبة جوال: عوالم، مراحل، نجوم، عملات، متجر مساعدات
import { makeLot, step, settle, send, hammer, trackCount, capOf, laneTops, solveFrom, isFrozen } from './loop.js?v=5';
import { LotView, fit, hit, loadArt } from './render.js?v=5';
import { WORLDS, PER_WORLD, worldOf } from './worlds.js?v=5';
import * as snd from './audio.js?v=5';
import { keepAwake } from '../../shared/keepawake.js';

const $ = id => document.getElementById(id);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
const BASE = new URL('../', import.meta.url).href;
const PRICE = { ham: 40, plus: 60 };
const TOTAL = WORLDS.length * PER_WORLD;

let LV, P, lot, spec, lv, F, cv, cx, dpr = 1, hamMode = false, used = false, t0 = 0, done = false, paused = true, music, last = 0, acc = 0, msgT = 0, hintCol = -1, cur = 1, tLeft = 0, lastTick = -1;

const save = () => store.set('park-w', P);
const worldIdx = L => Math.floor((L - 1) / PER_WORLD);
const lvlLabel = L => `${AR(worldIdx(L) + 1)}-${AR(((L - 1) % PER_WORLD) + 1)}`;

export async function startSolo() {
  keepAwake();
  loadArt(BASE);
  P = store.get('park-w', null) || { level: 1, best: {}, coins: 60, ham: 3, plus: 2, seen: {}, mute: false };
  $('solo').classList.remove('hidden');
  cv = $('scv'); cx = cv.getContext('2d');
  cv.addEventListener('pointerdown', onTap);
  addEventListener('resize', () => { F = null; });
  // أزرار اللعب
  $('sHammer').onclick = () => { if (done) return; if (!P.ham) return openShop(); hamMode = !hamMode; $('sHammer').classList.toggle('on', hamMode); msg(hamMode ? '🔨 اضغط عمود تطلع منه السيارة اللي تحت' : ''); };
  $('sPlus').onclick = () => usePlus();
  $('sHint').onclick = hint;
  $('sReset').onclick = () => load(cur);
  $('sBack').onclick = () => showMap();
  $('sNext').onclick = () => { $('sWin').classList.add('hidden'); if (cur >= TOTAL) showMap(); else go(cur + 1); };
  $('sAgain').onclick = () => { $('sWin').classList.add('hidden'); load(cur); };
  $('sWinMap').onclick = () => { $('sWin').classList.add('hidden'); showMap(); };
  $('fRetry').onclick = () => { hideFail(); load(cur); };
  $('fHammer').onclick = () => { hideFail(); paused = false; if (P.ham) { hamMode = true; $('sHammer').classList.add('on'); msg('🔨 اضغط عمود تطلع منه السيارة اللي تحت'); } };
  $('fPlus').onclick = () => { hideFail(); usePlus(); };
  $('fTime').onclick = () => { if (P.coins < 30) return; P.coins -= 30; save(); tLeft += 20; hideFail(); paused = false; snd.join(); hud(); };
  $('fMap').onclick = () => { hideFail(); showMap(); };
  $('wGo').onclick = () => { $('wIntro').classList.add('hidden'); P.seen[worldIdx(cur)] = 1; save(); paused = false; t0 = performance.now(); };
  // الخريطة والمتجر
  $('mShop').onclick = openShop; $('sShopBtn').onclick = openShop;
  $('shopClose').onclick = () => { $('sShop').classList.add('hidden'); if (!$('play').classList.contains('hidden') && !done) paused = false; };
  $('buyHam').onclick = () => buy('ham'); $('buyPlus').onclick = () => buy('plus');
  $('mPlay').onclick = () => go(Math.min(P.level, TOTAL));
  $('sMusic').onclick = $('mMusic').onclick = () => { P.mute = !P.mute; save(); applyMusic(); };
  music = $('soloMusic');
  addEventListener('pointerdown', () => { snd.unlock(); applyMusic(); }, { once: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) snd.musicOff(music); else applyMusic(); });
  LV = await fetch(BASE + 'levels.json?v=6').then(r => r.json());
  window.__solo = { get lot() { return lot; }, get done() { return done; }, load: n => go(n), send: k => doSend(k), get level() { return cur; }, levels: LV, get P() { return P; } };
  // البوستر بعد الشعار
  const stars = Object.values(P.best).reduce((a, b) => a + b, 0);
  $('pInfo').textContent = P.level > 1 ? `وصلت ${worldOf(Math.min(P.level, TOTAL)).icon} ${worldOf(Math.min(P.level, TOTAL)).name} · ⭐ ${AR(stars)}` : '١٠٠ مرحلة في ١٠ عوالم';
  $('pStart').onclick = () => { snd.unlock(); applyMusic(); snd.honk(); buzz(20); $('poster').classList.add('hidden'); showMap(); };
  requestAnimationFrame(frame);
}
function applyMusic() { $('sMusic').classList.toggle('off', !!P.mute); $('mMusic').classList.toggle('off', !!P.mute); if (P.mute) snd.musicOff(music); else snd.musicOn(music, 0.22); }

// ---------- الخريطة ----------
function showMap() {
  paused = true; lot = null;
  $('play').classList.add('hidden'); $('poster').classList.add('hidden'); $('map').classList.remove('hidden');
  $('mCoins').textContent = AR(P.coins);
  $('mStars').textContent = AR(Object.values(P.best).reduce((a, b) => a + b, 0));
  $('mPlay').innerHTML = P.level > TOTAL ? '🏆 خلّصت كل العوالم!' : `▶ العب ${worldOf(P.level).icon} مرحلة ${AR(((P.level - 1) % PER_WORLD) + 1)}`;
  let h = '';
  WORLDS.forEach((W, w) => {
    const first = w * PER_WORLD + 1, open = P.level >= first;
    const stars = Array.from({ length: PER_WORLD }, (_, i) => P.best[first + i] || 0).reduce((a, b) => a + b, 0);
    h += `<div class="wcard${open ? '' : ' lock'}" style="--ui:${W.theme.ui}"><div class="wbg" style="background-image:url(art/worlds/w${w + 1}.webp)"></div>
      <div class="whead"><span class="wico">${W.icon}</span><div><b>${AR(w + 1)}. ${W.name}</b><small>${open ? '⭐ ' + AR(stars) + '/' + AR(PER_WORLD * 3) + ' · ' : ''}التحدي: ${W.challenge}</small></div></div>
      <div class="wlevels">`;
    for (let i = 0; i < PER_WORLD; i++) {
      const L = first + i, b = P.best[L] || 0, op = L <= P.level;
      h += `<button class="lv${op ? '' : ' lock'}${L === P.level ? ' cur' : ''}" data-n="${L}" ${op ? '' : 'disabled'}><b>${op ? AR(i + 1) : '🔒'}</b><i>${op ? '★'.repeat(b) + '☆'.repeat(3 - b) : ''}</i></button>`;
    }
    h += `</div>${open ? '' : `<div class="wlock">🔒 خلّص «${WORLDS[w - 1].name}» يفتح</div>`}</div>`;
  });
  $('mWorlds').innerHTML = h;
  $('mWorlds').querySelectorAll('.lv:not(.lock)').forEach(b => b.onclick = () => go(+b.dataset.n));
  const curCard = $('mWorlds').children[Math.min(WORLDS.length - 1, worldIdx(Math.min(P.level, TOTAL)))];
  if (curCard) setTimeout(() => curCard.scrollIntoView({ block: 'center' }), 50);
}

// ---------- المتجر ----------
function openShop() {
  paused = true;
  $('shopCoins').textContent = AR(P.coins);
  $('buyHam').disabled = P.coins < PRICE.ham; $('buyPlus').disabled = P.coins < PRICE.plus;
  $('shopHam').textContent = AR(P.ham); $('shopPlus').textContent = AR(P.plus);
  $('sShop').classList.remove('hidden');
}
function buy(k) {
  if (P.coins < PRICE[k]) return;
  P.coins -= PRICE[k]; P[k]++; save(); snd.join(); buzz(20);
  openShop(); hud(); $('mCoins').textContent = AR(P.coins);
}

// ---------- المرحلة ----------
function go(n) {
  cur = n;
  $('map').classList.add('hidden'); $('play').classList.remove('hidden');
  load(n);
  const w = worldIdx(n);
  if (!P.seen[w]) {
    const W = WORLDS[w];
    paused = true;
    $('wArt').style.backgroundImage = `url(art/worlds/w${w + 1}.webp)`;
    $('wIco').textContent = W.icon; $('wNum').textContent = `العالم ${AR(w + 1)}`; $('wName').textContent = W.name;
    $('wCh').textContent = 'التحدي الجديد: ' + W.challenge; $('wTxt').textContent = W.intro;
    $('wIntro').classList.remove('hidden');
  }
}
const specOf = s => ({ lanes: s.l, feed: s.f, cap: s.cap, frz: s.frz, hid: s.hid, hs: s.hs });
function load(n) {
  cur = n;
  spec = LV[n];
  lot = makeLot(specOf(spec));
  const W = worldOf(n);
  document.documentElement.style.setProperty('--ui', W.theme.ui);
  $('playBg').src = `art/worlds/w${worldIdx(n) + 1}.webp`;
  lv = new LotView(); F = null; done = false; used = false; hamMode = false; hintCol = -1; acc = 0;
  tLeft = spec.time || 0; lastTick = -1;
  paused = !!$('wIntro') && !$('wIntro').classList.contains('hidden');
  t0 = performance.now();
  $('sHammer').classList.remove('on'); hideFail();
  $('sLvl').textContent = `${W.icon} ${AR(((n - 1) % PER_WORLD) + 1)}/${AR(PER_WORLD)}`;
  $('sTimer').classList.toggle('hidden', !spec.time);
  const tips = { 1: 'اضغط على الطابور تحت: السيارة تلف وتدخل العمود اللي فوقه نفس لونها', 2: 'كل ٤ سيارات بنفس اللون في عمود تختفي!', 3: 'لو امتلى العمود، السيارة اللي تحت تطلع وتلف بالحلبة' };
  msg(tips[n] || '', tips[n] ? 0 : 1);
  hud();
}
function hud() {
  $('sHamN').textContent = P.ham ? AR(P.ham) : '+'; $('sPlusN').textContent = P.plus ? AR(P.plus) : '+';
  $('sHammer').classList.toggle('buy', !P.ham); $('sPlus').classList.toggle('buy', !P.plus);
  $('sHammer').disabled = $('sPlus').disabled = done;
  $('sCoins').textContent = AR(P.coins);
  if (spec && spec.time) { const s = Math.max(0, Math.ceil(tLeft)); $('sTimer').textContent = `⏱ ${AR(Math.floor(s / 60))}:${AR(String(s % 60).padStart(2, '0'))}`; $('sTimer').classList.toggle('low', s <= 10); }
}
function msg(t, ms = 2400) { $('sMsg').textContent = t; clearTimeout(msgT); if (ms && t) msgT = setTimeout(() => { $('sMsg').textContent = ''; }, ms); }
function hideFail() { $('sFail').classList.add('hidden'); }
function usePlus() {
  if (done || !lot) return;
  if (!P.plus) return openShop();
  P.plus--; save(); lot.extra++; lot.stuck = false; used = true; snd.join(); msg('➕ صار بالحلبة مكان زيادة'); hud(); paused = false;
}

function doSend(k) {
  if (done || paused || !lot) return;
  if (!lot.feed[k] || !lot.feed[k].length) { const o = lot.feed.findIndex(f => f.length); if (o >= 0) k = o; else { msg('ما فيه سيارات بالطابور'); snd.bad(); return; } }
  if (trackCount(lot) >= capOf(lot)) { msg('الحلبة مليانة! انتظر لين تدخل سيارة'); snd.bad(); buzz(60); return; }
  if (send(lot, k)) { snd.vroom(1); buzz(8); hintCol = -1; }
}
function onTap(e) {
  if (!F || done || paused) return;
  snd.unlock();
  const r = cv.getBoundingClientRect();
  const h = hit(F, e.clientX - r.left, e.clientY - r.top);
  if (!h) return;
  if (hamMode && h.lane !== undefined) {
    if (isFrozen(lot, h.lane)) { snd.bad(); lv.bad(h.lane, performance.now()); msg('🧊 العمود مجمّد… المطرقة ما تكسره'); return; }
    if (hammer(lot, h.lane)) { P.ham--; save(); used = true; hamMode = false; $('sHammer').classList.remove('on'); snd.attack('cone'); buzz([30, 30, 60]); hud(); msg(''); }
    else { snd.bad(); lv.bad(h.lane, performance.now()); }
    return;
  }
  if (h.feed !== undefined) doSend(h.feed);
  else if (h.lane !== undefined) msg('اضغط على الطابور تحت عشان ترسل سيارة');
}
function hint() {
  if (done || !lot) return;
  let sol = null; try { sol = solveFrom(JSON.parse(JSON.stringify(lot)), 2500); } catch (e) { sol = null; }
  const tops = laneTops(lot);
  const ks = lot.feed.map((_, k) => k).filter(k => lot.feed[k].length);
  const good = ks.filter(k => tops.includes(lot.cars[lot.feed[k][0]].c) || tops.includes(-1));
  hintCol = sol && sol.length ? sol[0] : good.length ? good[0] : ks.length ? ks[0] : -1;
  msg(hintCol < 0 ? 'استنى السيارات اللي بالحلبة تلقى مكانها' : trackCount(lot) >= capOf(lot) ? 'الحلبة مليانة… استنى شوي' : 'جرّب السيارة اللي تنبض');
}
function win() {
  done = true; hud();
  const secs = Math.round((performance.now() - t0) / 1000);
  let stars;
  if (spec.time) { const f = tLeft / spec.time; stars = f >= 0.45 ? 3 : f >= 0.2 ? 2 : 1; }
  else { const feedN = spec.f.flat().length; const par = Math.round(12 + feedN * 3.2 + spec.l.length * 4); stars = secs <= par ? 3 : secs <= par * 1.6 ? 2 : 1; }
  if (used) stars = Math.min(stars, 2);
  const first = !P.best[cur];
  const gain = first ? 10 + stars * 5 : Math.max(0, stars - (P.best[cur] || 0)) * 5;
  P.best[cur] = Math.max(P.best[cur] || 0, stars);
  P.level = Math.max(P.level, cur + 1); P.coins += gain; save();
  const newWorld = cur % PER_WORLD === 0 && cur < TOTAL;
  setTimeout(() => {
    snd.finish(); buzz([40, 60, 40, 60, 120]);
    $('sStars').innerHTML = [1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}" style="animation-delay:${i * 0.18}s">★</span>`).join('');
    $('sWinT').textContent = cur === TOTAL ? 'ملك الزحمة! 👑' : stars === 3 ? 'خرافي! 🏆' : stars === 2 ? 'ممتاز!' : 'خلّصتها!';
    $('sWinInfo').innerHTML = `${gain ? `<span class="coin-gain">+${AR(gain)} 🪙</span><br>` : ''}${spec.time ? `باقي ${AR(Math.ceil(tLeft))} ثانية` : `${AR(secs)} ثانية`}${used ? ' · استخدمت مساعدة' : ''}`;
    $('sNext').textContent = cur >= TOTAL ? 'الخريطة 🗺️' : newWorld ? `العالم الجديد: ${WORLDS[worldIdx(cur + 1)].icon} ${WORLDS[worldIdx(cur + 1)].name} ▶` : 'المرحلة الجاية ▶';
    $('sWin').classList.remove('hidden');
  }, 700);
}
function fail(why) {
  paused = true; snd.bad(); buzz([100, 60, 100]);
  $('fTitle').textContent = why === 'time' ? 'خلص الوقت! ⏱' : 'علقت الزحمة! 🚦';
  $('fTxt').textContent = why === 'time' ? 'ما لحقت تفضّي الموقف' : 'ولا سيارة تقدر تدخل، والحلبة ما تقدر تاخذ أكثر';
  $('fHammer').classList.toggle('hidden', why === 'time' || !P.ham);
  $('fPlus').classList.toggle('hidden', why === 'time' || !P.plus);
  $('fTime').classList.toggle('hidden', why !== 'time');
  $('fTime').disabled = P.coins < 30;
  $('sFail').classList.remove('hidden');
}

function size() {
  dpr = Math.min(2.5, devicePixelRatio || 1);
  const r = cv.getBoundingClientRect();
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  F = fit(lot, 6, 4, r.width - 12, r.height - 8);
  window.__soloF = F;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  if (!lot || $('play').classList.contains('hidden')) return;
  const r = cv.getBoundingClientRect();
  if (!F || Math.round(r.width * dpr) !== cv.width || Math.round(r.height * dpr) !== cv.height) size();
  if (!done && !paused) {
    const wasStuck = lot.stuck;
    acc += dt; while (acc >= 1 / 60) { acc -= 1 / 60; step(lot, 1 / 60); settle(lot); if (lot.won) break; }
    for (const e of lot.events.splice(0)) {
      lv.event(e, F, now);
      if (e.k === 'enter') snd.park();
      else if (e.k === 'push') snd.pick();
      else if (e.k === 'match') { snd.laneDone(); buzz([20, 40, 20]); }
      else if (e.k === 'thaw') { snd.attack('fog'); msg('🧊 ذاب الثلج! العمود صار يشتغل'); }
      else if (e.k === 'win') win();
    }
    if (spec.time && !done) {
      tLeft -= dt;
      const s = Math.ceil(tLeft);
      if (s !== lastTick) { lastTick = s; hud(); if (s <= 10 && s > 0) snd.tickTock(s); }
      if (tLeft <= 0) { tLeft = 0; hud(); fail('time'); }
    }
    if (lot.stuck && !wasStuck && !done) fail('stuck');
  }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, r.width, r.height);
  lv.draw(cx, F, lot, { now, hammer: hamMode, feedHint: hintCol, theme: worldOf(cur).theme });
}
