// أصوات «زحمة الألعاب» — تتولد بالمتصفح (موسيقى الخلفية ملف منفصل)
let ctx = null, master = null, noiseBuf = null, music = null, mgain = null;
function make() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.8, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ctx = null; }
}
export function unlock() { make(); if (ctx && ctx.state !== 'running') ctx.resume().catch(() => { }); }
export const ready = () => !!ctx && ctx.state === 'running';
const T = () => ctx.currentTime + 0.01;

function tone(t, f, dur, gain, type = 'sine', f2 = 0, dest = master) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function noise(t, dur, f, q, gain, type = 'bandpass', f2 = 0) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}

// صوت سيارة لعبة: «فرررم» صغير
export function vroom(n = 1) {
  if (!ready()) return; const t = T();
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(150 + n * 15, t + 0.25); o.frequency.linearRampToValueAtTime(95, t + 0.6);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 32; const lg = ctx.createGain(); lg.gain.value = 0.05; lfo.connect(lg);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.05); g.gain.linearRampToValueAtTime(0.0005, t + 0.65); lg.connect(g.gain);
  o.connect(lp); lp.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 0.7); lfo.stop(t + 0.7);
}
export function pick() { if (ready()) { const t = T(); tone(t, 520, 0.08, 0.12, 'triangle', 780); } }
export function park() { if (ready()) { const t = T(); tone(t, 340, 0.06, 0.12, 'square', 250); noise(t, 0.08, 3000, 1, 0.06); } }
export function bad() { if (ready()) { const t = T(); tone(t, 200, 0.12, 0.16, 'square', 150); tone(t + 0.13, 170, 0.14, 0.14, 'square', 120); } }
export function honk() { if (ready()) { const t = T(); [0, 0.18].forEach(d => { tone(t + d, 440, 0.14, 0.12, 'square'); tone(t + d, 554, 0.14, 0.1, 'square'); }); } }
export function laneDone() { if (!ready()) return; const t = T(); [784, 988, 1175, 1568].forEach((f, i) => tone(t + i * 0.07, f, 0.35, 0.11, 'triangle')); noise(t + 0.25, 0.4, 6000, 0.7, 0.05); }
export function attack(kind) { if (!ready()) return; const t = T(); noise(t, 0.4, 400, 0.7, 0.18, 'bandpass', 3000); if (kind === 'cone') tone(t + 0.3, 300, 0.25, 0.14, 'square', 200); else tone(t + 0.3, 900, 0.4, 0.08, 'sine', 300); }
export function count(i) { if (ready()) tone(T(), i ? 660 : 990, i ? 0.15 : 0.45, 0.16, 'square'); }
export function finish() { if (!ready()) return; const t = T(); [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone(t + i * 0.11, f, 0.5, 0.11, 'triangle'); tone(t + i * 0.11, f / 2, 0.5, 0.05, 'square'); }); honk(); }
export function fanfare() { if (!ready()) return; const t = T(); [392, 523, 659, 784, 1047, 1319].forEach((f, i) => { tone(t + i * 0.13, f, 0.9, 0.11, 'triangle'); tone(t + i * 0.13, f / 2, 0.9, 0.05, 'square'); }); }
export function join() { if (ready()) { const t = T(); tone(t, 880, 0.08, 0.1, 'triangle'); tone(t + 0.08, 1320, 0.12, 0.1, 'triangle'); } }
export function tickTock(i) { if (ready()) tone(T(), i % 2 ? 1100 : 900, 0.04, 0.06, 'square'); }

// موسيقى خلفية خفيفة (ملف) — صوتها يمر عبر نفس السياق عشان نتحكم بالارتفاع
export function musicOn(el, vol = 0.32) {
  if (!ctx) return;
  try {
    if (!music) { music = ctx.createMediaElementSource(el); mgain = ctx.createGain(); mgain.gain.value = 0; music.connect(mgain); mgain.connect(ctx.destination); }
    el.play().catch(() => { });
    const t = ctx.currentTime; mgain.gain.cancelScheduledValues(t); mgain.gain.setValueAtTime(mgain.gain.value, t); mgain.gain.linearRampToValueAtTime(vol, t + 1.5);
  } catch (e) { /* */ }
}
export function musicOff(el) {
  if (!mgain) { try { el.pause(); } catch (e) { /* */ } return; }
  const t = ctx.currentTime; mgain.gain.cancelScheduledValues(t); mgain.gain.setValueAtTime(mgain.gain.value, t); mgain.gain.linearRampToValueAtTime(0, t + 0.6);
}
