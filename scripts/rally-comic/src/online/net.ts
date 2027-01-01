/**
 * الاتصال بين الجوالات: واحد يفتح الغرفة والباقي يتصلون به.
 *   العادي: WebRTC مباشر عن طريق PeerJS. واللي ما يمشي معه المباشر يمر من relay.ts.
 *   ?local=1: داخل متصفح واحد بدون شبكة، و ?relayonly=1&relay=ws://… يجرب الطريق الاحتياطي وحده، و ?peer=host:port خادم تعارف محلي. للفحص.
 */
import { brokers, mqtt, type Mqtt } from './relay';

const PREFIX = 'aboden-ezbin-', TOPIC = (code: string) => 'aboden/' + PREFIX + code, ask = (k: string) => new URLSearchParams(location.search).has(k);
export type Msg = { t: string; [k: string]: any };
/** صاحب الغرفة */
export interface Host { readonly code: string; /** كم لاعب عنده الآن، لمن يسأل قبل ما يدخل */ count(): number; /** وصل لاعب (أو رجع) */ onJoin(id: string, m: Msg): void; onMsg(id: string, m: Msg): void; onLeave(id: string): void; send(id: string, m: Msg): void; /** يمر من الطريق الاحتياطي: نخفف عليه */ slow(id: string): boolean; close(): void }
/** لاعب عنده */
export interface Guest { onMsg(m: Msg): void; /** انقطع ويحاول يرجع، ثم رجع */ onLost(): void; onBack(): void; send(m: Msg): void; close(): void; readonly slow: boolean }
export class NetError extends Error { constructor(readonly why: 'code' | 'net') { super(why); } }

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', nothing = () => {};
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
/** ?peer=localhost:9000 خادم تعارف محلي للفحص */ const server = () => { const q = new URLSearchParams(location.search).get('peer'); if (!q) return { debug: 0 }; const [host, port] = q.split(':'); return { debug: 1, host, port: +port, path: '/', secure: false, config: { iceServers: [] } }; };
const peerjs = async () => (await import('peerjs')).Peer;

// ---------------------------------------------------------------- صاحب الغرفة
export async function openRoom(): Promise<Host> {
  for (let n = 0; ; n++) try { return await host(newCode()); } catch (e) { if ((e as { type?: string }).type !== 'unavailable-id' || n > 3) throw new NetError('net'); }
}
export async function host(code: string): Promise<Host> {
  type Way = { send(m: Msg): void; slow: boolean; close(): void }; const ways = new Map<string, Way>(), ends: (() => void)[] = []; let closed = false;
  const api: Host = { code, count: () => 1, onJoin: nothing, onMsg: nothing, onLeave: nothing, send: (id, m) => ways.get(id)?.send(m), slow: id => !!ways.get(id)?.slow, close() { closed = true; for (const f of ends) f(); } };
  const take = (id: string, w: Way, m: Msg) => { const old = ways.get(id); if (old && old !== w) { if (w.slow && !old.slow) return; old.close(); } ways.set(id, w); api.onJoin(id, m); }, drop = (id: string, w: Way) => { if (ways.get(id) === w) { ways.delete(id); api.onLeave(id); } };

  if (ask('local')) { const bc = new BroadcastChannel(PREFIX + code), seen = new Map<string, Way>(); ends.push(() => bc.close()); bc.onmessage = ({ data: q }) => { if (q.to !== 'host') return; const m = q.m as Msg, id = q.from as string; if (m.t === 'peek') { bc.postMessage({ to: id, m: { t: 'count', n: api.count() } }); return; } let w = seen.get(id); if (m.t === 'hello') { if (!w) { w = { slow: false, close: nothing, send: m => bc.postMessage({ to: id, m }) }; seen.set(id, w); } take(id, w, m); } else if (!w) return; else if (m.t === 'bye') { seen.delete(id); drop(id, w); } else api.onMsg(id, m); }; }

  // الطريق الاحتياطي: نسمع على كل الخوادم، واللاعب يختار اللي يشتغل عنده
  let heard = 0; const relayed = new Map<string, { way: Way; last: number; line: Mqtt }>();
  if (!ask('local') || ask('relay')) {
    const listen = async (url: string): Promise<void> => {
      if (closed) return; try {
        const line = await mqtt(url, 'h' + code + Math.random().toString(36).slice(2, 8)); if (closed) { line.close(); return; } heard++; ends.push(() => line.close());
        line.sub(TOPIC(code) + '/up', (q: { f?: string; d?: Msg }) => { if (!q?.f || !q.d) return; const id = String(q.f); let r = relayed.get(id); if (q.d.t === 'hello') { if (!r || r.line !== line) { r = { last: 0, line, way: { slow: true, close: () => relayed.delete(id), send: m => line.pub(`${TOPIC(code)}/dn/${id}`, m) } }; relayed.set(id, r); } r.last = Date.now(); take(id, r.way, q.d); } else if (r) { r.last = Date.now(); if (ways.get(id) === r.way) { if (q.d.t === 'bye') { relayed.delete(id); drop(id, r.way); } else api.onMsg(id, q.d); } } });
        line.onClose(() => { heard--; if (!closed) setTimeout(() => void listen(url), 3000); });
      } catch { if (!closed) setTimeout(() => void listen(url), 15000); }
    };
    const first = brokers().map(u => listen(u)); const watch = setInterval(() => { for (const [id, r] of relayed) if (Date.now() - r.last > 14000) { relayed.delete(id); drop(id, r.way); } }, 2000); ends.push(() => clearInterval(watch));
    if (ask('relayonly')) await Promise.all(first);
  }
  if (ask('local') || ask('relayonly')) return api;

  const Peer = await peerjs().catch(() => null), direct = Peer && new Promise<void>((ok, no) => {
    const p = new Peer(PREFIX + code, server()); let open = false; ends.push(() => p.destroy()); p.on('open', () => { open = true; ok(); }); p.on('disconnected', () => { setTimeout(() => { if (!closed && !p.destroyed && p.disconnected) try { p.reconnect(); } catch { /* ينعاد بعدين */ } }, 3000) }); p.on('error', e => { if (!open) no(e); else console.warn('peer', e.type); });
    p.on('connection', c => { let id = ''; const w: Way = { slow: false, close: () => c.close(), send: m => { if (c.open) void c.send(m); } }; c.on('data', q => { const m = q as Msg; if (m?.t === 'peek') { void c.send({ t: 'count', n: api.count() }); return; } if (m?.t === 'hello') { id = String(m.pid); take(id, w, m); } else if (id && m?.t && ways.get(id) === w) api.onMsg(id, m); }); c.on('close', () => { if (id) drop(id, w); }); });
  });
  try { if (!direct) throw new Error('no peerjs'); await Promise.race([direct, new Promise((_, no) => setTimeout(() => no(new Error('late')), 12000))]); } catch (e) { if ((e as { type?: string }).type === 'unavailable-id' || !heard) { api.close(); throw e; } }
  return api;
}

