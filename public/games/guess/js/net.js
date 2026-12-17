// الاتصال بين التلفزيون والجوالات
// الوضع العادي: WebRTC عن طريق PeerJS (بدون سيرفر خاص)
// وضع ?local=1: BroadcastChannel للتجربة داخل متصفح واحد

const PREFIX = 'aboden-guess-';

function emitter() {
  const h = {};
  return {
    on(ev, fn) { (h[ev] = h[ev] || []).push(fn); },
    fire(ev, ...a) { (h[ev] || []).forEach(fn => { try { fn(...a); } catch (e) { console.error(e); } }); },
  };
}

export const isLocal = () => new URLSearchParams(location.search).has('local');

export function makeCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let s = '';
  for (let i = 0; i < 4; i++) s += L[Math.floor(Math.random() * L.length)];
  return s;
}

// لو مكتبة الاتصال ما تحمّلت من الرابط الأول (حظر أو شبكة) نجرب روابط ثانية
const PEER_SRC = ['https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js'];
export async function ensurePeer() {
  for (const src of PEER_SRC) {
    if (window.Peer) return true;
    await new Promise(res => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = res; document.head.appendChild(s); setTimeout(res, 8000); });
  }
  return !!window.Peer;
}

// ---------------- المضيف (التلفزيون) ----------------
export async function createHost(code) {
  if (!isLocal()) await ensurePeer();
  return isLocal() ? localHost(code) : peerHost(code);
}

function peerHost(code) {
  const em = emitter();
  const conns = new Map();
  return new Promise((resolve, reject) => {
    if (!window.Peer) return reject(new Error('nopeer'));
    const peer = new window.Peer(PREFIX + code, { debug: 0 });
    let opened = false;
    peer.on('open', () => {
      opened = true;
      resolve({
        code,
        on: em.on,
        send(id, msg) { const c = conns.get(id); if (c && c.open) c.send(msg); },
      });
    });
    peer.on('connection', conn => {
      conn.on('data', msg => {
        if (msg && msg.t === 'hello') {
          conn._pid = msg.pid;
          const old = conns.get(msg.pid);
          if (old && old !== conn) try { old.close(); } catch (e) { /* */ }
          conns.set(msg.pid, conn);
          em.fire('connect', msg.pid, msg);
        } else if (conn._pid) {
          em.fire('data', conn._pid, msg);
        }
      });
      conn.on('close', () => {
        if (conn._pid && conns.get(conn._pid) === conn) {
          conns.delete(conn._pid);
          em.fire('close', conn._pid);
        }
      });
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* */ } });
    peer.on('error', err => {
      if (!opened) reject(err);
      else console.warn('peer error', err && err.type);
    });
  });
}

function localHost(code) {
  const em = emitter();
  const bc = new BroadcastChannel(PREFIX + code);
  const known = new Set();
  bc.onmessage = ev => {
    const m = ev.data;
    if (!m || m.to !== 'host') return;
    if (m.data && m.data.t === 'hello') { known.add(m.from); em.fire('connect', m.from, m.data); }
    else if (m.data && m.data.t === 'bye') { known.delete(m.from); em.fire('close', m.from); }
    else if (known.has(m.from)) em.fire('data', m.from, m.data);
  };
  return Promise.resolve({
    code,
    on: em.on,
    send(id, msg) { bc.postMessage({ to: id, from: 'host', data: msg }); },
  });
}

// ---------------- اللاعب (الجوال) ----------------
export async function joinHost(code, pid, name) {
  if (!isLocal()) await ensurePeer();
  return isLocal() ? localClient(code, pid, name) : peerClient(code, pid, name);
}

function peerClient(code, pid, name) {
  const em = emitter();
  let peer, conn, closed = false;
  const api = {
    on: em.on,
    send(msg) { if (conn && conn.open) conn.send(msg); },
    close() { closed = true; try { peer.destroy(); } catch (e) { /* */ } },
  };
  return new Promise((resolve, reject) => {
    if (!window.Peer) return reject(new Error('nopeer'));
    peer = new window.Peer({ debug: 0 });
    let first = true;
    const connect = () => {
      conn = peer.connect(PREFIX + code, { reliable: true });
      const t = setTimeout(() => { if (first) { const er = new Error('timeout'); er.type = 'timeout'; closed = true; try { peer.destroy(); } catch (x) { /* */ } reject(er); } }, 15000);
      conn.on('open', () => {
        clearTimeout(t);
        conn.send({ t: 'hello', pid, name: name });
        if (first) { first = false; resolve(api); } else em.fire('reopen');
      });
      conn.on('data', msg => em.fire('data', msg));
      conn.on('close', () => {
        if (closed) return;
        em.fire('lost');
        setTimeout(() => { if (!closed) connect(); }, 1500);
      });
    };
    peer.on('open', connect);
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* */ } });
    peer.on('error', err => {
      if (first) reject(err);
      else if (err && err.type === 'peer-unavailable') { em.fire('lost'); setTimeout(() => { if (!closed) connect(); }, 2500); }
    });
  });
}

function localClient(code, pid, name) {
  const em = emitter();
  const bc = new BroadcastChannel(PREFIX + code);
  bc.onmessage = ev => { const m = ev.data; if (m && m.to === pid) em.fire('data', m.data); };
  const api = {
    on: em.on,
    send(msg) { bc.postMessage({ to: 'host', from: pid, data: msg }); },
    close() { bc.close(); },
  };
  setTimeout(() => api.send({ t: 'hello', pid, name: name }), 50);
  return Promise.resolve(api);
}
