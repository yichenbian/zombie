// 两个人玩的中转，放在 Cloudflare 上（免费）。两台设备直接连不上时（比如学校的 Wi-Fi），游戏数据从这里过
// 每个房间号码是一个 Durable Object。没人说话时它会睡着，不算用量。发布：npm run relay:deploy
import { DurableObject } from 'cloudflare:workers';
import { ask, enter, hear, leave } from './room.mjs';

// 只给自己的游戏用：网站上的，还有在自己电脑上打开的
const OURS = /^(https:\/\/yichenbian\.github\.io|https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?|null)$/;

export default {
  fetch(req, env) {
    const q = ask(req.url);
    if (!q || req.headers.get('upgrade') !== 'websocket') return new Response('zombie-tag relay', { status: q ? 426 : 404 });
    if (!OURS.test(req.headers.get('origin') || '')) return new Response('no', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName(q.code), { locationHint: 'oc' }).fetch(req);   // oc：放在大洋洲，离奥克兰近
  }
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.seats = new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));   // 等人时保持连接，不用叫醒房间
  }
  // 睡醒以后内存是空的：谁是谁，写在每个连接自己身上
  seat(ws) {
    let s = this.seats.get(ws);
    if (!s) {
      const a = ws.deserializeAttachment() || {}; let out = !!a.out;
      s = { role: a.role, id: a.id, send: d => ws.send(d), close: (c, why) => ws.close(c, why), get out() { return out; }, set out(v) { out = v; try { ws.serializeAttachment({ role: a.role, id: a.id, out: v }); } catch (e) {} } };
      this.seats.set(ws, s);
    }
    return s;
  }
  all() { return this.ctx.getWebSockets().map(ws => this.seat(ws)); }
  fetch(req) {
    const q = ask(req.url), [mine, ws] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ws); ws.serializeAttachment({ role: q.role, id: q.id });
    enter(this.all(), this.seat(ws)); return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, data) { hear(this.all(), this.seat(ws), data); }
  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  bye(ws) { leave(this.all(), this.seat(ws)); this.seats.delete(ws); try { ws.close(); } catch (e) {} }
}