// ---------------------------------------------------------------- الغرف العامة: رموز ثابتة يعرفها الكل، وما تنكتب باليد
/** رقم النسخة داخل الرمز: لو تغيرت الرسايل ما يختلط القديم بالجديد */
export const PUBLIC = ['LIVE1A', 'LIVE1B', 'LIVE1C', 'LIVE1D', 'LIVE1E', 'LIVE1F'];
/** يسأل كل الغرف العامة مرة وحدة: كم فيها؟ n = عدد اللاعبين، ٠ = ما فيها أحد، −١ = ما ردت */
export async function peekPublic(wait = 3200): Promise<{ code: string; n: number }[]> {
  const L = PUBLIC.map(code => ({ code, n: -1 }));
  if (ask('local')) { await Promise.all(L.map(q => new Promise<void>(ok => { const bc = new BroadcastChannel(PREFIX + q.code), me = 'peek' + Math.random(); bc.onmessage = ({ data: d }) => { if (d.to === me && d.m.t === 'count') { q.n = d.m.n; bc.close(); ok(); } }; bc.postMessage({ to: 'host', from: me, m: { t: 'peek' } }); setTimeout(() => { if (q.n < 0) { q.n = 0; bc.close(); } ok(); }, 500); }))); return L; }
  if (ask('relayonly')) throw new NetError('net'); const Peer = await peerjs();
  return new Promise((ok, no) => {
    const p = new Peer(server()); let over = false, open = false; const end = () => { if (over) return; over = true; clearTimeout(late); setTimeout(() => p.destroy(), 100); if (open) ok(L); else no(new NetError('net')); }, late = setTimeout(end, wait + 5000), check = () => { if (L.every(q => q.n >= 0)) end(); };
    p.on('open', () => { if (open) return; open = true; clearTimeout(late); setTimeout(end, wait); for (const q of L) { const c = p.connect(PREFIX + q.code, { reliable: true }); c.on('open', () => void c.send({ t: 'peek' })); c.on('data', m => { const d = m as Msg; if (d?.t === 'count') { q.n = Math.max(1, Number(d.n) | 0); c.close(); check(); /* لقينا ناس: مهلة قصيرة للباقي */ if (q.n < 8) setTimeout(end, 500); } }); } });
    p.on('error', e => { if (e.type === 'peer-unavailable') { const q = L.find(x => e.message.includes(PREFIX + x.code)); if (q && q.n < 0) { q.n = 0; check(); } } else if (!open) end(); });
  });
}

