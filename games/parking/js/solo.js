// «العب لحالي»: مراحل على الجوال بدون تلفزيون
import { makePuzzle, move, movable, laneDone, solved, clone, solvePath, CAP } from './lot.js?v=2';
import { LotView, layout, laneAt, loadArt } from './render.js?v=2';
import * as snd from './audio.js?v=2';
import { keepAwake } from '../../shared/keepawake.js';

const $ = id => document.getElementById(id);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* */ } };
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
const BASE = new URL('../', import.meta.url).href;

// صعوبة المرحلة: عدد الألوان ونسبة السيارات المخفية
export function levelSpec(n) {
  const k = Math.min(8, 3 + Math.floor((n + 1) / 3));          // ١–٢: ٣ ألوان … ١٥+: ٨ ألوان
  const hidden = n < 6 ? 0 : Math.min(0.5, 0.15 + (n - 6) * 0.03);
  const empties = 2;
  return { k, hidden, empties, par: Math.round(k * 2.6 + (hidden ? 3 : 0) + (empties < 2 ? 4 : 0)) };
}
function puzzleFor(n) {
  const s = levelSpec(n);
  for (let t = 0; t < 30; t++) { try { return makePuzzle(n * 7919 + 13 + t * 104729, s.k, s.hidden, s.empties); } catch (e) { /* نجرب بذرة ثانية */ } }
  return makePuzzle(n * 7919 + 13, s.k, s.hidden, 2);
}

let st, lv, G, cv, cx, dpr = 1, sel = -1, lanes, base, moves = 0, hist = [], t0 = 0, hintLeft = 3, hintMv = null, hintT = 0, won = false, seq = 0, last = [], music;

export function startSolo() {
  keepAwake();
  loadArt(BASE);
  st = store.get('park-solo', { level: 1, best: {} });
  $('solo').classList.remove('hidden');
  cv = $('scv'); cx = cv.getContext('2d');
  cv.addEventListener('pointerdown', onTap);
  addEventListener('resize', () => { G = null; });
  $('sUndo').onclick = undo;
  $('sHint').onclick = hint;
  $('sReset').onclick = () => { if (moves && !confirm('تعيد المرحلة من أولها؟')) return; load(st.cur || st.level); };
  $('sNext').onclick = () => { $('sWin').classList.add('hidden'); load((st.cur || 1) + 1); };
  $('sAgain').onclick = () => { $('sWin').classList.add('hidden'); load(st.cur); };
  $('sLevels').onclick = () => showLevels();
  $('sMapClose').onclick = () => $('sMap').classList.add('hidden');
  $('sMusic').onclick = () => { st.mute = !st.mute; store.set('park-solo', st); applyMusic(); };
  music = $('soloMusic');
  const first = () => { snd.unlock(); applyMusic(); };
  addEventListener('pointerdown', first, { once: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) snd.musicOff(music); else applyMusic(); });
  window.__solo = { get lanes() { return lanes; }, get won() { return won; }, get moves() { return moves; }, tapLane: i => tapLane(i), load, levelSpec, get level() { return st.cur; } };
  load(st.level);
  requestAnimationFrame(frame);
}
function applyMusic() { $('sMusic').classList.toggle('off', !!st.mute); if (st.mute) snd.musicOff(music); else snd.musicOn(music, 0.22); }

function load(n) {
  st.cur = n; store.set('park-solo', st);
  base = puzzleFor(n); lanes = clone(base);
  moves = 0; hist = []; sel = -1; won = false; hintLeft = 3; hintMv = null; seq++; last = [];
  t0 = performance.now();
  lv = new LotView(); G = null;
  const s = levelSpec(n);
  $('sLvl').textContent = `المرحلة ${AR(n)}`;
  $('sMsg').textContent = n === 1 ? 'اضغط عمود تطلع سيارته، بعدين اضغط عمود بنفس اللون أو فاضي' : s.hidden && n === 6 ? 'جديد: سيارات مخفية ❓ يبان لونها لما تصير فوق' : 'رتّب كل عمود بلون واحد';
  hud();
}
function hud() {
  $('sMoves').textContent = `🚗 ${AR(moves)}`;
  $('sHintN').textContent = `(${AR(hintLeft)})`;
  $('sHint').disabled = !hintLeft || won;
  $('sUndo').disabled = !hist.length || won;
}
const view = () => ({ lanes: lanes.map(l => l.map(x => x.h ? -1 : x.c)), cones: [], last, seq });

