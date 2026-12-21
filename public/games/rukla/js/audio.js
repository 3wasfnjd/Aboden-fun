// أصوات «ركلات الحارة»: جمهور وصافرة وضربة كورة — كلها WebAudio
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
  vol = Math.max(0.0002, vol || 0);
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
  click() { if (!ok()) return; osc('triangle', 900, 1300, 0.07, 0.22); },
  join() { if (!ok()) return; [660, 880, 1320].forEach((f, i) => osc('triangle', f, f, 0.16, 0.22, i * 0.07)); },
  whistle(long) { if (!ok()) return; const d = long ? 0.9 : 0.35; osc('sine', 2900, 3000, d, 0.22); osc('sine', 3100, 3150, d, 0.12); for (let i = 0; i < 6; i++) osc('sine', 2950, 2950, 0.04, 0.1, i * d / 6); },
  tick() { if (!ok()) return; osc('square', 1400, 1400, 0.04, 0.06); },
  drum(i = 0) { if (!ok()) return; osc('sine', i % 2 ? 140 : 95, 50, 0.22, 0.35); noise(0.08, 0.12, 'lowpass', 900, 200); },
  kick() { if (!ok()) return; osc('sine', 160, 45, 0.22, 0.7); noise(0.07, 0.4, 'bandpass', 1800, 600, 0, 1.2); osc('square', 300, 120, 0.05, 0.08); },
  net() { if (!ok()) return; noise(0.5, 0.4, 'highpass', 2500, 900, 0, 0.7); noise(0.3, 0.2, 'bandpass', 700, 300, 0.05); },
  post() { if (!ok()) return; [880, 1320, 1990, 2640].forEach((f, i) => osc('triangle', f, f * 0.98, 1.2 - i * 0.2, 0.18 / (i + 1))); osc('sine', 200, 120, 0.3, 0.3); },
  glove() { if (!ok()) return; noise(0.12, 0.5, 'lowpass', 1600, 300); osc('sine', 120, 60, 0.15, 0.35); },
  whoosh() { if (!ok()) return; noise(0.6, 0.28, 'bandpass', 300, 2400, 0, 1.2); },
  cheer(big = 1) { if (!ok()) return; crowdSwell(big >= 1 ? 1 : 0.6, big >= 1 ? 3.2 : 1.8); },
  groan() { if (!ok()) return; crowdSwell(0.55, 1.6, 900, 350); },
  ooh() { if (!ok()) return; crowdSwell(0.7, 1.8, 1400, 500); },
  fanfare() { if (!ok()) return; [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { osc('triangle', f, f, i === 6 ? 0.9 : 0.18, 0.22, i * 0.13); osc('sawtooth', f / 2, f / 2, i === 6 ? 0.9 : 0.18, 0.05, i * 0.13); }); },
  boom() { if (!ok()) return; noise(1.2, 0.5, 'lowpass', 900, 60); osc('sine', 90, 30, 0.8, 0.5); for (let i = 0; i < 8; i++) noise(0.05, 0.12, 'highpass', 5000, 3000, 0.25 + i * 0.07); },
  stinger() { if (!ok()) return; [523, 659, 784].forEach((f, i) => osc('triangle', f, f, 0.5, 0.15, i * 0.06)); noise(0.5, 0.1, 'highpass', 6000, 9000); },
  sd() { if (!ok()) return; [196, 185, 175, 165].forEach((f, i) => osc('sawtooth', f, f, 0.35, 0.12, i * 0.28)); osc('sine', 60, 40, 1.4, 0.4); },
};
// هدير الجمهور: ضجيج مفلتر يعلى وينزل
let amb = null;
export function crowd(level) {
  if (!ok()) return;
  if (!amb) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.5;
    const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 2200;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(f2); f2.connect(g); g.connect(sfxBus); s.start();
    amb = { g, f };
  }
  amb.g.gain.setTargetAtTime(Math.max(0, level) * 0.16, ctx.currentTime, 0.4);
}
function crowdSwell(vol, dur, f0 = 1200, f1 = 700) {
  const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + dur + 0.1);
}
