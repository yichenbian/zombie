// 两个人玩的测试用，这样测试不用上网：自己电脑上的“介绍服务器”，照着 PeerJS 的公共服务器做的；
// 还有中转（/room/…），规则和 Cloudflare 上的是同一份：relay/room.mjs
const crypto = require('crypto'), room = require('../../relay/room.mjs');

function frame(data) {   // 文字，或者一串字节
  const d = Buffer.from(data), n = d.length, op = typeof data === 'string' ? 0x81 : 0x82;
  const head = n < 126 ? Buffer.from([op, n]) : n < 65536 ? Buffer.from([op, 126, n >> 8, n & 255]) : null;
  if (!head) throw new Error('太长了'); return Buffer.concat([head, d]);
}
// 一段一段收，拼成完整的一条再交出去
function reader(onText, onClose) {
  let buf = Buffer.alloc(0);
  return chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      let n = buf[1] & 127, i = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); i = 10; }
      if (buf.length < i + 4 + n) return;
      const mask = buf.subarray(i, i + 4), d = Buffer.from(buf.subarray(i + 4, i + 4 + n)), op = buf[0] & 15; buf = buf.subarray(i + 4 + n);
      for (let k = 0; k < n; k++) d[k] ^= mask[k & 3];
      if (op === 8) return onClose(); if (op === 1) onText(String(d)); if (op === 2) onText(d);
    }
  };
}
function introduce(server) {
  const here = new Map(), rooms = new Map();   // 名字 → { socket, token }；号码 → 中转里的连接
  const on = {
    extra(req, res, url) { if (!/^\/peerjs\/id$/.test(url.pathname)) return false; res.setHeader('access-control-allow-origin', '*'); res.end(crypto.randomUUID()); return true; },
    upgrade(req, socket) {
      const q = new URL(req.url, 'http://x').searchParams, id = q.get('id'), token = q.get('token');
      socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
      if (req.url.startsWith('/room/')) return relay(req, socket);
      const say = (s, m) => { if (!s.destroyed) s.write(frame(JSON.stringify(m))); }, old = here.get(id);
      if (old && old.token !== token) { say(socket, { type: 'ID-TAKEN', payload: { msg: 'ID is taken' } }); return socket.end(); }
      here.set(id, { socket, token }); say(socket, { type: 'OPEN' });
      const gone = () => { if (here.get(id) && here.get(id).socket === socket) here.delete(id); socket.destroy(); };
      socket.on('data', reader(t => {
        const m = JSON.parse(t); if (m.type === 'HEARTBEAT') return;
        const to = here.get(m.dst); if (to) say(to.socket, { ...m, src: id }); else if (m.type === 'OFFER') say(socket, { type: 'EXPIRE', src: m.dst, dst: id });
      }, gone)).on('close', gone).on('error', gone);
    }
  };
  function relay(req, socket) {
    const q = room.ask('http://x' + req.url); if (!q) return socket.destroy();
    if (!rooms.has(q.code)) rooms.set(q.code, []);
    const all = rooms.get(q.code), s = { ...q, send: d => { if (!socket.destroyed) socket.write(frame(d)); }, close: () => socket.end(Buffer.from([0x88, 0])) };
    const gone = () => { if (all.includes(s)) { all.splice(all.indexOf(s), 1); room.leave(all, s); } socket.destroy(); };
    socket.on('data', reader(d => d === 'ping' ? s.send('pong') : room.hear(all, s, d), gone)).on('close', gone).on('error', gone);
    all.push(s); room.enter(all, s);
  }
  server.on('upgrade', on.upgrade); return on;
}
module.exports = { introduce };
