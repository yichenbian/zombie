// 地图数据：改地图以后先看这里
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { Sim, MAP_IDS, gap, nearest, inside, topAt, covers } = require('../lib/sim.js');
const { CFG, FIELD, SKY } = Sim;

// 每个数字都得是真的数字
function numbers(v, at) {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), at + ' 不是数字');
  else if (v && typeof v === 'object') for (const k in v) numbers(v[k], at + '.' + k);
  else assert.ok(typeof v === 'string' || typeof v === 'boolean', at + ' 是空的');
}
const box = o => { const w = (o.w || o.r * 2) / 2, d = (o.d || o.r * 2) / 2; return { x0: o.x - w, x1: o.x + w, z0: o.z - d, z1: o.z + d }; };
const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
const name = o => `${o.type || o.name || '楼'} (${o.x}, ${o.z})`;

test('场地在能飞的范围里面', () => {
  assert.ok(inside(SKY, FIELD.x0, FIELD.z0) && inside(SKY, FIELD.x1, FIELD.z1));
  assert.ok(FIELD.x1 - FIELD.x0 > 20 && FIELD.z1 - FIELD.z0 > 20);
});

for (const map of MAP_IDS) describe(map, () => {
  const M = Sim.MAPS[map], { OBST, PERCH, SOLID, STOPS } = M;

  test('数据齐全，没有坏数字', () => {
    numbers(M, map);
    for (const o of OBST) assert.ok(o.type && o.h > 0 && (o.r > 0) !== (o.w > 0 && o.d > 0), '障碍物要么有 r，要么有 w 和 d：' + JSON.stringify(o));
    for (const o of SOLID) assert.ok(o.w > 0 && o.d > 0 && o.h > 0, JSON.stringify(o));
    for (const q of PERCH) assert.ok(q.name && q.w > 0 && q.d > 0 && q.top > 0, JSON.stringify(q));
    assert.ok(M.rise > 0 && M.fall > 0);
  });

  test('障碍物都在场地里，大楼都在场地外', () => {
    for (const o of OBST) assert.ok(inside(FIELD, o.x, o.z, 0.5), name(o) + ' 在场地外，应该放进 SOLID');
    for (const o of SOLID) assert.ok(!overlap(box(o), FIELD), name(o) + ' 伸进了场地，应该放进 OBST');
  });

  test('树和石头在场地里的，走路也要能撞到', () => {
    for (const [x, z] of [...(M.TREES || []), ...(M.ROCKS || [])]) if (inside(FIELD, x, z)) assert.ok(nearest(OBST, x, z) < 0.3, `(${x}, ${z}) 有树或石头，OBST 里没有`);
  });

  test('出发的地方是空的', () => {
    const p = Sim.use(map) || Sim.createGame().player;
    assert.ok(inside(FIELD, p.x, p.z) && nearest(OBST, p.x, p.z) > 1);
  });

  test('障碍物要么连在一起，要么中间走得过去', () => {
    // 沿着 a 的边走一圈，看离 b 最近多远
    const edge = o => Array.from({ length: 96 }, (_, i) => { const a = i / 96 * 6.2832, c = Math.cos(a), s = Math.sin(a); if (!o.w) return [o.x + c * o.r, o.z + s * o.r]; const k = Math.min(o.w / 2 / Math.abs(c || 1e-9), o.d / 2 / Math.abs(s || 1e-9)); return [o.x + c * k, o.z + s * k]; });
    const between = (a, b) => Math.min(...edge(a).map(p => gap(b, ...p)), ...edge(b).map(p => gap(a, ...p)));
    // 碰在一起的算一组（塔和滑梯、水池和喷泉），只看组和组之间
    const group = OBST.map((_, i) => i), pairs = [];
    OBST.forEach((a, i) => OBST.slice(0, i).forEach((b, k) => { const d = between(a, b); if (d < 0.1) { const old = group[i]; group.forEach((g, n) => { if (g === old) group[n] = group[k]; }); } else if (d < 1) pairs.push([i, k, d]); }));
    for (const [i, k, d] of pairs) assert.ok(group[i] === group[k], `${name(OBST[i])} 和 ${name(OBST[k])} 只隔 ${d.toFixed(2)} 米，人会卡在中间`);
  });

  test('到处都走得通，没有被围起来的小角落', () => {
    // 像倒水一样，从出发的地方往四周漫开。人的身体半径 0.45
    const s = 0.25, W = Math.floor((FIELD.x1 - FIELD.x0) / s) + 1, H = Math.floor((FIELD.z1 - FIELD.z0) / s) + 1, at = i => [FIELD.x0 + i % W * s, FIELD.z0 + (i / W | 0) * s];
    const free = Array.from({ length: W * H }, (_, i) => nearest(OBST, ...at(i)) > 0.45), seen = new Uint8Array(W * H);
    const todo = [Math.round(-FIELD.x0 / s) + Math.round((4 - FIELD.z0) / s) * W]; seen[todo[0]] = 1;
    while (todo.length) {
      const i = todo.pop(), x = i % W;
      for (const k of [x > 0 && i - 1, x < W - 1 && i + 1, i - W, i + W]) if (k !== false && k >= 0 && k < W * H && free[k] && !seen[k]) { seen[k] = 1; todo.push(k); }
    }
    const shut = free.flatMap((f, i) => f && !seen[i] ? [at(i)] : []);
    assert.ok(shut.length < 4, `走不到的地方有 ${shut.length} 格，比如 ${shut[0]}`);
  });

  test('镜头从南边往下看：场地里又高又宽的东西会挡住人', () => {
    for (const o of OBST) {
      const w = o.w || o.r * 2;
      assert.ok(o.h <= (w > 3 ? 2.8 : 4.5), `${name(o)} 宽 ${w} 高 ${o.h}，后面的人会看不见`);
    }
    for (const o of SOLID) assert.ok(o.z < FIELD.z1 || o.h <= 1.5, name(o) + ' 在场地南边，会挡住镜头');
  });

  test('停靠点：在能飞到的范围里，不会太高', () => {
    for (const q of PERCH) {
      assert.ok(inside(SKY, q.x, q.z), name(q) + ' 飞不到');
      assert.ok(q.top <= CFG.flyHeight - 1, `${name(q)} 高 ${q.top}，最多只能飞 ${CFG.flyHeight}`);
      assert.ok(topAt(q, q.x + q.w / 2) > 0, name(q) + ' 斜坡太陡');
    }
  });

  test('场地里不管在哪，15 米左右就有能停的地方', () => {
    for (let x = FIELD.x0; x <= FIELD.x1; x += 2) for (let z = FIELD.z0; z <= FIELD.z1; z += 2) {
      const d = nearest(PERCH.map(q => ({ x: q.x, z: q.z, w: q.w, d: q.d })), x, z);
      assert.ok(d <= 16, `(${x}, ${z}) 离最近的停靠点 ${d.toFixed(1)} 米`);
    }
  });

  test('玩具：都摆在空地上，不挡出发的地方', () => {
    const { BALLS, GOALS, AIM, PADS, PINS, AIR } = M.TOYS, start = { x: 0, z: 4 }, far = (o, d, why) => assert.ok(Math.hypot(o.x - start.x, o.z - start.z) > d, why + ' 离出发的地方太近');
    for (const b of BALLS) { assert.ok(inside(FIELD, b.x, b.z, -2) && nearest(OBST, b.x, b.z) > b.r + 0.5, `${b.kind} 球 (${b.x}, ${b.z}) 旁边太挤`); far(b, 3, '球'); }
    for (const p of PADS) { assert.ok(inside(FIELD, p.x, p.z, -2) && nearest(OBST, p.x, p.z) > p.r + 0.5, `蹦床 (${p.x}, ${p.z}) 旁边太挤`); far(p, 4, '蹦床'); }
    for (const [x, z] of [[0, 0], [-1.2, 2.1], [1.2, 2.1]]) assert.ok(nearest(OBST, PINS.x + x, PINS.z + z) > 0.8, '球瓶旁边太挤');
    for (const g of GOALS) assert.ok(g.w > 2 && Math.abs(g.nx) + Math.abs(g.nz) === 1 && nearest(OBST, g.x + g.nx * 1.5, g.z + g.nz * 1.5) > 0.6, `球门 (${g.x}, ${g.z}) 前面有东西`);
    for (const b of BALLS.filter(b => b.kind === 'hoop')) assert.ok(Math.hypot(b.x - AIM.x, b.z - AIM.z) < CFG.hoop, '球一开始就应该投得到');
    assert.ok(AIR.length <= 15, '气球最多 15 个，不然传不过去');   // sync.js 里一个占一位
    for (const [x, y, z] of AIR) assert.ok(inside(SKY, x, z) && y >= 4 && y < CFG.flyHeight - 2 && !PERCH.some(q => covers(q, x, z) && Math.abs(topAt(q, x) - y) < 2), `气球 (${x}, ${y}, ${z}) 不好碰`);
  });

  test('演示飞行的路线：每一站都能站', () => {
    assert.ok(STOPS.length >= 4);
    for (const [x, z, h] of STOPS) {
      assert.ok(inside(SKY, x, z), `${x},${z} 在外面`);
      if (h > 0) assert.ok(PERCH.some(q => covers(q, x, z) && Math.abs(topAt(q, x) - h) < 0.35), `(${x}, ${z}, ${h}) 没有这么高的停靠点`);
      else assert.ok(inside(FIELD, x, z) && nearest(OBST, x, z) > 0.45, `(${x}, ${z}) 站不了`);
    }
  });
});
