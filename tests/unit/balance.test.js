// 难度：范围定得很宽，只抓“完全不好玩了”的情况。细调请看 npm run balance
const { test } = require('node:test'), assert = require('node:assert/strict');
const { Sim, MAP_IDS } = require('../lib/sim.js'), { WHEN, playAll } = require('../lib/bots.js');
const { CFG } = Sim, ALL = CFG.kids + CFG.extra, BOTS = ['站着不动', '小孩乱走', '很会玩', '只找朋友'], jobs = MAP_IDS.flatMap(m => BOTS.map(b => [m, b]));
const results = playAll(jobs, 2);

for (const map of MAP_IDS) test(map, async () => {
  const all = await results, of = b => all[jobs.findIndex(j => j[0] === map && j[1] === b)], [still, child, pro] = BOTS.map(of);
  for (const b of BOTS) {
    const o = of(b), at30 = o.at[WHEN.indexOf(30)][0], say = (ok, why) => assert.ok(ok, `${b}：${why}\n${JSON.stringify(o)}`);
    say(o.shortest > CFG.time * 0.45, '一局太快就结束了');
    say(at30 >= 0.5 && at30 < ALL * 0.5, '30 秒时的僵尸太少或太多');
    if (b !== '只找朋友') say(o.most >= 5 && o.most < ALL * 0.9, '最多的时候僵尸太少或太多');
  }
  assert.ok(still.most >= CFG.horde * 0.8, '一直不管，应该会来很多僵尸：' + still.most);
  assert.ok(child.kills >= 10, '小孩乱走乱打，也应该能打倒一些：' + child.kills);
  assert.ok(pro.team >= 8 && pro.kills > child.kills * 1.2, `玩得好，帮手和打倒的应该更多：帮手 ${pro.team}，打倒 ${pro.kills}`);
});
