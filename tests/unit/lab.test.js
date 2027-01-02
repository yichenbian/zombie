// 实验室地图：中间那道墙挡得住人，大门和南边的洞走得过去
const { test } = require('node:test'), assert = require('node:assert/strict');
const { Sim, NO, rng, dist, empty, put, run, until, nearest, inside } = require('../lib/sim.js');
const { CFG, FIELD } = Sim, { OBST, GATE, TOYS } = Sim.MAPS.lab, START = { x: 0, z: 4 };
const WALLS = OBST.filter(o => o.type === 'wall').sort((a, b) => a.z - b.z), [, NORTH, SOUTH] = WALLS;   // 大门在第一段和第二段中间，洞在第二段和第三段中间
const HOLE = { x: NORTH.x, z: (NORTH.z + NORTH.d / 2 + SOUTH.z - SOUTH.d / 2) / 2, wide: SOUTH.z - SOUTH.d / 2 - NORTH.z - NORTH.d / 2 };
const DOOR = { x: (GATE.x0 + GATE.x1) / 2, z: (GATE.z0 + GATE.z1) / 2, wide: Math.hypot(GATE.x1 - GATE.x0, GATE.z1 - GATE.z0) };
// 在墙的东边（实验室里）吗？
const inLab = c => c.z < GATE.z0 ? c.x > GATE.x0 : c.z > GATE.z1 ? c.x > GATE.x1 : (GATE.x1 - GATE.x0) * (c.z - GATE.z0) < (GATE.z1 - GATE.z0) * (c.x - GATE.x0);
const LAB = { x: 20, z: 0 };   // 实验室里的一块空地

// 在地上从 a 走到 b 的路，一格半米；shut 是再加几个圆的障碍物，把路堵上。走不到就是 null
function route(a, b, shut = []) {
  const s = 0.5, W = Math.round((FIELD.x1 - FIELD.x0) / s) + 1, H = Math.floor((FIELD.z1 - FIELD.z0) / s) + 1, list = [...OBST, ...shut];
  const cell = p => Math.round((p.x - FIELD.x0) / s) + Math.round((p.z - FIELD.z0) / s) * W, at = i => ({ x: FIELD.x0 + i % W * s, z: FIELD.z0 + Math.floor(i / W) * s });
  const from = new Map([[cell(b), -1]]), todo = [cell(b)], end = cell(a);   // 从终点往回找，顺着 from 走就是路
  for (let n = 0; n < todo.length && !from.has(end); n++) {
    const i = todo[n], x = i % W, z = Math.floor(i / W);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = i + dx + dz * W;
      if (x + dx < 0 || x + dx >= W || z + dz < 0 || z + dz >= H || from.has(k)) continue;
      const p = at(k); if (nearest(list, p.x, p.z) > 0.6) { from.set(k, i); todo.push(k); }
    }
  }
  if (!from.has(end)) return null;
  const way = []; for (let i = end; i !== -1; i = from.get(i)) way.push(at(i));
  return way;
}
// 照着路一步一步走，只按方向，不按飞
function follow(G, way) {
  const p = G.player; let n = 0, high = 0;
  const t = until(G, () => { high = Math.max(high, p.y); while (n < way.length && dist(p, way[n]) < 0.5) n++; return n === way.length; }, way.length * 0.5 / CFG.playerSpeed * 2 + 3, () => {
    const q = way[Math.min(n, way.length - 1)], d = dist(p, q) || 1; return { ...NO, x: (q.x - p.x) / d, z: (q.z - p.z) / d };
  });
  assert.ok(t < Infinity, `走到 (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) 就走不动了`); assert.equal(high, 0, '应该一直在地上走');
}
const plug = o => [{ x: o.x, z: o.z, r: o.wide / 2 }];   // 把门或者洞堵上
const noPads = TOYS.PADS.map(q => ({ x: q.x, z: q.z, r: q.r + 0.3 }));   // 走路时绕开蹦床，不然会弹起来

test('走路从大门进实验室，再从南边的洞出来', () => {
  const G = empty('lab'), p = G.player; assert.ok(!inLab(p), '应该从操场开始');
  const way = route(START, LAB, [...plug(HOLE), ...noPads]); assert.ok(way, '大门走不通');
  follow(G, way); assert.ok(inLab(p), '没有走进实验室');
  const back = route(LAB, START, [...plug(DOOR), ...noPads]); assert.ok(back, '南边的洞走不通');
  follow(G, back); assert.ok(!inLab(p), '没有走出来');
});

test('除了大门和洞，没有别的缝', () => {
  assert.equal(WALLS.length, 3, '墙应该是三段，每一段是一整块');
  assert.equal(route(START, LAB, [...plug(HOLE), ...plug(DOOR)]), null, '还有别的路能走进去');
});

test('走路穿不过墙', () => {
  for (const w of WALLS) for (const side of [-1, 1]) for (let z = w.z - w.d / 2 + 1.5; z <= w.z + w.d / 2 - 1.5; z += 1.5) for (const dz of [-0.3, 0, 0.3]) {
    const x = w.x + side * (w.w / 2 + 0.6); if (!inside(FIELD, x, z) || nearest(OBST, x, z) < 0.5) continue;
    const G = empty('lab'), p = G.player; Object.assign(p, { x, z });
    run(G, 0.6, { x: -side, z: dz });   // 时间短，滑不到墙的尽头
    assert.ok((p.x - w.x) * side > w.w / 2, `从 (${x}, ${z}) 穿过了墙，到了 ${p.x.toFixed(1)}`);
  }
});

test('僵尸在墙的另一边，也会绕过来找你', () => {
  const r = rng(5); let n = 0;
  for (const [px, pz] of [[2, 0], [20, -6], [12, 15], [17.5, 21], [30, 6], [10, 30], [38, 35], [-30, 30]]) for (let i = 0; i < 12; i++) {
    const G = empty('lab', i + 1), p = Object.assign(G.player, { x: px, z: pz }), c = { x: 0, z: 0 };
    do { c.x = FIELD.x0 + 1 + r() * (FIELD.x1 - FIELD.x0 - 2); c.z = FIELD.z0 + 1 + r() * (FIELD.z1 - FIELD.z0 - 2); } while (nearest(OBST, c.x, c.z) < 0.8 || inLab(c) === inLab(p) || dist(c, p) < 6);
    const z = put(G, 'zombie', c.x, c.z, { fan: true, hunt: true }), far = dist(z, p), max = far / CFG.zombieSlow * 2.5 + 10; G.time = 1e9;
    const t = until(G, () => z.kind !== 'zombie' || dist(z, p) < 1.6, max);   // 碰到你就变成帮手了
    assert.ok(t < Infinity, `你在 (${px}, ${pz})，僵尸从 (${c.x.toFixed(1)}, ${c.z.toFixed(1)}) 走了 ${max.toFixed(0)} 秒还没到，停在 (${z.x.toFixed(1)}, ${z.z.toFixed(1)})`); n++;
  }
  assert.equal(n, 96);
});

test('帮手跟着你走进大门', () => {
  const G = empty('lab'), p = G.player; for (let i = 0; i < 8; i++) put(G, 'kid', p.x + 0.3, p.z + 0.3);
  run(G, 0.5); assert.equal(G.team.length, 8);
  follow(G, route(START, LAB, [...plug(HOLE), ...noPads])); run(G, 2);
  for (const c of G.team) assert.ok(inLab(c) && dist(c, p) < 5, `有帮手没跟上，在 (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`);
});
