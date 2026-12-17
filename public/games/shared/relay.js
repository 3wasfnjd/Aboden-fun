// طريق احتياطي للجوالات اللي ما يمشي معها الاتصال المباشر (WebRTC):
// الرسائل تمر عن طريق خادم MQTT عام عبر WebSocket. ما يستخدمه إلا الجوال اللي فشل اتصاله المباشر.
export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const override = () => { try { const r = new URLSearchParams(location.search).get('relay'); return r ? [r] : null; } catch (e) { return null; } };
export const brokers = () => override() || BROKERS;

const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, body) {
  const out = [type]; let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0);
  const u = new Uint8Array(out.length + body.length); u.set(out); u.set(body, out.length); return u;
}

// عميل MQTT 3.1.1 صغير (QoS 0)
export function mqttConnect(url, clientId, timeout = 7000) {
  return new Promise((resolve, reject) => {
    let ws, done = false, buf = new Uint8Array(0), ping = null;
    const subs = new Map(); const closeFns = [];
    const fail = e => { if (!done) { done = true; try { ws.close(); } catch (x) { /* */ } reject(e); } };
    const t = setTimeout(() => fail(new Error('relay-timeout')), timeout);
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { return fail(e); }
    ws.binaryType = 'arraybuffer';
    const api = {
      url,
      sub(topic, fn) { subs.set(topic, fn); let id = 1 + Math.floor(Math.random() * 60000); ws.send(packet(0x82, [id >> 8, id & 255, ...str(topic), 0])); },
      pub(topic, obj) { if (ws.readyState === 1) ws.send(packet(0x30, [...str(topic), ...enc.encode(JSON.stringify(obj))])); },
      onClose(fn) { closeFns.push(fn); },
      close() { clearInterval(ping); try { ws.send(packet(0xE0, [])); ws.close(); } catch (e) { /* */ } },
      get open() { return ws.readyState === 1; },
    };
    ws.onopen = () => {
      const cid = clientId.slice(0, 23);
      ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str(cid)]));
    };
    ws.onerror = () => fail(new Error('relay-error'));
    ws.onclose = () => { clearInterval(ping); if (!done) fail(new Error('relay-closed')); else closeFns.forEach(f => { try { f(); } catch (e) { /* */ } }); };
    ws.onmessage = ev => {
      const chunk = new Uint8Array(ev.data); const nb = new Uint8Array(buf.length + chunk.length); nb.set(buf); nb.set(chunk, buf.length); buf = nb;
      for (;;) {
        if (buf.length < 2) return;
        let mul = 1, len = 0, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while (b & 128);
        if (buf.length < i + len) return;
        const h = buf[0], type = h >> 4, body = buf.slice(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) { // CONNACK
          if (body[1] !== 0) return fail(new Error('relay-refused'));
          done = true; clearTimeout(t);
          ping = setInterval(() => { try { ws.send(packet(0xC0, [])); } catch (e) { /* */ } }, 25000);
          resolve(api);
        } else if (type === 3) { // PUBLISH
          const tl = (body[0] << 8) | body[1]; const topic = dec.decode(body.subarray(2, 2 + tl));
          let p = 2 + tl; if ((h >> 1) & 3) p += 2;
          const fn = subs.get(topic);
          if (fn) { try { fn(JSON.parse(dec.decode(body.subarray(p)))); } catch (e) { /* */ } }
        }
      }
    };
  });
}
