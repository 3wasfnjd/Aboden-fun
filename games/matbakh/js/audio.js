// أصوات مركّبة بالكود (بدون ملفات)
let ctx = null, master = null, musicGain = null, musicTimer = null, sizzle = null;

export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.7;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.0;
      musicGain.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
  return !!ctx;
}
export const ready = () => !!ctx && ctx.state === 'running';

function tone(freq, dur, { type = 'sine', vol = 0.3, at = 0, slide = 0, attack = 0.005, dest } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.2, at = 0, freq = 1200, q = 0.8, type = 'bandpass' } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t);
}

export const sfx = {
  pop() { tone(520, 0.12, { type: 'triangle', vol: 0.35, slide: 1.8 }); noise(0.08, { vol: 0.15, freq: 3000 }); },
  wrong() { tone(140, 0.35, { type: 'sawtooth', vol: 0.18, slide: 0.6 }); noise(0.6, { vol: 0.25, freq: 600, q: 0.4 }); },
  serve() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.22, at: i * 0.07 })); },
  angry() { tone(220, 0.25, { type: 'square', vol: 0.12, slide: 0.7 }); tone(165, 0.4, { type: 'square', vol: 0.12, at: 0.22, slide: 0.6 }); },
  order() { tone(1320, 0.09, { vol: 0.2 }); tone(1760, 0.14, { vol: 0.2, at: 0.1 }); },
  gas() { noise(0.9, { vol: 0.35, freq: 400, type: 'lowpass' }); tone(300, 0.6, { type: 'sawtooth', vol: 0.1, slide: 0.3 }); },
  gasOn() { noise(0.5, { vol: 0.3, freq: 900, q: 0.5 }); tone(400, 0.4, { type: 'triangle', vol: 0.2, slide: 2 }); },
  tap() { tone(900 + Math.random() * 300, 0.05, { type: 'square', vol: 0.06 }); },
  cat() { tone(700, 0.18, { type: 'triangle', vol: 0.2, slide: 1.4 }); tone(980, 0.45, { type: 'triangle', vol: 0.2, at: 0.17, slide: 0.55 }); },
  rush() { [0, 0.18, 0.36].forEach(a => tone(660, 0.12, { type: 'square', vol: 0.12, at: a })); },
  tick() { tone(1800, 0.03, { type: 'square', vol: 0.08 }); },
  join() { tone(660, 0.1, { type: 'triangle', vol: 0.25 }); tone(990, 0.16, { type: 'triangle', vol: 0.25, at: 0.08 }); },
  fanfare() {
    const n = [523, 659, 784, 1047, 784, 1047];
    n.forEach((f, i) => tone(f, i === 5 ? 0.9 : 0.2, { type: 'triangle', vol: 0.25, at: i * 0.13 }));
  },
  fail() { [392, 370, 349, 262].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.22, at: i * 0.25 })); },
};

// موسيقى خفيفة: نقرات على مقام الحجاز
const HIJAZ = [293.66, 311.13, 369.99, 392, 440, 466.16, 523.25, 587.33];
const PATTERN = [0, 2, 4, 2, 3, 2, 1, 0, 4, 5, 4, 3, 2, 3, 1, 0];
export function music(on, fast = false) {
  if (!ctx) return;
  clearInterval(musicTimer);
  musicTimer = null;
  musicGain.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.3);
  if (!on) { stopSizzle(); return; }
  let step = 0;
  const beat = fast ? 170 : 230;
  musicTimer = setInterval(() => {
    const i = PATTERN[step % PATTERN.length];
    const oct = step % 32 >= 16 ? 2 : 1;
    tone(HIJAZ[i] * oct, 0.35, { type: 'triangle', vol: 0.11, dest: musicGain, attack: 0.003 });
    if (step % 4 === 0) { tone(HIJAZ[0] / 2, 0.25, { type: 'sine', vol: 0.2, dest: musicGain }); }
    if (step % 4 === 2) noise(0.05, { vol: 0.06, freq: 5000 });
    step++;
  }, beat);
  startSizzle();
}

function startSizzle() {
  if (!ctx || sizzle) return;
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.02 ? 1 : 0.25);
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3500;
  const g = ctx.createGain(); g.gain.value = 0.035;
  src.connect(f); f.connect(g); g.connect(master);
  src.start();
  sizzle = { src, g };
}
function stopSizzle() { if (sizzle) { try { sizzle.src.stop(); } catch (e) { /* */ } sizzle = null; } }
export function sizzleLevel(v) { if (sizzle) sizzle.g.gain.setTargetAtTime(v, ctx.currentTime, 0.2); }
