// أصوات «وش هذا؟»: مؤثرات تُصنع بالـ WebAudio + موسيقى جاز هادية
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
    musicBus = ctx.createGain(); musicBus.gain.value = 0.3; musicBus.connect(master);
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
export const sfx = {
  click() { if (!ok()) return; osc('triangle', 900, 1300, 0.06, 0.2); },
  pin() { if (!ok()) return; osc('square', 2200, 900, 0.04, 0.12); noise(0.05, 0.25, 'highpass', 3000, 5000); },
  paper() { if (!ok()) return; noise(0.35, 0.25, 'bandpass', 1500, 4000, 0, 0.7); noise(0.2, 0.15, 'highpass', 4000, 7000, 0.12); },
  join() { if (!ok()) return; this.pin(); [660, 990].forEach((f, i) => osc('triangle', f, f, 0.14, 0.18, 0.05 + i * 0.08)); },
  tick() { if (!ok()) return; osc('square', 1800, 1700, 0.03, 0.12); },
  tock(n) { if (!ok()) return; osc('sine', n <= 3 ? 880 : 660, n <= 3 ? 880 : 660, 0.12, 0.2); },
  wrong() { if (!ok()) return; osc('sawtooth', 220, 150, 0.35, 0.18); osc('square', 233, 160, 0.35, 0.08); },
  stamp() { if (!ok()) return; osc('sine', 160, 50, 0.25, 0.7); noise(0.12, 0.5, 'lowpass', 1800, 200); },
  right() { if (!ok()) return; [784, 988, 1175, 1568].forEach((f, i) => osc('triangle', f, f, 0.22, 0.2, i * 0.07)); },
  shutter() { if (!ok()) return; noise(0.05, 0.5, 'highpass', 2000, 5000); noise(0.06, 0.4, 'highpass', 2500, 5000, 0.09); },
  none() { if (!ok()) return; osc('triangle', 392, 330, 0.3, 0.18); osc('triangle', 330, 262, 0.4, 0.18, 0.25); },
  champ() { if (!ok()) return; [523, 659, 784, 1047, 784, 1047].forEach((f, i) => osc('triangle', f, f, i === 5 ? 1 : 0.18, 0.22, [0, .14, .28, .42, .7, .84][i])); },
};
