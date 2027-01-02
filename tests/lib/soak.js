// 久玩测试：小孩乱按，完整玩很多局，不停地检查有没有出怪事
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { Sim, HZ, NO, game, run, dist, nearest, gap, inside, randomInput } = require('./sim.js');
const { CFG, FIELD, SKY } = Sim;

module.exports = map => describe(map, () => {
  const { OBST, SOLID } = Sim.MAPS[map];
  const where = c => `${c.kind}${c.team ? '（帮手）' : ''} 在 ${[c.x, c.y, c.z].map(v => v.toFixed(2))}`;

  function check(G, why) {
    assert.ok(G.balls.every(b => Number.isFinite(b.x + b.y + b.z + b.vx + b.vy + b.vz) && b.y >= 0 && b.y < 12 && inside(FIELD, b.x, b.z, 0.5)), why + '球不见了');
    for (const c of G.chars) {
      if (c.kind === 'gone') continue;
      assert.ok(Number.isFinite(c.x + c.y + c.z + c.vx + c.vz + c.face), why + '坏数字 ' + where(c));
      const air = c === G.player || c.team;
      assert.ok(inside(air ? SKY : FIELD, c.x, c.z, c.team ? 6 : 0.02) && c.y >= 0 && c.y <= CFG.flyHeight + 1, why + '出界 ' + where(c));
      if (!air) {
        assert.equal(c.y, 0, why + '不会飞的人飞起来了 ' + where(c));
        assert.ok(nearest(OBST, c.x, c.z) > 0, why + '在障碍物里 ' + where(c));
      }
    }
    for (const b of G.shots) assert.ok(Number.isFinite(b.x + b.y + b.z), why + '子弹坏数字');
    assert.ok(G.player.kind === 'player' && !G.player.fx, why + '玩家变了');
  }

  // 卡住：僵尸 6 秒里一直有人离得远远的可以追，却没走动；小朋友 50 秒都在一个小圈里
  function watcher(why) {
    const from = new Map();
    return G => {
      const prey = G.chars.filter(c => c.kind === 'player' || (c.kind === 'kid' && !c.team));
      for (const c of G.chars) {
        const z = c.kind === 'zombie' && !c.fx && c.stun <= 0 && prey.every(p => dist(p, c) > 4), k = c.kind === 'kid' && !c.team;
        let a = from.get(c);
        if (!z && !k) { from.delete(c); continue; }
        if (!a || a.kind !== c.kind || dist(a, c) > 0.8) from.set(c, { kind: c.kind, x: c.x, z: c.z, t: G.t });
        else assert.ok(G.t - a.t < (z ? 6 : 50), why + '卡住了 ' + where(c));
      }
    };
  }

  test('乱按玩 4 局：没有坏数字、没人出界、没人卡住', () => {
    for (let s = 1; s <= 4; s++) {
      const G = game(map, s), why = `种子 ${s}：`, stuck = watcher(why); let n = 0;
      run(G, CFG.time + 1, randomInput(s * 31 + 5), () => { if (n++ % 6 === 0) { check(G, why + G.t.toFixed(1) + ' 秒 '); stuck(G); } });
      assert.ok(G.over, why + '没有结束');
    }
  });
  test('站着不动玩一局，很多僵尸围过来也没事', () => {
    for (let s = 1; s <= 1; s++) {
      const G = game(map, s), why = `种子 ${s}：`, stuck = watcher(why); let n = 0;
      run(G, CFG.time + 1, NO, () => { if (n++ % 6 === 0) { check(G, why); stuck(G); } });
    }
  });
  test('平板慢的时候（每秒 20 帧）也一样', () => {
    const G = game(map, 9), press = randomInput(77);
    while (!G.over) { G.step(0.05, press()); G.events.length = 0; check(G, '慢：'); }
  });
  test('算得够快：一步平均不到 1 毫秒', () => {
    const G = game(map, 3), press = randomInput(5); let n = 0;
    const t = process.cpuUsage().user;   // 只算自己用的时间，电脑忙也不影响
    while (!G.over) { G.step(1 / HZ, press()); G.events.length = 0; n++; }
    const ms = (process.cpuUsage().user - t) / 1000 / n;
    assert.ok(ms < 1, `一步要 ${ms.toFixed(2)} 毫秒，平板会卡`);
  });
});