function tapLane(lane) {
  if (won || lane < 0 || lane >= lanes.length) return;
  if (sel < 0) {
    if (!lanes[lane].length || laneDone(lanes[lane])) { snd.bad(); lv.bad(lane, performance.now()); return; }
    sel = lane; snd.pick(); buzz(10); return;
  }
  if (sel === lane) { sel = -1; return; }
  const from = sel, tLen = lanes[lane].length;
  const before = clone(lanes);
  const r = move(lanes, from, lane);
  if (!r) {
    snd.bad(); buzz(60); lv.bad(lane, performance.now());
    sel = lanes[lane].length && !laneDone(lanes[lane]) ? lane : -1;
    return;
  }
  sel = -1; hintMv = null;
  hist.push(before); moves++; seq++;
  last.push({ s: seq, from, to: lane, n: r.n, c: r.c, tLen }); if (last.length > 4) last.shift();
  snd.vroom(r.n);
  if (laneDone(lanes[lane])) buzz([20, 40, 20]);
  if (solved(lanes)) win();
  hud();
}
function undo() {
  if (!hist.length || won) return;
  lanes = hist.pop(); moves++; seq++; last = []; sel = -1; hintMv = null; snd.pick(); hud();
}
function hint() {
  if (!hintLeft || won) return;
  const p = solvePath(lanes, 40000);
  if (!p) { $('sMsg').textContent = 'علقت 😅 تراجع خطوات أو أعد المرحلة'; snd.bad(); return; }
  if (!p.length) return;
  hintLeft--; hintMv = p[0]; hintT = performance.now(); sel = -1;
  $('sMsg').textContent = 'جرّب: من العمود اللي ينبض إلى العمود اللي عليه السهم'; hud();
}
function win() {
  won = true;
  const n = st.cur, s = levelSpec(n), secs = Math.round((performance.now() - t0) / 1000);
  const stars = moves <= s.par ? 3 : moves <= Math.round(s.par * 1.5) ? 2 : 1;
  st.best[n] = Math.max(st.best[n] || 0, stars);
  st.level = Math.max(st.level, n + 1); store.set('park-solo', st);
  setTimeout(() => {
    snd.finish(); buzz([40, 60, 40, 60, 120]);
    $('sStars').innerHTML = [1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}" style="animation-delay:${i * 0.18}s">★</span>`).join('');
    $('sWinT').textContent = stars === 3 ? 'خرافي! 🏆' : stars === 2 ? 'ممتاز!' : 'خلّصتها!';
    $('sWinInfo').innerHTML = `${AR(moves)} حركة · ${AR(secs)} ثانية<br><small>للثلاث نجوم: ${AR(s.par)} حركة أو أقل</small>`;
    $('sWin').classList.remove('hidden');
  }, 900);
}
function showLevels() {
  const max = st.level;
  let h = '';
  for (let i = 1; i <= Math.max(30, max + 5); i++) {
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
  const n = lanes.length;
  const a = layout(n, 0, 0, r.width, r.height, true), b = layout(n, 0, 0, r.height, r.width, true);
  if (r.height > r.width * 1.3 && b.s > a.s * 0.9) { G = b; G.rot = true; } else G = a;
  G.W = r.width;
  window.__soloTap = i => { const lx = G.laneX(i), ly = G.mat.y + G.mat.h / 2; return G.rot ? [G.W - ly, lx] : [lx, ly]; };
}
function onTap(e) {
  if (!G) return;
  snd.unlock();
  const r = cv.getBoundingClientRect();
  const sx = e.clientX - r.left, sy = e.clientY - r.top;
  tapLane(laneAt(G, G.rot ? sy : sx));
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!lanes) return;
  const r = cv.getBoundingClientRect();
  if (!G || Math.round(r.width * dpr) !== cv.width || Math.round(r.height * dpr) !== cv.height) { size(); lv.anims = []; }
  lv.update(view(), G, now, k => { if (k === 'lane') snd.laneDone(); });
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, r.width, r.height);
  if (G.rot) { cx.translate(r.width, 0); cx.rotate(Math.PI / 2); }
  lv.draw(cx, G, { now, sel, selColor: '#ffd23a' });
  // التلميح: العمود الأول ينبض بالأخضر والثاني عليه سهم
  if (hintMv && now - hintT < 6000) {
    const [a, b] = hintMv, m = G.mat, s = G.s, pulse = 0.5 + 0.5 * Math.sin(now / 160);
    cx.save(); cx.lineWidth = s * 0.14;
    cx.strokeStyle = `rgba(60,230,110,${0.5 + pulse * 0.5})`; cx.shadowColor = '#3ce66e'; cx.shadowBlur = s * 0.8;
    cx.beginPath(); cx.roundRect(G.laneX(a) - G.laneW / 2 + s * 0.06, m.y + G.pad * 0.5, G.laneW - s * 0.12, m.h - G.pad, s * 0.25); cx.stroke();
    cx.shadowBlur = 0; cx.fillStyle = '#3ce66e';
    const x = G.laneX(b), y = m.y - s * 0.55 - pulse * s * 0.25;
    cx.beginPath(); cx.moveTo(x - s * 0.4, y - s * 0.35); cx.lineTo(x + s * 0.4, y - s * 0.35); cx.lineTo(x, y + s * 0.2); cx.closePath(); cx.fill();
    cx.restore();
  }
}
