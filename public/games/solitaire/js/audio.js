// أصوات الطاولة: ورق، خلط، جرس، فوز — تُولَّد بالمتصفح
let ctx = null, master = null, noiseBuf = null;
const listeners = new Set();
export function onState(fn) { listeners.add(fn); }
const fire = () => listeners.forEach(f => { try { f(ready()); } catch (e) { /* */ } });

function make() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 6;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ctx.onstatechange = fire;
  } catch (e) { ctx = null; }
  return ctx;
}

export function unlock() {
  make();
  if (ctx && ctx.state !== 'running') ctx.resume().then(fire, () => { });
  fire();
}
export const ready = () => !!ctx && ctx.state === 'running';

function noise(t, dur, freq, q, gain, type = 'bandpass') {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.02);
}

function tone(t, freq, dur, gain, type = 'sine', bend = 0) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (bend) o.frequency.exponentialRampToValueAtTime(freq * bend, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}

const now = () => ctx.currentTime + 0.01;
const ok = () => ready();

// ورقة تنحط على المخمل
export function card() {
  if (!ok()) return; const t = now();
  noise(t, 0.05, 2600, 0.9, 0.5);
  noise(t + 0.012, 0.09, 700, 0.8, 0.35, 'lowpass');
}
// سحب ورقة
export function flick() {
  if (!ok()) return; const t = now();
  noise(t, 0.035, 4200, 1.2, 0.28);
}
// الخلط
export function shuffle() {
  if (!ok()) return; const t = now();
  for (let i = 0; i < 22; i++) noise(t + i * 0.028 + Math.random() * 0.01, 0.03, 3000 + Math.random() * 1500, 1, 0.18);
  noise(t + 0.7, 0.12, 900, 0.7, 0.4, 'lowpass');
}
export function deal(n = 8) {
  if (!ok()) return; const t = now();
  for (let i = 0; i < n; i++) { noise(t + i * 0.09, 0.04, 3600, 1.1, 0.25); noise(t + i * 0.09 + 0.02, 0.06, 800, 0.7, 0.15, 'lowpass'); }
}
// جرس ذهبي (شراء، مشروع)
export function chime(high = 1) {
  if (!ok()) return; const t = now();
  [1, 1.5, 2.01, 3.02].forEach((m, i) => tone(t + i * 0.01, 660 * high * m, 1.4 - i * 0.25, 0.12 / (i + 1)));
}
// تأكيد خفيف
export function tick() { if (!ok()) return; tone(now(), 1200, 0.08, 0.06, 'triangle'); }
// طرقة القيد / الدبل
export function knock(times = 2) {
  if (!ok()) return; const t = now();
  for (let i = 0; i < times; i++) { tone(t + i * 0.16, 140, 0.25, 0.5, 'sine', 0.6); noise(t + i * 0.16, 0.06, 500, 1, 0.5, 'lowpass'); }
}
// جمع الأكلة
export function sweep() {
  if (!ok()) return; const t = now();
  noise(t, 0.22, 1800, 0.5, 0.22);
}
// فوز الصكة / المباراة
export function fanfare(big = false) {
  if (!ok()) return; const t = now();
  const notes = big ? [392, 494, 587, 784, 988] : [523, 659, 784];
  notes.forEach((f, i) => { tone(t + i * 0.13, f, 0.9, 0.12, 'triangle'); tone(t + i * 0.13, f * 2, 0.6, 0.04); });
  if (big) setTimeout(() => chime(1.5), 700);
}
export function sad() {
  if (!ok()) return; const t = now();
  [440, 415, 392, 370].forEach((f, i) => tone(t + i * 0.18, f, 0.5, 0.09, 'triangle'));
}
export function setMuted(m) { make(); if (master) master.gain.value = m ? 0 : 0.9; }
