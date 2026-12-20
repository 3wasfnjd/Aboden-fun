// أصوات «سباق الجسور»: مؤثرات WebAudio + موسيقى + صوت محرك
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
  beep() { if (!ok()) return; osc('sine', 620, 620, 0.32, 0.3); osc('triangle', 1240, 1240, 0.2, 0.08); },
  go() { if (!ok()) return; osc('sine', 1240, 1240, 0.6, 0.32); osc('triangle', 620, 620, 0.6, 0.12); noise(0.6, 0.18, 'highpass', 3000, 8000); },
  whoosh() { if (!ok()) return; noise(0.7, 0.3, 'bandpass', 300, 2400, 0, 1.2); },
  bump(s = 4) {
    if (!ok()) return; const now = ctx.currentTime; if (now - lastBump < 0.06) return; lastBump = now;
    const v = Math.min(1, s / 10); osc('sine', 170, 60, 0.18, 0.35 * v + 0.15); osc('square', 900, 500, 0.06, 0.08 * v); noise(0.08, 0.2 * v + 0.08, 'lowpass', 2500, 300);
  },
  wall(s) { if (!ok()) return; const now = ctx.currentTime; if (now - lastBump < 0.08) return; lastBump = now; noise(0.12, Math.min(0.3, s / 20), 'bandpass', 900, 400, 0, 2); osc('sine', 120, 70, 0.12, 0.2); },
  jump() { if (!ok()) return; osc('sine', 300, 820, 0.18, 0.28); osc('triangle', 600, 1400, 0.12, 0.08, 0.02); },
  ramp() { if (!ok()) return; osc('sawtooth', 160, 420, 0.35, 0.1); noise(0.4, 0.22, 'bandpass', 600, 2400, 0, 1.5); osc('sine', 400, 900, 0.3, 0.15); },
  land() { if (!ok()) return; const now = ctx.currentTime; if (now - lastLand < 0.05) return; lastLand = now; osc('sine', 110, 50, 0.16, 0.35); noise(0.09, 0.18, 'lowpass', 1400, 200); osc('square', 1600, 1200, 0.03, 0.04, 0.03); },
  nitro() { if (!ok()) return; noise(0.9, 0.45, 'bandpass', 300, 5000, 0, 2.5); osc('sawtooth', 90, 640, 0.8, 0.14); osc('square', 180, 1280, 0.5, 0.05, 0.05); },
  boost() { if (!ok()) return; noise(0.55, 0.35, 'bandpass', 500, 4000, 0, 2); osc('sawtooth', 140, 520, 0.45, 0.1); },
  barrel() { if (!ok()) return; osc('triangle', 220, 160, 0.5, 0.35); osc('triangle', 331, 250, 0.45, 0.2); noise(0.25, 0.4, 'lowpass', 3000, 200); },
  heli() { if (!ok()) return; for (let i = 0; i < 10; i++) noise(0.05, 0.22, 'lowpass', 600, 300, i * 0.07); osc('square', 880, 880, 0.15, 0.08, 0); osc('square', 660, 660, 0.15, 0.08, 0.2); },
  thud() { if (!ok()) return; osc('sine', 80, 35, 0.5, 0.6); noise(0.35, 0.3, 'lowpass', 900, 100); },
  fall() { if (!ok()) return; osc('sine', 900, 120, 1.1, 0.22); osc('triangle', 1350, 180, 1.1, 0.08); noise(0.5, 0.1, 'bandpass', 2000, 400, 0.2, 2); },
  pop() { if (!ok()) return; osc('sine', 500, 1400, 0.12, 0.2); osc('sine', 800, 1800, 0.1, 0.1, 0.05); },
  finish(place) { if (!ok()) return; const base = place === 1 ? [523, 659, 784, 1047] : [523, 659, 784]; base.forEach((f, i) => osc('square', f, f, 0.15, 0.13, i * 0.1)); if (place === 1) noise(0.9, 0.18, 'highpass', 5000, 9000, 0.3); },
  fanfare() { if (!ok()) return; [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, i === 6 ? 0.8 : 0.16, 0.22, i * 0.13)); },
  champ() { if (!ok()) return; [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, i === 7 ? 1.2 : 0.2, 0.25, [0, .15, .3, .45, .75, .9, 1.05, 1.35][i])); },
};
let lastLand = 0;
// صوت محرك سيارات اللعب: طنين خفيف يتغير مع السرعة
let eng = null;
export function engine(level) {
  if (!ok()) return;
  if (!eng) {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = 70; o2.frequency.value = 71.5;
    f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 2;
    g.gain.value = 0; o1.connect(f); o2.connect(f); f.connect(g); g.connect(sfxBus); o1.start(); o2.start();
    eng = { o1, o2, f, g };
  }
  const t = ctx.currentTime, L = Math.max(0, Math.min(1.2, level));
  eng.o1.frequency.setTargetAtTime(60 + L * 110, t, 0.12); eng.o2.frequency.setTargetAtTime(61.5 + L * 113, t, 0.12);
  eng.f.frequency.setTargetAtTime(350 + L * 900, t, 0.12);
  eng.g.gain.setTargetAtTime(L > 0.02 ? 0.035 + L * 0.04 : 0, t, 0.2);
}
