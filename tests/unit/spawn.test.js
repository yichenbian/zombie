// 出场：在场地里、不在障碍物里、不在你身上、人数不超过上限
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { Sim, MAP_IDS, HZ, game, run, dist, nearest, inside } = require('../lib/sim.js');
const { CFG, FIELD } = Sim;

for (const map of MAP_IDS) describe(map, () => {
  const { OBST } = Sim.MAPS[map];
  const ok = (c, why) => {
    assert.ok(inside(FIELD, c.x, c.z), `${why} 在场地外 ${c.x},${c.z}`);
    assert.ok(nearest(OBST, c.x, c.z) > 0.3, `${why} 在障碍物里 ${c.x.toFixed(1)},${c.z.toFixed(1)}`);
  };

  test('开局：人数对，都站在空地上，僵尸离你远', () => {
    for (let s = 1; s <= 40; s++) {
      const G = game(map, s), kids = G.chars.filter(c => c.kind === 'kid'), zs = G.chars.filter(c => c.kind === 'zombie');
      assert.equal(kids.length, CFG.kids); assert.equal(G.kidsLeft, CFG.kids); assert.equal(G.zombies, zs.length); assert.ok(zs.length >= 1);
      assert.equal(G.chars.length, CFG.kids + CFG.extra + 1);
      for (const c of [G.player, ...kids, ...zs]) ok(c, c.kind);
      for (const z of zs) assert.ok(dist(z, G.player) > 6, '僵尸一开始就在你旁边');
      for (const k of kids) for (const o of G.chars) if (o !== k && o.kind !== 'gone') assert.ok(dist(k, o) > 0.9, '两个人站在一起');
    }
  });
  test('小朋友散在整个场地，不挤在一边', () => {
    const F = FIELD, cells = new Set();
    for (let s = 1; s <= 20; s++) for (const c of game(map, s).chars) if (c.kind === 'kid') cells.add(Math.floor((c.x - F.x0) / (F.x1 - F.x0) * 4) + ',' + Math.floor((c.z - F.z0) / (F.z1 - F.z0) * 3));
    assert.equal(cells.size, 12);
  });
  test('新来的僵尸：不管你在哪，都不会冒在你身上或障碍物里', () => {
    const e = 1, spots = [[FIELD.x0 + e, FIELD.z0 + e], [FIELD.x1 - e, FIELD.z0 + e], [FIELD.x0 + e, FIELD.z1 - e], [FIELD.x1 - e, FIELD.z1 - e], [0, 4], [0, FIELD.z1 - e]];
    let n = 0;
    spots.forEach(([x, z], s) => {
      const G = game(map, s + 1), p = G.player;
      for (let k = 0; k < 60 * HZ; k++) {
        Object.assign(p, { x, z, y: 0 });
        for (const ev of run(G, 1 / HZ)) if (ev.type === 'spawn') {
          n++; ok(ev.c, '新僵尸');
          assert.ok(dist(ev.c, p) > 10, `新僵尸离你只有 ${dist(ev.c, p).toFixed(1)}，你在 ${x},${z}`);
          Object.assign(ev.c, { kind: 'gone', die: 0 });   // 马上清掉，就会不停地来新的
        }
      }
    });
    assert.ok(n > 60, '新僵尸太少，只来了 ' + n);
  });
  test('一局里人数不变，场上不会超过上限', () => {
    for (let s = 1; s <= 2; s++) {
      const G = game(map, s), all = new Set(G.chars);
      run(G, CFG.time, { shoot: s === 2 }, () => {
        assert.ok(G.chars.length === all.size && G.chars.every(c => all.has(c)));
        assert.equal(G.zombies, G.chars.filter(c => c.kind === 'zombie').length);
        assert.ok(new Set(G.team).size === G.team.length, '同一个帮手算了两次');
      });
    }
  });
});
