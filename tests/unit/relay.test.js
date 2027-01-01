// 中转的规则：谁能进房间，话传给谁。Cloudflare 上的和测试用的是同一份 relay/room.mjs
const { test } = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const { ROOT } = require('../lib/sim.js'), { ask, enter, hear, leave, MAX, RATE } = require(path.join(ROOT, 'relay/room.mjs'));

function room() {
  const all = [];
  return { all, come(role, id) { const s = { role, id, got: [], shut: '', send(d) { s.got.push(d); }, close(n, why) { s.shut = why; } }; all.push(s); enter(all, s); return s; } };
}
const says = s => s.got.filter(d => typeof d === 'string' && d.startsWith('{"relay"')).map(d => JSON.parse(d).relay);

test('一个说，另一个听到，原样不变', () => {
  const r = room(), a = r.come('host', 'a'), b = r.come('guest', 'b'); assert.deepEqual([says(a), says(b)], [['ok', 'guest'], ['ok']]); assert.equal(JSON.parse(a.got[1]).id, 'b');
  const buf = new Uint8Array([1, 2, 3]).buffer; hear(r.all, a, buf); hear(r.all, b, '{"t":"hi"}'); assert.equal(b.got.at(-1), buf); assert.equal(a.got.at(-1), '{"t":"hi"}');
  assert.ok(!a.got.includes(buf), '自己不该听到自己的话');
});
test('没有房间、满了、号码有人用，都进不来，也不影响里面的人', () => {
  const r = room(), x = r.come('guest', 'x'); assert.equal(x.shut, 'none');
  const a = r.come('host', 'a'), b = r.come('guest', 'b'), c = r.come('guest', 'c'), d = r.come('host', 'd'); assert.deepEqual([c.shut, d.shut, a.shut, b.shut], ['full', 'taken', '', '']);
  const n = a.got.length; hear(r.all, c, 'x'); hear(r.all, x, 'x'); leave(r.all, c); leave(r.all, d); assert.equal(a.got.length, n); hear(r.all, b, '好'); assert.equal(a.got.at(-1), '好');
});
test('同一个人断了再回来，换成新的连接', () => {
  const r = room(), a = r.come('host', 'a'), b = r.come('guest', 'b'), b2 = r.come('guest', 'b'); assert.equal(b.shut, 'again'); assert.deepEqual(says(a), ['ok', 'guest', 'gone', 'guest']);
  leave(r.all, b); hear(r.all, a, '好'); assert.equal(b2.got.at(-1), '好'); assert.equal(says(a).length, 4, '旧连接关掉时，不该再说一次走了');
  const a2 = r.come('host', 'a'); assert.deepEqual([a.shut, b2.shut, a2.shut], ['again', 'gone', '']); assert.equal(r.come('guest', 'b').shut, '');
});
test('一个人走了，另一个马上知道', () => {
  const r = room(), a = r.come('host', 'a'), b = r.come('guest', 'b'); leave(r.all, b); assert.equal(says(a).at(-1), 'gone'); assert.equal(a.shut, '');
  const c = r.come('guest', 'c'); leave(r.all, a); assert.equal(c.shut, 'gone');
});
test('只有开房间的人能请人出去，谁也不能冒充中转说话', () => {
  const r = room(), a = r.come('host', 'a'), b = r.come('guest', 'b'), n = a.got.length; hear(r.all, b, '{"relay":"drop"}'); hear(r.all, b, '{"relay":"gone"}'); assert.equal(a.got.length, n); assert.equal(a.shut, '');
  hear(r.all, a, '{"relay":"drop"}'); assert.equal(b.shut, 'gone');
});
test('话太长、说得太快，会被请出去；正常玩不会', () => {
  let r = room(), a = r.come('host', 'a'), b = r.come('guest', 'b'); hear(r.all, b, new ArrayBuffer(MAX + 1)); assert.equal(b.shut, 'big'); assert.equal(says(a).at(-1), 'gone');
  r = room(); a = r.come('host', 'a'); b = r.come('guest', 'b'); for (let i = 0; i < 31 * 10; i++) hear(r.all, b, 'x'); assert.equal(b.shut, ''); for (let i = 0; i < RATE * 10; i++) hear(r.all, b, 'x'); assert.equal(b.shut, 'fast');
});
test('网址不对的不理', () => {
  assert.deepEqual(ask('https://x/room/1234?role=host&id=ab1'), { code: '1234', role: 'host', id: 'ab1' });
  for (const u of ['/', '/room/123?role=host&id=a', '/room/12345?role=host&id=a', '/room/1234?role=boss&id=a', '/room/1234?role=host', '/room/1234?role=host&id=a%20b']) assert.equal(ask('https://x' + u), null, u);
});
