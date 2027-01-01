// 四种枪
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { Sim, MAP_IDS, arena, put, run, until, dist, openSpot } = require('../lib/sim.js');
const { CFG, GUNS } = Sim, at = id => GUNS.findIndex(g => g.id === id), ICE = at('ice'), BOLT = at('bolt'), FIRE = at('fire');

for (const map of MAP_IDS) describe(map, () => {
  // 在玩家旁边摆几个站着不动的僵尸，pts 是离玩家多远 [x, z]
  const scene = pts => { const G = arena(map), p = G.player; return { G, p, z: pts.map(([x, z]) => put(G, 'zombie', p.x + x, p.z + z, { stun: 999 })) }; };
  const once = (G, gun) => run(G, 0.02, { shoot: true, gun });   // 只开一枪

  for (const [gun, g] of GUNS.entries()) {
    test(g.id + '：在地上、在天上都能打到，打完僵尸就没了', () => {
      for (const y of [0, 6]) {
        const { G, p, z } = scene([[5, 0]]);
        if (y) Object.assign(p, { y, ground: false });
        const ev = []; for (let k = 0; k < 60 && !G.kills; k++) ev.push(...run(G, 0.1, { shoot: true, gun, fly: y > 0 && p.y < y }));
        assert.equal(G.kills, 1, '高度 ' + y); assert.equal(z[0].kind, 'gone');
        assert.ok(ev.some(e => e.type === 'pop' && e.c === z[0]));
      }
    });
    test(g.id + '：从高处的停靠点也能打到下面的僵尸', () => {
      const roof = Sim.MAPS[map].PERCH.reduce((a, q) => Math.abs(q.top - 7) < Math.abs(a.top - 7) ? q : a);   // 找一个 7 米左右高的
      const { G, p } = scene([]); Object.assign(p, { x: roof.x, z: roof.z, y: roof.top + 0.5, ground: false }); run(G, 1);
      assert.ok(p.ground && p.y > 4, '没站上 ' + roof.name);
      const s = openSpot(map), d = Math.hypot(s.x - p.x, s.z - p.z), k = Math.min(9, d) / d;   // 往场地中间走 9 米
      put(G, 'zombie', p.x + (s.x - p.x) * k, p.z + (s.z - p.z) * k, { stun: 999 });
      run(G, 4, { shoot: true, gun }); assert.equal(G.kills, 1);
    });
    test(g.id + '：太远的打不到，近一点就打得到', () => {
      const far = scene([[CFG.shotRange + 3, 0]]); far.p.face = Math.PI; run(far.G, 0.5, { shoot: true, gun });
      assert.ok(far.z[0].kind === 'zombie' && !far.z[0].fx);
      const near = scene([[CFG.shotRange - 2, 0]]); run(near.G, 1.5, { shoot: true, gun });
      assert.ok(near.z[0].kind === 'gone' || near.z[0].fx);
    });
    test(g.id + '：按住连着打，有间隔，附近没有僵尸也没事', () => {
      const { G } = scene([]), n = run(G, 2, { shoot: true, gun }).filter(e => e.type === 'shoot').length;
      assert.ok(Math.abs(n - 2 / g.gap) <= 1.5, '2 秒打了 ' + n); assert.equal(G.kills, 0);
      assert.ok(!run(G, 1, { gun }).some(e => e.type === 'shoot'), '没按也开枪了');
    });
  }

  test('冰：旁边的一起冻住，远的不会；冻住不动；过一会儿化开', () => {
    const { G, z } = scene([[4, 0], [4 + GUNS[ICE].area * 0.6, 0], [-6, 0]]);
    once(G, ICE); run(G, 0.6);
    assert.deepEqual(z.map(c => c.fx), ['ice', 'ice', null]);
    z[0].stun = 0; const a = { x: z[0].x, z: z[0].z }; run(G, GUNS[ICE].hold * 0.6);
    assert.ok(dist(z[0], a) < 0.05, '冻住了还在动');
    run(G, GUNS[ICE].hold * 0.6); assert.ok(z[0].kind === 'zombie' && !z[0].fx, '没有化开');
    run(G, 1); assert.ok(dist(z[0], a) > 0.3, '化开后不走了');
  });
  test('冰：再打一枪就碎', () => {
    const { G, z } = scene([[4, 0]]);
    once(G, ICE); run(G, 0.6); assert.equal(z[0].fx, 'ice');
    once(G, ICE); const ev = run(G, 0.6);
    assert.ok(z[0].kind === 'gone' && ev.some(e => e.type === 'pop' && e.how === 'ice'));
  });
  test('冻住的僵尸碰一下也能救回来', () => {
    const { G, z, p } = scene([[3, 0]]); once(G, ICE); run(G, 0.5); z[0].stun = 0;
    Object.assign(p, { x: z[0].x - 0.5, z: z[0].z }); run(G, 0.1);
    assert.ok(z[0].kind === 'kid' && !z[0].fx && z[0].team);
  });

  test('闪电：一个跳一个，最多再跳 more 个', () => {
    const n = GUNS[BOLT].more + 1, { G, z } = scene(Array.from({ length: n + 2 }, (_, i) => [2.5 + i * 0.9, (i % 2) * 1.5]));
    const ev = once(G, BOLT);
    assert.equal(z.filter(c => c.fx === 'bolt').length, n);
    assert.equal(ev.find(e => e.type === 'bolt').pts.length, n + 1);
    run(G, GUNS[BOLT].hold + 0.3); assert.equal(G.kills, n);
  });
  test('闪电：离得太远跳不过去', () => {
    const { G, z } = scene([[2, 0], [-2 - GUNS[BOLT].jump, 0]]); once(G, BOLT);
    assert.deepEqual(z.map(c => c.fx), ['bolt', null]);
  });

  test('火：会传给旁边的，不传给远的，烧完就没了', () => {
    const { G, z } = scene([[4, 0], [4 + GUNS[FIRE].area * 0.6, 0], [-7, 0]]);
    once(G, FIRE); run(G, 0.6);
    assert.deepEqual(z.map(c => c.fx), ['fire', 'fire', null]);
    hideFar(z[2]); run(G, GUNS[FIRE].hold * 2 + 0.5);
    assert.ok(z[0].kind === 'gone' && z[1].kind === 'gone' && G.kills === 2);
  });
  const hideFar = c => Object.assign(c, { x: Sim.FIELD.x0, z: Sim.FIELD.z0 });
  test('火：冻住的也能烧', () => {
    const { G, z } = scene([[4, 0]]); once(G, ICE); run(G, 0.6); once(G, FIRE);
    assert.ok(until(G, () => z[0].kind === 'gone', 5) < 5);
  });
});
