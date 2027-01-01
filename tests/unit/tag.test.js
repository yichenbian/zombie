// 谁碰到谁会怎样
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { Sim, MAP_IDS, arena, game, hide, put, run, until } = require('../lib/sim.js');
const { CFG } = Sim;

for (const map of MAP_IDS) describe(map, () => {
  // 一个僵尸和一个小朋友贴在一起，离玩家远远的
  const pair = (kid, zombie) => {
    const G = arena(map), p = G.player, k = put(G, 'kid', p.x + 6, p.z, kid), z = put(G, 'zombie', p.x + 5.7, p.z, zombie);
    return { G, k, z, hold: () => { if (z.kind === 'zombie') Object.assign(z, { x: k.x - 0.3, z: k.z }); } };   // hold：不让他们分开。僵尸在玩家这一边，小朋友就不会跑到玩家身上
  };

  test('僵尸碰到玩家：僵尸变回小朋友、当帮手；玩家没事', () => {
    const G = arena(map), p = G.player, z = put(G, 'zombie', p.x + CFG.touch * 0.5, p.z);
    const ev = run(G, 0.2);
    assert.equal(z.kind, 'kid'); assert.ok(z.team && G.team.includes(z));
    assert.equal(G.saved, 1); assert.equal(p.kind, 'player');
    assert.equal(ev.filter(e => e.type === 'cure').length, 1);
  });

  test('小朋友碰到玩家：变成帮手，不算救回', () => {
    const G = arena(map), p = G.player, k = put(G, 'kid', p.x + CFG.touch * 0.5, p.z);
    const ev = run(G, 0.2);
    assert.ok(k.team && G.team.length === 1); assert.equal(G.saved, 0);
    assert.equal(ev.filter(e => e.type === 'join').length, 1);
  });

  test('飞得高，下面的僵尸和小朋友都碰不到', () => {
    const G = arena(map), p = G.player; run(G, 1.5, { fly: true });
    assert.ok(p.y > CFG.reach + 1);
    const z = put(G, 'zombie', p.x, p.z), k = put(G, 'kid', p.x, p.z, { safe: 99 });
    run(G, 1, { fly: true });
    assert.equal(z.kind, 'zombie'); assert.ok(!k.team);
  });

  test('僵尸碰到小朋友：先转圈，再变成僵尸', () => {
    const { G, k, hold } = pair(); run(G, 0.1, undefined, hold);
    assert.equal(k.kind, 'turning');
    assert.ok(until(G, () => k.kind === 'zombie', 5) < 5, '一直没变成僵尸');
  });

  for (const fx of Sim.GUNS.map(g => g.id).filter(id => id !== 'star')) test(`被${{ ice: '冻住', bolt: '电到', fire: '烧着' }[fx]}的僵尸不会抓人`, () => {
    const { G, k, hold } = pair({}, { fx, fxT: 1.5 });
    run(G, 0.6, undefined, hold);
    assert.equal(k.kind, 'kid');
  });

  test('安全时间里不会被抓，过了才会', () => {
    const { G, k, hold } = pair({ safe: 2 });
    run(G, 1.5, undefined, hold); assert.equal(k.kind, 'kid');
    run(G, 1, undefined, hold); assert.notEqual(k.kind, 'kid');
  });

  test('抓到一个小朋友后，要歇 full 秒才会抓下一个', () => {
    const { G, k, z, hold } = pair(); run(G, 0.1, undefined, hold); assert.equal(k.kind, 'turning');
    hide(k); const home = { x: z.x, z: z.z }, next = put(G, 'kid', z.x, z.z), stay = () => { Object.assign(z, home); Object.assign(next, home); };   // 两个都不许走开
    run(G, CFG.full * 0.9, undefined, stay); assert.equal(next.kind, 'kid', '歇的时候也抓人了');
    assert.ok(until(G, () => { stay(); return next.kind !== 'kid'; }, CFG.full * 2) < Infinity, '歇完以后不抓人了');
  });
  test('僵尸太多时先不抓小朋友，少一点才抓', () => {
    for (const [n, caught] of [[CFG.most, false], [CFG.most - 3, true]]) {
      const { G, k, hold } = pair(), F = Sim.FIELD;
      for (let i = 1; i < n; i++) put(G, 'zombie', F.x0 + 1 + i, F.z0 + 1, { stun: 999 });
      run(G, 0.5, undefined, hold); assert.equal(k.kind !== 'kid', caught, n + ' 个僵尸');
    }
  });

  test('玩家一动不动玩完一局，也不会被感染', () => {
    const G = game(map), p = G.player; run(G, CFG.time + 1, undefined, () => assert.ok(p.kind === 'player' && !p.fx)); assert.equal(G.over, 'win');
  });

  test('时间到了就结束，结束后不再动', () => {
    const G = game(map); let t = 0;
    run(G, CFG.time + 5, { fly: true }, () => { t += 1 / 60; });
    assert.ok(G.over && Math.abs(t - CFG.time) < 0.1 && G.time === 0, '结束的时间不对 ' + t);
    const a = JSON.stringify(G.chars.map(c => [c.x, c.z])); G.step(1 / 60, { x: 1, z: 0 });
    assert.equal(JSON.stringify(G.chars.map(c => [c.x, c.z])), a);
  });

  test('大家都得救了就提前赢；还剩一个僵尸就不算', () => {
    const G = arena(map), p = G.player; let last;
    while (G.chars.some(c => c.kind === 'gone')) last = put(G, 'kid', p.x, p.z);
    Object.assign(last, { kind: 'zombie', x: p.x + 8, z: p.z, stun: 99 });
    run(G, 0.5); assert.ok(!G.over);
    Object.assign(last, { x: p.x, z: p.z, stun: 0 }); run(G, 0.2);
    assert.ok(G.over === 'win' && G.allSaved && G.time > 0);
  });
});
