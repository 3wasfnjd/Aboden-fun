// وسيط MQTT صغير عبر WebSocket لاختبار الطريق الاحتياطي محلياً (بدون إنترنت)
import http from 'node:http';
import crypto from 'node:crypto';
const PORT = +process.argv[2] || 8899;
const clients = new Set();
function frame(buf) {
  const n = buf.length; let head;
  if (n < 126) head = Buffer.from([0x82, n]);
  else if (n < 65536) { head = Buffer.alloc(4); head[0] = 0x82; head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x82; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([head, buf]);
}
function mqtt(type, body) {
  const out = [type]; let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0);
  return Buffer.concat([Buffer.from(out), body]);
}
const srv = http.createServer((q, r) => { r.writeHead(404); r.end(); });
srv.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key'];
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\nSec-WebSocket-Protocol: mqtt\r\n\r\n');
  const c = { sock, subs: new Set(), wsbuf: Buffer.alloc(0), mbuf: Buffer.alloc(0) };
  clients.add(c);
  const send = b => { try { sock.write(frame(b)); } catch (e) { /* */ } };
  sock.on('data', d => {
    c.wsbuf = Buffer.concat([c.wsbuf, d]);
    for (;;) {
      const b = c.wsbuf; if (b.length < 2) break;
      const op = b[0] & 15, masked = b[1] & 128; let len = b[1] & 127, off = 2;
      if (len === 126) { if (b.length < 4) break; len = b.readUInt16BE(2); off = 4; } else if (len === 127) { if (b.length < 10) break; len = Number(b.readBigUInt64BE(2)); off = 10; }
      const mo = off; if (masked) off += 4; if (b.length < off + len) break;
      let pl = Buffer.from(b.subarray(off, off + len)); if (masked) for (let i = 0; i < pl.length; i++) pl[i] ^= b[mo + (i & 3)];
      c.wsbuf = b.subarray(off + len);
      if (op === 8) { sock.end(); return; }
      if (op !== 2 && op !== 0) continue;
      c.mbuf = Buffer.concat([c.mbuf, pl]);
      for (;;) {
        const m = c.mbuf; if (m.length < 2) break;
        let mul = 1, L = 0, i = 1, x; do { if (i >= m.length) return; x = m[i++]; L += (x & 127) * mul; mul *= 128; } while (x & 128);
        if (m.length < i + L) break;
        const type = m[0] >> 4, body = m.subarray(i, i + L); c.mbuf = m.subarray(i + L);
        if (type === 1) send(mqtt(0x20, Buffer.from([0, 0])));
        else if (type === 8) { const tl = body.readUInt16BE(2); c.subs.add(body.subarray(4, 4 + tl).toString()); send(mqtt(0x90, Buffer.from([body[0], body[1], 0]))); }
        else if (type === 3) { const tl = body.readUInt16BE(0); const topic = body.subarray(2, 2 + tl).toString(); const whole = mqtt(0x30, Buffer.from(body)); for (const o of clients) if (o.subs.has(topic)) { try { o.sock.write(frame(whole)); } catch (e) { /* */ } } }
        else if (type === 12) send(mqtt(0xD0, Buffer.alloc(0)));
      }
    }
  });
  sock.on('close', () => clients.delete(c)); sock.on('error', () => clients.delete(c));
});
srv.listen(PORT, () => console.log('broker on', PORT));
