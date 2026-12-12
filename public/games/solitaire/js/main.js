import { Klondike, rankVal } from './engine.js?v=1';
import { cardEl, suitSvg } from './cards.js?v=1';
import * as snd from './audio.js?v=1';
import { keepAwake } from '../../shared/keepawake.js';

const $ = id => document.getElementById(id);
const board = $('board');
const store = { get(k, d) { try { const v = localStorage.getItem('sol-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('sol-' + k, JSON.stringify(v)); } catch (e) { /* */ } } };
const AR = n => String(n);

let g, els = new Map(), L = {}, startT = 0, elapsed = 0, timerOn = false, won = false, autoRunning = false;
const settings = Object.assign({ draw: 1, deal: 'solv', sound: 'on' }, store.get('settings', {}));
const stats = Object.assign({ played: 0, won: 0, bestTime: 0, bestScore: 0, streak: 0, bestStreak: 0 }, store.get('stats', {}));

// ---------- توزيعة قابلة للحل: نجرب بالمساعد الآلي ----------
function solvable(seed, drawN) {
  const k = new Klondike(seed, drawN);
  let steps = 0, stuck = 0;
  while (!k.won() && steps++ < 2500) {
    if (k.canAutoComplete()) return true;
    const h = k.hint();
    if (!h) return false;
    if (h.draw) { k.draw(); if (++stuck > 3 * (k.stock.length + k.waste.length + 3)) return false; continue; }
    if (!k.move(h.from, h.to)) return false;
    stuck = 0;
  }
  return k.won();
}
function pickSeed() {
  let seed = Math.floor(Math.random() * 1e6);
  if (settings.deal !== 'solv') return seed;
  for (let i = 0; i < 80; i++) { if (solvable(seed, settings.draw)) return seed; seed = Math.floor(Math.random() * 1e6); }
  return seed;
}

// ---------- القياسات ----------
function measure() {
  const W = innerWidth, H = innerHeight;
  const headH = document.querySelector('.top').offsetHeight;
  const toolH = document.querySelector('.tools').offsetHeight;
  const gap = Math.max(5, Math.min(14, W * 0.014));
  let cw = Math.min((W - gap * 8) / 7, 118);
  // في الشاشات العريضة القصيرة نحد بالارتفاع
  const avail = H - headH - toolH;
  cw = Math.min(cw, (avail - gap * 3) / (1.4 * 2 + 0.28 * 6));
  cw = Math.max(36, Math.floor(cw));
  const ch = Math.round(cw * 1.4);
  const total = cw * 7 + gap * 6;
  const x0 = Math.round((W - total) / 2);
  L = { cw, ch, gap, x0, y0: headH + gap * 0.6, colTop: headH + gap * 0.6 + ch + gap * 1.4, bottom: H - toolH - 6 };
  document.documentElement.style.setProperty('--cw', cw + 'px');
  document.documentElement.style.setProperty('--ch', ch + 'px');
  board.style.top = '0px'; board.style.height = H + 'px';
}
const colX = i => L.x0 + i * (L.cw + L.gap);
const stockPos = () => [colX(0), L.y0];
const wastePos = () => [colX(1), L.y0];
const foundPos = i => [colX(3 + i), L.y0];

// ---------- الأماكن الفاضية ----------
function slots() {
  board.querySelectorAll('.slot').forEach(s => s.remove());
  const mk = (x, y, cls, html = '') => { const d = document.createElement('div'); d.className = 'slot ' + cls; d.style.transform = `translate(${x}px,${y}px)`; d.innerHTML = html; board.appendChild(d); return d; };
  const st = mk(...stockPos(), 'stock-slot'); st.onclick = () => doDraw();
  mk(...wastePos(), 'waste-slot');
  ['S', 'H', 'D', 'C'].forEach((s, i) => { const d = mk(...foundPos(i), 'found-slot', suitSvg(s)); d.dataset.f = i; });
  for (let i = 0; i < 7; i++) { const d = mk(colX(i), L.colTop, 'tab-slot'); d.dataset.t = i; }
}

// ---------- مواقع الأوراق ----------
function colOffsets(col) {
  const n = col.length;
  let down = L.cw * 0.14, up = L.cw * 0.3;
  const space = L.bottom - L.colTop - L.ch;
  const need = col.slice(0, -1).reduce((a, x) => a + (x.up ? up : down), 0);
  if (n > 1 && need > space) { const k = space / need; down *= k; up *= k; }
  return { down, up };
}

function layout(skipAnim) {
  const pos = new Map();
  g.stock.forEach((x, i) => pos.set(x.c, { x: stockPos()[0], y: stockPos()[1] - Math.min(i, 6) * 0.4, z: 10 + i, up: false, flat: i < g.stock.length - 2 }));
  const w = g.waste, fan = g.drawN === 3 ? 3 : 1;
  w.forEach((x, i) => {
    const fromEnd = w.length - 1 - i;
    const off = fromEnd < fan ? (fan - 1 - fromEnd) * L.cw * 0.26 : 0;
    pos.set(x.c, { x: wastePos()[0] + (g.drawN === 3 ? Math.min(off, L.cw * 0.52) : 0), y: wastePos()[1], z: 100 + i, up: true, flat: fromEnd > 3 });
  });
  g.found.forEach((f, fi) => f.forEach((x, i) => pos.set(x.c, { x: foundPos(fi)[0], y: foundPos(fi)[1], z: 200 + i, up: true, flat: i < f.length - 2 })));
  g.tab.forEach((col, ci) => {
    const o = colOffsets(col);
    let y = L.colTop;
    col.forEach((x, i) => { pos.set(x.c, { x: colX(ci), y, z: 300 + i, up: x.up }); y += x.up ? o.up : o.down; });
  });
  for (const [c, p] of pos) {
    let el = els.get(c);
    if (!el) { el = cardEl(c); el.classList.add('nomove', 'down'); board.appendChild(el); els.set(c, el); bindCard(el); }
    if (skipAnim) el.classList.add('nomove');
    el.style.transform = `translate(${p.x}px,${p.y}px)`;
    el.style.zIndex = p.z;
    el.classList.toggle('down', !p.up);
    el.classList.toggle('flat', !!p.flat);
    el._pos = p;
    if (skipAnim) requestAnimationFrame(() => el.classList.remove('nomove'));
  }
  updateHud();
}

// ---------- مكان الورقة في اللعبة ----------
function locate(c) {
  for (let i = 0; i < 7; i++) { const k = g.tab[i].findIndex(x => x.c === c); if (k >= 0) return { t: 'tab', i, k, up: g.tab[i][k].up }; }
  if (g.waste.length && g.waste[g.waste.length - 1].c === c) return { t: 'waste' };
  if (g.waste.some(x => x.c === c)) return { t: 'wasteUnder' };
  for (let i = 0; i < 4; i++) { const f = g.found[i]; if (f.length && f[f.length - 1].c === c) return { t: 'found', i }; }
  if (g.stock.some(x => x.c === c)) return { t: 'stock' };
  return null;
}

// ---------- اللمس والسحب ----------
let drag = null;
function bindCard(el) {
  el.addEventListener('pointerdown', e => {
    if (won || autoRunning) return;
    snd.unlock();
    const c = el.dataset.c, loc = locate(c);
    if (!loc) return;
    if (loc.t === 'stock') { e.preventDefault(); doDraw(); return; }
    if (loc.t === 'wasteUnder' || (loc.t === 'tab' && !loc.up)) return;
    const from = loc.t === 'tab' ? { t: 'tab', i: loc.i, k: loc.k } : loc;
    const cards = g.cardsAt(from);
    if (!cards.length) { shake(el); return; }
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const group = cards.map(x => els.get(x.c));
    drag = { from, group, sx: e.clientX, sy: e.clientY, moved: false, el, base: group.map(gl => ({ x: gl._pos.x, y: gl._pos.y, z: gl._pos.z })) };
  });
  el.addEventListener('pointermove', e => {
    if (!drag || drag.el !== el) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    if (!drag.moved) { drag.moved = true; drag.group.forEach((gl, i) => { gl.classList.add('drag'); gl.style.zIndex = 2000 + i; }); }
    drag.group.forEach((gl, i) => { const b = drag.base[i]; gl.style.transform = `translate(${b.x + dx}px,${b.y + dy}px) scale(1.04)`; });
    hot(dropTarget(drag, dx, dy));
  });
  const end = e => {
    if (!drag || drag.el !== el) return;
    const d = drag; drag = null; hot(null);
    d.group.forEach(gl => gl.classList.remove('drag'));
    if (!d.moved) { tap(d.from, el); return; }
    const to = dropTarget(d, e.clientX - d.sx, e.clientY - d.sy);
    if (to && doMove(d.from, to)) return;
    layout();
    snd.flick();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

function dropTarget(d, dx, dy) {
  const b = d.base[0];
  const cx = b.x + dx + L.cw / 2, cy = b.y + dy + L.ch / 2;
  let best = null, bd = 1e9;
  const consider = (to, x, y) => {
    const dist = Math.hypot(cx - (x + L.cw / 2), cy - (y + L.ch / 2));
    if (dist < L.cw * 1.25 && dist < bd && g.canDrop(g.cardsAt(d.from), to)) { bd = dist; best = to; }
  };
  for (let i = 0; i < 4; i++) consider({ t: 'found', i }, ...foundPos(i));
  for (let i = 0; i < 7; i++) {
    const col = g.tab[i];
    const last = col.length ? els.get(col[col.length - 1].c)._pos : { x: colX(i), y: L.colTop };
    consider({ t: 'tab', i }, last.x, last.y);
  }
  return best;
}
function hot(to) {
  board.querySelectorAll('.slot.hot').forEach(s => s.classList.remove('hot'));
  if (!to) return;
  const s = to.t === 'found' ? board.querySelector(`.found-slot[data-f="${to.i}"]`) : board.querySelector(`.tab-slot[data-t="${to.i}"]`);
  if (s) s.classList.add('hot');
}

function tap(from, el) {
  const to = g.bestTarget(from);
  if (to && doMove(from, to)) return;
  shake(el);
}
function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); snd.tick(); }

// ---------- الحركات ----------
function startClock() { if (!timerOn) { timerOn = true; startT = performance.now() - elapsed * 1000; } }
function doDraw() {
  if (won || autoRunning) return;
  if (!g.draw()) return;
  startClock();
  const ev = g.events.splice(0);
  ev.forEach(e => { if (e.type === 'recycle') snd.shuffle(); else snd.flick(); });
  layout(); save();
}
function doMove(from, to) {
  if (!g.move(from, to)) return false;
  startClock();
  const ev = g.events.splice(0);
  layout(); save();
  for (const e of ev) {
    if (e.type === 'move') { e.to.t === 'found' ? snd.chime(1 + g.found[e.to.i].length * 0.04) : snd.card(); if (e.flipped) setTimeout(() => snd.flick(), 120); }
    if (e.type === 'win') onWin();
  }
  checkAuto();
  return true;
}
function checkAuto() { $('bAuto').classList.toggle('hidden', !g.canAutoComplete()); }

async function autoComplete() {
  if (autoRunning || !g.canAutoComplete()) return;
  autoRunning = true; $('bAuto').classList.add('hidden');
  while (!g.won()) {
    if (!g.autoStep()) break;
    const ev = g.events.splice(0);
    layout(); snd.chime(1.2);
    if (ev.some(e => e.type === 'win')) { autoRunning = false; save(); onWin(); return; }
    await new Promise(r => setTimeout(r, 85));
  }
  autoRunning = false; save();
}

function undo() {
  if (won || autoRunning) return;
  if (g.undo()) { g.events.length = 0; layout(); snd.flick(); save(); checkAuto(); }
}

function hint() {
  if (won || autoRunning) return;
  const h = g.hint();
  if (!h) { toast('ما فيه حركات… جرّب «جديدة»'); return; }
  if (h.draw) { const top = g.stock.length ? els.get(g.stock[g.stock.length - 1].c) : null; if (top) glow([top]); else toast('اضغط مكان الكومة عشان ترجّع الورق'); return; }
  const cards = g.cardsAt(h.from).map(x => els.get(x.c));
  glow(cards);
  const dest = g.pile(h.to);
  if (dest.length) glow([els.get(dest[dest.length - 1].c)]);
}
function glow(list) { list.forEach(el => { el.classList.remove('hint'); void el.offsetWidth; el.classList.add('hint'); }); }

let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hidden'), 1800); }

// ---------- الحالة والحفظ ----------
function fmt(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function updateHud() {
  $('sScore').textContent = AR(g.score);
  $('sMoves').textContent = AR(g.moves);
}
setInterval(() => { if (timerOn && !won) { elapsed = (performance.now() - startT) / 1000; $('sTime').textContent = fmt(elapsed); } }, 500);
document.addEventListener('visibilitychange', () => { if (document.hidden && timerOn) { elapsed = (performance.now() - startT) / 1000; timerOn = false; save(); } });

function save() { store.set('game', { g: g.toJSON(), elapsed, won }); }

function newGame(confirmIfPlaying = true) {
  if (confirmIfPlaying && g && g.moves > 0 && !won && !confirm('تبدأ لعبة جديدة؟ اللعبة الحالية بتنحسب خسارة.')) return;
  if (g && g.moves > 0 && !won) { stats.played++; stats.streak = 0; store.set('stats', stats); }
  won = false; elapsed = 0; timerOn = false; $('sTime').textContent = '0:00';
  stopFx();
  g = new Klondike(pickSeed(), settings.draw);
  // كل الأوراق تبدأ في الكومة ثم تتوزع
  els.forEach(el => el.remove()); els.clear();
  const real = { tab: g.tab, waste: g.waste, found: g.found, stock: g.stock };
  const all = [...g.tab.flat(), ...g.stock];
  g.tab = [[], [], [], [], [], [], []]; g.stock = all.map(x => ({ c: x.c, up: false }));
  layout(true);
  Object.assign(g, real);
  snd.shuffle();
  setTimeout(() => { layout(); snd.deal(10); }, 60);
  checkAuto(); save();
}

function onWin() {
  won = true; timerOn = false;
  elapsed = (performance.now() - startT) / 1000;
  const bonus = elapsed > 30 ? Math.round(700000 / elapsed) : 0;
  g.score += bonus;
  stats.played++; stats.won++; stats.streak++; stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
  const newBestTime = !stats.bestTime || elapsed < stats.bestTime, newBestScore = g.score > stats.bestScore;
  if (newBestTime) stats.bestTime = elapsed;
  if (newBestScore) stats.bestScore = g.score;
  store.set('stats', stats); save(); updateHud();
  snd.fanfare(true);
  cascade();
  setTimeout(() => {
    $('winStats').innerHTML = `<div><span>الوقت</span><b>${fmt(elapsed)}</b>${newBestTime ? '<div class="best">أفضل وقت!</div>' : ''}</div>
      <div><span>النقاط</span><b>${g.score}</b>${newBestScore ? '<div class="best">أعلى نقاط!</div>' : ''}</div>
      <div><span>الحركات</span><b>${g.moves}</b></div><div><span>الفوز المتتالي</span><b>${stats.streak}</b></div>`;
    $('win').classList.remove('hidden');
  }, 4200);
}

// ---------- احتفال الفوز: الأوراق تنط بأثر ذهبي ----------
let fxRaf = 0;
function stopFx() { cancelAnimationFrame(fxRaf); const c = $('fx'); c.getContext('2d').clearRect(0, 0, c.width, c.height); }
function cascade() {
  const cv = $('fx'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const x = cv.getContext('2d'); x.scale(dpr, dpr);
  const order = [];
  for (let r = 13; r >= 1; r--) for (let f = 0; f < 4; f++) { const pile = g.found[f]; if (pile[r - 1]) order.push({ c: pile[r - 1].c, f }); }
  const W = innerWidth, H = innerHeight;
  let i = 0, cur = null, t0 = performance.now();
  const sparks = [];
  const imgs = {};
  ['king', 'queen', 'jack'].forEach(n => { const im = new Image(); im.src = new URL('../art/' + n + '.webp', import.meta.url).href; imgs[n] = im; });
  const paths = {};
  document.querySelectorAll('.card .idx.tl').forEach(n => { const c = n.closest('.card').dataset.c; if (!paths[c[1]]) paths[c[1]] = new Path2D(n.querySelector('path').getAttribute('d')); });
  const pipAt = (s, cx, cy, size) => { if (!paths[s]) return; x.save(); x.translate(cx - size / 2, cy - size / 2); x.scale(size / 100, size / 100); x.fill(paths[s]); x.restore(); };
  const drawCard = (c, px, py) => {
    const red = c[1] === 'H' || c[1] === 'D', w = L.cw, h = L.ch;
    x.fillStyle = '#fbf6ea'; x.strokeStyle = '#c9a24c'; x.lineWidth = 1.2;
    x.beginPath(); x.roundRect(px, py, w, h, w * 0.09); x.fill(); x.stroke();
    const court = { K: 'king', Q: 'queen', J: 'jack' }[c[0]];
    if (court && imgs[court].complete) {
      x.save(); x.beginPath(); x.roundRect(px + w * 0.24, py + w * 0.08, w * 0.68, h - w * 0.16, w * 0.05); x.clip();
      const im = imgs[court]; const sw = im.width, sh = sw * (h - w * 0.16) / (w * 0.68);
      x.drawImage(im, 0, im.height * 0.08, sw, Math.min(sh, im.height * 0.92), px + w * 0.24, py + w * 0.08, w * 0.68, h - w * 0.16);
      x.restore();
    }
    x.fillStyle = red ? '#a3141f' : '#17140f';
    x.font = `700 ${w * 0.3}px "El Messiri", serif`; x.textAlign = 'left'; x.textBaseline = 'top';
    x.fillText({ T: '10' }[c[0]] || c[0], px + w * 0.07, py + w * 0.06);
    pipAt(c[1], px + w * 0.17, py + w * 0.47, w * 0.2);
    if (!court) pipAt(c[1], px + w / 2, py + h * 0.6, c[0] === 'A' ? w * 0.62 : w * 0.48);
  };
  const step = now => {
    if (!cur && i < order.length) {
      const o = order[i++];
      const el = els.get(o.c); if (el) el.style.visibility = 'hidden';
      const [fx, fy] = foundPos(o.f);
      cur = { c: o.c, x: fx, y: fy, vx: (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 3.5), vy: -Math.random() * 6 - 2 };
    }
    if (cur) {
      for (let s = 0; s < 2; s++) {
        cur.vy += 0.45; cur.x += cur.vx; cur.y += cur.vy;
        if (cur.y + L.ch > H) { cur.y = H - L.ch; cur.vy *= -0.78; sparks.push({ x: cur.x + L.cw / 2, y: H, a: 1 }); }
        drawCard(cur.c, cur.x, cur.y);
      }
      if (cur.x < -L.cw || cur.x > W) cur = null;
    }
    sparks.forEach(p => { p.a -= 0.04; x.fillStyle = `rgba(246,227,164,${Math.max(0, p.a)})`; x.beginPath(); x.arc(p.x, p.y - 4, 3, 0, 7); x.fill(); });
    if (now - t0 < 14000 && (cur || i < order.length)) fxRaf = requestAnimationFrame(step);
  };
  fxRaf = requestAnimationFrame(step);
}

// ---------- الإعدادات ----------
function seg(id, key, onChange) {
  const box = $(id);
  const paint = () => box.querySelectorAll('button').forEach(b => b.classList.toggle('on', String(settings[key]) === b.dataset.v));
  box.querySelectorAll('button').forEach(b => { b.onclick = () => { settings[key] = key === 'draw' ? +b.dataset.v : b.dataset.v; store.set('settings', settings); paint(); onChange && onChange(); }; });
  paint();
}
function showSettings() {
  $('statsBox').innerHTML = `<div><span>لعبت</span><b>${stats.played}</b></div><div><span>فزت</span><b>${stats.won}</b></div>
    <div><span>نسبة الفوز</span><b>${stats.played ? Math.round(stats.won * 100 / stats.played) : 0}%</b></div><div><span>أفضل وقت</span><b>${stats.bestTime ? fmt(stats.bestTime) : '—'}</b></div>
    <div><span>أعلى نقاط</span><b>${stats.bestScore || '—'}</b></div><div><span>أطول سلسلة فوز</span><b>${stats.bestStreak}</b></div>`;
  $('settings').classList.remove('hidden');
}

// ---------- البداية ----------
function init() {
  keepAwake();
  measure(); slots();
  const saved = store.get('game', null);
  if (saved && saved.g && !saved.won) {
    try { g = Klondike.fromJSON(saved.g); elapsed = saved.elapsed || 0; $('sTime').textContent = fmt(elapsed); } catch (e) { g = null; }
  }
  if (!g) newGame(false); else { layout(true); checkAuto(); }
  $('bNew').onclick = () => newGame(true);
  $('bUndo').onclick = undo;
  $('bHint').onclick = hint;
  $('bAuto').onclick = autoComplete;
  $('bSet').onclick = showSettings;
  $('bClose').onclick = () => $('settings').classList.add('hidden');
  $('bAgain').onclick = () => { $('win').classList.add('hidden'); newGame(false); };
  seg('segDraw', 'draw'); seg('segDeal', 'deal'); seg('segSound', 'sound', () => snd.setMuted(settings.sound === 'off'));
  snd.setMuted(settings.sound === 'off');
  addEventListener('resize', () => { measure(); slots(); layout(true); });
  addEventListener('pointerdown', () => snd.unlock(), { once: true });
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') undo(); });
  setTimeout(() => { $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 900); }, 2300);
  window.__sol = { get g() { return g; }, doMove, doDraw, autoComplete, layout, locate };
}
document.fonts && document.fonts.ready ? document.fonts.ready.then(init) : init();
