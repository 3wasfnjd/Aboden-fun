/** طريق احتياطي للجوالات اللي ما يمشي معها الاتصال المباشر: الرسائل تمر عن طريق خادم MQTT عام. نفس games/shared/relay.js */
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
export const brokers = (): string[] => { const r = new URLSearchParams(location.search).get('relay'); return r ? [r] : BROKERS; };
export interface Mqtt { sub(topic: string, f: (m: any) => void): void; pub(topic: string, m: unknown): void; onClose(f: () => void): void; close(): void; readonly open: boolean }

const enc = new TextEncoder(), dec = new TextDecoder(), str = (s: string) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type: number, body: ArrayLike<number>) {
  const out = [type]; let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0);
  const u = new Uint8Array(out.length + body.length); u.set(out); u.set(body, out.length); return u;
}

/** عميل MQTT 3.1.1 صغير (QoS 0) */
export function mqtt(url: string, id: string, timeout = 7000): Promise<Mqtt> {
  return new Promise((resolve, reject) => {
    let ws: WebSocket, done = false, buf = new Uint8Array(0), ping = 0; const subs = new Map<string, (m: any) => void>(), closed: (() => void)[] = [];
    const fail = (e: unknown) => { if (done) return; done = true; clearTimeout(late); try { ws?.close(); } catch { /* مقفل */ } reject(e); }, late = setTimeout(() => fail(new Error('relay timeout')), timeout);
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { fail(e); return; } ws.binaryType = 'arraybuffer';
    const api: Mqtt = {
      sub(topic, f) { subs.set(topic, f); const k = 1 + Math.floor(Math.random() * 60000); ws.send(packet(0x82, [k >> 8, k & 255, ...str(topic), 0])); },
      pub(topic, m) { if (ws.readyState === 1) ws.send(packet(0x30, [...str(topic), ...enc.encode(JSON.stringify(m))])); },
      onClose(f) { closed.push(f); }, close() { clearInterval(ping); try { ws.send(packet(0xE0, [])); ws.close(); } catch { /* مقفل */ } }, get open() { return ws.readyState === 1; },
    };
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str(id.slice(0, 23))])); ws.onerror = () => fail(new Error('relay error'));
    ws.onclose = () => { clearInterval(ping); if (!done) fail(new Error('relay closed')); else closed.forEach(f => f()); };
    ws.onmessage = ev => {
      const more = new Uint8Array(ev.data as ArrayBuffer), all = new Uint8Array(buf.length + more.length); all.set(buf); all.set(more, buf.length); buf = all;
      for (;;) {
        if (buf.length < 2) return; let mul = 1, len = 0, i = 1, b; do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while (b & 128); if (buf.length < i + len) return;
        const h = buf[0], body = buf.slice(i, i + len); buf = buf.slice(i + len);
        if (h >> 4 === 2) { if (body[1]) { fail(new Error('relay refused')); return; } done = true; clearTimeout(late); ping = window.setInterval(() => { try { ws.send(packet(0xC0, [])); } catch { /* مقفل */ } }, 25000); resolve(api); }
        else if (h >> 4 === 3) { const n = body[0] << 8 | body[1], f = subs.get(dec.decode(body.subarray(2, 2 + n))); if (f) try { f(JSON.parse(dec.decode(body.subarray(2 + n + ((h >> 1) & 3 ? 2 : 0))))); } catch (e) { console.warn(e); } }
      }
    };
  });
}
