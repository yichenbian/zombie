// 中转的规则：一个房间最多两个人，host 开房间，guest 加入。一个人说的话，原样交给另一个人，不看也不存。
// Cloudflare（worker.mjs）和测试用的服务器（tests/lib/introduce.js）用的是同一份。
// all：房间里所有的连接；每个连接 s 有 role、id、out（已经请出去了）、send(话)、close(号码, 原因)
// 中转自己说的话都是 {"relay":…}：ok 进来了，guest 有人来了，gone 对方走了，none 没有这个房间，full 满了，taken 号码有人用了
export const MAX = 16384, RATE = 120;   // 一句话最多多少字节；平均一秒最多几句（游戏只要 20 到 30 句）

const say = (s, relay, more) => { try { s.send(JSON.stringify({ relay, ...more })); } catch (e) {} };
const find = (all, role, not) => all.find(s => s !== not && s.role === role && !s.out);
function kick(s, why) { say(s, why); s.out = true; try { s.close(4000, why); } catch (e) {} }

export function enter(all, s) {
  const old = find(all, s.role, s), host = s.role === 'host';
  if (old && old.id !== s.id) return kick(s, host ? 'taken' : 'full');
  if (old) { leave(all, old); kick(old, 'again'); }   // 同一个人断了又连回来
  if (host) return say(s, 'ok');
  const h = find(all, 'host'); if (!h) return kick(s, 'none');
  say(s, 'ok'); say(h, 'guest', { id: s.id });
}
export function hear(all, s, data) {
  if (s.out) return;
  if ((data.length ?? data.byteLength) > MAX) { leave(all, s); return kick(s, 'big'); }
  const now = Date.now(); if (!(now - s.since < 10000)) { s.since = now; s.count = 0; }
  if (++s.count > RATE * 10) { leave(all, s); return kick(s, 'fast'); }
  if (typeof data === 'string' && data.startsWith('{"relay"')) {   // 只有开房间的人能请人出去
    if (s.role === 'host' && data === '{"relay":"drop"}') { const g = find(all, 'guest'); if (g) kick(g, 'gone'); }
    return;
  }
  const to = find(all, s.role === 'host' ? 'guest' : 'host'); if (to) try { to.send(data); } catch (e) {}
}
export function leave(all, s) {
  if (s.out) return; s.out = true;
  if (s.role === 'host') { const g = find(all, 'guest'); if (g) kick(g, 'gone'); } else { const h = find(all, 'host'); if (h) say(h, 'gone'); }
}
// 网址要是 /room/1234?role=host&id=记号，不对就返回 null
export function ask(url) {
  const u = new URL(url), code = (u.pathname.match(/^\/room\/(\d{4})$/) || [])[1], role = u.searchParams.get('role'), id = u.searchParams.get('id') || '';
  return code && (role === 'host' || role === 'guest') && /^\w{1,20}$/.test(id) ? { code, role, id } : null;
}