// ---------------------------------------------------------------- لاعب
export async function joinRoom(code: string, pid: string, hello: () => Msg, /** رمز محجوز ما رد علينا: ما نطول عليه */ quick = false): Promise<Guest> {
  const hi = () => ({ ...hello(), t: 'hello', pid }) as Msg;
  if (ask('local') && !ask('relayonly')) return local(code, pid, hi); if (ask('relayonly')) return relayed(code, pid, hi, brokers(), 6000);
  try { return await direct(code, hi, quick ? 5000 : 13000); } catch (e) { const no = (e as { type?: string }).type === 'peer-unavailable'; try { return await relayed(code, pid, hi, no || quick ? brokers().slice(0, 1) : brokers(), no || quick ? 3500 : 6000); } catch { throw new NetError(no ? 'code' : 'net'); } }
}
const blank = (slow: boolean): Guest => ({ onMsg: nothing, onLost: nothing, onBack: nothing, send: nothing, close: nothing, slow });
function local(code: string, pid: string, hi: () => Msg): Promise<Guest> {
  const bc = new BroadcastChannel(PREFIX + code), g = blank(false); g.send = m => bc.postMessage({ to: 'host', from: pid, m }); g.close = () => { g.send({ t: 'bye' }); bc.close(); }; addEventListener('pagehide', () => { try { g.send({ t: 'bye' }); } catch { /* مقفل */ } });
  return new Promise((ok, no) => { const late = setTimeout(() => { bc.close(); no(new NetError('code')); }, 2500); bc.onmessage = ({ data: q }) => { if (q.to !== pid) return; clearTimeout(late); ok(g); queueMicrotask(() => g.onMsg(q.m)); }; g.send(hi()); });
}
async function direct(code: string, hi: () => Msg, wait: number): Promise<Guest> {
  const Peer = await peerjs(); return new Promise((ok, no) => {
    const g = blank(false), p = new Peer(server()); let first = true, closed = false, c: ReturnType<typeof p.connect> | null = null; const fail = (e: unknown) => { if (!first) return; first = false; closed = true; p.destroy(); no(e); }, late = setTimeout(() => fail(new Error('late')), wait);
    g.send = m => { if (c?.open) void c.send(m); }; g.close = () => { closed = true; g.send({ t: 'bye' }); setTimeout(() => p.destroy(), 200); };
    const again = () => { if (!closed) setTimeout(dial, 1500); }, dial = () => { if (closed) return; const q = c = p.connect(PREFIX + code, { reliable: false }); q.on('open', () => { if (q !== c) return; void q.send(hi()); if (first) { first = false; clearTimeout(late); ok(g); } else g.onBack(); }); q.on('data', m => { if (q === c) g.onMsg(m as Msg); }); q.on('close', () => { if (q === c && !closed) { g.onLost(); again(); } }); };
    let dialed = false; p.on('open', () => { if (!dialed) { dialed = true; dial(); } }); p.on('disconnected', () => { setTimeout(() => { if (!closed && !p.destroyed && p.disconnected) try { p.reconnect(); } catch { /* ينعاد */ } }, 3000) }); p.on('error', e => { if (first) { clearTimeout(late); fail(e); } else if (e.type === 'peer-unavailable') { g.onLost(); setTimeout(again, 1000); } });
  });
}
async function relayed(code: string, pid: string, hi: () => Msg, urls: string[], wait: number): Promise<Guest> {
  const g = blank(true); let line: Mqtt | null = null, closed = false; g.send = d => { if (line?.open) line.pub(TOPIC(code) + '/up', { f: pid, d }); };
  const attach = async (): Promise<boolean> => { for (const u of urls) { let c: Mqtt; try { c = await mqtt(u, 'p' + pid + Math.random().toString(36).slice(2, 6)); } catch { continue; } const got = await new Promise<boolean>(ok => { const late = setTimeout(() => ok(false), wait); c.sub(`${TOPIC(code)}/dn/${pid}`, m => { clearTimeout(late); if (!line) { line = c; ok(true); } queueMicrotask(() => g.onMsg(m)); }); c.pub(TOPIC(code) + '/up', { f: pid, d: hi() }); }); if (!got) { c.close(); continue; } c.onClose(() => { if (closed) return; line = null; g.onLost(); const back = () => setTimeout(async () => { if (closed) return; if (await attach()) g.onBack(); else back(); }, 1500); back(); }); return true; } return false; };
  if (!await attach()) throw new NetError('code'); const keep = setInterval(() => g.send(hi()), 4500); g.close = () => { closed = true; clearInterval(keep); g.send({ t: 'bye' }); line?.close(); }; return g;
}
