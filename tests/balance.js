// 难度表：npm run balance -- [局数] [临时改的数字]
// 比如 npm run balance -- 10 '{"zombieSlow":2}'，只在这次测试里改，不会动游戏
const { Sim, MAP_IDS } = require('./lib/sim.js'), { BOTS, WHEN, playAll } = require('./lib/bots.js');
const games = +process.argv[2] || 20, change = JSON.parse(process.argv[3] || '{}');
for (const k in change) if (!(k in Sim.CFG)) { console.error('CFG 里没有 ' + k); process.exit(1); }

(async () => {
  const jobs = MAP_IDS.flatMap(m => Object.keys(BOTS).map(b => [m, b])), all = await playAll(jobs, games, change), n = Math.round;
  console.log(`每种玩 ${games} 局，都是平均数。${process.argv[3] || ''}`);
  for (const map of MAP_IDS) {
    const rows = {};
    jobs.forEach(([m, bot], i) => {
      if (m !== map) return;
      const o = all[i];
      rows[bot] = { 秒数: n(o.len), 最短: n(o.shortest), 打倒: n(o.kills), 救回: n(o.saved), 帮手: n(o.team), 没找到的小朋友: n(o.left), 最多僵尸: n(o.most) };
      WHEN.forEach((t, k) => { rows[bot][t + '秒 僵尸/帮手'] = o.at[k].map(n).join('/'); });
    });
    console.log('\n' + map); console.table(rows);
  }
})();
