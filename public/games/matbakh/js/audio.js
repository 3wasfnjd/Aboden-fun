// الصوت: ملفات حقيقية (مؤثرات، موسيقى خليجية، أصوات الجدة والضيوف)
// Web Audio إن توفر، وإلا عناصر <audio> عادية

// الأصوات مطفية بطلب صاحب اللعبة حتى إشعار آخر — رجّعها بتغيير MUTED إلى false
export const MUTED = true;

const BASE = new URL('../audio/', import.meta.url).href;
const SFX = ['sizzle', 'plop', 'burn', 'serve', 'coin', 'doorbell', 'angry', 'gas_off', 'lighter', 'ignite',
  'meow', 'swoosh', 'knock', 'tap', 'tick', 'fanfare', 'fail', 'power_down', 'power_up', 'alarm', 'spray', 'music_play', 'music_fast', 'music_lobby'];

let ctx = null, master, musicBus, sfxBus, voiceBus;
const buffers = new Map();     // name -> AudioBuffer
const htmlPool = new Map();    // name -> HTMLAudioElement (fallback)
let voiceLines = new Set();
let started = false, loadedPromise = null;
let musicSrc = null, musicName = null, sizzleSrc = null, sizzleGain = null;
let voiceBusy = 0, voiceQueue = [];
const listeners = new Set();

export function onState(fn) { listeners.add(fn); }
function fire() { listeners.forEach(f => { try { f(ready()); } catch (e) { /* */ } }); }

function makeCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.45; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    voiceBus = ctx.createGain(); voiceBus.gain.value = 1.8;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.15;
    voiceBus.connect(lim); lim.connect(master);
    ctx.onstatechange = fire;
  } catch (e) { ctx = null; }
  return ctx;
}

async function fetchBuf(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status);
  const ab = await r.arrayBuffer();
  return await new Promise((res, rej) => {
    const p = ctx.decodeAudioData(ab, res, rej);
    if (p && p.then) p.then(res, rej);
  });
}

export function load({ voices = true, only = null } = {}) {
  if (MUTED) return Promise.resolve();
  if (loadedPromise) return loadedPromise;
  makeCtx();
  loadedPromise = (async () => {
    const jobs = (only || SFX).map(n => loadOne(n, BASE + 'sfx/' + n + '.mp3'));
    if (voices) {
      try {
        const m = await (await fetch(BASE + 'voice/manifest.json', { cache: 'no-cache' })).json();
        (m.lines || []).forEach(id => jobs.push(loadOne('v:' + id, BASE + 'voice/' + id + '.mp3').then(ok => { if (ok) voiceLines.add(id); })));
      } catch (e) { /* لا توجد أصوات بعد */ }
    }
    await Promise.all(jobs);
  })();
  return loadedPromise;
}

async function loadOne(name, url) {
  try {
    if (ctx) buffers.set(name, await fetchBuf(url));
    else { const a = new Audio(url); a.preload = 'auto'; htmlPool.set(name, a); }
    return true;
  } catch (e) { return false; }
}

// يجب استدعاؤها من ضغطة/زر (ريموت أو لمس)
export function unlock() {
  makeCtx();
  try {
    if (ctx) {
      if (ctx.state !== 'running') ctx.resume();
      const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
      s.buffer = b; s.connect(ctx.destination); s.start(0);
    }
    htmlPool.forEach(a => { if (!a._u) { a._u = 1; a.muted = true; a.play().then(() => { a.pause(); a.muted = false; a.currentTime = 0; }).catch(() => { a.muted = false; }); } });
  } catch (e) { /* */ }
  started = true;
  setTimeout(fire, 100);
  return true;
}

export function ready() {
  if (ctx) return ctx.state === 'running';
  return started && htmlPool.size > 0;
}

