// الاتصال بين التلفزيون والجوالات
// الوضع العادي: WebRTC عن طريق PeerJS (بدون سيرفر خاص)
// وضع ?local=1: BroadcastChannel للتجربة داخل متصفح واحد

import { mqttConnect, brokers } from '../../shared/relay.js';

const PREFIX = 'aboden-clashwall-';

const TOPIC = code => 'aboden/' + PREFIX + code;

// التلفزيون يسمع جوالات الطريق الاحتياطي (ما يتأثر بها أحد غيرهم)
function relayHost(code, em, directOpen) {
  const map = new Map();
  return {
    start() {
      brokers().forEach((url, i) => setTimeout(() => {
        const open = () => mqttConnect(url, 'tv' + code + Math.random().toString(36).slice(2, 8)).then(client => {
          client.sub(TOPIC(code) + '/up', m => {
            if (!m || !m.f) return;
            const pid = String(m.f), d = m.d, now = Date.now();
            if (d && d.t === 'hello') {
              const had = map.get(pid);
              map.set(pid, { client, last: now });
              if (!had && !directOpen(pid)) em.fire('connect', pid, d);
              if (had && had.client !== client) had.client = client;
            } else if (map.has(pid)) { map.get(pid).last = now; em.fire('data', pid, d); }
          });
          client.onClose(() => setTimeout(open, 3000));
        }).catch(() => setTimeout(open, 15000));
        open();
      }, i * 400));
      setInterval(() => {
        const now = Date.now();
        map.forEach((r, pid) => { if (now - r.last > 12000) { map.delete(pid); if (!directOpen(pid)) em.fire('close', pid); } });
      }, 2000);
    },
    send(id, msg) { const r = map.get(id); if (r && r.client.open) { r.client.pub(TOPIC(code) + '/dn/' + id, msg); return true; } return false; },
  };
}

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
async function createHost0(code) {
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
        send(id, msg) {
          const c = conns.get(id);
          if (c && c.open) return c.send(msg);
          relays.send(id, msg);
        },
      });
      startRelays();
    });
    const relays = relayHost(code, em, pid => !!(conns.get(pid) && conns.get(pid).open));
    const startRelays = () => relays.start();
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
  const relays = new URLSearchParams(location.search).has('relay') ? relayHost(code, em, pid => known.has(pid)) : null;
  if (relays) relays.start();
  return Promise.resolve({
    code,
    on: em.on,
    send(id, msg) { if (relays && relays.send(id, msg)) return; bc.postMessage({ to: id, from: 'host', data: msg }); },
  });
}

// ---------------- «العب هنا»: لاعب على نفس الجهاز ----------------
export async function createHost(code) {
  const host = await createHost0(code);
  const remote = new Set();
  host.on('connect', id => remote.add(id));
  host.on('close', id => remote.delete(id));
  let here = null;
  if (!isLocal()) {
    here = new Set();
    const handlers = {}, on0 = host.on, send0 = host.send;
    const fire = (ev, ...a) => (handlers[ev] || []).forEach(fn => { try { fn(...a); } catch (e) { console.error(e); } });
    host.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); on0(ev, fn); };
    const bc = new BroadcastChannel(PREFIX + code);
    bc.onmessage = ev => {
      const m = ev.data;
      if (!m || m.to !== 'host') return;
      if (m.data && m.data.t === 'hello') { here.add(m.from); fire('connect', m.from, m.data); }
      else if (m.data && m.data.t === 'bye') { here.delete(m.from); fire('close', m.from); }
      else if (here.has(m.from)) fire('data', m.from, m.data);
    };
    host.send = (id, msg) => here.has(id) ? bc.postMessage({ to: id, from: 'host', data: msg }) : send0(id, msg);
  }
  import('../../shared/playhere.js?v=5').then(m => m.playHere(code, { remoteCount: () => remote.size })).catch(() => {});
  return host;
}

// ---------------- اللاعب (الجوال) ----------------
export async function joinHost(code, pid, name) {
  if (new URLSearchParams(location.search).has('here')) return localClient(code, pid, name);
  if (isLocal() && !new URLSearchParams(location.search).has('relay')) return localClient(code, pid, name);
  if (new URLSearchParams(location.search).has('relayonly')) return relayClient(code, pid, name);
  await ensurePeer();
  try { return await peerClient(code, pid, name); }
  catch (e) {
    // الاتصال المباشر ما مشى (غالباً إعداد خصوصية بالجوال) → الطريق الاحتياطي
    if (e && (e.type === 'timeout' || /webrtc|browser|negotiation/.test(e.type || ''))) return relayClient(code, pid, name);
    throw e;
  }
}

async function relayClient(code, pid, name) {
  const em = emitter();
  let client = null, closed = false, keep = null;
  const up = d => { if (client && client.open) client.pub(TOPIC(code) + '/up', { f: pid, d }); };
  const api = { on: em.on, send(msg) { up(msg); }, close() { closed = true; clearInterval(keep); if (client) client.close(); }, relay: true };
  const attach = async () => {
    for (const url of brokers()) {
      let c;
      try { c = await mqttConnect(url, 'p' + pid + Math.random().toString(36).slice(2, 6)); } catch (e) { continue; }
      const got = await new Promise(res => {
        const t = setTimeout(() => res(false), 6000);
        c.sub(TOPIC(code) + '/dn/' + pid, msg => { clearTimeout(t); res(true); em.fire('data', msg); });
        c.pub(TOPIC(code) + '/up', { f: pid, d: { t: 'hello', pid, name } });
      });
      if (got) {
        client = c;
        c.onClose(() => { if (closed) return; em.fire('lost'); client = null; setTimeout(async () => { if (!closed && await attach()) em.fire('reopen'); }, 1500); });
        return true;
      }
      c.close();
    }
    return false;
  };
  if (!(await attach())) { const er = new Error('relay'); er.type = 'relay'; throw er; }
  keep = setInterval(() => up({ t: 'hello', pid, name }), 4000);
  return api;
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
      const t = setTimeout(() => { if (first) { const er = new Error('timeout'); er.type = 'timeout'; closed = true; try { peer.destroy(); } catch (x) { /* */ } reject(er); } }, 10000);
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
  addEventListener('pagehide', () => api.send({ t: 'bye' }));
  return Promise.resolve(api);
}
