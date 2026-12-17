// أصوات «حلبة التصادم»: مؤثرات تُصنع بالـ WebAudio + موسيقى الحلبة
let ctx = null, master, sfxBus, musicBus, noiseBuf = null, musicBuf = null, musicSrc = null, wantMusic = false;
const listeners = new Set();
export const onState = fn => listeners.add(fn);
const fire = () => listeners.forEach(f => { try { f(ready()); } catch (e) { /* */ } });

function make() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.38; musicBus.connect(master);
    const n = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, n, n);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    ctx.onstatechange = fire;
  } catch (e) { ctx = null; }
  return ctx;
}
export const ready = () => !!ctx && ctx.state === 'running';
export function unlock() { make(); if (ctx && ctx.state !== 'running') ctx.resume().then(fire, () => {}); }

export async function loadMusic(url) {
  if (!make()) return;
  try {
    const ab = await (await fetch(url)).arrayBuffer();
    musicBuf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
    if (wantMusic) music(true);
  } catch (e) { /* بدون موسيقى */ }
}
export function music(on, vol = 0.38) {
  wantMusic = on;
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(on ? vol : 0, ctx.currentTime, 0.4);
  if (on && !musicSrc && musicBuf) {
    musicSrc = ctx.createBufferSource(); musicSrc.buffer = musicBuf; musicSrc.loop = true;
    musicSrc.connect(musicBus); musicSrc.start();
  }
}
export function setMute(m) { if (master) master.gain.value = m ? 0 : 0.9; }

function osc(type, f0, f1, dur, vol, t0 = 0, dest = sfxBus) {
  const t = ctx.currentTime + t0;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, type = 'lowpass', f0 = 2000, f1 = 300, t0 = 0, q = 0.8) {
  const t = ctx.currentTime + t0;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const ok = () => ready();
let lastBump = 0;
export const sfx = {
  click() { if (!ok()) return; osc('triangle', 900, 1300, 0.07, 0.25); },
  join() { if (!ok()) return; [660, 880, 1320].forEach((f, i) => osc('triangle', f, f, 0.16, 0.25, i * 0.07)); },
  beep() { if (!ok()) return; osc('square', 660, 660, 0.18, 0.18); },
  go() { if (!ok()) return; osc('square', 990, 990, 0.45, 0.22); osc('sawtooth', 495, 500, 0.45, 0.1); noise(0.5, 0.2, 'highpass', 3000, 8000); },
  bump(s = 4) {
    if (!ok()) return; const now = ctx.currentTime; if (now - lastBump < 0.05) return; lastBump = now;
    const v = Math.min(1, s / 10);
    osc('sine', 140, 45, 0.25, 0.5 * v + 0.2); noise(0.12, 0.35 * v + 0.1, 'lowpass', 1800, 200);
    osc('triangle', 520 + Math.random() * 200, 300, 0.12, 0.12 * v);
  },
  wall(s) { if (!ok()) return; osc('sine', 90, 50, 0.2, Math.min(0.5, s / 14)); noise(0.08, 0.15, 'bandpass', 600, 300); },
  hit() { if (!ok()) return; noise(0.35, 0.55, 'lowpass', 4000, 200); osc('square', 300, 60, 0.3, 0.25); osc('triangle', 1200, 400, 0.15, 0.15, 0.02); },
  ko() { if (!ok()) return; noise(1.1, 0.8, 'lowpass', 3000, 60); osc('sine', 120, 30, 0.9, 0.7); osc('sawtooth', 400, 80, 0.6, 0.12, 0.05); },
  skid() { if (!ok()) return; noise(0.5, 0.22, 'bandpass', 2600, 1800, 0, 6); noise(0.4, 0.12, 'bandpass', 3400, 2400, 0.05, 8); },
  boost() { if (!ok()) return; noise(0.45, 0.4, 'bandpass', 500, 3000, 0, 2); osc('sawtooth', 120, 260, 0.35, 0.12); },
  pick() { if (!ok()) return; [880, 1175, 1568, 2093].forEach((f, i) => osc('triangle', f, f, 0.14, 0.2, i * 0.05)); },
  box() { if (!ok()) return; osc('sine', 1500, 2200, 0.12, 0.08); },
  bolt() { if (!ok()) return; osc('square', 1800, 300, 0.14, 0.16); noise(0.08, 0.15, 'highpass', 4000, 6000); },
  bubble() { if (!ok()) return; osc('sine', 300, 900, 0.25, 0.3); osc('sine', 600, 1400, 0.2, 0.15, 0.06); },
  pop() { if (!ok()) return; osc('sine', 1400, 300, 0.08, 0.35); noise(0.05, 0.25, 'highpass', 3000, 6000); },
  trap() { if (!ok()) return; [500, 700, 950].forEach((f, i) => osc('sine', f, f * 1.3, 0.2, 0.2, i * 0.06)); },
  firework() { if (!ok()) return; noise(0.5, 0.25, 'bandpass', 1200, 5000, 0, 3); osc('sine', 400, 1400, 0.45, 0.08); },
  boom(big) { if (!ok()) return; noise(big ? 0.9 : 0.5, big ? 0.8 : 0.5, 'lowpass', 2500, 80); osc('sine', 110, 35, big ? 0.7 : 0.4, 0.7);
    if (big) for (let i = 0; i < 6; i++) noise(0.12, 0.2, 'highpass', 3000, 7000, 0.1 + i * 0.07 + Math.random() * 0.05); },
  laser() { if (!ok()) return; osc('sawtooth', 2400, 200, 0.35, 0.2); osc('square', 1200, 100, 0.35, 0.1); },
  rocket() { if (!ok()) return; noise(0.9, 0.35, 'bandpass', 300, 1800, 0, 1.5); osc('sawtooth', 80, 200, 0.6, 0.08); },
  lightning() { if (!ok()) return; for (let i = 0; i < 7; i++) noise(0.09, 0.5, 'highpass', 2000 + Math.random() * 3000, 1500, i * 0.045); osc('sawtooth', 60, 40, 0.5, 0.25); },
  shrink() { if (!ok()) return; for (let i = 0; i < 3; i++) { osc('square', 440, 440, 0.25, 0.14, i * 0.4); osc('square', 330, 330, 0.18, 0.14, i * 0.4 + 0.22); } },
  win() { if (!ok()) return; [523, 659, 784, 1047, 784, 1047].forEach((f, i) => osc('square', f, f, i === 5 ? 0.7 : 0.16, 0.14, i * 0.13)); noise(0.9, 0.18, 'highpass', 5000, 9000, 0.5); },
  champ() { if (!ok()) return; [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, i === 7 ? 1.2 : 0.2, 0.25, [0, .15, .3, .45, .75, .9, 1.05, 1.35][i])); },
};