function play(name, { bus, vol = 1, rate = 1, loop = false, onend } = {}) {
  if (MUTED) { if (onend) onend(); return null; }
  if (ctx) {
    const b = buffers.get(name);
    if (!b || ctx.state !== 'running') { if (onend) onend(); return null; }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(g); g.connect(bus || sfxBus);
    if (onend) s.onended = onend;
    s.start();
    return { s, g };
  }
  const a0 = htmlPool.get(name);
  if (!a0) { if (onend) onend(); return null; }
  const a = loop ? a0 : a0.cloneNode();
  a.loop = loop; a.volume = Math.min(1, vol * (bus === musicBus ? 0.45 : 0.85)); a.playbackRate = rate;
  if (onend) a.onended = onend;
  a.play().catch(() => onend && onend());
  return { a };
}
function stop(h) { if (!h) return; try { h.s ? h.s.stop() : (h.a.pause(), h.a.currentTime = 0); } catch (e) { /* */ } }

const vary = () => 0.94 + Math.random() * 0.12;
export const sfx = {
  pop: () => play('plop', { rate: vary() }),
  wrong: () => play('burn'),
  serve: () => play('serve'),
  coin: () => play('coin'),
  angry: () => play('angry'),
  order: () => play('doorbell', { vol: 0.7 }),
  gas: () => play('gas_off'),
  gasOn: () => play('ignite'),
  tap: () => play('lighter', { vol: 0.6, rate: vary() }),
  cat: () => play('meow'),
  rush: () => play('knock'),
  shuffle: () => play('swoosh'),
  tick: () => play('tick', { vol: 0.6 }),
  join: () => play('tap', { vol: 0.9 }),
  fanfare: () => play('fanfare'),
  fail: () => play('fail'),
  click: () => play('tap', { vol: 0.7, rate: vary() }),
  powerDown: () => play('power_down'),
  powerUp: () => play('power_up'),
  alarm: () => play('alarm', { vol: 0.7 }),
  spray: () => play('spray', { vol: 0.6, rate: vary() }),
};

export function music(which) { // 'lobby' | 'play' | 'fast' | null
  const name = which ? 'music_' + which : null;
  if (name === musicName) return;
  if (musicSrc) {
    const old = musicSrc;
    if (old.g && ctx) { old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(() => stop(old), 900); }
    else stop(old);
  }
  musicSrc = null; musicName = name;
  if (name) musicSrc = play(name, { bus: musicBus, loop: true, vol: 1 });
  if (which === 'play' || which === 'fast') startSizzle(); else stopSizzle();
}

function startSizzle() {
  if (sizzleSrc) return;
  sizzleSrc = play('sizzle', { loop: true, vol: 0.15 });
}
function stopSizzle() { stop(sizzleSrc); sizzleSrc = null; }
export function sizzleLevel(v) {
  if (sizzleSrc && sizzleSrc.g && ctx) sizzleSrc.g.gain.setTargetAtTime(v, ctx.currentTime, 0.2);
  else if (sizzleSrc && sizzleSrc.a) sizzleSrc.a.volume = Math.min(1, v);
}

export const hasVoice = id => voiceLines.has(id);

// صوت متكلم: واحد في نفس الوقت، مع خفض الموسيقى
export function say(id, { priority = 1 } = {}) {
  if (MUTED) return;
  if (Array.isArray(id)) { const ok = id.filter(hasVoice); if (!ok.length) return; id = ok[Math.floor(Math.random() * ok.length)]; }
  if (!hasVoice(id) || !ready()) return;
  if (voiceBusy) {
    if (priority >= 2) { voiceQueue = voiceQueue.filter(q => q.priority >= 2).slice(-1); voiceQueue.push({ id, priority }); }
    return;
  }
  voiceBusy = 1;
  if (ctx) musicBus.gain.setTargetAtTime(0.1, ctx.currentTime, 0.08); sfxBus.gain.setTargetAtTime(0.5, ctx.currentTime, 0.08);
  play('v:' + id, { bus: voiceBus, onend: () => {
    voiceBusy = 0;
    const next = voiceQueue.shift();
    if (next) say(next.id, next);
    else if (ctx) { musicBus.gain.setTargetAtTime(0.45, ctx.currentTime, 0.4); sfxBus.gain.setTargetAtTime(0.8, ctx.currentTime, 0.3); }
  } });
}
