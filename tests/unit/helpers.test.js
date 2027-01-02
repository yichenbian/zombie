// 帮手：跟着走、跟着飞、跟着停、跟着打
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { Sim, MAP_IDS, game, put, run, until, dist, gap, covers, topAt, openSpot, clearSpot, withTeam, randomInput } = require('../lib/sim.js');
const { CFG, GUNS, FIELD } = Sim, ALL = CFG.kids + CFG.extra - 1;   // 留一个不当帮手，不然大家都得救，这局就结束了

const far = G => Math.max(...G.team.map(c => dist(c, G.player))), high = G => Math.max(...G.team.map(c => Math.abs(c.y - G.player.y)));
// 离得最近的两个帮手隔多远
const closest = G => { let m = 99; G.team.forEach((a, i) => G.team.forEach((b, k) => { if (k > i) m = Math.min(m, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); })); return m; };
const report = c => `(${[c.x, c.y, c.z].map(v => v.toFixed(1))})`;

for (const map of MAP_IDS) describe(map, () => {
  for (const n of [3, ALL]) describe(n + ' 个帮手', () => {
    const wide = n < 10 ? 4 : 9;   // 人多了站得远一点
    test('都围在身边，没有两个站在一个地方', () => {
      const G = withTeam(map, n); assert.equal(G.team.length, n); run(G, 4);
      assert.ok(far(G) < wide, '最远 ' + far(G)); assert.ok(closest(G) > 0.45, '两个帮手只隔 ' + closest(G));
      assert.ok(Math.min(...G.team.map(c => dist(c, G.player))) > 0.6, '帮手和玩家重叠了');
    });
    test('跟着走、跟着飞、跟着落地', () => {
      const G = withTeam(map, n), p = G.player; run(G, 2);
      run(G, 2, { x: -1 }); assert.ok(far(G) < wide + 3, '走的时候掉队 ' + far(G));
      const s = clearSpot(map); Object.assign(p, { x: s.x, z: s.z }); run(G, 2);   // 换到头顶上也空的地方，不然会落在球门、云上
      run(G, 2.2, { fly: true }); assert.ok(p.y > 6 && high(G) < 2.5 && G.team.every(c => !c.ground), '没有一起飞 ' + high(G));
      assert.ok(until(G, () => p.ground, 10) < 10); run(G, 2);
      assert.ok(G.team.every(c => c.ground && c.y < 3), '没有都落下来');
    });
    test('停在每个高处时，帮手都在旁边', () => {
      for (const q of Sim.MAPS[map].PERCH) {
        const G = withTeam(map, n), p = G.player; Object.assign(p, { x: q.x, z: q.z, y: q.top + 1, ground: false }); run(G, 6);
        assert.ok(p.ground && p.y >= q.top - 0.5, '玩家没站上 ' + q.name);
        assert.ok(high(G) < 2.5 && far(G) < wide + 1, `${q.name} (${q.x}, ${q.z}) 帮手高低差 ${high(G).toFixed(1)} 距离 ${far(G).toFixed(1)}`);
      }
    });
  });

  for (const [gun, g] of GUNS.entries()) test('你开枪，帮手也开一样的枪：' + g.id, () => {
    const G = withTeam(map, 3), p = G.player; run(G, 1);
    for (const [x, z] of [[5, 1], [-5, 1], [0, -5]]) put(G, 'zombie', p.x + x, p.z + z, { stun: 999 });
    const ev = run(G, 0.4, { shoot: true, gun }).filter(e => e.type === 'shoot'), pal = ev.filter(e => G.team.includes(e.c));
    assert.ok(ev.some(e => e.c === p)); assert.equal(new Set(pal.map(e => e.c)).size, 3, '不是每个帮手都开枪了');
    assert.ok(ev.every(e => e.how === g.id));
    run(G, 4, { shoot: true, gun }); assert.equal(G.kills, 3);
  });
  test('帮手很多时轮流开枪：每次最多 palGuns 个，大家都轮得到', () => {
    const G = withTeam(map, ALL), p = G.player; run(G, 2); put(G, 'zombie', p.x + 6, p.z, { stun: 999 });
    const pals = ev => ev.filter(e => e.type === 'shoot' && e.c !== p).map(e => e.c);
    const one = pals([...run(G, 0.02, { shoot: true }), ...run(G, 0.5)]);
    assert.equal(one.length, Math.min(ALL, CFG.palGuns)); assert.equal(new Set(one).size, one.length);
    const all = new Set(pals(run(G, (ALL / CFG.palGuns + 2) * GUNS[0].gap * 1.5, { shoot: true })));
    assert.equal(all.size, ALL, '有的帮手一直轮不到');
  });
  test('你不开枪，帮手也不开枪', () => {
    const G = withTeam(map, 3); put(G, 'zombie', G.player.x + 4, G.player.z, { stun: 999 });
    assert.ok(!run(G, 2).some(e => e.type === 'shoot'));
  });
  test('帮手的闪电只打一个，不会跳', () => {
    const G = withTeam(map, 3), p = G.player; run(G, 1);
    for (let i = 0; i < 20; i++) put(G, 'zombie', p.x + 3 + (i % 5) * 0.8, p.z + (i / 5 | 0) * 0.8, { stun: 999 });
    const ev = run(G, 0.4, { shoot: true, gun: GUNS.findIndex(g => g.id === 'bolt') }), who = ev.filter(e => e.type === 'shoot'), arcs = ev.filter(e => e.type === 'bolt');
    assert.equal(who.length, arcs.length);   // 每一枪一条闪电，顺序一样
    arcs.forEach((a, i) => { if (who[i].c === p) assert.ok(a.pts.length > 2, '玩家的闪电没有跳'); else assert.ok(a.pts.length <= 2, '帮手的闪电跳了'); });
  });
  test('帮手永远不会被感染，僵尸也不追他', () => {
    const G = withTeam(map, 5), p = G.player; run(G, 1); run(G, 0.7, { fly: true });   // 飞起来，免得僵尸碰到玩家
    for (const c of [...G.team]) put(G, 'zombie', c.x, c.z);
    run(G, 3, { fly: true }, () => { for (const c of G.team) assert.equal(c.kind, 'kid'); });
    Object.assign(p, { y: 0, vy: 0, ground: true }); run(G, 1, undefined, () => G.chars.forEach(c => { if (c.kind === 'zombie') Object.assign(c, { x: G.team[0].x, z: G.team[0].z }); }));
    assert.ok(G.team.every(c => c.kind === 'kid'));
  });

  test('乱飞乱走以后，没有人掉队、没有人卡住', () => {
    const { OBST, SOLID, PERCH } = Sim.MAPS[map];
    for (let s = 1; s <= 12; s++) {
      const G = withTeam(map, s % 3 ? 20 : ALL, s), p = G.player;
      run(G, 25, randomInput(s * 31 + 5), () => { for (const c of G.team) assert.ok(Number.isFinite(c.x + c.y + c.z) && c.y >= 0, '坏数字'); });
      run(G, 10);
      for (const c of G.team) {
        const why = `种子 ${s}：帮手在 ${report(c)}，你在 ${report(p)}`;
        assert.ok(dist(c, p) < 9 && c.y < p.y + 4 && c.y > p.y - 4, '掉队了，' + why);
        assert.ok([...OBST, ...SOLID].every(o => c.y > o.h - 0.2 || gap(o, c.x, c.z) > -0.1), '在墙里，' + why);
      }
    }
  });
});
