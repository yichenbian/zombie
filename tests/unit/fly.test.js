// 走路、飞、落下、停在高处、回到场地
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { Sim, MAP_IDS, NO, rng, arena, empty, run, until, gap, nearest, inside, topAt, covers, randomInput, pilot } = require('../lib/sim.js');
const { CFG, FIELD, SKY } = Sim;

for (const map of MAP_IDS) describe(map, () => {
  const { PERCH, OBST, SOLID } = Sim.MAPS[map];

  test('上下左右都能走，方向对', () => {
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const G = arena(map), p = G.player, a = { x: p.x, z: p.z };
      run(G, 0.6, { x, z });
      const go = (p.x - a.x) * x + (p.z - a.z) * z, side = Math.abs((p.x - a.x) * z) + Math.abs((p.z - a.z) * x);
      assert.ok(go > CFG.playerSpeed * 0.3 && go <= CFG.playerSpeed * 0.65, `往 ${x},${z} 走了 ${go}`);
      assert.ok(side < 0.05 && p.y === 0 && p.ground);
    }
  });

  test('按住就一直在天上，不超过最高；松手慢慢落到地上', () => {
    const G = arena(map), p = G.player;
    run(G, 20, { fly: true }, () => assert.ok(p.y <= CFG.flyHeight + 0.1, '飞太高 ' + p.y));
    assert.ok(p.y > CFG.flyHeight * 0.9, '按住 20 秒应该在最高处，现在 ' + p.y);
    const y = p.y; run(G, 1);
    assert.ok(p.y < y - 1, '松手要往下落');
    assert.ok(p.y > y - 12, '落得太快了');
    assert.ok(until(G, () => p.ground, 12) < 12 && p.y === 0, '没有落到地上');
  });

  test('从上面松手，能停在每一个停靠点上', () => {
    for (const q of PERCH) for (const [u, v] of [[0, 0], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) {
      const G = empty(map), p = G.player, y = topAt(q, q.x + u * q.w) + 2;
      Object.assign(p, { x: q.x + u * q.w, z: q.z + v * q.d, y, ground: false });
      run(G, 3);
      const want = Math.max(...PERCH.filter(k => covers(k, p.x, p.z) && topAt(k, p.x) <= y).map(k => topAt(k, p.x)));   // 两个叠在一起时，停在上面那个
      assert.ok(p.ground && Math.abs(p.y - want) < 0.05, `${q.name} (${q.x}, ${q.z}) 应该停在 ${want}，现在 ${p.y}`);
      const at = { x: p.x, y: p.y, z: p.z }; run(G, 3);
      assert.deepEqual({ x: p.x, y: p.y, z: p.z }, at, q.name + ' 站不稳');
    }
  });

  test('从出发的地方飞过去，每个停靠点都到得了', () => {
    for (const q of PERCH) {
      const G = empty(map), p = G.player;
      // 两个叠在一起时（比如水池中间有喷泉），挑离更高的那个远、离出发点近的地方落
      const taller = PERCH.filter(k => k !== q && k.top > q.top), side = [0, 0.25, -0.25, 0.4, -0.4], room = ([x, z]) => Math.min(2, nearest(taller.filter(k => k.top < q.top + 4), x, z));
      const free = side.flatMap(u => side.map(v => [q.x + u * q.w, q.z + v * q.d])).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z)).reduce((a, b) => room(b) > room(a) ? b : a);
      const top = topAt(q, free[0]);
      until(G, () => p.ground && p.y > Math.min(0.3, top / 2) && Math.hypot(p.x - free[0], p.z - free[1]) < 1, 25, pilot(...free, top));
      assert.ok(p.ground && Math.abs(p.y - topAt(q, p.x)) < 0.1, `到不了 ${q.name} (${q.x}, ${q.z}, 高 ${top})，停在 ${[p.x, p.y, p.z].map(v => v.toFixed(1))}`);
    }
  });

  test('在场地外面松手，会自己回来', () => {
    for (let x = SKY.x0; x <= SKY.x1; x += 4) for (let z = SKY.z0; z <= SKY.z1; z += 2) for (const y of [1, 6, 14]) {
      if (inside(FIELD, x, z) || SOLID.some(o => gap(o, x, z) < 0.5 && y < o.h)) continue;
      const G = empty(map), p = G.player;
      Object.assign(p, { x, y, z, ground: false });
      const t = until(G, () => p.ground, 15);
      assert.ok(t < 15, `从 ${x},${y},${z} 松手 15 秒还没落下，在 ${[p.x, p.y, p.z].map(v => v.toFixed(1))}`);
      assert.ok(inside(FIELD, p.x, p.z, 0.02) || PERCH.some(q => covers(q, p.x, p.z) && Math.abs(topAt(q, p.x) - p.y) < 0.1), `从 ${x},${y},${z} 落到了不该站的地方 ${p.x},${p.y},${p.z}`);
    }
  });

  test('从四面走向每个障碍物，都穿不过去', () => {
    for (const o of OBST) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const G = empty(map), p = G.player, r = Math.max(o.r || 0, (o.w || 0) / 2, (o.d || 0) / 2) + 1;
      const x = o.x - dx * r, z = o.z - dz * r;
      if (!inside(FIELD, x, z) || OBST.some(k => gap(k, x, z) < 0.45)) continue;
      Object.assign(p, { x, z });
      run(G, 1.5, { x: dx, z: dz }, () => assert.ok(gap(o, p.x, p.z) > 0.2, `走进了 ${o.type} (${o.x}, ${o.z})`));
    }
  });

  test('乱飞乱走：不进墙、不出界，松手总能落下', () => {
    for (let s = 1; s <= 60; s++) {
      const G = empty(map, s), p = G.player, r = rng(s * 13);
      do { p.x = FIELD.x0 + r() * (FIELD.x1 - FIELD.x0); p.z = FIELD.z0 + r() * (FIELD.z1 - FIELD.z0); } while (nearest(OBST, p.x, p.z) < 0.5);   // 每次从不同的地方出发
      let deep = 0;
      run(G, 25, randomInput(s * 31 + 5), () => {
        assert.ok(Number.isFinite(p.x + p.y + p.z), '坏数字');
        assert.ok(inside(SKY, p.x, p.z, 0.02) && p.y >= 0 && p.y <= CFG.flyHeight + 0.1, `种子 ${s} 出界 ${p.x},${p.y},${p.z}`);
const o = [...OBST, ...SOLID].find(o => p.y < o.h - 0.15 && gap(o, p.x, p.z) < 0);
        deep = o ? deep + 1 : 0;   // 从边上滑下来时，会擦到一下，马上就被推出来
        assert.ok(deep < 15, `种子 ${s} 在 ${o && (o.type || '楼')} (${o && o.x}, ${o && o.z}) 里面 ${p.x},${p.y},${p.z}`);
      });
      const a = [p.x, p.y, p.z].map(v => v.toFixed(1));   // 正好落在蹦床上会一直弹，也算落下来了
      assert.ok(until(G, () => p.ground || p.boost > 0, 15, NO) < 15, `种子 ${s} 从 ${a} 松手后卡住了，在 ${[p.x, p.y, p.z].map(v => v.toFixed(1))}`);
    }
  });
});
