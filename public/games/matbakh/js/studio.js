// استوديو تسجيل أصوات اللعبة: يسجل كل جملة لحالها، ويحفظها في الجوال، وينزلها ملف zip
const $ = id => document.getElementById(id);
const recs = new Map(); // id -> {blob, ext}
const inGame = new Set(); // الأصوات الموجودة حالياً في اللعبة
let recorder = null, recId = null, stream = null, player = null;

// ---------- حفظ في الجوال (IndexedDB) ----------
let db = null;
function openDb() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('matbakh-studio', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('recs');
      r.onsuccess = () => { db = r.result; res(); };
      r.onerror = () => res();
    } catch (e) { res(); }
  });
}
function dbPut(id, v) { try { db && db.transaction('recs', 'readwrite').objectStore('recs').put(v, id); } catch (e) { /* */ } }
function dbAll() {
  return new Promise(res => {
    if (!db) return res([]);
    try {
      const out = [], st = db.transaction('recs').objectStore('recs');
      const c = st.openCursor();
      c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else res(out); };
      c.onerror = () => res(out);
    } catch (e) { res([]); }
  });
}

function showErr(t) { const e = $('err'); e.textContent = t; e.style.display = 'block'; }

function pickType() {
  const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/aac', 'audio/ogg;codecs=opus', 'audio/webm'];
  for (const t of types) { try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(t)) return t; } catch (e) { /* */ } }
  return '';
}
const extOf = type => type.includes('mp4') || type.includes('aac') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';

async function toggle(id, btn) {
  if (recorder && recId === id) { recorder.stop(); return; }
  if (recorder) recorder.stop();
  try {
    if (!stream) stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  } catch (e) { showErr('ما قدرنا نوصل للمايك. اسمح للمتصفح باستخدام المايكروفون وحدّث الصفحة.'); return; }
  const type = pickType();
  const chunks = [];
  recorder = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
  recId = id;
  btn.classList.add('on'); btn.textContent = '⏹';
  recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    const t = recorder.mimeType || type || 'audio/webm';
    const blob = new Blob(chunks, { type: t });
    btn.classList.remove('on'); btn.textContent = '🎙️';
    recorder = null; recId = null;
    if (blob.size < 2000) return;
    const v = { blob, ext: extOf(t) };
    recs.set(id, v); dbPut(id, v);
    refresh(id);
    playId(id);
  };
  recorder.start();
}

function playId(id) {
  const r = recs.get(id);
  if (!r && !inGame.has(id)) return;
  if (player) player.pause();
  player = new Audio(r ? URL.createObjectURL(r.blob) : 'audio/voice/' + id + '.mp3');
  player.play().catch(() => {});
}

// تحميل مقطع واحد: تسجيلك الجديد إن وجد، وإلا الصوت الموجود في اللعبة
async function downloadOne(id, btn) {
  const r = recs.get(id);
  let blob, name;
  try {
    if (r) { blob = r.blob; name = id + '.' + r.ext; }
    else if (inGame.has(id)) { btn.textContent = '⏳'; blob = await (await fetch('audio/voice/' + id + '.mp3')).blob(); name = id + '.mp3'; }
    else return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { showErr('ما قدرنا ننزّل المقطع. تأكد من الإنترنت وجرّب مرة ثانية.'); }
  btn.textContent = '⬇️';
}

function refresh(id) {
  const row = document.querySelector(`[data-id="${id}"]`);
  if (row) {
    const has = recs.has(id), game = inGame.has(id);
    row.classList.toggle('done', has);
    row.querySelector('.play').disabled = !has && !game;
    row.querySelector('.get').disabled = !has && !game;
    row.querySelector('.src').textContent = has ? 'تسجيلك الجديد' : game ? 'الصوت الحالي في اللعبة' : 'ما انسجل بعد';
  }
  $('count').textContent = recs.size + ' من ' + total + ' تسجيل';
  $('dl').disabled = recs.size === 0;
}

let total = 0;
async function init() {
  if (!window.MediaRecorder || !navigator.mediaDevices) showErr('متصفحك ما يدعم التسجيل. جرّب Safari أو Chrome بآخر تحديث.');
  const data = await (await fetch('audio/lines.json', { cache: 'no-cache' })).json();
  try { const m = await (await fetch('audio/voice/manifest.json', { cache: 'no-cache' })).json(); (m.lines || []).forEach(x => inGame.add(x)); } catch (e) { /* */ }
  const list = $('list');
  data.groups.forEach(g => {
    list.insertAdjacentHTML('beforeend', `<h2>${g.title}</h2><div class="hint">${g.hint}</div>`);
    g.lines.forEach(l => {
      total++;
      const row = document.createElement('div');
      row.className = 'line'; row.dataset.id = l.id;
      row.innerHTML = `<div class="txt">${l.new ? '<span class="new">جديد</span> ' : ''}${l.text}<small><span class="src"></span><i>${l.id}</i></small></div>
        <button class="btn get" disabled aria-label="تحميل">⬇️</button><button class="btn play" disabled>▶️</button><button class="btn rec">🎙️</button>`;
      row.querySelector('.rec').onclick = e => toggle(l.id, e.currentTarget);
      row.querySelector('.play').onclick = () => playId(l.id);
      row.querySelector('.get').onclick = e => downloadOne(l.id, e.currentTarget);
      list.appendChild(row);
    });
  });
  data.groups.forEach(g => g.lines.forEach(l => refresh(l.id)));
  await openDb();
  for (const [id, v] of await dbAll()) { if (v && v.blob) { recs.set(id, v); refresh(id); } }
  refresh('');
  $('dl').onclick = download;
}

// ---------- ZIP بسيط (بدون ضغط) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = new Uint8Array(await f.blob.arrayBuffer()), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(h.buffer, name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(c.buffer, name);
    offset += 30 + name.length + data.length;
  }
  const csize = central.reduce((a, b) => a + (b.byteLength || b.length), 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, csize, true); e.setUint32(16, offset, true);
  return new Blob([...parts, ...central, e.buffer], { type: 'application/zip' });
}

async function download() {
  const files = [...recs].map(([id, v]) => ({ name: id + '.' + v.ext, blob: v.blob }));
  const zip = await makeZip(files);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(zip);
  a.download = 'matbakh-voices.zip';
  document.body.appendChild(a); a.click(); a.remove();
}

init();
