// 玩具：球、球门、投篮、蹦床、球瓶、气球
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { Sim, MAP_IDS, NO, empty, arena, put, run, until, dist, inside, openSpot } = require('../lib/sim.js');
const { CFG, FIELD } = Sim;

const has = (ev, t) => ev.filter(e => e.type === t);
const place = (b, x, z, more) => Object.assign(b, { x, z, y: 0, vx: 0, vy: 0, vz: 0, hot: 0, by: null, wait: 0, rest: 0, throwT: 0 }, more);
const ball = (G, kind) => G.balls.find(b => b.kind === kind);
const away = G => G.balls.forEach((b, i) => place(b, FIELD.x0 + 3 + i * 3, FIELD.z1 - 1));   // 球都先拿开

for (const map of MAP_IDS) describe(map, () => {
  const T = Sim.MAPS[map].TOYS;

  test('跑得越快，球踢得越远', () => {
    const far = v => { const G = arena(map), p = G.player, b = ball(G, 'soccer'); away(G); place(b, p.x + 0.7, p.z); p.vx = v; const x = b.x; run(G, 1); return b.x - x; };
    assert.ok(far(0) > 0.5 && far(6) > far(0) * 2);
  });
  test('每个球门都能进球：庆祝一次，球再回到原来的地方', () => {
    for (const g of T.GOALS) {
      const G = empty(map), b = ball(G, 'soccer'), p = G.player; away(G);
      Object.assign(p, { x: g.x + g.nx * 4, z: g.z + g.nz * 4 }); place(b, g.x + g.nx * 3.2, g.z + g.nz * 3.2);
      const ev = run(G, 0.25, { x: -g.nx, z: -g.nz }); ev.push(...run(G, 1));
      const won = has(ev, 'goal'); assert.equal(won.length, 1, `球门 (${g.x}, ${g.z}) 进了 ${won.length} 次`); assert.equal(won[0].c, p, '应该算你进的');
      if (g.net) { assert.ok(dist(b, g) < 2, '球没有留在网里'); run(G, 2.5); assert.ok(dist(b, b.home) < 1, '球没有回去'); }
    }
  });
  test('从球门旁边踢过去不算进', () => {
    const g = T.GOALS[0], G = empty(map), b = ball(G, 'soccer'), side = g.w / 2 + 2; away(G);
    place(b, g.x + g.nx * 2 + g.nz * side, g.z + g.nz * 2 + g.nx * side, { vx: -g.nx * 9, vz: -g.nz * 9 }); assert.equal(has(run(G, 1), 'goal').length, 0);
  });
  test('小朋友自己碰进去的，不算你的', () => {
    const g = T.GOALS[0], G = empty(map), b = ball(G, 'soccer'); away(G); place(b, g.x + g.nx * 2, g.z + g.nz * 2, { vx: -g.nx * 9, vz: -g.nz * 9 });
    const won = has(run(G, 1), 'goal'); assert.equal(won.length, 1); assert.equal(won[0].c, undefined);
  });

  test('碰一下就会投：近的多半能进，远的有时候投不中', () => {
    const shots = (d, n) => { let good = 0; for (let s = 1; s <= n; s++) { const G = empty(map, s), b = ball(G, 'hoop'), p = G.player; G.balls.forEach((o, i) => o !== b && place(o, FIELD.x0 + 3 + i * 3, FIELD.z1 - 1)); place(b, T.AIM.x, T.AIM.z + d); Object.assign(p, { x: b.x, z: b.z + 0.7 }); const ev = run(G, 2.2); assert.ok(has(ev, 'kick').length, '没碰到球'); good += has(ev, 'goal').length > 0; } return good / n; };
    const close = shots(3.5, 30), far = shots(10, 30);
    assert.ok(close > 0.85, '近的只进了 ' + close); assert.ok(far > 0.2 && far < 0.9, '远的进了 ' + far);
  });
  test('投出去的球真的从筐里过', () => {
    const G = empty(map, 2), b = ball(G, 'hoop'), p = G.player; place(b, T.AIM.x, T.AIM.z + 4); Object.assign(p, { x: b.x, z: b.z + 0.7 }); let at = null, top = 0;
    run(G, 2, NO, g => { top = Math.max(top, b.y); }).forEach(e => { if (e.type === 'goal') at = e; });
    assert.ok(at && Math.hypot(at.x - T.AIM.x, at.z - T.AIM.z) < 0.3 && Math.abs(at.y - T.AIM.y - b.r) < 0.3, '没从筐里过'); assert.ok(top > T.AIM.y + 0.3, '应该是从上面掉进去的');
  });

  test('你踢的球能撞倒僵尸，没人踢的、慢的不行', () => {
    const hit = (v, hot) => { const G = arena(map), p = G.player, b = ball(G, 'soccer'), z = put(G, 'zombie', p.x + 5, p.z, { stun: 999 }); away(G); place(b, p.x + 3, p.z, { vx: v, hot, by: p }); run(G, 0.6); return z.kind === 'gone' && G.kills === 1; };
    assert.ok(hit(10, 3), '没撞倒'); assert.ok(!hit(10, 0), '没人踢的球也撞倒了'); assert.ok(!hit(2, 3), '很慢的球也撞倒了');
  });
  test('球滚到墙角，也踢得出来', () => {
    for (const kind of ['soccer', 'big', 'hoop']) for (const [x, z, dx, dz] of [[FIELD.x0, FIELD.z1, -1, 1], [FIELD.x1, FIELD.z1, 1, 1]]) {
      const G = empty(map), b = ball(G, kind), p = G.player; G.balls.forEach((o, i) => o !== b && place(o, i * 3, 20)); place(b, x - dx * b.r, z - dz * b.r); Object.assign(p, { x: x - dx * 2.5, z: z - dz * 2.5 });
      const t = until(G, () => Math.hypot(b.x - x, b.z - z) > 3.5, 5, { x: dx * 0.7, z: dz * 0.7 }); assert.ok(t < 5, `${kind} 球在角落 (${x}, ${z}) 出不来`);
    }
  });
  test('球滚远了没人玩，自己会回去；你在旁边就不会', () => {
    const G = arena(map), b = ball(G, 'big'), p = G.player, s = openSpot(map); const x = b.home.x > 0 ? FIELD.x0 + 3 : FIELD.x1 - 3; place(b, x, FIELD.z1 - 2); Object.assign(p, { x: x + (x > 0 ? -4 : 4), z: FIELD.z1 - 2 });
    run(G, 32); assert.ok(Math.abs(b.x - x) < 2, '你在旁边，球却不见了'); Object.assign(p, { x: s.x, z: s.z }); if (Math.hypot(b.x - s.x, b.z - s.z) < 15) p.x = -x; run(G, 32); assert.ok(dist(b, b.home) < 1, '没有回去');
  });

  test('每个蹦床都能弹得高高的，不用按飞；走开就落地', () => {
    for (const q of T.PADS) {
      const G = empty(map), p = G.player; let top = 0; away(G); Object.assign(p, { x: q.x - q.r - 1, z: q.z });
      const ev = run(G, 3, g => ({ ...NO, x: p.x < q.x ? 1 : 0 }), () => { top = Math.max(top, p.y); });
      assert.ok(has(ev, 'bounce').length >= 1 && top > 6 && top < CFG.flyHeight, `蹦床 (${q.x}, ${q.z}) 只弹了 ${top.toFixed(1)}`);
      assert.ok(until(G, () => p.ground && p.y === 0, 8, { x: q.x > 0 ? -1 : 1 }) < 8, '下不来了');
    }
  });
  test('站在蹦床上会一直弹，帮手跟着你', () => {
    const q = T.PADS[0], G = empty(map), p = G.player; away(G); Object.assign(p, { x: q.x, z: q.z, y: 3, ground: false }); const c = put(G, 'kid', q.x + 0.1, q.z, { wx: q.x, wz: q.z, wt: 9, idle: true }); let top = 0;
    const ev = run(G, 9, NO, () => { if (c.team) top = Math.max(top, c.y); }); assert.ok(has(ev, 'bounce').length >= 3); assert.ok(c.team && top > 4, '帮手没跟上去');
  });

  test('大球滚过去，球瓶全倒，过几秒自己站好', () => {
    const G = empty(map), b = ball(G, 'big'), p = G.player; away(G); place(b, T.PINS.x, T.PINS.z - 2.5); Object.assign(p, { x: T.PINS.x, z: T.PINS.z - 4.3 });
    const ev = run(G, 0.6, { z: 1 }); ev.push(...run(G, 1.5)); assert.ok(G.pins.every(q => q.down), `只倒了 ${G.pins.filter(q => q.down).length} 个`); assert.equal(has(ev, 'strike').length, 1); assert.equal(has(ev, 'knock').length, 10);
    away(G); p.x += 8; run(G, CFG.pinsUp + 2); assert.ok(G.pins.every(q => !q.down), '没有站起来');
  });
  test('碰倒一个不算全倒；人站在中间，球瓶不会站起来顶着人', () => {
    const G = empty(map), p = G.player, q = G.pins[6]; away(G); Object.assign(p, { x: q.x - 0.3, z: q.z + 0.3 }); const ev = run(G, 0.5); assert.ok(q.down && !has(ev, 'strike').length);
    run(G, CFG.pinsUp + 3); assert.ok(q.down, '人还在这里就站起来了'); p.z += 8; run(G, CFG.pinsUp + 1); assert.ok(!q.down);
  });

  test('气球：你碰到、帮手碰到、子弹打到都会破，过一会儿再长出来', () => {
    const [x, y, z] = T.AIR[0]; let G = empty(map), p = G.player; Object.assign(p, { x, y: y - 1, z, ground: false }); assert.equal(has(run(G, 0.1), 'burst').length, 1); assert.ok(G.air[0] > 0);
    Object.assign(p, { x: x - 20, y: 0, ground: true }); run(G, CFG.airUp + 1); assert.equal(G.air[0], 0, '没有长出来');
    G.shots.push({ g: Sim.GUNS[0], x: x - 2, y, z, dx: 1, dy: 0, dz: 0, life: 1 }); assert.equal(has(run(G, 0.3), 'burst').length, 1, '子弹打不破');
    G = empty(map); p = G.player; const c = put(G, 'kid', p.x + 0.5, p.z); run(G, 0.2); Object.assign(p, { x: x - 2.5, y: y - 1, z, ground: false }); Object.assign(c, { x, y: y - 1, z }); assert.equal(has(run(G, 0.05), 'burst').length, 1, '帮手碰不破');
  });
});
