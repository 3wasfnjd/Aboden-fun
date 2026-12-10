// أصوات تحدّى عيونك — تتولد بالمتصفح
let ctx = null, master = null, noiseBuf = null, hb = null;
const fire = new Set();
export const onState = f => fire.add(f);
function make() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5;
    master = ctx.createGain(); master.gain.value = 0.85; master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ctx.onstatechange = () => fire.forEach(f => f(ready()));
  } catch (e) { ctx = null; }
}
export function unlock() { make(); if (ctx && ctx.state !== 'running') ctx.resume().catch(() => { }); }
export const ready = () => !!ctx && ctx.state === 'running';
const T = () => ctx.currentTime + 0.01;

function tone(t, f, dur, gain, type = 'sine', f2 = 0) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(t, dur, f, q, gain, type = 'bandpass') {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}

export function tick() { if (ready()) tone(T(), 1500, 0.05, 0.08, 'square'); }
export function intro() { if (!ready()) return; const t = T(); tone(t, 220, 0.5, 0.25, 'sawtooth', 880); noise(t, 0.5, 2000, 0.6, 0.15); tone(t + 0.45, 880, 0.35, 0.15, 'triangle'); }
export function go() { if (!ready()) return; const t = T(); [660, 990].forEach((f, i) => tone(t + i * 0.09, f, 0.25, 0.16, 'square')); }
export function correct(first) { if (!ready()) return; const t = T(); const n = first ? [784, 988, 1319] : [784, 1175]; n.forEach((f, i) => tone(t + i * 0.07, f, 0.3, 0.14, 'triangle')); }
export function wrong() { if (!ready()) return; const t = T(); tone(t, 180, 0.35, 0.3, 'sawtooth', 90); }
export function whoosh() { if (ready()) noise(T(), 0.22, 1400, 0.8, 0.18); }
export function blip() { if (ready()) tone(T(), 2400, 0.03, 0.05, 'sine'); }
export function reveal() { if (!ready()) return; const t = T(); tone(t, 523, 0.6, 0.12, 'triangle'); tone(t + 0.12, 784, 0.7, 0.12, 'triangle'); }
export function out() { if (!ready()) return; const t = T(); [392, 330, 262].forEach((f, i) => tone(t + i * 0.16, f, 0.4, 0.14, 'square')); }
export function fanfare() { if (!ready()) return; const t = T(); [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(t + i * 0.12, f, 0.8, 0.12, 'triangle'); tone(t + i * 0.12, f / 2, 0.8, 0.06, 'square'); }); }
export function heartbeat(on) {
  if (!ready()) return;
  clearInterval(hb); hb = null;
  if (on) hb = setInterval(() => { const t = T(); tone(t, 60, 0.18, 0.5, 'sine', 40); tone(t + 0.22, 55, 0.18, 0.35, 'sine', 38); }, 900);
}
export function tickTock(i) { if (ready()) tone(T(), i % 2 ? 1100 : 900, 0.04, 0.06, 'square'); }
